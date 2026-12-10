// Throttled real-browser regression tests for the two PLT-80 CI-runner flakes (Linear PLT-88):
// 1. A closed Tooltip staying mounted in the DOM (invisible, in `data-exiting`) when an exit
//    animation is cancelled or interrupted under load.
// 2. A hovered SubmenuItem opening its submenu under CPU throttling (4x and 6x).
import { act, cleanup, render } from "@testing-library/react";
import {
  Button,
  CommandPalette,
  MenuItem,
  MenuSection,
  MenuTrigger,
  SubmenuItem,
  Tooltip,
  Users,
} from "@vps/ui";
import { submenuOpenDelay } from "@vps/ui/internal";
import { useEffect, useState } from "react";
import { commands, userEvent } from "vitest/browser";
import { afterEach, describe, expect, it } from "vitest";

const setCpuRate = (rate: number) =>
  (
    commands as unknown as {
      setCpuThrottlingRate: (rate: number) => Promise<void>;
    }
  ).setCpuThrottlingRate(rate);

const frame = () =>
  new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));

async function waitForCondition(check: () => void, timeoutMs = 4000) {
  const deadline = performance.now() + timeoutMs;
  let lastError: unknown;
  while (performance.now() < deadline) {
    try {
      check();
      return;
    } catch (error) {
      lastError = error;
      await frame();
    }
  }
  throw lastError;
}

afterEach(async () => {
  await setCpuRate(1);
  await userEvent.unhover(document.body);
  cleanup();
  document.body.replaceChildren();
});

function ControlledTooltip() {
  const [open, setOpen] = useState(false);
  return (
    <div>
      <Tooltip label="Tip" isOpen={open} onOpenChange={setOpen}>
        <Button>Anchor</Button>
      </Tooltip>
      <button type="button" data-testid="open" onClick={() => setOpen(true)}>
        Open
      </button>
      <button type="button" data-testid="close" onClick={() => setOpen(false)}>
        Close
      </button>
    </div>
  );
}

function TooltipWithModal() {
  const [isOpen, setOpen] = useState(false);
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "m") setOpen(true);
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, []);
  return (
    <div>
      <Tooltip label="Create task" defaultOpen>
        <Button>New task</Button>
      </Tooltip>
      <CommandPalette isOpen={isOpen} onOpenChange={setOpen}>
        <MenuSection title="Create">
          <MenuItem id="task">New task</MenuItem>
        </MenuSection>
      </CommandPalette>
    </div>
  );
}

describe.each([4, 6])("PLT-88 throttled overlays (%ix CPU)", (rate) => {
  it("unmounts a closed tooltip even when its exit animation is cancelled", async () => {
    await setCpuRate(rate);
    // Temporarily disable makeAnimationsInstant so real CSS exit animations run.
    const instantStyles = [...document.head.querySelectorAll("style")].filter((style) =>
      style.textContent?.includes("animation: none !important"),
    );
    for (const style of instantStyles) style.media = "not all";
    try {
      const { getByTestId } = render(<ControlledTooltip />);
      act(() => {
        getByTestId("open").click();
      });
      await frame();
      act(() => {
        getByTestId("close").click();
      });
      const tooltip = document.querySelector<HTMLElement>(".vps-tooltip");
      if (tooltip) {
        for (const animation of tooltip.getAnimations()) animation.cancel();
      }
      await waitForCondition(() => {
        expect(document.querySelector(".vps-tooltip")).toBeNull();
      }, 2000);
    } finally {
      for (const style of instantStyles) style.media = "";
    }
  });

  it("unmounts an open tooltip immediately when a modal covers it", async () => {
    await setCpuRate(rate);
    render(<TooltipWithModal />);
    await waitForCondition(() => {
      expect(document.querySelector(".vps-tooltip")).not.toBeNull();
    });
    await userEvent.keyboard("m");
    await waitForCondition(() => {
      expect(document.querySelector('[role="dialog"]')).not.toBeNull();
    });
    await waitForCondition(() => {
      expect(document.querySelector(".vps-tooltip")).toBeNull();
    }, 2000);
  });

  it("opens a submenu on hover under CPU throttling", async () => {
    await setCpuRate(rate);
    const { getByRole } = render(
      <div style={{ minBlockSize: "300px" }}>
        <MenuTrigger trigger={<Button>Task actions</Button>} aria-label="Task actions">
          <MenuItem id="edit">Edit</MenuItem>
          <SubmenuItem
            id="assign"
            icon={Users}
            menu={
              <>
                <MenuItem id="ada">Ada Lovelace</MenuItem>
                <MenuItem id="grace">Grace Hopper</MenuItem>
              </>
            }
          >
            Assign to
          </SubmenuItem>
        </MenuTrigger>
      </div>,
    );
    await userEvent.click(getByRole("button", { name: "Task actions" }));
    let item: HTMLElement | null = null;
    await waitForCondition(() => {
      const menu = document.querySelector('[role="menu"]');
      expect(menu?.closest("[data-placement]")).not.toBeNull();
      item = document.querySelector<HTMLElement>(
        '[aria-haspopup="menu"][role="menuitem"]',
      );
      expect(item).not.toBeNull();
    });
    if (!item) throw new Error("Submenu item not found");
    await userEvent.hover(item);
    await waitForCondition(() => {
      expect(document.querySelectorAll('[role="menu"]').length).toBeGreaterThanOrEqual(2);
    }, submenuOpenDelay * 10);
  });
});
