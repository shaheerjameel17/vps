// DEL-11: tasks, from the first idea to done, through the API and the database.
import { delivery } from "@vps/contracts";
import { newUuid } from "@vps/server-platform/kernel";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { expectQuietLogs, refuses } from "./support/expect";
import { startProduct, type Product, type Visitor } from "./support/product";
import { startWork, type Work } from "./support/work";

/** The real time, unless a test stops the clock. */
let stopped: Date | null = null;
let product: Product;
let owner: Visitor;
let work: Work;
let member: Awaited<ReturnType<Product["join"]>>;
beforeAll(async () => {
  product = await startProduct({ clock: { now: () => stopped ?? new Date() } });
  owner = await product.owner("owner@example.com");
  member = await product.join(owner, "member@example.com", ["member"]);
  work = startWork(owner);
});
afterAll(async () => {
  await expectQuietLogs(product);
  await product.stop();
});

const read = (publicId: string, visitor = owner) =>
  visitor.query(delivery.task, { publicId });
const setStatus = (
  taskId: string,
  version: number,
  status: "backlog" | "todo" | "in_progress" | "in_review" | "done" | "cancelled",
  visitor = owner,
) => visitor.command(delivery.changeTaskStatus, { taskId, version, status });
const teamProject = async () => {
  const project = await work.project({ status: "confirmed" });
  const { personId } = member;
  await owner.command(delivery.addProjectMember, {
    projectId: project.projectId,
    personId,
  });
  return project;
};

describe("DOM-004 §3 a task", () => {
  it("is numbered within its project, also when many are added at once", async () => {
    const { projectId, publicId } = await work.project({ code: "NUMBERS" });
    await Promise.all(Array.from({ length: 12 }, () => work.task(projectId)));
    const { items } = await owner.query(delivery.tasks, { publicId });
    expect(items.map(({ key }) => key)).toEqual(
      Array.from({ length: 12 }, (_, index) => `NUMBERS-${index + 1}`),
    );
  });

  it("keeps everything that was said about it", async () => {
    const { projectId, publicId } = await work.project({ name: "Named" });
    const project = await owner.query(delivery.project, { publicId });
    const task = await work.task(projectId, {
      title: "Write it down",
      description: "All of it",
      status: "backlog",
      startDate: "2026-11-09",
      dueDate: "2099-11-13",
      estimateMinutes: 90,
      priority: "high",
    });
    expect(await read(task.publicId)).toEqual({
      id: task.taskId,
      publicId: task.publicId,
      key: `${project.code}-1`,
      title: "Write it down",
      description: "All of it",
      status: "backlog",
      startDate: "2026-11-09",
      dueDate: "2099-11-13",
      estimateMinutes: 90,
      priority: "high",
      assignee: null,
      isOverdue: false,
      canEdit: true,
      project: { id: projectId, publicId, code: project.code, name: "Named" },
      version: 1,
    });
  });

  it("is never due before it starts, whichever of the dates changes", async () => {
    const { projectId } = await work.project();
    const dates = { startDate: "2026-11-09", dueDate: "2026-11-13" };
    await refuses(
      work.task(projectId, { startDate: "2026-11-14", dueDate: "2026-11-13" }),
      "VALIDATION_FAILED",
    );
    const { taskId } = await work.task(projectId, dates);
    const update = (values: object) =>
      owner.command(delivery.updateTask, { taskId, version: 1, ...values });
    await refuses(update({ dueDate: "2026-11-08" }), "VALIDATION_FAILED");
    await refuses(update({}), "VALIDATION_FAILED");
    await update({ dueDate: null });
  });

  it("DOM-006-T12 is overdue by the calendar of its project", async () => {
    const overdue = async (timeZone: string) => {
      const { projectId } = await work.project({ timeZone });
      const { publicId, taskId } = await work.task(projectId, { dueDate: "2026-11-10" });
      const { isOverdue } = await read(publicId);
      await setStatus(taskId, 1, "done");
      expect((await read(publicId)).isOverdue).toBe(false);
      return isOverdue;
    };
    // In the evening of the 10th in London it is the 11th in Sydney.
    stopped = new Date("2026-11-10T20:00:00Z");
    expect(await overdue("Europe/London")).toBe(false);
    expect(await overdue("Australia/Sydney")).toBe(true);
    stopped = null;
  });

  it("ADR-011 /k/ finds it by its key, in the own company only", async () => {
    const { projectId } = await work.project({ code: "FIND-ME" });
    const { publicId } = await work.task(projectId);
    const find = (key: string, visitor = owner) =>
      visitor.query(delivery.taskByKey, { key });
    expect(await find("find-me-1")).toEqual({ publicId });
    await refuses(find("FIND-ME-2"), "NOT_FOUND");
    await refuses(find(`FIND-ME-${"9".repeat(12)}`), "NOT_FOUND");
    await refuses(find("FIND-ME-1", member.visitor), "NOT_FOUND");
    const other = await product.owner("other-owner@example.com", "Other Company");
    await refuses(find("FIND-ME-1", other), "NOT_FOUND");
  });
});

