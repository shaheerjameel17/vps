// @vitest-environment jsdom
// CommentComposer: with several people of one name, only the one who was picked is reported
// (Linear PLT-166; ENG-006 §23.1).
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { CommentComposer, type Key } from "@vps/ui";
import { movePicked, type PickedMention } from "@vps/ui/internal";
import { useState } from "react";
import { userEvent } from "storybook/test";
import { afterEach, describe, expect, it, vi } from "vitest";
import { provided } from "./provided";

afterEach(cleanup);

const people = [
  { id: "a", name: "Ali Raza", email: "ali@studio.example" },
  { id: "b", name: "Ali Raza", email: "ali.raza@studio.example" },
  { id: "khan", name: "Ali Raza Khan" },
  { id: "sana", name: "Sana Malik" },
];

const field = () => screen.getByRole<HTMLTextAreaElement>("textbox");
const send = () => fireEvent.keyDown(field(), { key: "Enter", ctrlKey: true });
const pickFirst = "@ali{Enter}";
const pickSecond = "@ali{ArrowDown}{Enter}";

function show(defaultValue?: string) {
  const onSubmit = vi.fn<(text: string, keys: Key[]) => void>();
  render(
    provided(
      <CommentComposer people={people} defaultValue={defaultValue} onSubmit={onSubmit} />,
    ),
  );
  return { onSubmit, user: userEvent.setup() };
}

const select = (start: number, end = start) =>
  act(() => field().setSelectionRange(start, end));

describe("PLT-166 people with the same name", () => {
  it("reports only the second one when the second one is picked", async () => {
    const { onSubmit, user } = show();
    await user.click(field());
    await user.keyboard(`${pickSecond}look`);
    send();
    expect(onSubmit).toHaveBeenCalledWith("@Ali Raza look", ["b"]);
  });

  it("reports both when both are picked, one after the other", async () => {
    const { onSubmit, user } = show();
    await user.click(field());
    await user.keyboard(`${pickSecond}and ${pickFirst}`);
    send();
    expect(onSubmit).toHaveBeenCalledWith("@Ali Raza and @Ali Raza", ["a", "b"]);
  });

  it("forgets a picked mention that is deleted, also when the name is typed again", async () => {
    const { onSubmit, user } = show();
    await user.click(field());
    await user.keyboard(`${pickSecond}look`);
    select(0, "@Ali Raza ".length);
    await user.keyboard("{Backspace}");
    expect(field().value).toBe("look");
    await user.keyboard("@Ali Raza {Escape}");
    send();
    expect(onSubmit).toHaveBeenCalledWith("@Ali Raza look", []);
  });

  it("forgets the right one of two equal mentions", async () => {
    const { onSubmit, user } = show();
    await user.click(field());
    await user.keyboard(`${pickFirst}${pickSecond}`);
    expect(field().value).toBe("@Ali Raza @Ali Raza ");
    select(0, "@Ali Raza ".length);
    await user.keyboard("{Delete}");
    expect(field().value).toBe("@Ali Raza ");
    send();
    expect(onSubmit).toHaveBeenCalledWith("@Ali Raza", ["b"]);
  });

  it("reports nobody for a typed name of several people", () => {
    const { onSubmit } = show("@Ali Raza look");
    send();
    expect(onSubmit).toHaveBeenCalledWith("@Ali Raza look", []);
  });

  it("still reports a typed name that belongs to one person", () => {
    const { onSubmit } = show("@Sana Malik and @Ali Raza Khan");
    send();
    expect(onSubmit).toHaveBeenCalledWith("@Sana Malik and @Ali Raza Khan", [
      "khan",
      "sana",
    ]);
  });

  it("follows the mention when the text around it changes", async () => {
    const { onSubmit, user } = show();
    await user.click(field());
    await user.keyboard(`${pickSecond}look`);
    select(0);
    await user.keyboard("Hi ");
    select(field().value.length);
    await user.keyboard(" today");
    send();
    expect(onSubmit).toHaveBeenCalledWith("Hi @Ali Raza look today", ["b"]);
  });

  it("reads a longer name that is typed on after a choice", async () => {
    const { onSubmit, user } = show();
    await user.click(field());
    await user.keyboard(`${pickSecond}Khan`);
    send();
    expect(onSubmit).toHaveBeenCalledWith("@Ali Raza Khan", ["khan"]);
  });

  it("changes the person when another one is picked in the same place", async () => {
    const { onSubmit, user } = show();
    await user.click(field());
    await user.keyboard(`${pickFirst}and @sa{Enter}`);
    select("@Ali Raza ".length);
    await user.keyboard("{ArrowLeft}");
    await screen.findByRole("listbox");
    await user.keyboard("{ArrowDown}{Enter}");
    send();
    expect(onSubmit).toHaveBeenCalledWith("@Ali Raza and @Sana Malik", ["b", "sana"]);
  });

  it("still knows the person when the app puts the text back after a failed send", async () => {
    const onSubmit = vi.fn<(text: string, keys: Key[]) => void>();
    function App() {
      const [value, setValue] = useState("");
      const [failed, setFailed] = useState("");
      return (
        <>
          <CommentComposer
            people={people}
            value={value}
            onChange={setValue}
            onSubmit={(text, keys) => {
              onSubmit(text, keys);
              setFailed(text);
            }}
          />
          <button type="button" onClick={() => setValue(failed)}>
            Put back
          </button>
        </>
      );
    }
    render(provided(<App />));
    const user = userEvent.setup();
    await user.click(field());
    await user.keyboard(`  Hi ${pickSecond}`);
    send();
    expect(field().value).toBe("");
    fireEvent.click(screen.getByRole("button", { name: "Put back" }));
    expect(field().value).toBe("Hi @Ali Raza");
    send();
    expect(onSubmit.mock.calls).toEqual([
      ["Hi @Ali Raza", ["b"]],
      ["Hi @Ali Raza", ["b"]],
    ]);

    // Text that is typed anew, not put back, says nothing about who is meant.
    await user.click(field());
    await user.keyboard("Hi @Ali Raza{Escape}");
    send();
    expect(onSubmit).toHaveBeenLastCalledWith("Hi @Ali Raza", []);
  });
});

describe("PLT-166 movePicked", () => {
  const ali = (start: number): PickedMention => ({ key: "b", name: "Ali Raza", start });
  const text = "Hi @Ali Raza.";

  it("moves with an edit before it, and stays with one after it", () => {
    expect(movePicked([ali(3)], text, `Oh ${text}`, 3)).toEqual([ali(6)]);
    expect(movePicked([ali(3)], text, "@Ali Raza.", 0)).toEqual([ali(0)]);
    expect(movePicked([ali(3)], text, `${text}.`, text.length + 1)).toEqual([ali(3)]);
  });

  it("goes when its own text changes", () => {
    expect(movePicked([ali(3)], text, "Hi @Ali Rza.", 9)).toEqual([]);
    expect(movePicked([ali(3)], text, "", 0)).toEqual([]);
  });

  it("does without a caret that says nothing about the edit", () => {
    expect(movePicked([ali(3)], text, `Oh ${text}`, 0)).toEqual([ali(6)]);
  });
});
