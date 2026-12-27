// The migration checks of ARC-004 §4. They need no database.
import type { Migration } from "./migrations";

const name = String.raw`(?:if\s+(?:not\s+)?exists\s+)?(?:only\s+)?"?(\w+)"?(\.)?`;

/** What a statement changes. A statement that matches none of these is refused. */
const targets = [
  String.raw`(?:create|alter|drop)\s+schema\s+${name}`,
  String.raw`(?:create|alter|drop)\s+(?:or\s+replace\s+)?(?:table|view|materialized\s+view|function|sequence|type)\s+${name}`,
  String.raw`create\s+(?:unique\s+)?index\s+(?:\w+\s+)?on\s+${name}`,
  String.raw`(?:create|alter|drop)\s+(?:constraint\s+)?(?:policy|trigger)\s[\s\S]*?\son\s+${name}`,
  String.raw`(?:insert\s+into|update|delete\s+from|truncate(?:\s+table)?)\s+${name}`,
  String.raw`(?:grant|revoke)\s[\s\S]*?\son\s+(?:table\s+|schema\s+|function\s+)?${name}`,
  String.raw`comment\s+on\s+(?:table|column|function|schema)\s+${name}`,
].map((pattern) => new RegExp(`^${pattern}`, "i"));

export function statementsOf(sql: string): string[] {
  return sql
    .replace(/\$(\w*)\$[\s\S]*?\$\1\$/g, "''")
    .replace(/--.*$/gm, "")
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .split(";")
    .map((statement) => statement.trim())
    .filter(Boolean);
}

/** A module changes only its own schema; other schemas appear in references only (ADR-006). */
export function ownershipProblems(migration: Migration): string[] {
  return statementsOf(migration.sql).flatMap((statement) => {
    const start = `${migration.path}: "${statement.replace(/\s+/g, " ").slice(0, 60)}"`;
    const match = targets.map((target) => target.exec(statement)).find(Boolean);
    if (!match) return [`${start} is a statement that this check does not know.`];
    const isSchema = /^(create|alter|drop)\s+schema|\son\s+schema\s/i.test(statement);
    if (!match[2] && !isSchema) return [`${start} needs a schema before the name.`];
    return match[1] === migration.module
      ? []
      : [`${start} changes the schema "${match[1]}", which another module owns.`];
  });
}

/** Files on main never change, and new ones come after all of them. */
export function orderProblems(onMain: Migration[], here: Migration[]): string[] {
  const newest = onMain.at(-1)?.version ?? "";
  const mine = new Map(here.map((migration) => [migration.path, migration]));
  const changed = onMain
    .filter(({ path, sql }) => mine.get(path)?.sql !== sql)
    .map(({ path }) => `${path} is on main, so it can no longer change.`);
  const known = new Set(onMain.map(({ path }) => path));
  const late = here
    .filter(({ path, version }) => !known.has(path) && version <= newest)
    .map(({ path }) => `${path} is older than the newest migration on main (${newest}).`);
  return [...changed, ...late];
}
