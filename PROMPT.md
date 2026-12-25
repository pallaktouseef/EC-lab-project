# Prompt History & Status Log

This file records the prompts used in this session to update the **DC Circuit Simulator (MNA)**, whether each prompt worked, and its resulting changes.

> **Note:** The initial base project (`index.html`, `styles.css`, `solver.js`, `app.js`, `tests.js`) existed before this session; its original creation prompt is not available in this chat history, so it is summarized as a pre-existing baseline below.
>
> **Verification note:** `node` and a runnable `python` interpreter were not installed in the shell environment used for these edits, so automated CLI execution of `node tests.js` and browser visual testing could not be run from the assistant's shell. Statuses distinguish between **implemented code**, **math checked in PowerShell**, and **browser verification pending**.

---

## Baseline (Pre-existing)

- **Origin:** Pre-existing DC MNA simulator workspace (`dc-mna-simulator`)
- **Status:** Existing baseline
- **Includes:**
  - `solver.js`: Union-Find node merging, pre-matrix topology checks (`MISSING_GROUND`, `SHORTED_VOLTAGE_SOURCE`, `FLOATING_NODE`, `INVALID_VALUE`), exact `[G B; Bᵀ 0] · [v; i] = [0; E]` assembly, Gaussian elimination with partial pivoting, power balance, and closed-switch cut-edge current computation.
  - `app.js`, `index.html`, `styles.css`: 16×10 SVG schematic editor, 6 preset circuits, auto-solve, Results / Power table, MNA Matrix tab, and Test Suite tab.
  - `tests.js`: 10 verification tests covering dividers, parallel, series-parallel, Wheatstone bridge, floating 4 V source, switch open/closed (12 mA), MΩ scaling, and error detection.

---

## Prompt 1 — Add Rotate Function

- **Prompt:**
  > `@[c:\Users\User\OneDrive\Desktop\dc-mna-simulator] add rotate function in this`
- **Status:** Worked (Implemented; 4-step rotation round-trip math verified in PowerShell; browser UI check pending)
- **Files Changed:** `index.html`, `styles.css`, `app.js`
- **Result:**
  - Added **Rotate 90°** tool button to the Components palette, **↻ Rotate 90°** button in the Inspector, Quick Guide hint, and `R` / `Shift+R` (CW / CCW) keyboard shortcuts.
  - Implemented `rotateComponent(id, direction)` for both **Ground** (`0° / 90° / 180° / 270°` with upright `0 V` label) and **2-pin components** (exact midpoint rotation for even Manhattan length, cached stable pivot `state.rotatePivot` for odd length, grid bounds shifting/validation).
  - PowerShell math check confirmed 4× rotation returns to exact original coordinates for even horizontal, even vertical, odd horizontal (`SW1`, `V2` CCW), even diagonal, and odd diagonal cases (`OK=True` for all 6).
  - `node --check app.js` / `node tests.js` could not run because `node` is not installed in the shell.

---

## Prompt 2 — Switch: Open 0 mA, Closed 6 mA, Flips While Running

- **Prompt:**
  > `Switch: open 0 mA, closed 6 mA, flips while running also do this`
- **Status:** Worked (Implemented; browser UI and `tests.js` execution pending)
- **Files Changed:** `index.html`, `styles.css`, `app.js`, `tests.js`
- **Result:**
  - Updated **Preset 1** (`1. Series Divider + Switch: 12 V + two 1 kΩ (0 / 6 mA)`) to place `SW1` in series between `V1` and `R1`, starting closed (`6 mA`). Opening `SW1` leaves `R1`/`R2` grounded so the circuit solves cleanly to **0 mA** without a floating-node error.
  - Added a quick **Flip SW1** toolbar button (`#quickFlipSwitchBtn`) with green (`CLOSED`) / amber (`OPEN`) states so users can flip switches live while running from any tool mode.
  - Updated Inspector switch button wording to `Closed (0 Ω) — Click to Open` / `Open (0 mA) — Click to Close`.
  - Added an explicit `0 mA` amber readout next to open switches on the solved schematic.
  - Added **Test 11** (`11. Switch Series Divider: Open 0 mA, Closed 6 mA (flips while running)`) to `tests.js`, toggling `sw.closed` `false → true → false` in place and verifying `0 A` / `0 V` open and `6 mA` / `6 V` closed.

