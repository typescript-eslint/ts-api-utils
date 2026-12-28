import ts from "typescript";

import { createTypeScriptFromNative } from "./createTypeScriptFromNative";

/** Loads TypeScript 7's modules without an import that bundlers would try to resolve. */
function createLoader(): (id: string) => Record<string, unknown> {
	// Every version of Node.js that can require() TypeScript 7's modules has this.
	// eslint-disable-next-line n/no-unsupported-features/node-builtins
	const { getBuiltinModule } = process as unknown as {
		getBuiltinModule: (id: "node:module") => {
			createRequire: (from: string) => NodeJS.Require;
		};
	};

	return getBuiltinModule("node:module").createRequire(
		// Bundling this into a CommonJS file leaves it without a URL.
		import.meta.url ?? __filename,
	);
}

/**
 * What the build uses in place of `typescript`, whose version 7 only exports its version.
 */
export default (ts as Partial<typeof ts>).SyntaxKind
	? ts
	: createTypeScriptFromNative(ts, createLoader());
