// The toast contract (Linear PLT-80, audit A-11; ENG-006 §19.4, §19.5). ToastRegion rests
// on React Aria's UNSTABLE toast parts, so what the product relies on is held here, with a
// real pointer and keyboard. The clock is Vitest's, so no test waits out the timeout.
import { createToastQueue, Dialog, ToastRegion, type ToastQueue } from "@vps/ui";
import { toastTimeout } from "@vps/ui/internal";
import { createRoot, type Root } from "react-dom/client";
import { userEvent } from "vitest/browser";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

let queue: ToastQueue;
let root: Root;
let origin: HTMLButtonElement;

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "Date"] });
  origin = document.body.appendChild(document.createElement("button"));
  origin.textContent = "Origin";
  queue = createToastQueue();
  root = createRoot(document.body.appendChild(document.createElement("div")));
  root.render(<ToastRegion queue={queue} />);
  await until(() => expect(document.querySelector("[role='log']")).not.toBeNull());
});

afterEach(async () => {
  await userEvent.unhover(document.body);
  queue.clear();
  root.unmount();
  document.body.replaceChildren();
  vi.useRealTimers();
});

// Frames are not part of Vitest's clock, so waiting for the page moves no toast's time.
// (`vi.waitFor` would: with fake timers it advances them on every try.)
const frame = () => new Promise((resolve) => requestAnimationFrame(resolve));

async function until(check: () => void) {
  for (let attempt = 0; attempt < 60; attempt += 1) {
    try {
      return check();
    } catch {
      await frame();
    }
  }
  check();
}

const shown = () => [...document.querySelectorAll<HTMLElement>("[role='alertdialog']")];
const titles = () =>
  shown().map(
    (toast) => toast.querySelector(".vps-callout__title")?.textContent ?? "no title",
  );

/** Waits for the page to show these toasts, newest first, by the end of their titles. */
async function expectToasts(...names: string[]) {
  await until(() => {
    expect(titles()).toHaveLength(names.length);
    names.forEach((name, index) => expect(titles()[index]).toContain(name));
  });
}

/** Moves the clock, then gives React the chance to draw what the timers changed. */
async function pass(milliseconds: number) {
  await vi.advanceTimersByTimeAsync(milliseconds);
  await frame();
  await frame();
}

async function add(...names: string[]) {
  for (const name of names) queue.add({ title: name });
  await until(() => expect(titles().join()).toContain(names.at(-1)));
}

const toast = (name: string) => {
  const found = shown().find((element) => element.textContent?.includes(name));
  if (!found) throw new Error(`No toast named ${name}.`);
  return found;
};

const closeButtonOf = (element: HTMLElement) =>
  element.querySelector<HTMLElement>("button[aria-label='Close']") as HTMLElement;

const nearly = toastTimeout - 100;

// Vitest moves its clock on a little during each real pointer or keyboard action, by more
// on a slow machine, so a time measured across one is not exact.
const slack = toastTimeout / 4;

describe("timeout", () => {
  it("removes an ordinary toast after toast.timeout, and not before", async () => {
    await add("Export started");
    await pass(nearly);
    await expectToasts("Export started");
    await pass(200);
    await expectToasts();
  });

  it("never removes a danger toast or a toast with an action", async () => {
    queue.add({ tone: "danger", title: "Could not save" });
    queue.add({ title: "Task archived", action: { label: "Undo", onAction: () => {} } });
    await add("Export started");
    await pass(toastTimeout * 10);
    await expectToasts("Task archived", "Could not save");
  });
});

