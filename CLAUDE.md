# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

Marketing landing page for **Workaholic360 (W360)** — "Join the First 100" founding community for a recruitment ecosystem (Apply360 for candidates, Hire360 for employers). Plain static site: `index.html` + `css/styles.css` + `js/main.js`. No framework, no bundler, no package.json, no tests, no linter.

## Running it

Serve over HTTP (opening `index.html` via `file://` breaks relative assets in the preview pane):

```bash
npx --yes http-server@14.1.1 -p 5173 -c-1
```

This is the `w360` config in `.claude/launch.json`, so in the desktop app use `preview_start` with name `w360`. `-c-1` disables caching; still append a cache-buster query (`/?v=x`) when reloading after edits.

Quick JS syntax check (no other tooling exists):

```bash
node -e "new Function(require('fs').readFileSync('js/main.js','utf8'))"
```

## Architecture

**Markup → behaviour is wired by data attributes**, all handled in one IIFE in `js/main.js` (sections marked `/* ---------- Name ---------- */`, mirrored by `<!-- ========== NAME ========== -->` in HTML and `/* ---------- Name ---------- */` in CSS):

- `data-reveal` — fades/slides in once via IntersectionObserver (adds `.is-in`). Siblings stagger 80ms; the inline delay is removed after reveal so hover transitions aren't delayed. Many effects key off the parent's `.is-in` (pipeline timeline, match ring, trust checks, `.pipe` fill).
- `data-parallax="speed"` — translateY driven by scroll. Offset is measured from the element's **parent** (anchor), relative to the viewport centre, except elements already above the fold, which rest at their load position (so the hero starts untouched). Parallax images are oversized (`top:-10%; height:120%`) to hide edges. Don't put `data-parallax` and `data-reveal` on the same element — both write `transform`.
- `data-tilt` — hero photo cards tilt toward the cursor via `--rx/--ry`.
- `data-join="candidate|employer"` — links that preselect the sign-up tab.
- `data-count` / `data-suffix` — count-up numbers.
- `data-cookie`, `data-cookie-settings` — cookie banner controls.

Cursor-driven effects (tilt, `.tile` spotlight via `--mx/--my`) only bind under `(hover: hover) and (pointer: fine)` and not under reduced motion.

**Hero grid** is a `<canvas class="hero__grid">` drawn in JS (56px cells, CSS radial mask fades edges). Cells under the pointer and idle "pulses" glow light orange `#F6A67A` and fade; kept deliberately subtle (low alpha). Pauses when the hero is off-screen.

**Hire360 candidate deck** (`#candCard`): one card element whose content is swapped from the `deck` array in `main.js` after each Pass/Shortlist (button, drag or flick), looping. The first deck entry must match the card's initial HTML. The match ring is CSS-only: `--t` (target score) set inline, registered `@property --n` animates 0→`--t` and drives both the ring offset and the counter number; it turns green at ≥90.

