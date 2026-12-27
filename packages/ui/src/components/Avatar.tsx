// Avatar and Avatar group (Linear ENG-006 §5, §6, §13.4, §14.1, §16 item 3, §22.4; PLT-30,
// PLT-69, PLT-156). White initials centred on a solid circle, with an image when there is one and the initials
// as the fallback. It is static, so it needs no React Aria (ADR-013 §3.4). The colour is one
// of the ten avatar colours of §22.4, chosen from the name, so a person keeps the same
// colour in every list and every session.
import { useEffect, useRef, useState } from "react";
import { Icon, UserPlus } from "../icons";
import { color } from "../tokens/generated/tokens";
import type { Person } from "../types";

/**
 * The sizes of PLT-30: 16, 20, 24 and 32. ENG-006 holds only `size.avatar.row` (20), so the
 * others reuse tokens that have the same value: size.icon.md, space.24 and space.32. The
 * stylesheet maps each size, and the gap is reported in the PR.
 */
export const avatarSizes = ["xs", "sm", "md", "lg"] as const;
export type AvatarSize = (typeof avatarSizes)[number];
/** `sm` is `size.avatar.row`, the avatar of a list row (§13.4). */
export const defaultAvatarSize: AvatarSize = "sm";

/** How many letters each size shows. A 16 px circle holds one letter, not two. */
export const avatarLetters: Readonly<Record<AvatarSize, 1 | 2>> = {
  xs: 1,
  sm: 2,
  md: 2,
  lg: 2,
};

/** The number of avatar colours: `avatar.1` to `avatar.10` (§22.4). `avatar.on` is the text. */
export const avatarColorCount = Object.keys(color.avatar).filter(
  (key) => key !== "on",
).length;

const wordStart = /[\p{L}\p{N}]/u;

/**
 * The initials of a name: the first letter of the first and the last word, in capitals. A
 * name of one word has one initial. Punctuation and brackets at the start of a word are
 * skipped, so "(Contractor) Ada Lovelace" is "AL".
 */
export function avatarInitials(name: string, letters: 1 | 2 = 2): string {
  const initials = name
    .normalize("NFC")
    .split(/\s+/)
    .map((word) => Array.from(word).find((character) => wordStart.test(character)))
    .filter((initial): initial is string => initial !== undefined)
    .map((initial) => initial.toLocaleUpperCase());
  const first = initials[0];
  if (first === undefined) return "?";
  const last = initials[initials.length - 1] ?? first;
  return letters === 1 || initials.length === 1 ? first : `${first}${last}`;
}

/**
 * The colour of a name, 1 to 10: FNV-1a over the name with its case and spacing removed,
 * taken modulo the ten colours. The same name always gets the same colour.
 */
export function avatarColor(name: string): number {
  let hash = 0x811c9dc5;
  for (const unit of name.normalize("NFC").trim().replaceAll(/\s+/g, " ").toLowerCase()) {
    for (let index = 0; index < unit.length; index += 1) {
      hash = Math.imul(hash ^ unit.charCodeAt(index), 0x01000193) >>> 0;
    }
  }
  return (hash % avatarColorCount) + 1;
}

export interface AvatarProps {
  /** The person's full name. It is the accessible name, and the initials come from it. */
  name: string;
  /** A photo. If it fails to load, the initials show instead. */
  src?: string;
  size?: AvatarSize;
  /**
   * Hides the avatar from assistive technology. Use it when the name is written next to it,
   * as in a user card, so the name is not read twice.
   */
  decorative?: boolean;
  /**
   * A seat that nobody has yet: a dashed circle in place of the person. Give it the words of
   * the seat as its `name`: "Unfilled".
   */
  isUnfilled?: boolean;
}

/** Circular user avatar rendering an image or deterministic initials fallback. */
export function Avatar({
  name,
  src,
  size = defaultAvatarSize,
  decorative = false,
  isUnfilled = false,
}: AvatarProps) {
  const image = useRef<HTMLImageElement>(null);
  const [loaded, setLoaded] = useState<string>();
  const [failed, setFailed] = useState<string>();

  // An image that finished before this component hydrated has already fired its events.
  useEffect(() => {
    const element = image.current;
    if (!element?.complete || !src) return;
    if (element.naturalWidth > 0) setLoaded(src);
    else setFailed(src);
  }, [src]);

  const showImage = !isUnfilled && src !== undefined && failed !== src;
  const isLoaded = showImage && loaded === src;
  return (
    <span
      className="vps-avatar"
      data-size={size}
      data-color={isUnfilled ? undefined : avatarColor(name)}
      data-unfilled={isUnfilled ? "" : undefined}
      data-image={isLoaded ? "loaded" : undefined}
      role={decorative ? undefined : "img"}
      aria-label={decorative ? undefined : name}
      aria-hidden={decorative ? true : undefined}
    >
      {isUnfilled ? (
        // The smallest circle has no room for an icon: the dashes alone say it.
        size === "xs" ? null : (
          <Icon icon={UserPlus} size={size === "lg" ? "lg" : "sm"} color="inherit" />
        )
      ) : (
        <span className="vps-avatar__initials" aria-hidden="true">
          {avatarInitials(name, avatarLetters[size])}
        </span>
      )}
      {showImage ? (
        <img
          ref={image}
          className="vps-avatar__image"
          src={src}
          alt=""
          onLoad={() => setLoaded(src)}
          onError={() => setFailed(src)}
        />
      ) : null}
    </span>
  );
}

export interface AvatarGroupProps {
  /** Names the group for assistive technology: "Assignees". */
  "aria-label": string;
  people: readonly Person[];
  /** How many avatars to show before the "+N". It is 3 unless set. */
  max?: number;
  size?: AvatarSize;
  /** The accessible name of the overflow: "2 more" unless set. */
  overflowLabel?: (hidden: number) => string;
}

export const defaultAvatarGroupMax = 3;

/** "2 more": the count of the people the group does not show. */
export const defaultOverflowLabel = (hidden: number) => `${hidden} more`;

/** What the "+N" shows. Three characters are the most a circle holds, so 100 or more is "99+". */
export const overflowText = (hidden: number) => (hidden > 99 ? "99+" : `+${hidden}`);

/** Stacked row of avatars with an overflow count badge when exceeding `max`. */
export function AvatarGroup({
  "aria-label": label,
  people,
  max = defaultAvatarGroupMax,
  size = defaultAvatarSize,
  overflowLabel = defaultOverflowLabel,
}: AvatarGroupProps) {
  const shown = people.slice(0, Math.max(0, max));
  const hidden = people.slice(shown.length);
  const text = overflowText(hidden.length);
  return (
    <span className="vps-avatar-group" role="group" aria-label={label} data-size={size}>
      {shown.map((person, index) => (
        <Avatar
          key={`${person.name}-${index}`}
          name={person.name}
          src={person.avatarSrc}
          size={size}
        />
      ))}
      {hidden.length > 0 ? (
        <span
          className="vps-avatar vps-avatar--overflow"
          data-size={size}
          data-chars={text.length}
          role="img"
          aria-label={overflowLabel(hidden.length)}
          // The names are in the tooltip; the accessible name stays short.
          title={hidden.map((person) => person.name).join(", ")}
        >
          <span className="vps-avatar__initials" aria-hidden="true">
            {text}
          </span>
        </span>
      ) : null}
    </span>
  );
}
