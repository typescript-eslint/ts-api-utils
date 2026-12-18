import * as ts from "typescript";
import { describe, expect, it } from "vitest";

import { isFunctionScopeBoundary } from "./scopes";
import { createSourceFile } from "./test/utils";

function findNode(
	sourceFile: ts.SourceFile,
	predicate: (node: ts.Node) => boolean,
): ts.Node {
	const visit = (node: ts.Node): ts.Node | undefined => {
		if (predicate(node)) {
			return node;
		}

		let found: ts.Node | undefined;
		ts.forEachChild(node, (child) => {
			found ??= visit(child);
		});

		return found;
	};

	const result = visit(sourceFile);
	if (result === undefined) {
		throw new Error("Node not found in source file.");
	}

	return result;
}

describe("isFunctionScopeBoundary", () => {
	it("returns true for a function declaration", () => {
		const sourceFile = createSourceFile("function foo() {}");
		const node = findNode(sourceFile, ts.isFunctionDeclaration);

		expect(isFunctionScopeBoundary(node)).toBe(true);
	});

	it("returns true for an arrow function", () => {
		const sourceFile = createSourceFile("const foo = () => {};");
		const node = findNode(sourceFile, ts.isArrowFunction);

		expect(isFunctionScopeBoundary(node)).toBe(true);
	});

	it("returns true for a class declaration", () => {
		const sourceFile = createSourceFile("class Foo {}");
		const node = findNode(sourceFile, ts.isClassDeclaration);

		expect(isFunctionScopeBoundary(node)).toBe(true);
	});

	it("returns true for a method declaration", () => {
		const sourceFile = createSourceFile("class Foo { method() {} }");
		const node = findNode(sourceFile, ts.isMethodDeclaration);

		expect(isFunctionScopeBoundary(node)).toBe(true);
	});

	it("returns false for a variable statement", () => {
		const sourceFile = createSourceFile("const value = 1;");
		const node = findNode(sourceFile, ts.isVariableStatement);

		expect(isFunctionScopeBoundary(node)).toBe(false);
	});

	it("returns false for a script source file", () => {
		const sourceFile = createSourceFile("const value = 1;");

		expect(isFunctionScopeBoundary(sourceFile)).toBe(false);
	});

	it("returns true for a module source file", () => {
		const sourceFile = createSourceFile("export const value = 1;");

		expect(isFunctionScopeBoundary(sourceFile)).toBe(true);
	});
});
