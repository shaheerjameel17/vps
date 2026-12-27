// Shared flat config. The root eslint.config.mjs re-exports it.
import jsxA11y from "eslint-plugin-jsx-a11y";
import reactHooks from "eslint-plugin-react-hooks";
import tseslint from "typescript-eslint";

const reactFiles = [
  "packages/{ui,api-client,feature-*}/src/**/*.{ts,tsx}",
  "apps/{docs,web}/src/**/*.{ts,tsx}",
];

export default tseslint.config(
  {
    ignores: [
      "design-reference/**",
      "pnpm-lock.yaml",
      "**/node_modules/**",
      "**/dist/**",
      "**/coverage/**",
      "**/.turbo/**",
      "**/.release/**",
      "**/.wrangler/**",
      ".worktrees/**",
      ".claude/**",
    ],
  },
  tseslint.configs.strict,
  {
    rules: {
      "@typescript-eslint/no-explicit-any": "error",
      "@typescript-eslint/ban-ts-comment": [
        "error",
        {
          "ts-ignore": "allow-with-description",
          "ts-expect-error": "allow-with-description",
          "ts-nocheck": true,
        },
      ],
    },
  },
  {
    files: reactFiles,
    ...reactHooks.configs.flat.recommended,
    rules: {
      ...reactHooks.configs.flat.recommended.rules,
      "react-hooks/rules-of-hooks": "error",
      "react-hooks/exhaustive-deps": "error",
    },
  },
  {
    ...jsxA11y.flatConfigs.recommended,
    files: reactFiles,
  },
);
