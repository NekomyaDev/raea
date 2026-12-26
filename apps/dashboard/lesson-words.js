// What a lesson's state is called on the page (space-lessons.js), from GET /v1/lessons's own fields (pretty-please/lesson.ts).
// A status always says what happens next, so nobody has to know how the learning works to read it.
const many = (n, one, more = one + "s") => `${n} ${n === 1 ? one : more}`

/** which part of the page it's in: learned, being tried, with a developer, only heard, or gone */
export const part = (l) => l.status === "dropped" ? "dropped" : l.status === "heard" ? "heard" : l.status === "trying" ? "trying" : l.level === 4 && !l.built ? "build" : "learned"
/** the times a person said it */
export const times = (l) => [...new Map(l.why.filter((w) => w.by.kind !== "agent").map((w) => [w.note, w])).values()]
/** the reviewed projects that read it as it is now, and how many of those had to say it again */
export const since = (l) => l.proof.filter((p) => p.at > l.changed && p.level === l.level && !p.broke)

const gone = (l) => {
  const why = l.events.at(-1)?.why ?? ""
  return /worse/.test(why) ? "Dropped: it made earlier briefs worse" : /can't teach/.test(why) ? "Never learned: a person decides that each time"
    : /opposite/.test(why) ? "Dropped: someone asked for the opposite" : /withdrawn/.test(why) ? "Dropped: the notes were taken back"
      : /took it back/.test(why) ? "Taken back" : /workspace/.test(why) ? "Now learned for every space" : /never reached/.test(why) ? "Undone: work stopped finishing with it" : "Dropped"
}
export function status(l) {
  if (l.status === "dropped") return gone(l)
  if (l.status === "heard") return l.next.do !== "wait" ? "Next to be tried" : times(l).some((w) => w.by.kind === "person") ? "Waiting to hear it once more" : "Waiting for someone to sign it"
  if (l.status === "trying") {
    if (!l.trying) return "Couldn't be compared yet. It will be tried again"
    return `Trying it on ${many(l.trying.runs / 2, "earlier brief")}, ${l.trying.ended} of ${l.trying.runs} runs done`
  }
  const n = since(l).length, quiet = n && !since(l).some((p) => p.again) ? `, not said again in ${many(n, "project")}` : ""
  if (l.level === 4) return l.built ? "Built into raea" + quiet : `Asked for ${new Date(l.changed).toLocaleDateString([], { month: "short", day: "numeric" })}`
  return ["", "In every new project", "In every new project, and again at its step", "Checked before anyone sees the work"][l.level] + quiet
}

/** One line for each thing that happened to it, oldest first; `words` where what an agent reads changed, before and after
 *  (an event's was and now are null while no agent reads it) */
export const story = (l) => l.events.map((e) => ({
  at: e.at,
  says: {
    heard: "Heard", said: "Said again", trying: "Tried on earlier briefs, with it and without it",
    live: "Went live. The tries with it were no worse", again: "Had to be said again", holding: "Holding. Nobody has had to say it since",
    stronger: e.now?.level === 3 ? "Made stronger: raea checks it before anyone sees the work" : "Made stronger: said at its step, and again before the work is shown",
    wider: "Now for the whole workspace", undone: /took it back/.test(e.why) ? "Taken back" : "Undone",
    dropped: gone({ events: [e] }), built: /^Done in/.test(e.why) ? "Built into raea" : "Given to a developer",
  }[e.did] ?? e.did,
  words: (e.was?.words ?? "") === (e.now?.words ?? "") ? null : { was: e.was?.words ?? "", now: e.now?.words ?? "" },
}))
