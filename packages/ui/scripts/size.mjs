// `pnpm size` (Linear PLT-87, ADR-013 §4, audit A-14): what a consumer of the built package
// downloads, minified and gzipped. React is the consumer's own, so it is left out. Run after
// the build. In CI the table is also written to the job summary.
import { appendFileSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { gzipSync } from "node:zlib";
import { build } from "vite";

const dist = join(import.meta.dirname, "../dist");
const index = JSON.stringify(join(dist, "index.js"));
const entries = {
  "Whole package": `import * as ui from ${index}; globalThis.ui = ui;`,
  "Button only": `import { Button } from ${index}; globalThis.ui = Button;`,
};

/** The minified JS of one entry, bundled as a consumer's bundler would. */
async function bundle(code) {
  // A path with no file behind it: the plugin below serves the entry.
  const id = join(import.meta.dirname, "size-entry.js");
  const results = await build({
    configFile: false,
    logLevel: "silent",
    define: { "process.env.NODE_ENV": '"production"' },
    plugins: [
      {
        name: "size-entry",
        resolveId: (source) => (source === id ? id : undefined),
        load: (source) => (source === id ? code : undefined),
      },
    ],
    build: {
      write: false,
      minify: true,
      lib: { entry: id, formats: ["es"], fileName: "size" },
      rolldownOptions: { external: [/^react($|\/)/, /^react-dom($|\/)/] },
    },
  });
  return [results]
    .flat()
    .flatMap((result) => result.output)
    .map((file) => (file.type === "chunk" ? file.code : ""))
    .join("");
}

const kilobytes = (bytes) => `${(bytes / 1000).toFixed(1)} kB`;
const row = (name, text) =>
  `| ${name} | ${kilobytes(Buffer.byteLength(text))} | ${kilobytes(gzipSync(text).length)} |`;

const rows = ["| @vps/ui | min | gzip |", "| -- | -- | -- |"];
for (const [name, code] of Object.entries(entries)) {
  rows.push(row(`${name}, JS`, await bundle(code)));
}
rows.push(row("styles.css", readFileSync(join(dist, "styles.css"), "utf8")));

const table = rows.join("\n");
console.log(table);
const summary = process.env.GITHUB_STEP_SUMMARY;
if (summary) appendFileSync(summary, `${table}\n`);
