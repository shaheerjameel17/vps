// Comment composer (Linear ENG-006 §6, §8, §23.1; PRD-008 §4; PLT-130): plain text over several
// lines, with a list of people after an "@". Focus stays in the text: the list is an active
// descendant, as in a combobox. Mod+Enter sends.
import { useId, useLayoutEffect, useRef, useState, type KeyboardEvent } from "react";
import {
  Popover as AriaPopover,
  TextArea as AriaTextArea,
  TextField as AriaTextField,
} from "react-aria-components";
import type { Key, Person } from "../types";
import { Announcement } from "./Announcement";
import { Button } from "./Button";
import { ComboboxItemContent } from "./comboboxShared";
import {
  mentionedKeys,
  mentionQuery,
  movePicked,
  type PickedMention,
} from "./internal/mentions";
import { useControlledState } from "./internal/useControlledState";
import { Keycap } from "./Keycap";
import { useCoverableOpenState } from "./modalLayer";
import { popoverOffset } from "./Popover";

/** Someone who can be mentioned. */
export interface MentionPerson extends Person {
  id: Key;
  /** Tells apart people with the same name. */
  email?: string;
}

/** The words of the composer, to translate or change them. */
export interface CommentComposerLabels {
  submit: string;
  people: string;
  /** Says how many people match: "3 people". */
  matches: (count: number) => string;
}

export const defaultCommentComposerLabels: CommentComposerLabels = {
  submit: "Comment",
  people: "People to mention",
  matches: (count) => (count === 1 ? "1 person" : `${count} people`),
};

export interface CommentComposerProps {
  /** Names the field: "Add a comment". */
  label?: string;
  placeholder?: string;
  /** Controlled: the text. The composer asks for an empty text once it has sent it. */
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  /** Hears the text, without the spaces around it, and the people it mentions. */
  onSubmit: (text: string, mentionedKeys: Key[]) => void;
  /** Who can be mentioned. Without them, "@" is only a character. */
  people?: readonly MentionPerson[];
  /** The last comment is on its way: the text can still be written, not sent. */
  isPending?: boolean;
  isDisabled?: boolean;
  autoFocus?: boolean;
  labels?: Partial<CommentComposerLabels>;
}

const textRows = 2;

/** A text, and the people who were picked in it. */
interface PickedText {
  text: string;
  mentions: PickedMention[];
}

const matching = (people: readonly MentionPerson[], query: string) => {
  // From the start of any of the names, so "@ah" finds Bilal Ahmed.
  const text = ` ${query.toLocaleLowerCase()}`;
  return people.filter(({ name }) => ` ${name.toLocaleLowerCase()}`.includes(text));
};

