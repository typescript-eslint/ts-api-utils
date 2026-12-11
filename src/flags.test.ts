import * as ts from "typescript";
import { describe, expect, it } from "vitest";

import {
	isModifierFlagSet,
	isNodeFlagSet,
	isObjectFlagSet,
	isSymbolFlagSet,
	isTransientSymbolLinksFlagSet,
	isTypeFlagSet,
} from "./flags";
import { createSourceFile, createSourceFileAndTypeChecker } from "./test/utils";

function createVariableType(sourceText: string): ts.Type {
	const { sourceFile, typeChecker } =
		createSourceFileAndTypeChecker(sourceText);
	const statement = sourceFile.statements[0] as ts.VariableStatement;
	const declaration = statement.declarationList.declarations[0];

	return typeChecker.getTypeAtLocation(declaration.name);
}

describe("isModifierFlagSet", () => {
	it("returns true when the declaration has the modifier", () => {
		const sourceFile = createSourceFile("abstract class Example {}");
		const declaration = sourceFile.statements[0] as ts.ClassDeclaration;

		expect(isModifierFlagSet(declaration, ts.ModifierFlags.Abstract)).toBe(
			true,
		);
	});

	it("returns false when the declaration does not have the modifier", () => {
		const sourceFile = createSourceFile("class Example {}");
		const declaration = sourceFile.statements[0] as ts.ClassDeclaration;

		expect(isModifierFlagSet(declaration, ts.ModifierFlags.Abstract)).toBe(
			false,
		);
	});

	it("checks modifiers on class members", () => {
		const sourceFile = createSourceFile(`
			class Example {
				static value() {}
			}
		`);
		const declaration = sourceFile.statements[0] as ts.ClassDeclaration;
		const member = declaration.members[0];

		expect(isModifierFlagSet(member, ts.ModifierFlags.Static)).toBe(true);
		expect(isModifierFlagSet(member, ts.ModifierFlags.Abstract)).toBe(false);
	});
});

describe("isNodeFlagSet", () => {
	it.each([
		["const value = 1;", ts.NodeFlags.Const, ts.NodeFlags.Let],
		["let value = 1;", ts.NodeFlags.Let, ts.NodeFlags.Const],
	])(
		"distinguishes node flags for `%s`",
		(sourceText, presentFlag, absentFlag) => {
			const sourceFile = createSourceFile(sourceText);
			const statement = sourceFile.statements[0] as ts.VariableStatement;

			expect(isNodeFlagSet(statement.declarationList, presentFlag)).toBe(true);
			expect(isNodeFlagSet(statement.declarationList, absentFlag)).toBe(false);
		},
	);
});

describe("isObjectFlagSet", () => {
	it.each([
		[
			"type Box = { value: string };",
			ts.ObjectFlags.Anonymous,
			ts.ObjectFlags.Interface,
		],
		[
			"interface Box { value: string }",
			ts.ObjectFlags.Interface,
			ts.ObjectFlags.Anonymous,
		],
	])(
		"distinguishes object flags for `%s`",
		(sourceText, presentFlag, absentFlag) => {
			const { sourceFile, typeChecker } =
				createSourceFileAndTypeChecker(sourceText);
			const declaration = sourceFile.statements[0] as
				| ts.InterfaceDeclaration
				| ts.TypeAliasDeclaration;
			const type = typeChecker.getTypeAtLocation(declaration) as ts.ObjectType;

			expect(isObjectFlagSet(type, presentFlag)).toBe(true);
			expect(isObjectFlagSet(type, absentFlag)).toBe(false);
		},
	);
});

describe("isSymbolFlagSet", () => {
	it.each([
		["class Example {}", ts.SymbolFlags.Class, ts.SymbolFlags.Interface],
		["interface Example {}", ts.SymbolFlags.Interface, ts.SymbolFlags.Class],
	])(
		"distinguishes symbol flags for `%s`",
		(sourceText, presentFlag, absentFlag) => {
			const { sourceFile, typeChecker } =
				createSourceFileAndTypeChecker(sourceText);
			const declaration = sourceFile.statements[0] as
				| ts.ClassDeclaration
				| ts.InterfaceDeclaration;
			const symbol = typeChecker.getSymbolAtLocation(declaration.name!)!;

			expect(isSymbolFlagSet(symbol, presentFlag)).toBe(true);
			expect(isSymbolFlagSet(symbol, absentFlag)).toBe(false);
		},
	);
});

describe("isTransientSymbolLinksFlagSet", () => {
	it("checks flags in the links checkFlags field", () => {
		const links = {
			checkFlags: ts.CheckFlags.Readonly,
		} as ts.TransientSymbolLinks;

		expect(isTransientSymbolLinksFlagSet(links, ts.CheckFlags.Readonly)).toBe(
			true,
		);
		const otherFlag = ts.CheckFlags.Readonly << 1;

		expect(isTransientSymbolLinksFlagSet(links, otherFlag)).toBe(false);
	});
});

describe("isTypeFlagSet", () => {
	it.each([
		["let value = 'text';", ts.TypeFlags.String, ts.TypeFlags.Number],
		["let value = 1;", ts.TypeFlags.Number, ts.TypeFlags.String],
		[
			"declare const value: string | number;",
			ts.TypeFlags.Union,
			ts.TypeFlags.String,
		],
	])(
		"distinguishes type flags for `%s`",
		(sourceText, presentFlag, absentFlag) => {
			const type = createVariableType(sourceText);

			expect(isTypeFlagSet(type, presentFlag)).toBe(true);
			expect(isTypeFlagSet(type, absentFlag)).toBe(false);
		},
	);
});
