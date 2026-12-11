// Public component prop-name guard (Linear ENG-006 §19.7, §20.3; PLT-104).
// Fails when a public `*Props` export uses deprecated/drifted names instead of
// `isPending`, `loadingRowCount`, `renderEmptyState()`, or `selectedKey(s)`/`onSelectionChange`.
import { existsSync } from "node:fs";
import { join } from "node:path";
import ts from "typescript";
import { beforeAll, describe, expect, it } from "vitest";

const entry = join(import.meta.dirname, "../dist/index.d.ts");

const selectionInputProps = new Set([
  "SelectProps",
  "ComboboxProps",
  "MultiSelectProps",
  "RadioGroupProps",
  "CheckboxGroupProps",
  "SegmentedControlProps",
  "TabsProps",
  "ListProps",
  "TableProps",
  "PlannerGridProps",
]);

interface ExportedProps {
  name: string;
  properties: Map<string, { isFunction: boolean }>;
}

function loadExportedProps(): ExportedProps[] {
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
  const checker = program.getTypeChecker();
  const sourceFile = program.getSourceFile(entry);
  if (!sourceFile) return [];
  const moduleSymbol = checker.getSymbolAtLocation(sourceFile);
  if (!moduleSymbol) return [];

  const result: ExportedProps[] = [];
  for (const sym of checker.getExportsOfModule(moduleSymbol)) {
    if (!sym.name.endsWith("Props")) continue;
    const resolved =
      sym.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(sym) : sym;
    const type = checker.getDeclaredTypeOfSymbol(resolved);
    const properties = new Map<string, { isFunction: boolean }>();
    for (const prop of type.getProperties()) {
      const propType = checker.getTypeOfSymbolAtLocation(prop, sourceFile);
      const nonNullable = checker.getNonNullableType(propType);
      const isFunction =
        nonNullable.getCallSignatures().length > 0 ||
        (nonNullable.isUnion() &&
          nonNullable.types.some((t) => t.getCallSignatures().length > 0));
      properties.set(prop.name, { isFunction });
    }
    result.push({ name: sym.name, properties });
  }
  return result;
}

describe("PLT-104 public prop names follow ENG-006 §19.7", () => {
  let allProps: ExportedProps[] = [];

  beforeAll(() => {
    if (!existsSync(entry)) {
      throw new Error("dist is missing: run pnpm --filter @vps/ui build");
    }
    allProps = loadExportedProps();
  });

  it("finds public component Props exports", () => {
    const names = allProps.map((p) => p.name);
    expect(names).toContain("ComboboxProps");
    expect(names).toContain("PlannerGridProps");
    expect(names).toContain("RadioGroupProps");
  });

  it("rejects isLoading, loadingRows, and non-function emptyState on all public Props", () => {
    const violations: string[] = [];
    for (const { name, properties } of allProps) {
      if (properties.has("isLoading")) {
        violations.push(`${name}: use isPending instead of isLoading`);
      }
      if (properties.has("loadingRows")) {
        violations.push(`${name}: use loadingRowCount instead of loadingRows`);
      }
      const emptyState = properties.get("emptyState");
      if (emptyState && !emptyState.isFunction) {
        violations.push(
          `${name}: use renderEmptyState() instead of non-function emptyState`,
        );
      }
    }
    expect(violations).toEqual([]);
  });

  it("rejects value + onChange on selection inputs", () => {
    const violations: string[] = [];
    for (const { name, properties } of allProps) {
      if (!selectionInputProps.has(name)) continue;
      if (properties.has("value") && properties.has("onChange")) {
        violations.push(
          `${name}: use selectedKey/selectedKeys + onSelectionChange instead of value + onChange`,
        );
      }
    }
    expect(violations).toEqual([]);
  });
});
