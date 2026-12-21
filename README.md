MAIN WEBSITE LINK:https://pallaktouseef.github.io/EC-lab-project/

### 1. Core Constraints & Scope
- Strictly DC only (no AC, capacitors, or inductors).
- Components to support in the data model and canvas:
  1. DC Voltage Source (with polarity +/- and voltage V in volts)
  2. Resistor (resistance R in ohms, supporting Ω / kΩ / MΩ display and parsing)
  3. Wire / connection segments between grid nodes
  4. Ground reference node (0 V)
  5. Switch (open / closed state; open = disconnected / open circuit, closed = zero-resistance wire/short)
- Keep code modular and readable—especially the solver—because I must read and explain the solver logic in my own words during a viva.

### 2. Solver Requirements (Modified Nodal Analysis: G · x = z)
- Implement proper Modified Nodal Analysis (MNA) in JavaScript rather than hardcoded series/parallel formulas so arbitrary series, parallel, and mixed resistor + DC voltage source topologies work accurately.
- Clearly map circuit graph connectivity into electrical nodes (merging connected wires and closed switches, and treating ground as node 0).
- Handle ideal DC voltage sources properly in the MNA matrix (augmenting the conductance matrix with voltage source branch current unknowns so voltage sources between any two nodes—including non-ground nodes—are solved accurately).
- Include a Gaussian elimination (with partial pivoting) linear system solver in plain JS and verify matrix conditioning.
- Detect and report clear, human-readable circuit errors instead of silently returning NaN or Infinity:
  - *Missing Ground*: No ground reference in the circuit (or a subcircuit lacks ground).
  - *Floating Node*: A node/component terminal has no valid DC path to ground (e.g., behind an open switch or unconnected).
  - *Shorted Voltage Source*: A DC voltage source shorted directly across its own terminals or in a zero-resistance loop with another ideal source / closed switch.

### 3. Outputs, Verification & UI
- Provide a clean workspace with:
  - An interactive grid canvas where I can place DC sources, resistors, ground, and switches, wire them, toggle switches, and edit component values.
  - A *Run / Solve* action (plus an optional auto-solve toggle) that displays:
    - Every non-ground node voltage (with polarity/sign)
    - Every branch current (with clear direction between named nodes/terminals) and power dissipated ($P = V \cdot I = I^2 R$) for resistors/sources
    - Clear error banners when a circuit is invalid
- Include a built-in *"Run Test Suite"* button (and console output) that runs test circuits and prints expected vs. computed values so I can check hand calculations fast—starting with a *12 V source and two 1 kΩ resistors in series* (verifying *6 mA*), plus parallel and mixed resistor-source circuits.
- Before or alongside writing code, briefly explain the architecture and how G · x = z is assembled from components so I understand every step.
