// Module boundary rules (ENG-001 §2). Paths are relative to the repository root.
// A server module is server/<vps|platform>/<module>/.

const anyModule = "^server/(vps|platform)/[^/]+/";
const publicFolder = "^server/(vps|platform)/[^/]+/public/";
const throughPublic =
  "Import another module only through its public/ folder (ENG-001 §2).";
const reactAriaPackages = [
  "node_modules/(react-aria-components|react-aria|react-stately)(/|$)",
  "node_modules/@react-aria/",
  "^(react-aria-components|react-aria|react-stately)(/|$)",
  "^@react-aria/",
];
const lucidePackage = ["node_modules/lucide-react(/|$)", "^lucide-react(/|$)"];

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
      name: "server-packages-contracts-and-domain",
      severity: "error",
      comment:
        "The only packages a server module may import are contracts and domain; its tests may also import test-kit (ENG-001 §2).",
      from: { path: "^server/", pathNot: "^server/(vps|platform)/[^/]+/tests/" },
      to: { path: "^(packages|apps)/", pathNot: "^packages/(contracts|domain)/" },
    },
    {
      name: "server-tests-contracts-domain-and-test-kit",
      severity: "error",
      comment:
        "The tests of a server module may import only contracts, domain and test-kit (ENG-001 §2).",
      from: { path: "^server/(vps|platform)/[^/]+/tests/" },
      to: {
        path: "^(packages|apps)/",
        pathNot: "^packages/(contracts|domain|test-kit)/",
      },
    },
    {
      name: "test-kit-in-tests-only",
      severity: "error",
      comment: "Production code never imports test-kit (ENG-001 §2).",
      from: {
        path: "^(apps|packages|server)/",
        pathNot: "(^packages/test-kit/|/tests/)",
      },
      to: { path: "^packages/test-kit/" },
    },
    {
      name: "cloudflare-worker-entry-only",
      severity: "error",
      comment:
        "Cloudflare types and bindings are read only in the Worker entry (ADR-007 §6).",
      from: { pathNot: "^apps/api/src/worker\\.ts$" },
      to: { path: ["node_modules/@cloudflare/", "^cloudflare:", "^@cloudflare/"] },
    },
    {
      name: "domain-imports-nothing",
      severity: "error",
      comment:
        "domain is pure: it imports no other package, no library and nothing of Node (ENG-001 §2).",
      from: { path: "^packages/domain/src/" },
      to: { pathNot: "^packages/domain/src/" },
    },
    {
      name: "contracts-ui-not-domain",
      severity: "error",
      comment: "contracts and ui import nothing domain-specific (ENG-001 §2).",
      from: { path: "^packages/(contracts|ui)/" },
      to: { path: "^(server|apps)/|^packages/(feature-|domain/)" },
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
      name: "react-aria-ui-only",
      severity: "error",
      comment:
        "React Aria and React Stately may be imported only by packages/ui (ADR-013 §3.3).",
      from: { pathNot: "^packages/ui/" },
      to: { path: reactAriaPackages },
    },
    {
      name: "lucide-ui-only",
      severity: "error",
      comment:
        "lucide-react may be imported only by packages/ui via the icon registry (ENG-006 §18.4).",
      from: { pathNot: "^packages/ui/" },
      to: { path: lucidePackage },
    },
    {
      name: "lucide-icon-registry-only",
      severity: "error",
      comment:
        "Direct lucide-react imports inside packages/ui are allowed only in the icon registry files (src/icons/lucide.ts, src/icons/registry.ts, src/icons/Icon.tsx) and tests/icons.test.tsx (ENG-006 §18.4).",
      from: {
        path: "^packages/ui/",
        pathNot:
          "^packages/ui/(src/icons/(lucide\\.ts|registry\\.ts|Icon\\.tsx)|tests/icons\\.test\\.tsx)$",
      },
      to: { path: lucidePackage },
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
        "^packages/ui/\\.release/",
        // What Wrangler writes while "pnpm dev" runs.
        "^apps/[^/]+/\\.wrangler/",
        "^packages/ui/dist/(?!(index|internal)\\.d\\.ts$)",
      ],
    },
  },
};
