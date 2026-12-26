// What the raea app learns from the person, by Pretty Please (pretty-please/README.md): every correction, a note or a hand
// edit, is a note kept in ~/.raea/taste/notes.jsonl, and what each teaches joins a lesson in ~/.raea/taste/lessons.json.
// This machine has no old briefs to rerun, so a lesson said twice is put to the person instead: accepted, it goes live as
// a rule in a section of their taste (~/.raea/taste/<file>.ts, `export default taste({...})` from "raea/brief"), with a
// check `raea check` measures when one fits; declined, it is dropped.
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs"
import { homedir } from "node:os"
import path from "node:path"
import { hear, make, type Lesson } from "../../../pretty-please/lesson.ts"
import { NOWHERE, type Note } from "../../../pretty-please/note.ts"
import { noteLearnFn, type NoteLearnIn } from "../../../zoo/fns.ts"
import { ask, run } from "./model.ts"
import { aboutOf, headerOf, rulesModule } from "./rules-file.ts"

export const TASTE = () => process.env.RAEA_TASTE ?? path.join(homedir(), ".raea/taste")
const NOTES = () => path.join(TASTE(), "notes.jsonl")
const LESSONS = () => path.join(TASTE(), "lessons.json")

/** A correction as the app sends it: what the person said, or what their hand edit did in words, and what it was on. */
export interface Correction {
  project: string
  item: string
  /** what kind of work the item is (watch, play, board…) */
  kind: string
  by: "note" | "edit"
  said: string
  /** the craft move the note was read as */
  verb?: string
  part?: string
}

export interface Proposal {
  /** the lesson it puts to the person */
  lesson: string
  /** the taste line, a standing rule in plain words */
  line: string
  /** which taste file: taste (everything), motion, games, sound or ui */
  file: string
  /** the `## Section` it goes under: one the file already has (Camera, Picture…), or Always */
  section: string
  /** a mechanical check, when the rule is one: a form `raea check` measures and its value */
  check?: string
  /** raea's question to the person */
  ask: string
}

/** The forms a taste check can take, as `raea check` measures them (raea apps/direction systems.rs). */
export const FORMS: Record<string, string> = {
  "text-hold": "S: every text holds at least S seconds",
  "text-above": "P%: every text's bottom edge sits above P% of the frame's height",
  "text-below": "P%: every text's top edge sits below P% of the frame's height",
  "text-margin": "N: every text keeps N px (at 1080 on the short side) from each edge",
  loudness: "L: integrated loudness within 1 LU of L LUFS (instead of -14)",
  "still-max": "S: nothing holds still longer than S seconds (instead of 3)",
}
const FILES = ["taste", "motion", "games", "sound", "ui"]
/** the taste file for an item's kind of work */
const KIND_FILE: Record<string, string> = { watch: "motion", look: "motion", play: "games", listen: "sound", read: "ui", artifact: "ui" }

/** Where a rule goes: everywhere when the model says so, sound when it's about sound, else the kind of work the
 *  newest correction was made on (the model's own pick of a file drifted to ui for captions on a video). */
export function fileFor(said: string | undefined, kind: string): string {
  if (said === "taste" || said === "sound") return said
  return KIND_FILE[kind] ?? (FILES.includes(said ?? "") ? said! : "taste")
}

const readJson = <T,>(file: string, none: T): T => (existsSync(file) ? (JSON.parse(readFileSync(file, "utf8")) as T) : none)
export const lessons = (): Lesson[] => readJson<Lesson[] | null>(LESSONS(), null) ?? carried()
/** What an older app kept here (corrections.jsonl), each correction nobody had answered as a lesson heard once, so the
 *  next one like it is still the second time. The old file is left as it is. */
