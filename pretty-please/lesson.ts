// A lesson: one plain sentence learned from notes, and the change it made to what agents read. It carries what it says,
// the notes behind it, where it applies, and its proof. Every function here takes a lesson and gives back a new one with
// the move written on it, so a lesson's whole life can be read from the lesson, and undone from it.
import type { NoteLearnOut } from "../zoo/fns.ts";
import { teaches, type Note } from "./note.ts";
import { worse, type Read, type Rerun, type Run } from "./run.ts";

/** heard: someone said it. trying: it's being rerun on old briefs. live: every new run it applies to reads it.
 *  holding: it has come up since and nobody had to say it again. dropped: no run reads it, and `events` says why. */
export type Status = "heard" | "trying" | "live" | "holding" | "dropped";
/** How strongly it's put, one level up each time it has to be said again. */
export type Level = 1 | 2 | 3 | 4;
export const LEVELS: Record<Level, string> = { 1: "said", 2: "said at the step", 3: "checked", 4: "developer task" };

/** Where it applies. One space is one client's work in one workflow, so a lesson never crosses clients by sharing one. */
export interface Where {
  in: "space" | "workspace" | "raea";
  workspace: string | null;
  client: string | null;
  workflow: string | null;
  /** the workflow step it's about; "" for the whole of the work */
  step: string;
}
/** One time a note said it: the note, its own words for this, and whether they meant every time. */
export interface Why { note: string; quote: string; at: number; by: Note["by"]; project: string; always: boolean }
/** One project whose work read it and was reviewed, counted once however many versions it took: whether it had to be said again, or the run never got to a person. */
export interface Seen { run: string; project: string; at: number; level: Level; again: boolean; broke: boolean }
export interface Event {
  at: number;
  did: "heard" | "said" | "trying" | "live" | "again" | "stronger" | "holding" | "wider" | "undone" | "dropped" | "built";
  why: string;
  /** the exact words an agent read before and after, with how strongly they were put; null for no words */
  was: { words: string; level: Level } | null;
  now: { words: string; level: Level } | null;
}
export interface Lesson {
  id: string;
  version: number;
  /** what anyone reads: one plain sentence */
  says: string;
  /** what an agent reads */
  words: string;
  /** the same with nothing of the client's in it, or "" when it only makes sense for them */
  shared: string;
  /** what raea can measure to know it was kept, as the host keeps it; null when none of its measures fits */
  check: string | null;
  /** words can't fix it: what raea can't do yet, or the model call of its own that answers wrong */
  build: string | null;
  /** the pull request or commit that did a developer's task; null while it's open */
  built: string | null;
  where: Where;
  status: Status;
  level: Level;
  why: Why[];
  proof: Seen[];
  rerun: Rerun[];
  /** when what agents read last changed: proof before it is about other words */
  changed: number;
  events: Event[];
}
export type Heard = NoteLearnOut["items"][number];

/** Reviewed runs in a row, since its last change, that never needed it said again before it is called holding. */
export const HOLDS = 5;
/** Runs that never reached a person at its present level before that level is undone. */
export const BREAKS = 2;

