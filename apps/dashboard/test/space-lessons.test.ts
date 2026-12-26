import { workspacePath } from "../workspace-path.js"
import { expect, test } from "bun:test"
import { part, since, status, story, times } from "../lesson-words.js"

const why = (note: string, kind = "person") => ({ note, quote: "cut off", at: 1, by: { kind, name: "ana@studio.test" }, project: "t-1", always: true })
const lesson = (o: object = {}) => ({ id: "ls_1", says: "Let words finish.", status: "live", level: 1, built: null, changed: 10, why: [why("n1")], proof: [], events: [], next: { do: "wait", why: "it's live" }, trying: null, ...o })
const seen = (project: string, at: number, more = {}) => ({ project, at, level: 1, again: false, broke: false, ...more })

test("a lesson's status says what happens next, in words anyone reads", () => {
  expect(status(lesson())).toBe("In every new project")
  expect(status(lesson({ proof: [seen("a", 11), seen("b", 12), seen("c", 5), seen("d", 13, { broke: true })] }))).toBe("In every new project, not said again in 2 projects")
  expect(status(lesson({ proof: [seen("a", 11, { again: true })] }))).toBe("In every new project")
  expect(status(lesson({ status: "trying", trying: { runs: 4, ended: 1 } }))).toBe("Trying it on 2 earlier briefs, 1 of 4 runs done")
  expect(status(lesson({ status: "heard" }))).toBe("Waiting to hear it once more")
  expect(status(lesson({ status: "heard", why: [why("n1", "unsigned")] }))).toBe("Waiting for someone to sign it")
  expect(status(lesson({ level: 4 }))).toStartWith("Asked for ")
  expect(status(lesson({ status: "dropped", events: [{ why: "the rerun was worse: errors 0 to 3" }] }))).toBe("Dropped: it made earlier briefs worse")
})
test("each part of the page is one state, and a note counts once however many pieces it had", () => {
  expect(["dropped", "heard", "trying", "live", "holding"].map((s) => part(lesson({ status: s })))).toEqual(["dropped", "heard", "trying", "learned", "learned"])
  expect([part(lesson({ level: 4 })), part(lesson({ level: 4, built: "PR 1" }))]).toEqual(["build", "learned"])
  expect(times(lesson({ why: [why("n1"), why("n1"), why("n2"), why("n3", "agent")] })).length).toBe(2)
  expect(since(lesson({ proof: [seen("a", 11), seen("b", 9)] })).length).toBe(1)
})
test("the exact words show only where what an agent reads changed", () => {
  const l = lesson({ events: [
    { at: 1, did: "heard", why: "", was: null, now: null }, { at: 2, did: "live", why: "", was: null, now: { words: "Let words finish.", level: 1 } },
    { at: 3, did: "stronger", why: "", was: { words: "Let words finish.", level: 1 }, now: { words: "Let words finish.", level: 2 } }, { at: 4, did: "dropped", why: "worse", was: { words: "Let words finish.", level: 2 }, now: null },
  ] })
  expect(story(l).map((e) => e.words)).toEqual([null, { was: "", now: "Let words finish." }, null, { was: "Let words finish.", now: "" }])
})

test("a space's lessons and one lesson each keep their own address; anything else after a space doesn't", () => {
  expect(workspacePath("#/spaces/bd-1~learned")).toBe("spaces/bd-1~learned")
  expect(workspacePath("#/spaces/bd-1~learned~ls_2")).toBe("spaces/bd-1~learned~ls_2")
  expect(workspacePath("#/spaces/bd-1~t-1~ls_2")).toBe("spaces")
})
