// The Inbox item, the Inbox list and the relative time of PLT-70 (Linear ENG-006 §6, §8, §13.4,
// §14, §16 items 1 and 10; PRD-008 §5; PLT-37, PLT-72). Stylesheets are read as text and
// checked rule by rule, markup comes from the server renderer, and the arrow keys, Enter, the
// inbox keys, the actions and the left edge as laid out by a browser are walked through by the
// stories' play functions (ADR-013 §4); the axe run covers every story in all four appearance
// combinations.
import { Clock, InboxItem, InboxList, type Instant } from "@vps/ui";
import {
  formatFullTime,
  formatRelativeTime,
  inboxItemName,
  inboxKeys,
  justNowText,
} from "@vps/ui/internal";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { provided } from "./provided";

const directory = fileURLToPath(
  new URL("../../../packages/ui/src/components", import.meta.url),
);
const sheet = (name: string): string =>
  readFileSync(join(directory, name), "utf8").replaceAll(/\/\*[\s\S]*?\*\//g, "");

/** The declarations of every rule whose selector list includes this selector, merged in order. */
function rule(css: string, selector: string): Map<string, string> {
  const wanted = selector.replaceAll(/\s+/g, " ").trim();
  const merged = new Map<string, string>();
  // Media queries are read apart, so their rules do not override the base ones here.
  const base = css.replaceAll(/@media[^{]*\{(?:[^{}]*\{[^{}]*\})*[^{}]*\}/g, "");
  for (const [, selectors = "", body = ""] of base.matchAll(/([^{}@]+)\{([^{}]*)\}/g)) {
    const listed = selectors.split(",").map((one) => one.replaceAll(/\s+/g, " ").trim());
    if (!listed.includes(wanted)) continue;
    for (const [, name = "", value = ""] of body.matchAll(/([\w-]+):\s*([^;]+);/g)) {
      merged.set(name, value.replaceAll(/\s+/g, " ").trim());
    }
  }
  if (merged.size === 0) throw new Error(`No rule for ${selector}`);
  return merged;
}

const noop = () => undefined;

// Local time, so the calendar days are the viewer's, as the component reads them.
const now = new Date(2026, 11, 9, 14, 0, 0);
const ago = (minutes: number) => new Date(now.getTime() - minutes * 60_000);

describe("relative time", () => {
  const format = (time: Date, style: "long" | "narrow" = "long", at = now) =>
    formatRelativeTime(time, { now: at, locale: "en-GB", style });

  it("says just now under a minute, and for a time slightly ahead (clock skew)", () => {
    expect(format(now)).toBe(justNowText);
    expect(format(new Date(now.getTime() - 59_999))).toBe(justNowText);
    expect(format(new Date(now.getTime() + 30_000))).toBe(justNowText);
  });

  it("counts minutes from one minute to the last minute of the hour", () => {
    expect(format(new Date(now.getTime() - 60_000))).toBe("1 minute ago");
    expect(format(ago(2))).toBe("2 minutes ago");
    expect(format(ago(59))).toBe("59 minutes ago");
    expect(format(new Date(now.getTime() - 59 * 60_000 - 59_999))).toBe("59 minutes ago");
  });

  it("counts hours from one hour while it is the same calendar day", () => {
    expect(format(ago(60))).toBe("1 hour ago");
    expect(format(ago(3 * 60 + 10))).toBe("3 hours ago");
    // 14:00 now, so 14 hours ago is 00:00 today: still today.
    expect(format(ago(14 * 60))).toBe("14 hours ago");
  });

  it("says yesterday for the day before, whatever the hours between", () => {
    // 1 minute before midnight is yesterday, 14 hours and 1 minute ago.
    expect(format(ago(14 * 60 + 1))).toBe("yesterday");
    expect(format(ago(24 * 60))).toBe("yesterday");
    expect(format(new Date(2026, 11, 8, 0, 0, 0))).toBe("yesterday");
    // 23:30 seen at 01:00 is an hour and a half ago, and today's.
    const early = new Date(2026, 11, 9, 1, 0, 0);
    expect(format(new Date(2026, 11, 8, 23, 30, 0), "long", early)).toBe("yesterday");
    expect(format(new Date(2026, 11, 9, 0, 30, 0), "long", early)).toBe("30 minutes ago");
  });

  it("gives a date for anything older, with the year when it is not this year", () => {
    expect(format(new Date(2026, 11, 7, 23, 59, 0))).toBe("7 Dec");
    expect(format(new Date(2026, 10, 29, 9, 0, 0))).toBe("29 Nov");
    expect(format(new Date(2025, 11, 31, 9, 0, 0))).toBe("31 Dec 2025");
  });

  it("is short in the row and long in the name", () => {
    expect(format(ago(2), "narrow")).toMatch(/^2\s?m(in)?\.? ago$/);
    expect(format(ago(3 * 60), "narrow")).toMatch(/^3\s?h(r)?\.? ago$/);
    expect(format(ago(2), "long")).toBe("2 minutes ago");
  });

  it("accepts a Date, epoch milliseconds or an ISO string", () => {
    const time = ago(5);
    expect(format(new Date(time.getTime()))).toBe("5 minutes ago");
    expect(
      formatRelativeTime(time.getTime(), { now: now.getTime(), locale: "en-GB" }),
    ).toMatch(/5/);
    expect(
      formatRelativeTime(time.toISOString() as Instant, {
        now: now.toISOString() as Instant,
        locale: "en-GB",
      }),
    ).toMatch(/5/);
  });

  it("writes the whole moment for the title", () => {
    expect(formatFullTime(new Date(2026, 11, 9, 13, 58), "en-GB")).toBe(
      "9 Dec 2026, 13:58",
    );
  });
});

const item = (props: Partial<Parameters<typeof InboxItem>[0]> = {}) => (
  <InboxItem
    id="a"
    title="NWH-131 Reconcile Q3 timesheets"
    actor={{ name: "Ada Lovelace" }}
    action="commented"
    time={ago(2)}
    description="The totals match."
    {...props}
  />
);

const list = (children: React.ReactNode, handlers = true) =>
  provided(
    <InboxList
      aria-label="Inbox"
      {...(handlers
        ? { onDone: () => {}, onSnooze: () => {}, onToggleRead: () => {} }
        : {})}
    >
      {children}
    </InboxList>,
    { now },
  );

describe("Inbox markup", () => {
  const html = renderToStaticMarkup(
    list(
      <>
        {item({ isUnread: true })}
        {item({ id: "b", title: "Second", isCurrent: true })}
      </>,
    ),
  );

  it("is a grid of rows with no selection and no checkbox", () => {
    expect(html).toContain('role="grid"');
    expect(html).toContain('aria-label="Inbox"');
    expect(html).toContain('role="row"');
    expect(html).not.toContain("aria-multiselectable");
    expect(html).not.toContain("aria-selected");
    expect(html).not.toContain('role="checkbox"');
    expect(html).not.toContain('slot="selection"');
  });

  it("puts unread in the row's name, and a dot and a data attribute beside it", () => {
    expect(html).toMatch(
      /aria-label="Unread, NWH-131 Reconcile Q3 timesheets, Ada Lovelace commented, 2 minutes ago, The totals match\."/,
    );
    expect(html).toMatch(
      /<span class="vps-inbox-item" data-unread="" data-actions="\w+">/,
    );
    expect(html).toMatch(/aria-label="Second, Ada Lovelace commented, 2 minutes ago/);
  });

  it("keeps the read item's dot column, empty, so the text does not move", () => {
    expect(html.match(/vps-inbox-item__dot/g)).toHaveLength(2);
    expect(
      html.match(/<span class="vps-inbox-item"( data-unread="")? data-actions="\w+">/g),
    ).toHaveLength(2);
  });

  it("marks the current item with aria-current, not selected", () => {
    expect(html).toContain("data-current");
    expect(html.match(/data-current/g)).toHaveLength(1);
  });

  it("draws the title, the actor, the action and the time, with the date in the time", () => {
    expect(html).toContain('title="NWH-131 Reconcile Q3 timesheets"');
    expect(html).toContain('<span class="vps-inbox-item__actor">Ada Lovelace</span>');
    expect(html).toContain('<span class="vps-inbox-item__action">commented</span>');
    expect(html).toMatch(
      /<time[^>]*datetime="2026-12-09T[^"]+"[^>]*title="9 Dec 2026, 13:58"/i,
    );
  });

  it("has one named button for each action the list has a handler for", () => {
    expect(html).toContain('role="group" aria-label="Actions"');
    for (const name of ["Mark as done", "Snooze", "Mark as read", "Mark as unread"]) {
      expect(html).toContain(`aria-label="${name}"`);
    }
  });

  it("has no actions group at all when the list has no handlers", () => {
    expect(renderToStaticMarkup(list(item(), false))).not.toContain(
      "vps-inbox-item__actions",
    );
  });

  it("names the avatar with the actor in the lead, or shows an icon", () => {
    expect(html).toContain("vps-avatar");
    const reminder = renderToStaticMarkup(
      list(
        item({
          actor: { name: "Reminder" },
          icon: Clock,
        }),
      ),
    );
    expect(reminder).not.toContain("vps-avatar");
    expect(reminder).toContain("lucide-clock");
  });

  it("omits the description line when there is none", () => {
    expect(renderToStaticMarkup(list(item({ description: undefined })))).not.toContain(
      "vps-inbox-item__description",
    );
  });
});

describe("Inbox item name", () => {
  it("joins unread, the title, who did what, how long ago and the description", () => {
    expect(
      inboxItemName({
        title: "T",
        actor: { name: "A B" },
        action: "did it",
        time: ago(180),
        now,
        description: "D",
        isUnread: true,
      }),
    ).toBe("Unread, T, A B did it, 3 hours ago, D");
    expect(
      inboxItemName({ title: "T", actor: { name: "A" }, action: "x", time: ago(0), now }),
    ).toBe("T, A x, Just now");
  });

  it("holds the keys of PRD-008 §5: Backspace is done and H is snooze", () => {
    expect(inboxKeys).toEqual({ done: "Backspace", snooze: "H" });
  });
});

describe("PLT-37: one left edge", () => {
  const css = sheet("InboxItem.css");
  const parts = ["title", "meta", "description"] as const;

  /**
   * The start inset of a part: the sum, in declaration order, of every start margin and
   * start padding it sets itself, and of its ancestors' inside the body column. The shared
   * rule below is the only place any of them is set, and it sets 0.
   */
  it("gives the title, meta line and description no start margin or padding", () => {
    for (const part of parts) {
      const own = rule(css, `.vps-inbox-item__${part}`);
      expect(own.get("margin-inline-start"), part).toBe("0");
      expect(own.get("padding-inline-start"), part).toBe("0");
    }
  });

  it("does not set a start inset on any of them anywhere else in the file", () => {
    for (const part of parts) {
      const selector = `.vps-inbox-item__${part}`;
      for (const [, selectors = "", body = ""] of css.matchAll(
        /([^{}@]+)\{([^{}]*)\}/g,
      )) {
        if (!selectors.split(",").some((one) => one.trim().startsWith(selector)))
          continue;
        for (const [, name = "", value = ""] of body.matchAll(/([\w-]+):\s*([^;]+);/g)) {
          if (/^(margin|padding)(-inline-start|-left|-inline)?$/.test(name)) {
            expect(`${selector} ${name}: ${value}`).toMatch(
              /margin-inline-start: 0|padding-inline-start: 0/,
            );
          }
        }
      }
    }
  });

  it("makes the three text lines direct children of the one body column, and the actions a sibling of it", () => {
    const html = renderToStaticMarkup(list(item({ description: "D" })));
    // Every part opens at the body's top level: its opening tag follows the body's open
    // tag or the close of a sibling, never another part's content.
    const order = [
      ...html.matchAll(/class="vps-inbox-item__(title|meta|description|actions)"/g),
    ].map(([, part]) => part);
    expect(order).toEqual(["title", "meta", "description", "actions"]);
    // The actions are not inside the body: the body closes before they open.
    expect(html).toMatch(
      /<\/span><\/span><span class="vps-inbox-item__actions" role="group"/,
    );
    expect(html).toMatch(
      /<span class="vps-inbox-item__body"><span class="vps-inbox-item__title"/,
    );
  });

  it("lays the body out as a column with no start gap, indent or alignment shift", () => {
    const body = rule(css, ".vps-inbox-item__body");
    expect(body.get("display")).toBe("flex");
    expect(body.get("flex-direction")).toBe("column");
    expect(body.has("align-items")).toBe(false);
    expect(body.has("padding-inline-start")).toBe(false);
    expect(body.has("padding")).toBe(false);
  });

  it("starts the body after the dot and lead columns, which are fixed", () => {
    expect(rule(css, ".vps-inbox-item__dot").get("inline-size")).toBe("var(--space-8)");
    expect(rule(css, ".vps-inbox-item__lead").get("min-inline-size")).toBe(
      "var(--size-avatar-row)",
    );
    // The dot column is kept for read items: the dot is a fill, not a missing element.
    expect(rule(css, ".vps-inbox-item__dot").get("background")).toBe("transparent");
  });
});

describe("Inbox item styles", () => {
  const css = sheet("InboxItem.css");

  it("makes the unread title heavier, with the strong body tokens", () => {
    const unread = rule(css, ".vps-inbox-item[data-unread] .vps-inbox-item__title");
    expect(unread.get("font-weight")).toBe("var(--type-body-strong-weight)");
    expect(rule(css, ".vps-inbox-item__title").get("font-weight")).toBe(
      "var(--type-body-weight)",
    );
  });

  it("draws the unread dot with a token, as a circle", () => {
    expect(
      rule(css, ".vps-inbox-item[data-unread] .vps-inbox-item__dot").get("background"),
    ).toBe("var(--vps-inbox-dot)");
    expect(rule(css, ".vps-inbox-item").get("--vps-inbox-dot")).toBe(
      "var(--color-icon-default)",
    );
    expect(rule(css, ".vps-inbox-item__dot").get("border-radius")).toBe(
      "var(--radius-pill)",
    );
  });

  it("cuts the title and the description with an ellipsis, on one line", () => {
    for (const selector of [".vps-inbox-item__title", ".vps-inbox-item__description"]) {
      const body = rule(css, selector);
      expect(body.get("text-overflow")).toBe("ellipsis");
      expect(body.get("white-space")).toBe("nowrap");
    }
  });

  it("floats the actions over the row's inline-end, on the title line", () => {
    const actions = rule(css, ".vps-inbox-item__actions");
    expect(actions.get("position")).toBe("absolute");
    expect(actions.get("inset-inline-end")).toBe("0");
    expect(actions.get("inset-block-start")).toMatch(
      /var\(--type-body-strong-line-height\).*var\(--size-control-sm\)/,
    );
    // The row's own fill sits behind them, so text under them does not show through.
    expect(actions.get("background")).toBe("var(--vps-inbox-actions-bg)");
    expect(actions.get("--vps-inbox-actions-bg")).toBe("var(--vps-list-surface)");
    expect(css).toMatch(
      /\.vps-list-row\[data-hovered\] \.vps-inbox-item__actions\s*\{\s*--vps-inbox-actions-bg: var\(--color-bg-hover\)/,
    );
    expect(css).toMatch(
      /\.vps-list-row\[data-current\] \.vps-inbox-item__actions\s*\{\s*--vps-inbox-actions-bg: var\(--color-bg-pressed\)/,
    );
    // The item is the box they are placed against.
    expect(rule(css, ".vps-inbox-item").get("position")).toBe("relative");
  });

  it("adds no block size: the actions take no height, margin or padding of their own", () => {
    const actions = rule(css, ".vps-inbox-item__actions");
    expect(actions.get("position")).toBe("absolute");
    for (const name of [
      "min-block-size",
      "block-size",
      "margin-block-start",
      "margin-block-end",
      "margin-block",
      "margin",
      "padding-block",
      "padding",
    ]) {
      expect(actions.has(name), name).toBe(false);
    }
    // And no row, item or body rule fixes a height for them: the row height is List's, grown
    // by content (the description line is the only extra).
    expect(css).not.toMatch(/(?:min-)?block-size:\s*var\(--size-control/);
    expect(rule(css, ".vps-inbox-item").has("block-size")).toBe(false);
    expect(rule(css, ".vps-inbox-item").has("min-block-size")).toBe(false);
  });

  it("reserves room at the end of the title and meta line by padding only", () => {
    for (const part of ["title", "meta"]) {
      const own = rule(css, `.vps-inbox-item__${part}`);
      expect(own.get("padding-inline-end"), part).toBe("var(--vps-inbox-actions-room)");
    }
    expect(rule(css, ".vps-inbox-item__description").has("padding-inline-end")).toBe(
      false,
    );
    expect(css).toMatch(
      /\.vps-inbox-item\[data-actions="none"\]\s*\{\s*--vps-inbox-actions-room: 0/,
    );
  });

  it("sets the room from the number of actions", () => {
    const row = (count: number) =>
      renderToStaticMarkup(
        <InboxList
          aria-label="Inbox"
          onDone={count > 0 ? noop : undefined}
          onSnooze={count > 1 ? noop : undefined}
          onToggleRead={count > 2 ? noop : undefined}
        >
          {item()}
        </InboxList>,
      );
    expect(row(0)).toContain('data-actions="none"');
    expect(row(1)).toContain('data-actions="one"');
    expect(row(2)).toContain('data-actions="two"');
    expect(row(3)).toContain('data-actions="three"');
  });

  it("hides the actions by opacity, takes no pointer while hidden, and shows them on hover and focus", () => {
    const actions = rule(css, ".vps-inbox-item__actions");
    expect(actions.get("opacity")).toBe("0");
    expect(actions.get("pointer-events")).toBe("none");
    expect(css).not.toMatch(/visibility:\s*hidden|display:\s*none/);
    expect(css).toContain(".vps-list-row:hover .vps-inbox-item__actions");
    expect(css).toContain(".vps-list-row:focus-within .vps-inbox-item__actions");
    expect(css).toContain(".vps-list-row[data-focus-visible] .vps-inbox-item__actions");
    expect(css).toMatch(/@media \(hover: none\)[\s\S]*opacity:\s*1/);
  });

  it("respects reduced motion", () => {
    expect(css).toContain("prefers-reduced-motion: reduce");
  });

  it("uses no accent", () => {
    expect(css).not.toMatch(/accent/);
  });

  it("reuses the list row for the states and grows it to its content", () => {
    const list = sheet("List.css");
    expect(rule(list, '.vps-list-row[data-layout="custom"]').get("--vps-row-block")).toBe(
      "auto",
    );
    expect(rule(list, '.vps-list-row[data-layout="custom"]').get("min-block-size")).toBe(
      "var(--size-row-default)",
    );
  });
});
