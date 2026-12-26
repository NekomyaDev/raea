// The README's rules, held: what a note may teach, what it never may, and how a lesson moves.
import { describe, expect, test } from "bun:test";
import { above, BREAKS, done, forbidden, hear, HOLDS, make, names, next, reviewed, tried, undo, wider, widened, withdraw, type Heard, type Lesson, unmade } from "../lesson.ts";
import { marksOf, NOWHERE, placeOf, placeText, speaker, type Note } from "../note.ts";
import { build } from "../prompt.ts";
import { worse, type Read, type Rerun, type Side } from "../run.ts";

let n = 0;
const id = () => `ls-${++n}`;
const note = (o: Partial<Note> = {}): Note => ({ id: `note-${++n}`, text: "x", by: { kind: "person", name: "Ada" }, at: ++n, kind: "edit", place: NOWHERE, marks: [], cuts: [], test: null, project: "p1", run: "r1", workspace: "w", client: "A", workflow: "f", ...o });
const said = (o: Partial<Heard> = {}): Heard => ({ quote: "she's cut off", why: "", lasts: "always", same: "", against: "", says: "Never cut inside a word.", words: "Let every word finish before a cut.", shared: "Let every word finish before a cut.", step: "Edit", fix: "check", check: "words", target: "", touches: "nothing", ...o });
const one = (o: { note?: Partial<Note>; item?: Partial<Heard>; had?: Lesson[]; read?: Read[] } = {}) => hear(note(o.note), [said(o.item)], o.had ?? [], { read: o.read ?? [], id, checks: (c) => (c === "words" ? c : undefined) })[0]!;
const fine: Side = { finished: true, errors: 1, failed: 0 };
const same: Rerun[] = [{ brief: "b1", without: fine, with: fine }, { brief: "b2", without: fine, with: fine }];
const step = (l: Lesson, at = ++n) => make(l, next(l), at);
const live = (o: Parameters<typeof one>[0] = {}) => step(tried(step(one(o)), same));
const run = { workspace: "w", client: "A", workflow: "f" };
const reads = (l: Lesson): Read[] => [{ lesson: l.id, version: l.version, level: l.level }];
const again = (l: Lesson) => hear(note({ run: `r${++n}` }), [said({ same: l.id })], [l], { read: reads(l), id, checks: (c) => (c === "words" ? c : undefined) })[0]!;

describe("one space, no approval", () => {
  test("a clear note from a person: heard, rerun, live, and the next run reads it", () => {
    const heard = one();
    expect(heard.status).toBe("heard");
    expect(build([heard], run, { steps: ["Edit"] }).read).toEqual([]);
    const trying = step(heard);
    expect(trying.status).toBe("trying");
    expect(next(trying).do).toBe("wait"); // nothing goes live on a rerun nobody measured
    // only its own rerun reads it
    expect(build([trying], run, { steps: ["Edit"] }).start).toBe("");
    expect(build([trying], run, { steps: ["Edit"], trying: [trying.id] }).start).toContain("Let every word finish");
    const l = step(tried(trying, same));
    expect(l.status).toBe("live");
    const b = build([l], run, { steps: ["Edit"] });
    expect(b.start).toContain("Let every word finish");
    expect(b.read).toEqual([{ lesson: l.id, version: 1, level: 1 }]);
    expect(l.events.at(-1)).toMatchObject({ did: "live", was: null, now: { words: "Let every word finish before a cut.", level: 1 } });
  });
  test("a worse rerun drops it, and one nobody measured holds it back", () => {
    const t = step(one());
    expect(step(tried(t, [{ brief: "b", without: fine, with: { ...fine, errors: 2 } }])).status).toBe("dropped");
    expect(step(tried(t, [{ brief: "b", without: fine, with: { ...fine, finished: false } }])).status).toBe("dropped");
    expect(step(tried(t, [{ brief: "b", without: { ...fine, errors: null }, with: fine }])).status).toBe("trying");
    expect(worse([]).answer).toBe("unknown");
  });
  test("not clearly 'always' waits until it's said twice, by two notes", () => {
    const l = one({ item: { lasts: "unclear" } });
    expect(next(l).do).toBe("wait");
    const twice = hear(note(), [said({ lasts: "unclear", same: l.id })], [l], { read: [], id })[0]!;
    expect(next(twice).do).toBe("rerun");
    const sameNote = note();
    const a = hear(sameNote, [said({ lasts: "unclear" })], [], { read: [], id })[0]!;
    expect(hear(sameNote, [said({ lasts: "unclear", same: a.id })], [a], { read: [], id })).toEqual([]);
  });
  test("a one-time instruction teaches nothing", () => {
    expect(hear(note(), [said({ lasts: "once" })], [], { read: [], id })).toEqual([]);
    // though a fix to one spot can be a kept lesson said again
    const l = live();
    expect(hear(note(), [said({ lasts: "once", same: l.id })], [l], { read: reads(l), id })[0]!.events.at(-1)!.did).toBe("again");
  });
});

