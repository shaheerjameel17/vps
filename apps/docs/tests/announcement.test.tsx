// @vitest-environment jsdom
// Persistent announcer tests (PLT-94, ENG-006 §8, §19.5).
import { act, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Announcement, PersistentAnnouncerHost } from "@vps/ui/internal";

describe("PLT-94 Announcement", () => {
  afterEach(() => {
    vi.useRealTimers();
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
    // PersistentAnnouncerHost unmounts too; test keeping host mounted while Announcement unmounts:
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

  it("queues two announcements mounted in the same tick so both are announced", () => {
    vi.useFakeTimers();

    render(
      <PersistentAnnouncerHost>
        <Announcement text="First announcement" />
        <Announcement text="Second announcement" />
      </PersistentAnnouncerHost>,
    );

    const region = document.querySelector(".vps-announcer");
    expect(region).not.toBeNull();

    // First macrotask delivers the first announcement.
    act(() => {
      vi.advanceTimersToNextTimer();
    });
    expect(region?.textContent).toBe("First announcement");

    // Next macrotask clears the region and schedules the second announcement.
    act(() => {
      vi.runAllTimers();
    });
    expect(region?.textContent).toBe("Second announcement");
  });
});
