import { people } from "@vps/contracts";
import {
  AppError,
  handleCommand,
  violates,
  type UnitOfWork,
} from "@vps/server-platform/kernel";
import { createWithId, markChanged, requireVersion } from "../../shared/public";
import { changeEffectiveDates } from "./effective-dates";
import { lockResources, requireEditor } from "./profiles";
import type { Tables } from "./tables";

async function orDateInUse<Result>(write: Promise<Result>): Promise<Result> {
  try {
    return await write;
  } catch (error) {
    if (violates(error, "working_pattern_org_id_person_id_effective_from_key")) {
      throw new AppError("EFFECTIVE_DATE_IN_USE");
    }
    throw error;
  }
}

const createWorkingPattern = handleCommand(
  people.createWorkingPattern,
  async ({ unitOfWork, actor }, { workingPatternId, timeZone, ...fields }) => {
    requireEditor(actor, unitOfWork);
    const { personId } = fields;
    await lockResources(unitOfWork, [personId]);
    await changeEffectiveDates(
      unitOfWork,
      "people.workingPattern",
      personId,
      async () => {
        const values = { id: workingPatternId, orgId: unitOfWork.organizationId };
        await orDateInUse(
          createWithId(
            unitOfWork
              .tables<Tables>()
              .insertInto("people.workingPattern")
              .values({ ...values, ...fields, timezone: timeZone })
              .execute(),
            { table: "working_pattern", field: "workingPatternId" },
          ),
        );
      },
    );
    return {
      result: { workingPatternId },
      versions: { [workingPatternId]: 1 },
      audit: {
        targetIds: [workingPatternId, personId],
        changes: markChanged({ timeZone, ...fields }),
      },
    };
  },
);

function findPattern(unitOfWork: UnitOfWork, workingPatternId: string) {
  return unitOfWork
    .tables<Tables>()
    .selectFrom("people.workingPattern")
    .select(["id", "personId", "effectiveFrom", "timezone", "minutes", "version"])
    .where("orgId", "=", unitOfWork.organizationId)
    .where("id", "=", workingPatternId)
    .executeTakeFirst();
}

const changeWorkingPattern = handleCommand(
  people.changeWorkingPattern,
  async ({ unitOfWork, actor }, { workingPatternId, version, timeZone, ...fields }) => {
    requireEditor(actor, unitOfWork);
    const found = await findPattern(unitOfWork, workingPatternId);
    if (!found) throw new AppError("NOT_FOUND");
    const { personId } = found;
    await lockResources(unitOfWork, [personId]);
    // Every change of a pattern takes that lock, so what is read now stays true.
    const current = await findPattern(unitOfWork, workingPatternId);
    if (!current) throw new AppError("NOT_FOUND");
    requireVersion(current, version);
    await changeEffectiveDates(
      unitOfWork,
      "people.workingPattern",
      personId,
      async () => {
        await orDateInUse(
          unitOfWork
            .tables<Tables>()
            .updateTable("people.workingPattern")
            // The end is set again right after, from the order of the dates.
            .set({
              ...fields,
              ...(timeZone ? { timezone: timeZone } : {}),
              effectiveTo: null,
              version: version + 1,
            })
            .where("orgId", "=", unitOfWork.organizationId)
            .where("id", "=", workingPatternId)
            .execute(),
        );
      },
    );
    return {
      result: { workingPatternId },
      versions: { [workingPatternId]: version + 1 },
      audit: {
        targetIds: [workingPatternId, personId],
        changes: markChanged({ timeZone, ...fields }),
      },
    };
  },
);

export const workingPatternCommands = [createWorkingPattern, changeWorkingPattern];
