/**
 * ============================================================================
 * DC Modified Nodal Analysis (MNA) Solver — Core Engine
 * ============================================================================
 *
 * Implements pure DC Modified Nodal Analysis (G · x = z) with:
 *   1. Disjoint-Set (Union-Find) merging of ideal wires and closed switches.
 *   2. Explicit pre-matrix topological diagnostics:
 *        - MISSING_GROUND
 *        - SHORTED_VOLTAGE_SOURCE (direct short or zero-resistance KVL loop)
 *        - FLOATING_NODE (ungrounded node / disconnected subcircuit)
 *        - INVALID_VALUE (non-positive resistance, non-finite inputs)
 *   3. Exact MNA matrix assembly:
 *        [ G   B ] [ v ]   [ 0 ]
 *        [ C   D ] [ i ] = [ E ]
 *      where:
 *        - G (N×N): nodal conductance matrix from resistors (1/R)
 *        - B (N×M): voltage source incidence (+1 at +, -1 at -)
 *        - C (M×N): B^T (KVL constraint equations v_+ - v_- = V_s)
 *        - D (M×M): 0 matrix (ideal independent DC sources)
 *        - v (N×1): unknown non-ground node voltages
 *        - i (M×1): unknown voltage source branch currents (passive convention: + → -)
 *   4. Gaussian elimination with partial pivoting + residual / conditioning check.
 *   5. Branch current, direction, power (P = V·I = I²R), and KCL/power balance check.
 *
 * Designed to run both in the browser (<script src="solver.js">) and in Node.js.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.MNASolver = factory();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // --------------------------------------------------------------------------
  // 1. Engineering Unit Parsing & Formatting Helpers
  // --------------------------------------------------------------------------

  const SI_MULTIPLIERS = {
    '': 1,
    'm': 1e-3,
    'u': 1e-6,
    'µ': 1e-6,
    'k': 1e3,
    'K': 1e3,
    'M': 1e6,
    'G': 1e9
  };

  /**
   * Parse a resistance string or number into Ohms (Ω).
   * Examples: "1k" -> 1000, "4.7 kΩ" -> 4700, "2.2M" -> 2200000, "470" -> 470.
   * Note: 'm' = milli (1e-3), 'M' = Mega (1e6), 'k'/'K' = kilo (1e3).
   */
  function parseResistance(input) {
    if (typeof input === 'number') return input;
    if (typeof input !== 'string') return NaN;
    const cleaned = input.trim().replace(/ohms?|Ω/gi, '').trim();
    const match = /^([+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?)\s*([muµkKMG]?)$/.exec(cleaned);
    if (!match) return NaN;
    const num = parseFloat(match[1]);
    const prefix = match[2] || '';
    const mult = SI_MULTIPLIERS[prefix];
    return mult !== undefined ? num * mult : NaN;
  }

  /**
   * Parse a voltage string or number into Volts (V).
   * Examples: "12" -> 12, "12V" -> 12, "500mV" -> 0.5, "-5 V" -> -5.
   */
  function parseVoltage(input) {
    if (typeof input === 'number') return input;
    if (typeof input !== 'string') return NaN;
    const cleaned = input.trim().replace(/volts?|V$/gi, '').trim();
    const match = /^([+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?)\s*([muµkKMG]?)$/.exec(cleaned);
    if (!match) return NaN;
    const num = parseFloat(match[1]);
    const prefix = match[2] || '';
    const mult = SI_MULTIPLIERS[prefix];
    return mult !== undefined ? num * mult : NaN;
  }

  /**
   * Format a numeric SI quantity cleanly with appropriate prefix.
   */
  function formatSI(value, unit, decimals) {
    const dp = decimals !== undefined ? decimals : 3;
    if (!Number.isFinite(value)) return 'NaN ' + unit;
    const abs = Math.abs(value);
    if (abs < 1e-12) return '0 ' + unit;
    if (abs >= 1e6) return (value / 1e6).toFixed(dp).replace(/\.?0+$/, '') + ' M' + unit;
    if (abs >= 1e3) return (value / 1e3).toFixed(dp).replace(/\.?0+$/, '') + ' k' + unit;
    if (abs >= 1) return value.toFixed(dp).replace(/\.?0+$/, '') + ' ' + unit;
    if (abs >= 1e-3) return (value * 1e3).toFixed(dp).replace(/\.?0+$/, '') + ' m' + unit;
    if (abs >= 1e-6) return (value * 1e6).toFixed(dp).replace(/\.?0+$/, '') + ' µ' + unit;
    return value.toExponential(2) + ' ' + unit;
  }

  function formatResistance(ohms) {
    return formatSI(ohms, 'Ω', 3);
  }

  function formatVoltage(volts) {
    return formatSI(volts, 'V', 4);
  }

  function formatCurrent(amps) {
    return formatSI(amps, 'A', 4);
  }

  function formatPower(watts) {
    return formatSI(watts, 'W', 4);
  }

  // --------------------------------------------------------------------------
  // 2. Disjoint Set (Union-Find) for Electrical Node Merging
  // --------------------------------------------------------------------------

  class DisjointSet {
    constructor() {
      this.parent = new Map();
      this.rank = new Map();
    }

    add(item) {
      if (!this.parent.has(item)) {
        this.parent.set(item, item);
        this.rank.set(item, 0);
      }
    }

    find(item) {
      this.add(item);
      let root = item;
      while (this.parent.get(root) !== root) {
        root = this.parent.get(root);
      }
      // Path compression
      let curr = item;
      while (curr !== root) {
        const next = this.parent.get(curr);
        this.parent.set(curr, root);
        curr = next;
      }
      return root;
    }

    union(a, b) {
      const ra = this.find(a);
      const rb = this.find(b);
      if (ra === rb) return false;
      const rankA = this.rank.get(ra);
      const rankB = this.rank.get(rb);
      if (rankA < rankB) {
        this.parent.set(ra, rb);
      } else if (rankA > rankB) {
        this.parent.set(rb, ra);
      } else {
        this.parent.set(rb, ra);
        this.rank.set(ra, rankA + 1);
      }
      return true;
    }
  }

  // --------------------------------------------------------------------------
  // 3. Linear Solver: Gaussian Elimination with Partial Pivoting
  // --------------------------------------------------------------------------

  /**
   * Solve A * x = b using Gaussian elimination with partial pivoting.
   * Preserves the input A and b arrays by cloning before elimination.
   *
   * @param {number[][]} A_in - n×n square matrix
   * @param {number[]} b_in - length-n RHS vector
   * @returns {{ ok: boolean, x?: number[], maxResidual?: number, condEstimate?: number, error?: object }}
   */
  function gaussianElimination(A_in, b_in) {
    const n = b_in.length;
    if (n === 0) {
      return { ok: true, x: [], maxResidual: 0, condEstimate: 1 };
    }

    // Clone matrix and RHS vector so caller retains original G·x = z for display
    const A = A_in.map((row) => row.slice());
    const b = b_in.slice();

    // Precompute row infinity-norms for scale-aware singularity checks
    const rowNorms = A.map((row) => {
      let m = 0;
      for (let j = 0; j < n; j++) {
        const v = Math.abs(row[j]);
        if (v > m) m = v;
      }
      return m;
    });

    let minPivot = Infinity;
    let maxPivot = 0;

    // Forward elimination with partial pivoting
    for (let k = 0; k < n; k++) {
      let pivotRow = k;
      let maxVal = Math.abs(A[k][k]);
      for (let i = k + 1; i < n; i++) {
        const candidate = Math.abs(A[i][k]);
        if (candidate > maxVal) {
          maxVal = candidate;
          pivotRow = i;
        }
      }

      // Check for singular / near-zero pivot
      const scale = Math.max(1e-15, rowNorms[pivotRow]);
      if (maxVal <= 1e-13 * scale || !Number.isFinite(maxVal)) {
        return {
          ok: false,
          error: {
            code: 'SINGULAR_MATRIX',
            title: 'Singular MNA Matrix',
            message:
              'The nodal conductance matrix could not be inverted (near-zero pivot at equation ' +
              (k + 1) +
              '). Check for floating subcircuits, missing ground paths, or redundant voltage-source loops.'
          }
        };
      }

      if (pivotRow !== k) {
        const tmpRow = A[k];
        A[k] = A[pivotRow];
        A[pivotRow] = tmpRow;

        const tmpB = b[k];
        b[k] = b[pivotRow];
        b[pivotRow] = tmpB;

        const tmpNorm = rowNorms[k];
        rowNorms[k] = rowNorms[pivotRow];
        rowNorms[pivotRow] = tmpNorm;
      }

      const pivot = A[k][k];
      const absPivot = Math.abs(pivot);
      if (absPivot < minPivot) minPivot = absPivot;
      if (absPivot > maxPivot) maxPivot = absPivot;

      // Eliminate entries below pivot
      for (let i = k + 1; i < n; i++) {
        const factor = A[i][k] / pivot;
        if (factor === 0) continue;
        A[i][k] = 0;
        for (let j = k + 1; j < n; j++) {
          A[i][j] -= factor * A[k][j];
        }
        b[i] -= factor * b[k];
      }
    }

    // Back substitution
    const x = new Array(n).fill(0);
    for (let i = n - 1; i >= 0; i--) {
      let sum = b[i];
      for (let j = i + 1; j < n; j++) {
        sum -= A[i][j] * x[j];
      }
      x[i] = sum / A[i][i];
      if (!Number.isFinite(x[i])) {
        return {
          ok: false,
          error: {
            code: 'NUMERICAL_INSTABILITY',
            title: 'Numerical Instability',
            message: 'Solution produced a non-finite value during back-substitution.'
          }
        };
      }
    }

    // Residual verification against original A_in and b_in: ||A_in * x - b_in||_inf
    let maxResidual = 0;
    for (let i = 0; i < n; i++) {
      let ax = 0;
      for (let j = 0; j < n; j++) {
        ax += A_in[i][j] * x[j];
      }
      const res = Math.abs(ax - b_in[i]);
      if (res > maxResidual) maxResidual = res;
    }

    const condEstimate = minPivot > 0 ? maxPivot / minPivot : Infinity;

    return { ok: true, x, maxResidual, condEstimate };
  }

  // --------------------------------------------------------------------------
  // 4. Netlist Validation & Error Helpers
  // --------------------------------------------------------------------------

  function failResult(code, title, message, details) {
    return {
      ok: false,
      error: {
        code,
        title,
        message,
        details: details || null
      }
    };
  }

  /**
   * Normalize and validate raw component records in the netlist.
   */
  function normalizeComponents(rawComponents) {
    const normalized = [];
    for (let i = 0; i < rawComponents.length; i++) {
      const c = rawComponents[i];
      const label = c.label || c.id || (c.type + '_' + (i + 1));

      if (c.type === 'ground') {
        if (!c.n1) {
          return {
            ok: false,
            error: failResult('INVALID_COMPONENT', 'Invalid Ground', `Ground "${label}" is missing a terminal node.`).error
          };
        }
        normalized.push({
          id: c.id || label,
          label,
          type: 'ground',
          n1: String(c.n1)
        });
        continue;
      }

      if (!c.n1 || !c.n2) {
        return {
          ok: false,
          error: failResult('INVALID_COMPONENT', 'Invalid Component Terminals', `Component "${label}" is missing terminal connections.`).error
        };
      }

      if (c.type === 'resistor') {
        const ohms = parseResistance(c.value);
        if (!Number.isFinite(ohms) || ohms <= 0) {
          return {
            ok: false,
            error: failResult(
              'INVALID_VALUE',
              'Invalid Resistance Value',
              `Resistor "${label}" has an invalid resistance (${c.value}). Resistance must be strictly positive (> 0 Ω). Use a wire or closed switch for 0 Ω.`
            ).error
          };
        }
        normalized.push({
          id: c.id || label,
          label,
          type: 'resistor',
          n1: String(c.n1),
          n2: String(c.n2),
          value: ohms
        });
      } else if (c.type === 'voltage_source') {
        const volts = parseVoltage(c.value);
        if (!Number.isFinite(volts)) {
          return {
            ok: false,
            error: failResult(
              'INVALID_VALUE',
              'Invalid Voltage Value',
              `DC Voltage Source "${label}" has an invalid voltage (${c.value}).`
            ).error
          };
        }
        normalized.push({
          id: c.id || label,
          label,
          type: 'voltage_source',
          n1: String(c.n1), // Positive (+) terminal
          n2: String(c.n2), // Negative (-) terminal
          value: volts
        });
      } else if (c.type === 'wire') {
        normalized.push({
          id: c.id || label,
          label,
          type: 'wire',
          n1: String(c.n1),
          n2: String(c.n2)
        });
      } else if (c.type === 'switch') {
        normalized.push({
          id: c.id || label,
          label,
          type: 'switch',
          n1: String(c.n1),
          n2: String(c.n2),
          closed: Boolean(c.closed)
        });
      } else {
        return {
          ok: false,
          error: failResult('UNSUPPORTED_COMPONENT', 'Unsupported Component', `Unknown component type "${c.type}" on "${label}".`).error
        };
      }
    }
    return { ok: true, components: normalized };
  }

  // --------------------------------------------------------------------------
  // 5. Graph Connectivity & Electrical Node Mapping
  // --------------------------------------------------------------------------

  /**
   * Merge terminals connected by wires and closed switches into electrical nodes.
   * All Ground symbols share the single reference node '0' ('GND').
   */
  function buildElectricalNodes(components) {
    const uf = new DisjointSet();
    const grounds = [];

    for (const c of components) {
      uf.add(c.n1);
      if (c.n2 !== undefined) uf.add(c.n2);

      if (c.type === 'ground') {
        grounds.push(c);
      } else if (c.type === 'wire') {
        uf.union(c.n1, c.n2);
      } else if (c.type === 'switch' && c.closed) {
        uf.union(c.n1, c.n2);
      }
    }

    if (grounds.length === 0) {
      return {
        ok: false,
        error: failResult(
          'MISSING_GROUND',
          'Missing Ground Reference',
          'No Ground (0 V) reference was found in the circuit. Add at least one Ground node so all voltages have a 0 V reference.'
        ).error
      };
    }

    // Union all Ground components so multiple Ground symbols represent one 0 V reference node
    const primaryGroundTerminal = grounds[0].n1;
    for (let i = 1; i < grounds.length; i++) {
      uf.union(primaryGroundTerminal, grounds[i].n1);
    }

    const groundRoot = uf.find(primaryGroundTerminal);

    // Assign stable, deterministic names to each merged electrical node
    // Ground is always index 0 ("GND"). Non-ground nodes are N1, N2, ...
    const rootToNodeId = new Map();
    const rootToTerminals = new Map();

    // Sort all terminals deterministically so node numbering is predictable
    const allTerminals = Array.from(uf.parent.keys()).sort();
    for (const t of allTerminals) {
      const r = uf.find(t);
      if (!rootToTerminals.has(r)) rootToTerminals.set(r, []);
      rootToTerminals.get(r).push(t);
    }

    rootToNodeId.set(groundRoot, 'GND');
    const nonGroundRoots = [];
    for (const r of rootToTerminals.keys()) {
      if (r !== groundRoot) nonGroundRoots.push(r);
    }
    // Sort non-ground roots by their first terminal for deterministic labeling
    nonGroundRoots.sort((a, b) => {
      const ta = rootToTerminals.get(a)[0];
      const tb = rootToTerminals.get(b)[0];
      return ta < tb ? -1 : ta > tb ? 1 : 0;
    });

    nonGroundRoots.forEach((r, idx) => {
      rootToNodeId.set(r, 'N' + (idx + 1));
    });

    const nodeOf = (terminal) => rootToNodeId.get(uf.find(terminal));

    return {
      ok: true,
      uf,
      groundRoot,
      rootToNodeId,
      rootToTerminals,
      nonGroundRoots,
      nodeOf
    };
  }

  // --------------------------------------------------------------------------
  // 6. Pre-Matrix Topological Checks (Shorted Sources & Floating Nodes)
  // --------------------------------------------------------------------------

  function detectTopologicalErrors(components, nodeMap) {
    const { nodeOf } = nodeMap;

    // (A) Shorted Voltage Source / Zero-Resistance Voltage Source Loop Check
    // Ideal voltage sources must form a forest on the merged electrical nodes.
    // Any cycle of ideal voltage sources (including self-loops) creates a short
    // or KVL conflict and makes the MNA matrix singular.
    const vsources = components.filter((c) => c.type === 'voltage_source');
    const vsourceGraph = new DisjointSet();

    for (const vs of vsources) {
      const a = nodeOf(vs.n1);
      const b = nodeOf(vs.n2);
      if (a === b) {
        return failResult(
          'SHORTED_VOLTAGE_SOURCE',
          'Shorted Voltage Source',
          `DC Voltage Source "${vs.label}" (${formatVoltage(vs.value)}) is shorted directly across its own terminals at node ${a} (e.g., via a wire, closed switch, or double ground).`
        );
      }
      if (vsourceGraph.find(a) === vsourceGraph.find(b)) {
        return failResult(
          'SHORTED_VOLTAGE_SOURCE',
          'Zero-Resistance Voltage Source Loop',
          `DC Voltage Source "${vs.label}" forms a zero-resistance loop with other ideal voltage source(s) between nodes ${a} and ${b}. Parallel or looped ideal voltage sources violate KVL or produce indeterminate loop currents.`
        );
      }
      vsourceGraph.union(a, b);
    }

    // (B) Floating Node / Disconnected Subcircuit Check
    // Build an adjacency list of conducting branches (resistors + voltage sources)
    // over electrical nodes, then BFS from 'GND'.
    const adj = new Map();
    const addEdge = (u, v) => {
      if (!adj.has(u)) adj.set(u, []);
      if (!adj.has(v)) adj.set(v, []);
      adj.get(u).push(v);
      adj.get(v).push(u);
    };

    const activeComponents = [];
    for (const c of components) {
      if (c.type === 'resistor' || c.type === 'voltage_source') {
        const u = nodeOf(c.n1);
        const v = nodeOf(c.n2);
        addEdge(u, v);
        activeComponents.push(c);
      }
    }

    const reachable = new Set(['GND']);
    const queue = ['GND'];
    while (queue.length > 0) {
      const curr = queue.shift();
      const neighbors = adj.get(curr) || [];
      for (const nxt of neighbors) {
        if (!reachable.has(nxt)) {
          reachable.add(nxt);
          queue.push(nxt);
        }
      }
    }

    // Check if any resistor or voltage source touches an ungrounded node
    const floatingComps = [];
    const floatingNodes = new Set();
    for (const c of activeComponents) {
      const u = nodeOf(c.n1);
      const v = nodeOf(c.n2);
      if (!reachable.has(u)) {
        floatingNodes.add(u);
        floatingComps.push(`${c.label} (${u})`);
      }
      if (!reachable.has(v)) {
        floatingNodes.add(v);
        floatingComps.push(`${c.label} (${v})`);
      }
    }

    if (floatingNodes.size > 0) {
      const nodeList = Array.from(floatingNodes).join(', ');
      const compList = Array.from(new Set(floatingComps)).slice(0, 4).join(', ');
      return failResult(
        'FLOATING_NODE',
        'Floating Node / Missing DC Path to Ground',
        `Electrical node(s) ${nodeList} have no valid DC path to Ground (0 V)—for example, isolated behind an open switch or inside a disconnected subcircuit. Affected: ${compList}.`
      );
    }

    // Also check if there are completely disconnected wire/switch islands with no active components
    // and no path to GND (e.g., user only placed a floating switch or wire).
    const allNodes = new Set(nodeMap.rootToNodeId.values());
    const ungroundedStubs = [];
    for (const c of components) {
      if (c.type === 'wire' || c.type === 'switch') {
        const u = nodeOf(c.n1);
        const v = nodeOf(c.n2);
        // If neither end connects to GND or any grounded active node, it's completely floating
        if (!reachable.has(u) && !reachable.has(v)) {
          ungroundedStubs.push(`${c.label} (${u}, ${v})`);
        }
      }
    }
    if (ungroundedStubs.length > 0 && activeComponents.length === 0) {
      return failResult(
        'FLOATING_NODE',
        'Floating Component / No Grounded Circuit',
        `Wire/switch element(s) ${ungroundedStubs.join(', ')} are disconnected from Ground and have no active circuit path.`
      );
    }

    // Collect non-fatal warnings for open-circuited dangling terminals (degree 1)
    const warnings = [];
    const terminalDegree = new Map();
    for (const c of components) {
      if (c.type === 'resistor' || c.type === 'voltage_source') {
        const u = nodeOf(c.n1);
        const v = nodeOf(c.n2);
        terminalDegree.set(u, (terminalDegree.get(u) || 0) + 1);
        terminalDegree.set(v, (terminalDegree.get(v) || 0) + 1);
      } else if (c.type === 'switch' && !c.closed) {
        // Open switch attaches as a visible terminal, though it carries 0 A
      }
    }
    for (const c of activeComponents) {
      const u = nodeOf(c.n1);
      const v = nodeOf(c.n2);
      if ((u !== 'GND' && terminalDegree.get(u) === 1) || (v !== 'GND' && terminalDegree.get(v) === 1)) {
        const openNode = (u !== 'GND' && terminalDegree.get(u) === 1) ? u : v;
        warnings.push(
          `Open branch at ${openNode}: "${c.label}" has an open-circuited end and carries 0 A.`
        );
      }
    }

    return { ok: true, warnings, reachable };
  }

  // --------------------------------------------------------------------------
  // 7. MNA Matrix Assembly: A · x = z
  // --------------------------------------------------------------------------

  /**
   * Assemble the Modified Nodal Analysis matrix system:
   *   A = [ G  B ]   x = [ v ]   z = [ 0 ]
   *       [ C  D ]       [ i ]       [ E ]
   */
  function assembleMnaSystem(components, nodeMap, reachable) {
    const { nodeOf } = nodeMap;

    // Only include non-ground nodes that participate in the grounded active circuit
    const activeNodes = Array.from(reachable)
      .filter((id) => id !== 'GND')
      .sort((a, b) => {
        const na = parseInt(a.slice(1), 10);
        const nb = parseInt(b.slice(1), 10);
        return na - nb;
      });

    const nodeIndex = new Map();
    activeNodes.forEach((nodeId, idx) => nodeIndex.set(nodeId, idx));

    const vsources = components.filter((c) => c.type === 'voltage_source');
    const N = activeNodes.length;
    const M = vsources.length;
    const size = N + M;

    const A = Array.from({ length: size }, () => new Array(size).fill(0));
    const z = new Array(size).fill(0);

    // Stamp Resistors into G (top-left N×N block)
    for (const c of components) {
      if (c.type !== 'resistor') continue;
      const g = 1 / c.value;
      const i = nodeIndex.get(nodeOf(c.n1));
      const j = nodeIndex.get(nodeOf(c.n2));

      if (i !== undefined) A[i][i] += g;
      if (j !== undefined) A[j][j] += g;
      if (i !== undefined && j !== undefined) {
        A[i][j] -= g;
        A[j][i] -= g;
      }
    }

    // Stamp Independent DC Voltage Sources into B, C, and z
    // Convention: n1 = (+), n2 = (-), V(n1) - V(n2) = V_s
    // Unknown i_Vk = current flowing from (+) to (-) inside the source:
    //   - Leaves node n1 (+1 in KCL row for n1)
    //   - Enters node n2 (-1 in KCL row for n2)
    vsources.forEach((vs, k) => {
      const rowCol = N + k;
      const i = nodeIndex.get(nodeOf(vs.n1));
      const j = nodeIndex.get(nodeOf(vs.n2));

      if (i !== undefined) {
        A[i][rowCol] += 1;
        A[rowCol][i] += 1;
      }
      if (j !== undefined) {
        A[j][rowCol] -= 1;
        A[rowCol][j] -= 1;
      }
      z[rowCol] = vs.value;
    });

    const unknownLabels = [
      ...activeNodes.map((id) => `V(${id})`),
      ...vsources.map((vs) => `I(${vs.label})`)
    ];

    return { A, z, N, M, activeNodes, nodeIndex, vsources, unknownLabels };
  }

  // --------------------------------------------------------------------------
  // 8. Closed-Switch Cut-Edge Current Computation (Bonus Clarity)
  // --------------------------------------------------------------------------

  /**
   * Computes exact current through a closed switch if it is a bridge (cut-edge)
   * within its merged electrical node's wire/switch subgraph.
   * Returns null if the switch is inside a zero-ohm parallel loop (indeterminate split).
   */
  function computeClosedSwitchCurrent(sw, components, nodeOf, nodeVoltages, vsourceCurrents) {
    const targetNode = nodeOf(sw.n1);

    // Build zero-ohm subgraph (wires + closed switches) belonging to targetNode
    const zeroEdges = [];
    for (const c of components) {
      if (c.type === 'wire' || (c.type === 'switch' && c.closed)) {
        if (nodeOf(c.n1) === targetNode) {
          zeroEdges.push(c);
        }
      }
    }

    // Remove `sw` and check if sw.n1 and sw.n2 become disconnected in zeroEdges
    const adj = new Map();
    for (const e of zeroEdges) {
      if (e.id === sw.id) continue;
      if (!adj.has(e.n1)) adj.set(e.n1, []);
      if (!adj.has(e.n2)) adj.set(e.n2, []);
      adj.get(e.n1).push(e.n2);
      adj.get(e.n2).push(e.n1);
    }

    // BFS from sw.n1 without using `sw`
    const side1 = new Set([sw.n1]);
    const q = [sw.n1];
    while (q.length > 0) {
      const cur = q.shift();
      for (const nxt of adj.get(cur) || []) {
        if (!side1.has(nxt)) {
          side1.add(nxt);
          q.push(nxt);
        }
      }
    }

    if (side1.has(sw.n2)) {
      // Parallel zero-ohm path exists: current division between zero-ohm paths is indeterminate
      return null;
    }

    // By KCL on `side1`, current leaving `side1` through `sw` (n1 -> n2) equals
    // the negative sum of all active branch currents leaving `side1`!
    let netCurrentLeavingSide1 = 0;
    for (const c of components) {
      if (c.type === 'resistor') {
        const v1 = nodeVoltages[nodeOf(c.n1)] || 0;
        const v2 = nodeVoltages[nodeOf(c.n2)] || 0;
        const i12 = (v1 - v2) / c.value; // current from n1 -> n2
        if (side1.has(c.n1)) netCurrentLeavingSide1 += i12;
        if (side1.has(c.n2)) netCurrentLeavingSide1 -= i12;
      } else if (c.type === 'voltage_source') {
        const i12 = vsourceCurrents.get(c.id) || 0; // current from n1(+) -> n2(-)
        if (side1.has(c.n1)) netCurrentLeavingSide1 += i12;
        if (side1.has(c.n2)) netCurrentLeavingSide1 -= i12;
      }
    }

    // Current flowing through switch from n1 -> n2 balances netCurrentLeavingSide1
    return -netCurrentLeavingSide1;
  }

  // --------------------------------------------------------------------------
  // 9. Public Entry Point: solveCircuit(netlist)
  // --------------------------------------------------------------------------

  /**
   * Solve an arbitrary DC circuit netlist using Modified Nodal Analysis (MNA).
   *
   * @param {{ components: Array<object> }} netlist
   * @returns {object} Comprehensive solution or structured diagnostic error
   */
  function solveCircuit(netlist) {
    if (!netlist || !Array.isArray(netlist.components)) {
      return failResult('INVALID_NETLIST', 'Invalid Netlist', 'Expected { components: [...] }.');
    }

    if (netlist.components.length === 0) {
      return failResult('EMPTY_CIRCUIT', 'Empty Circuit', 'Add components to the schematic before solving.');
    }

    // Phase 1: Normalize and validate component values
    const norm = normalizeComponents(netlist.components);
    if (!norm.ok) return { ok: false, error: norm.error };
    const components = norm.components;

    // Phase 2: Merge ideal wires & closed switches into electrical nodes
    const nodeMap = buildElectricalNodes(components);
    if (!nodeMap.ok) return { ok: false, error: nodeMap.error };

    // Phase 3: Check topological errors (shorted voltage sources, floating nodes)
    const topo = detectTopologicalErrors(components, nodeMap);
    if (!topo.ok) return topo;

    // Phase 4: Assemble G · x = z
    const mna = assembleMnaSystem(components, nodeMap, topo.reachable);

    // Handle edge case: only Ground (or Ground + wires/switches) with 0 unknowns
    if (mna.A.length === 0) {
      return {
        ok: true,
        warnings: ['No resistors or voltage sources found. All connected nodes sit at 0 V.'],
        nodes: [{ id: 'GND', voltage: 0, isGround: true, terminals: nodeMap.rootToTerminals.get(nodeMap.groundRoot) || [] }],
        nodeVoltages: { GND: 0 },
        terminalToNode: buildTerminalToNodeMap(nodeMap),
        branches: [],
        powerSummary: { supplied: 0, dissipated: 0, balanceError: 0 },
        mna: { A: [], z: [], x: [], unknownLabels: [], N: 0, M: 0, maxResidual: 0, condEstimate: 1 }
      };
    }

    // Phase 5: Solve A · x = z using Gaussian Elimination with Partial Pivoting
    const lin = gaussianElimination(mna.A, mna.z);
    if (!lin.ok) return { ok: false, error: lin.error };

    const warnings = topo.warnings.slice();
    if (lin.maxResidual > 1e-6) {
      warnings.push(
        `High numerical residual (${lin.maxResidual.toExponential(2)}). Circuit values span an extreme dynamic range.`
      );
    }

    // Phase 6: Extract Node Voltages, Branch Currents, Power & Energy Balance
    const nodeVoltages = { GND: 0 };
    mna.activeNodes.forEach((nodeId, idx) => {
      const v = Math.abs(lin.x[idx]) < 1e-13 ? 0 : lin.x[idx];
      nodeVoltages[nodeId] = v;
    });

    const nodes = [
      {
        id: 'GND',
        voltage: 0,
        isGround: true,
        terminals: nodeMap.rootToTerminals.get(nodeMap.groundRoot) || []
      }
    ];
    for (const nodeId of mna.activeNodes) {
      // Find terminals belonging to this nodeId
      let terminals = [];
      for (const [root, id] of nodeMap.rootToNodeId.entries()) {
        if (id === nodeId) {
          terminals = nodeMap.rootToTerminals.get(root) || [];
          break;
        }
      }
      nodes.push({
        id: nodeId,
        voltage: nodeVoltages[nodeId],
        isGround: false,
        terminals
      });
    }

    const vsourceCurrents = new Map();
    mna.vsources.forEach((vs, k) => {
      const rawI = lin.x[mna.N + k];
      vsourceCurrents.set(vs.id, Math.abs(rawI) < 1e-14 ? 0 : rawI);
    });

    const branches = [];
    let totalSupplied = 0;
    let totalDissipated = 0;

    for (const c of components) {
      if (c.type === 'resistor') {
        const fromNode = nodeMap.nodeOf(c.n1);
        const toNode = nodeMap.nodeOf(c.n2);
        const v1 = nodeVoltages[fromNode] || 0;
        const v2 = nodeVoltages[toNode] || 0;
        const vDrop = v1 - v2;
        const current = vDrop / c.value; // signed current from n1 -> n2
        const absCurrent = Math.abs(current) < 1e-14 ? 0 : Math.abs(current);
        const power = current * current * c.value; // I^2 * R = V * I >= 0
        totalDissipated += power;

        const dirFrom = current >= 0 ? fromNode : toNode;
        const dirTo = current >= 0 ? toNode : fromNode;

        branches.push({
          id: c.id,
          label: c.label,
          type: 'resistor',
          fromNode,
          toNode,
          n1: c.n1,
          n2: c.n2,
          resistance: c.value,
          voltageDrop: vDrop,
          signedCurrent: Math.abs(current) < 1e-14 ? 0 : current, // positive = n1 -> n2
          currentMagnitude: absCurrent,
          direction: absCurrent === 0 ? `${fromNode} — ${toNode} (0 A)` : `${dirFrom} → ${dirTo}`,
          power,
          powerRole: 'dissipated'
        });
      } else if (c.type === 'voltage_source') {
        const posNode = nodeMap.nodeOf(c.n1);
        const negNode = nodeMap.nodeOf(c.n2);
        // Passive sign convention in MNA: i_Vs flows + -> - inside source.
        // Therefore current delivered OUT of (+) terminal is -i_Vs.
        const iPassive = vsourceCurrents.get(c.id) || 0;
        const iDelivered = Math.abs(-iPassive) < 1e-14 ? 0 : -iPassive;
        const powerDelivered = c.value * iDelivered;

        if (powerDelivered >= 0) {
          totalSupplied += powerDelivered;
        } else {
          totalDissipated += -powerDelivered; // Source is absorbing power (being charged)
        }

        const dirText =
          Math.abs(iDelivered) === 0
            ? `${negNode} — ${posNode} (0 A)`
            : iDelivered > 0
              ? `${negNode}(−) → ${posNode}(+) (delivering)`
              : `${posNode}(+) → ${negNode}(−) (absorbing)`;

        branches.push({
          id: c.id,
          label: c.label,
          type: 'voltage_source',
          fromNode: posNode,
          toNode: negNode,
          n1: c.n1,
          n2: c.n2,
          voltage: c.value,
          mnaCurrent: iPassive,
          deliveredCurrent: iDelivered,
          currentMagnitude: Math.abs(iDelivered),
          direction: dirText,
          power: Math.abs(powerDelivered),
          signedPowerDelivered: powerDelivered,
          powerRole: powerDelivered >= 0 ? 'supplied' : 'absorbed'
        });
      } else if (c.type === 'switch') {
        const fromNode = nodeMap.nodeOf(c.n1);
        const toNode = nodeMap.nodeOf(c.n2);
        if (!c.closed) {
          branches.push({
            id: c.id,
            label: c.label,
            type: 'switch',
            closed: false,
            fromNode,
            toNode,
            n1: c.n1,
            n2: c.n2,
            signedCurrent: 0,
            currentMagnitude: 0,
            direction: 'Open circuit (0 A)',
            power: 0,
            powerRole: 'none'
          });
        } else {
          const iSw = computeClosedSwitchCurrent(c, components, nodeMap.nodeOf, nodeVoltages, vsourceCurrents);
          if (iSw === null) {
            branches.push({
              id: c.id,
              label: c.label,
              type: 'switch',
              closed: true,
              fromNode,
              toNode,
              n1: c.n1,
              n2: c.n2,
              signedCurrent: null,
              currentMagnitude: null,
              direction: `Closed (${fromNode} short, parallel 0 Ω loop)`,
              power: 0,
              powerRole: 'none'
            });
          } else {
            const cleanI = Math.abs(iSw) < 1e-14 ? 0 : iSw;
            branches.push({
              id: c.id,
              label: c.label,
              type: 'switch',
              closed: true,
              fromNode,
              toNode,
              n1: c.n1,
              n2: c.n2,
              signedCurrent: cleanI,
              currentMagnitude: Math.abs(cleanI),
              direction: cleanI === 0 ? `Closed at ${fromNode} (0 A)` : `Closed at ${fromNode} (${formatCurrent(Math.abs(cleanI))})`,
              power: 0,
              powerRole: 'none'
            });
          }
        }
      }
    }

    return {
      ok: true,
      warnings,
      nodes,
      nodeVoltages,
      terminalToNode: buildTerminalToNodeMap(nodeMap),
      branches,
      powerSummary: {
        supplied: totalSupplied,
        dissipated: totalDissipated,
        balanceError: Math.abs(totalSupplied - totalDissipated)
      },
      mna: {
        A: mna.A,
        z: mna.z,
        x: lin.x,
        unknownLabels: mna.unknownLabels,
        N: mna.N,
        M: mna.M,
        maxResidual: lin.maxResidual,
        condEstimate: lin.condEstimate
      }
    };
  }

  function buildTerminalToNodeMap(nodeMap) {
    const map = {};
    for (const root of nodeMap.rootToTerminals.keys()) {
      const nodeId = nodeMap.rootToNodeId.get(root);
      for (const term of nodeMap.rootToTerminals.get(root)) {
        map[term] = nodeId;
      }
    }
    return map;
  }

  return {
    solveCircuit,
    gaussianElimination,
    parseResistance,
    parseVoltage,
    formatSI,
    formatResistance,
    formatVoltage,
    formatCurrent,
    formatPower
  };
});