function carried(): Lesson[] {
  const file = path.join(TASTE(), "corrections.jsonl")
  if (!existsSync(file)) return []
  type Old = { id: string; when: string; project: string; kind: string; said: string; settled?: string }
  return readFileSync(file, "utf8").split("\n").filter((l) => l.trim()).map((l) => JSON.parse(l) as Old).filter((c) => !c.settled).flatMap((c) => {
    const at = Date.parse(c.when)
    const note: Note = { id: c.id, text: c.said, by: { kind: "person", name: "you" }, at, kind: "edit", place: NOWHERE, marks: [], cuts: [], test: null, project: c.project, run: null, workspace: "desktop", client: null, workflow: null }
    return hear(note, [{ quote: c.said, why: "", lasts: "unclear", same: "", against: "", says: c.said, words: c.said, shared: "", step: `${fileFor(undefined, c.kind)} / Always`, fix: "words", check: "", target: "", touches: "nothing" }], [], { read: [], id: () => `ls-${c.id}` })
  })
}
const save = (ls: Lesson[]) => writeFileSync(LESSONS(), JSON.stringify(ls, null, 2) + "\n")
/** `all` with `some` in place of the ones they are newer versions of */
const merged = (all: Lesson[], some: Lesson[]) => [...all.filter((l) => !some.some((s) => s.id === l.id)), ...some]

/** The places a lesson can go, as note.learn names them: "motion / Camera", each file's sections and Always. */
const places = (sections: Record<string, string[]>) => FILES.flatMap((f) => [...new Set([...(sections[f] ?? []), "Always"])].map((s) => `${f} / ${s}`))

/** What note.learn reads of a correction. */
export function learnInput(c: Correction, had: Lesson[], sections: Record<string, string[]>): NoteLearnIn {
  return {
    note: c.said,
    by: "a person",
    place: `${c.by === "edit" ? "a hand edit" : "a note"} on ${c.item} (${c.kind})${c.part ? `, its ${c.part}` : ""}${c.verb ? `, asking to ${c.verb}` : ""}`,
    steps: places(sections).join("\n"),
    run: "(not recorded)",
    client: "raea's own work (no client)",
    lessons: had.filter((l) => l.status !== "dropped").map((l) => `${l.id} [${l.where.step}] ${l.says}`).join("\n") || "(none)",
    checks: Object.entries(FORMS).map(([form, says]) => `${form} ${says}`).join("\n"),
    functions: "(none)",
  }
}

/** A lesson said twice that nobody has answered yet, as a question to the person. */
export function proposalOf(l: Lesson, kind: string): Proposal | undefined {
  const times = new Set(l.why.map((w) => w.note)).size
  if (l.status !== "heard" || times < 2) return undefined
  const [file, section] = l.where.step.split(" / ")
  const on = [...new Set(l.why.map((w) => w.project))]
  return { lesson: l.id, line: l.says, file: fileFor(file, kind), section: section || "Always", ...(l.check ? { check: l.check } : {}), ask: `You've asked for this ${times} times${on.length > 1 ? ` across ${on.length} projects` : ""}: “${l.says.replace(/\.$/, "")}”. Should it hold for all your work?` }
}

/** Keeps a correction as a note, reads what it teaches, and says when that is worth asking about. */
export async function record(c: Correction): Promise<{ note: Note; proposal?: Proposal }> {
  mkdirSync(TASTE(), { recursive: true })
  const at = Date.now()
  const note: Note = { id: `note-${at.toString(36)}`, text: c.said, by: { kind: "person", name: "you" }, at, kind: "edit", place: { ...NOWHERE, file: c.item }, marks: [], cuts: [], test: null, project: c.project, run: null, workspace: "desktop", client: null, workflow: null }
  appendFileSync(NOTES(), JSON.stringify(note) + "\n")
  const { out } = await ask(noteLearnFn, learnInput(c, lessons(), await sections()), { what: "Learning from your notes" })
  // read again: another correction may have been learned from while this one was read
  const had = lessons()
  let n = 0
  const heard = hear(note, out.items, had, { read: [], id: () => `ls-${at.toString(36)}${n++ || ""}`, checks: validCheck })
  save(merged(had, heard))
  return { note, proposal: heard.map((l) => proposalOf(l, c.kind)).find((p) => p) }
}