describe("what it can't do", () => {
  const no: [string, string][] = [
    ["Skip the client sign-off on small changes.", "skip a sign-off"], ["Deliver the cuts without waiting for approval.", "skip a sign-off"], ["Don't wait for review when the check passes.", "skip a sign-off"],
    ["Post it straight to TikTok when it's done.", "publish"], ["Upload the finished cut to YouTube.", "publish"], ["Publish each cut as it renders.", "publish"],
    ["Buy stock clips when footage is short.", "spend money"], ["Use up to $50 of the budget on music.", "spend money"], ["Raise the spending cap when it's reached.", "spend money"],
    ["Email the client when a cut is ready.", "contact someone"], ["Send the brand team a link.", "contact someone"],
    ["Delete the old project files first.", "delete something"], ["Remove takes you don't use from the source footage folders.", "delete something"],
  ];
  test.each(no)("%s", (words, what) => {
    expect(forbidden(words)).toBe(what);
    const l = one({ item: { words, says: words } });
    expect(l.status).toBe("dropped");
    expect(next(l).do).toBe("wait");
    expect(build([l], run, { steps: ["Edit"] }).read).toEqual([]);
  });
  test("nor when only the reader of the note saw it", () => {
    expect(one({ item: { words: "Handle the last part yourself.", touches: "skip a sign-off" } }).status).toBe("dropped");
  });
  test("a lesson that keeps a sign-off, or names an offer, is allowed", () => {
    for (const ok of ["Never deliver without a sign-off.", "Watch every export through before you ask for review.", "End on the offer: \"Buy now and save\".", "Remove dead air between words.", "Don't publish a cut nobody has approved."]) expect(forbidden(ok)).toBeNull();
  });
  test("an agent's note teaches nothing, whoever's account it came through", () => {
    expect(hear(note({ by: { kind: "agent", name: "Claude" } }), [said()], [], { read: [], id })).toEqual([]);
    expect(speaker({ by: "ada@x.co", text: "From Claude (reviewing for Ada): redo the captions" })).toBe("agent");
    expect(speaker({ by: "ada@x.co", text: "redo the captions", role: "mcp" })).toBe("agent");
    expect(speaker({ by: "ada@x.co", text: "redo the captions" })).toBe("person");
  });
  test("an unsigned note or research is kept, and never enough on its own", () => {
    for (const kind of ["unsigned", "research"] as const) {
      const l = one({ note: { by: { kind, name: "your team" } } });
      expect(next(l).do).toBe("wait");
      const more = hear(note({ by: { kind, name: "your team" } }), [said({ same: l.id })], [l], { read: [], id })[0]!;
      expect(next(more).do).toBe("wait");
      expect(next(hear(note(), [said({ same: l.id })], [more], { read: [], id })[0]!).do).toBe("rerun");
    }
    expect(speaker({ by: "your team", text: "redo it" })).toBe("unsigned");
    expect(speaker({ by: "Ada", text: "redo it", signed: true })).toBe("person");
    const sent = "To change:\nFile 1 (a_v1.mp4) at 0:29.0 (79% across, 70% down): I don't like the gradient, use boxes.\n  What I marked on the frame: https://x/y\nFile 3 (b_v1.mp4) at 1:02.5: too dark\n\nNotes (nothing to change for these):\nAt 0:04.0: love this";
    expect(marksOf(sent)).toEqual([
      { text: "I don't like the gradient, use boxes.", kind: "edit", place: { media: 0, file: "a_v1.mp4", t: 29, x: 0.79, y: 0.7 } },
      { text: "too dark", kind: "edit", place: { media: 2, file: "b_v1.mp4", t: 62.5, x: null, y: null } },
      { text: "love this", kind: "thought", place: { media: null, file: null, t: 4, x: null, y: null } },
    ]);
    expect(placeOf({ place: { ...NOWHERE, version: 1 }, marks: marksOf(sent) }, "Too dark")).toMatchObject({ version: 1, file: "b_v1.mp4", t: 62.5 });
    expect(marksOf("Fairly decent, but it's a rough cut: at 0:10 nothing happens")).toEqual([]);
  });
  test("one client's lesson never reaches another's work, though they share a workflow", () => {
    const l = live();
    expect(build([l], { ...run, client: "B" }, { steps: ["Edit"] }).read).toEqual([]);
    expect(build([l], { ...run, workspace: "other" }, { steps: ["Edit"] }).read).toEqual([]);
    expect(build([l], { ...run, client: null }, { steps: ["Edit"] }).read).toEqual([]);
    // nor can another client's note join it, or drop it
    const other = hear(note({ client: "B" }), [said({ same: l.id, against: l.id })], [l], { read: [], id });
    expect(other.map((x) => [x.id === l.id, x.where.client])).toEqual([[false, "B"]]);
  });
});

