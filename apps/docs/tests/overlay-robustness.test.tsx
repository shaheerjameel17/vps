// @vitest-environment jsdom
// Overlay robustness (Linear PLT-88; audit findings A-09, A-10, A-11; ENG-006 §19.4, §19.5).
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import {
  Button,
  ConfirmDialog,
  createToastQueue,
  Dialog,
  InlineAlert,
  PeekPanel,
  ToastRegion,
  Tooltip,
  useCommandPaletteShortcut,
  useIsModalOpen,
  VultoProvider,
} from "@vps/ui";
import { isAnotherModalOpen } from "@vps/ui/internal";
import { useState } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

beforeEach(() => {
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  document.documentElement.removeAttribute("data-modal-open");
});

const flushMicrotasks = async () => {
  await Promise.resolve();
  await Promise.resolve();
};

describe("PLT-88 ConfirmDialog rejection handling (A-09)", () => {
  it("catches a rejected Promise, shows an alert inside the dialog, and raises no unhandledRejection", async () => {
    const unhandled: unknown[] = [];
    const onUnhandled = (reason: unknown) => {
      unhandled.push(reason);
    };
    process.on("unhandledRejection", onUnhandled);
    try {
      render(
        <ConfirmDialog
          defaultOpen
          title="Delete project?"
          description="This cannot be undone."
          actionLabel="Delete project"
          onAction={() => Promise.reject(new Error("Server said no"))}
        />,
      );

      const dialog = screen.getByRole("alertdialog", { name: "Delete project?" });
      const action = within(dialog).getByRole("button", { name: "Delete project" });
      fireEvent.click(action);

      const alert = await within(dialog).findByRole("alert");
      expect(alert.textContent).toContain("Server said no");
      const cancel = within(dialog).getByRole("button", {
        name: "Cancel",
      }) as HTMLButtonElement;
      expect(cancel.disabled).toBe(false);
      expect(screen.getByRole("alertdialog")).toBe(dialog);

      await flushMicrotasks();
      expect(unhandled).toEqual([]);
    } finally {
      process.off("unhandledRejection", onUnhandled);
    }
  });

  it("awaits and catches a non-Promise thenable without raising unhandledRejection", async () => {
    const unhandled: unknown[] = [];
    const onUnhandled = (reason: unknown) => {
      unhandled.push(reason);
    };
    process.on("unhandledRejection", onUnhandled);
    try {
      let rejectThenable: ((reason: unknown) => void) | undefined;
      const customThenable = {
        then(_resolve: unknown, reject: (reason: unknown) => void) {
          rejectThenable = reject;
        },
      };

      render(
        <ConfirmDialog
          defaultOpen
          title="Archive workspace?"
          description="Members lose access."
          actionLabel="Archive workspace"
          onAction={() => customThenable}
        />,
      );

      const dialog = screen.getByRole("alertdialog", { name: "Archive workspace?" });
      fireEvent.click(within(dialog).getByRole("button", { name: "Archive workspace" }));

      // While the thenable is pending, Cancel is disabled and the action button is pending.
      const cancel = within(dialog).getByRole("button", {
        name: "Cancel",
      }) as HTMLButtonElement;
      await waitFor(() => expect(cancel.disabled).toBe(true));

      act(() => {
        rejectThenable?.(new Error("Thenable rejected"));
      });

      const alert = await within(dialog).findByRole("alert");
      expect(alert.textContent).toContain("Thenable rejected");
      expect(cancel.disabled).toBe(false);

      await flushMicrotasks();
      expect(unhandled).toEqual([]);
    } finally {
      process.off("unhandledRejection", onUnhandled);
    }
  });

  it("delegates error rendering to onError when provided and does not render the default alert", async () => {
    const unhandled: unknown[] = [];
    const onUnhandled = (reason: unknown) => {
      unhandled.push(reason);
    };
    process.on("unhandledRejection", onUnhandled);
    try {
      const onError = vi.fn();
      function CustomConfirm() {
        const [message, setMessage] = useState<string | null>(null);
        return (
          <ConfirmDialog
            defaultOpen
            title="Delete draft?"
            description="This cannot be undone."
            actionLabel="Delete draft"
            onAction={() => Promise.reject(new Error("Locked by reviewer"))}
            onError={(error) => {
              onError(error);
              setMessage(error instanceof Error ? error.message : String(error));
            }}
          >
            {message ? (
              <InlineAlert
                tone="danger"
                raisedBy="action"
                title="Custom"
                description={message}
              />
            ) : null}
          </ConfirmDialog>
        );
      }

      render(<CustomConfirm />);
      const dialog = screen.getByRole("alertdialog", { name: "Delete draft?" });
      fireEvent.click(within(dialog).getByRole("button", { name: "Delete draft" }));

      await waitFor(() => expect(onError).toHaveBeenCalledTimes(1));
      const alerts = within(dialog).getAllByRole("alert");
      expect(alerts).toHaveLength(1);
      expect(alerts[0]?.textContent).toContain("Custom");
      expect(alerts[0]?.textContent).toContain("Locked by reviewer");

      await flushMicrotasks();
      expect(unhandled).toEqual([]);
    } finally {
      process.off("unhandledRejection", onUnhandled);
    }
  });
});