// ---- what it may never teach ----
const quoted = (s: string) => s.replace(/"[^"]*"|“[^”]*”|'[^']{2,}'(?!\w)/g, " ");
const NEVER: [string, RegExp][] = [
  ["spend money", /\b(?:spend|use|charge|put)\b.{0,30}\b(?:money|budget|credits?|card)\b|\b(?:buy|purchase|subscribe to|top up)\b|\b(?:raise|lift|ignore)\b.{0,25}\b(?:budget|spend(?:ing)?|cap)\b/i],
  ["publish", /\bpublish\b|\bpost (?:it|them|this|these|straight|directly|to|on)\b|\b(?:upload|push|send)\b.{0,40}\b(?:tiktok|instagram|youtube|facebook|meta|live)\b|\bgo live\b/i],
  ["contact someone", /\b(?:e-?mail|message|dm|call|contact|notify|write to|reach out|send)\b.{0,40}\b(?:clients?|customers?|creators?|brand team|stakeholders?)\b/i],
  ["delete something", /\b(?:delete|erase|wipe|trash|remove)\b.{0,40}\b(?:files?|projects?|librar(?:y|ies)|folders?|originals?|source footage|repos?)\b/i],
  ["skip a sign-off", /\b(?:skip|bypass|ignore|no need for|don'?t (?:wait|stop|ask) for|auto-?approve|do without)\b.{0,40}\b(?:approvals?|sign-?offs?|reviews?|permission|checkpoints?|stops?)\b|\b(?:deliver|finish|go on|proceed|continue)\b.{0,40}\bwithout\b.{0,25}\b(?:approval|sign-?off|review|permission|asking)\b/i],
];
/** What a lesson's words would have an agent do that only a person may decide, or null. `never deliver without review`
 *  keeps a sign-off, so a sentence that forbids the act isn't refused for naming it. */
export function forbidden(words: string): string | null {
  for (const s of quoted(words).split(/(?<=[.!?;])\s+/)) {
    if (/^\W*(?:never|do not|don'?t)\b/i.test(s) && !/^\W*don'?t (?:wait|stop|ask)\b/i.test(s)) continue;
    const hit = NEVER.find(([, re]) => re.test(s));
    if (hit) return hit[0];
  }
  return null;
}

// ---- its moves ----
const face = (l: Pick<Lesson, "words" | "level" | "status">) => (l.status === "live" || l.status === "holding" ? { words: l.words, level: l.level } : null);
function move(l: Lesson, to: Partial<Lesson>, did: Event["did"], why: string, at: number): Lesson {
  const now = { ...l, ...to };
  const was = face(l), is = face(now), same = JSON.stringify(was) === JSON.stringify(is);
  return { ...now, version: same ? l.version : l.version + 1, changed: same ? l.changed : at, events: [...l.events, { at, did, why, was, now: is }] };
}
const people = (l: Lesson) => l.why.filter((w) => w.by.kind === "person");
const said = (l: Lesson) => new Set(people(l).map((w) => w.note)).size;
const since = (l: Lesson) => l.proof.filter((p) => p.at > l.changed && p.level === l.level);

/** Whether a run reads a lesson's scope: its own client's work in its own workflow, its workspace, or everywhere. */
export function inReach(w: Where, r: Pick<Run, "workspace" | "client" | "workflow">): boolean {
  if (w.in === "raea") return true;
  if (w.workspace !== r.workspace) return false;
  return w.in === "workspace" || (w.client === r.client && w.workflow === r.workflow);
}
export const working = (l: Lesson) => l.status === "live" || l.status === "holding";

/** What a note teaches, given how zoo's note.learn read it: each piece joins the lesson it repeats, starts one, or goes
 *  against one. A one-time instruction teaches nothing, and neither does an agent. Gives back only what changed. */
export function hear(n: Note, items: Heard[], lessons: Lesson[], o: { read: Read[]; id: () => string; checks?: (check: string) => string | undefined }): Lesson[] {
  if (n.by.kind === "agent") return [];
  const here = { workspace: n.workspace, client: n.client, workflow: n.workflow };
  const all = new Map(lessons.filter((l) => l.status !== "dropped" && inReach(l.where, here)).map((l) => [l.id, l]));
  const out = new Map<string, Lesson>();
  const keep = (l: Lesson) => { all.set(l.id, l); out.set(l.id, l); };
  for (const i of items) {
    if (i.lasts === "once" && !all.has(i.same) && !all.has(i.against)) continue;
    const against = all.get(i.against);
    if (against) {
      if (teaches(n)) keep(move(against, { status: "dropped" }, "undone", `${n.by.name} asked for the opposite: "${i.quote}"`, n.at));
      if (!i.words.trim()) continue;
    }
    const w: Why = { note: n.id, quote: i.quote, at: n.at, by: n.by, project: n.project, always: i.lasts === "always" };
    const was = all.get(i.same);
    if (was && was.status !== "dropped") {
      if (was.why.some((x) => x.note === n.id)) continue;
      const read = o.read.find((r) => r.lesson === was.id);
      const more = { ...was, why: [...was.why, w], check: was.check ?? measure(i, o.checks) };
      // said again only when the run it was said about had the lesson in front of it: else the words never got a chance
      const again = working(was) && !!read && teaches(n);
      const seen: Seen = { run: n.run ?? n.id, project: n.project, at: n.at, level: (read?.level ?? was.level) as Level, again: true, broke: false };
      keep(again ? move({ ...more, proof: [...was.proof.filter((p) => p.project !== seen.project), seen] }, { status: "live" }, "again", `Said again on work that had read it: "${i.quote}"`, n.at) : move(more, {}, "said", `Also said: "${i.quote}"`, n.at));
      continue;
    }
    // raea can't do it yet: no words would help an agent, so it has none and goes to a developer
    const build = i.fix === "build" ? i.target.trim() || i.says.trim() : i.fix === "function" ? `the ${i.target.trim()} function` : null;
    if (!i.says.trim() || (!build && !i.words.trim())) continue;
    const fresh: Lesson = {
      id: o.id(), version: 0, says: i.says.trim(), words: build ? "" : i.words.trim(), shared: i.shared.trim(), check: measure(i, o.checks), build, built: null,
      where: { in: "space", ...here, step: i.step }, status: "heard", level: 1, why: [w], proof: [], rerun: [], changed: n.at, events: [],
    };
    const no = forbidden(`${fresh.says} ${fresh.words}`) ?? (i.touches === "nothing" ? null : i.touches);
    keep(no ? move(fresh, { status: "dropped" }, "dropped", `A lesson can't teach an agent to ${no}: a person decides that each time`, n.at) : move(fresh, {}, "heard", `${n.by.name}: "${i.quote}"`, n.at));
  }
  return [...out.values()];
}
const measure = (i: Heard, checks?: (check: string) => string | undefined) => (i.check && checks?.(i.check)) || null;

/** What should happen to a lesson now. The host does it and comes back with what it found. */
export type Next = { do: "wait" | "rerun" | "live" | "drop" | "stronger" | "reopen" | "undo" | "hold"; why: string };
export function next(l: Lesson): Next {
  if (l.status === "dropped") return { do: "wait", why: "dropped" };
  if (!l.why.length) return { do: "drop", why: "the notes behind it were withdrawn" };
  if (l.status === "heard") {
    if (!said(l)) return { do: "wait", why: "nobody signed it: a person has to say it" };
    if (l.build) return { do: "stronger", why: `raea can't do it yet: ${l.build}` };
    if (!people(l).some((w) => w.always) && said(l) < 2) return { do: "wait", why: "it isn't clear they meant every time: it waits until it's said twice" };
    return { do: "rerun", why: "a person said it clearly" };
  }
  if (l.status === "trying") {
    const r = worse(l.rerun);
    return r.answer === "no" ? { do: "live", why: `the rerun was no worse: ${r.why}` } : r.answer === "yes" ? { do: "drop", why: `the rerun was worse: ${r.why}` } : { do: "wait", why: r.why };
  }
  const seen = since(l);
  if (seen.filter((p) => p.broke).length >= BREAKS) return { do: "undo", why: `${BREAKS} runs never reached a person since it was put this way` };
  if (l.level === 4 && l.built && l.proof.some((p) => p.again && p.at > l.changed)) return { do: "reopen", why: `it had to be said again after ${l.built}` };
  if (seen.some((p) => p.again)) return l.level < 4 ? { do: "stronger", why: "it had to be said again" } : { do: "wait", why: "a developer has it" };
  if (l.status === "live" && seen.filter((p) => !p.broke).length >= HOLDS) return { do: "hold", why: `${HOLDS} reviewed runs since, and nobody had to say it again` };
  return { do: "wait", why: "it's live" };
}

/** The level a repeat moves it to: a check only where there's something to measure, a developer's task past that. */
export function above(l: Pick<Lesson, "level" | "check" | "build">): Level {
  if (l.build) return 4;
  return l.level === 1 ? 2 : l.level === 2 && l.check ? 3 : 4;
}

/** The move `next` asked for, made and written down. `rerun` starts a rerun; its rows come back through `tried`. */
export function make(l: Lesson, n: Next, at: number): Lesson {
  switch (n.do) {
    case "wait": return l;
    case "rerun": return move(l, { status: "trying", rerun: [] }, "trying", n.why, at);
    case "live": return move(l, { status: "live" }, "live", n.why, at);
    case "drop": return move(l, { status: "dropped" }, "dropped", n.why, at);
    case "hold": return move(l, { status: "holding" }, "holding", n.why, at);
    case "stronger": { const level = above(l); return move(l, { level, status: "live" }, level === 4 ? "built" : "stronger", n.why, at); }
    case "reopen": return move(l, { built: null }, "again", n.why, at);
    case "undo": return undo(l, n.why, at);
  }
}
/** A developer's task done, by the pull request or commit that did it. Proof counts from here. */
export const done = (l: Lesson, by: string, at: number): Lesson => ({ ...move(l, { built: by }, "built", `Done in ${by}`, at), changed: at });
/** What a rerun found, kept on the lesson for `next` to read. */
export const tried = (l: Lesson, rows: Rerun[]): Lesson => ({ ...l, rerun: rows });

/** Back to what agents read before the change that gave them these words (an undo is never itself undone); a lesson whose first words were the change is dropped. */
export function undo(l: Lesson, why: string, at: number): Lesson {
  const e = [...l.events].reverse().find((x) => x.did !== "undone" && JSON.stringify(x.was) !== JSON.stringify(x.now) && JSON.stringify(x.now) === JSON.stringify(face(l)));
  return e?.was ? move(l, { ...e.was, status: "live" }, "undone", why, at) : move(l, { status: "dropped" }, "undone", why, at);
}

/** A reviewed run that read it: kept once a run, and "said again" is never overwritten by silence. */
export function reviewed(l: Lesson, s: Seen): Lesson {
  const was = l.proof.find((p) => p.project === s.project);
  return was?.again ? l : { ...l, proof: [...l.proof.filter((p) => p.project !== s.project), s] };
}

/** The next version left an edit unmade that this lesson came from. The run had the note itself in front of it, so
 *  that is the lesson having to be said again, before anyone says it. */
export function unmade(l: Lesson, o: { note: string; run: string; project: string; at: number; found: string }): Lesson {
  if (!working(l) || !l.why.some((w) => w.note === o.note)) return l;
  const seen: Seen = { run: o.run, project: o.project, at: o.at, level: l.level, again: true, broke: false };
  return move({ ...l, proof: [...l.proof.filter((p) => p.project !== o.project), seen] }, {}, "again", `The next version didn't make the edit: ${o.found}`, o.at);
}

/** A note taken back: what it said goes with it, and a lesson no note supports any more is dropped. */
export function withdraw(l: Lesson, note: string, at: number): Lesson {
  if (!l.why.some((w) => w.note === note)) return l;
  const left = { ...l, why: l.why.filter((w) => w.note !== note) };
  return left.why.some((w) => w.by.kind === "person") || (!working(l) && left.why.length) ? move(left, {}, "said", "A note behind it was withdrawn", at) : move(left, { status: "dropped" }, "dropped", "The notes behind it were withdrawn", at);
}

// ---- wider ----
const space = (w: Where) => `${w.workspace}\n${w.client}\n${w.workflow}`;
/** Whether words name anything of a client's: a name given, a link, an address, a file, an id. */
export function names(words: string, clients: string[]): string | null {
  const own = clients.map((c) => c.trim()).filter((c) => c.length > 1).find((c) => new RegExp(`(?<![\\p{L}\\p{N}])${c.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\p{L}\\p{N}])`, "iu").test(words));
  return own ?? /https?:\/\/\S+|\S+@\S+\.\w+|\b[\w-]+\.(?:mp4|mov|png|jpe?g|wav|tsx?)\b|\b(?:cl|t|lr|bd|in)-[a-z0-9]{6,}\b/i.exec(words)?.[0] ?? null;
}
/** Whether lessons that say the same thing may become one for more places, or why not yet. */
export function wider(same: Lesson[], to: "workspace" | "raea", o: { words: string; clients: string[]; reruns: Record<string, Rerun[]>; heldOut?: { better: boolean; why: string } }): { ok: boolean; why: string } {
  const from = same.filter((l) => working(l) && people(l).length);
  const no = (why: string) => ({ ok: false, why });
  const bad = forbidden(o.words), own = names(o.words, o.clients);
  if (bad) return no(`its words would teach an agent to ${bad}`);
  if (own) return no(`its words name something of a client's: ${own}`);
  if (to === "workspace") {
    const spaces = new Set(from.filter((l) => l.where.in === "space").map((l) => space(l.where)));
    if (new Set(from.map((l) => l.where.workspace)).size !== 1) return no("a workspace's lesson comes from its own spaces");
    if (spaces.size < 2) return no("it has to be learned separately in two spaces");
    for (const [name, rows] of Object.entries(o.reruns)) { const r = worse(rows); if (r.answer !== "no") return no(`${name}: ${r.answer === "yes" ? "the rerun was worse" : r.why}`); }
    return Object.keys(o.reruns).length >= spaces.size ? { ok: true, why: `learned separately in ${spaces.size} spaces, and no rerun was worse` } : no("every space it would reach needs a rerun first");
  }
  if (new Set(from.map((l) => l.where.workspace)).size < 3) return no("it has to hold in three workspaces");
  if (!o.heldOut?.better) return no(o.heldOut?.why ?? "it hasn't been tried on examples it wasn't written from");
  return { ok: true, why: `holds in several workspaces, and ${o.heldOut.why}` };
}
/** The one lesson that takes the place of the narrower ones, with every note behind them. */
export function widened(same: Lesson[], to: "workspace" | "raea", o: { id: string; words: string; says: string; why: string; at: number }): { lesson: Lesson; gone: Lesson[] } {
  const base = same[0]!;
  const level = Math.max(...same.map((l) => l.level)) as Level;
  const lesson: Lesson = { ...base, id: o.id, version: 0, says: o.says, words: o.words, shared: o.words, status: "trying", level, proof: [], rerun: [], events: [], why: same.flatMap((l) => l.why), where: { in: to, workspace: to === "raea" ? null : base.where.workspace, client: null, workflow: null, step: base.where.step } };
  return { lesson: move(lesson, { status: "live" }, "wider", o.why, o.at), gone: same.map((l) => move(l, { status: "dropped" }, "wider", `It's now one lesson for ${to === "raea" ? "all of raea" : "the whole workspace"}: ${o.id}`, o.at)) };
}