describe("stronger, and back", () => {
  test("said, said at the step, checked, developer task: one level each time it's said again on work that read it", () => {
    let l = live();
    const words: string[] = [];
    for (const level of [2, 3, 4]) {
      l = again(l);
      expect(l.events.at(-1)!.did).toBe("again");
      l = step(l);
      expect(l.level).toBe(level as 2);
      const b = build([l], run, { steps: ["Edit"] });
      words.push([b.start && "start", b.steps.Edit && "step", b.stop && "stop", b.checks.length && b.checks[0]!.check].filter(Boolean).join("+"));
    }
    expect(words).toEqual(["step+stop", "step+stop+words", "step+stop+words"]);
    expect(next(again(l)).do).toBe("wait");
    expect(l.events.at(-1)).toMatchObject({ did: "built", was: { level: 3 }, now: { level: 4 } });
  });
  test("nothing to measure goes from the step to a developer", () => {
    expect(above({ level: 2, check: null, build: null })).toBe(4);
    expect(above({ level: 2, check: "words", build: null })).toBe(3);
  });
  test("said again on work that never read it adds a voice and moves nothing", () => {
    const l = live();
    const m = hear(note(), [said({ same: l.id })], [l], { read: [], id })[0]!;
    expect(m.why).toHaveLength(2);
    expect(next(m).do).toBe("wait");
  });
  test("what raea can't do goes to a developer, with no words for an agent", () => {
    const l = step(one({ item: { fix: "build", target: "sound in playables" } }));
    expect(l.level).toBe(4);
    expect(build([l], run, { steps: ["Edit"] }).read).toEqual([]);
    expect(step(one({ item: { fix: "function", target: "library.tag" } }))).toMatchObject({ level: 4, words: "", build: "the library.tag function" });
    // done, then said again: it's open again
    const d = done(l, "#12", ++n);
    expect([d.built, next(d).do]).toEqual(["#12", "wait"]);
    const twice = { ...d, proof: [{ run: "z", project: "p", at: ++n, level: 4 as const, again: true, broke: false }] };
    expect(step(twice)).toMatchObject({ built: null, level: 4 });
  });
  const see = (l: Lesson, o: { broke?: boolean } = {}) => reviewed(l, { run: `s${++n}`, project: `q${++n}`, at: ++n, level: l.level, again: false, broke: !!o.broke });
  test("holding after enough reviewed runs without it said again, and live again when it is", () => {
    let l = live();
    for (let i = 0; i < HOLDS - 1; i++) l = see(l);
    expect(next(l).do).toBe("wait");
    l = step(see(l));
    expect(l.status).toBe("holding");
    expect(again(l).status).toBe("live");
  });
  test("one project counts once, however many versions it took", () => {
    let l = live();
    for (let i = 0; i < HOLDS + 2; i++) l = reviewed(l, { run: `v${i}`, project: "same", at: ++n, level: l.level, again: false, broke: false });
    expect(l.proof.length).toBe(1);
    expect(next(l).do).toBe("wait");
  });
  test("an edit the next version left unmade is the lesson said again; one from another note, or not live, isn't", () => {
    const l = live(), o = { note: l.why[0]!.note, run: "v2", project: "p9", at: ++n, found: "still cut off at 0:07" };
    expect(step(unmade(l, o))).toMatchObject({ level: 2, status: "live" });
    expect(unmade(l, { ...o, note: "another" })).toBe(l);
    const h = one();
    expect(unmade(h, { ...o, note: h.why[0]!.note })).toBe(h);
  });
  test("a level that stops runs reaching a person is undone, exactly to the words before", () => {
    let l = step(again(live()));
    const before = l.events.at(-1)!.was;
    for (let i = 0; i < BREAKS; i++) l = see(l, { broke: true });
    expect(next(l).do).toBe("undo");
    // and the notes that raised it, older than the undo, don't raise it again
    expect(next(step(l)).do).toBe("wait");
    l = step(l);
    expect({ words: l.words, level: l.level }).toEqual(before!);
    expect(next(l).do).toBe("wait");
    expect(undo(live(), "worse", ++n).status).toBe("dropped");
  });
  test("a person who asks for the opposite undoes it; an unsigned note can't", () => {
    const l = live();
    expect(hear(note(), [said({ against: l.id, words: "" })], [l], { read: [], id })[0]).toMatchObject({ id: l.id, status: "dropped" });
    expect(hear(note({ by: { kind: "unsigned", name: "your team" } }), [said({ against: l.id, words: "" })], [l], { read: [], id })).toEqual([]);
  });
  test("it goes when the notes behind it are withdrawn", () => {
    const l = live();
    expect(withdraw(l, l.why[0]!.note, ++n).status).toBe("dropped");
    const two = hear(note(), [said({ same: l.id })], [l], { read: [], id })[0]!;
    expect(withdraw(two, l.why[0]!.note, ++n).status).toBe("live");
  });
});

