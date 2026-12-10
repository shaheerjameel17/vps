// Shared flat config. The root eslint.config.mjs re-exports it.
import tseslint from "typescript-eslint";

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
);
