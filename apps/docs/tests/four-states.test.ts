// Unit tests for Patterns / Four states transition helpers and Vulto Studio fixtures (PLT-96).
import { describe, expect, it } from "vitest";
import {
  errorRaisedBy,
  nextStateAfterCreate,
  nextStateAfterRetry,
  shouldShowEmptyAction,
  studioBoardStatuses,
  studioBoardTasks,
  studioListGroups,
  studioListTasks,
  studioPanelProperties,
  surfaceKinds,
  surfaceLoadingLabel,
  surfaceRegionLabel,
  viewStates,
} from "../src/four-states-data";

describe("PLT-96 four states pattern helpers", () => {
  it("covers all three surfaces and all five view states (four states + populated)", () => {
    expect(surfaceKinds).toEqual(["list", "board", "panel"]);
    expect(viewStates).toEqual([
      "populated",
      "loading",
      "empty",
      "error",
      "no_permission",
    ]);
  });

  it("maps each surface to a plain-language loading and region label", () => {
    expect(surfaceLoadingLabel("list")).toBe("tasks");
    expect(surfaceLoadingLabel("board")).toBe("board tasks");
    expect(surfaceLoadingLabel("panel")).toBe("project properties");

    expect(surfaceRegionLabel("list")).toBe("Loaded Vulto Studio tasks");
    expect(surfaceRegionLabel("board")).toBe("Loaded Vulto Studio board");
    expect(surfaceRegionLabel("panel")).toBe("Loaded Vulto Studio properties");
  });

  it("shows empty create action only when the user can create (ENG-006 §7)", () => {
    expect(shouldShowEmptyAction(true)).toBe(true);
    expect(shouldShowEmptyAction(false)).toBe(false);
    expect(nextStateAfterCreate(true)).toBe("populated");
    expect(nextStateAfterCreate(false)).toBe("empty");
  });

  it("transitions retry outcome to populated or stays in error", () => {
    expect(nextStateAfterRetry("succeed")).toBe("populated");
    expect(nextStateAfterRetry("fail")).toBe("error");
  });

  it("uses role=alert only when raised by user action (ENG-006 §19.5)", () => {
    expect(errorRaisedBy(false)).toBe("page");
    expect(errorRaisedBy(true)).toBe("action");
  });

  it("provides fictional Vulto Studio fixtures for list, board and panel", () => {
    expect(studioListTasks.length).toBeGreaterThanOrEqual(4);
    expect(studioListGroups.map((g) => g.id)).toEqual(["in_progress", "todo", "done"]);
    for (const group of studioListGroups) {
      expect(studioListTasks.some((t) => t.status === group.id)).toBe(true);
    }

    expect(studioBoardStatuses).toEqual(["todo", "in_progress", "in_review"]);
    for (const status of studioBoardStatuses) {
      expect(studioBoardTasks.some((t) => t.status === status)).toBe(true);
    }

    expect(studioPanelProperties.map((p) => p.id)).toEqual([
      "status",
      "owner",
      "client",
      "target",
      "label",
    ]);
  });
});
