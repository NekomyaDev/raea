// raea check's packs, by name: what each holds a piece of work to, as data that imports nothing, so raea cloud reads the
// same list (raea/brief gives it to a brief; sdk/check's packs hold work to it).
/** raea's packs by name (packs/index.ts): what each holds a job to */
export const PACKS = {
  words: "every word a cut's lines say is heard whole in its export, none faded under a crossfade",
  captions: "every caption on screen says exactly what's heard there: nothing added or changed, no words dropped from a captioned line",
  voice: "the dialogue on top of the mix (10 dB over what's under it) and every line as loud as the others, measured on the export",
  hook: "the hook opens on words and picture together: no dead air before the first word",
  airgaps: "no dead air between words: tight in the hook's first 3 s, no quiet pause over 0.7 s after it, no hard audio jump at a join",
  reading: "every block of text that isn't a caption is up long enough to read (half a second, then 3 words a second), or is plainly texture",
  sound: "edit points in the pauses, every line within 6 dB of the others, every effect heard",
  frames: "no face cut by the frame or a split screen's seam, no text too small to read",
  place: "no text over a face, hands or what the shot is about where a clear place of its size exists",
  naming: "files named client_concept_variant_v#_size",
  sizes: "one size first: no other size before the first is approved",
  quotes: "every rule quotes the brief's own words",
  count: "as many cuts as the brief asks for, or a person's answer saying why not",
  open: "every open item answered by a person",
  say: "every phrase the brief says each cut says, heard or shown; one cut enough where it says so",
  never: "no banned phrase heard or shown",
  cta: "each cut ends on the CTA",
  shape: "each cut in its format and length",
  run: "each command rule exits 0",
  deliverables: "every deliverable exists",
  floor: "no clipped text, text in the app's buttons, low contrast, freeze, flash or loudness out of range",
  render: "nothing the render's own end checks found: a missing font, clipping, a part out of place or under its detail, light that jumps",
  playable: "each network's page under 5 MB, in the orientations asked for, exported since the game last changed",
  rebuilt: "a piece made from a game's kit is the game rebuilt from its scenes: most of each cut's frames drawn by raea, not store screenshots or screen captures, and no stock overlays",
} as const
