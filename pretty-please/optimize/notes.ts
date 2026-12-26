// Whether notes become the lessons a person would make of them. A set (JSON) is notes in the order they were said, each
// labelled by hand: its pieces, and for each piece the lesson it belongs to, or none when it was only about that job.
// The notes go through note.learn and the library's own hear() one after another, as they do live, each seeing the
// lessons the ones before it made. Then every label is held to what came out, and every miss is printed.
//
//   node pretty-please/optimize/notes.ts SET.json [--runs 1] [--json OUT]
//
// The sets here are invented. A real client's notes are labelled in a private repo and passed by path.
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { PACKS } from "../../sdk/raea/src/packs.ts";
import { ALL, noteLearnFn, type NoteLearnOut } from "../../zoo/fns.ts";
import { call } from "../../zoo/providers/fns.ts";
import { hear, type Lesson } from "../lesson.ts";
import { NOWHERE, speaker } from "../note.ts";

/** A piece of a note: words of it, and the lesson it teaches (any name, the same one for the same lesson); null when it
 *  only ever meant that job; "either" when a person couldn't say, so nothing is held to it. `alt` is another lesson it could as well join. */
export interface Piece { quote: string; lesson: string | null; alt?: string }
export interface Set_ {
  about: string;
  steps: string;
  client: string;
  notes: { id: string; by: string; role?: string; signed?: boolean; place: string; run: string; text: string; pieces: Piece[] }[];
}
type Got = { note: string; quote: string; lasts: string; lesson: string | null; says: string };

const bag = (s: string) => new Set(s.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []);
/** how much of the shorter quote is in the other */
export function overlap(a: string, b: string): number {
  const x = bag(a), y = bag(b);
  return [...x].filter((w) => y.has(w)).length / Math.max(1, Math.min(x.size, y.size));
}

/** Each label against what came out: a job's own order that became a lesson, a lesson nobody heard, one split in two, two run together. */
export function grade(set: Set_, got: Got[]): { misses: string[]; of: number; joined: [number, number]; apart: [number, number] } {
  const misses: string[] = [];
  const seen: { p: Piece; at: string; lessons: Set<string> }[] = [];
  let of = 0;
  for (const n of set.notes)
    for (const p of n.pieces) {
      if (p.lesson === "either") continue;
      of++;
      const mine = got.filter((g) => g.note === n.id && overlap(g.quote, p.quote) >= 0.6);
      const at = `${n.id} "${p.quote.slice(0, 70)}"`;
      const lessons = new Set(mine.flatMap((g) => g.lesson ?? []));
      if (p.lesson === null) { if (lessons.size) misses.push(`${at}: only this job, but it became a lesson: ${mine.find((g) => g.lesson)!.says}`); }
      else if (!lessons.size) misses.push(`${at}: a lesson (${p.lesson}), but ${mine.length ? `read as ${mine.map((g) => g.lasts).join(", ")}` : "not read at all"}`);
      else seen.push({ p, at, lessons });
    }
  const joined: [number, number] = [0, 0], apart: [number, number] = [0, 0];
  for (let i = 0; i < seen.length; i++)
    for (let j = i + 1; j < seen.length; j++) {
      const a = seen[i]!, b = seen[j]!, together = [...a.lessons].some((l) => b.lessons.has(l));
      if (a.p.lesson === b.p.lesson) { joined[1]++; if (together) joined[0]++; else misses.push(`${b.at}: the same lesson (${b.p.lesson}) as ${a.at}, kept as two`); }
      else if (a.p.alt === b.p.lesson || b.p.alt === a.p.lesson) continue;
      else { apart[1]++; if (!together) apart[0]++; else misses.push(`${b.at} (${b.p.lesson}): joined to ${a.at} (${a.p.lesson})`); }
    }
  return { misses, of, joined, apart };
}

/** the notes through the reader and the rules, in order; every note taught as if its person signed it, so the grouping is what's tested */
async function read(set: Set_): Promise<{ got: Got[]; lessons: Lesson[]; usd: number }> {
  const kept = new Map<string, Lesson>(), got: Got[] = [];
  let usd = 0, n = 0;
  for (const x of set.notes) {
    const a = await call(noteLearnFn, {
      note: x.text, by: x.by, place: x.place, steps: set.steps, run: x.run, client: set.client,
      lessons: [...kept.values()].filter((l) => l.status !== "dropped").map((l) => `${l.id} ${l.words || l.says}`).join("\n") || "(none)",
      checks: Object.entries(PACKS).map(([k, says]) => `${k}: ${says}`).join("\n"), functions: ALL.map((f) => f.id).join(", "),
    });
    usd += a.usd;
    const note = { id: x.id, text: x.text, by: { kind: speaker({ by: x.by, text: x.text, role: x.role, signed: true }), name: x.by }, kind: "edit" as const, place: NOWHERE, marks: [], cuts: [], test: null, at: ++n, run: x.id, project: x.id, workspace: "w", client: "c", workflow: "f" };
    for (const i of (a.out as NoteLearnOut).items) {
      const changed = hear(note, [i], [...kept.values()], { read: [], id: () => `L${kept.size + 1}`, checks: (c) => (c.split(" ")[0]! in PACKS ? c : undefined) });
      for (const l of changed) kept.set(l.id, l);
      const l = changed.find((y) => y.why.some((w) => w.note === x.id && w.quote === i.quote)) ?? [...kept.values()].find((y) => y.id === i.same && i.lasts !== "once");
      got.push({ note: x.id, quote: i.quote, lasts: i.lasts, lesson: l?.id ?? null, says: i.says });
    }
  }
  return { got, lessons: [...kept.values()], usd };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [file, ...rest] = process.argv.slice(2);
  const flag = (name: string) => (rest.includes(`--${name}`) ? rest[rest.indexOf(`--${name}`) + 1] : undefined);
  const set = JSON.parse(readFileSync(file!, "utf8")) as Set_;
  const all = [];
  for (let r = 0; r < Number(flag("runs") ?? 1); r++) {
    const { got, lessons, usd } = await read(set), g = grade(set, got);
    execFileSync("antsy", ["spend", String(usd), `lessons from notes, ${set.about}`]);
    console.log(`${noteLearnFn.version}, ${set.about}: ${g.of - g.misses.filter((m) => /only this job|a lesson \(/.test(m)).length} of ${g.of} pieces read as labelled; ${g.joined[0]} of ${g.joined[1]} pairs joined, ${g.apart[0]} of ${g.apart[1]} kept apart; $${usd.toFixed(3)}`);
    for (const l of lessons) console.log(`  ${l.id} ${l.status} (${l.why.length}): ${l.says}`);
    for (const m of g.misses) console.log(`  MISS ${m}`);
    all.push({ version: noteLearnFn.version, ...g, got, lessons, usd });
  }
  if (flag("json")) writeFileSync(flag("json")!, JSON.stringify(all, null, 1));
}
