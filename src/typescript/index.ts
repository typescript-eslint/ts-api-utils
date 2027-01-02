import * as ts from "typescript";

import { createTypeScriptFromNative } from "./createTypeScriptFromNative";

/** Loads TypeScript 7's modules without an import that bundlers would try to resolve. */
function createLoader(): (id: string) => Record<string, unknown> {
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

function loadNative() {
	try {
		return createTypeScriptFromNative(ts, createLoader());
	} catch (cause) {
		throw new Error(
			`ts-api-utils could not load the API of TypeScript ${ts.version}. TypeScript 7 support needs an unbundled typescript@>=7.1.2 and Node.js ^20.19 or >=22.12.`,
			{ cause },
		);
	}
}

export default (ts as Partial<typeof ts>).SyntaxKind ? ts : loadNative();
