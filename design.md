# Design System — Agent Fleet

> Graphite mission control with a signal-lime pulse, and a paper-chart light theme for daylight ops. The design should feel like a tool built by someone who has actually stared at a terminal at 2am — because it was.

This document covers brand, tokens, type, components, layout, charts, motion, voice and the small delights. Implementation lives in `app/globals.css` (tokens + components) and `components/` (structure). Screenshots live in `public/screenshots/`.

---

## 1. Brand idea

**Agent Fleet is a flight deck, not a dashboard.** That metaphor drives everything: radar contacts, flight recorder, wind tunnel, hangar, black box, checklists, callsigns, on the wing, kill switch. It gives the product a vocabulary that is specific, memorable and true to the domain — and it keeps generic SaaS language out.

**Three words:** precise, wry, alive.

- **Precise** — monospace metadata, real numbers, no decorative ambiguity. If a number is shown, the window and unit are nearby.
- **Wry** — copy sounds like a sharp friend, not a brochure. Confidence with a raised eyebrow, never clownish.
- **Alive** — radar sweep, pulsing status LEDs, live counters, streaming runs. The screen should feel like it is breathing, not rendered once.

### The mark

A hexagonal flight cell with an inner ring, a core reactor dot and four struts. It reads as a sensor, a satellite or a fleet node. Signal lime on near-black. The wordmark is `AGENT` in ink and `FLEET` in signal, Space Grotesk 700, tracked wide.

---

## 2. Design principles

1. **Legibility over decoration.** A prompt is shown section by section; a run is a timeline, not a blob. Every visual element should help answer "what happened?".
2. **Instruments, not cards.** Panels read like instrument bays: hairline rules, corner brackets, mono labels, a single accent. Avoid floating card soup.
3. **One accent, earned.** Signal lime means live, action or focus. It is never used for large fills except the primary CTA and the radar sweep. Data uses a restrained secondary set.
4. **Dark is the native climate; light is a real place.** The light theme is warm paper, deep olive ink and dark green actions — not an inversion.
5. **Motion with a job.** The radar sweeps, the live dot pulses, progress fills. Nothing bounces for attention. Reduced-motion users get a still frame.
6. **Expert delight.** ⌘K, proper diffs, `mono` telemetry, hash cells, flight-recorder timelines, a kill switch that says what it will do. The nerd should feel seen.

---

## 3. Colour system

CSS variables, both themes, defined in `:root` and `html[data-theme='light']`.

### Dark — "Night shift"

| Token | Value | Use |
|---|---|---|
| `--bg` | `#0a0d0b` | App background (green-black) |
| `--bg-2` | `#0d110e` | Sidebar / inset |
| `--panel` | `#111612` | Panels, cards |
| `--panel-2` | `#161d17` | Hover / inset panels |
| `--panel-3` | `#1b231c` | Chips, wells |
| `--line` | `rgba(214,255,202,.10)` | Hairlines |
| `--line-2` | `rgba(214,255,202,.20)` | Strong borders |
| `--ink` | `#e9f0e6` | Primary text |
| `--ink-2` | `#a3b0a1` | Secondary text |
| `--ink-3` | `#6b7869` | Metadata |
| `--ink-4` | `#4b564a` | Disabled / faint |
| `--signal` | `#c3f36c` | Live, primary action, focus |
| `--signal-2` | `#a8e34f` | Hover |
| `--signal-ink` | `#10160a` | Text on signal |
| `--mint` | `#74e2bb` | Success / healthy |
| `--amber` | `#f2c46d` | Warning / queued / approval |
| `--rose` | `#ff8580` | Failure / danger |
| `--blue` | `#8fb5ff` | Data / memory / neutral charts |
| `--violet` | `#c4abff` | Skills / roles |

### Light — "Paper chart"

