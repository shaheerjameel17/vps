// What the PLT-43 pages show, checked against the values Linear ENG-006 states.
// These expected values are the check, not a source: no page reads them.
import { defaultDensity } from "@vps/ui";
import { describe, expect, it } from "vitest";
import {
  buildDensityData,
  buildElevationData,
  buildMotionData,
  buildRadiusData,
  buildSpacingData,
  buildTypeData,
} from "../src/foundation-data";

const px = (value: number) => `${value}px`;

describe("ENG-006 §13.1 and §14.4a density", () => {
  const rows = new Map(buildDensityData().map((row) => [row.name, row]));
  it.each([
    ["size.control.sm", 24, 28],
    ["size.control.md", 28, 32],
    ["size.control.lg", 32, 36],
    ["size.row.default", 32, 44],
    ["size.row.dense", 28, 32],
    ["size.row.group", 32, 36],
    ["size.nav.item", 28, 30],
    ["size.avatar.row", 20, 20],
    ["size.touch", 44, 44],
    ["size.cell.week", 56, 64],
  ])("%s is %i Compact, %i Comfortable", (name, compact, comfortable) => {
    expect(rows.get(name)).toMatchObject({
      compact: px(compact),
      comfortable: px(comfortable),
    });
  });

  it("§15.1 default density is comfortable", () => {
    expect(defaultDensity).toBe("comfortable");
  });
});

describe("ENG-006 §14.1 radius", () => {
  const values = new Map(buildRadiusData().map((t) => [t.name, t.value]));
  it.each([
    ["radius.mark", 4],
    ["radius.control", 8],
    ["radius.card", 12],
    ["radius.panel", 14],
    ["radius.pill", 999],
  ])("%s is %i", (name, value) => {
    expect(values.get(name)).toBe(px(value));
  });
});

// §4 sizes and weights; §13.1 leaves body, meta and caption unchanged; §14.4 keeps
// the mono family for code; §15.2 adds reading.
describe("ENG-006 §4, §14.4 and §15.2 type", () => {
  const styles = new Map(buildTypeData().map((style) => [style.name, style]));
  const table = [
    ["type.display", "Geist", 24, 32, 600, false],
    ["type.title-lg", "Geist", 20, 28, 600, false],
    ["type.title", "Geist", 16, 24, 600, false],
    ["type.subtitle", "Geist", 14, 20, 600, false],
    ["type.body", "Geist", 13, 20, 400, false],
    ["type.body-strong", "Geist", 13, 20, 500, false],
    ["type.reading", "Geist", 15, 24, 400, false],
    ["type.label", "Geist", 12, 16, 500, false],
    ["type.meta", "Geist", 12, 16, 400, false],
    ["type.caption", "Geist", 11, 16, 500, false],
    ["type.mono", "Geist Mono", 12, 16, 500, false],
    ["type.numeric", "Geist", 13, 20, 500, true],
  ] as const;

  it("has these styles and no others", () => {
    expect([...styles.keys()]).toEqual(table.map(([name]) => name));
  });

  it.each(table)(
    "%s is %s %i/%i weight %i, tabular %s",
    (name, family, size, lineHeight, weight, tabular) => {
      expect(styles.get(name)).toMatchObject({
        family,
        size: px(size),
        lineHeight: px(lineHeight),
        weight: String(weight),
        tabular,
      });
    },
  );

  it("§4 section labels track +0.04em of the caption size", () => {
    expect(styles.get("type.caption")?.sectionTracking).toBe("0.44px");
  });
});

// §13 to §15 do not restate these, so §5 binds.
describe("ENG-006 §5 spacing, elevation and motion", () => {
  it("spacing is 0 2 4 6 8 12 16 20 24 32 40 48 64 plus space.popover-gap (4)", () => {
    expect(buildSpacingData().map((t) => t.value)).toEqual(
      [0, 2, 4, 4, 6, 8, 12, 16, 20, 24, 32, 40, 48, 64].map(px),
    );
  });

  const ink = (percent: number) => `rgb(11 21 48 / ${percent}%)`;
  it.each([
    ["elevation.1", `0px 1px 2px ${ink(4)}`],
    ["elevation.2", `0px 4px 16px ${ink(8)}`],
    ["elevation.3", `0px 16px 40px ${ink(12)}, 0px 2px 6px ${ink(6)}`],
  ])("%s Light shadow is %s", (name, shadow) => {
    expect(buildElevationData().find((l) => l.name === name)?.light.shadow).toBe(shadow);
  });

  const motion = buildMotionData();
  const values = new Map(
    [...motion.durations, ...motion.easings].map((t) => [t.name, t.value]),
  );
  it.each([
    ["motion.instant", "0ms"],
    ["motion.fast", "120ms"],
    ["motion.base", "180ms"],
    ["motion.slow", "260ms"],
    ["motion.easing.standard", "cubic-bezier(0.2, 0, 0, 1)"],
    ["motion.easing.exit", "cubic-bezier(0.4, 0, 1, 1)"],
  ])("%s is %s", (name, value) => {
    expect(values.get(name)).toBe(value);
  });
});
