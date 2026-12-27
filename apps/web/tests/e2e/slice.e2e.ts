// DEL-12 and PAC-10: the first real slice, from a client to a completed task, in real browsers.
import type { Browser, Page } from "@playwright/test";
import {
  choose,
  expectAccessible,
  linkFromMail,
  newAddress,
  newPage,
  signUp,
  expect,
  test,
} from "./support";

const shift = (date: Date, days: number) =>
  new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate() + days));
const today = new Date();
/** The Monday after next, so that nothing here is in the past anywhere on earth. */
const monday = shift(today, 14 - ((today.getUTCDay() + 6) % 7));
const digits = (date: Date) =>
  [date.getUTCDate(), date.getUTCMonth() + 1]
    .map((part) => String(part).padStart(2, "0"))
    .concat(String(date.getUTCFullYear()))
    .join("");
const short = (date: Date) =>
  date.toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });

/** Types dates into the parts of a date field, as a person does. */
async function typeDates(page: Page, label: string, ...dates: Date[]) {
  await page.getByRole("group", { name: label }).getByRole("spinbutton").first().click();
  await page.keyboard.type(dates.map(digits).join(""));
}

async function pick(page: Page, field: string, option: string) {
  const box = page.getByRole("combobox", { name: field });
  await box.fill(option);
  await page.getByRole("option", { name: option }).click();
}

/**
 * An empty list offers the action of its page a second time, and a dialog may name its
 * button after the one that opened it. The last one is always the one to press.
 */