| Token | Value | Use |
|---|---|---|
| `--bg` | `#f3f2e9` | Warm paper |
| `--bg-2` | `#ecebe1` | Sidebar |
| `--panel` | `#fbfaf4` | Panels |
| `--panel-2` | `#f6f5ed` | Hover |
| `--panel-3` | `#efeee4` | Wells |
| `--line` | `rgba(31,45,23,.13)` | Hairlines |
| `--line-2` | `rgba(31,45,23,.26)` | Strong borders |
| `--ink` | `#151b12` | Text |
| `--ink-2` | `#4f5a48` | Secondary |
| `--ink-3` | `#7b8575` | Metadata |
| `--signal` | `#3f6b12` | Deep olive action |
| `--signal-2` | `#57921c` | Hover |
| `--signal-ink` | `#f7faef` | Text on action |
| `--mint` / `--amber` / `--rose` | `#0f7a5b` / `#9a6209` / `#bb3b36` | Semantic, darkened for contrast |
| `--blue` / `--violet` | `#2456b3` / `#6b46c1` | Data |

**Rules**
- Accent = live or action. If everything is lime, nothing is.
- Semantic colour is reinforced by a dot, icon or label — never colour alone.
- Charts use `var(--signal)`, `var(--mint)`, `var(--blue)`, `var(--violet)`, `var(--amber)` and model vendor colours; tool errors always rose.
- Background grid (`--grid-line`) is used only in the login field and radar, never behind dense text.

---

## 4. Typography

| Role | Family | Size / weight | Notes |
|---|---|---|---|
| Display / headings | `Space Grotesk Variable` | 27–56px, 600, tracking −.03em | Geometric, slightly quirky, tech-native |
| Body / UI | `Space Grotesk Variable` | 12–14.5px, 400–600 | Same family keeps the interface coherent |
| Labels / metadata | `JetBrains Mono Variable` | 8.5–10px, uppercase, tracking .1–.2em | Instruments, table heads, tags, hashes |
| Numerals / data | `JetBrains Mono Variable` | 10.5–14px | Tabular where it matters |
| Console / code | `JetBrains Mono Variable` | 10.5–12px, 1.65–1.7 line-height | Prompt preview, diffs, flight recorder |

Type rules:
- Headlines use sentence case; eyebrows and labels use uppercase mono.
- Max two font sizes per dense row; metadata never competes with the primary value.
- Never use all-caps for body copy.
- Numbers in tables are mono and right/left aligned consistently per column.
- Code is always mono with a subtle panel background and a header strip showing context.

---

## 5. Space, radius, elevation

- **Spacing scale:** 4, 6, 8, 10, 12, 14, 16, 18, 20, 26, 34 (px). Dense console rhythm; generous page gutters.
- **Radius:** 4–5px (tags, small chips), 7–8px (buttons, inputs), 10–12px (cards, wells), 14–16px (panels, modals), 999px (status pills).
- **Borders:** 1px hairline, never heavy. Strong borders only for focus/live.
- **Elevation:** almost flat. Panels have a 1px inset highlight; modals/drawers use a deep soft shadow and a scrim. No drop shadows on every card.
- **Brackets:** optional corner brackets on instrument panels (`.brackets`) used sparingly for the “hardware” feel.

**Layout**
- Sidebar 252px fixed, topbar 54px, page max-width 1480px, gutters 34px desktop / 18px mobile.
- Page head: eyebrow → display headline → lede (max 620px) → actions right.
- KPI grids: 5 across ≥1280, 3 at 1280–1120, 2 at ≤760 (last odd tile spans both).
- Content grids: `1.4fr / 1fr` splits for primary + context; they stack at 1120/760.
- Tables scroll horizontally inside panels; the panel never breaks the page.

---

## 6. Components

