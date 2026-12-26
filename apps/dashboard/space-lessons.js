// What a space has learned (pretty-please/README.md): one row a lesson, by what is happening to it now, and one lesson up
// close: who said it and where, everything that happened to it since, and the exact words agents read before and after.
// Shown where the workspace's `learning` setting is on. `#/spaces/ID~learned`, one lesson `#/spaces/ID~learned~LESSON`.
import { api, esc } from "/base.js"
import { icon, toast, ask } from "/ui.js"
import { setDocTitle } from "/app.js"
import { backLink } from "/space-navigation.js"
import { part, status, story, times } from "./lesson-words.js"

const FIRST = 8
const day = (ms) => new Date(ms).toLocaleDateString([], { month: "short", day: "numeric" })
export const learnedURL = (s, id = "") => `#/spaces/${s.id}~learned${id ? "~" + id : ""}`
/** a space's own: said about its client's work in its workflows, or the workspace's */
const belongs = (s) => (l) => l.where.in === "workspace" || (s.workflows.includes(l.where.workflow) && (l.where.client ? s.tags.clients.includes(l.where.client) : l.why.some((w) => s.items.some((p) => p.id === w.project))))
/** the space's lessons, or null where the workspace isn't learning */
export async function lessonsOf(ctx, s) {
  const j = await api("/v1/lessons", { ws: ctx.ws })
  return j.learning ? j.data.filter(belongs(s)) : null
}

const faceOf = (people) => (w) => {
  const who = people.find((p) => p.email === w.by.name || p.name === w.by.name)
  const name = who?.name || (w.by.kind === "person" ? w.by.name.split("@")[0] : "Someone")
  return { name, html: `<span class="ls-face" title="${esc(name)}">${who?.picture ? `<img src="${esc(who.picture)}" alt="${esc(name)}" referrerpolicy="no-referrer">` : icon("user", 14)}</span>` }
}

function row(s, l, face) {
  const said = times(l)
  return `<li><a class="ls-row" href="${learnedURL(s, l.id)}"><span class="ls-faces" aria-label="Said ${said.length === 1 ? "once" : said.length + " times"}">${said.slice(-3).map((w) => face(w).html).join("")}</span>
    <strong>${esc(l.says)}</strong><small>${esc(status(l))}</small></a></li>`
}

const HEADS = [["learned", ""], ["trying", "Being tried"], ["build", "With a developer"], ["heard", "Heard, not learned yet"], ["dropped", "Not kept"]]
function list(s, all, face, open) {
  const by = Object.groupBy(all, part), n = by.learned?.length ?? 0
  let left = open ? Infinity : FIRST
  const parts = HEADS.map(([k, name]) => {
    // what wasn't kept is never in the first look
    const rows = (by[k] ?? []).slice(0, k === "dropped" && !open ? 0 : left)
    left -= rows.length
    return rows.length ? `${name ? `<h2>${name}</h2>` : ""}<ul>${rows.map((l) => row(s, l, face)).join("")}</ul>` : ""
  }).join("")
  const shown = open ? all.length : Math.min(FIRST, all.length - (by.dropped?.length ?? 0))
  return `<h1>${n ? `Learned ${n} thing${n === 1 ? "" : "s"}` : "Nothing learned yet"}</h1>
    ${all.length ? parts : "<p>Review notes teach this space. What someone says once, it tries on earlier briefs, then every new project reads it.</p>"}
    ${shown < all.length || open ? `<button data-all aria-expanded="${open}">${open ? "Show fewer" : `Show all ${all.length}`}</button>` : ""}`
}

/** the frame someone marked, as the note's own words link it */
const marked = (w) => { const at = w.text.indexOf(w.quote); return at < 0 ? null : /^[^\n]*\n\s*What I marked on the frame: (https:\/\/\S+)/.exec(w.text.slice(at))?.[1] ?? null }
const EDIT = { yes: "The next version made it", partly: "The next version made part of it", no: "The next version left it" }

function one(l, face) {
  const steps = story(l), can = ["live", "holding", "trying"].includes(l.status)
  return `<h1>${esc(l.says)}</h1><p class="ls-now">${esc(status(l))}</p>${can ? `<button data-undo>${icon("undo", 16)} Take it back</button>` : ""}
    <div class="ls-cols"><section><h2>Who said it</h2>${l.notes.map((w) => {
      const f = face(w), pic = marked(w)
      return `<figure>${pic ? `<img class="ls-frame" src="${esc(pic)}" alt="The frame ${esc(f.name)} marked">` : ""}<div><blockquote>${esc(w.quote)}</blockquote>
        <figcaption>${f.html}<span>${esc(f.name)}, ${day(w.at)}<br><a href="#/review/${esc(w.project)}">${esc(w.project_title ?? "The project")}</a>${w.place ? `<br>${esc(w.place)}` : ""}${EDIT[w.edit?.made] ? `<br>${EDIT[w.edit.made]}` : ""}</span></figcaption></div></figure>`
    }).join("")}</section>
    <section><h2>What happened since</h2><ol>${steps.map((e) => `<li><time>${day(e.at)}</time><div>${esc(e.says)}${e.words ? `<div class="ls-words">${e.words.was ? `<del>${esc(e.words.was)}</del>` : ""}${e.words.now ? `<ins>${esc(e.words.now)}</ins>` : ""}</div>` : ""}</div></li>`).join("")}</ol></section></div>`
}

export async function learnedPage(host, ctx, id) {
  const s = ctx.space
  host.classList.add("ls")
  host.innerHTML = `<div class="sp-bar">${backLink(id ? learnedURL(s) : "#/spaces/" + s.id, id ? "what it learned" : s.name)}<strong>${id ? "Lesson" : "What it learned"}</strong></div><div class="ls-page"><main><div class="sw-pending" role="status" aria-label="Loading"></div></main></div>`
  setDocTitle(`${s.name}: what it learned`)
  const main = host.querySelector("main")
  let open = false
  const draw = async () => {
    const [all, people] = await Promise.all([lessonsOf(ctx, s), ctx.loadPeople()])
    if (!host.isConnected) return
    const face = faceOf(people), l = id && all?.find((x) => x.id === id)
    if (id && !l) throw Error("This lesson isn't here any more.")
    main.innerHTML = l ? one(l, face) : all ? list(s, all, face, open) : "<h1>Learning is off</h1>"
    for (const i of main.querySelectorAll(".ls-frame")) i.onerror = () => i.remove()
    const more = main.querySelector("[data-all]"), undo = main.querySelector("[data-undo]")
    if (more) more.onclick = () => { open = !open; draw().catch((e) => toast(e.message)) }
    if (undo) undo.onclick = async () => {
      if (!await ask({ title: "Take this lesson back?", body: "Agents go back to the words they read before it changed last.", ok: "Take it back" })) return
      await api(`/v1/lessons/${l.id}/undo`, { ws: ctx.ws, method: "POST", body: "{}" }).then(draw).catch((e) => toast(e.message))
    }
  }
  await draw().catch((e) => { if (host.isConnected) main.innerHTML = `<p class="sp-empty" role="alert">${esc(e.message)} <button data-refresh>Try again</button></p>` })
}
