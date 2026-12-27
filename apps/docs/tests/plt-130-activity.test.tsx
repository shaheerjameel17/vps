// @vitest-environment jsdom
// PLT-130: the order, the filter and the announcements of the stream, and what the composer
// reads as a mention and sends.
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

import {
  ActivityStream,
  CommentComposer,
  type ActivityItem,
  type Instant,
} from "@vps/ui";
import { mentionParts, mentionQuery } from "@vps/ui/internal";
import { userEvent } from "storybook/test";
import { afterEach, describe, expect, it, vi } from "vitest";
import { docsNow } from "../src/day";
import { provided } from "./provided";

afterEach(cleanup);

const comment = (id: string, name: string, hour: number): ActivityItem => ({
  id,
  kind: "comment",
  actor: { name },
  body: `Text of ${id}`,
  time: new Date(2026, 11, 9, hour),
});
const change: ActivityItem = {
  id: "change",
  kind: "change",
  actor: { name: "Bilal Tariq" },
  verb: "changed the status to",
  object: "In review",
  time: new Date(2026, 11, 9, 11),
};
const people = [
  { id: "ali", name: "Ali Raza" },
  { id: "ali-khan", name: "Ali Raza Khan" },
  { id: "sana", name: "Sana Malik" },
];

const stream = (items: readonly ActivityItem[], isPending = false) =>
  provided(<ActivityStream aria-label="Activity" items={items} isPending={isPending} />, {
    now: docsNow,
  });
const said = () => document.querySelector(".vps-announcer")?.textContent ?? "";
const order = () => screen.getAllByRole("listitem").map((item) => item.textContent);

describe("ActivityStream (PLT-130)", () => {
  it("shows the newest last, whatever the order of the items", () => {
    render(
      stream([
        comment("late", "Sana Malik", 13),
        change,
        comment("early", "Ali Raza", 9),
      ]),
    );
    const [first, second, third] = order();
    expect(first).toContain("Text of early");
    expect(second).toContain("Bilal Tariq changed the status to In review");
    expect(third).toContain("Text of late");
  });

  it("reports the filter and leaves it to a controlled parent", () => {
    const onFilterChange = vi.fn();
    render(
      provided(
        <ActivityStream
          aria-label="Activity"
          items={[change, comment("one", "Ali Raza", 9)]}
          filter="all"
          onFilterChange={onFilterChange}
        />,
      ),
    );
    fireEvent.click(screen.getByRole("radio", { name: "Changes" }));
    expect(onFilterChange).toHaveBeenCalledWith("changes");
    expect(order()).toHaveLength(2);
  });

  it("does not throw on a time that cannot be read", () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    render(stream([{ ...change, time: "not a time" as unknown as Instant }]));
    expect(order()[0]).toContain("No date");
  });

  it("announces what is new, and not what was there after loading", async () => {
    const first = comment("one", "Ali Raza", 9);
    const { rerender } = render(stream([], true));
    rerender(stream([first]));
    await waitFor(() => expect(said()).not.toContain("commented"));
    rerender(stream([first, comment("two", "Sana Malik", 12)]));
    await waitFor(() => expect(said()).toBe("Sana Malik commented"));
    rerender(
      stream([
        first,
        comment("two", "Sana Malik", 12),
        comment("three", "Ali Raza", 13),
        { ...change, time: new Date(2026, 11, 9, 13, 30) },
      ]),
    );
    await waitFor(() => expect(said()).toBe("2 new items"));
  });
});

describe("Mentions (PLT-130)", () => {
  const names = people.map(({ name }) => name);
  const mentioned = (text: string) =>
    mentionParts(text, names).flatMap(({ name }) => name ?? []);

  it("takes the longest name, and nothing inside a word or an address", () => {
    expect(mentioned("@Ali Raza Khan and @Sana Malik, thanks")).toEqual([
      "Ali Raza Khan",
      "Sana Malik",
    ]);
    expect(mentioned("mail@Sana Malik, @Sana Malikson")).toEqual([]);
  });

  it("reads what follows the last @ before the caret", () => {
    expect(mentionQuery("Hi @ali ra", 10)).toEqual({ query: "ali ra", start: 3 });
    expect(mentionQuery("Hi @ali ra", 2)).toBeNull();
    expect(mentionQuery("a@b", 3)).toBeNull();
    expect(mentionQuery("cost @ 5", 8)).toBeNull();
  });
});

describe("CommentComposer (PLT-130)", () => {
  const field = () => screen.getByRole<HTMLTextAreaElement>("textbox");

  it("sends the trimmed text and the people in it, then empties", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    render(provided(<CommentComposer people={people} onSubmit={onSubmit} />));
    await user.click(field());
    await user.keyboard("  @ali");
    expect(screen.getAllByRole("option")).toHaveLength(2);
    await user.keyboard("{ArrowDown}{Tab}");
    expect(field().value).toBe("  @Ali Raza Khan ");
    expect(document.activeElement).toBe(field());
    await user.keyboard("look{Meta>}{Enter}{/Meta}");
    expect(onSubmit).toHaveBeenCalledWith("@Ali Raza Khan look", ["ali-khan"]);
    expect(field().value).toBe("");
  });

  it("does not list a longer name again after a choice", async () => {
    const user = userEvent.setup();
    render(provided(<CommentComposer people={people} onSubmit={() => {}} />));
    await user.click(field());
    await user.keyboard("@ali{Enter}");
    expect(field().value).toBe("@Ali Raza ");
    expect(screen.queryByRole("listbox")).toBeNull();
    // The next line is a line, not a second choice.
    await user.keyboard("{Enter}");
    expect(field().value).toBe("@Ali Raza \n");
  });

  it("inserts a name in the middle of the text and puts the caret after it", async () => {
    const user = userEvent.setup();
    render(
      provided(
        <CommentComposer people={people} defaultValue="Ask  today" onSubmit={() => {}} />,
      ),
    );
    await user.click(field());
    act(() => field().setSelectionRange(4, 4));
    await user.keyboard("@sa");
    await user.click(screen.getByRole("option", { name: /Sana Malik/ }));
    expect(field().value).toBe("Ask @Sana Malik today");
    expect(field().selectionStart).toBe("Ask @Sana Malik ".length);
  });

  it("does not send an empty comment, a second one while sending, or while an IME writes", () => {
    const onSubmit = vi.fn();
    const composer = (value: string, isPending = false) =>
      provided(
        <CommentComposer value={value} isPending={isPending} onSubmit={onSubmit} />,
      );
    const { rerender } = render(composer("  "));
    fireEvent.keyDown(field(), { key: "Enter", ctrlKey: true });
    rerender(composer("Text", true));
    fireEvent.keyDown(field(), { key: "Enter", ctrlKey: true });
    rerender(composer("Text"));
    fireEvent.keyDown(field(), { key: "Enter", ctrlKey: true, isComposing: true });
    expect(onSubmit).not.toHaveBeenCalled();
    fireEvent.keyDown(field(), { key: "Enter", ctrlKey: true });
    expect(onSubmit).toHaveBeenCalledWith("Text", []);
  });
});
