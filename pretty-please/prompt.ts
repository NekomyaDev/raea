// A prompt: any text an agent reads before or while it works. Lessons are the source and prompts are built from them:
// no lesson is ever pasted into a skill or a workflow, so taking one away takes its words with it.
import { say } from "../zoo/prompts.ts";
import { inReach, working, type Lesson } from "./lesson.ts";
import type { Read, Run } from "./run.ts";

export interface Built {
  /** what goes with the job, before the work starts; "" for none */
  start: string;
  /** what goes with each step of the workflow, by the step's name */
  steps: Record<string, string>;
  /** what is said as the agent is about to show a person its work; "" for none */
  stop: string;
  /** what is measured before a person sees it, and which lesson each is for */
  checks: { lesson: string; check: string; words: string }[];
  /** exactly which lessons are in the above, for the run to keep */
  read: Read[];
}
const lines = (ls: Lesson[]) => ls.map((l) => `- ${l.words}`).join("\n");
const REACH = { space: 0, workspace: 1, raea: 2 };

/** What a run reads. `trying` names lessons not live yet that this run is a rerun for; `without` leaves one out. */
export function build(lessons: Lesson[], run: Pick<Run, "workspace" | "client" | "workflow">, o: { steps: string[]; trying?: string[]; without?: string[] }): Built {
  const mine = lessons
    .filter((l) => l.words && (working(l) || (l.status === "trying" && o.trying?.includes(l.id))) && !o.without?.includes(l.id) && inReach(l.where, run))
    .sort((a, b) => REACH[a.where.in] - REACH[b.where.in] || b.why.length - a.why.length || a.id.localeCompare(b.id));
  const steps: Record<string, string> = {}, late = mine.filter((l) => l.level >= 2);
  const at = (l: Lesson) => (o.steps.includes(l.where.step) ? l.where.step : "");
  for (const s of o.steps) { const here = late.filter((l) => at(l) === s); if (here.length) steps[s] = say("lessons.step", { lines: lines(here) }); }
  const first = mine.filter((l) => l.level === 1 || !at(l));
  return {
    start: first.length ? say("lessons.start", { lines: lines(first) }) : "",
    steps,
    stop: late.length ? say("lessons.stop", { lines: lines(late) }) : "",
    checks: mine.flatMap((l) => (l.level >= 3 && l.check ? [{ lesson: l.id, check: l.check, words: l.words }] : [])),
    read: mine.map((l) => ({ lesson: l.id, version: l.version, level: l.level })),
  };
}

/** What an agent is told when a measure says its work doesn't hold a lesson, before any person has seen it. */
export const sentBack = (missed: { words: string; found: string }[]): string =>
  say("lessons.sent_back", { lines: missed.map((m) => `- ${m.words} (${m.found})`).join("\n") });
