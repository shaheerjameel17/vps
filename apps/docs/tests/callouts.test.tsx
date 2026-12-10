// @vitest-environment jsdom
// Inline alert, Banner and Toast (Linear PLT-82; ENG-006 §6, §8, §13.3; ADR-013). The role
// rule, the signals that are not colour, and the toast queue's timing with a fake clock.
// Keyboard, focus and the modal are walked through by the stories' play functions.
import { act, cleanup, render, screen, within } from "@testing-library/react";
import { Banner, createToastQueue, InlineAlert, ToastRegion } from "@vps/ui";
import {
  calloutIcons,
  calloutRole,
  calloutTones,
  calloutToneWords,
  defaultToastMaxVisible,
  toastTimeout,
} from "@vps/ui/internal";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const noop = () => {};

describe("PLT-82 callout roles and signals", () => {
  it.each([
    ["info", "page", undefined],
    ["danger", "page", undefined],
    ["info", "system", "status"],
    ["warning", "system", "status"],
    ["danger", "system", "status"],
    ["info", "action", "status"],
    ["success", "action", "status"],
    ["warning", "action", "alert"],
    ["danger", "action", "alert"],
  ] as const)("a %s callout raised by %s has role %s", (tone, raisedBy, role) => {
    expect(calloutRole(tone, raisedBy)).toBe(role);
  });

  it("gives every tone its own icon and word", () => {
    expect(new Set(Object.values(calloutIcons)).size).toBe(calloutTones.length);
    expect(new Set(Object.values(calloutToneWords)).size).toBe(calloutTones.length);
  });

  it.each(calloutTones)("says the %s tone in words, with an icon", (tone) => {
    for (const html of [
      renderToStaticMarkup(<InlineAlert tone={tone} title="Title" />),
      renderToStaticMarkup(<Banner tone={tone} description="Message" />),
    ]) {
      expect(html).toContain(`${calloutToneWords[tone]}: `);
      expect(html).toMatch(/<svg[^>]*aria-hidden="true"/);
      expect(html).not.toMatch(/role="(alert|status)"/);
    }
  });

  it("lets a danger banner be dismissed only when the caller says so", () => {
    const dismiss = /aria-label="Dismiss"/;
    expect(
      renderToStaticMarkup(<Banner tone="danger" description="Down" onDismiss={noop} />),
    ).not.toMatch(dismiss);
    expect(
      renderToStaticMarkup(
        <Banner tone="danger" description="Down" isDismissable onDismiss={noop} />,
      ),
    ).toMatch(dismiss);
    expect(renderToStaticMarkup(<Banner description="Up" onDismiss={noop} />)).toMatch(
      dismiss,
    );
  });
});

describe("PLT-82 toast queue", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  const names = () =>
    screen
      .queryAllByRole("alertdialog")
      .map((toast) => toast.querySelector(".vps-callout__title")?.textContent);
  const pass = (milliseconds: number) =>
    act(() => {
      vi.advanceTimersByTime(milliseconds);
    });

  function setUp() {
    const queue = createToastQueue();
    render(<ToastRegion queue={queue} />);
    return queue;
  }

  it("reads the timeout token", () => {
    expect(toastTimeout).toBe(6000);
  });

  it("closes an ordinary toast after the timeout, but not danger or an action", () => {
    const queue = setUp();
    const onDismiss = vi.fn();
    act(() => {
      queue.add({ tone: "success", title: "Saved", onDismiss });
      queue.add({ tone: "danger", title: "Failed" });
      queue.add({ title: "Archived", action: { label: "Undo", onAction: noop } });
    });
    pass(toastTimeout - 1);
    expect(names()).toHaveLength(3);
    pass(1);
    expect(names()).toEqual(["Information: Archived", "Error: Failed"]);
    expect(onDismiss).toHaveBeenCalledTimes(1);
    pass(toastTimeout * 10);
    expect(names()).toHaveLength(2);
  });

  it("stops the clock while focus is in the region, for new toasts too", () => {
    const queue = setUp();
    act(() => {
      queue.add({ title: "First" });
    });
    pass(toastTimeout - 1000);
    act(() => screen.getByRole("alertdialog").focus());
    act(() => {
      queue.add({ title: "Second" });
    });
    pass(toastTimeout * 3);
    expect(names()).toHaveLength(2);
    act(() => (document.activeElement as HTMLElement).blur());
    pass(1000);
    expect(names()).toEqual(["Information: Second"]);
    pass(toastTimeout);
    expect(names()).toHaveLength(0);
  });

  it("shows only the visible maximum and brings the others back", () => {
    const queue = setUp();
    let newest = "";
    act(() => {
      for (let n = 1; n <= defaultToastMaxVisible + 2; n++) {
        newest = queue.add({ tone: "danger", title: `Toast ${n}` });
      }
    });
    expect(names()).toEqual(["Error: Toast 5", "Error: Toast 4", "Error: Toast 3"]);
    act(() => queue.close(newest));
    expect(names()).toEqual(["Error: Toast 4", "Error: Toast 3", "Error: Toast 2"]);
    act(() => queue.clear());
    expect(names()).toHaveLength(0);
  });

  it("announces each toast once, politely, and forgets those that left", () => {
    const queue = setUp();
    const log = screen.getByRole("log");
    expect(log.getAttribute("aria-live")).toBe("polite");
    let key = "";
    act(() => {
      key = queue.add({
        tone: "warning",
        title: "Rate missing",
        description: "Hours are logged!",
        action: { label: "Add rate", onAction: noop },
      });
    });
    expect(within(log).getByText(/./).textContent).toBe(
      "Warning: Rate missing. Hours are logged! Action: Add rate.",
    );
    expect(screen.queryByRole("alert")).toBeNull();
    act(() => queue.close(key));
    expect(log.textContent).toBe("");
  });
});
