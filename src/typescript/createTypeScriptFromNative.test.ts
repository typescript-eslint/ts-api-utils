import type { API } from "typescript-7/sync";

import { createRequire } from "node:module";
import ts from "typescript";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import type * as tsutils from "../index";

import * as classicUtils from "../index";
import * as nodeUtils from "../nodes";
import { createTypeScriptFromNative } from "./createTypeScriptFromNative";

const require = createRequire(import.meta.url);
// eslint-disable-next-line n/no-unsupported-features/node-builtins -- only checking for it
const canRequireModules = !!(process.features as { require_module?: boolean })
	.require_module;

const fileName = "/file.tsx";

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
			(name) =>
				/^is[A-Z]/.test(name) &&
				// These only take specific kinds of nodes.
				!["isConstAssertionExpression"].includes(name),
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

describe.skipIf(!canRequireModules || parseInt(ts.versionMajorMinor) < 5)(
	"createTypeScriptFromNative",
	() => {
		let api: API;
		let nativeFile: ts.SourceFile;
		let nativeUtils: typeof tsutils;
		let parseNative: (code: string) => ts.SourceFile;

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
			const { createFileSystemLayer } = load("typescript/fs") as {
				createFileSystemLayer: (files: [string, string][]) => never;
			};
			api = new sync.API();
			parseNative = (code) =>
				api
					.createSnapshot({
						createPrograms: [
							{
								compilerOptions: { noLib: true, noResolve: true, types: [] },
								rootFiles: [fileName],
							},
						],
						fileSystem: createFileSystemLayer([[fileName, code]]),
					})
					.operation.createdPrograms[0].getSourceFile(
						fileName,
					) as unknown as ts.SourceFile;
			nativeFile = parseNative(sourceText);
		});

		afterAll(() => {
			api.close();
		});

		it("gives the same results for TypeScript 7's nodes as for classic's", () => {
			const classicFile = ts.createSourceFile(
				fileName,
				sourceText,
				ts.ScriptTarget.Latest,
				true,
			);

			expect(summarize(nativeUtils, nativeFile)).toEqual(
				summarize(classicUtils, classicFile),
			);
		});

		it("collects variables destructured after a hole", () => {
			const usage = nativeUtils.collectVariableUsage(
				parseNative("const [, second] = [];"),
			);

			expect([...usage.keys()].map(({ text }) => text)).toEqual(["second"]);
		});

		it("counts the same tokens as classic", () => {
			const count = (utils: typeof tsutils, sourceFile: ts.SourceFile) => {
				const tokens: string[] = [];
				utils.forEachToken(sourceFile, (token) => {
					tokens.push(token.getText(sourceFile));
				});
				return tokens.join(" ");
			};

			// Classic splits a closing tag's `</`, which TypeScript 7 has as one token.
			expect(count(nativeUtils, nativeFile)).toBe(
				count(
					classicUtils,
					ts.createSourceFile(
						fileName,
						sourceText,
						ts.ScriptTarget.Latest,
						true,
					),
				).replace("< / div", "</ div"),
			);
		});
	},
);
