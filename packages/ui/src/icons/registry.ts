import type { RegistryIcon } from "./Icon";
import * as lucide from "./lucide";

export type IconName = keyof typeof lucide;

/** Every icon Vulto uses, by its export name. */
export const icons: Readonly<Record<IconName, RegistryIcon>> = lucide;

export const iconNames = (Object.keys(lucide) as IconName[]).sort((a, b) =>
  a.localeCompare(b),
);
