// PAC-10 and DEL-12: every screen of the slice is accessible in light and dark, works by
// keyboard, and has a loading, an empty and an error state.
import type { Locator, Page } from "@playwright/test";
import {
  addressOf,
  expectAccessible,
  expectKeyboardReach,
  first,
  newAddress,
  openAs,
  signUp,
  expect,
  test,
} from "./support";

const project = "Acorn Books website";
const press = (page: Page, name: string | RegExp) =>
  page.getByRole("button", { name, exact: true }).last().click();

/** A screen: nothing wrong for axe in light and dark, and nothing out of reach for Tab. */
async function check(page: Page): Promise<void> {
  await expectAccessible(page);
  await expectKeyboardReach(page);
}

/** A dialog that a button opens. Escape closes it and gives the focus back. */
async function checkDialog(
  page: Page,
  button: string | RegExp,
  fill?: () => Promise<void>,
): Promise<void> {
  const opener = page.getByRole("button", { name: button, exact: true }).first();
  await opener.focus();
  await page.keyboard.press("Enter");
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await expect(
    dialog.locator(":focus").or(page.locator("[role=dialog]:focus")),
  ).toHaveCount(1);
  await fill?.();
  await expectAccessible(page);
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(opener).toBeFocused();
}

/** A table is one stop for Tab: the focus is on a row, and the arrow keys move from there. */
async function openRow(page: Page, link: Locator): Promise<void> {
  const reach = async (target: Locator, key: string) => {
    for (let presses = 0; presses < 20; presses += 1) {
      if (await target.evaluate((element) => element === document.activeElement)) return;
      await page.keyboard.press(key);
    }
    await expect(target).toBeFocused();
  };
  await link.focus();
  await reach(link.locator("xpath=ancestor::tr"), "ArrowDown");
  await reach(link, "ArrowRight");
  const name = (await link.textContent()) ?? "";
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { level: 1 })).toContainText(name);
}

test.describe("DEL-12 screens", () => {
  test("clients and projects are accessible and work by keyboard", async ({ page }) => {
    await openAs(page, first, "Olive Owner");
    await check(page);
    const client = await addressOf(page, "/clients", "Acorn Books");
    await check(page);
    await checkDialog(page, "New client");
    await page.goto(client);
    await check(page);
    await checkDialog(page, "Edit client");
    const overview = await addressOf(page, "/projects", project);
    await check(page);
    await checkDialog(page, "New project");
    await page.goto(overview);
    await check(page);
    await checkDialog(page, "Edit project");
    await checkDialog(page, "Complete project");
  });

  test("tasks are accessible and work by keyboard", async ({ page }) => {
    await openAs(page, first, "Olive Owner");
    await page.goto(`${await addressOf(page, "/projects", project)}/tasks`);
    const task = page.getByRole("main").getByRole("link").first();
    await expect(task).toBeVisible();
    await check(page);
    await openRow(page, task);
    await expect(page).toHaveURL(/\/t\/\w{17}$/);
    await check(page);
  });
});

