// @vitest-environment jsdom
// Empty, Loading and Error states (Linear PLT-83; ENG-006 §5, §6, §8, §13.3; ADR-013). Roles,
// the announcement and what a retry does with focus. Keyboard walks
// are the stories' play functions.
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import {
  EmptyState,
  ErrorState,
  Inbox,
  LoadingState,
  NoPermissionState,
  PanelSection,
  VultoProvider,
} from "@vps/ui";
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

describe("PLT-91 A-18 persistent polite announcer", () => {
  it("mounts one persistent polite live region before the first message", () => {
    render(
      <VultoProvider>
        <div>Ready</div>
      </VultoProvider>,
    );
    const regions = screen.getAllByRole("status");
    expect(regions).toHaveLength(1);
    const region = regions[0] as HTMLElement;
    expect(region.getAttribute("aria-live")).toBe("polite");
    expect(region.getAttribute("aria-atomic")).toBe("true");
    expect(region.getAttribute("data-live-announcer")).toBe("true");
    expect(region.textContent).toBe("");
  });

  it("reuses the same region across messages and never creates a region per message", () => {
    vi.useFakeTimers();
    const { rerender } = render(
      <VultoProvider>
        <div>Idle</div>
      </VultoProvider>,
    );
    const region = screen.getByRole("status");

    rerender(
      <VultoProvider>
        <LoadingState label="tasks" />
      </VultoProvider>,
    );
    expect(screen.getAllByRole("status")).toEqual([region]);
    act(() => vi.runAllTimers());
    expect(region.textContent).toBe("Loading tasks");

    rerender(
      <VultoProvider>
        <LoadingState label="people" />
        <LoadingState label="projects" />
      </VultoProvider>,
    );
    expect(screen.getAllByRole("status")).toEqual([region]);
    act(() => vi.runAllTimers());
    expect(region.textContent).toBe("Loading projects");
  });

  it("announces repeated identical messages again by clearing and inserting a fresh child", () => {
    vi.useFakeTimers();
    const { rerender } = render(
      <VultoProvider>
        <LoadingState key="first" label="tasks" />
      </VultoProvider>,
    );
    const region = screen.getByRole("status");
    act(() => vi.runAllTimers());
    expect(region.textContent).toBe("Loading tasks");
    const firstChild = region.firstChild;
    expect(firstChild).not.toBeNull();

    // Unmount and remount with the exact same message: the region clears synchronously and
    // inserts a brand-new child node on the next tick so screen readers re-announce it.
    rerender(
      <VultoProvider>
        <LoadingState key="second" label="tasks" />
      </VultoProvider>,
    );
    expect(screen.getAllByRole("status")).toEqual([region]);
    expect(region.textContent).toBe("");
    act(() => vi.runAllTimers());
    expect(region.textContent).toBe("Loading tasks");
    expect(region.firstChild).not.toBe(firstChild);
  });

  it("mounts only one persistent region even with nested VultoProviders", () => {
    render(
      <VultoProvider platform="mac">
        <VultoProvider locale="en-GB">
          <div>Nested</div>
        </VultoProvider>
      </VultoProvider>,
    );
    expect(screen.getAllByRole("status")).toHaveLength(1);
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

describe("PLT-108 no permission state", () => {
  const html = (size: "page" | "inline") =>
    renderToStaticMarkup(
      <NoPermissionState
        size={size}
        title="You don't have access to this project"
        description="Ask a workspace admin for access."
        action={{ label: "Request access", onAction: noop }}
        link={{ label: "Role permissions", href: "#roles" }}
      />,
    );

  it("has a heading and primary action on a page, neither accent nor heading inline, and no retry", () => {
    expect(html("page")).toMatch(
      /<h2[^>]*>You don&#x27;t have access to this project<\/h2>/,
    );
    expect(html("page")).toContain('data-variant="primary"');
    expect(html("inline")).not.toMatch(/<h\d/);
    expect(html("inline")).toContain('data-variant="secondary"');
    expect(html("page")).not.toContain("Retry");
  });

  it("has a decorative Lock icon and no live role on the block itself", () => {
    expect(html("page")).toMatch(/<svg[^>]*aria-hidden="true"/);
    expect(html("page")).not.toMatch(/role="(alert|status)"|aria-live/);
  });

  it("fires the optional action callback when pressed", () => {
    const onAction = vi.fn();
    render(
      <NoPermissionState
        title="Tasks are restricted"
        description="Ask a project manager for access."
        action={{ label: "Request access", onAction }}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Request access" }));
    expect(onAction).toHaveBeenCalledTimes(1);
  });

  it("announces once through the persistent polite live region when it appears", () => {
    vi.useFakeTimers();
    render(
      <VultoProvider>
        <NoPermissionState
          title="You don't have access to this project"
          description="Ask a workspace admin for access."
        />
      </VultoProvider>,
    );
    const regions = screen.getAllByRole("status");
    expect(regions).toHaveLength(1);
    const region = regions[0] as HTMLElement;
    expect(region.textContent).toBe("");
    act(() => vi.runAllTimers());
    expect(region.textContent).toBe(
      "You don't have access to this project. Ask a workspace admin for access",
    );
  });
});

describe("PLT-173 heading level", () => {
  const text = { title: "Not here", description: "Nothing to see." };
  const states = {
    EmptyState: (level?: 1 | 2) => (
      <EmptyState {...text} icon={Inbox} headingLevel={level} />
    ),
    ErrorState: (level?: 1 | 2) => (
      <ErrorState {...text} onRetry={noop} headingLevel={level} />
    ),
    NoPermissionState: (level?: 1 | 2) => (
      <NoPermissionState {...text} headingLevel={level} />
    ),
  };

  it.each(Object.entries(states))(
    "%s takes level 1, and is 2 without one",
    (_, state) => {
      const html = (level?: 1 | 2) => renderToStaticMarkup(state(level));
      expect(html(1)).toMatch(/<h1 class="vps-state__title">/);
      expect(html()).toMatch(/<h2 class="vps-state__title">/);
      expect(html(1).replace("<h1 ", "<h2 ").replace("</h1>", "</h2>")).toBe(html());
    },
  );

  it("leaves the levels of other components at 2 to 4", () => {
    const section = { title: "Details", children: null };
    expect(<PanelSection {...section} headingLevel={2} />).toBeTruthy();
    // @ts-expect-error -- a section is never the page's own heading
    expect(<PanelSection {...section} headingLevel={1} />).toBeTruthy();
  });
});
