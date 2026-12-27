import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";

/**
 * The app is in English only, and React Aria brings its texts in 34 languages. This leaves the
 * others out of the build (ENG-006 §20.3).
 */
const englishOnly: Plugin = {
  name: "react-aria-english-only",
  enforce: "pre",
  load(id) {
    const language = /\/dist\/private\/intl\/.+\/([a-z]{2}-[A-Z]{2})\.m?js$/.exec(id);
    if (!language || language[1] === "en-US") return null;
    return "export default {};";
  },
};

export default defineConfig({
  plugins: [englishOnly, react()],
  build: {
    // Read by scripts/size.ts.
    manifest: true,
  },
});
