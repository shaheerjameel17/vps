// The public types are ours (Linear ENG-006 §19.7, ADR-013 §3.3; PLT-84). The declarations of
// `src/index.ts` are emitted, as `tsc --emitDeclarationOnly` would, into a temporary folder, and
// none of them may name React Aria: a consumer must never import from it to type a prop.
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import ts from "typescript";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const packageRoot = join(import.meta.dirname, "..");

/** The packages whose types must stay inside `@vps/ui`. */
const foundation =
  /["'](react-aria-components|react-aria|@react-aria\/[^"']+|react-stately)["']/g;

/** Every reference to the foundation in a declaration: an import, an export or an import type. */
function foundationReferences(declaration: string): string[] {
  return [...declaration.matchAll(foundation)].map((match) => match[1] ?? "");
}

interface Emitted {
  files: Map<string, string>;
  errors: string[];
}

/** Emits the declarations of `src/index.ts` and what it reaches, with the package's settings. */
function emitDeclarations(outDir: string): Emitted {
  const configPath = join(packageRoot, "tsconfig.json");
  const config = ts.readConfigFile(configPath, (path) => ts.sys.readFile(path));
  const parsed = ts.parseJsonConfigFileContent(config.config, ts.sys, packageRoot);
  // The ambient declarations the sources rely on, such as the one for CSS imports.
  const ambient = parsed.fileNames.filter(
    (file) => file.startsWith(join(packageRoot, "src")) && file.endsWith(".d.ts"),
  );
  const program = ts.createProgram({
    rootNames: [join(packageRoot, "src/index.ts"), ...ambient],
    options: {
      ...parsed.options,
      noEmit: false,
      declaration: true,
      emitDeclarationOnly: true,
      outDir,
      rootDir: packageRoot,
    },
  });
  const result = program.emit();
  const errors = ts
    .getPreEmitDiagnostics(program)
    .concat(result.diagnostics)
    .map((diagnostic) => ts.flattenDiagnosticMessageText(diagnostic.messageText, "\n"));
  const files = new Map<string, string>();
  for (const path of ts.sys.readDirectory(outDir, [".d.ts"])) {
    files.set(path.slice(outDir.length + 1), ts.sys.readFile(path) ?? "");
  }
  return { files, errors };
}

describe("PLT-84 public types are our own (ENG-006 §19.7)", () => {
  let outDir = "";
  let emitted: Emitted = { files: new Map(), errors: [] };

  beforeAll(() => {
    outDir = mkdtempSync(join(tmpdir(), "vps-ui-dts-"));
    emitted = emitDeclarations(outDir);
  });

  afterAll(() => {
    if (outDir) rmSync(outDir, { recursive: true, force: true });
  });

  it("emits the declarations without an error", () => {
    expect(emitted.errors).toEqual([]);
    expect([...emitted.files.keys()]).toContain("src/index.d.ts");
    expect([...emitted.files.keys()]).toContain("src/types.d.ts");
  });

  it("names no React Aria package in any emitted declaration", () => {
    const leaks = [...emitted.files].flatMap(([file, text]) =>
      foundationReferences(text).map((name) => `${file}: ${name}`),
    );
    expect(leaks).toEqual([]);
  });

  it("finds a reference in every form a declaration can take", () => {
    expect(
      foundationReferences(
        [
          'import { type Key } from "react-aria-components";',
          'export type { PressEvent } from "react-aria";',
          'type A = import("@react-aria/interactions").PressEvent;',
          "import type { Selection } from 'react-stately';",
        ].join("\n"),
      ),
    ).toEqual([
      "react-aria-components",
      "react-aria",
      "@react-aria/interactions",
      "react-stately",
    ]);
    expect(foundationReferences('import type { ReactNode } from "react";')).toEqual([]);
  });
});
