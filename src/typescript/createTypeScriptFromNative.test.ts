import type { API } from "typescript-7/sync";

import { createRequire } from "node:module";
import ts from "typescript";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import type * as tsutils from "../index";

import * as classicUtils from "../index";
import * as nodeUtils from "../nodes";
import { createSourceFileAndTypeChecker } from "../test/utils";
import * as typeUtils from "../types";
import { createTypeScriptFromNative } from "./createTypeScriptFromNative";

const require = createRequire(import.meta.url);
// eslint-disable-next-line n/no-unsupported-features/node-builtins
const canRequireModules = !!(process.features as { require_module?: boolean })
	.require_module;

const fileName = "/file.tsx";
const jsFileName = "/file.js";

const sourceText = `// leading
import { a as b, type C } from "a";

@decorated
export class D<T> extends b<T> {
	constructor(private readonly value: T) { super(); }
	get accessor(): string { return \`\${this.value}!\`; /* trailing */ }
}

interface I { method(param: C): void; property?: D<string> }
namespace N { export const inner = 1; }
declare global { interface Window { extra: I } }

function f({ key = N.inner }: Record<string, number>, ...rest: string[]) {
	label: for (const item of rest) { if (item) continue label; }
	return <div key={key}>{rest.length}text</div>;
}

f({}, "text");
`;

function summarize(utils: typeof tsutils, sourceFile: ts.SourceFile) {
	const comments: unknown[] = [];
	utils.forEachComment(sourceFile, (_, { end, pos }) => {
		comments.push([pos, end]);
	});

	const guards = Object.keys(nodeUtils)
		.filter(
			(name) => /^is[A-Z]/.test(name) && name !== "isConstAssertionExpression",
		)
		.map(
			(name) =>
				[
					name,
					utils[name as keyof typeof utils] as (node: ts.Node) => boolean,
				] as const,
		);
	const matches: unknown[] = [];
	(function visit(node: ts.Node) {
		if (node.kind !== sourceFile.endOfFileToken.kind) {
			matches.push([
				node.pos,
				node.end,
				guards.filter(([, guard]) => guard(node)).map(([name]) => name),
			]);
		}
		node.forEachChild(visit);
	})(sourceFile);

	return {
		comments,
		matches,
		variables: [...utils.collectVariableUsage(sourceFile)].map(
			([{ pos, text }, { domain, exported, uses }]) => ({
				domain,
				exported,
				pos,
				text,
				uses: uses.map(({ domain, location }) => [domain, location.pos]),
			}),
		),
	};
}

const typesSourceText = `
declare const array: string[];
declare const bigint: 0n;
declare const boolean: boolean;
declare const booleanFalse: false;
declare const booleanTrue: true;
declare const callables: (() => 1) & { a: 1 };
declare const empty: "";
declare const intersection: { a: 1 } & { readonly b: 2 };
declare const mapped: Readonly<{ a: 1 }>;
declare const mappedMutable: { -readonly [K in "a"]: 1 };
declare const promise: Promise<string>;
declare const readonlyProperty: { readonly a: 1 };
declare const set: Set<string>;
declare const thenableRest: { then(...callbacks: (() => void)[]): void };
declare const tuple: [1, 2];
declare const tupleReadonly: readonly [1, 2];
declare const undefinedType: undefined;
declare const union: string | number;
declare const unionCallable: (() => 1) | (() => 2);
declare const unionProperties: { a: 1 } | { readonly a: 2 };
declare function identity<const T>(value: T): T;
class Class { readonly a = 1; }
const constant = { a: 1 } as const;
const defined = {}; Object.defineProperty(defined, "a", { value: 1, writable: false });
const getter = { get a() { return 1; } };
const inferred = identity({ a: 1 });
const instance = new Class();
`;

