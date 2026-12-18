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
import { createNode } from "./test/utils";

describe("isModifierFlagSet", () => {
	it("detects the abstract flag on an abstract class", () => {
		const node = createNode<ts.ClassDeclaration>(
			"export abstract class Foo {}",
		);

		expect(isModifierFlagSet(node, ts.ModifierFlags.Abstract)).toBe(true);
	});

	it("detects the export flag on an exported class", () => {
		const node = createNode<ts.ClassDeclaration>(
			"export abstract class Foo {}",
		);

		expect(isModifierFlagSet(node, ts.ModifierFlags.Export)).toBe(true);
	});

	it("returns false for a flag that is not set", () => {
		const node = createNode<ts.ClassDeclaration>(
			"export abstract class Foo {}",
		);

		expect(isModifierFlagSet(node, ts.ModifierFlags.Async)).toBe(false);
	});

	it("detects the async flag on an async function", () => {
		const node = createNode<ts.FunctionDeclaration>(
			"export async function foo() {}",
		);

		expect(isModifierFlagSet(node, ts.ModifierFlags.Async)).toBe(true);
	});
});

describe("isNodeFlagSet", () => {
	it("returns true when the flag is set", () => {
		const node = { flags: ts.NodeFlags.Let } as unknown as ts.Node;

		expect(isNodeFlagSet(node, ts.NodeFlags.Let)).toBe(true);
	});

	it("returns false when the flag is not set", () => {
		const node = { flags: ts.NodeFlags.Let } as unknown as ts.Node;

		expect(isNodeFlagSet(node, ts.NodeFlags.Const)).toBe(false);
	});
});

describe("isObjectFlagSet", () => {
	it("returns true when the flag is set", () => {
		const objectType = {
			objectFlags: ts.ObjectFlags.Anonymous,
		} as unknown as ts.ObjectType;

		expect(isObjectFlagSet(objectType, ts.ObjectFlags.Anonymous)).toBe(true);
	});

	it("returns false when the flag is not set", () => {
		const objectType = {
			objectFlags: ts.ObjectFlags.Anonymous,
		} as unknown as ts.ObjectType;

		expect(isObjectFlagSet(objectType, ts.ObjectFlags.Mapped)).toBe(false);
	});
});

describe("isSymbolFlagSet", () => {
	it("returns true when the flag is set", () => {
		const symbol = {
			flags: ts.SymbolFlags.Accessor,
		} as unknown as ts.Symbol;

		expect(isSymbolFlagSet(symbol, ts.SymbolFlags.Accessor)).toBe(true);
	});

	it("returns false when the flag is not set", () => {
		const symbol = {
			flags: ts.SymbolFlags.Accessor,
		} as unknown as ts.Symbol;

		expect(isSymbolFlagSet(symbol, ts.SymbolFlags.Class)).toBe(false);
	});
});

describe("isTransientSymbolLinksFlagSet", () => {
	it("returns true when the flag is set", () => {
		const links = {
			checkFlags: 0b10,
		} as unknown as ts.TransientSymbolLinks;

		expect(isTransientSymbolLinksFlagSet(links, 0b10 as ts.CheckFlags)).toBe(
			true,
		);
	});

	it("returns false when the flag is not set", () => {
		const links = {
			checkFlags: 0b10,
		} as unknown as ts.TransientSymbolLinks;

		expect(isTransientSymbolLinksFlagSet(links, 0b01 as ts.CheckFlags)).toBe(
			false,
		);
	});
});

describe("isTypeFlagSet", () => {
	it("returns true when the flag is set", () => {
		const type = { flags: ts.TypeFlags.Any } as unknown as ts.Type;

		expect(isTypeFlagSet(type, ts.TypeFlags.Any)).toBe(true);
	});

	it("returns false when the flag is not set", () => {
		const type = { flags: ts.TypeFlags.Any } as unknown as ts.Type;

		expect(isTypeFlagSet(type, ts.TypeFlags.String)).toBe(false);
	});
});
