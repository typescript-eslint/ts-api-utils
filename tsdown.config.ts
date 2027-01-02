import path from "node:path";
import { defineConfig } from "tsdown";

const shim = path.resolve("src/typescript/index.ts");

export default defineConfig({
	exports: { legacy: true },
	outDir: "lib",
	plugins: [
		{
			name: "typescript-shim",
			transform: {
				filter: { id: { exclude: /\.d\.ts$/, include: /\.ts$/ } },
				// The shim picks its exports at runtime, so it only has a default one.
				handler: (code, id) =>
					path.resolve(id) === shim
						? undefined
						: code.replace(
								'import * as ts from "typescript"',
								`import ts from ${JSON.stringify(shim)}`,
							),
				order: "pre",
			},
		},
	],
});
