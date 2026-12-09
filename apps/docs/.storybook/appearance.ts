// The two toolbar switches (PLT-40): theme and density.
import { defaultDensity, type DensityName, type ThemeName } from "@vps/ui/tokens";

export interface Appearance {
  theme: ThemeName;
  density: DensityName;
}

export const initialAppearance: Appearance = {
  theme: "light",
  density: defaultDensity,
};

/** Reads Storybook globals, which can come from the URL and so are not trusted. */
export function readAppearance(globals: Record<string, unknown> = {}): Appearance {
  const { theme, density } = globals;
  return {
    theme: theme === "light" || theme === "dark" ? theme : initialAppearance.theme,
    density:
      density === "compact" || density === "comfortable"
        ? density
        : initialAppearance.density,
  };
}

/** Sets the attributes that the generated token CSS switches on. */
export function applyAppearance(
  element: HTMLElement,
  { theme, density }: Appearance,
): void {
  element.dataset.theme = theme;
  element.dataset.density = density;
}