test.describe("PAC-10 screens", () => {
  test("planner and staffing are accessible and work by keyboard", async ({ page }) => {
    await openAs(page, first, "Olive Owner", "/planner");
    const grid = page.getByRole("grid", { name: "Resource planner" });
    await expect(grid).toBeVisible();
    await check(page);
    // Arrow keys move over the weeks, Enter opens one, and Escape goes back to it.
    await grid
      .getByRole("gridcell", { name: /Greta Abbott/ })
      .first()
      .focus();
    await page.keyboard.press("ArrowRight");
    const week = grid.locator("[role=gridcell]:focus");
    await expect(week).toHaveAccessibleName(/Greta Abbott/);
    await page.keyboard.press("Enter");
    await expect(page.getByText(/· Capacity /)).toBeVisible();
    await expectAccessible(page);
    await page.keyboard.press("Escape");
    await expect(week).toHaveCount(1);

    await page.goto(`${await addressOf(page, "/projects", project)}/staffing`);
    await expect(page.getByRole("heading", { name: "Staffing needs" })).toBeVisible();
    await check(page);
    await checkDialog(page, "New staffing need");
    await checkDialog(page, "Allocate", async () => {
      await page.getByRole("combobox", { name: "Person" }).focus();
      await page.keyboard.type("Greta");
      await page.getByRole("option", { name: "Greta Abbott" }).waitFor();
      await page.keyboard.press("ArrowDown");
      await page.keyboard.press("Enter");
      await page.getByLabel("Percent of their working time").fill("80");
      await expect(page.getByText("More work than time")).toBeVisible();
    });
  });

  test("people are accessible and work by keyboard", async ({ page }) => {
    await openAs(page, first, "Olive Owner", "/people");
    await expect(page.getByRole("link", { name: "Ada Berg" })).toBeVisible();
    await check(page);
    await checkDialog(page, "Add person");
    await openRow(page, page.getByRole("link", { name: "Ada Berg" }));
    await expect(page).toHaveURL(/\/m\/\w{17}$/);
    await check(page);
    await checkDialog(page, "New working pattern");
    await checkDialog(page, "Give a calendar");
    await checkDialog(page, "Record last day…");
  });

  test("roles and holidays are accessible and work by keyboard", async ({ page }) => {
    await openAs(page, first, "Olive Owner", "/people/roles");
    await expect(page.getByRole("row", { name: "Designer" })).toBeVisible();
    await check(page);
    await checkDialog(page, "New role");
    await page.goto("/people/holidays");
    await expect(
      page.getByRole("heading", { name: "Head office holidays" }),
    ).toBeVisible();
    await check(page);
    await checkDialog(page, "New calendar");
    await checkDialog(page, "Add day to Head office holidays");
  });

  test("the own page of a Member is accessible, and time off is asked for there", async ({
    page,
  }) => {
    await openAs(page, first, "Morgan Member", "/people");
    await check(page);
    await page.getByRole("button", { name: "Morgan Member" }).click();
    await page.getByRole("menuitem", { name: "Your profile" }).click();
    await expect(page).toHaveURL(/\/m\/\w{17}$/);
    // The list before it has a heading too.
    await expect(
      page.getByRole("heading", { level: 1, name: "Morgan Member" }),
    ).toBeVisible();
    await check(page);
    await checkDialog(page, "Request time off");
  });
});

test("PAC-10 DEL-12 a new company sees a helpful empty state on every screen", async ({
  page,
}) => {
  await page.goto("/sign-up");
  await signUp(page, "Robin Rivers", newAddress("robin"));
  await page.getByRole("link", { name: "Create an organization" }).click();
  await page.getByLabel("Organization name").fill("Quiet Harbour");
  await press(page, "Create organization");
  await expect(page).toHaveURL("/my-work");
  const states = {
    "/my-work": "Nothing to do",
    "/clients": "No clients yet",
    "/projects": "No open projects",
    "/people/roles": "No roles yet",
    "/people/holidays": "No holiday calendars yet",
  };
  for (const [path, state] of Object.entries(states)) {
    await page.goto(path);
    await expect(page.getByText(state)).toBeVisible();
    await expectAccessible(page);
  }
});

test("PAC-10 DEL-12 a screen shows that it loads, and offers to try again when it fails", async ({
  page,
}) => {
  await openAs(page, first, "Olive Owner");
  const overview = await addressOf(page, "/projects", project);
  const person = await addressOf(page, "/people", "Ada Berg");
  const client = await addressOf(page, "/clients", "Acorn Books");
  const screens = {
    "/my-work": "/v1/my/tasks*",
    "/clients": "/v1/clients*",
    [client]: "/v1/clients/*",
    "/projects": "/v1/projects?*",
    [overview]: "/v1/projects/*",
    [`${overview}/tasks`]: "/v1/projects/*/tasks*",
    [`${overview}/staffing`]: "/v1/projects/*/staffing*",
    "/planner": "/v1/planner?*",
    "/people": "/v1/people?*",
    [person]: "/v1/people/*",
    "/people/roles": "/v1/roles*",
    "/people/holidays": "/v1/holiday-calendars*",
  };
  for (const [path, request] of Object.entries(screens)) {
    let answer = () => {};
    const held = new Promise<void>((resolve) => (answer = resolve));
    await page.route(request, async (route) => {
      await held;
      await route.fulfill({
        status: 503,
        json: {
          error: {
            code: "INTERNAL",
            message: "",
            details: {},
            retryable: false,
            requestId: "r",
          },
        },
      });
    });
    await page.goto(path);
    await expect(page.locator("[aria-busy=true]").first(), `${path} loads`).toBeVisible();
    answer();
    const retry = page.getByRole("button", { name: "Retry" }).first();
    await expect(retry, `${path} fails`).toBeVisible();
    await page.unroute(request);
    await retry.click();
    await expect(retry, `${path} recovers`).toHaveCount(0);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  }
});