---

## Prompt 3 — Workspace Path Mention Only (No Instruction)

- **Prompt:**
  > `@[c:\Users\User\OneDrive\Desktop\dc-mna-simulator]`
- **Status:** Clarified (No code change requested)
- **Files Changed:** None
- **Result:** Asked the user what they wanted to do next with the project.

---

## Prompt 4 — Moving Current Dots, Live V/I Labels & Connected Wires on Rotate

- **Prompt:**
  > `Moving current dots (direction, faster for more current) and live V/I labels and wires should be conencted if componernt is rotated`
- **Status:** Worked (Implemented; speed scaling curve verified in PowerShell; browser UI check pending)
- **Files Changed:** `index.html`, `styles.css`, `app.js`
- **Result:**
  - **Moving current dots:** Added `<g id="currentDotsLayer">` and `requestAnimationFrame` loop (`stepCurrentAnimation` / `renderCurrentDotsFrame`) driven by `updateAnimationSegments()` and `computeWireSegmentCurrent()` (exact KCL cut-edge calculation for split wires). Dots follow conventional current direction, skip the voltage source circle interior, stop cleanly at `0 mA` or on errors, and scale speed with `Math.min(200, Math.max(10, Math.pow(mA, 0.72) * 13))` px/s (verified in PowerShell: `1.5 mA → 17.0 px/s`, `3 mA → 29.0 px/s`, `6 mA → 47.0 px/s`, `12 mA → 78.0 px/s`, `20 mA → 112.0 px/s`, `50 mA → 200.0 px/s`).
  - **Live V/I labels:** Upgraded `drawTwoPinSymbol()` to draw live `V | I` pill badges on solved resistors, voltage sources, and switches (including open-circuit switch voltage, e.g., `12 V | 0 mA`), with angle-aware offset and `viewBox` clamping, plus `formatLiveCurrent()` to show `0 mA` explicitly.
  - **Connected wires when rotating:** Added anchor tracking (`state.rotateAnchors`), `hasOtherComponentAt()`, `routeAutoWire()`, and `addAutoWireSegments()` so rotating a component keeps connected parts/wires/grounds attached with orthogonal connector wires, avoiding self-shorts, skipping jumpers on 180° flips, and cleaning up auto-wires on 360° return, delete, preset load, or clear.

---

## Prompt 5 — One Extra Feature ("Check My Answer")

- **Prompt:**
  > `One extra: current source, meters, power table, "check my answer", image export or circuit library also do this`
- **Status:** Worked (Implemented; browser UI check pending)
- **Files Changed:** `index.html`, `styles.css`, `app.js`
- **Result:**
  - Chose **"Check My Answer"** (since the Power table already existed in the `Results` tab) and kept `solver.js` and `tests.js` untouched.
  - Added a 4th right-panel tab **Check Answer** (`#checkTab`) with dynamically populated target dropdown (`V(Nx)`, `I(Rx/Vx/SWx)`, `P(Rx/Vx)`), SI-aware answer parser (`parseAnswerValue()`), `±1%` tolerance grading, percent error and directional hints, `×1000` unit-prefix hints, **Next** / **Reveal** buttons, score badge, recent checks log, and a **Hide live V/I labels & node badges while practicing** toggle.

---

## Prompt 6 — Move Inspector & Quick Guide to Right Side + Create README.md & PROMPT.md

- **Prompt:**
  > `add inspector and quick guide on right side  and make a readme.md file and prompt.md file in which all prompts are added to make this website and theri status if they worked or not and their result`
- **Status:** Worked (Implemented; browser visual check pending)
- **Files Changed:** `index.html`, `styles.css`, `README.md`, `PROMPT.md`
- **Result:**
  - Moved `#inspectorCard` (top) and `.shortcuts-card` (**Quick Guide**, bottom) from `.sidebar-left` into `.sidebar-right`, wrapping the 4 analysis tabs inside `.panel-tabs-card` so each right-side panel renders as a clean card.
  - Narrowed the left Components column from `245px` to `215px` (`230px → 210px` at `<=1220px`) to give the schematic canvas more room.
  - Created `README.md` documenting features, presets, structure, usage, controls/shortcuts, and MNA equations.
  - Created `PROMPT.md` recording all prompts, honest verification statuses, changed files, and outcomes.
