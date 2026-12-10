// Module boundary rules (ENG-001 §2). Paths are relative to the repository root.
// A server module is server/<vps|platform>/<module>/.

const anyModule = "^server/(vps|platform)/[^/]+/";
const publicFolder = "^server/(vps|platform)/[^/]+/public/";
const throughPublic =
  "Import another module only through its public/ folder (ENG-001 §2).";

/** @type {import("dependency-cruiser").IConfiguration} */
export default {
  forbidden: [
    {
      name: "module-public-only",
      severity: "error",
      comment: throughPublic,
      from: { path: "^server/(vps|platform)/([^/]+)/" },
      to: { path: anyModule, pathNot: ["^server/$1/$2/", publicFolder] },
    },
    {
      name: "outside-modules-public-only",
      severity: "error",
      comment: throughPublic,
      from: { pathNot: anyModule },
      to: { path: anyModule, pathNot: publicFolder },
    },
    {
      name: "platform-not-vps",
      severity: "error",
      comment: "A platform module must not import a VPS module (ENG-001 §2).",
      from: { path: "^server/platform/" },
      to: { path: "^server/vps/" },
    },
    {
      name: "server-packages-contracts-only",
      severity: "error",
      comment: "The only package a server module may import is contracts (ENG-001 §2).",
      from: { path: "^server/" },
      to: { path: "^(packages|apps)/", pathNot: "^packages/contracts/" },
    },
    {
      name: "contracts-ui-not-domain",
      severity: "error",
      comment: "contracts and ui import nothing domain-specific (ENG-001 §2).",
      from: { path: "^packages/(contracts|ui)/" },
      to: { path: "^(server|apps)/|^packages/feature-" },
    },
    {
      name: "feature-allowed-imports",
      severity: "error",
      comment:
        "A feature package may import only ui, api-client and contracts (ENG-001 §2).",
      from: { path: "^packages/(feature-[^/]+)/" },
      to: {
        path: "^(packages|server|apps)/",
        pathNot: "^packages/($1|ui|api-client|contracts)/",
      },
    },
    {
      name: "ui-internal-docs-only",
      severity: "error",
      comment:
        "@vps/ui/internal holds docs and test helpers; only apps/docs may import it (PLT-85).",
      from: { pathNot: "^apps/docs/" },
      // The source, and the built declarations that "@vps/ui/internal" resolves to.
      to: { path: "^packages/ui/(src/internal\\.ts|dist/internal\\.(d\\.ts|js))$" },
    },
    {
      name: "api-client-contracts-only",
      severity: "error",
      comment: "api-client may import only contracts (ENG-001 §2).",
      from: { path: "^packages/api-client/" },
      to: {
        path: "^(packages|server|apps)/",
        pathNot: "^packages/(api-client|contracts)/",
      },
    },
    {
      name: "not-resolvable",
      severity: "error",
      comment:
        "This import cannot be resolved, so no boundary can be checked. Declare the workspace dependency or fix the path.",
      from: {},
      to: { couldNotResolve: true },
    },
  ],
  options: {
    // Type-only imports cross module boundaries too.
    tsPreCompilationDeps: true,
    doNotFollow: { path: "node_modules" },
    // Resolve packages the way TypeScript and Node do, through "exports".
    enhancedResolveOptions: {
      exportsFields: ["exports"],
      conditionNames: ["types", "import", "require", "node", "default"],
    },
    exclude: {
      // The built entries of @vps/ui stay in the graph: an import of the package resolves
      // to them, and the rules have to see it (PLT-87).
      path: [
        "^packages/config/boundaries/fixtures/",
        "^(apps|server)/[^/]+/(dist|coverage)/",
        "^packages/(?!ui/)[^/]+/(dist|coverage)/",
        "^packages/ui/coverage/",
        "^packages/ui/dist/(?!(index|internal)\\.d\\.ts$)",
      ],
    },
  },
};
