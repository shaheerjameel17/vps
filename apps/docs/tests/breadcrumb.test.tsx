// @vitest-environment jsdom
// Breadcrumb unit tests (PLT-94, ENG-006 §13.4, §14.4, §19.5).
import { Breadcrumb } from "@vps/ui";
import { fireEvent, render, screen } from "@testing-library/react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { provided } from "./provided";

describe("PLT-94 Breadcrumb", () => {
  it("renders a labelled nav landmark with aria-current='page' on the last item", () => {
    const html = renderToStaticMarkup(
      provided(
        <Breadcrumb
          items={[
            { id: "clients", label: "Clients", href: "#/clients" },
            { id: "audit", label: "Q4 Platform Audit" },
          ]}
        />,
      ),
    );
    expect(html).toContain('<nav class="vps-breadcrumb" aria-label="Breadcrumb">');
    expect(html).toContain('href="#/clients"');
    expect(html).toContain('aria-current="page"');
    expect(html).toContain("Q4 Platform Audit");
  });

  it("calls onAction on ancestor items and ignores it on the current item", () => {
    const ancestorAction = vi.fn();
    const currentAction = vi.fn();
    render(
      provided(
        <Breadcrumb
          items={[
            { id: "clients", label: "Clients", onAction: ancestorAction },
            { id: "audit", label: "Q4 Platform Audit", onAction: currentAction },
          ]}
        />,
      ),
    );

    fireEvent.click(screen.getByRole("link", { name: "Clients" }));
    expect(ancestorAction).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByText("Q4 Platform Audit"));
    expect(currentAction).not.toHaveBeenCalled();
  });

  it("supports currentKind='location' and custom landmark label", () => {
    const html = renderToStaticMarkup(
      provided(
        <Breadcrumb
          label="Peek breadcrumb"
          currentKind="location"
          items={[
            { id: "project", label: "Q4 Platform Audit", href: "#project" },
            { id: "task", label: "DEL-214" },
          ]}
        />,
      ),
    );
    expect(html).toContain('<nav class="vps-breadcrumb" aria-label="Peek breadcrumb">');
    expect(html).toContain('aria-current="location"');
    expect(html).not.toContain('aria-current="page"');
  });
});
