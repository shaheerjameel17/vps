// @vitest-environment jsdom
// ObjectPage's title edited in place (Linear PLT-135; ENG-006 §22.5).
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { ObjectPage } from "@vps/ui";
import { StrictMode, useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

afterEach(cleanup);

const onTitleChange = vi.fn();
const heading = () => screen.getByRole("heading", { level: 1 });
const button = () => within(heading()).getByRole("button");
const field = () => within(heading()).getByRole<HTMLTextAreaElement>("textbox");

function Page() {
  const [title, setTitle] = useState("Harbour audit");
  return (
    <ObjectPage
      title={title}
      onTitleChange={(next) => {
        onTitleChange(next);
        setTitle(next);
      }}
    />
  );
}

function edit(value?: string) {
  fireEvent.click(button());
  if (value !== undefined) fireEvent.change(field(), { target: { value } });
}

function open() {
  onTitleChange.mockClear();
  render(
    <StrictMode>
      <Page />
    </StrictMode>,
  );
}

describe("PLT-135 editable object page title", () => {
  it("is plain text in the h1 without onTitleChange", () => {
    render(<ObjectPage title="Harbour audit" />);
    expect(heading().innerHTML).toBe("Harbour audit");
  });

  it("is a button named by the title in the h1, described by what it does", () => {
    open();
    expect(button().textContent).toBe("Harbour audit");
    const description = button().getAttribute("aria-describedby") ?? "";
    expect(document.getElementById(description)?.textContent).toBe("Edit title");
  });

  it("keeps the heading while editing, with a focused, named field in it", () => {
    open();
    edit();
    expect(field().getAttribute("aria-label")).toBe("Edit title");
    expect(field().value).toBe("Harbour audit");
    expect(document.activeElement).toBe(field());
  });

  it("saves the trimmed title once with Enter and gives focus back", () => {
    open();
    edit("  Harbour audit 2027 ");
    fireEvent.keyDown(field(), { key: "Enter" });
    expect(onTitleChange.mock.calls).toEqual([["Harbour audit 2027"]]);
    expect(button().textContent).toBe("Harbour audit 2027");
    expect(document.activeElement).toBe(button());
  });

  it("saves when focus leaves the field, and does not take focus back", () => {
    open();
    edit("Quay audit");
    fireEvent.blur(field());
    expect(onTitleChange.mock.calls).toEqual([["Quay audit"]]);
    expect(document.activeElement).not.toBe(button());
  });

  it("cancels with Escape, which goes no further", () => {
    open();
    const outside = vi.fn();
    document.addEventListener("keydown", outside);
    edit("Something else");
    fireEvent.keyDown(field(), { key: "Escape" });
    document.removeEventListener("keydown", outside);
    expect(onTitleChange).not.toHaveBeenCalled();
    expect(button().textContent).toBe("Harbour audit");
    expect(document.activeElement).toBe(button());
    expect(outside).not.toHaveBeenCalled();
  });

  it.each([["   "], ["Harbour audit"], [" Harbour audit "]])(
    "does not report %j: empty restores the old title, unchanged is not a change",
    (value) => {
      open();
      edit(value);
      fireEvent.keyDown(field(), { key: "Enter" });
      expect(onTitleChange).not.toHaveBeenCalled();
      expect(button().textContent).toBe("Harbour audit");
    },
  );

  it("leaves Enter to an input method, and turns a pasted line break into a space", () => {
    open();
    edit("Harbour\r\n  audit");
    expect(field().value).toBe("Harbour audit");
    fireEvent.keyDown(field(), { key: "Enter", isComposing: true });
    expect(field()).toBeTruthy();
  });
});
