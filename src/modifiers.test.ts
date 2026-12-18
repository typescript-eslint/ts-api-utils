import * as ts from "typescript";
import { describe, expect, it } from "vitest";

import { includesModifier } from "./modifiers";

describe("includesModifier", () => {
	it("returns false when modifiers are undefined", () => {
		expect(includesModifier(undefined, ts.SyntaxKind.AbstractKeyword)).toBe(
			false,
		);
	});

	it("returns false when modifiers are empty", () => {
		expect(includesModifier([], ts.SyntaxKind.AbstractKeyword)).toBe(false);
	});

	it("returns true when a modifier kind matches", () => {
		const modifiers = [
			ts.factory.createModifier(ts.SyntaxKind.AbstractKeyword),
		];

		expect(includesModifier(modifiers, ts.SyntaxKind.AbstractKeyword)).toBe(
			true,
		);
	});

	it("returns false when no modifier kind matches", () => {
		const modifiers = [
			ts.factory.createModifier(ts.SyntaxKind.AbstractKeyword),
		];

		expect(includesModifier(modifiers, ts.SyntaxKind.AsyncKeyword)).toBe(false);
	});

	it("matches any of the given kinds", () => {
		const modifiers = [ts.factory.createModifier(ts.SyntaxKind.ExportKeyword)];

		expect(
			includesModifier(
				modifiers,
				ts.SyntaxKind.AbstractKeyword,
				ts.SyntaxKind.ExportKeyword,
			),
		).toBe(true);
	});

	it("accepts any iterable of modifiers", () => {
		const modifiers = new Set([
			ts.factory.createModifier(ts.SyntaxKind.AsyncKeyword),
		]);

		expect(includesModifier(modifiers, ts.SyntaxKind.AsyncKeyword)).toBe(true);
	});
});
