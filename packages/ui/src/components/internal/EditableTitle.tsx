// The title that is edited in place (Linear ENG-006 §22.5; PLT-135). It renders inside the
// page's heading, so the heading stays a heading in both states: at rest it holds a button
// with the title, and while editing a text area with the same type, width and position.
import {
  useEffect,
  useId,
  useRef,
  useState,
  type ChangeEvent,
  type KeyboardEvent,
} from "react";
import { Button as AriaButton } from "react-aria-components";

export interface EditableTitleProps {
  title: string;
  /** Hears the new title, trimmed. It does not run for an empty or an unchanged one. */
  onTitleChange: (title: string) => void;
  /** What the button does and what the field is, for assistive technology: "Edit title". */
  editLabel: string;
}

/** The field grows with its text (see the stylesheet), so it starts as one line. */
const firstLine = 1;

/** A title is one paragraph: a pasted line break becomes a space. */
const oneParagraph = (value: string) => value.replaceAll(/\s*[\r\n]+\s*/g, " ");

export function EditableTitle({ title, onTitleChange, editLabel }: EditableTitleProps) {
  const [draft, setDraft] = useState<string>();
  const isEditing = draft !== undefined;
  const descriptionId = useId();
  const field = useRef<HTMLTextAreaElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  /** Set by Enter and Escape: the field had focus and is gone, so the button takes it. */
  const returnFocus = useRef(false);
  /** One edit ends once: the field also blurs when Enter or Escape removes it. */
  const isDone = useRef(false);

  useEffect(() => {
    if (isEditing) {
      const element = field.current;
      element?.focus();
      element?.setSelectionRange(element.value.length, element.value.length);
    } else if (returnFocus.current) {
      returnFocus.current = false;
      button.current?.focus();
    }
  }, [isEditing]);

  const start = () => {
    isDone.current = false;
    setDraft(title);
  };

  const finish = (save: boolean) => {
    if (isDone.current) return;
    isDone.current = true;
    const next = draft?.trim() ?? "";
    setDraft(undefined);
    if (save && next !== "" && next !== title) onTitleChange(next);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    // Enter and Escape belong to the input method while it composes a word.
    if (event.nativeEvent.isComposing) return;
    if (event.key !== "Enter" && event.key !== "Escape") return;
    // The key has done its job here: it must not also close a peek or submit a form.
    event.preventDefault();
    event.stopPropagation();
    returnFocus.current = true;
    finish(event.key === "Enter");
  };

  if (isEditing) {
    return (
      <span className="vps-object-page__title-editor" data-value={draft}>
        <textarea
          ref={field}
          className="vps-object-page__title-field"
          aria-label={editLabel}
          rows={firstLine}
          value={draft}
          onChange={(event: ChangeEvent<HTMLTextAreaElement>) =>
            setDraft(oneParagraph(event.target.value))
          }
          onKeyDown={onKeyDown}
          onBlur={() => finish(true)}
        />
      </span>
    );
  }
  return (
    <>
      <AriaButton
        ref={button}
        className="vps-object-page__title-button"
        aria-describedby={descriptionId}
        onPress={start}
      >
        {title}
      </AriaButton>
      <span id={descriptionId} hidden>
        {editLabel}
      </span>
    </>
  );
}
