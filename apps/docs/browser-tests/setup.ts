// The environment of the browser run. Unlike the jsdom run, nothing is stubbed.
import { pageLevelRules } from "../.storybook/a11y";
import { loadStorybook, makeAnimationsInstant } from "../story-tests/shared-setup";
import sans from "../node_modules/geist/dist/fonts/geist-sans/Geist-Variable.woff2?url";
import mono from "../node_modules/geist/dist/fonts/geist-mono/GeistMono-Variable.woff2?url";
import fonts from "../styles/fonts.css?raw";

makeAnimationsInstant();

// The product's fonts, so that text is measured and painted as on the docs site. The
// stylesheet is the site's own, with the font addresses pointed at the installed files.
const faces = document.createElement("style");
faces.textContent = fonts
  .replace("../fonts/Geist-Variable.woff2", sans)
  .replace("../fonts/GeistMono-Variable.woff2", mono);
document.head.append(faces);
await document.fonts.load('1rem "Geist"');
await document.fonts.load('1rem "Geist Mono"');

// Storybook's preview page gives its body these. preview.css takes the page's colours from
// the first, so without it a dark story would be checked on a white page.
document.body.classList.add("sb-show-main", "sb-main-padded");
const padded = document.createElement("style");
padded.textContent = "body.sb-main-padded { margin: 0; padding: 1rem; }";
document.head.append(padded);

// The a11y addon runs every axe rule that is not turned off here, colour contrast included.
await loadStorybook(pageLevelRules);
