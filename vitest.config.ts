import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    // One project per workspace package (ENG-002 §1), and the repository scripts.
    projects: ["apps/*", "packages/*", "server/*", "ops"],
    passWithNoTests: true,
  },
});
