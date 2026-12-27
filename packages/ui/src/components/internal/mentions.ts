// Mentions in plain text (Linear ENG-006 §23.1; PLT-130): "@" and a person's whole name. The
// composer and the stream read them the same way, so what is picked is what is shown. The text does
// not say which of two people with one name is meant, so the composer remembers who was picked
// (PLT-166).
import type { Key } from "../../types";

export interface MentionPart {
  text: string;
  /** The name, when the part is a mention: "Bilal Ahmed" for "@Bilal Ahmed". */
  name?: string;
}

const escaped = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** The text in parts, with each "@name" of a known person apart. Longer names win. */
export function mentionParts(text: string, names: readonly string[]): MentionPart[] {
  const known = names.filter(Boolean).sort((one, other) => other.length - one.length);
  if (known.length === 0) return [{ text }];
  // Not in the middle of a word, such as an email address, and not a part of a longer name.
  const mention = new RegExp(
    `(?<![\\p{L}\\p{N}])@(${known.map(escaped).join("|")})(?![\\p{L}\\p{N}])`,
    "gu",
  );
  const parts: MentionPart[] = [];
  let end = 0;
  for (const match of text.matchAll(mention)) {
    if (match.index > end) parts.push({ text: text.slice(end, match.index) });
    parts.push({ text: match[0], name: match[1] });
    end = match.index + match[0].length;
  }
  if (end < text.length) parts.push({ text: text.slice(end) });
  return parts;
}

/** What is typed after an "@" just before the caret, and where that "@" is. */
export function mentionQuery(text: string, caret: number) {
  // A name may have spaces in it, so the search goes on over them: it ends when nobody matches.
  const match = /(?:^|[\s(])@((?:[^\s@][^@\n]*)?)$/u.exec(text.slice(0, caret));
  const query = match?.[1];
  return query === undefined ? null : { query, start: caret - query.length - 1 };
}

/** A person who was picked from the list, and where the "@" of the mention is. */
export interface PickedMention {
  key: Key;
  name: string;
  start: number;
}

/** The picked mentions after an edit: those before it stay, those after it move along, and those
    it changes are gone. The caret after the edit tells which of two equal texts was deleted. */
export function movePicked(
  picked: readonly PickedMention[],
  before: string,
  after: string,
  caret: number,
): PickedMention[] {
  const shorter = Math.min(before.length, after.length);
  const rest = after.slice(caret);
  let tail = before.endsWith(rest) ? rest.length : 0;
  let start = 0;
  while (start < shorter - tail && before[start] === after[start]) start += 1;
  while (tail < shorter - start && before.at(-1 - tail) === after.at(-1 - tail))
    tail += 1;
  return picked.flatMap((mention) => {
    if (mention.start + mention.name.length + 1 <= start) return [mention];
    if (mention.start < before.length - tail) return [];
    return [{ ...mention, start: mention.start + after.length - before.length }];
  });
}

/** The people that the text mentions. A name of several people counts only for the picked one. */
export function mentionedKeys(
  text: string,
  people: readonly { id: Key; name: string }[],
  picked: readonly PickedMention[],
): Key[] {
  const keys = new Set<Key>();
  let start = 0;
  for (const part of mentionParts(
    text,
    people.map(({ name }) => name),
  )) {
    const pick = picked.find((one) => one.start === start && one.name === part.name);
    const named = people.filter(({ name }) => name === part.name);
    if (pick) keys.add(pick.key);
    else if (named.length === 1 && named[0]) keys.add(named[0].id);
    start += part.text.length;
  }
  return people.map(({ id }) => id).filter((id) => keys.has(id));
}
