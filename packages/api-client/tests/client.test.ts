import { people, headers, tenancy } from "@vps/contracts";
import { describe, expect, it, vi } from "vitest";
import { ApiError, createApiClient, keys } from "../src";

const organizationId = "0197a000-0000-7000-8000-000000000001";
const personId = "0197a000-0000-7000-8000-000000000002";
const answer = (body: unknown, init?: ResponseInit) => Response.json(body, init);
const failure = (status: number, code: string, retryable: boolean) =>
  answer({ error: { code, message: "x", details: {}, retryable } }, { status });

function setUp(...answers: (Response | Error)[]) {
  const send = vi.fn<typeof fetch>(async () => {
    const next = answers.shift();
    if (!next) throw new Error("No answer was prepared.");
    if (next instanceof Error) throw next;
    return next;
  });
  const onMembershipChange = vi.fn();
  const client = createApiClient({
    fetch: send,
    organizationId: () => organizationId,
    onMembershipChange,
  });
  const sent = (index: number) => {
    const [url, init] = send.mock.calls[index] ?? [];
    return { url, init, headers: new Headers(init?.headers) };
  };
  return { client, send, sent, onMembershipChange };
}

describe("ADR-010 typed client", () => {
  it("puts path parts in the path, the rest in the query, and names the organization", async () => {
    const { client, sent } = setUp(answer({}), answer({}));
    await client.query(people.person, { publicId: "a/b" });
    await client.query(tenancy.members, { limit: 5 });
    expect(sent(0).url).toBe("/v1/people/a%2Fb");
    expect(sent(1).url).toBe("/v1/members?limit=5");
    expect(sent(1).headers.get(headers.organization)).toBe(organizationId);
  });

  it("I-CMD-1 repeats a lost command with the same Idempotency-Key", async () => {
    vi.useFakeTimers();
    const { client, sent, send } = setUp(
      new TypeError("lost"),
      failure(500, "INTERNAL", true),
      answer({ result: { personId }, versions: {}, warnings: [], invalidates: [] }),
    );
    const done = client.command(tenancy.suspendMember, { personId });
    await vi.runAllTimersAsync();
    expect((await done).result.personId).toBe(personId);
    expect(send).toHaveBeenCalledTimes(3);
    const used = [0, 1, 2].map((call) => sent(call).headers.get(headers.idempotencyKey));
    expect(used[0]).toBeTruthy();
    expect(new Set(used).size).toBe(1);
    vi.useRealTimers();
  });

  it("does not repeat a refused command, and gives its code", async () => {
    const { client, send } = setUp(failure(422, "LAST_OWNER", false));
    const error = await client
      .command(tenancy.removeMember, { personId })
      .catch((reason: unknown) => reason);
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ code: "LAST_OWNER", status: 422 });
    expect(send).toHaveBeenCalledTimes(1);
  });

  it("DOM-009 §5.7 reports a membership version that changed, once", async () => {
    const version = (value: string) =>
      answer({}, { headers: { [headers.membershipVersion]: value } });
    const { client, onMembershipChange } = setUp(
      version("1"),
      version("1"),
      version("2"),
    );
    await client.query(tenancy.organization, {});
    await client.query(tenancy.organization, {});
    expect(onMembershipChange).not.toHaveBeenCalled();
    await client.query(tenancy.organization, {});
    expect(onMembershipChange).toHaveBeenCalledTimes(1);
  });

  it("keeps every query key below its organization", () => {
    expect(keys.query(organizationId, tenancy.members, { limit: 5 })).toEqual([
      "org",
      organizationId,
      "members",
      { limit: 5 },
    ]);
  });
});

/** Never called: `pnpm check` fails when a contract change breaks a caller like these. */
export async function contractChangesReachCallers() {
  const { client } = setUp();
  // @ts-expect-error a field the contract does not have
  await client.command(tenancy.suspendMember, { personId, reason: "x" });
  // @ts-expect-error a missing field
  await client.command(tenancy.inviteMember, { email: "a@example.com" });
  // @ts-expect-error a role that cannot be given
  await client.command(tenancy.changeMemberRoles, { personId, roles: ["finance"] });
  const { items } = await client.query(tenancy.members, {});
  // @ts-expect-error a result field the contract does not have
  return items[0]?.salary;
}

describe("PLT-168 too many attempts", () => {
  it.each([
    [871, "Too many attempts. Try again in 15 minutes."],
    [61, "Too many attempts. Try again in 2 minutes."],
    [12, "Too many attempts. Try again in a minute."],
    [undefined, "Too many attempts. Try again in a minute."],
  ])("after %s seconds says: %s", (retryAfterSeconds, message) => {
    const details = { retryAfterSeconds };
    const error = {
      code: "RATE_LIMITED",
      message: "x",
      details,
      retryable: true,
    } as const;
    expect(new ApiError(429, error).message).toBe(message);
  });
});
