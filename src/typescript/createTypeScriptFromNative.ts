import type ts from "typescript";

type NativeModule = Record<string, unknown>;

type NativeSyntaxKind = Record<string, number>;

/**
 * Bits that TypeScript 7's `NodeFlags` leaves free, for flags that it models structurally.
 * typescript-eslint sets the same ones on the nodes that it adapts from TypeScript 7.
 */
const syntheticNodeFlags = {
	GlobalAugmentation: 1 << 30,
	Namespace: 1 << 29,
};

/**
 * TypeScript 7 has no classic compiler API, but its own modules have most of the
 * enums and type guards that this package needs.
 */
export function createTypeScriptFromNative(
	{
		version,
		versionMajorMinor,
	}: Pick<typeof ts, "version" | "versionMajorMinor">,
	load: (id: string) => NativeModule,
): typeof ts {
	const ast = load("typescript/ast");
	const SyntaxKind = ast.SyntaxKind as NativeSyntaxKind;

	const isKind =
		(...kinds: number[]) =>
		(node: ts.Node) =>
			kinds.includes(node.kind);
	const isDecorator = isKind(SyntaxKind.Decorator);

	return {
		...load("typescript/sync"),
		...load("typescript/ast/utils"),
		...load("typescript/ast/scanner"),
		...load("typescript/ast/is"),
		...ast,

		forEachChild: <T>(
			node: ts.Node,
			cbNode: (node: ts.Node) => T | undefined,
			cbNodes?: (nodes: ts.NodeArray<ts.Node>) => T | undefined,
		) => node.forEachChild(cbNode, cbNodes),
		getDecorators(node: { modifiers?: ts.NodeArray<ts.ModifierLike> }) {
			const decorators = node.modifiers?.filter(isDecorator);
			return decorators?.length ? decorators : undefined;
		},

		isJSDocFunctionType: () => false,
		isMethodSignature: isKind(SyntaxKind.MethodSignature),
		isParameter: isKind(SyntaxKind.Parameter),
		isPropertySignature: isKind(SyntaxKind.PropertySignature),
		isStringLiteralLike: isKind(
			SyntaxKind.StringLiteral,
			SyntaxKind.NoSubstitutionTemplateLiteral,
		),
		NodeFlags: { ...(ast.NodeFlags as object), ...syntheticNodeFlags },
		SyntaxKind: { ...SyntaxKind, EndOfFileToken: SyntaxKind.EndOfFile },
		version,
		versionMajorMinor,
	} as unknown as typeof ts;
}