describe("DOM-005 §4 the steps of a task", () => {
  it("moves between all statuses, and comes back from cancelled by a restore", async () => {
    const { projectId } = await work.project();
    const { taskId, publicId } = await work.task(projectId);
    const steps = ["done", "in_progress", "backlog", "in_review", "cancelled"] as const;
    for (const [index, status] of steps.entries()) {
      await setStatus(taskId, index + 1, status);
    }
    await refuses(setStatus(taskId, 6, "todo"), "WRONG_STATUS", { status: "cancelled" });
    const restore = (version: number) =>
      owner.command(delivery.restoreTask, { taskId, version });
    await restore(6);
    expect((await read(publicId)).status).toBe("todo");
    await refuses(restore(7), "WRONG_STATUS", { status: "todo" });
  });

  it("can be deleted, and restored for 30 days", async () => {
    const { projectId, publicId: project } = await work.project();
    const { taskId, publicId } = await work.task(projectId, { status: "in_review" });
    const change = (command: typeof delivery.restoreTask, version: number) =>
      owner.command(command, { taskId, version });
    await change(delivery.deleteTask as never, 1);
    await refuses(read(publicId), "NOT_FOUND");
    await refuses(setStatus(taskId, 2, "done"), "NOT_FOUND");
    const { items } = await owner.query(delivery.tasks, { publicId: project });
    expect(items).toEqual([]);
    await change(delivery.restoreTask, 2);
    expect((await read(publicId)).status).toBe("in_review");
    await change(delivery.deleteTask as never, 3);
    await product.database.query(
      "admin",
      "update delivery.task set deleted_at = now() - interval '31 days' where id = $1",
      [taskId],
    );
    await refuses(change(delivery.restoreTask, 4), "NOT_FOUND");
  });

  it("DOM-010 §6 an old version is answered with the task of now", async () => {
    const { projectId } = await work.project();
    const { taskId } = await work.task(projectId);
    await owner.command(delivery.updateTask, { taskId, version: 1, title: "Second" });
    const refused = await refuses(setStatus(taskId, 1, "done"), "VERSION_CONFLICT");
    expect(refused.status).toBe(409);
    expect(refused.details).toMatchObject({
      current: { title: "Second", status: "todo", version: 2 },
    });
  });

  it("stops with its project: open tasks are cancelled, done ones stay", async () => {
    const { projectId, publicId } = await work.project();
    const done = await work.task(projectId, { status: "done" });
    const open = await work.task(projectId);
    const { openTasks } = await owner.query(delivery.projectConsequences, { publicId });
    expect(openTasks).toBe(1);
    const { result } = await owner.command(delivery.cancelProject, {
      projectId,
      version: 1,
      reason: "Lost",
    });
    expect(result.cancelledTasks).toBe(1);
    expect(await read(done.publicId)).toMatchObject({ status: "done", version: 1 });
    expect(await read(open.publicId)).toMatchObject({ status: "cancelled", version: 2 });
    const refusal = { status: "cancelled" };
    await refuses(work.task(projectId), "WRONG_STATUS", refusal);
    await refuses(setStatus(open.taskId, 2, "todo"), "WRONG_STATUS", refusal);
  });

  it("DOM-003-S3 a task outside the new dates of its project is listed", async () => {
    const { projectId } = await work.project();
    const { taskId } = await work.task(projectId, {
      title: "Late",
      dueDate: "2027-06-01",
    });
    await work.task(projectId, { dueDate: "2027-02-01" });
    await work.task(projectId);
    const { result } = await owner.command(delivery.updateProject, {
      projectId,
      version: 1,
      endDate: "2027-05-31",
    });
    expect(result.outside).toEqual([
      {
        kind: "task",
        id: taskId,
        label: "Late",
        startDate: "2027-06-01",
        endDate: "2027-06-01",
      },
    ]);
  });
});

