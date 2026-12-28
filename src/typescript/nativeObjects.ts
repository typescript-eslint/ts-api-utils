// TypeScript 7 has methods and handles in place of some of classic's properties.

import ts from "typescript";

interface NativeSymbol extends ts.Symbol {
	checkFlags: ts.CheckFlags;
}

export function getConstituents(type: ts.UnionOrIntersectionType): ts.Type[] {
	return (
		type.types || (type as unknown as { getTypes: () => ts.Type[] }).getTypes()
	);
}

export function getTarget<T extends ts.TypeReference>(type: T): T["target"] {
	return typeof type.target === "object"
		? type.target
		: (type as unknown as { getTarget: () => T["target"] }).getTarget();
}

export function isNativeTransientSymbol(
	symbol: ts.Symbol,
): symbol is NativeSymbol {
	return (
		!!(symbol.flags & ts.SymbolFlags.Transient) &&
		"getMembers" in symbol &&
		// typescript-eslint's adapted symbols have both.
		!("links" in symbol)
	);
}

export function isReadonlyNativeSymbol(symbol: NativeSymbol): boolean {
	return !!(symbol.checkFlags & ts.CheckFlags.Readonly);
}

export function resolveDeclaration<T extends ts.Node>(
	declaration: T | undefined,
): T | undefined {
	return declaration && "resolve" in declaration
		? (declaration as { resolve: () => T | undefined }).resolve()
		: declaration;
}
