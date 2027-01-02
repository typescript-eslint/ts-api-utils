import type * as ts from "typescript";

type NativeModule = Record<string, unknown>;

type NativeSyntaxKind = Record<string, number>;

/**
 * A bit that TypeScript 7's `NodeFlags` leaves free, for a flag that it models structurally.
 * typescript-eslint sets the same one on the nodes that it adapts from TypeScript 7.
 */
const GlobalAugmentation = 1 << 30;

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

		isAccessor: isKind(SyntaxKind.GetAccessor, SyntaxKind.SetAccessor),
		isClassLike: isKind(
			SyntaxKind.ClassDeclaration,
			SyntaxKind.ClassExpression,
		),
		isJSDocFunctionType: () => false,
		isMethodSignature: isKind(SyntaxKind.MethodSignature),
		isParameter: isKind(SyntaxKind.Parameter),
		isPropertySignature: isKind(SyntaxKind.PropertySignature),
		isStringLiteralLike: isKind(
			SyntaxKind.StringLiteral,
			SyntaxKind.NoSubstitutionTemplateLiteral,
		),
		NodeFlags: { ...(ast.NodeFlags as object), GlobalAugmentation },
		SyntaxKind: { ...SyntaxKind, EndOfFileToken: SyntaxKind.EndOfFile },
		version,
		versionMajorMinor,
	} as unknown as typeof ts;
}
