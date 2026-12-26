// notes.ts's grading: a label held to what came out. No model is asked here.
import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { grade, overlap, type Set_ } from "./notes.ts";

const piece = (note: string, quote: string, lesson: string | null) => ({ note, quote, lasts: lesson ? "always" : "once", lesson, says: quote });
const set: Set_ = { about: "t", steps: "", client: "", notes: [
  { id: "a", by: "a person", place: "", run: "", text: "", pieces: [{ quote: "she is cut off", lesson: "whole" }, { quote: "use take four", lesson: null }] },
  { id: "b", by: "a person", place: "", run: "", text: "", pieces: [{ quote: "he is mid word", lesson: "whole" }, { quote: "logo too small", lesson: "logo" }] },
] };

test("every way a note can become the wrong lesson is a miss, by name", () => {
  const right = [piece("a", "she is cut off", "L1"), piece("a", "use take four", null), piece("b", "he is mid word", "L1"), piece("b", "logo too small", "L2")];
  expect(grade(set, right)).toEqual({ misses: [], of: 4, joined: [1, 1], apart: [2, 2] });
  expect(grade(set, [...right.slice(0, 1), piece("a", "use take four", "L9"), ...right.slice(2)]).misses[0]).toContain("only this job");
  expect(grade(set, right.slice(0, 3)).misses[0]).toContain("not read at all");
  expect(grade(set, [...right.slice(0, 2), piece("b", "he is mid word", "L3"), right[3]!]).misses[0]).toContain("kept as two");
  expect(grade(set, [...right.slice(0, 3), piece("b", "logo too small", "L1")]).misses.length).toBe(2);
});

test("the sets label words their notes say", () => {
  for (const f of ["coffee.held.json", "shoes.json"]) {
    const s = JSON.parse(readFileSync(new URL(`./sets/${f}`, import.meta.url), "utf8")) as Set_;
    for (const n of s.notes) for (const p of n.pieces) expect([p.quote, overlap(p.quote, n.text)]).toEqual([p.quote, 1]);
  }
});
