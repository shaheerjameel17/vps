// @vitest-environment jsdom
// PLT-138, PLT-129: the progress bar's numbers and words, and the metric tile around it.
import { cleanup, render, screen, within } from "@testing-library/react";
import { MetricTile, ProgressBar } from "@vps/ui";
import { afterEach, describe, expect, it } from "vitest";
import { provided } from "./provided";

afterEach(cleanup);

const meter = (name: string) => screen.getByRole("meter", { name });
const read = (name: string) =>
  ["aria-valuenow", "aria-valuemax", "aria-valuetext"].map((attribute) =>
    meter(name).getAttribute(attribute),
  );

describe("ProgressBar (PLT-138)", () => {
  it("is a meter with a text value, and shows the same text", () => {
    render(
      provided(<ProgressBar aria-label="Budget" value={66} valueLabel="212 of 320 h" />),
    );
    expect(read("Budget")).toEqual(["66", "100", "212 of 320 h"]);
    expect(meter("Budget").textContent).toBe("212 of 320 h");
  });

  it("uses the per cent in the locale when it has no words", () => {
    render(
      provided(<ProgressBar aria-label="Budget" value={66.4} />, { locale: "en-GB" }),
    );
    expect(meter("Budget").textContent).toBe("66%");
  });

  it("goes past 100 and says how much is over", () => {
    render(
      provided(<ProgressBar aria-label="Budget" value={125} valueLabel="250 of 200 h" />),
    );
    expect(read("Budget")).toEqual(["125", "125", "250 of 200 h, 25% over"]);
    expect(meter("Budget").hasAttribute("data-over")).toBe(true);
    const track = meter("Budget").querySelector<HTMLElement>(".vps-progress__track");
    expect(track?.style.getPropertyValue("--limit")).toBe("0.8");
  });

  it("is not over at exactly 100", () => {
    render(provided(<ProgressBar aria-label="Budget" value={100} />));
    expect(meter("Budget").hasAttribute("data-over")).toBe(false);
  });

  it.each([Number.NaN, Number.POSITIVE_INFINITY, -5])(
    "shows %s as nothing used",
    (value) => {
      render(
        provided(<ProgressBar aria-label="Budget" value={value} valueLabel="None" />),
      );
      expect(read("Budget")).toEqual(["0", "100", "None"]);
    },
  );

  it("keeps the text value when the text is hidden", () => {
    render(
      provided(
        <ProgressBar
          aria-label="Budget"
          value={5}
          valueLabel="5 of 100 h"
          isValueHidden
        />,
      ),
    );
    expect(meter("Budget").textContent).toBe("");
    expect(read("Budget")[2]).toBe("5 of 100 h");
  });
});

describe("MetricTile (PLT-129)", () => {
  it("is a group named by its label, with the number, the unit and a meter", () => {
    render(
      provided(
        <MetricTile
          label="Hours used"
          value="212"
          unit="h"
          progress={{ value: 66, tone: "success" }}
        />,
      ),
    );
    const tile = screen.getByRole("group", { name: "Hours used" });
    expect(tile.textContent).toBe("Hours used212 h");
    expect(within(tile).getByRole("meter").getAttribute("data-tone")).toBe("success");
    expect(within(tile).queryByRole("button")).toBeNull();
  });
});
