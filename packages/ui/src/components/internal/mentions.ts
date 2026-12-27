// Mentions in plain text (Linear ENG-006 §23.1; PLT-130): "@" and a person's whole name. The
// composer and the stream read them the same way, so what is picked is what is shown.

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
