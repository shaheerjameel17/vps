// PLT-161 and PLT-165: the person's own security settings, in the Worker runtime.
import { createTenants, seedPassword, totpCode } from "@vps/test-kit";
import {
  choose,
  expectAccessible,
  linkFromMail,
  newPage,
  signIn,
  expect,
  test,
} from "./support";

const [first, second] = createTenants("S");
const seeded = (organization: typeof first, fullName: string) => {
  const person = organization.people.find((entry) => entry.fullName === fullName);
  if (!person?.email) throw new Error(`There is no ${fullName} in the sample company.`);
  return person as typeof person & { email: string };
};

test("PLT-161 two-factor sign-in with a code, then with a backup code", async ({
  page,
}) => {
  const { email } = seeded(first, "Alex Admin");
  await page.goto("/account");
  await signIn(page, email, seedPassword);
  // Signing in returns to where the person was going.
  await expect(page).toHaveURL("/account");
  await expectAccessible(page);

  await page.getByRole("button", { name: "Turn on two-factor" }).click();
  await page.getByLabel("Your password").fill(seedPassword);
  await page.getByRole("button", { name: "Continue" }).click();
  const key = await page.locator("code").first().innerText();
  const backupCode = await page
    .getByRole("list", { name: "Backup codes" })
    .getByRole("listitem")
    .first()
    .innerText();
  await expectAccessible(page);
  await page
    .getByLabel("Code from your app")
    .fill(totpCode(`otpauth://totp/Vulto?secret=${key}`));
  await page.getByRole("button", { name: "Turn on", exact: true }).click();
  await expect(page.getByRole("button", { name: "Turn off two-factor" })).toBeVisible();

  await choose(page, "Alex Admin", "Sign out");
  await signIn(page, email, seedPassword);
  await expect(page.getByLabel("Code from your authenticator app")).toBeVisible();
  await expectAccessible(page);
  await page.getByLabel("Code from your authenticator app").fill("000000");
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByText("The code is not right")).toBeVisible();
  await page
    .getByLabel("Code from your authenticator app")
    .fill(totpCode(`otpauth://totp/Vulto?secret=${key}`));
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page).toHaveURL("/settings/members");

  await choose(page, "Alex Admin", "Sign out");
  await signIn(page, email, seedPassword);
  await page.getByRole("button", { name: "Use a backup code" }).click();
  await page.getByLabel("Backup code").fill(backupCode);
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page).toHaveURL("/settings/members");
});

test("PLT-161 a passkey is added, signs in, and is removed", async ({ page }) => {
  const { email } = seeded(first, "Olive Owner");
  const devtools = await page.context().newCDPSession(page);
  await devtools.send("WebAuthn.enable");
  await devtools.send("WebAuthn.addVirtualAuthenticator", {
    options: {
      protocol: "ctap2",
      transport: "internal",
      hasResidentKey: true,
      hasUserVerification: true,
      isUserVerified: true,
      automaticPresenceSimulation: true,
    },
  });
  await page.goto("/account");
  await signIn(page, email, seedPassword);
  await page.getByRole("button", { name: "Add a passkey" }).click();
  await page.getByLabel("Name").fill("Work laptop");
  await expectAccessible(page);
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByRole("list", { name: "Passkeys" })).toContainText("Work laptop");
  await expectAccessible(page);

  await choose(page, "Olive Owner", "Sign out");
  await page.getByRole("button", { name: "Sign in with a passkey" }).click();
  await expect(page).toHaveURL("/settings/members");

  await page.goto("/account");
  await page.getByRole("button", { name: "Remove" }).click();
  await page.getByRole("button", { name: "Remove passkey" }).click();
  await expect(page.getByRole("list", { name: "Passkeys" })).toHaveCount(0);
});

test("PLT-161 signing out another session ends it at once", async ({ page, browser }) => {
  const { email } = seeded(second, "Olive Owner");
  const other = await newPage(browser);
  for (const each of [page, other]) {
    await each.goto("/account");
    await signIn(each, email, seedPassword);
    await expect(each).toHaveURL("/account");
  }
  await page.reload();
  await page.getByRole("button", { name: "Sign out everywhere else" }).click();
  await expect(
    page.getByRole("list", { name: "Sessions" }).getByRole("listitem"),
  ).toHaveCount(1);
  await other.reload();
  await expect(other).toHaveURL("/sign-in?next=%2Faccount");
});

test("PLT-161 a forgotten password is replaced by email", async ({ page }) => {
  const { email } = seeded(second, "Morgan Member");
  const replacement = "another-long-local-password";
  await page.goto("/forgot-password");
  await expectAccessible(page);
  await page.getByLabel("Email").fill(email);
  await page.getByRole("button", { name: "Send me a link" }).click();
  await expect(page.getByText("If this address has an account")).toBeVisible();
  await page.goto(await linkFromMail(email, "reset-password"));
  await expectAccessible(page);
  await page.getByLabel("New password").fill(replacement);
  await page.getByRole("button", { name: "Save password" }).click();
  await page.getByRole("link", { name: "Sign in with the new password" }).click();
  await signIn(page, email, seedPassword);
  await expect(
    page.getByText("The email address or the password is not right."),
  ).toBeVisible();
  await signIn(page, email, replacement);
  await expect(page).toHaveURL(/\/m\/\w{17}$/);
});

test("PLT-162 a tab stays out of the organization that another tab chose", async ({
  page,
}) => {
  const { email } = seeded(first, "Billie Both");
  await page.goto("/settings/organization");
  await signIn(page, email, seedPassword);
  await expect(page).toHaveURL("/settings/organization");
  // Their first sign-in opened the first company.
  await expect(page.getByRole("button", { name: first.name })).toBeVisible();
  const otherTab = await page.context().newPage();
  await otherTab.goto("/settings/organization");
  await choose(otherTab, first.name, second.name);
  await expect(otherTab.getByRole("button", { name: second.name })).toBeVisible();
  await page.evaluate(() => window.dispatchEvent(new Event("visibilitychange")));
  await page.getByRole("button", { name: "Billie Both" }).click();
  await page.getByRole("menuitem", { name: "Your profile" }).click();
  await expect(page.getByText("You switched to another organization")).toBeVisible();
  await expectAccessible(page);
  await page.getByRole("button", { name: "Open it here" }).click();
  await expect(page.getByRole("button", { name: second.name })).toBeVisible();
});

test("ADR-011 an unknown address, a reserved letter and a foreign person look the same", async ({
  page,
}) => {
  const foreign = seeded(second, "Alex Admin");
  await page.goto(`/m/${foreign.publicId}`);
  await signIn(page, seeded(first, "Olive Owner").email, seedPassword);
  await expect(page).toHaveURL(`/m/${foreign.publicId}`);
  const answers: string[] = [];
  for (const path of [
    `/m/${foreign.publicId}`,
    "/m/nobody",
    "/t/7K3mP9xQa2N8vR4dZ",
    "/nothing",
  ]) {
    await page.goto(path);
    await expect(page.getByText("Page not found").last()).toBeVisible();
    answers.push(await page.getByRole("main").innerText());
  }
  expect(new Set(answers).size).toBe(1);
  await expectAccessible(page);
});

test("ENG-006 the theme is the person's choice and is kept", async ({ page }) => {
  await page.goto("/");
  await signIn(page, seeded(second, "Alex Admin").email, seedPassword);
  await page.getByRole("button", { name: "Alex Admin", exact: true }).click();
  await page.getByRole("menuitem", { name: "Theme" }).click();
  await page.getByRole("menuitemradio", { name: "Dark" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
});