**Buttons** — 34px height, 8px radius, 600 weight. Primary = signal fill; standard = panel + hairline; ghost = transparent; danger = rose tint. `sm` 28, `xs` 24. Icons 12–14px.
**Inputs** — inset dark well, 1px hairline, signal focus. Mono for money/tokens/domains. Textareas for prompts use mono and a generous line-height. Labels are mono uppercase with an optional human hint on the right.
**Chips** — rounded pills; selected = signal-soft fill with signal border and a bright dot. Used for roles, skills, filters and tags.
**Toggles** — 34×20 pill switch; on = signal with dark knob. Always labelled.
**Segmented control** — inset well, selected segment on panel background. For status filters, theme, residency, live/daily analytics.
**Panels** — 14px radius, hairline, header with mono title + meta on the right. Flush variant for tables/lists.
**KPIs** — label (mono), value (25px), sub-unit, delta line, optional sparkline and 3px progress bar. No trend arrow unless a real trend exists.
**Tables** — sticky header, 10/14px cells, hover row, selected row signal-soft. Agent cells pair an avatar-dot with name + task.
**Status** — dot + uppercase mono label. Running pulses and glows; success mint; failed rose; queued/approval amber; paused amber.
**Health** — a 3px track plus mono percentage; colour thresholds 90/70.
**Tags/badges** — small mono labels; semantic tones (signal, mint, amber, rose, blue, violet). Used for models, triggers, versions, risk.
**Radar** — the signature instrument: concentric dashed rings, crosshair, bearing labels, 7s conic sweep, agent blips with ping rings, live pulse and hover tooltip. Below it, a readout strip (contacts live / idle / tool failures / on the gate). The radar is also a navigation surface.
**Charts** — area chart with gradient fill, grid hairlines and a dot on the last point; a dashed amber projection is optional. Donut with centre total. Bar rows with labels and mono values. Histogram with the peak bar in signal. Heatmap cells tinted rose by volume. All charts are SVG/HTML, theme-aware, and captioned in mono.
**Flight recorder** — a vertical timeline with dots: neutral for run/tool, rose for error, amber for guard, signal for finish. Mono labels, dim detail, right-aligned time.
**Console** — always-dark terminal panel, traffic-light dots, mono lines with a 64px timestamp gutter, semantic line colours (sys lime, tool blue, error rose, ok mint, dim grey). Cursor block pulses.
**Drawer** — 560px right panel, scrim, header + scroll body + sticky action bar. Used for run forensics.
**Modal** — centred, max 620/860px, 9vh top; header, scroll body, footer. Used for run launch, approvals, upgrade, compare, tour? (tour is custom).
**Command palette** — 600px, search input, grouped rows with icons and hints, arrow/enter navigation, ESC. Keyboard-first.
**Tour** — a spotlight rectangle (giant box-shadow) plus a 330px card with step dots, Back/Skip/Next. Auto-starts once on the deck; replayable.
**Toasts** — bottom-right, 340px, semantic dot, short message, optional error code. Auto-dismiss 4.6s.
**Empty states** — a bordered icon well, a confident headline, one line of guidance, an optional action. They should sound like a person, not a CMS.

---

## 7. Data visualisation rules

1. **Label the window.** Every chart panel states its window/meta (live, window, last 7 days, per tick).
2. **One primary series per chart.** Secondary series are muted or dashed; use different hues only when comparing.
3. **No truncated bar axes.** Area charts may zoom, but the caption says what is being shown.
4. **Semantic colour survives both themes.** Use tokens, never hard-coded greens that vanish on paper.
5. **Failure is first-class.** Tool errors are rose, counts are visible, and the worst tool is named.
6. **Cost per success is the headline metric**, not total tokens. Analytics leads with it.
7. **The radar shows presence, not precision.** Blips indicate live/idle, not performance ranking; the legend carries the detail.

---

## 8. Motion

| Motion | Duration / curve | Purpose |
|---|---|---|
| Radar sweep | 7s linear infinite | Ambient “alive” signal |
| Live dot pulse | 1.8–2.4s ease in/out | Presence |
| Blip ping | 3s ease-out infinite | New contact |
| Page rise | 320ms cubic-bezier(.22,.61,.36,1) | Route transition |
| Panel pop / drawer slide | 180–220ms | Overlay context |
| Progress fill | 400ms | Feedback |
| Cursor blink | 1s steps(2) | Terminal voice |

Respect `prefers-reduced-motion: reduce`: all durations collapse, the radar sweep freezes, but state remains legible. Never animate layout properties on scroll. Hover transitions are 100–160ms.

---

## 9. Voice and copy

The app talks like a senior friend who has been on call: direct, specific, mildly funny, never smug. It is comfortable saying "that will burn money" and "this is a demo".

**Rules**
- Write the useful sentence first. Cut the throat-clearing.
- Prefer concrete nouns and verbs: run, kill, cap, diff, trace, spend.
- Use "you" and contractions. No "leverage", "seamless", "empower", "unlock the power".
- Jokes are dry and one per surface, not a personality disorder.
- Empty states and errors tell you what to do next.
- Be honest about simulation and plan limits in the same tone.

