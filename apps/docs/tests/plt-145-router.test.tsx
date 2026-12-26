// @vitest-environment jsdom
// Links and the app's router (Linear PLT-145, PLT-152; ENG-006 §19.7).
import { cleanup, createEvent, fireEvent, render, screen } from "@testing-library/react";
import {
  Breadcrumb,
  Inbox,
  Sidebar,
  SidebarItem,
  TextLink,
  VultoProvider,
  type RouterOptions,
} from "@vps/ui";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const navigate = vi.fn<(href: string, options?: RouterOptions) => void>();
beforeEach(() => navigate.mockClear());
afterEach(cleanup);

const links = (
  <>
    <Sidebar aria-label="Primary">
      <SidebarItem href="/inbox" label="Inbox" icon={Inbox} />
    </Sidebar>
    <Breadcrumb
      items={[
        { id: "projects", label: "Projects", href: "/projects" },
        { id: "harbour", label: "Harbour audit" },
      ]}
    />
    <TextLink href="/tasks/1">Task</TextLink>
    <TextLink href="/tasks/2" routerOptions={{ replace: true, state: { from: "board" } }}>
      Replace
    </TextLink>
    <TextLink href="https://example.com/terms" isExternal>
      Terms
    </TextLink>
    <TextLink href="mailto:help@example.com">Mail</TextLink>
  </>
);

const link = (name: RegExp) => screen.getByRole("link", { name });

/**
 * Clicks a link and says whether the page would still load. The load itself is stopped. It
 * listens on React's own root, after React: a press goes no further up.
 */
function loadsAPage(element: HTMLElement, init: MouseEventInit = {}): boolean {
  const root = element.closest("body > div");
  if (!root) throw new Error("The link is not on the page");
  let loads: boolean | undefined;
  const last = (event: Event) => {
    loads = !event.defaultPrevented;
    event.preventDefault();
  };
  root.addEventListener("click", last);
  fireEvent(element, createEvent.click(element, init));
  root.removeEventListener("click", last);
  if (loads === undefined) throw new Error("The click did not reach the root");
  return loads;
}

describe("with navigate", () => {
  it.each([
    ["Sidebar item", /^Inbox/, "/inbox", undefined],
    ["Breadcrumb crumb", /^Projects/, "/projects", undefined],
    ["Text link", /^Task$/, "/tasks/1", undefined],
    [
      "Text link with options",
      /^Replace$/,
      "/tasks/2",
      { replace: true, state: { from: "board" } },
    ],
  ])("a %s asks the router and loads no page", (_, name, href, options) => {
    render(<VultoProvider navigate={navigate}>{links}</VultoProvider>);
    expect(loadsAPage(link(name))).toBe(false);
    expect(navigate.mock.calls).toEqual([[href, options]]);
  });

  it("leaves a new tab and another site to the browser", () => {
    render(<VultoProvider navigate={navigate}>{links}</VultoProvider>);
    expect(loadsAPage(link(/^Task$/), { metaKey: true })).toBe(true);
    expect(loadsAPage(link(/^Task$/), { ctrlKey: true })).toBe(true);
    expect(loadsAPage(link(/^Terms/))).toBe(true);
    expect(loadsAPage(link(/^Mail/))).toBe(true);
    expect(navigate).not.toHaveBeenCalled();
  });

  it("shows the address from useHref, for paths of the app only", () => {
    render(
      <VultoProvider navigate={navigate} useHref={(href) => `/base${href}`}>
        {links}
      </VultoProvider>,
    );
    expect(link(/^Inbox/).getAttribute("href")).toBe("/base/inbox");
    expect(link(/^Terms/).getAttribute("href")).toBe("https://example.com/terms");
    expect(link(/^Mail/).getAttribute("href")).toBe("mailto:help@example.com");
    // The router adds its base itself, so it is given the path as the app wrote it.
    loadsAPage(link(/^Inbox/));
    expect(navigate).toHaveBeenCalledWith("/inbox", undefined);
  });

  it("reaches links under a provider that sets something else", () => {
    render(
      <VultoProvider navigate={navigate}>
        <VultoProvider locale="de-DE">{links}</VultoProvider>
      </VultoProvider>,
    );
    expect(loadsAPage(link(/^Inbox/))).toBe(false);
    expect(navigate).toHaveBeenCalledTimes(1);
  });
});

it("without navigate, links are plain links", () => {
  render(<VultoProvider>{links}</VultoProvider>);
  for (const name of [/^Inbox/, /^Projects/, /^Task$/]) {
    expect(loadsAPage(link(name))).toBe(true);
  }
  expect(link(/^Inbox/).getAttribute("href")).toBe("/inbox");
});

describe("PLT-152 external text link", () => {
  it("opens a new tab, tells the site nothing and says so in its name", () => {
    render(links);
    const external = link(/^Terms/);
    expect(external.getAttribute("target")).toBe("_blank");
    expect(external.getAttribute("rel")).toBe("noopener noreferrer");
    expect(external.textContent).toBe("Terms, opens in a new tab");
    expect(external.querySelector("svg")?.getAttribute("aria-hidden")).toBe("true");
    expect(link(/^Task$/).hasAttribute("target")).toBe(false);
  });
});