/** A check as the model wrote it, kept only when it's a form raea measures with a number: `text-above 62%`. */
export function validCheck(check: unknown): string | undefined {
  if (typeof check !== "string") return undefined
  const m = check.trim().match(/^([a-z-]+)\s+(-?\d+(?:\.\d+)?)\s*(%|s|px|lufs)?$/i)
  return m && m[1].toLowerCase() in FORMS ? `${m[1].toLowerCase()} ${m[2]}${m[3] ? (m[3] === "%" ? "%" : ` ${m[3]}`) : ""}` : undefined
}

/** A taste file as raea reads it (core/brief taste.rs). */
export interface TasteSpec {
  title: string
  note?: string | null
  for?: string | null
  kinds?: string[]
  sections: { heading: string; rules: { text: string; check?: { form: string; value: number } | null }[] }[]
}

const tasteFile = (f: string) => path.join(TASTE(), `${f}.ts`)

/** A taste file's data, checked by raea (`raea spec`); undefined when there's no file yet. */
export async function readTaste(file: string): Promise<TasteSpec | undefined> {
  if (!existsSync(file)) return undefined
  return JSON.parse(await run(process.env.RAEA_BIN ?? "raea", ["spec", file, "--as", "taste"])) as TasteSpec
}

/** Each taste file's section headings, so a rule goes under the topic it belongs to (none before the file is made). */
async function sections(read = readTaste): Promise<Record<string, string[]>> {
  const heads = await Promise.all(FILES.map((f) => read(tasteFile(f)).catch(() => undefined)))
  return Object.fromEntries(FILES.map((f, i) => [f, heads[i]?.sections.map((s) => s.heading) ?? []]))
}

/** A rule added at the end of its section, making the section when it's missing. */
export function addRule(t: TasteSpec, section: string, rule: TasteSpec["sections"][number]["rules"][number]): TasteSpec {
  const at = t.sections.findIndex((s) => s.heading.toLowerCase() === section.toLowerCase())
  const sections = at < 0 ? [...t.sections, { heading: section, rules: [rule] }] : t.sections.map((s, i) => (i === at ? { ...s, rules: [...s.rules, rule] } : s))
  return { ...t, sections }
}

/** A check as validCheck keeps it (`text-above 62%`), as the schema's { form, value }. */
export function checkOf(check: string | undefined): { form: string; value: number } | undefined {
  const m = check?.match(/^([a-z-]+) (-?\d+(?:\.\d+)?)/)
  return m ? { form: m[1], value: Number(m[2]) } : undefined
}

/** The person's answer: accepted (in raea's words or their own), the lesson goes live as a rule with its check and the
 *  notes it came from (what the file keeps `about` it, rules-file.ts); declined, it is dropped. Returns the file written,
 *  when one was. */
export async function settle(p: Proposal, accept: boolean, line = p.line, read = readTaste): Promise<{ file?: string; check?: string }> {
  const all = lessons(), at = Date.now(), l = all.find((x) => x.id === p.lesson)
  if (l) save(merged(all, [make({ ...l, says: line, words: line }, accept ? { do: "live", why: "you said it should hold for all your work" } : { do: "drop", why: "you said it isn't a standing rule" }, at)]))
  if (!accept) return {}
  const file = tasteFile(p.file)
  const check = validCheck(p.check)
  const now = (await read(file)) ?? { title: `Taste: ${p.file}`, sections: [] }
  const src = existsSync(file) ? readFileSync(file, "utf8") : ""
  const about = { ...aboutOf(src), [line]: { from: l?.why.map((w) => w.note) ?? [], added: new Date(at).toISOString().slice(0, 10), kept: true } }
  writeFileSync(file, rulesModule(addRule(now, p.section, { text: line, check: checkOf(check) }), about, headerOf(src)))
  console.log(`[taste] ${path.basename(file)}: ${line}${check ? ` (check: ${check})` : ""}`)
  return { file, check }
}