function summarizeTypes(
	utils: typeof tsutils,
	sourceFile: ts.SourceFile,
	typeChecker: ts.TypeChecker,
) {
	const guards = Object.entries(typeUtils)
		.filter(
			([name, value]) =>
				typeof value === "function" &&
				value.length === 1 &&
				/^is[A-Z]|^typeIsLiteral$/.test(name),
		)
		.map(
			([name]) =>
				[
					name,
					utils[name as keyof typeof utils] as (type: ts.Type) => boolean,
				] as const,
		);

	return Object.fromEntries(
		sourceFile.statements
			.flatMap((node) => [
				...((node as Partial<ts.VariableStatement>).declarationList
					?.declarations ?? []),
			])
			.map((declaration) => {
				const type = typeChecker.getTypeAtLocation(declaration.name);
				const property = type.getProperty("a");
				return [
					(declaration.name as ts.Identifier).text,
					{
						constituents: [
							utils.intersectionConstituents(type).length,
							utils.typeConstituents(type).length,
							utils.unionConstituents(type).length,
						],
						guards: guards
							.filter(([, guard]) => guard(type))
							.map(([name]) => name),
						iterator: utils
							.getWellKnownSymbolPropertyOfType(type, "iterator", typeChecker)
							?.name.replace(/\d+$/, ""),
						readonly: ["a", "b", "0"].filter((name) =>
							utils.isPropertyReadonlyInType(
								type,
								name as ts.__String,
								typeChecker,
							),
						),
						readonlyDeclaration:
							property &&
							// eslint-disable-next-line @typescript-eslint/no-deprecated
							utils.symbolHasReadonlyDeclaration(property, typeChecker),
						signatures: utils.getCallSignaturesOfType(type).length,
						thenable: utils.isThenableType(
							typeChecker,
							declaration.name as ts.Identifier,
							type,
						),
					},
				];
			}),
	);
}

