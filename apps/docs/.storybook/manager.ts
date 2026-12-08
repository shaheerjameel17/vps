// Keeps the docs chrome in step with the toolbar's theme and density.
import { GLOBALS_UPDATED, SET_GLOBALS } from "storybook/internal/core-events";
import { addons } from "storybook/manager-api";
import { applyAppearance, initialAppearance, readAppearance } from "./appearance";
import { themes } from "./theme";

applyAppearance(document.documentElement, initialAppearance);
addons.setConfig({ theme: themes[initialAppearance.theme] });

addons.register("vps/appearance", (api) => {
  const sync = () => {
    const appearance = readAppearance(api.getGlobals());
    applyAppearance(document.documentElement, appearance);
    api.setOptions({ theme: themes[appearance.theme] });
  };
  api.on(SET_GLOBALS, sync);
  api.on(GLOBALS_UPDATED, sync);
});