describe("pause", () => {
  it("stops the clock while the pointer is over a toast, and keeps what was left", async () => {
    await add("Export started");
    await pass(toastTimeout / 2);
    await userEvent.hover(toast("Export started"));
    await pass(toastTimeout * 10);
    await expectToasts("Export started");

    await userEvent.unhover(toast("Export started"));
    // Half the time is left. A clock that started again would still show the toast after
    // the second step.
    await pass(toastTimeout / 2 - slack);
    await expectToasts("Export started");
    await pass(slack + 100);
    await expectToasts();
  });

  it("stops the clock while focus is in the region", async () => {
    await add("Export started");
    await userEvent.keyboard("{F6}");
    await userEvent.tab();
    expect(document.activeElement).toBe(toast("Export started"));
    await pass(toastTimeout * 10);
    await expectToasts("Export started");

    origin.focus();
    await pass(toastTimeout + 100);
    await expectToasts();
  });

  it("does not start the clock of a toast that arrives under the pointer", async () => {
    await add("Export started");
    await userEvent.hover(toast("Export started"));
    await add("Timesheet approved");
    await pass(toastTimeout * 10);
    await expectToasts("Timesheet approved", "Export started");
  });

  it("does not start the clock of a toast that arrives while focus is held", async () => {
    await add("Export started");
    await userEvent.keyboard("{F6}");
    await add("Timesheet approved");
    await pass(toastTimeout * 10);
    await expectToasts("Timesheet approved", "Export started");
  });
});

describe("focus return", () => {
  it("moves to the next toast, then back to where it was, as toasts are closed", async () => {
    origin.focus();
    await add("Export started", "Timesheet approved");
    await userEvent.keyboard("{F6}");
    await userEvent.tab();
    await userEvent.tab();
    expect(document.activeElement).toBe(closeButtonOf(toast("Timesheet approved")));

    await userEvent.keyboard("{Enter}");
    await expectToasts("Export started");
    await until(() =>
      expect(toast("Export started").contains(document.activeElement)).toBe(true),
    );

    await userEvent.tab();
    expect(document.activeElement).toBe(closeButtonOf(toast("Export started")));
    await userEvent.keyboard("{Enter}");
    await expectToasts();
    await until(() => expect(document.activeElement).toBe(origin));
  });
});

describe("queue order", () => {
  it("shows the three newest, newest first, and brings the others back in turn", async () => {
    await add("One", "Two", "Three", "Four", "Five");
    await expectToasts("Five", "Four", "Three");

    await userEvent.click(closeButtonOf(toast("Five")));
    await expectToasts("Four", "Three", "Two");
    await userEvent.click(closeButtonOf(toast("Three")));
    await expectToasts("Four", "Two", "One");
  });

  it("starts a waiting toast's clock only once it is shown", async () => {
    await add("One", "Two", "Three", "Four");
    await pass(toastTimeout + 100);
    await expectToasts("One");
    await pass(nearly - 100);
    await expectToasts("One");
    await pass(300);
    await expectToasts();
  });

  it("announces queued toasts only when they become visible (A-11)", async () => {
    const log = document.querySelector("[role='log']") as HTMLElement;
    const logTexts = () => [...log.children].map((node) => node.textContent);

    queue.add({ tone: "danger", title: "One" });
    queue.add({ tone: "danger", title: "Two" });
    queue.add({ tone: "danger", title: "Three" });
    queue.add({ tone: "danger", title: "Four" });
    queue.add({ tone: "danger", title: "Five" });

    await expectToasts("Five", "Four", "Three");
    await until(() =>
      expect(logTexts()).toEqual(["Error: Three.", "Error: Four.", "Error: Five."]),
    );

    await userEvent.click(closeButtonOf(toast("Five")));
    await expectToasts("Four", "Three", "Two");
    await until(() =>
      expect(logTexts()).toEqual(["Error: Three.", "Error: Four.", "Error: Two."]),
    );
  });
});

describe("over a modal", () => {
  it("stays clickable and audible above an open dialog", async () => {
    root.render(
      <>
        <Dialog defaultOpen title="Edit rates">
          Rates body
        </Dialog>
        <ToastRegion queue={queue} />
      </>,
    );
    await until(() => expect(document.querySelector("[role='dialog']")).not.toBeNull());
    await add("Rates saved");
    const shown = toast("Rates saved");
    const region = shown.closest(".vps-toast-region") as HTMLElement;
    const log = document.querySelector("[role='log']") as HTMLElement;
    expect(region.closest("[inert], [aria-hidden='true']")).toBeNull();
    expect(log.closest("[inert], [aria-hidden='true']")).toBeNull();
    await userEvent.click(closeButtonOf(shown));
    await expectToasts();
    expect(document.querySelector("[role='dialog']")).not.toBeNull();
  });
});