/** Writes a comment: plain text, "@" to mention a person, Mod+Enter to send. */
export function CommentComposer({
  label = "Add a comment",
  placeholder = "Leave a comment",
  value,
  defaultValue = "",
  onChange,
  onSubmit,
  people = [],
  isPending = false,
  isDisabled = false,
  labels,
  ...focus
}: CommentComposerProps) {
  const copy = { ...defaultCommentComposerLabels, ...labels };
  const id = useId();
  const box = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  const [text, setText] = useControlledState(value, defaultValue, onChange);
  const [caret, setCaret] = useState(0);
  const [highlighted, setHighlighted] = useState(0);
  // The list follows the text. It stays away from an "@" that Escape or a choice is done with.
  const [closedAt, setClosedAt] = useState<number | null>(null);
  const [isFocused, setFocused] = useState(false);
  const [, , isCovered] = useCoverableOpenState(undefined, false, undefined);

  // Who was picked follows every change of the text, also one that the app makes.
  const [picked, setPicked] = useState<PickedText>({ text, mentions: [] });
  const [sent, setSent] = useState<PickedText | null>(null);
  if (picked.text !== text) {
    // The app may put a text back that it could not send.
    const isPutBack = picked.text === "" && text.trimEnd() === sent?.text;
    setPicked({
      text,
      mentions: isPutBack
        ? sent.mentions
        : movePicked(picked.mentions, picked.text, text, caret),
    });
  }

  const mention = isFocused ? mentionQuery(text, caret) : null;
  const matches = mention ? matching(people, mention.query) : [];
  const isOpen = matches.length > 0 && mention?.start !== closedAt && !isCovered;
  const current = Math.min(highlighted, matches.length - 1);
  const optionId = (person: MentionPerson) => `${id}-${person.id}`;

  const nextCaret = useRef<number | null>(null);
  useLayoutEffect(() => {
    if (nextCaret.current === null) return;
    field.current?.setSelectionRange(nextCaret.current, nextCaret.current);
    nextCaret.current = null;
  });
  useLayoutEffect(() => {
    if (!isOpen) return;
    document
      .getElementById(`${id}-${matches[current]?.id}`)
      ?.scrollIntoView?.({ block: "nearest" });
  });

  const readCaret = () => {
    const at = field.current?.selectionStart ?? 0;
    if (at !== caret) setHighlighted(0);
    setCaret(at);
  };

  const pick = (person: MentionPerson | undefined) => {
    if (!person || !mention) return;
    const written = `@${person.name} `;
    const next =
      text.slice(0, mention.start) + written + text.slice(caret).replace(/^ /, "");
    const at = mention.start + written.length;
    setText(next);
    setPicked({
      text: next,
      mentions: [
        ...movePicked(picked.mentions, text, next, at).filter(
          ({ start }) => start !== mention.start,
        ),
        { key: person.id, name: person.name, start: mention.start },
      ],
    });
    nextCaret.current = at;
    setCaret(at);
    setHighlighted(0);
    // A longer name may start with this one, and it is already chosen.
    setClosedAt(mention.start);
  };

  const canSend = text.trim() !== "" && !isPending && !isDisabled;
  const send = () => {
    if (!canSend) return;
    const trimmed = text.trim();
    const spaces = text.indexOf(trimmed);
    const mentions = picked.mentions.map((one) => ({
      ...one,
      start: one.start - spaces,
    }));
    setSent({ text: trimmed, mentions });
    onSubmit(trimmed, mentionedKeys(trimmed, people, mentions));
    setText("");
    setCaret(0);
    setClosedAt(null);
  };

  const onKeyDown = (event: KeyboardEvent) => {
    // Enter and the arrows belong to an input method while it is writing a word.
    if (event.nativeEvent.isComposing) return;
    if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
      event.preventDefault();
      send();
      return;
    }
    if (!isOpen || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey)
      return;
    const count = matches.length;
    if (event.key === "ArrowDown") setHighlighted((current + 1) % count);
    else if (event.key === "ArrowUp") setHighlighted((current - 1 + count) % count);
    else if (event.key === "Enter" || event.key === "Tab") pick(matches[current]);
    else if (event.key === "Escape") setClosedAt(mention?.start ?? null);
    else return;
    event.preventDefault();
    event.stopPropagation();
  };

  return (
    <div ref={box} className="vps-composer" data-disabled={isDisabled || undefined}>
      <AriaTextField
        {...focus}
        className="vps-composer__field"
        aria-label={label}
        value={text}
        onChange={(next) => {
          setText(next);
          readCaret();
          if (!mentionQuery(next, field.current?.selectionStart ?? 0)) setClosedAt(null);
        }}
        isDisabled={isDisabled}
        onFocusChange={setFocused}
      >
        <AriaTextArea
          ref={field}
          className="vps-composer__text"
          placeholder={placeholder}
          rows={textRows}
          aria-autocomplete={people.length > 0 ? "list" : undefined}
          aria-controls={isOpen ? `${id}-list` : undefined}
          aria-activedescendant={
            isOpen && matches[current] ? optionId(matches[current]) : undefined
          }
          onFocus={readCaret}
          onSelect={readCaret}
          onKeyDownCapture={onKeyDown}
        />
      </AriaTextField>
      <div className="vps-composer__footer">
        <Keycap keys="Mod+Enter" />
        <Button size="sm" isDisabled={!canSend} isPending={isPending} onPress={send}>
          {copy.submit}
        </Button>
      </div>
      {isOpen ? (
        <>
          <Announcement text={copy.matches(matches.length)} />
          <AriaPopover
            className="vps-popover vps-combobox__popover"
            triggerRef={box}
            isOpen
            isNonModal
            offset={popoverOffset}
            placement="bottom start"
          >
            <div
              id={`${id}-list`}
              className="vps-combobox__list"
              role="listbox"
              aria-label={copy.people}
            >
              {matches.map((person, index) => (
                // eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/interactive-supports-focus -- focus stays in the text, which handles the keys (aria-activedescendant)
                <div
                  key={person.id}
                  id={optionId(person)}
                  className="vps-combobox__item"
                  role="option"
                  aria-selected={index === current}
                  data-focused={index === current ? "true" : undefined}
                  // A press must not take focus from the text.
                  onPointerDown={(event) => event.preventDefault()}
                  onMouseDown={(event) => event.preventDefault()}
                  onPointerMove={() => setHighlighted(index)}
                  onClick={() => pick(person)}
                >
                  <ComboboxItemContent
                    item={{
                      id: person.id,
                      label: person.name,
                      variant: "person",
                      avatarSrc: person.avatarSrc,
                      email: person.email,
                    }}
                    isSelected={false}
                  />
                </div>
              ))}
            </div>
          </AriaPopover>
        </>
      ) : null}
    </div>
  );
}
