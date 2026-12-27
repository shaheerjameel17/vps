// PLT-168: how many commands one signed-in person may send, with the product's own numbers.
import { people, tenancy } from "@vps/contracts";
import { limits, newUuid } from "@vps/server-platform/kernel";
import { ApiError } from "@vps/api-client";
import { afterAll, beforeAll, beforeEach, expect, it } from "vitest";
import { expectQuietLogs } from "./support/expect";
import { startProduct, type Product, type Visitor } from "./support/product";
import { startWork } from "./support/work";

let product: Product;
let owner: Visitor;
let colleague: Visitor;
beforeAll(async () => {
  product = await startProduct();
  owner = await product.owner("owner@example.com");
  const { visitor } = await product.join(owner, "colleague@example.com", ["admin"]);
  colleague = visitor;
});
afterAll(async () => {
  await expectQuietLogs(product);
  await product.stop();
});
const endWindows = () =>
  product.database.query(
    "admin",
    "update kernel.rate_limit set ends_at = now() - interval '1 second'",
  );
beforeEach(endWindows);

let roles = 0;
const createRole = (visitor: Visitor) =>
  visitor.command(people.createRole, { roleId: newUuid(), name: `Role ${(roles += 1)}` });
const codeOf = (work: Promise<unknown>) =>
  work.then(
    () => "OK",
    (error: unknown) => (error instanceof ApiError ? error.code : String(error)),
  );
const count = (codes: string[], code: string) =>
  codes.filter((one) => one === code).length;

it("stops the burst of one person, while a colleague works on", async () => {
  const burst = Promise.all(Array.from({ length: 150 }, () => codeOf(createRole(owner))));
  const others = Promise.all(
    Array.from({ length: 20 }, () => codeOf(createRole(colleague))),
  );
  const [codes, colleagueCodes] = await Promise.all([burst, others]);
  expect(count(codes, "OK")).toBe(limits.command.attempts);
  expect(count(codes, "RATE_LIMITED")).toBe(150 - limits.command.attempts);
  expect(new Set(colleagueCodes)).toEqual(new Set(["OK"]));

  const refused = await createRole(owner).catch((error: unknown) => error);
  expect(refused).toMatchObject({ status: 429, code: "RATE_LIMITED" });
  const { retryAfterSeconds } = (refused as ApiError).details;
  expect(retryAfterSeconds).toBeGreaterThan(0);
  expect(retryAfterSeconds).toBeLessThanOrEqual(limits.command.seconds);
  // Reading goes on, and so does everything else once the window is over.
  expect((await owner.query(people.roles, {})).items.length).toBeGreaterThan(100);
  await endWindows();
  expect(await codeOf(createRole(owner))).toBe("OK");
});

it("counts the attempts that are refused for another reason", async () => {
  const codes = await Promise.all(
    Array.from({ length: limits.command.attempts }, (_, index) =>
      codeOf(
        index % 2
          ? owner.command(people.createRole, { roleId: "not an id", name: "" })
          : owner.command(tenancy.suspendMember, { personId: newUuid() }),
      ),
    ),
  );
  expect(count(codes, "RATE_LIMITED")).toBe(0);
  expect(count(codes, "OK")).toBe(0);
  expect(await codeOf(createRole(owner))).toBe("RATE_LIMITED");
});

it("DOM-010 §5 parallel commands of one person never block each other for good", async () => {
  const work = startWork(owner);
  const [team, projects] = await Promise.all([
    Promise.all(Array.from({ length: 3 }, () => work.person())),
    Promise.all(Array.from({ length: 3 }, () => work.project({ status: "confirmed" }))),
  ]);
  await endWindows();
  const codes = await Promise.all(
    Array.from({ length: 60 }, (_, index) =>
      codeOf(
        work.allocate(
          projects[index % 3]?.projectId ?? "",
          team[Math.floor(index / 3) % 3]?.personId ?? "",
          { mode: "percent", value: 100 },
        ),
      ),
    ),
  );
  // A deadlock or a timeout would show here as another code.
  expect(new Set(codes)).toEqual(new Set(["OK"]));
});