const press = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true }).last().click();
/** Chooses the value of a property in the panel on the right. */
async function setProperty(page: Page, property: string, value: string): Promise<void> {
  const button = page.getByRole("button", { name: new RegExp(`^${property}`) });
  await button.click();
  await page.getByRole("menuitemradio", { name: value }).click();
  await expect(button).toHaveAccessibleName(new RegExp(value));
}
/** Saves a dialog, which closes once the server has agreed. */
async function save(page: Page, name: string): Promise<void> {
  await page.getByRole("dialog").getByRole("button", { name, exact: true }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
}
/** The sidebar comes before the breadcrumb, which may name the same page. */
const go = (page: Page, name: string) =>
  page.getByRole("link", { name, exact: true }).first().click();
const tab = (page: Page, name: string) => page.getByRole("tab", { name }).click();
const heading = (page: Page) => page.getByRole("heading", { level: 1 });

type Company = {
  name: string;
  owner: string;
  assignee: string;
  person: string;
  client: string;
  project: string;
  code: string;
  internal: string;
  task: string;
};

async function startCompany(page: Page, company: Company): Promise<void> {
  await page.goto("/sign-up");
  await signUp(page, company.owner, newAddress("owner"));
  await page.getByRole("link", { name: "Create an organization" }).click();
  await page.getByLabel("Organization name").fill(company.name);
  await press(page, "Create organization");
  await expect(page).toHaveURL("/my-work");
}

async function join(browser: Browser, owner: Page, name: string): Promise<Page> {
  const address = newAddress("member");
  await go(owner, "Settings");
  await tab(owner, "Members & roles");
  await press(owner, "Invite");
  await owner.getByLabel("Full name").fill(name);
  await owner.getByLabel("Work email").fill(address);
  await press(owner, "Send invitation");
  const page = await newPage(browser);
  await page.goto(await linkFromMail(address, "invitation"));
  await page.getByRole("link", { name: "Create your account" }).click();
  await signUp(page, name, address);
  await press(page, "Join the organization");
  await expect(page).toHaveURL("/my-work");
  return page;
}

/** The whole S0 gate (PRD-004 §3) in one company. `look` checks each screen on the way. */
async function runJourney(
  page: Page,
  browser: Browser,
  company: Company,
  look: (page: Page) => Promise<unknown>,
): Promise<Page> {
  await startCompany(page, company);
  const assignee = await join(browser, page, company.assignee);

  // A client, from an empty list.
  await go(page, "Clients");
  await expect(page.getByText("No clients yet")).toBeVisible();
  await look(page);
  await press(page, "New client");
  await page.getByLabel("Name").fill(company.client);
  await look(page);
  await save(page, "Create client");
  await expect(heading(page)).toContainText(company.client);
  await look(page);

  // A tentative project for it.
  await go(page, "Projects");
  await expect(page.getByText("No open projects")).toBeVisible();
  await look(page);
  await press(page, "New project");
  await page.getByLabel("Name").fill(company.project);
  await page.getByLabel("Code").fill(company.code);
  await pick(page, "Client", company.client);
  await page.getByLabel("Probability in percent").fill("60");
  await typeDates(page, "Dates", monday, shift(monday, 25));
  await look(page);
  await save(page, "Create project");
  await expect(heading(page)).toContainText(company.project);
  await expect(page.getByText("with a probability of 60%")).toBeVisible();
  await look(page);

  // And work that is won already, which counts as committed.
  await go(page, "Projects");
  await press(page, "New project");
  await page.getByRole("radio", { name: "Internal" }).click({ force: true });
  await page.getByLabel("Name").fill(company.internal);
  await page.getByRole("radio", { name: "Confirmed" }).click({ force: true });
  await typeDates(page, "Dates", monday, shift(monday, 25));
  await save(page, "Create project");
  await expect(heading(page)).toContainText(company.internal);

  // A role, and a holiday in the second week.
  await go(page, "People");
  await look(page);
  await tab(page, "Roles");
  await expect(page.getByText("No roles yet")).toBeVisible();
  await look(page);
  await press(page, "New role");
  await page.getByLabel("Name").fill("Designer");
  await save(page, "Add role");
  await expect(page.getByRole("row", { name: "Designer" })).toBeVisible();
  await tab(page, "Holidays");
  await look(page);
  await page.getByRole("button", { name: "New calendar" }).first().click();
  await page.getByLabel("Name").fill("Office holidays");
  await save(page, "Add calendar");
  await press(page, "Add day to Office holidays");
  await page.getByLabel("Name").fill("Founders' day");
  await typeDates(page, "Date", shift(monday, 9));
  await save(page, "Add day");
  await expect(page.getByRole("row", { name: "Founders' day" })).toBeVisible();
  await look(page);

  // A person who works 6 hours a day and has that holiday.
  await tab(page, "Directory");
  await press(page, "Add person");
  await page.getByLabel("Full name").fill(company.person);
  await look(page);
  await save(page, "Add person");
  await go(page, company.person);
  await expect(heading(page)).toContainText(company.person);
  await press(page, "New working pattern");
  await typeDates(page, "From", shift(today, -7));
  for (const day of ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"]) {
    await page.getByLabel(day).fill("6h");
  }
  await look(page);
  await save(page, "Save pattern");
  await expect(page.getByText("Mon–Fri 6 h")).toBeVisible();
  await press(page, "Give a calendar");
  await page
    .getByRole("button", { name: /Calendar/ })
    .last()
    .click();
  await page.getByRole("option", { name: "Office holidays" }).click();
  await save(page, "Give calendar");
  await expect(page.getByText("Office holidays")).toBeVisible();
  await setProperty(page, "Role", "Designer");
  await look(page);

  // The project needs a designer: 20 days of 8 hours.
  await go(page, "Projects");
  await go(page, company.project);
  await tab(page, "Staffing");
  await expect(page.getByText("Nobody is booked yet")).toBeVisible();
  await look(page);
  await press(page, "New staffing need");
  await page.getByRole("button", { name: /Role/ }).click();
  await page.getByRole("option", { name: "Designer" }).click();
  await page.getByLabel("Percent of a standard day").fill("100");
  await look(page);
  await save(page, "Create staffing need");
  const need = page
    .getByRole("grid", { name: "Staffing needs" })
    .getByRole("row", { name: /Designer/ });
  await expect(need).toContainText("160:00");

  // Half of the person's time covers a part of it: 3 hours on 19 days, one is a holiday.
  await need.getByRole("button", { name: /Allocate/ }).click();
  await pick(page, "Person", company.person);
  await page.getByLabel("Percent of their working time").fill("50");
  await expect(page.getByText("50% · 3 h a day · 57 h in all")).toBeVisible();
  await expect(page.getByText("This project is tentative")).toBeVisible();
  await look(page);
  await save(page, "Allocate");
  await expect(need).toContainText("103:00");
  await look(page);

  // The planner shows it as tentative, the holiday as a shorter week, and the open part.
  await go(page, "Planner");
  const planner = page.getByRole("grid", { name: "Resource planner" });
  const cell = (row: string, week: Date) =>
    planner
      .getByRole("row", { name: new RegExp(row) })
      .getByRole("gridcell", { name: new RegExp(`${short(week)}\\b`) });
  await expect(cell(company.person, monday)).toContainText("50%");
  await cell(company.person, shift(monday, 7)).click();
  await expect(page.getByText("Capacity 24 h")).toBeVisible();
  await look(page);
  await page.keyboard.press("Escape");
  await expect(cell(`Designer.*${company.code}`, monday)).toContainText("25 h");
  await look(page);

  // 80 percent for the confirmed work fits. Another 50 does not, and asks for a reason.
  await go(page, "Projects");
  await go(page, company.internal);
  await tab(page, "Staffing");
  const allocate = async (percent: string) => {
    await press(page, "Allocate");
    await pick(page, "Person", company.person);
    await page.getByLabel("Percent of their working time").fill(percent);
  };
  await allocate("80");
  await expect(page.getByText("80% · 4 h 48 m a day")).toBeVisible();
  await save(page, "Allocate");
  await allocate("50");
  await expect(page.getByText("More work than time")).toBeVisible();
  await expect(
    page.getByRole("dialog").getByRole("listitem").filter({ hasText: "1 h 48 m over" }),
  ).toHaveCount(1);
  await expect(
    page.getByRole("dialog").getByRole("button", { name: "Allocate", exact: true }),
  ).toBeDisabled();
  await press(page, "Allocate anyway");
  await expect(page.getByLabel("Why is this all right?")).toBeFocused();
  await page.keyboard.type("They agreed to a short sprint.");
  await look(page);
  await save(page, "Allocate and acknowledge");
  await go(page, "Planner");
  await expect(cell(company.person, monday)).toContainText("130%");
  await look(page);

  // Confirming the tentative project first says who will have too much work.
  await go(page, "Projects");
  await go(page, company.project);
  await press(page, "Confirm project");
  await expect(
    page.getByText("These people will have more work than time"),
  ).toBeVisible();
  await expect(page.getByRole("dialog")).toContainText(company.person);
  await look(page);
  await save(page, "Confirm project");
  await expect(page.getByText("Confirmed").first()).toBeVisible();
  await go(page, "Planner");
  await expect(cell(company.person, monday)).toContainText("180%");

  // A task for the person who will do it.
  await go(page, "Projects");
  await go(page, company.project);
  await tab(page, "Tasks");
  await expect(page.getByText("No open tasks")).toBeVisible();
  await look(page);
  await page.getByLabel("New task").fill(company.task);
  await page.keyboard.press("Enter");
  await go(page, company.task);
  await expect(heading(page)).toContainText(company.task);
  await setProperty(page, "Assignee", company.assignee);
  await look(page);

  // They find it in their work, and complete it.
  await assignee.reload();
  await expect(assignee.getByRole("row", { name: company.task })).toBeVisible();
  await look(assignee);
  await choose(assignee, `Status of ${company.code}-1: Todo`, "Done");
  await expect(assignee.getByText("Nothing to do")).toBeVisible();
  await page.reload();
  await expect(page.getByRole("button", { name: /^Status.*Done/ })).toBeVisible();
  return assignee;
}

const juniper: Company = {
  name: "Juniper Works",
  owner: "Robin Rivers",
  assignee: "Sam Stone",
  person: "Noor Haddad",
  client: "Lantern Foods",
  project: "Lantern website",
  code: "LANTERN",
  internal: "Juniper training",
  task: "Draw the home page",
};
const marble: Company = {
  name: "Marble Yard",
  owner: "Kit Carver",
  assignee: "Jo Winters",
  person: "Ira Bloom",
  client: "Harvest Bank",
  project: "Harvest campaign",
  code: "HARVEST",
  internal: "Marble training",
  task: "Write the first text",
};

test("DEL-12 PRD-004-S0 from a client to a completed task, and a second company sees none of it", async ({
  page,
  browser,
}) => {
  test.setTimeout(240_000);
  // Every screen is looked at before the test fails, so that one run names all problems.
  const problems: string[] = [];
  const look = (seen: Page) =>
    expectAccessible(seen).catch((error: unknown) => problems.push(String(error)));
  // Both companies work at the same moment, and each starts empty at every step.
  const other = await newPage(browser);
  const [sam] = await Promise.all([
    runJourney(page, browser, juniper, look),
    runJourney(other, browser, marble, () => Promise.resolve()),
  ]);
  expect(problems).toEqual([]);

  // Each sees its own and nothing of the other, by list and by address.
  const theirs = Object.values(juniper);
  for (const path of ["/clients", "/projects", "/planner", "/people"]) {
    await other.goto(path);
    await expect(heading(other)).toBeVisible();
    await expect(other.getByText(/Harvest|Ira Bloom/).first()).toBeVisible();
    const text = (await other.locator("body").textContent()) ?? "";
    for (const word of theirs) expect(text, `${word} on ${path}`).not.toContain(word);
  }
  await page.goto("/projects");
  const address = await page
    .getByRole("link", { name: juniper.project })
    .getAttribute("href");
  for (const path of ["", "/tasks", "/staffing"]) {
    await other.goto(`${address}${path}`);
    await expect(other.getByText("Page not found")).toBeVisible();
  }
  await other.goto(`/k/${juniper.code}-1`);
  await expect(other.getByText("Page not found")).toBeVisible();

  // A key leads to the task for whoever may see it.
  await sam.goto(`/k/${juniper.code}-1`);
  await expect(sam).toHaveURL(/\/t\/\w{17}$/);
  await expect(heading(sam)).toContainText(juniper.task);
});