describe.skipIf(!canRequireModules || parseInt(ts.versionMajorMinor) < 5)(
	"createTypeScriptFromNative",
	() => {
		let api: API;
		let nativeFile: ts.SourceFile;
		let nativeUtils: typeof tsutils;
		let checkNative: (
			code: string,
			file?: string,
		) => {
			sourceFile: ts.SourceFile;
			typeChecker: ts.TypeChecker;
		};
		const parseNative = (code: string, file?: string) =>
			checkNative(code, file).sourceFile;
		const parseClassic = (code: string, file = fileName) =>
			ts.createSourceFile(file, code, ts.ScriptTarget.Latest, true);
		const getTokens = (utils: typeof tsutils, sourceFile: ts.SourceFile) => {
			const tokens: string[] = [];
			utils.forEachToken(sourceFile, (token) => {
				tokens.push(token.getText(sourceFile));
			});
			return tokens.join(" ").trim();
		};

		beforeAll(async () => {
			const load = (id: string) =>
				require(id.replace("typescript", "typescript-7")) as Record<
					string,
					unknown
				>;

			vi.resetModules();
			vi.doMock("typescript", () => ({
				default: createTypeScriptFromNative(
					load("typescript") as unknown as typeof ts,
					load,
				),
			}));
			nativeUtils = await import("../index");
			vi.doUnmock("typescript");

			const sync = load("typescript/sync") as unknown as {
				API: new () => API;
			};
			const { createFileSystemWithLib } = load("typescript/fs") as {
				createFileSystemWithLib: (files: [string, string][]) => never;
			};
			api = new sync.API();
			checkNative = (code, file = fileName) => {
				const snapshot = api.createSnapshot({
					createPrograms: [
						{
							compilerOptions: {
								allowJs: true,
								lib: ["lib.es2018.d.ts"],
								noResolve: true,
								strict: false,
								types: [],
							},
							rootFiles: [file],
						},
					],
					fileSystem: createFileSystemWithLib([[file, code]]),
				});
				const [program] = snapshot.operation.createdPrograms;
				return {
					sourceFile: program.getSourceFile(file) as unknown as ts.SourceFile,
					typeChecker: snapshot.getProjects()[0]
						.checker as unknown as ts.TypeChecker,
				};
			};
			nativeFile = parseNative(sourceText);
		});

		afterAll(() => {
			api.close();
		});

		it("gives the same results for TypeScript 7's nodes as for classic's", () => {
			expect(summarize(nativeUtils, nativeFile)).toEqual(
				summarize(classicUtils, parseClassic(sourceText)),
			);
		});

		it("collects variables destructured after a hole", () => {
			const usage = nativeUtils.collectVariableUsage(
				parseNative("const [, second] = [];"),
			);

			expect([...usage.keys()].map(({ text }) => text)).toEqual(["second"]);
		});

		it("gives the same results for TypeScript 7's types as for classic's", () => {
			const classic = createSourceFileAndTypeChecker(typesSourceText);
			const native = checkNative(typesSourceText);

			expect(
				summarizeTypes(nativeUtils, native.sourceFile, native.typeChecker),
			).toEqual(
				summarizeTypes(classicUtils, classic.sourceFile, classic.typeChecker),
			);
		});

		it.each([
			"declare global { const a: 1; }",
			"declare module global { const a: 1; }",
			"declare module 'q' { global { const a: 1; } }",
			"module A.global { const a = 1; }",
			"module global { const a = 1; }",
			"namespace A.global { const a = 1; }",
			"namespace global { const a = 1; }",
		])("collects the same variables as classic from %j", (code) => {
			const collect = (utils: typeof tsutils, sourceFile: ts.SourceFile) =>
				[...utils.collectVariableUsage(sourceFile).keys()].map(
					({ pos, text }) => [pos, text],
				);

			expect(collect(nativeUtils, parseNative(code))).toEqual(
				collect(classicUtils, parseClassic(code)),
			);
		});

		it.each([
			"/** @callback Cb @param {string} cbParam */ function f() {}",
			"/** @import { Foo } from './foo' */ let x;",
			"/** @overload @param {string} a */ /** @param {any} b */ function f(b) {}",
			"/** @template T @param {T} a @returns {T} */ function f(a) { return a; }",
			"/** @template T @typedef {T[]} List */ let x;",
			"/** @type {(a: string) => void} */ const f = (b) => {};",
			"/** @type {A} */ function f(a) { const b = a; return b; }",
			"/** @type {A} */ a.b ??= (c) => c;",
			"class Foo {}\n/** @implements {Foo} */ class Bar {}",
			"class Foo {}\n/** @this {Foo} */ function f() {}",
			"class Foo {} const x = /** @type {Foo} */ (((a) => a)(1));",
		])("ignores JSDoc in variables like classic from %j", (code) => {
			const { variables: native } = summarize(
				nativeUtils,
				parseNative(code, jsFileName),
			);
			const { variables: classic } = summarize(
				classicUtils,
				parseClassic(code, jsFileName),
			);

			expect(native).toEqual(classic);
		});

		it("counts the same tokens as classic", () => {
			expect(getTokens(nativeUtils, nativeFile)).toBe(
				getTokens(classicUtils, parseClassic(sourceText)).replace(
					"< / div",
					"</ div",
				),
			);
		});

		it("counts the same tokens in JSDoc as classic", () => {
			const code = `
				/** @template T @param {T[]} a @returns {{ b: T }} */ function f(a) {}
				/** @type {(a: string) => void} */ let x;
			`;

			expect(getTokens(nativeUtils, parseNative(code, jsFileName))).toBe(
				getTokens(classicUtils, parseClassic(code, jsFileName)),
			);
		});

		// These come from the shape of TypeScript 7's tree, which is left as it is.
		it.each([
			[
				"visits names after what they name",
				"/** @callback Cb @param {string} a */",
				"callback Cb param { string } a",
				"callback param { string } a Cb",
			],
			[
				"doesn't parse Closure's function types",
				"/** @typedef {function(number): string} Td */",
				"typedef { function ( number ) : string } Td",
				"typedef { function",
			],
		])("%s in JSDoc, unlike classic", (_, comment, classic, native) => {
			const code = `${comment} let x;`;

			expect(getTokens(classicUtils, parseClassic(code, jsFileName))).toBe(
				`${classic} let x ;`,
			);
			expect(
				getTokens(nativeUtils, parseNative(code, jsFileName)).replace(
					/ {2,}/,
					" ",
				),
			).toBe(`${native} let x ;`);
		});
	},
);