**Examples**

| Do | Don't |
|---|---|
| "No run is waiting for sign-off. The gate only opens when an estimate crosses the threshold." | "No pending approvals found." |
| "Killed. Spend stopped, flight recorder kept." | "Operation completed successfully." |
| "The prompt is the product." | "Leverage prompt excellence." |
| "That estimate is over your $0.35 gate. No tokens burn until an admin approves." | "Approval required." |
| "The scope is quiet. That is either peace or a problem." | "No data available." |
| "Demo upgrade applies instantly. Stripe keys make it real." | "Upgrade now!!!" |

**Microcopy inventory:** page ledes, KPI deltas, empty states, toasts, lint findings, approval gate notes, paywall copy, lesson takeaways, console boot lines, 404 ("Off the scope."), login hero, board report.

---

## 10. Theme implementation

- Tokens on `:root` (dark default) and `html[data-theme='light']`.
- Inline script in `app/layout.jsx` reads `localStorage.af.theme` and sets the attribute before paint (no flash).
- Toggle updates `document.documentElement.dataset.theme`, persists, and fires a PostHog event when analytics is on.
- `color-scheme` is set per theme so native controls match.
- Charts, console, radar and the signal accent all use tokens or their `.light` overrides. The console stays dark in both themes intentionally — a terminal is a terminal.
- Contrast targets: body ≥ 4.5:1 against panel; metadata ≥ 3:1; focus ring always visible.

---

## 11. Accessibility

- All interactive elements are real buttons/links; no click-divs for primary actions.
- Inputs have labels (visible or `aria-label`), switches expose `role="switch"` + `aria-checked`, modals/drawers use `role="dialog"` and Escape to close.
- Focus-visible ring: 2px signal outline, offset 2px; never removed.
- Palette is fully keyboard driven (⌘K, arrows, Enter, Esc).
- Colour is never the only carrier of meaning (status includes text; errors include a message; health includes a number).
- Reduced motion honoured globally.
- Mobile: sidebar becomes an off-canvas drawer with a scrim; grids stack; tables scroll; the primary CTA remains reachable.
- Typography supports 200% zoom without clipping (flexible grids, no fixed-height text containers except console with scroll).

---

## 12. Delight inventory (what makes the nerd grin)

- The radar sweep and bearing labels, with blips that ping.
- A flight recorder with real durations (ms), error severities and a finish event.
- Prompt section colours and token maths that update as you type.
- The lint calling your five skills "prompt soup".
- Hash cells and a verify-chain button that actually recomputes from genesis.
- `⌘K` "Jump to…" with page, agent, lesson and action results.
- The demo fault injector and the red-team toggle in the wind tunnel.
- A kill switch that is one confirmation away and logs the operator.
- The paper-chart light theme with warm paper and olive actions.
- Copy that says "Off the scope." on a 404 and "Built for people who read the logs." in the footer.

---

## 13. Do / don't

**Do**
- Use mono for instruments; reserve the sans for human language.
- Keep one accent per view; let data colours be quiet.
- Show the exact prompt, the exact cost, the exact version.
- Let empty and error states sound human and actionable.
- Design both themes at the same time.

**Don't**
- Use stock dashboard gradients, glassmorphism or purple-to-blue hero blobs.
- Add a badge without a clear meaning.
- Hide destructive actions; confirm them and log them.
- Show a metric without its window/unit.
- Copy another app's visual language. This app is a flight deck, not a copy of one.

---

## 14. Asset index

| Asset | Path |
|---|---|
| Icon / favicon | `app/icon.svg` |
| Deck (dark) | `public/screenshots/deck.png` |
| Studio | `public/screenshots/studio.png` |
| Flight school | `public/screenshots/academy.png` |
| Run drawer | `public/screenshots/run-drawer.png` |
| Wind tunnel | `public/screenshots/playground.png` |
| Deck (light) | `public/screenshots/deck-light.png` |
| Mobile | `public/screenshots/mobile.png` |
| Tour | `public/screenshots/tour.png` |
| Login | `public/screenshots/login.png` |
