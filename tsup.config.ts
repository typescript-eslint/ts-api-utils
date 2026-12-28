import path from "node:path";
import { defineConfig } from "tsup";

const shim = path.resolve("src/typescript/index.ts");

export default defineConfig({
	clean: true,
	// tsup sets the deprecated baseUrl option.
	dts: { compilerOptions: { ignoreDeprecations: "6.0" } },
	entry: ["src/index.ts"],
	esbuildOptions(options, { format }) {
		if (format === "cjs") {
			options.define = { ...options.define, "import.meta.url": "__filename" };
		}
	},
	esbuildPlugins: [
		{
			name: "typescript-shim",
			setup(build) {
				build.onResolve({ filter: /^typescript$/ }, ({ importer }) =>
					importer === shim
						? { external: true, path: "typescript" }
						: { path: shim },
				);
			},
		},
	],
	format: ["cjs", "esm"],
	// Left to the plugin above, which would otherwise not see the peer dependency.
	noExternal: ["typescript"],
	outDir: "lib",
	sourcemap: false,
	target: "node18",
	treeshake: {
		preset: "smallest",
	},
});