**First 100 seats banner** (`.seats`, between the hero and `#problem`): `main.js` fetches `/api/seats`, a Vercel serverless function (`api/seats.js`) that reads the Circle community's member total (`count` from Circle Admin API v2 `community_members?per_page=1`), subtracts optional `SEATS_EXCLUDE`, caps at 100 and caches for 5 minutes. It needs `CIRCLE_API_TOKEN` in Vercel's environment variables (the user adds it; never put the token in code). Until the API answers, or if it fails, the hand-set `data-seats-filled` on the section is shown (18 as of 2026-12-24, from the user; don't invent a count). JS derives "remaining", the bar width (`--fill`) and the count-up targets. The local http-server can't run `/api`, so locally the fallback shows.

**Problem pay slip** (`.shift-stage` in `#problem`): an unpaid pay slip listing the job-search chores from the approved copy. `data-mode="own|apply"` on the stage drives everything in CSS; paired values share a cell via `.swap`. JS flips it to `apply` once, 4s after it is 60% in view, unless the visitor presses the switch; no auto-flip under reduced motion. The only figure is $0.00: don't add hours or statistics without a source.

**Sign-up stepper** (`#join`): two `<form class="form" data-form="candidate|employer" data-step="N">`, each with three `<fieldset class="step" data-step>`. CSS shows the active step and toggles Back/Continue/Join buttons off `form[data-step]`; JS validates only the current step (`checkValidity`, `.is-error` shake). **No backend** — submit shows `.form-done`; the `TODO` in the submit handler is where the real endpoint goes.

**Cookie consent**: choice stored in `localStorage["w360-cookie-consent"]` as `{necessary, analytics, marketing, date, version}`; exposed as `window.w360Consent` and a `w360:consent` CustomEvent. Any future analytics/marketing script must gate on these. The "Cookie Policy" links (cookie banner and footer) and the footer "Privacy Policy" and "Terms of Use" links are placeholders (`#`) until those pages exist.

**Styling**: design tokens in `:root` — `--primary #2E3192` (navy, from the logo), `--accent #F36B24` (orange), tints `--primary-50/100/300`, `--accent-100`, easing vars `--ease`, `--spring`. Font: Satoshi (Fontshare) for everything; JetBrains Mono only for small numeric/eyebrow accents. Breakpoints: 1080 / 900 / 560. A `prefers-reduced-motion` block at the end of the stylesheet neutralises animations — extend it when adding motion.

## Gotchas

- `@keyframes ring-spin` is shared by the flywheel (`.wheel__*`) and the "What is W360?" loop core ring. Removing it silently stops both (this has happened once).
- Cards that both reveal and lift (`.tile`, steps, quotes) declare their own `transition`; it must keep `opacity` in the list or the scroll reveal snaps instead of fading.
- The `animation:` shorthand resets `animation-play-state`; a pause rule needs higher specificity than the rule that sets the shorthand.
- `.footer__cols > div > a` is intentionally scoped so footer link styles don't hit the social icon tiles.
- The nav is `position: sticky` with `margin-bottom: -76px` so the hero background runs behind it; it only gets a background once `.is-scrolled`. `html` has `scroll-padding-top: 76px` for anchor jumps.

## Content and design decisions

- Copy comes from `W360-Website-Copy.docm` (read it by unzipping `word/document.xml`; never run its macros). Not in the doc and written by Claude, pending client confirmation: FAQ answers 5–6, employer form fields, dropdown options, cookie banner text.
- Settled user preferences — don't reintroduce: hero title bold (700) in primary navy; all headings primary navy on light backgrounds (white on dark panels: add any new dark panel to the `color: inherit` list under Shared type); buttons `border-radius: 10px`, no hover lift, no drop shadow, no magnetic pull; no orange rings in the hero background (just the interactive grid); subtle hero grid in light orange; nav progress line solid primary; footer social icons in their own "Connect with us" column with colour-only hover.
- The "What is W360?" Apply ⇄ AI & People ⇄ Hire loop uses the simple `flow-r`/`flow-l` dot animation; a richer sequenced "relay" version was tried and reverted at the user's request.
- Local photos (web-sized copies in `assets/`; the full-size originals stay in the project root): `hero-highfive.jpg` (wide hero card, from `isa.png`), `hero-team.jpg` (tall hero card, from `pexels-…jpg`), `aud-candidates.jpg` (First 100 Candidates card, from `Candidates.jpg`), `aud-hiring.jpg` (Hiring Professionals card, from `imas.png`). All other photos are Unsplash hotlinks. Investors button and the "Blog" links (nav, mobile menu, footer) have no link yet (`#`). The nav "Contact" link (desktop and mobile menu) is a placeholder (`#`) too. The Instagram URL (instagram.com/workaholic360) was inferred from the Threads handle, pending user confirmation.
- Root-level images (`web.jpg`, `he.jpg`, the hash-named `.jpg`s) are design references, not site assets. `assets/hero-bg.png` and the root `cookies.svg` are no longer used. The Apply360 MVP guide PDF is separate reference material. `Africa Rising Section (1).html` is the source for the **Africa Rising** section (`#africa`, between Trust Foundation and FAQ): its copy, stats and source links are kept verbatim, but it was restyled into the site system (navy, Satoshi, rounded tiles, solid-orange accent instead of gradient text) and its continent blob was replaced by an accurate Africa outline (`.africa__land`, drawn in via `stroke-dashoffset` on `.is-in`). Its "Join the Community" CTA points to `#join`, not the original external URL.

## Verifying visual changes

The desktop preview pane is often reported as `visibilityState: "hidden"`, which freezes rAF/transitions and makes screenshots stale. Bring it forward (`show_pane` → preview) before screenshotting, or capture with headless Chrome (`chrome --headless=new --screenshot --window-size=W,H --virtual-time-budget=9000 http://localhost:5173/`). Chrome headless enforces a ~500px minimum window width, so for phone widths load the page in a 375px-wide iframe inside a wrapper page.
