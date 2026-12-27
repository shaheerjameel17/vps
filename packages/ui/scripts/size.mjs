// `pnpm size` (Linear PLT-87, PLT-89 B1, ADR-013 §4, audit A-14): what a consumer of
// the built package downloads, minified and gzipped, compared against packages/ui/size-limit.json.
// React is the consumer's own, so it is left out. Run after the build.
// In CI the table is also written to the job summary. Fails if any entry exceeds its budget.
import { appendFileSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { gzipSync } from "node:zlib";
import { build } from "vite";
import { compareSizes } from "./size-limit.mjs";

const dist = join(import.meta.dirname, "../dist");
const limitsPath = join(import.meta.dirname, "../size-limit.json");
const index = JSON.stringify(join(dist, "index.js"));
const only = (...names) =>
  `import { ${names.join(", ")} } from ${index}; globalThis.ui = [${names.join(", ")}];`;

// What a screen downloads, then the heavy components one by one (audit A-27, PLT-113). They
// share most of their code, so the parts of a screen add up to more than the screen.
const entries = {
  "Whole package, JS": `import * as ui from ${index}; globalThis.ui = ui;`,
  "Form screen, JS": only(
    "Button",
    "Combobox",
    "DatePicker",
    "Dialog",
    "DurationField",
    "Select",
    "TextField",
  ),
  "List screen, JS": only(
    "AppShell",
    "Button",
    "GroupedList",
    "PageHeader",
    "PeekPanel",
    "StatusLabel",
    "Table",
    "ViewToolbar",
  ),
  "Button only, JS": only("Button"),
  "Board, JS": only("Board", "BoardCard", "BoardColumn"),
  "Combobox, JS": only("Combobox"),
  "FormDialog, JS": only("FormDialog"),
  "PageTitle, JS": only("PageTitle"),
  "DatePicker, JS": only("DatePicker"),
  "PlannerGrid, JS": only("PlannerGrid"),
  "Table, JS": only("Table"),
  "ActivityStream, JS": only("ActivityStream", "CommentComposer"),
  "Timeline, JS": only("Timeline"),
  "WeekGrid, JS": only("WeekGrid"),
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

const measure = (name, text) => ({
  name,
  min: Buffer.byteLength(text),
  gzip: gzipSync(text).length,
});

const measured = await Promise.all(
  Object.entries(entries).map(async ([name, code]) => measure(name, await bundle(code))),
);
measured.push(measure("styles.css", readFileSync(join(dist, "styles.css"), "utf8")));

if (process.argv.includes("--json")) {
  console.log(JSON.stringify(measured, null, 2));
  process.exit(0);
}

const limits = JSON.parse(readFileSync(limitsPath, "utf8"));
const result = compareSizes(measured, limits);

console.log(result.table);
const summary = process.env.GITHUB_STEP_SUMMARY;
if (summary) appendFileSync(summary, `${result.table}\n`);

if (!result.ok) {
  for (const error of result.errors) {
    console.error(`ERROR: ${error}`);
  }
  process.exitCode = 1;
}