describe("DOM-009 §4 a Member and their tasks", () => {
  it("completes a task that was given to them", async () => {
    const { projectId, publicId } = await work.project();
    const { taskId, publicId: task } = await work.task(projectId, {
      assigneeId: member.personId,
    });
    // The task brought them onto the project.
    await member.visitor.query(delivery.project, { publicId });
    const mine = async () =>
      (await member.visitor.query(delivery.myTasks, {})).items.map(({ id }) => id);
    expect(await mine()).toContain(taskId);
    await setStatus(taskId, 1, "done", member.visitor);
    expect(await mine()).not.toContain(taskId);
    expect(await read(task)).toMatchObject({
      status: "done",
      assignee: { id: member.personId },
    });
  });

  it("DOM-009-A3 finds nothing on a project of others", async () => {
    const { projectId, publicId } = await work.project();
    const { taskId, publicId: task } = await work.task(projectId);
    const { visitor } = member;
    await refuses(visitor.query(delivery.tasks, { publicId }), "NOT_FOUND");
    await refuses(read(task, visitor), "NOT_FOUND");
    await refuses(startWork(visitor).task(projectId), "NOT_FOUND");
    for (const command of [delivery.deleteTask, delivery.restoreTask]) {
      await refuses(
        visitor.command(command as typeof delivery.deleteTask, { taskId, version: 1 }),
        "NOT_FOUND",
      );
    }
    await refuses(setStatus(taskId, 1, "done", visitor), "NOT_FOUND");
    await refuses(
      visitor.command(delivery.updateTask, { taskId, version: 1, title: "Mine" }),
      "NOT_FOUND",
    );
    await refuses(
      visitor.command(delivery.assignTask, {
        taskId,
        version: 1,
        assigneeId: member.personId,
      }),
      "NOT_FOUND",
    );
  });

  it("sees the tasks of others on their own project, and changes only their own", async () => {
    const { projectId, publicId } = await teamProject();
    const others = await work.task(projectId, { title: "Of others" });
    const own = await startWork(member.visitor).task(projectId, { title: "Of me" });
    const { items } = await member.visitor.query(delivery.tasks, { publicId });
    expect(items.map(({ title, canEdit }) => [title, canEdit])).toEqual([
      ["Of others", false],
      ["Of me", true],
    ]);
    await refuses(setStatus(others.taskId, 1, "done", member.visitor), "FORBIDDEN");
    await setStatus(own.taskId, 1, "done", member.visitor);
  });

  it("GOV-006 D-081 gives tasks to themselves only, and sees colleagues by name", async () => {
    const { projectId, publicId } = await teamProject();
    const colleague = await work.person();
    await work.task(projectId, { assigneeId: colleague.personId });
    const { visitor, personId } = member;
    const { items } = await visitor.query(delivery.tasks, { publicId });
    expect(items[0]?.assignee).toEqual({ fullName: colleague.fullName });
    expect(await visitor.responses.at(-1)?.text()).not.toContain(colleague.personId);
    const own = await startWork(visitor).task(projectId, { assigneeId: personId });
    const assign = (assigneeId: string | null, version = 1) =>
      visitor.command(delivery.assignTask, { taskId: own.taskId, version, assigneeId });
    // A colleague and a made-up id get the same answer.
    const known = await refuses(assign(colleague.personId), "FORBIDDEN");
    const unknown = await refuses(assign(newUuid()), "FORBIDDEN");
    expect(known.message).toBe(unknown.message);
    await refuses(
      visitor.query(delivery.tasks, { publicId, assigneeId: colleague.personId }),
      "FORBIDDEN",
    );
    // Also what a conflict tells holds no id of a colleague.
    await owner.command(delivery.assignTask, {
      taskId: own.taskId,
      version: 1,
      assigneeId: colleague.personId,
    });
    const refused = await refuses(assign(null), "VERSION_CONFLICT");
    expect(refused.details).toMatchObject({
      current: { assignee: { fullName: colleague.fullName } },
    });
    expect(JSON.stringify(refused.details)).not.toContain(colleague.personId);
  });
});

