// A run: one piece of work, and exactly which prompts it read. A lesson's proof is made of runs, so a run says which
// lessons were in front of it, at which version and strength, and never only how many.

/** One lesson as a run read it. */
export interface Read {
  lesson: string
  version: number
  level: number
}
export interface Run {
  id: string
  project: string
  workspace: string
  client: string | null
  workflow: string | null
  read: Read[]
  at: number
}
/** One saved brief run with the lesson and without it. `null` is something nobody measured: never the same as fine. */
export interface Side {
  /** it got to where a person would look at it */
  finished: boolean
  errors: number | null
  failed: number | null
}
export interface Rerun {
  brief: string
  without: Side
  with: Side
}

/** Whether the lesson made the reruns worse. `unknown` when either side wasn't measured or nothing was rerun, which
 *  holds a lesson back as "worse" does. */
export function worse(rows: Rerun[]): { answer: "no" | "yes" | "unknown"; why: string } {
  if (!rows.length) return { answer: "unknown", why: "nothing has been rerun" }
  for (const r of rows) {
    if (!r.without.finished) return { answer: "unknown", why: `${r.brief} didn't finish without the lesson, so there is nothing to compare` }
    if (!r.with.finished) return { answer: "yes", why: `${r.brief} didn't finish with the lesson` }
    for (const k of ["errors", "failed"] as const) if (r.with[k] === null || r.without[k] === null) return { answer: "unknown", why: `${r.brief} has no ${k === "errors" ? "raea check" : "run audit"} on one side` }
  }
  const sum = (side: "with" | "without", k: "errors" | "failed") => rows.reduce((t, r) => t + (r[side][k] ?? 0), 0)
  const e = [sum("without", "errors"), sum("with", "errors")], f = [sum("without", "failed"), sum("with", "failed")]
  const said = `errors ${e[0]} to ${e[1]}, failed audits ${f[0]} to ${f[1]}, over ${rows.length} brief${rows.length === 1 ? "" : "s"}`
  return { answer: e[1] > e[0] || f[1] > f[0] ? "yes" : "no", why: said }
}