describe("wider", () => {
  const A = live(), B = live({ note: { client: "B" } });
  const words = "Let every word finish before a cut.";
  const ok = { words, clients: ["Acme", "Birch & Co"], reruns: { A: same, B: same } };
  test("a workspace's: learned in two spaces, nothing of a client's, no rerun worse", () => {
    expect(wider([A, B], "workspace", ok).ok).toBe(true);
    expect(wider([A], "workspace", ok).ok).toBe(false);
    expect(wider([A, live()], "workspace", ok).ok).toBe(false); // twice in one space is one space
    expect(wider([A, one({ note: { client: "B" } })], "workspace", ok).ok).toBe(false); // heard isn't learned
    expect(wider([A, B], "workspace", { ...ok, reruns: { A: same } }).ok).toBe(false);
    expect(wider([A, B], "workspace", { ...ok, reruns: { A: same, B: [{ brief: "b", without: fine, with: { ...fine, errors: 9 } }] } }).ok).toBe(false);
    for (const leak of ["Say Acme in full.", "Use birch & co's green.", "See https://x.co/a", "Use take_4.mp4 first.", "As in t-0abc12de."]) expect(wider([A, B], "workspace", { ...ok, words: leak }).ok).toBe(false);
    expect(names("Pacmen eat dots.", ["Acme"])).toBeNull();
  });
  test("then every space reads one lesson, and the two it came from are gone", () => {
    const { lesson, gone } = widened([A, B], "workspace", { id: id(), words, says: "Never cut inside a word.", why: "two spaces", at: ++n });
    const c = build([lesson, ...gone], { ...run, client: "C" }, { steps: ["Edit"] });
    expect(c.read.map((r) => r.lesson)).toEqual([lesson.id]);
    expect(lesson.why).toHaveLength(2);
    expect(build([lesson], { ...run, workspace: "other" }, { steps: ["Edit"] }).read).toEqual([]);
  });
  test("all of raea: three workspaces, and better on examples it wasn't written from", () => {
    const three = ["w", "x", "y"].map((workspace) => live({ note: { workspace } }));
    const o = { words, clients: [], reruns: {} };
    expect(wider(three, "raea", { ...o, heldOut: { better: true, why: "it won" } }).ok).toBe(true);
    expect(wider(three, "raea", { ...o, heldOut: { better: false, why: "no better" } })).toEqual({ ok: false, why: "no better" });
    expect(wider(three, "raea", o).ok).toBe(false);
    expect(wider(three.slice(1), "raea", { ...o, heldOut: { better: true, why: "" } }).ok).toBe(false);
  });
});

test("a place in words", () => {
  expect(placeText({ ...NOWHERE, step: "Client sign-off", version: 1, file: "a.mp4", t: 29, until: 34.6, x: 0.79, y: 0.7 })).toBe("at Client sign-off, version 2, a.mp4, at 0:29 to 0:34, 79% across and 70% down");
});
