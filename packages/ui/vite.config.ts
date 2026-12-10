// Builds @vps/ui to dist: ESM modules and one stylesheet (Linear PLT-87). The declarations are
// emitted by tsc (tsconfig.build.json). Nothing is bundled or minified: every source module
// stays a module of its own, so a consumer's bundler takes only what it imports.
import { join } from "node:path";
import { defineConfig } from "vite";

const source = join(import.meta.dirname, "src");
const watching = process.argv.includes("--watch");

export default defineConfig({
  build: {
    // A watch rebuild must not delete the declarations that tsc writes beside the modules.
    emptyOutDir: !watching,
    minify: false,
    cssMinify: true,
    sourcemap: true,
    // So that the stylesheet can be an entry; with no CSS imports there is still one file.
    cssCodeSplit: true,
    lib: {
      entry: {
        index: join(source, "index.ts"),
        internal: join(source, "internal.ts"),
        // The stylesheet is an entry of its own: no module imports CSS.
        styles: join(source, "styles.css"),
      },
      formats: ["es"],
    },
    rolldownOptions: {
      // Dependencies and peers stay imports: only our own files are built.
      external: (id) => !id.startsWith(".") && !id.startsWith("/"),
      output: {
        preserveModules: true,
        preserveModulesRoot: source,
        entryFileNames: "[name].js",
        assetFileNames: "[name][extname]",
      },
    },
  },
});
