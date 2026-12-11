// Storybook's theme object cannot read CSS variables, so every colour and radius
// here comes from the resolved constants generated from the tokens (ENG-006).
import { type ThemeName } from "@vps/ui";
import { resolvedThemes } from "@vps/ui/internal";
import { create } from "storybook/theming/create";

function themeFor(name: ThemeName) {
  const token = resolvedThemes[name];
  return create({
    base: name,
    brandTitle: "Vulto UI",

    // The accent is for focus, links and selection only (ENG-006 §13.3, §16).
    colorPrimary: token["color.accent.default"],
    colorSecondary: token["color.accent.default"],

    appBg: token["color.bg.canvas"],
    appContentBg: token["color.bg.surface"],
    appPreviewBg: token["color.bg.surface"],
    appHoverBg: token["color.bg.hover"],
    appBorderColor: token["color.border.subtle"],
    appBorderRadius: Number.parseInt(token["radius.control"], 10),

    // Defined with their fallback stacks in styles/fonts.css.
    fontBase: "var(--docs-font-ui)",
    fontCode: "var(--docs-font-mono)",

    textColor: token["color.text.primary"],
    textInverseColor: token["color.text.inverse"],
    textMutedColor: token["color.text.muted"],

    barBg: token["color.bg.surface"],
    barTextColor: token["color.text.secondary"],
    barHoverColor: token["color.text.primary"],
    barSelectedColor: token["color.accent.default"],

    buttonBg: token["color.bg.surface"],
    buttonBorder: token["color.border.default"],
    booleanBg: token["color.bg.subtle"],
    booleanSelectedBg: token["color.bg.surface"],

    inputBg: token["color.bg.surface"],
    inputBorder: token["color.border.field"],
    inputTextColor: token["color.text.primary"],
    inputBorderRadius: Number.parseInt(token["radius.control"], 10),
  });
}

export const themes = { light: themeFor("light"), dark: themeFor("dark") };
