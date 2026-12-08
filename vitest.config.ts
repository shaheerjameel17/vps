import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    // One project per workspace package (ENG-002 §1).
    projects: ["apps/*", "packages/*", "server/*"],
    passWithNoTests: true,
  },
});
