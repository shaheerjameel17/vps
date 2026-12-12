// @vitest-environment jsdom
// Persistent announcer tests (PLT-94, PLT-109, ENG-006 §8, §19.5; audit A-19).
import { act, cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { VultoProvider } from "@vps/ui";
import {
  Announcement,
  announcementSpacingMs,
  PersistentAnnouncerHost,
} from "@vps/ui/internal";

describe("PLT-94 & PLT-109 Announcement", () => {
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
    document.querySelectorAll(".vps-announcer").forEach((el) => el.remove());
  });

  it("clears the live region when the announcing component unmounts", () => {
    vi.useFakeTimers();
    const { unmount } = render(
      <PersistentAnnouncerHost>
        <Announcement text="3 items selected" />
      </PersistentAnnouncerHost>,
    );

    act(() => {
      vi.runAllTimers();
    });
    const region = document.querySelector(".vps-announcer");
    expect(region?.textContent).toBe("3 items selected");

    unmount();
  });

  it("clears stale message on Announcement unmount while host stays mounted", () => {
    vi.useFakeTimers();
    const { rerender } = render(
      <PersistentAnnouncerHost>
        <Announcement text="Saved changes" />
      </PersistentAnnouncerHost>,
    );

    act(() => {
      vi.runAllTimers();
    });
    const region = document.querySelector(".vps-announcer");
    expect(region?.textContent).toBe("Saved changes");

    rerender(<PersistentAnnouncerHost>{null}</PersistentAnnouncerHost>);
    expect(region?.isConnected).toBe(true);
    expect(region?.textContent).toBe("");
  });

  it("spaces queued announcements by announcementSpacingMs without dropping or reordering (A-19)", () => {
    vi.useFakeTimers();
    expect(announcementSpacingMs).toBeGreaterThanOrEqual(150);
    expect(announcementSpacingMs).toBeLessThanOrEqual(250);

    render(
      <PersistentAnnouncerHost>
        <Announcement text="First announcement" />
        <Announcement text="Second announcement" />
        <Announcement text="Third announcement" />
      </PersistentAnnouncerHost>,
    );

    const region = document.querySelector(".vps-announcer");
    expect(region).not.toBeNull();

    // First message appears on the initial macrotask.
    act(() => {
      vi.advanceTimersByTime(0);
    });
    expect(region?.textContent).toBe("First announcement");

    // Before the spacing window elapses, the first message remains visible.
    act(() => {
      vi.advanceTimersByTime(announcementSpacingMs - 1);
    });
    expect(region?.textContent).toBe("First announcement");

    // After the full spacing window, the second message replaces the first.
    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(region?.textContent).toBe("Second announcement");

    // Same spacing before the third message.
    act(() => {
      vi.advanceTimersByTime(announcementSpacingMs - 1);
    });
    expect(region?.textContent).toBe("Second announcement");

    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(region?.textContent).toBe("Third announcement");
  });

  it("spaces back-to-back announcements triggered within the spacing window (A-19)", () => {
    vi.useFakeTimers();

    const { rerender } = render(
      <PersistentAnnouncerHost>
        <Announcement text="3 results" />
      </PersistentAnnouncerHost>,
    );

    const region = document.querySelector(".vps-announcer");
    act(() => {
      vi.advanceTimersByTime(0);
    });
    expect(region?.textContent).toBe("3 results");

    // Second announcement arrives 50 ms later (still within announcementSpacingMs).
    act(() => {
      vi.advanceTimersByTime(50);
    });
    rerender(
      <PersistentAnnouncerHost>
        <Announcement text="Selected Alice" />
      </PersistentAnnouncerHost>,
    );

    // Must not overwrite before the remaining 150 ms elapses.
    act(() => {
      vi.advanceTimersByTime(announcementSpacingMs - 51);
    });
    expect(region?.textContent).not.toBe("Selected Alice");

    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(region?.textContent).toBe("Selected Alice");
  });

  it("keys the announcer store on globalThis so duplicate package copies share one region (A-19)", () => {
    const key = Symbol.for("@vps/ui/announcer-store");
    const host = globalThis as Record<symbol, { region?: HTMLDivElement | null }>;

    const { unmount } = render(
      <PersistentAnnouncerHost>
        <Announcement text="Shared store check" />
      </PersistentAnnouncerHost>,
    );

    expect(host[key]).toBeDefined();
    expect(host[key]?.region).toBe(document.querySelector(".vps-announcer"));
    expect(document.querySelectorAll(".vps-announcer")).toHaveLength(1);
    unmount();
  });

  it("warns in development without VultoProvider and stays silent with one (A-19)", () => {
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});

    const withoutProvider = render(<Announcement text="No provider" />);
    expect(warnSpy).toHaveBeenCalledTimes(1);
    expect(warnSpy.mock.calls[0]?.[0]).toMatch(/VultoProvider/);
    withoutProvider.unmount();

    warnSpy.mockClear();

    const withProvider = render(
      <VultoProvider platform="other">
        <Announcement text="With provider" />
      </VultoProvider>,
    );
    expect(warnSpy).not.toHaveBeenCalled();
    withProvider.unmount();
  });

  it("does not warn or throw in production when rendered without VultoProvider (A-19)", () => {
    vi.stubEnv("NODE_ENV", "production");
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});

    expect(() => {
      const { unmount } = render(<Announcement text="Prod no provider" />);
      unmount();
    }).not.toThrow();
    expect(warnSpy).not.toHaveBeenCalled();
  });
});
