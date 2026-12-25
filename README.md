# DC Circuit Simulator — Modified Nodal Analysis (MNA)

An interactive, browser-based DC circuit simulator built with plain **HTML, CSS, and JavaScript** (no frameworks or external dependencies). It solves arbitrary DC resistive circuits with ideal voltage sources, wires, switches, and ground using **Modified Nodal Analysis (MNA)** (`G · x = z`).
 https://pallaktouseef.github.io/EC-lab-project/
## Features

- **Interactive Schematic Editor (16 × 10 grid)**
  - Place **DC Voltage Sources**, **Resistors** (`Ω`, `kΩ`, `MΩ`, `mΩ`), **Switches** (Open / Closed), **Wires** (with automatic orthogonal L-routing and junction splitting), and **Ground (`0 V`)**.
  - Click-click or drag-release placement for two-terminal parts.
  - **Rotate 90°** tool, Inspector button, and `R` / `Shift+R` shortcuts (CW / CCW) for all components including Ground.
    - Uses exact midpoint rotation for even-length parts and a stable cached pivot for odd-length parts so four 90° rotations return without drift.
    - Keeps previously connected components and wires attached with clean orthogonal auto-routed connector wires, avoiding self-shorts and removing jumper wires on 180° flips or 360° return.
- **Exact DC MNA Solver (`solver.js`)**
  - Disjoint-Set (Union-Find) merging of ideal wires and closed switches into electrical nodes.
  - Explicit pre-matrix diagnostics: `MISSING_GROUND`, `SHORTED_VOLTAGE_SOURCE` (direct shorts and zero-resistance KVL loops), `FLOATING_NODE`, and `INVALID_VALUE`.
  - Gaussian elimination with partial pivoting, residual verification (`||A·x - z||∞`), and exact cut-edge current computation for closed switches and wire segments.
  - Power balance summary (supplied vs. dissipated) and per-branch power calculations.
- **Live Visualization**
  - **Animated current flow dots** moving along both active components and wires in the conventional current direction, with speed scaled smoothly by current magnitude (`0 mA` stops immediately).
  - **Live `V | I` pill badges** on every solved resistor, DC source, and switch (including open-circuit voltage across open switches, e.g., `12 V | 0 mA`).
  - **Solved node voltage badges** anchored to each electrical node (`GND 0V`, `N1: 12 V`, `N2: 6 V`, etc.).
- **Live Switch Control**
  - Toggle switches directly on the grid in **Select / Toggle** mode, via the **Inspector**, or via the quick **Flip SW1** button in the canvas toolbar while Auto-Solve is running.
  - Default **Preset 1** demonstrates `12 V → SW1 → 1 kΩ → 1 kΩ → GND`: **0 mA** open, **6 mA** closed.
- **Right-Side Inspector, Analysis & Practice Panels**
  - **Inspector**: edit labels, values, resistance/voltage units, polarity (`Flip Polarity`), orientation (`Rotate 90°`), switch state, or delete.
  - **Results tab**: Power Supplied / Dissipated / KCL Residual metrics, Node Voltages table, and Branch Currents & Power table.
  - **MNA Matrix tab**: Displays the assembled `[G B; Bᵀ 0] · [v; i] = [0; E]` system and solved unknown vector `x`.
  - **Tests tab**: Runs the built-in 11-case verification suite and prints output both inline and in DevTools Console.
  - **Check Answer tab**: Interactive hand-calculation verifier supporting SI prefixes (`n`, `µ`/`u`, `m`, `k`, `M`, `G`), `±1%` tolerance, unit-prefix hints, score tracking, attempt history, and a **Hide live V/I labels & node badges** practice toggle.
  - **Quick Guide**: Keyboard and mouse shortcuts on the right side.

## Preset Circuits

1. **Series Divider + Switch** — `12 V` + `SW1` + two `1 kΩ` resistors (`0 mA` open / `6 mA` closed)
2. **2-Loop Viva Trace** — `12 V` + floating non-ground `4 V` source (supernode MNA demonstration)
3. **Mixed Series-Parallel + Switch** — `12 V` → `SW1` → `1 kΩ` → (`2 kΩ || 2 kΩ`)
4. **Unbalanced Wheatstone Bridge** — `10 V` non-series-parallel bridge
5. **Error Demo: Floating Node** — open switch isolating a resistor with no DC path to ground
6. **Error Demo: Shorted Voltage Source** — closed switch shorting `V1` directly to ground

## Project Structure

```text
dc-mna-simulator/
├── index.html   # Layout, SVG schematic canvas, left palette, right Inspector/tabs/Quick Guide
├── styles.css   # Responsive 3-column layout, component styling, tables, badges, feedback states
├── solver.js    # Core DC MNA engine (works in both browser and Node.js)
├── app.js       # Schematic editor, rotation + auto-wiring, dot animation, UI & Check Answer tab
├── tests.js     # Built-in 11-test verification suite (browser + `node tests.js`)
├── README.md    # Project documentation
└── PROMPT.md    # Log of development prompts, status, and results
```

## How to Run

### Browser
Open `index.html` directly in any modern browser (Chrome, Edge, Firefox, Safari). No build step or server is required.

### Verification Test Suite
- **In the browser:** Click **Run Test Suite** in the top bar (or open the **Tests** tab and click **Run All Tests**).
- **In Node.js (if installed):**
  ```bash
  node tests.js
  ```

## Controls & Shortcuts

| Action | Control |
| --- | --- |
| Place 2-pin component | Select tool → click start node, then end node (or drag) |
| Toggle switch | Click switch in **Select / Toggle** mode, Inspector button, or **Flip SW1** toolbar button |
| Rotate 90° CW / CCW | Press `R` / `Shift+R` with part selected, Inspector **Rotate 90°**, or **Rotate 90°** tool |
| Flip polarity | Select part → **Flip Polarity** in Inspector |
| Delete | Select part → press `Delete`/`Backspace`, Inspector **Delete**, or **Delete** tool |
| Cancel drawing | Press `Esc` or right-click |

## Mathematical Model

Modified Nodal Analysis solves:

```text
[ G   B ] [ v ]   [ 0 ]
[ Bᵀ  0 ] [ i ] = [ E ]
```

- `G` (`N × N`): nodal conductance matrix stamped with `1/R` for each resistor
- `B` (`N × M`): voltage source incidence matrix (`+1` at `+`, `-1` at `−`)
- `v` (`N × 1`): unknown non-ground node voltages (relative to `GND = 0 V`)
- `i` (`M × 1`): unknown voltage source branch currents (passive convention: `+ → −` inside the source)
- `E` (`M × 1`): independent DC voltage source values
