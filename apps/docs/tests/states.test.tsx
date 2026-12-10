// @vitest-environment jsdom
// Empty, Loading and Error states (Linear PLT-83; ENG-006 §5, §6, §8, §13.3; ADR-013). Roles,
// the announcement and what a retry does with focus. Keyboard walks
// are the stories' play functions.
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { EmptyState, ErrorState, Inbox, LoadingState } from "@vps/ui";
import { defaultLoadingRowCount } from "@vps/ui/internal";
import { type RefObject, useRef, useState } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";

const noop = () => {};
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("PLT-83 empty state", () => {
  const html = (size: "page" | "inline") =>
    renderToStaticMarkup(
      <EmptyState
        size={size}
        icon={Inbox}
        title="Your inbox is clear"
        description="Mentions arrive here."
        action={{ label: "Open my work", onAction: noop }}
      />,
    );

  it("has a heading and the primary action on a page, neither accent nor heading inline", () => {
    expect(html("page")).toMatch(/<h2[^>]*>Your inbox is clear<\/h2>/);
    expect(html("page")).toContain('data-variant="primary"');
    expect(html("inline")).not.toMatch(/<h\d/);
    expect(html("inline")).toContain('data-variant="secondary"');
  });

  it("has a decorative icon and no live role", () => {
    expect(html("page")).toMatch(/<svg[^>]*aria-hidden="true"/);
    expect(html("page")).not.toMatch(/role="(alert|status)"|aria-live/);
  });
});

describe("PLT-83 loading state", () => {
  it("fills the live region after it is on the page, so that it is announced", () => {
    vi.useFakeTimers();
    render(<LoadingState label="tasks" />);
    const status = screen.getByRole("status");
    expect(status.textContent).toBe("");
    act(() => vi.runAllTimers());
    expect(status.textContent).toBe("Loading tasks");
    expect(status.closest("[aria-busy]")).toBeNull();
  });

  it("hides the rows it draws, and says nothing else", () => {
    const { container } = render(<LoadingState label="people" shape="table" />);
    const rows = container.querySelectorAll(".vps-skeleton-row");
    expect(rows).toHaveLength(defaultLoadingRowCount);
    for (const row of rows) expect(row.getAttribute("aria-hidden")).toBe("true");
    expect(container.querySelectorAll('[aria-busy="true"]')).toHaveLength(1);
  });
});

describe("PLT-83 error state", () => {
  it.each([
    ["page", false],
    ["system", false],
    ["action", true],
  ] as const)("raised by %s is an alert: %s", (raisedBy, alert) => {
    render(<ErrorState title="T" description="M" onRetry={noop} raisedBy={raisedBy} />);
    expect(screen.queryByRole("alert") !== null).toBe(alert);
    expect(screen.queryByRole("status")).toBeNull();
  });

  function Retrying({ target }: { target?: boolean }) {
    const [loaded, setLoaded] = useState(false);
    const content = useRef<HTMLDivElement>(null);
    return (
      <>
        <button type="button">Elsewhere</button>
        {loaded ? (
          <div ref={content as RefObject<HTMLDivElement>}>Loaded</div>
        ) : (
          <ErrorState
            title="T"
            description="M"
            focusAfterRetryRef={target ? content : undefined}
            onRetry={() => setLoaded(true)}
          />
        )}
      </>
    );
  }

  const retry = async () => {
    const button = screen.getByRole("button", { name: "Retry" });
    button.focus();
    fireEvent.click(button);
    await act(() => Promise.resolve());
  };

  it("moves focus to the content when the retry works at once", async () => {
    render(<Retrying target />);
    await retry();
    expect(document.activeElement).toBe(screen.getByText("Loaded"));
  });

  it("does not take focus when it goes away without a retry of the person's", async () => {
    const content = { current: document.createElement("div") };
    document.body.append(content.current);
    const { rerender } = render(
      <ErrorState
        title="T"
        description="M"
        onRetry={noop}
        focusAfterRetryRef={content}
      />,
    );
    screen.getByRole("button", { name: "Retry" }).focus();
    rerender(<p>Gone</p>);
    await act(() => Promise.resolve());
    expect(document.activeElement).toBe(document.body);
    content.current.remove();
  });
});
