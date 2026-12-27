import { tenancy } from "@vps/contracts";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { expectQuietLogs, refuses } from "./support/expect";
import { startProduct, type Product, type Visitor } from "./support/product";

let product: Product;
beforeAll(async () => {
  product = await startProduct();
});
afterAll(async () => {
  await expectQuietLogs(product);
  await product.stop();
});

let people = 0;
const newEmail = () => `member-${(people += 1)}@example.com`;
const me = (visitor: Visitor) => visitor.query(tenancy.me, {});
const list = (visitor: Visitor) => visitor.query(tenancy.members, {});
const sql = <Row extends Record<string, unknown>>(text: string, ...values: unknown[]) =>
  product.database.query<Row>("admin", text, values);

describe("PLT-162 invitations", () => {
  it("lets an invited person in with the roles they were given", async () => {
    const owner = await product.owner(newEmail());
    const email = newEmail();
    await owner.command(tenancy.inviteMember, {
      email,
      fullName: "Invited Person",
      roles: ["admin"],
    });
    expect((await list(owner)).items).toContainEqual(
      expect.objectContaining({
        email,
        status: "invited",
        roles: ["admin"],
        version: null,
      }),
    );
    await product.settled();
    const token = product.mailbox.token(email);
    const guest = await product.signedIn(email);
    // Signing up sent a newer message, so the token was taken before.
    await guest.command(tenancy.acceptInvitation, { token });
    guest.organizationId = owner.organizationId;
    expect((await me(guest)).active).toMatchObject({ roles: ["admin"] });
    expect((await list(guest)).items).toContainEqual(
      expect.objectContaining({ email, status: "active", version: 1 }),
    );
    await refuses(
      guest.command(tenancy.acceptInvitation, { token }),
      "INVITATION_INVALID",
    );
  });

  it("stores no token, only its hash", async () => {
    const owner = await product.owner(newEmail());
    const email = newEmail();
    await owner.command(tenancy.inviteMember, {
      email,
      fullName: "X",
      roles: ["member"],
    });
    await product.settled();
    const token = product.mailbox.token(email);
    const rows = await sql(
      `select i::text as row from tenancy.invitation i where org_id = $1
       union all select j::text from jobs.job j where org_id = $1
       union all select a::text from audit.audit_event a where org_id = $1
       union all select k::text from kernel.idempotency_key k where org_id = $1`,
      owner.organizationId,
    );
    expect(rows.length).toBeGreaterThan(3);
    expect(JSON.stringify(rows)).not.toContain(token);
  });

  it("refuses another address, an old link, a replaced link and a withdrawn one", async () => {
    const owner = await product.owner(newEmail());
    const email = newEmail();
    const guest = await product.signedIn(email);
    const stranger = await product.signedIn(newEmail());
    const invite = async () => {
      const { result } = await owner.command(tenancy.inviteMember, {
        email,
        fullName: "Invited Person",
        roles: ["member"],
      });
      await product.settled();
      return { personId: result.personId, token: product.mailbox.token(email) };
    };
    const accept = (visitor: Visitor, token: string) =>
      visitor.command(tenancy.acceptInvitation, { token });

    const first = await invite();
    await refuses(accept(stranger, first.token), "INVITATION_EMAIL_MISMATCH");
    const second = await invite();
    expect(second.personId).toBe(first.personId);
    await refuses(accept(guest, first.token), "INVITATION_INVALID");
    await sql(
      `update tenancy.invitation set expires_at = now() where person_id = $1`,
      first.personId,
    );
    await refuses(accept(guest, second.token), "INVITATION_INVALID");
    const third = await invite();
    await owner.command(tenancy.removeMember, { personId: first.personId });
    await refuses(accept(guest, third.token), "INVITATION_INVALID");
    expect((await list(owner)).items).toHaveLength(1);
    expect((await me(guest)).organizations).toEqual([]);
    const fourth = await invite();
    const [row] = await sql<{ days: number }>(
      `select round(extract(epoch from expires_at - created_at) / 86400)::int as days
       from tenancy.invitation where person_id = $1 and withdrawn_at is null`,
      first.personId,
    );
    expect(row?.days).toBe(7);
    await accept(guest, fourth.token);
  });

  it("lets a link in once when it is used twice at the same moment", async () => {
    const owner = await product.owner(newEmail());
    const email = newEmail();
    const guest = await product.signedIn(email);
    await owner.command(tenancy.inviteMember, {
      email,
      fullName: "X",
      roles: ["member"],
    });
    await product.settled();
    const token = product.mailbox.token(email);
    const outcomes = await Promise.allSettled([
      guest.command(tenancy.acceptInvitation, { token }),
      guest.command(tenancy.acceptInvitation, { token }),
    ]);
    expect(outcomes.map(({ status }) => status).sort()).toEqual([
      "fulfilled",
      "rejected",
    ]);
  });

  it("does not invite an active member again", async () => {
    const owner = await product.owner(newEmail());
    const email = newEmail();
    await product.join(owner, email, ["member"]);
    await refuses(
      owner.command(tenancy.inviteMember, { email, fullName: "X", roles: ["admin"] }),
      "ALREADY_MEMBER",
    );
  });

  it("I-ID-3 keeps one person per login in a company", async () => {
    const owner = await product.owner(newEmail());
    const email = newEmail();
    const { visitor, personId } = await product.join(owner, email, ["member"]);
    // The address moves on, so inviting the old one makes a second person.
    await owner.command(tenancy.updatePerson, { personId, workEmail: newEmail() });
    await owner.command(tenancy.inviteMember, { email, fullName: "X", roles: ["admin"] });
    await product.settled();
    await refuses(
      visitor.command(tenancy.acceptInvitation, { token: product.mailbox.token(email) }),
      "ALREADY_MEMBER",
    );
    expect((await me(visitor)).active?.roles).toEqual(["member"]);
  });

  it("opens a closed sign-up for the invited address only", async () => {
    const owner = await product.owner(newEmail());
    const email = newEmail();
    await owner.command(tenancy.inviteMember, {
      email,
      fullName: "X",
      roles: ["member"],
    });
    await product.settled();
    const token = product.mailbox.token(email);
    const database = product.dependencies.openDatabase();
    const { isInvited } = await import("../src/modules");
    expect(await isInvited(database, email, token)).toBe(true);
    expect(await isInvited(database, "other@example.com", token)).toBe(false);
    expect(await isInvited(database, email, "guess")).toBe(false);
    await database.close();
  });
});