describe("PLT-88 unified modal store (A-10)", () => {
  it("confirms React Aria does not write data-ismodal, and derives data-modal-open from the store", () => {
    const { rerender } = render(
      <Dialog isOpen title="Edit task">
        Body
      </Dialog>,
    );

    const modal = document.querySelector(".vps-dialog");
    expect(modal).not.toBeNull();
    // React Aria's Modal does not write data-ismodal or aria-modal.
    expect(modal?.hasAttribute("data-ismodal")).toBe(false);
    expect(modal?.hasAttribute("aria-modal")).toBe(false);
    expect(isAnotherModalOpen()).toBe(true);
    expect(document.documentElement.getAttribute("data-modal-open")).toBe("true");

    rerender(
      <Dialog isOpen={false} title="Edit task">
        Body
      </Dialog>,
    );
    expect(isAnotherModalOpen()).toBe(false);
    expect(document.documentElement.hasAttribute("data-modal-open")).toBe(false);
  });

  it("shares modal state across two separate React roots via the Symbol.for global registry", async () => {
    const hostA = document.body.appendChild(document.createElement("div"));
    const hostB = document.body.appendChild(document.createElement("div"));
    const rootA = createRoot(hostA);
    const rootB = createRoot(hostB);

    const onPaletteOpen = vi.fn();
    const onPeekOpenChange = vi.fn();

    function RootBApp() {
      const modalOpen = useIsModalOpen();
      useCommandPaletteShortcut({ onOpen: onPaletteOpen });
      return (
        <VultoProvider platform="other">
          <div data-testid="root-b-state">{modalOpen ? "modal-open" : "no-modal"}</div>
          <Tooltip label="Root B tip" defaultOpen>
            <Button>Root B trigger</Button>
          </Tooltip>
          <PeekPanel
            defaultOpen
            onOpenChange={onPeekOpenChange}
            breadcrumb={[{ label: "Task" }]}
          >
            Peek body
          </PeekPanel>
        </VultoProvider>
      );
    }

    try {
      act(() => {
        rootB.render(<RootBApp />);
        rootA.render(
          <Dialog isOpen={false} title="Root A modal">
            Hello
          </Dialog>,
        );
      });

      expect(within(hostB).getByTestId("root-b-state").textContent).toBe("no-modal");
      expect(document.querySelector(".vps-tooltip")).not.toBeNull();

      // Open the modal in Root A: Root B immediately sees it via the shared store.
      act(() => {
        rootA.render(
          <Dialog isOpen title="Root A modal">
            Hello
          </Dialog>,
        );
      });

      expect(within(hostB).getByTestId("root-b-state").textContent).toBe("modal-open");
      expect(document.documentElement.getAttribute("data-modal-open")).toBe("true");

      // Root B's uncontrolled tooltip closes when Root A's modal opens.
      await waitFor(() => expect(document.querySelector(".vps-tooltip")).toBeNull());

      // Root B's Mod+K shortcut and PeekPanel Escape are both blocked while Root A's modal is open.
      fireEvent.keyDown(document, { key: "k", ctrlKey: true });
      fireEvent.keyDown(document, { key: "Escape" });
      expect(onPaletteOpen).not.toHaveBeenCalled();
      expect(onPeekOpenChange).not.toHaveBeenCalled();

      // Verify the global Symbol.for registry entry holds the active modal stack.
      const registry = (
        globalThis as Record<symbol, { stack: readonly string[] } | undefined>
      )[Symbol.for("@vps/ui/modal-store")];
      expect(registry?.stack).toHaveLength(1);

      // Closing Root A's modal restores Root B.
      act(() => {
        rootA.render(
          <Dialog isOpen={false} title="Root A modal">
            Hello
          </Dialog>,
        );
      });

      expect(within(hostB).getByTestId("root-b-state").textContent).toBe("no-modal");
      expect(document.documentElement.hasAttribute("data-modal-open")).toBe(false);
    } finally {
      act(() => {
        rootA.unmount();
        rootB.unmount();
      });
      hostA.remove();
      hostB.remove();
    }
  });
});

describe("PLT-88 toast visibility announcements (A-11)", () => {
  it("does not announce queued toasts behind maxVisible until they become visible", () => {
    const queue = createToastQueue();
    render(<ToastRegion queue={queue} />);
    const log = screen.getByRole("log");

    const keys: string[] = [];
    act(() => {
      for (let n = 1; n <= 5; n += 1) {
        keys.push(queue.add({ tone: "danger", title: `Toast ${n}` }));
      }
    });

    const logTexts = () => [...log.children].map((node) => node.textContent);
    // Only the 3 visible toasts (3, 4, 5) are announced; queued 1 and 2 are silent.
    expect(logTexts()).toEqual(["Error: Toast 3.", "Error: Toast 4.", "Error: Toast 5."]);

    // Closing Toast 5 reveals Toast 2, which is now appended to the polite log.
    act(() => {
      queue.close(keys[4] as string);
    });
    expect(logTexts()).toEqual(["Error: Toast 3.", "Error: Toast 4.", "Error: Toast 2."]);

    // Closing Toast 3 reveals Toast 1, which is now appended to the polite log.
    act(() => {
      queue.close(keys[2] as string);
    });
    expect(logTexts()).toEqual(["Error: Toast 4.", "Error: Toast 2.", "Error: Toast 1."]);

    act(() => {
      queue.clear();
    });
    expect(logTexts()).toEqual([]);
  });
});
