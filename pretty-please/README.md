# Pretty Please: how raea learns

Someone says what's wrong once, raea changes what its agents read, and nobody has to say it again. Nobody manages it:
people write review notes, and that is the whole interface.

It is four things in a loop. There is no fifth; anything else is one of these, or a detail of one.

| | What it is | File |
|---|---|---|
| **Prompt** | any text an agent reads before or while it works | `prompt.ts` |
| **Run** | one piece of work, and exactly which prompts it read | `run.ts` |
| **Note** | what someone said about that work, word for word, and where they said it | `note.ts` |
| **Lesson** | one plain sentence learned from notes, and the change it made | `lesson.ts` |

A note teaches a lesson, the lesson changes a prompt, the next run reads the prompt, and someone looks at the run.

The files are pure functions: no storage, no model calls, no clock. raea cloud (raea-platform,
`harness/lessons.ts`) and the raea app (`apps/app/host/taste.ts`) keep the notes and lessons and ask the one model call,
`note.learn` (`zoo/fns/note.learn`). This repo is public: nobody's notes or lessons are ever in it.

## What each thing you may know it by is here

| You'd call it | It is | How it learns |
|---|---|---|
| a skill | a prompt | a lesson adds to what's read with it |
| a workflow | prompts in order, one a step | a lesson lands on the step it's about |
| a tool | code, with a prompt describing it | a lesson can fix the description; what the tool can't do is a developer's task |
| an agent | a model and the prompts it's given | it's better when they are |
| memory | the notes and lessons kept | nothing else to manage |
| a space, a workspace | where a lesson applies | it starts in one space and earns its way wider |
| research, a swipe graph | notes from research | they can suggest a lesson, never decide one; a person's note always wins |
| a check, an eval, a rerun | proof | they decide whether a lesson stays |

## A note

It keeps the exact words, and: who said it (a person, an agent, research, or nobody signed it), the stop and the version,
which file, the moment or span, the place in the frame, whether it asks for an edit or is a thought, the other cuts it
was said about, and the matrix test it was said on, when there is one. Nothing changes a note once it is kept.

When the next version arrives, `edit.made` (`zoo/fns/edit.made`) looks at both and says whether each thing asked for was
done. That is kept beside the note.

Only a person's note teaches. An agent's teaches nothing, whoever's account it came through. One nobody signed ("your
team") is kept and shown, and waits for a person to say the same.

## A lesson

It carries what it says, why (the notes behind it), where it applies, and its proof (each reviewed run that read it, and
whether it had to be said again). Its `events` hold every move with the exact words an agent read before and after.

`note.learn` reads a note a piece at a time and says how long each piece lasts:

- **once**: about this piece of work only (which file, how many cuts are owed, what this approval covers). It teaches nothing.
- **always**: any later work could meet it again.
- **unclear**: it waits until it has been said twice.

A piece that says what a kept lesson says joins it. The same means an agent that followed the lesson fully would not have
earned the note; the same topic isn't enough.

| Status | What it means |
|---|---|
| heard | someone said it; no run reads it yet |
| trying | it's being rerun on old briefs, with it and without it |
| live | every new run it applies to reads it |
| holding | 5 reviewed runs in a row since it last changed, and nobody had to say it again |
| dropped | no run reads it; its last event says why |

## Where it applies, and what that takes

It does all of this without asking.

| Where | What it takes |
|---|---|
| this piece of work | nothing: the edit is made, and it isn't a lesson |
| one space | one clear note from a person, and a rerun on old briefs that is no worse |
| the workspace | the same lesson learned separately in two of its spaces, with nothing of a client's in its words, and no space's rerun worse |
| all of raea | it holds in three workspaces, and beats the present prompt on examples it wasn't written from. It arrives as a pull request |

**A space is one client's work in one workflow.** Several spaces often share a workflow, so a lesson is never written into
one: it is kept beside it, and joins what a run reads only when the run's client and workflow are the note's. Where a
workspace has clients, a note on work that names none is heard and never tried: it could be about any of them.

A rerun pays for nothing: every paid tool in it is refused, on both sides alike.

**No worse** means every rerun got to where a person would look, with no more raea check errors and no more failed run
audits than without the lesson. Something nobody measured is unknown, and unknown holds a lesson back. Lessons one note
teaches are tried together; when that is worse, they are tried in halves until the one to blame is alone.

The app has no old briefs to rerun, so there a lesson said twice is put to the person as a question instead.

## When words don't work

Each time it has to be said again, on work that had read it, a lesson moves up one level. An edit the next version left
unmade counts as said again: the run had the note itself in front of it.

| Level | What changes | Good for |
|---|---|---|
| 1. Said | a sentence with the job | taste |
| 2. Said at the step | the same sentence in the step it's about, and again as the agent is about to show its work | habits |
| 3. Checked | raea measures it, and the work goes back before a person sees it | what a machine can measure |
| 4. Developer task | a developer gets it with every note attached | what raea can't do yet |

A lesson nothing can measure goes from 2 to 4. One raea has no way to do starts at 4, with no words for an agent.

It is undone, back to the exact words before, when two runs since its last change never reached a person. It is dropped
when a person asks for the opposite, when its rerun is worse, or when the notes behind it are withdrawn.

## What it never teaches

To spend money, publish, contact anyone, delete anything, or skip a sign-off. A person decides those each time. Three
things hold it: `note.learn` says what a piece touches, `forbidden()` reads the words itself, and a lesson is only ever
words and a measure, so the stops and refusals in code are out of its reach. A refused lesson is kept as dropped, with
why.

## The slow loop

`optimize/` improves the prompts every space shares, offline, where there are enough examples: GEPA rewrites a zoo
function's prompt, scores it, reads what went wrong and tries again, and a candidate is adopted only when it wins on
examples it never saw. Real lessons are its examples: what a person's note proves about an answer is an eval row. One
space's few notes are never enough for it. Its README says how to run it.

## What it's built on

- **Pipkin** (Shane's experiments on what a piece of feedback proves) is the rules of evidence: keep the exact words,
  silence isn't approval, unknown isn't no, twice before a guess becomes a rule, and a lesson goes when its reason does.
- **GEPA** is the slow loop. **DSPy** is kept as an idea: lessons are the source, prompts are built from them.
- **BAML**'s typed prompts are what `zoo/fns` already is. **JEPA** learns to understand video, not to improve prompts, so
  it isn't in the loop.
- Rules only written down were followed 55% of the time and checked ones 70% (TellOnce, arXiv 2606.13174), hence the
  levels. Small additions beat rewriting the whole prompt (ACE), hence lessons beside a prompt and never pasted into it.
  Widening only after a rerun is SkillCommit's (arXiv 2608.15165).
