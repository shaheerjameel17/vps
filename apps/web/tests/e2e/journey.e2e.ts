// PLT-165: one company from sign-up to a member who lost access, in real browsers.
import type { Page } from "@playwright/test";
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

async function openMembers(page: Page): Promise<void> {
  await page.getByRole("link", { name: "Settings" }).click();
  await page.getByRole("tab", { name: "Members & roles" }).click();
}
const rowOf = (page: Page, person: string) => page.getByRole("row", { name: person });

test("PLT-165 sign up, create a company, invite, change a role, switch, lose access", async ({
  page,
  browser,
}) => {
  test.setTimeout(120_000);
  const ownerEmail = newAddress("robin");
  const memberEmail = newAddress("sam");
  const company = "Juniper Works";

  // The first person signs up and creates a company.
  const owner = page;
  await owner.goto("/");
  await expect(owner).toHaveURL("/sign-in");
  await expectAccessible(owner);
  await owner.getByRole("link", { name: "Create your account" }).click();
  await expectAccessible(owner);
  await signUp(owner, "Robin Rivers", ownerEmail);
  await expect(owner).toHaveURL("/organizations");
  await expectAccessible(owner);
  await owner.getByRole("link", { name: "Create an organization" }).click();
  await owner.getByLabel("Organization name").fill(company);
  await expectAccessible(owner);
  await owner.getByRole("button", { name: "Create organization" }).click();
  await expect(owner).toHaveURL("/my-work");
  await expect(owner.getByText("Nothing to do")).toBeVisible();
  await expectAccessible(owner);
  await openMembers(owner);
  await expect(rowOf(owner, "Robin Rivers")).toHaveText(/Owner.*Active/);
  await expectAccessible(owner);

  // They invite a second person.
  await owner.getByRole("button", { name: "Invite" }).click();
  await owner.getByRole("button", { name: "Send invitation" }).click();
  await expect(owner.getByLabel("Full name")).toBeFocused();
  await expectAccessible(owner);
  await owner.getByLabel("Full name").fill("Sam Stone");
  await owner.getByLabel("Work email").fill(memberEmail);
  await owner.getByRole("button", { name: "Send invitation" }).click();
  await expect(rowOf(owner, "Sam Stone")).toHaveText(/Member.*Invited/);

  // That person opens the link in the email, signs up and joins.
  const member = await newPage(browser);
  const invitationLink = await linkFromMail(memberEmail, "invitation");
  await member.goto(invitationLink);
  await expectAccessible(member);
  await member.getByRole("link", { name: "Create your account" }).click();
  await signUp(member, "Sam Stone", memberEmail);
  await expect(member).toHaveURL("/invitation");
  await expectAccessible(member);
  // Joining can wait: the link still works afterwards.
  await member.getByRole("button", { name: "Not now" }).click();
  await expect(member).toHaveURL("/organizations");
  await member.goto(invitationLink);
  await member.getByRole("button", { name: "Join the organization" }).click();
  await expect(member).toHaveURL("/my-work");
  await choose(member, "Sam Stone", "Your profile");
  await expect(member).toHaveURL(/\/m\/\w{17}$/);
  await expect(member.getByRole("heading", { level: 1 })).toContainText("Sam Stone");
  await expectAccessible(member);

  // A Member sees no member settings, neither in the navigation nor by address.
  await member.getByRole("link", { name: "Settings" }).click();
  await expect(member.getByRole("tab")).toHaveText(["Organization"]);
  await expect(member.getByRole("heading", { name: "Organization" })).toBeVisible();
  await expect(member.getByRole("button", { name: "Save changes" })).toHaveCount(0);
  await expectAccessible(member);
  await member.goto("/settings/members");
  await expect(
    member.getByRole("heading", { name: "Members are managed by" }),
  ).toBeVisible();
  await expectAccessible(member);
  const ownerPage = await owner
    .getByRole("link", { name: "Robin Rivers" })
    .getAttribute("href");
  await member.goto(ownerPage ?? "");
  await expect(member.getByText("Page not found")).toBeVisible();
  await member.goto("/settings/organization");

  // The Owner makes them an Admin. Their next request brings the new role with it.
  await owner.reload();
  await choose(owner, "Actions for Sam Stone", "Change role…");
  await owner.getByRole("button", { name: /Role/ }).click();
  await owner.getByRole("option", { name: "Admin" }).click();
  await expectAccessible(owner);
  await owner.getByRole("button", { name: "Save role" }).click();
  await expect(rowOf(owner, "Sam Stone")).toHaveText(/Admin.*Active/);
  await member.reload();
  await member.getByRole("tab", { name: "Members & roles" }).click();
  await expect(rowOf(member, "Robin Rivers")).toHaveText(/Owner/);
  // An Admin may not touch an Owner.
  await expect(
    member.getByRole("button", { name: "Actions for Robin Rivers" }),
  ).toHaveCount(0);

  // They create a company of their own, and switch between the two.
  await choose(member, company, "Create an organization");
  await member.getByLabel("Organization name").fill("Stone Studio");
  await member.getByRole("button", { name: "Create organization" }).click();
  await expect(member.getByRole("button", { name: "Stone Studio" })).toBeVisible();
  await openMembers(member);
  await expect(rowOf(member, "Sam Stone")).toHaveText(/Owner/);
  await expect(rowOf(member, "Robin Rivers")).toHaveCount(0);
  await choose(member, "Stone Studio", company);
  await expect(member.getByRole("button", { name: company })).toBeVisible();
  await openMembers(member);
  await expect(rowOf(member, "Robin Rivers")).toBeVisible();

  // The Owner suspends them and lets them in again, with the role they had.
  await choose(owner, "Actions for Sam Stone", "Suspend…");
  await owner.getByRole("button", { name: "Suspend member" }).click();
  await expect(rowOf(owner, "Sam Stone")).toHaveText(/Admin.*Suspended/);
  await choose(owner, "Actions for Sam Stone", "Reactivate…");
  await expectAccessible(owner);
  await owner.getByRole("button", { name: "Reactivate member" }).click();
  await expect(rowOf(owner, "Sam Stone")).toHaveText(/Admin.*Active/);
  await owner.getByRole("button", { name: "Actions for Sam Stone" }).click();
  await expect(owner.getByRole("menuitem", { name: "Suspend…" })).toBeVisible();
  await expect(owner.getByRole("menuitem", { name: "Reactivate…" })).toHaveCount(0);
  await owner.keyboard.press("Escape");
  await member.reload();
  await expect(rowOf(member, "Robin Rivers")).toBeVisible();

  // The Owner removes them, and their next question to the server ends their access.
  await choose(owner, "Actions for Sam Stone", "Remove…");
  await expectAccessible(owner);
  await owner.getByRole("button", { name: "Remove member" }).click();
  await expect(rowOf(owner, "Sam Stone")).toHaveCount(0);
  await member.getByRole("link", { name: "Projects" }).click();
  await expect(member.getByText("You no longer have access")).toBeVisible();
  await expectAccessible(member);
  await expect(member.getByRole("button", { name: "Open Stone Studio" })).toBeVisible();
  await expect(member.getByRole("button", { name: `Open ${company}` })).toHaveCount(0);
});
