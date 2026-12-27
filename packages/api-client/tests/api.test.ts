import { delivery, tenancy } from "@vps/contracts";
import { headers } from "@vps/contracts/requests";
import { describe, expect, it, vi } from "vitest";
import { ApiError, me, signOut, switchOrganization } from "../src";
import { createApi } from "../src/react/api";

type Answer = { status?: number; version?: string; body: unknown };

const failure = (code: string, retryable = false) => ({
  error: { code, message: code, details: {}, retryable, requestId: "r" },
});
const signedIn = (organizationId: string) => ({ body: { active: { organizationId } } });

/** An API whose server gives these answers, one for each request. */
function apiWith(...answers: Answer[]) {
  const requests: Request[] = [];
  const events = { onSignedOut: vi.fn(), onAccessEnded: vi.fn() };
  const api = createApi({
    ...events,
    fetch: (path, init) => {
      requests.push(new Request(new URL(path as string, "http://localhost"), init));
      const answer = answers.shift();
      if (!answer) return Promise.reject(new Error("offline"));
      const { status = 200, version, body } = answer;
      return Promise.resolve(
        Response.json(body, {
          status,
          headers: version ? { [headers.membershipVersion]: version } : {},
        }),
      );
    },
  });
  return { api, requests, ...events };
}

describe("the typed client", () => {
  it("PLT-162 sends the organization of this tab with every request", async () => {
    const { api, requests } = apiWith(
      signedIn("org-1"),
      { body: { items: [], nextCursor: null } },
      signedIn("org-2"),
    );
    await api.start();
    await api.client.query(tenancy.members, {});
    // Another tab switched. This one keeps its own organization.
    await api.cache.refetchQueries({ queryKey: api.options(me, {}).queryKey });
    expect(api.organizationId()).toBe("org-1");
    expect(requests.map((request) => request.headers.get(headers.organization))).toEqual([
      null,
      "org-1",
      "org-1",
    ]);
  });

  it("I-CMD-1 repeats a command whose answer was lost with the same key", async () => {
    const { api, requests } = apiWith(
      { status: 503, body: failure("INTERNAL", true) },
      { body: { result: {}, invalidates: [] } },
    );
    await api.client.command(tenancy.removeMember, { personId: "p" });
    const keys = requests.map((request) => request.headers.get(headers.idempotencyKey));
    expect(keys).toHaveLength(2);
    expect(keys[0]).toBeTruthy();
    expect(keys[1]).toBe(keys[0]);
  });

  it("does not repeat a command that was refused", async () => {
    const { api, requests } = apiWith({ status: 409, body: failure("LAST_OWNER") });
    await expect(
      api.client.command(tenancy.removeMember, { personId: "p" }),
    ).rejects.toMatchObject({ code: "LAST_OWNER" });
    expect(requests).toHaveLength(1);
  });

  it("explains a refused sign-in in words of the product", () => {
    const error = new ApiError(401, {
      code: "AUTHENTICATION_FAILED",
      message: "",
      details: { reason: "INVALID_EMAIL_OR_PASSWORD" },
      retryable: false,
    });
    expect(error.message).toBe("The email address or the password is not right.");
  });
});

describe("the cache of one tab", () => {
  it("PLT-165 is dropped when the person's membership changes", async () => {
    const { api } = apiWith(
      { ...signedIn("org-1"), version: "1" },
      { version: "2", body: { items: [], nextCursor: null } },
    );
    await api.start();
    api.cache.setQueryData(["org", "org-1", "members", {}], { items: ["seen before"] });
    await api.client.query(tenancy.members, {});
    expect(api.cache.getQueryCache().getAll()).toEqual([]);
  });

  it("DOM-002 I-ID-4 reports the end of access and of the session", async () => {
    for (const [code, event] of [
      ["ACCESS_ENDED", "onAccessEnded"],
      ["UNAUTHENTICATED", "onSignedOut"],
    ] as const) {
      const { api, ...events } = apiWith(signedIn("org-1"), {
        status: 403,
        body: failure(code),
      });
      await api.start();
      await expect(
        api.cache.fetchQuery(api.options(tenancy.members, {})),
      ).rejects.toThrow();
      expect(events[event]).toHaveBeenCalledOnce();
    }
  });

  it("does not call a person signed out who was never signed in", async () => {
    const { api, onSignedOut } = apiWith({
      status: 401,
      body: failure("UNAUTHENTICATED"),
    });
    await expect(api.start()).rejects.toMatchObject({ code: "UNAUTHENTICATED" });
    expect(onSignedOut).not.toHaveBeenCalled();
  });
});

it("ARC-008 the shell's requests are the ones of the contracts", async () => {
  const { auth } = await import("@vps/contracts");
  expect(tenancy.me).toMatchObject(me);
  expect(tenancy.switchOrganization).toMatchObject(switchOrganization);
  expect(auth.signOut).toMatchObject(signOut);
});

describe("edits that show before the server has answered (ARC-002 §5)", () => {
  const list = (status: string) => ({
    items: [
      { id: "t1", status, version: 3 },
      { id: "t2", status: "todo", version: 1 },
    ],
    nextCursor: null,
  });
  const input = { publicId: "0123456789abcdefg" };

  async function withTask() {
    const setup = apiWith(signedIn("org-1"));
    await setup.api.start();
    const { cache } = setup.api;
    const { queryKey } = setup.api.options(delivery.tasks, input);
    const pages = [...queryKey, "pages"];
    cache.setQueryData(pages, { pages: [list("todo")], pageParams: [undefined] });
    const one = setup.api.options(delivery.task, input).queryKey;
    cache.setQueryData(one as readonly unknown[], {
      id: "t1",
      status: "todo",
      version: 3,
    });
    return { ...setup, cache, pages, one };
  }

  it("changes the record in every list and page it is on, and nothing else", async () => {
    const { api, cache, pages, one } = await withTask();
    const changes = { status: "done", version: 4 };
    const takeBack = await api.edit(["tasks", "task"], { id: "t1", changes });
    expect(cache.getQueryData(pages)).toMatchObject({
      pages: [
        {
          items: [
            { id: "t1", ...changes },
            { id: "t2", status: "todo" },
          ],
        },
      ],
    });
    expect(cache.getQueryData(one)).toMatchObject(changes);

    takeBack();
    expect(cache.getQueryData(pages)).toMatchObject({ pages: [list("todo")] });
    expect(cache.getQueryData(one)).toMatchObject({ status: "todo", version: 3 });
  });

  it("reads everything again after the last of several edits only", async () => {
    const { api, cache } = await withTask();
    const invalidated = vi.spyOn(cache, "invalidateQueries");
    const mutating = vi.spyOn(cache, "isMutating").mockReturnValue(2);
    await api.finishEdit({ invalidates: ["project"] });
    expect(invalidated).not.toHaveBeenCalled();
    mutating.mockReturnValue(1);
    const finished = vi.spyOn(api, "invalidate");
    await api.finishEdit({ invalidates: ["tasks"] });
    expect(finished).toHaveBeenCalledExactlyOnceWith({
      invalidates: ["project", "tasks"],
    });
  });
});
