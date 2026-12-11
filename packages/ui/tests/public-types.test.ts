// The public types are ours (Linear ENG-006 §19.7, ADR-013 §3.3; PLT-84). What a consumer
// reads is the built dist/index.d.ts and the declarations it reaches, so those are checked
// (PLT-87): none of them may name React Aria, since a consumer must never import from it to
// type a prop. `pnpm test` builds the package first.
import { existsSync } from "node:fs";
import { join, relative } from "node:path";
import ts from "typescript";
import { beforeAll, describe, expect, it } from "vitest";

const dist = join(import.meta.dirname, "../dist");
const entry = join(dist, "index.d.ts");

/** The packages whose types must stay inside `@vps/ui`. */
const foundation =
  /["'](react-aria-components|react-aria|@react-aria\/[^"']+|react-stately|lucide-react)["']/g;

/** Every reference to the foundation in a declaration: an import, an export or an import type. */
function foundationReferences(declaration: string): string[] {
  return [...declaration.matchAll(foundation)].map((match) => match[1] ?? "");
}

interface Published {
  files: Map<string, string>;
  errors: string[];
}

/** Reads `dist/index.d.ts` and every declaration of ours that it reaches, as a consumer does. */
function publishedDeclarations(): Published {
  const program = ts.createProgram({
    rootNames: [entry],
    options: {
      strict: true,
      noEmit: true,
      target: ts.ScriptTarget.ES2024,
      module: ts.ModuleKind.Preserve,
      moduleResolution: ts.ModuleResolutionKind.Bundler,
      jsx: ts.JsxEmit.ReactJSX,
      lib: ["lib.es2024.d.ts", "lib.dom.d.ts"],
      types: [],
    },
  });
  const ours = program
    .getSourceFiles()
    .filter((file) => !relative(dist, file.fileName).startsWith(".."));
  const errors = ours
    .flatMap((file) => [
      ...program.getSyntacticDiagnostics(file),
      ...program.getSemanticDiagnostics(file),
    ])
    .map((diagnostic) => ts.flattenDiagnosticMessageText(diagnostic.messageText, "\n"));
  const files = new Map(
    ours.map((file) => [relative(dist, file.fileName), file.text] as const),
  );
  return { files, errors };
}

describe("PLT-84 public types are our own (ENG-006 §19.7)", () => {
  let published: Published = { files: new Map(), errors: [] };

  beforeAll(() => {
    if (!existsSync(entry)) {
      throw new Error("dist is missing: run pnpm --filter @vps/ui build");
    }
    published = publishedDeclarations();
  });

  it("builds declarations that type check", () => {
    expect(published.errors).toEqual([]);
    expect([...published.files.keys()]).toContain("index.d.ts");
    expect([...published.files.keys()]).toContain("types.d.ts");
  });

  it("names no React Aria or Lucide package in any published declaration", () => {
    const leaks = [...published.files].flatMap(([file, text]) =>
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

  it("uses the shared HeadingLevel type on SidebarSectionProps instead of an inline literal union", () => {
    const sidebarDecl = published.files.get("components/Sidebar.d.ts");
    expect(sidebarDecl).toBeDefined();
    expect(sidebarDecl).toMatch(/headingLevel\?:\s*HeadingLevel;/);
    expect(sidebarDecl).not.toMatch(/headingLevel\?:\s*2\s*\|\s*3\s*\|\s*4/);
  });
});
