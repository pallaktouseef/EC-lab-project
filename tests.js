/**
 * ============================================================================
 * Built-In Verification Test Suite for the DC MNA Solver
 * ============================================================================
 *
 * Compares hand-calculated expected values against solveCircuit(netlist) outputs,
 * and verifies error detection for Missing Ground, Floating Nodes, and Shorted
 * Voltage Sources.
 *
 * Works in both Browser (<script src="tests.js">) and Node.js (`node tests.js`).
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    const solver = require('./solver.js');
    module.exports = factory(solver);
  } else {
    root.MNATests = factory(root.MNASolver);
  }
})(typeof self !== 'undefined' ? self : this, function (Solver) {
  'use strict';

  function approxEqual(actual, expected, tol) {
    const t = tol !== undefined ? tol : 1e-6;
    return Math.abs(actual - expected) <= t * Math.max(1, Math.abs(expected));
  }

  function findBranch(result, id) {
    return result.branches.find((b) => b.id === id);
  }

  const TEST_CASES = [
    {
      name: '1. Series Divider: 12 V + two 1 kΩ resistors (Expected: 6 mA)',
      netlist: {
        components: [
          { id: 'V1', label: 'V1', type: 'voltage_source', n1: 'A', n2: 'G', value: 12 },
          { id: 'R1', label: 'R1', type: 'resistor', n1: 'A', n2: 'B', value: '1 kΩ' },
          { id: 'R2', label: 'R2', type: 'resistor', n1: 'B', n2: 'G', value: '1k' },
          { id: 'GND1', label: 'GND1', type: 'ground', n1: 'G' }
        ]
      },
      verify(res) {
        if (!res.ok) return { pass: false, detail: 'Unexpected error: ' + res.error.message };
        const vA = res.nodeVoltages[res.terminalToNode['A']];
        const vB = res.nodeVoltages[res.terminalToNode['B']];
        const r1 = findBranch(res, 'R1');
        const r2 = findBranch(res, 'R2');
        const v1 = findBranch(res, 'V1');

        const checks = [
          { label: 'V(node A)', expected: 12, actual: vA, unit: 'V' },
          { label: 'V(midpoint B)', expected: 6, actual: vB, unit: 'V' },
          { label: 'I(R1)', expected: 0.006, actual: r1.currentMagnitude, unit: 'A' },
          { label: 'I(R2)', expected: 0.006, actual: r2.currentMagnitude, unit: 'A' },
          { label: 'I(V1 delivered)', expected: 0.006, actual: v1.deliveredCurrent, unit: 'A' },
          { label: 'P(R1)', expected: 0.036, actual: r1.power, unit: 'W' },
          { label: 'P(V1 supplied)', expected: 0.072, actual: v1.power, unit: 'W' }
        ];
        return evaluateChecks(checks);
      }
    },

    {
      name: '2. Parallel Resistors: 10 V across 1 kΩ || 1 kΩ (Expected: 10 mA each, 20 mA total)',
      netlist: {
        components: [
          { id: 'V1', label: 'V1', type: 'voltage_source', n1: 'TOP', n2: 'BOT', value: 10 },
          { id: 'W1', label: 'W1', type: 'wire', n1: 'TOP', n2: 'T2' },
          { id: 'R1', label: 'R1', type: 'resistor', n1: 'TOP', n2: 'BOT', value: 1000 },
          { id: 'R2', label: 'R2', type: 'resistor', n1: 'T2', n2: 'BOT', value: '1k' },
          { id: 'GND1', label: 'GND1', type: 'ground', n1: 'BOT' }
        ]
      },
      verify(res) {
        if (!res.ok) return { pass: false, detail: 'Unexpected error: ' + res.error.message };
        const r1 = findBranch(res, 'R1');
        const r2 = findBranch(res, 'R2');
        const v1 = findBranch(res, 'V1');
        return evaluateChecks([
          { label: 'I(R1)', expected: 0.01, actual: r1.currentMagnitude, unit: 'A' },
          { label: 'I(R2)', expected: 0.01, actual: r2.currentMagnitude, unit: 'A' },
          { label: 'I(V1 total)', expected: 0.02, actual: v1.deliveredCurrent, unit: 'A' },
          { label: 'P(total dissipated)', expected: 0.2, actual: res.powerSummary.dissipated, unit: 'W' }
        ]);
      }
    },

    {
      name: '3. Mixed Series-Parallel: 12 V -> 1 kΩ -> (2 kΩ || 2 kΩ)',
      netlist: {
        components: [
          { id: 'V1', label: 'V1', type: 'voltage_source', n1: 'N_SRC', n2: 'GND', value: 12 },
          { id: 'R1', label: 'R1', type: 'resistor', n1: 'N_SRC', n2: 'N_MID', value: '1k' },
          { id: 'R2', label: 'R2', type: 'resistor', n1: 'N_MID', n2: 'GND', value: '2k' },
          { id: 'R3', label: 'R3', type: 'resistor', n1: 'N_MID', n2: 'GND', value: '2k' },
          { id: 'GND1', label: 'GND1', type: 'ground', n1: 'GND' }
        ]
      },
      verify(res) {
        if (!res.ok) return { pass: false, detail: 'Unexpected error: ' + res.error.message };
        const vMid = res.nodeVoltages[res.terminalToNode['N_MID']];
        const r1 = findBranch(res, 'R1');
        const r2 = findBranch(res, 'R2');
        const r3 = findBranch(res, 'R3');
        return evaluateChecks([
          { label: 'V(N_MID)', expected: 6, actual: vMid, unit: 'V' },
          { label: 'I(R1)', expected: 0.006, actual: r1.currentMagnitude, unit: 'A' },
          { label: 'I(R2)', expected: 0.003, actual: r2.currentMagnitude, unit: 'A' },
          { label: 'I(R3)', expected: 0.003, actual: r3.currentMagnitude, unit: 'A' }
        ]);
      }
    },

    {
      name: '4. Unbalanced Wheatstone Bridge (10 V; non-series-parallel MNA proof)',
      netlist: {
        components: [
          { id: 'V1', label: 'V1', type: 'voltage_source', n1: 'TOP', n2: 'GND', value: 10 },
          { id: 'R1', label: 'R1', type: 'resistor', n1: 'TOP', n2: 'LEFT', value: '1k' },
          { id: 'R2', label: 'R2', type: 'resistor', n1: 'LEFT', n2: 'GND', value: '2k' },
          { id: 'R3', label: 'R3', type: 'resistor', n1: 'TOP', n2: 'RIGHT', value: '2k' },
          { id: 'R4', label: 'R4', type: 'resistor', n1: 'RIGHT', n2: 'GND', value: '1k' },
          { id: 'R5', label: 'R5', type: 'resistor', n1: 'LEFT', n2: 'RIGHT', value: '1k' },
          { id: 'GND1', label: 'GND1', type: 'ground', n1: 'GND' }
        ]
      },
      verify(res) {
        if (!res.ok) return { pass: false, detail: 'Unexpected error: ' + res.error.message };
        const vLeft = res.nodeVoltages[res.terminalToNode['LEFT']];
        const vRight = res.nodeVoltages[res.terminalToNode['RIGHT']];
        const r5 = findBranch(res, 'R5');
        const v1 = findBranch(res, 'V1');
        return evaluateChecks([
          { label: 'V(LEFT)', expected: 40 / 7, actual: vLeft, unit: 'V' },
          { label: 'V(RIGHT)', expected: 30 / 7, actual: vRight, unit: 'V' },
          { label: 'I(Bridge R5)', expected: 0.01 / 7, actual: r5.currentMagnitude, unit: 'A' },
          { label: 'I(V1 source)', expected: 0.05 / 7, actual: v1.deliveredCurrent, unit: 'A' }
        ]);
      }
    },

    {
      name: '5. 2-Loop Circuit with Floating Non-Ground 4 V Source (Supernode MNA check)',
      netlist: {
        components: [
          { id: 'V1', label: 'V1', type: 'voltage_source', n1: 'N1', n2: 'GND', value: 12 },
          { id: 'R1', label: 'R1', type: 'resistor', n1: 'N1', n2: 'N2', value: '1k' },
          { id: 'V2', label: 'V2', type: 'voltage_source', n1: 'N2', n2: 'N3', value: 4 },
          { id: 'R2', label: 'R2', type: 'resistor', n1: 'N2', n2: 'GND', value: '2k' },
          { id: 'R3', label: 'R3', type: 'resistor', n1: 'N3', n2: 'GND', value: '2k' },
          { id: 'GND1', label: 'GND1', type: 'ground', n1: 'GND' }
        ]
      },
      verify(res) {
        if (!res.ok) return { pass: false, detail: 'Unexpected error: ' + res.error.message };
        const v2 = res.nodeVoltages[res.terminalToNode['N2']];
        const v3 = res.nodeVoltages[res.terminalToNode['N3']];
        const r1 = findBranch(res, 'R1');
        const r2 = findBranch(res, 'R2');
        const r3 = findBranch(res, 'R3');
        const vs2 = findBranch(res, 'V2');
        return evaluateChecks([
          { label: 'V(N2)', expected: 7, actual: v2, unit: 'V' },
          { label: 'V(N3)', expected: 3, actual: v3, unit: 'V' },
          { label: 'I(R1)', expected: 0.005, actual: r1.currentMagnitude, unit: 'A' },
          { label: 'I(R2)', expected: 0.0035, actual: r2.currentMagnitude, unit: 'A' },
          { label: 'I(R3)', expected: 0.0015, actual: r3.currentMagnitude, unit: 'A' },
          { label: 'I(V2 absorbed)', expected: 0.0015, actual: vs2.currentMagnitude, unit: 'A' }
        ]);
      }
    },

    {
      name: '6. Switch Open vs Closed (12 V -> SW1 -> 1 kΩ -> GND)',
      netlist: null,
      runCustom() {
        const base = (closed) => ({
          components: [
            { id: 'V1', label: 'V1', type: 'voltage_source', n1: 'A', n2: 'G', value: 12 },
            { id: 'SW1', label: 'SW1', type: 'switch', n1: 'A', n2: 'B', closed },
            { id: 'R1', label: 'R1', type: 'resistor', n1: 'B', n2: 'G', value: '1k' },
            { id: 'GND1', label: 'GND1', type: 'ground', n1: 'G' }
          ]
        });
        const openRes = Solver.solveCircuit(base(false));
        const closedRes = Solver.solveCircuit(base(true));
        if (!openRes.ok) return { pass: false, detail: 'Open switch solve failed: ' + openRes.error.message };
        if (!closedRes.ok) return { pass: false, detail: 'Closed switch solve failed: ' + closedRes.error.message };

        return evaluateChecks([
          { label: 'Open: V(B)', expected: 0, actual: openRes.nodeVoltages[openRes.terminalToNode['B']], unit: 'V' },
          { label: 'Open: I(R1)', expected: 0, actual: findBranch(openRes, 'R1').currentMagnitude, unit: 'A' },
          { label: 'Closed: V(B)', expected: 12, actual: closedRes.nodeVoltages[closedRes.terminalToNode['B']], unit: 'V' },
          { label: 'Closed: I(R1)', expected: 0.012, actual: findBranch(closedRes, 'R1').currentMagnitude, unit: 'A' },
          { label: 'Closed: I(SW1)', expected: 0.012, actual: findBranch(closedRes, 'SW1').currentMagnitude, unit: 'A' }
        ]);
      }
    },

    {
      name: '7. Unit Scaling (MΩ & kΩ): 10 V across 1 MΩ -> 10 µA',
      netlist: {
        components: [
          { id: 'V1', label: 'V1', type: 'voltage_source', n1: 'A', n2: 'G', value: 10 },
          { id: 'R1', label: 'R1', type: 'resistor', n1: 'A', n2: 'G', value: '1 MΩ' },
          { id: 'GND1', label: 'GND1', type: 'ground', n1: 'G' }
        ]
      },
      verify(res) {
        if (!res.ok) return { pass: false, detail: 'Unexpected error: ' + res.error.message };
        const r1 = findBranch(res, 'R1');
        return evaluateChecks([
          { label: 'I(1 MΩ)', expected: 1e-5, actual: r1.currentMagnitude, unit: 'A' },
          { label: 'P(1 MΩ)', expected: 1e-4, actual: r1.power, unit: 'W' }
        ]);
      }
    },

    {
      name: '8. Error Detection: Missing Ground',
      netlist: {
        components: [
          { id: 'V1', label: 'V1', type: 'voltage_source', n1: 'A', n2: 'B', value: 9 },
          { id: 'R1', label: 'R1', type: 'resistor', n1: 'A', n2: 'B', value: '1k' }
        ]
      },
      verify(res) {
        const pass = !res.ok && res.error && res.error.code === 'MISSING_GROUND';
        return {
          pass,
          detail: pass
            ? `Correctly detected MISSING_GROUND: "${res.error.title}"`
            : `Expected MISSING_GROUND, got ${res.ok ? 'success' : res.error.code}`
        };
      }
    },

    {
      name: '9. Error Detection: Floating Node Behind Open Switch',
      netlist: {
        components: [
          { id: 'V1', label: 'V1', type: 'voltage_source', n1: 'A', n2: 'G', value: 12 },
          { id: 'SW1', label: 'SW1', type: 'switch', n1: 'A', n2: 'B', closed: false },
          { id: 'R1', label: 'R1', type: 'resistor', n1: 'B', n2: 'C', value: '1k' },
          { id: 'GND1', label: 'GND1', type: 'ground', n1: 'G' }
        ]
      },
      verify(res) {
        const pass = !res.ok && res.error && res.error.code === 'FLOATING_NODE';
        return {
          pass,
          detail: pass
            ? `Correctly detected FLOATING_NODE: "${res.error.title}"`
            : `Expected FLOATING_NODE, got ${res.ok ? 'success' : res.error.code}`
        };
      }
    },

    {
      name: '10. Error Detection: Shorted Voltage Source (Direct & Parallel Loop)',
      netlist: null,
      runCustom() {
        const directShort = Solver.solveCircuit({
          components: [
            { id: 'V1', label: 'V1', type: 'voltage_source', n1: 'A', n2: 'G', value: 5 },
            { id: 'W1', label: 'W1', type: 'wire', n1: 'A', n2: 'G' },
            { id: 'GND1', label: 'GND1', type: 'ground', n1: 'G' }
          ]
        });
        const parallelLoop = Solver.solveCircuit({
          components: [
            { id: 'V1', label: 'V1', type: 'voltage_source', n1: 'A', n2: 'G', value: 12 },
            { id: 'V2', label: 'V2', type: 'voltage_source', n1: 'A', n2: 'G', value: 5 },
            { id: 'GND1', label: 'GND1', type: 'ground', n1: 'G' }
          ]
        });
        const ok1 = !directShort.ok && directShort.error.code === 'SHORTED_VOLTAGE_SOURCE';
        const ok2 = !parallelLoop.ok && parallelLoop.error.code === 'SHORTED_VOLTAGE_SOURCE';
        return {
          pass: ok1 && ok2,
          detail:
            ok1 && ok2
              ? 'Correctly detected both direct short and conflicting parallel voltage sources.'
              : `Direct=${directShort.ok ? 'ok' : directShort.error.code}, Loop=${parallelLoop.ok ? 'ok' : parallelLoop.error.code}`
        };
      }
    },

    {
      name: '11. Switch Series Divider: Open 0 mA, Closed 6 mA (flips while running)',
      netlist: null,
      runCustom() {
        const sw = { id: 'SW1', label: 'SW1', type: 'switch', n1: 'A', n2: 'B', closed: false };
        const netlist = {
          components: [
            { id: 'V1', label: 'V1', type: 'voltage_source', n1: 'A', n2: 'G', value: 12 },
            sw,
            { id: 'R1', label: 'R1', type: 'resistor', n1: 'B', n2: 'C', value: '1k' },
            { id: 'R2', label: 'R2', type: 'resistor', n1: 'C', n2: 'G', value: '1k' },
            { id: 'GND1', label: 'GND1', type: 'ground', n1: 'G' }
          ]
        };

        const openRes = Solver.solveCircuit(netlist);
        if (!openRes.ok) return { pass: false, detail: 'Open switch solve failed: ' + openRes.error.message };

        // Flip closed while running
        sw.closed = true;
        const closedRes = Solver.solveCircuit(netlist);
        if (!closedRes.ok) return { pass: false, detail: 'Closed switch solve failed: ' + closedRes.error.message };

        // Flip open again while running
        sw.closed = false;
        const reopenedRes = Solver.solveCircuit(netlist);
        if (!reopenedRes.ok) return { pass: false, detail: 'Re-opened switch solve failed: ' + reopenedRes.error.message };

        return evaluateChecks([
          { label: 'Open: I(SW1)', expected: 0, actual: findBranch(openRes, 'SW1').currentMagnitude, unit: 'A' },
          { label: 'Open: I(R1)', expected: 0, actual: findBranch(openRes, 'R1').currentMagnitude, unit: 'A' },
          { label: 'Open: V(C)', expected: 0, actual: openRes.nodeVoltages[openRes.terminalToNode['C']], unit: 'V' },
          { label: 'Closed: I(SW1)', expected: 0.006, actual: findBranch(closedRes, 'SW1').currentMagnitude, unit: 'A' },
          { label: 'Closed: I(R1)', expected: 0.006, actual: findBranch(closedRes, 'R1').currentMagnitude, unit: 'A' },
          { label: 'Closed: I(R2)', expected: 0.006, actual: findBranch(closedRes, 'R2').currentMagnitude, unit: 'A' },
          { label: 'Closed: V(C)', expected: 6, actual: closedRes.nodeVoltages[closedRes.terminalToNode['C']], unit: 'V' },
          { label: 'Re-opened: I(SW1)', expected: 0, actual: findBranch(reopenedRes, 'SW1').currentMagnitude, unit: 'A' },
          { label: 'Re-opened: I(R1)', expected: 0, actual: findBranch(reopenedRes, 'R1').currentMagnitude, unit: 'A' }
        ]);
      }
    }
  ];

  function evaluateChecks(checks) {
    const lines = [];
    let allPass = true;
    for (const c of checks) {
      const ok = approxEqual(c.actual, c.expected, 1e-6);
      if (!ok) allPass = false;
      const expStr = Solver.formatSI(c.expected, c.unit, 4);
      const actStr = Solver.formatSI(c.actual, c.unit, 4);
      lines.push(`${ok ? '✓' : '✗'} ${c.label}: expected ${expStr}, got ${actStr}`);
    }
    return { pass: allPass, detail: lines.join(' | '), checks };
  }

  function runTestSuite() {
    const results = [];
    let passed = 0;

    console.group('=== DC MNA Solver Verification Test Suite ===');
    for (const tc of TEST_CASES) {
      const outcome = tc.runCustom ? tc.runCustom() : tc.verify(Solver.solveCircuit(tc.netlist));
      if (outcome.pass) passed++;
      results.push({
        name: tc.name,
        pass: outcome.pass,
        detail: outcome.detail
      });
      const prefix = outcome.pass ? '[PASS]' : '[FAIL]';
      console.log(`${prefix} ${tc.name}\n       ${outcome.detail}`);
    }
    console.log(`Summary: ${passed}/${TEST_CASES.length} tests passed.`);
    console.groupEnd();

    return {
      total: TEST_CASES.length,
      passed,
      failed: TEST_CASES.length - passed,
      results
    };
  }

  // Auto-run if executed directly via `node tests.js`
  if (typeof require === 'function' && typeof module === 'object' && require.main === module) {
    const summary = runTestSuite();
    if (summary.failed > 0) {
      process.exitCode = 1;
    }
  }

  return { runTestSuite, TEST_CASES };
});
