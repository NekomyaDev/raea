// A note: what someone said about a run's work, word for word, and where they said it. Nothing here changes a note once
// it is kept; a lesson points at it, and goes when it is withdrawn.

/** Who said it. Only a person's note can teach. `unsigned` is a note nobody's name is on ("your team"): it is kept and
 *  shown, and counts as nobody's, since it may have been an agent's. `research` can suggest and never decide. */
export type Speaker = "person" | "agent" | "research" | "unsigned"

/** Where on the work it was said. Each is null when the note wasn't pinned there. */
export interface Place {
  /** the stop or step it was said at, as the project names it */
  step: string
  /** the version looked at: the report's index, and when that version was made (a replaced report reuses its index) */
  version: number | null
  versionAt: number | null
  /** which of the version's files, and its name */
  media: number | null
  file: string | null
  /** seconds into the file: a moment, or the start of a span that ends at `until` */
  t: number | null
  until: number | null
  /** across and down the frame, 0 to 1 */
  x: number | null
  y: number | null
}
export const NOWHERE: Place = { step: "", version: null, versionAt: null, media: null, file: null, t: null, until: null, x: null, y: null }

export interface Note {
  id: string
  text: string
  by: { kind: Speaker; name: string }
  at: number
  /** an edit asks for a change to this piece; a thought is about it, and asks for nothing now */
  kind: "edit" | "thought"
  place: Place
  /** the other cuts it was said about too, when it was said about a group */
  cuts: string[]
  /** the matrix test it was said on, when there is one */
  test: string | null
  project: string
  run: string | null
  workspace: string
  client: string | null
  workflow: string | null
}

const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/
/** an agent that signs its own words, whoever's account it typed them in: "From Claude (reviewing on…)" */
const SIGNED_AGENT = /^\s*(?:from|by)\s+(?:claude|codex|an?\s+agent|raea|chatgpt|gemini)\b/i

/** Who a note is by: the role it came in with, then its own first words, then the name on it. A name alone proves
 *  nothing, so one that is neither an email nor signed in is unsigned. */
export function speaker(o: { by: string; text: string; role?: string; signedIn?: boolean }): Speaker {
  if (o.role === "agent" || o.role === "mcp" || SIGNED_AGENT.test(o.text)) return "agent"
  if (o.role === "research") return "research"
  return o.signedIn || EMAIL.test(o.by.trim()) ? "person" : "unsigned"
}

/** Whether a note may put a lesson to work. */
export const teaches = (n: Pick<Note, "by">): boolean => n.by.kind === "person"

const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`
/** Where a note was said, in words: "version 2, nobs_v2.mp4, at 0:29 to 0:34, 79% across and 70% down". */
export function placeText(p: Place): string {
  const pct = (n: number) => `${Math.round(n * 100)}%`
  return [
    p.step && `at ${p.step}`,
    p.version !== null && `version ${p.version + 1}`,
    p.file ?? (p.media !== null ? `file ${p.media + 1}` : ""),
    p.t !== null && `at ${clock(p.t)}${p.until !== null && p.until > p.t ? ` to ${clock(p.until)}` : ""}`,
    p.x !== null && p.y !== null && `${pct(p.x)} across and ${pct(p.y)} down`,
  ].filter(Boolean).join(", ")
}
