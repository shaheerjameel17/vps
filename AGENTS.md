# AGENTS.md — Vulto for Professional Services (VPS)

This repository contains code. The canonical product and engineering documentation lives in **Linear** (workspace "Vulto"). This file only tells you where to look and which rules you must follow. It is not a specification.

## Before you start
1. Read Linear GOV-002 (Documentation Governance & Agent Access Policy) and ENG-003 (Agent Operating Guide).
2. Read the Linear Issue you were assigned. It lists the canonical documents you must follow as `ID@revision`.
3. Fetch each listed document live from Linear (MCP or API). Use GOV-001 (Canonical Document Register) to find documents by ID.
4. Only documents (or sections) with Status **Accepted** bind you. Draft content is context, not instruction.
5. If the Issue already has work in progress, read its latest **Handoff** comment, the draft PR and `git log` on its branch, then run the tests to confirm the state before continuing (ENG-003 §10).

## Stop and ask — do not improvise — if
- Linear is unreachable, or a listed document is missing, stale, ambiguous, or contradicts another Accepted document or an Accepted ADR.
- The work requires changing module boundaries, domain ownership, an invariant, a security rule, or adding a dependency.
Post the specific question as a comment on the Linear Issue and stop.

## Always
- Stay inside the modules the Issue marks as in bounds. Import other modules only from their `public/` folder.
- Keep every query and command tenant-scoped; call `authz.can` / `authz.scopeFilter`; never remove an org predicate.
- Every command: Zod contract, capability check, idempotency key, audit entry, tests.
- Business dates are dates, instants are UTC, durations are integer minutes, money is integer minor units (Linear DOM-006, DOM-008).
- Name tests after the document scenarios they implement (e.g. `DOM-007-S2`).
- Run `pnpm check && pnpm test && pnpm test:db` before requesting review.
- Checkpoint often: after each completed step and at least every ~30 minutes, commit and push to the issue branch and update the Handoff comment on the Linear Issue. If your usage limit is approaching, stop and write the handoff immediately.

## Never
- Contradict an Accepted document or ADR silently. Architectural changes need a Linear document update or a new ADR first.
- Copy specifications into code comments or Markdown files in this repository. Cite the Linear ID instead.
- Merge unless the founder has explicitly told you "Merge approved" for that PR after both approvals are recorded (ENG-003 §9); push directly to `main`; force-push; deploy; edit Linear documents; or mark Issues Done.
- Keep progress only in your own memory or in uncommitted local files — the next agent must be able to continue from Linear, the branch and the PR alone.
- Log personal data, rates, secrets or file contents.

## When the work is done
Title the PR with the Linear issue ID first; put `Closes <ID>` in the description; keep the agent attribution block from the PR template (Linear ENG-004). One Issue has exactly one PR and one PR closes exactly one Issue: if the work does not fit in one PR, stop and ask for the Issue to be split.
Then reply with the Completion Report from Linear ENG-003 §9 — documents relied on (ID@revision), documents needing updates, tests and results, risks and deviations, open questions — ending with "Merge approval requested". Then wait.