describe("the task list of a project", () => {
  it("filters, sorts and pages", async () => {
    const { projectId, publicId } = await work.project();
    const { personId } = await work.person();
    const made = [
      { title: "B", dueDate: "2026-12-01", priority: "low", status: "done" },
      { title: "A", priority: "urgent", assigneeId: personId },
      { title: "C", dueDate: "2026-11-01", status: "in_review" },
      { title: "D", dueDate: "2026-12-01", priority: "high", status: "backlog" },
    ] as const;
    for (const values of made) await work.task(projectId, values);
    const list = async (input: object) => {
      const { items } = await owner.query(delivery.tasks, { publicId, ...input });
      return items.map(({ title }) => title).join("");
    };
    expect(await list({})).toBe("BACD");
    expect(await list({ sort: "title" })).toBe("ABCD");
    expect(await list({ sort: "-title" })).toBe("DCBA");
    expect(await list({ sort: "priority" })).toBe("ADBC");
    expect(await list({ sort: "status" })).toBe("DACB");
    // Without a due date comes last.
    expect(await list({ sort: "dueDate" })).toMatch(/^C(BD|DB)A$/);
    expect(await list({ category: "open" })).toBe("ACD");
    expect(await list({ category: "closed" })).toBe("B");
    expect(await list({ status: "in_review" })).toBe("C");
    expect(await list({ priority: "high" })).toBe("D");
    expect(await list({ assignee: "nobody" })).toBe("BCD");
    expect(await list({ assignee: "me" })).toBe("");
    expect(await list({ assigneeId: personId })).toBe("A");
    for (const sort of ["number", "title", "status", "priority", "dueDate", "-dueDate"]) {
      const whole = await list({ sort });
      let shown = "";
      let cursor: string | undefined;
      do {
        const input = { publicId, sort: sort as "number", limit: 1, cursor };
        const answer = await owner.query(delivery.tasks, input);
        shown += answer.items.map(({ title }) => title).join("");
        cursor = answer.nextCursor ?? undefined;
      } while (cursor);
      expect(shown, sort).toBe(whole);
    }
  });

  it("the own open tasks come by due date, from every project", async () => {
    const { visitor, personId } = await product.join(owner, "busy@example.com", [
      "member",
    ]);
    const first = await work.project();
    const second = await work.project();
    const give = (projectId: string, title: string, dueDate: string | null) =>
      work.task(projectId, { title, dueDate, assigneeId: personId });
    await give(first.projectId, "Third", null);
    await give(second.projectId, "Second", "2026-12-02");
    await give(first.projectId, "First", "2026-12-01");
    const { items } = await visitor.query(delivery.myTasks, {});
    expect(items.map(({ title }) => title)).toEqual(["First", "Second", "Third"]);
    await owner.command(delivery.removeProjectMember, {
      projectId: first.projectId,
      personId,
    });
    const after = await visitor.query(delivery.myTasks, {});
    expect(after.items.map(({ title }) => title)).toEqual(["Second"]);
  });
});
