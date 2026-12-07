/**
 * ============================================================================
 * Interactive DC Schematic Editor & MNA Analysis Controller
 * ============================================================================
 */
(function () {
  'use strict';

  const Solver = window.MNASolver;
  const Tests = window.MNATests;

  const GRID_COLS = 16;
  const GRID_ROWS = 10;
  const CELL = 48;
  const OFFSET_X = 40;
  const OFFSET_Y = 34;

  // --------------------------------------------------------------------------
  // Preset Circuits (aligned to the 16×10 schematic grid)
  // --------------------------------------------------------------------------
  const PRESETS = [
    {
      name: '1. Series Divider: 12 V + two 1 kΩ (6 mA)',
      components: [
        { id: 'c1', label: 'V1', type: 'voltage_source', n1: '3,2', n2: '3,6', value: 12 },
        { id: 'c2', label: 'W1', type: 'wire', n1: '3,2', n2: '6,2' },
        { id: 'c3', label: 'R1', type: 'resistor', n1: '6,2', n2: '10,2', value: 1000 },
        { id: 'c4', label: 'W2', type: 'wire', n1: '10,2', n2: '12,2' },
        { id: 'c5', label: 'R2', type: 'resistor', n1: '12,2', n2: '12,6', value: 1000 },
        { id: 'c6', label: 'W3', type: 'wire', n1: '12,6', n2: '3,6' },
        { id: 'c7', label: 'GND1', type: 'ground', n1: '3,6' }
      ]
    },
    {
      name: '2. 2-Loop Viva Trace (12 V + Floating 4 V)',
      components: [
        { id: 'c1', label: 'V1', type: 'voltage_source', n1: '2,2', n2: '2,6', value: 12 },
        { id: 'c2', label: 'R1', type: 'resistor', n1: '2,2', n2: '6,2', value: 1000 },
        { id: 'c3', label: 'R2', type: 'resistor', n1: '6,2', n2: '6,6', value: 2000 },
        { id: 'c4', label: 'V2', type: 'voltage_source', n1: '6,2', n2: '11,2', value: 4 },
        { id: 'c5', label: 'R3', type: 'resistor', n1: '11,2', n2: '11,6', value: 2000 },
        { id: 'c6', label: 'W1', type: 'wire', n1: '2,6', n2: '6,6' },
        { id: 'c7', label: 'W2', type: 'wire', n1: '6,6', n2: '11,6' },
        { id: 'c8', label: 'GND1', type: 'ground', n1: '2,6' }
      ]
    },
    {
      name: '3. Mixed Series-Parallel + Switch',
      components: [
        { id: 'c1', label: 'V1', type: 'voltage_source', n1: '2,2', n2: '2,7', value: 12 },
        { id: 'c2', label: 'SW1', type: 'switch', n1: '2,2', n2: '5,2', closed: true },
        { id: 'c3', label: 'R1', type: 'resistor', n1: '5,2', n2: '9,2', value: 1000 },
        { id: 'c4', label: 'R2', type: 'resistor', n1: '9,2', n2: '9,7', value: 2000 },
        { id: 'c5', label: 'W1', type: 'wire', n1: '9,2', n2: '13,2' },
        { id: 'c6', label: 'R3', type: 'resistor', n1: '13,2', n2: '13,7', value: 2000 },
        { id: 'c7', label: 'W2', type: 'wire', n1: '13,7', n2: '9,7' },
        { id: 'c8', label: 'W3', type: 'wire', n1: '9,7', n2: '2,7' },
        { id: 'c9', label: 'GND1', type: 'ground', n1: '2,7' }
      ]
    },
    {
      name: '4. Unbalanced Wheatstone Bridge (10 V)',
      components: [
        { id: 'c1', label: 'V1', type: 'voltage_source', n1: '2,2', n2: '2,7', value: 10 },
        { id: 'c2', label: 'W1', type: 'wire', n1: '2,2', n2: '6,2' },
        { id: 'c3', label: 'W2', type: 'wire', n1: '6,2', n2: '12,2' },
        { id: 'c4', label: 'R1', type: 'resistor', n1: '6,2', n2: '6,4', value: 1000 },
        { id: 'c5', label: 'R2', type: 'resistor', n1: '6,4', n2: '6,7', value: 2000 },
        { id: 'c6', label: 'R3', type: 'resistor', n1: '12,2', n2: '12,4', value: 2000 },
        { id: 'c7', label: 'R4', type: 'resistor', n1: '12,4', n2: '12,7', value: 1000 },
        { id: 'c8', label: 'R5', type: 'resistor', n1: '6,4', n2: '12,4', value: 1000 },
        { id: 'c9', label: 'W3', type: 'wire', n1: '12,7', n2: '6,7' },
        { id: 'c10', label: 'W4', type: 'wire', n1: '6,7', n2: '2,7' },
        { id: 'c11', label: 'GND1', type: 'ground', n1: '2,7' }
      ]
    },
    {
      name: '5. Error Demo: Floating Node (Open Switch)',
      components: [
        { id: 'c1', label: 'V1', type: 'voltage_source', n1: '3,2', n2: '3,6', value: 12 },
        { id: 'c2', label: 'SW1', type: 'switch', n1: '3,2', n2: '7,2', closed: false },
        { id: 'c3', label: 'R1', type: 'resistor', n1: '7,2', n2: '11,2', value: 1000 },
        { id: 'c4', label: 'GND1', type: 'ground', n1: '3,6' }
      ]
    },
    {
      name: '6. Error Demo: Shorted Voltage Source',
      components: [
        { id: 'c1', label: 'V1', type: 'voltage_source', n1: '3,2', n2: '3,6', value: 12 },
        { id: 'c2', label: 'W1', type: 'wire', n1: '3,2', n2: '8,2' },
        { id: 'c3', label: 'SW1', type: 'switch', n1: '8,2', n2: '8,6', closed: true },
        { id: 'c4', label: 'W2', type: 'wire', n1: '8,6', n2: '3,6' },
        { id: 'c5', label: 'GND1', type: 'ground', n1: '3,6' }
      ]
    }
  ];

  // --------------------------------------------------------------------------
  // Application State
  // --------------------------------------------------------------------------
  const state = {
    components: [],
    selectedId: null,
    activeTool: 'select', // select | wire | voltage_source | resistor | switch | ground | delete
    pendingStart: null,   // "x,y" while placing a 2-terminal part
    hoverGrid: null,      // "x,y"
    isDragging: false,
    dragStartGrid: null,
    lastResult: null,
    nextIdNum: 100,
    counters: {
      voltage_source: 1,
      resistor: 1,
      switch: 1,
      wire: 1,
      ground: 1
    }
  };

  // --------------------------------------------------------------------------
  // DOM References
  // --------------------------------------------------------------------------
  const svg = document.getElementById('schematicSvg');
  const gridLayer = document.getElementById('gridLayer');
  const wireLayer = document.getElementById('wireLayer');
  const componentLayer = document.getElementById('componentLayer');
  const overlayLayer = document.getElementById('overlayLayer');
  const previewLayer = document.getElementById('previewLayer');
  const hitLayer = document.getElementById('hitLayer');

  const presetSelect = document.getElementById('presetSelect');
  const autoSolveToggle = document.getElementById('autoSolveToggle');
  const runSolveBtn = document.getElementById('runSolveBtn');
  const runTestsBtn = document.getElementById('runTestsBtn');
  const runTestsInsideBtn = document.getElementById('runTestsInsideBtn');
  const clearCanvasBtn = document.getElementById('clearCanvasBtn');

  const toolPalette = document.getElementById('toolPalette');
  const toolHint = document.getElementById('toolHint');
  const canvasStatusText = document.getElementById('canvasStatusText');

  const errorBanner = document.getElementById('errorBanner');
  const errorCodeBadge = document.getElementById('errorCodeBadge');
  const errorTitle = document.getElementById('errorTitle');
  const errorMessage = document.getElementById('errorMessage');
  const warningBanner = document.getElementById('warningBanner');
  const warningText = document.getElementById('warningText');

  const inspectorEmpty = document.getElementById('inspectorEmpty');
  const inspectorForm = document.getElementById('inspectorForm');
  const propLabel = document.getElementById('propLabel');
  const propType = document.getElementById('propType');
  const propValueRow = document.getElementById('propValueRow');
  const propValueLabel = document.getElementById('propValueLabel');
  const propValue = document.getElementById('propValue');
  const propValueHelp = document.getElementById('propValueHelp');
  const propSwitchRow = document.getElementById('propSwitchRow');
  const propToggleSwitchBtn = document.getElementById('propToggleSwitchBtn');
  const propFlipBtn = document.getElementById('propFlipBtn');
  const propDeleteBtn = document.getElementById('propDeleteBtn');
  const inspectorError = document.getElementById('inspectorError');

  const metricSupplied = document.getElementById('metricSupplied');
  const metricDissipated = document.getElementById('metricDissipated');
  const metricResidual = document.getElementById('metricResidual');
  const nodeVoltagesBody = document.getElementById('nodeVoltagesBody');
  const branchCurrentsBody = document.getElementById('branchCurrentsBody');
  const matrixContainer = document.getElementById('matrixContainer');
  const testResultsList = document.getElementById('testResultsList');
  const testSummaryBanner = document.getElementById('testSummaryBanner');
  const testConsoleOutput = document.getElementById('testConsoleOutput');
  const testBadge = document.getElementById('testBadge');

  // --------------------------------------------------------------------------
  // Coordinate & SVG Helpers
  // --------------------------------------------------------------------------
  function parseCoord(key) {
    const [x, y] = key.split(',').map(Number);
    return { x, y };
  }

  function toPx(key) {
    const { x, y } = parseCoord(key);
    return { x: OFFSET_X + x * CELL, y: OFFSET_Y + y * CELL };
  }

  function svgEl(tag, attrs) {
    const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
    if (attrs) {
      for (const [k, v] of Object.entries(attrs)) {
        el.setAttribute(k, String(v));
      }
    }
    return el;
  }

  function clientToGridKey(evt) {
    const rect = svg.getBoundingClientRect();
    const scaleX = 800 / rect.width;
    const scaleY = 500 / rect.height;
    const sx = (evt.clientX - rect.left) * scaleX;
    const sy = (evt.clientY - rect.top) * scaleY;
    const gx = Math.round((sx - OFFSET_X) / CELL);
    const gy = Math.round((sy - OFFSET_Y) / CELL);
    if (gx < 0 || gx >= GRID_COLS || gy < 0 || gy >= GRID_ROWS) return null;
    return `${gx},${gy}`;
  }

  // --------------------------------------------------------------------------
  // Netlist Builder (with Automatic Orthogonal Wire Junction Splitting)
  // --------------------------------------------------------------------------
  function buildNetlistFromSchematic() {
    // Collect all terminal coordinates present in the schematic so wires passing
    // straight through a junction dot connect electrically to components there.
    const activeCoords = new Set();
    for (const c of state.components) {
      activeCoords.add(c.n1);
      if (c.n2) activeCoords.add(c.n2);
    }

    const netComponents = [];
    for (const c of state.components) {
      if (c.type !== 'wire') {
        netComponents.push({ ...c });
        continue;
      }

      const p1 = parseCoord(c.n1);
      const p2 = parseCoord(c.n2);

      // If horizontal or vertical wire, split at any intermediate active grid point
      if (p1.x === p2.x && p1.y !== p2.y) {
        const yMin = Math.min(p1.y, p2.y);
        const yMax = Math.max(p1.y, p2.y);
        const pts = [];
        for (let y = yMin; y <= yMax; y++) {
          const k = `${p1.x},${y}`;
          if (y === yMin || y === yMax || activeCoords.has(k)) {
            pts.push(k);
          }
        }
        for (let i = 0; i < pts.length - 1; i++) {
          netComponents.push({
            id: `${c.id}_seg${i}`,
            label: c.label,
            type: 'wire',
            n1: pts[i],
            n2: pts[i + 1]
          });
        }
      } else if (p1.y === p2.y && p1.x !== p2.x) {
        const xMin = Math.min(p1.x, p2.x);
        const xMax = Math.max(p1.x, p2.x);
        const pts = [];
        for (let x = xMin; x <= xMax; x++) {
          const k = `${x},${p1.y}`;
          if (x === xMin || x === xMax || activeCoords.has(k)) {
            pts.push(k);
          }
        }
        for (let i = 0; i < pts.length - 1; i++) {
          netComponents.push({
            id: `${c.id}_seg${i}`,
            label: c.label,
            type: 'wire',
            n1: pts[i],
            n2: pts[i + 1]
          });
        }
      } else {
        netComponents.push({ ...c });
      }
    }

    return { components: netComponents };
  }

  // --------------------------------------------------------------------------
  // Label Generation & Component Creation
  // --------------------------------------------------------------------------
  function nextLabel(type) {
    const prefixes = {
      voltage_source: 'V',
      resistor: 'R',
      switch: 'SW',
      wire: 'W',
      ground: 'GND'
    };
    const existing = new Set(state.components.map((c) => c.label));
    let n = 1;
    while (existing.has(prefixes[type] + n)) n++;
    return prefixes[type] + n;
  }

  function addComponent(type, n1, n2) {
    if (type !== 'ground' && n1 === n2) return;

    // For wires drawn diagonally, automatically split into orthogonal L-shape
    if (type === 'wire') {
      const p1 = parseCoord(n1);
      const p2 = parseCoord(n2);
      if (p1.x !== p2.x && p1.y !== p2.y) {
        const corner = `${p2.x},${p1.y}`;
        addSingleComponent('wire', n1, corner);
        addSingleComponent('wire', corner, n2);
        return;
      }
    }
    addSingleComponent(type, n1, n2);
  }

  function addSingleComponent(type, n1, n2) {
    const id = 'c_' + (++state.nextIdNum);
    const label = nextLabel(type);
    let comp;
    if (type === 'ground') {
      comp = { id, label, type: 'ground', n1 };
    } else if (type === 'resistor') {
      comp = { id, label, type: 'resistor', n1, n2, value: 1000 };
    } else if (type === 'voltage_source') {
      comp = { id, label, type: 'voltage_source', n1, n2, value: 12 };
    } else if (type === 'switch') {
      comp = { id, label, type: 'switch', n1, n2, closed: true };
    } else if (type === 'wire') {
      // Avoid duplicate exact wire
      const dup = state.components.some(
        (c) => c.type === 'wire' && ((c.n1 === n1 && c.n2 === n2) || (c.n1 === n2 && c.n2 === n1))
      );
      if (dup) return;
      comp = { id, label, type: 'wire', n1, n2 };
    }
    state.components.push(comp);
    state.selectedId = comp.id;
    onCircuitChanged();
  }

  function deleteComponent(id) {
    state.components = state.components.filter((c) => c.id !== id);
    if (state.selectedId === id) state.selectedId = null;
    onCircuitChanged();
  }

  function onCircuitChanged() {
    updateInspector();
    if (autoSolveToggle.checked) {
      runSolver();
    } else {
      state.lastResult = null;
      clearResultsView();
      renderSchematic();
    }
  }

  // --------------------------------------------------------------------------
  // Solver Execution & Rendering Results
  // --------------------------------------------------------------------------
  function runSolver() {
    const netlist = buildNetlistFromSchematic();
    const res = Solver.solveCircuit(netlist);
    state.lastResult = res;

    renderErrorAndWarnings(res);
    renderResultsTables(res);
    renderMnaMatrix(res);
    renderSchematic();
  }

  function clearResultsView() {
    errorBanner.classList.add('hidden');
    warningBanner.classList.add('hidden');
    metricSupplied.textContent = '—';
    metricDissipated.textContent = '—';
    metricResidual.textContent = '—';
    nodeVoltagesBody.innerHTML = '<tr><td colspan="3" class="empty-cell">Click Run / Solve to compute node voltages.</td></tr>';
    branchCurrentsBody.innerHTML = '<tr><td colspan="5" class="empty-cell">Click Run / Solve to compute branch currents.</td></tr>';
    matrixContainer.innerHTML = '<p class="muted-note">Solve a valid circuit to inspect the assembled G&middot;x = z matrix.</p>';
  }

  function renderErrorAndWarnings(res) {
    if (!res.ok) {
      errorBanner.classList.remove('hidden');
      errorCodeBadge.textContent = res.error.code;
      errorTitle.textContent = res.error.title;
      errorMessage.textContent = res.error.message;
      warningBanner.classList.add('hidden');
      canvasStatusText.textContent = `Solver blocked: ${res.error.title}`;
      return;
    }

    errorBanner.classList.add('hidden');
    if (res.warnings && res.warnings.length > 0) {
      warningBanner.classList.remove('hidden');
      warningText.textContent = res.warnings.join(' ');
    } else {
      warningBanner.classList.add('hidden');
    }

    const activeCount = state.components.filter((c) => c.type !== 'wire').length;
    canvasStatusText.textContent = `Solved: ${res.nodes.length} electrical nodes • ${activeCount} parts`;
  }

  function renderResultsTables(res) {
    if (!res.ok) {
      metricSupplied.textContent = 'Error';
      metricDissipated.textContent = 'Error';
      metricResidual.textContent = '—';
      nodeVoltagesBody.innerHTML = '<tr><td colspan="3" class="empty-cell">Fix the circuit error above to compute node voltages.</td></tr>';
      branchCurrentsBody.innerHTML = '<tr><td colspan="5" class="empty-cell">Fix the circuit error above to compute branch currents.</td></tr>';
      return;
    }

    metricSupplied.textContent = Solver.formatPower(res.powerSummary.supplied);
    metricDissipated.textContent = Solver.formatPower(res.powerSummary.dissipated);
    metricResidual.textContent = res.mna.maxResidual.toExponential(1);

    // Node Voltages Table
    nodeVoltagesBody.innerHTML = '';
    for (const node of res.nodes) {
      const tr = document.createElement('tr');
      const signStr = node.isGround
        ? '0 V (ref)'
        : (node.voltage >= 0 ? '+' : '−') + Solver.formatVoltage(Math.abs(node.voltage));
      const pinsPreview = node.terminals.slice(0, 4).join(', ') + (node.terminals.length > 4 ? '…' : '');
      tr.innerHTML = `
        <td><strong>${escapeHtml(node.id)}</strong></td>
        <td>${escapeHtml(signStr)}</td>
        <td title="${escapeHtml(node.terminals.join(', '))}">${escapeHtml(pinsPreview)}</td>
      `;
      nodeVoltagesBody.appendChild(tr);
    }

    // Branch Currents & Power Table
    branchCurrentsBody.innerHTML = '';
    if (res.branches.length === 0) {
      branchCurrentsBody.innerHTML = '<tr><td colspan="5" class="empty-cell">No active branches.</td></tr>';
      return;
    }

    for (const br of res.branches) {
      const tr = document.createElement('tr');
      if (br.id === state.selectedId) tr.classList.add('row-highlight');

      let spec = '';
      let curText = '';
      let powerText = '';

      if (br.type === 'resistor') {
        spec = Solver.formatResistance(br.resistance);
        curText = Solver.formatCurrent(br.currentMagnitude);
        powerText = Solver.formatPower(br.power) + ' (diss)';
      } else if (br.type === 'voltage_source') {
        spec = Solver.formatVoltage(br.voltage);
        curText = Solver.formatCurrent(br.currentMagnitude);
        powerText = Solver.formatPower(br.power) + (br.powerRole === 'supplied' ? ' (supp)' : ' (abs)');
      } else if (br.type === 'switch') {
        spec = br.closed ? 'Closed' : 'Open';
        curText = br.currentMagnitude === null ? '0 Ω loop' : Solver.formatCurrent(br.currentMagnitude);
        powerText = '0 W';
      }

      tr.innerHTML = `
        <td><strong>${escapeHtml(br.label)}</strong></td>
        <td>${escapeHtml(spec)}</td>
        <td>${escapeHtml(curText)}</td>
        <td>${escapeHtml(br.direction)}</td>
        <td>${escapeHtml(powerText)}</td>
      `;
      tr.addEventListener('click', () => {
        state.selectedId = br.id;
        updateInspector();
        renderSchematic();
        renderResultsTables(res);
      });
      branchCurrentsBody.appendChild(tr);
    }
  }

  function formatMatrixNum(val) {
    if (Math.abs(val) < 1e-14) return '0';
    const abs = Math.abs(val);
    if (abs >= 0.001 && abs < 10000) {
      return Number(val.toFixed(6)).toString();
    }
    return val.toExponential(2);
  }

  function renderMnaMatrix(res) {
    if (!res.ok || !res.mna || res.mna.A.length === 0) {
      matrixContainer.innerHTML = '<p class="muted-note">Solve a valid circuit with resistors or sources to inspect G&middot;x = z.</p>';
      return;
    }

    const { A, z, x, unknownLabels, N } = res.mna;
    const size = A.length;

    let aRows = '';
    for (let i = 0; i < size; i++) {
      const rowCls = i === N && N > 0 ? ' class="b-sep-top"' : '';
      let cells = '';
      for (let j = 0; j < size; j++) {
        const colCls = j === N && N > 0 ? ' class="b-sep-left"' : '';
        cells += `<td${colCls}>${formatMatrixNum(A[i][j])}</td>`;
      }
      aRows += `<tr${rowCls}>${cells}</tr>`;
    }

    let xRows = '';
    let zRows = '';
    let solRows = '';
    for (let i = 0; i < size; i++) {
      const rowCls = i === N && N > 0 ? ' class="b-sep-top"' : '';
      const unit = i < N ? 'V' : 'A';
      xRows += `<tr${rowCls}><td>${escapeHtml(unknownLabels[i])}</td></tr>`;
      zRows += `<tr${rowCls}><td>${formatMatrixNum(z[i])}</td></tr>`;
      solRows += `<tr${rowCls}><td>${escapeHtml(Solver.formatSI(x[i], unit, 4))}</td></tr>`;
    }

    matrixContainer.innerHTML = `
      <div class="mna-equation">
        <table class="matrix-table" title="MNA System Matrix A = [G B; Bᵀ 0]"><tbody>${aRows}</tbody></table>
        <span class="matrix-op">&middot;</span>
        <table class="matrix-table" title="Unknown vector x"><tbody>${xRows}</tbody></table>
        <span class="matrix-op">=</span>
        <table class="matrix-table" title="RHS excitation vector z"><tbody>${zRows}</tbody></table>
      </div>
      <div style="margin-top:10px">
        <strong style="font-size:12px;">Solved Vector x:</strong>
        <div class="mna-equation" style="margin-top:6px;">
          <table class="matrix-table"><tbody>${xRows}</tbody></table>
          <span class="matrix-op">=</span>
          <table class="matrix-table"><tbody>${solRows}</tbody></table>
        </div>
        <p class="muted-note" style="margin-top:6px;">
          Note: MNA source currents <code>I(Vx)</code> use passive convention (+ &rarr; &minus; inside source); negative means the source delivers current out of +.
        </p>
      </div>
    `;
  }

  // --------------------------------------------------------------------------
  // SVG Schematic Rendering
  // --------------------------------------------------------------------------
  function drawGridOnce() {
    gridLayer.innerHTML = '';
    hitLayer.innerHTML = '';

    // Subtle grid lines
    for (let x = 0; x < GRID_COLS; x++) {
      const px = OFFSET_X + x * CELL;
      gridLayer.appendChild(
        svgEl('line', {
          x1: px, y1: OFFSET_Y, x2: px, y2: OFFSET_Y + (GRID_ROWS - 1) * CELL,
          stroke: '#eef2f7', 'stroke-width': 1
        })
      );
    }
    for (let y = 0; y < GRID_ROWS; y++) {
      const py = OFFSET_Y + y * CELL;
      gridLayer.appendChild(
        svgEl('line', {
          x1: OFFSET_X, y1: py, x2: OFFSET_X + (GRID_COLS - 1) * CELL, y2: py,
          stroke: '#eef2f7', 'stroke-width': 1
        })
      );
    }

    // Grid intersection dots
    for (let x = 0; x < GRID_COLS; x++) {
      for (let y = 0; y < GRID_ROWS; y++) {
        const px = OFFSET_X + x * CELL;
        const py = OFFSET_Y + y * CELL;
        gridLayer.appendChild(
          svgEl('circle', {
            cx: px, cy: py, r: 2,
            fill: '#cbd5e1'
          })
        );
      }
    }
  }

  function renderSchematic() {
    wireLayer.innerHTML = '';
    componentLayer.innerHTML = '';
    overlayLayer.innerHTML = '';

    const branchById = new Map();
    if (state.lastResult && state.lastResult.ok) {
      for (const b of state.lastResult.branches) {
        branchById.set(b.id, b);
      }
    }

    // Draw Wires first
    for (const c of state.components) {
      if (c.type !== 'wire') continue;
      const p1 = toPx(c.n1);
      const p2 = toPx(c.n2);
      const selected = c.id === state.selectedId;

      const g = svgEl('g', { class: 'sch-wire', 'data-id': c.id, style: 'cursor:pointer' });
      g.appendChild(
        svgEl('line', {
          x1: p1.x, y1: p1.y, x2: p2.x, y2: p2.y,
          stroke: selected ? '#2563eb' : '#1e293b',
          'stroke-width': selected ? 4 : 2.5,
          'stroke-linecap': 'round'
        })
      );
      // Wide invisible hit area
      g.appendChild(
        svgEl('line', {
          x1: p1.x, y1: p1.y, x2: p2.x, y2: p2.y,
          stroke: 'transparent', 'stroke-width': 14
        })
      );
      wireLayer.appendChild(g);
    }

    // Draw Junction Dots where >= 3 connections meet or at active pins
    const degreeCount = new Map();
    for (const c of state.components) {
      degreeCount.set(c.n1, (degreeCount.get(c.n1) || 0) + 1);
      if (c.n2) degreeCount.set(c.n2, (degreeCount.get(c.n2) || 0) + 1);
    }
    for (const [k, deg] of degreeCount.entries()) {
      const p = toPx(k);
      wireLayer.appendChild(
        svgEl('circle', {
          cx: p.x, cy: p.y,
          r: deg >= 3 ? 4.2 : 2.8,
          fill: deg >= 3 ? '#0f172a' : '#475569'
        })
      );
    }

    // Draw Non-Wire Components
    for (const c of state.components) {
      if (c.type === 'wire') continue;
      const selected = c.id === state.selectedId;
      const br = branchById.get(c.id);

      if (c.type === 'ground') {
        drawGroundSymbol(c, selected);
      } else {
        drawTwoPinSymbol(c, selected, br);
      }
    }

    // Draw Solved Node Voltage Badges
    if (state.lastResult && state.lastResult.ok) {
      drawSolvedNodeBadges(state.lastResult);
    }

    renderPreview();
  }

  function drawGroundSymbol(c, selected) {
    const p = toPx(c.n1);
    const color = selected ? '#2563eb' : '#0f172a';
    const g = svgEl('g', { 'data-id': c.id, style: 'cursor:pointer' });

    g.appendChild(svgEl('circle', { cx: p.x, cy: p.y + 8, r: 16, fill: 'transparent' }));
    g.appendChild(svgEl('line', { x1: p.x, y1: p.y, x2: p.x, y2: p.y + 11, stroke: color, 'stroke-width': 2.5 }));
    g.appendChild(svgEl('line', { x1: p.x - 11, y1: p.y + 11, x2: p.x + 11, y2: p.y + 11, stroke: color, 'stroke-width': 2.5 }));
    g.appendChild(svgEl('line', { x1: p.x - 7, y1: p.y + 16, x2: p.x + 7, y2: p.y + 16, stroke: color, 'stroke-width': 2.2 }));
    g.appendChild(svgEl('line', { x1: p.x - 3, y1: p.y + 21, x2: p.x + 3, y2: p.y + 21, stroke: color, 'stroke-width': 2 }));

    const txt = svgEl('text', {
      x: p.x, y: p.y + 33, 'text-anchor': 'middle',
      fill: color, 'font-size': 10.5, 'font-weight': 700, 'font-family': 'var(--mono)'
    });
    txt.textContent = '0 V';
    g.appendChild(txt);

    componentLayer.appendChild(g);
  }

  function drawTwoPinSymbol(c, selected, br) {
    const p1 = toPx(c.n1);
    const p2 = toPx(c.n2);
    const dx = p2.x - p1.x;
    const dy = p2.y - p1.y;
    const len = Math.hypot(dx, dy);
    const angle = (Math.atan2(dy, dx) * 180) / Math.PI;
    const midX = (p1.x + p2.x) / 2;
    const midY = (p1.y + p2.y) / 2;

    const stroke = selected ? '#2563eb' : '#0f172a';
    const g = svgEl('g', { 'data-id': c.id, style: 'cursor:pointer' });

    // Local rotated group centered at p1 along +x axis of length `len`
    const body = svgEl('g', { transform: `translate(${p1.x},${p1.y}) rotate(${angle})` });

    // Selection halo
    if (selected) {
      body.appendChild(
        svgEl('rect', {
          x: 6, y: -18, width: Math.max(12, len - 12), height: 36, rx: 6,
          fill: 'rgba(37,99,235,0.08)', stroke: '#2563eb', 'stroke-dasharray': '4 3', 'stroke-width': 1.2
        })
      );
    }

    // Transparent hit box
    body.appendChild(svgEl('rect', { x: 0, y: -18, width: len, height: 36, fill: 'transparent' }));

    if (c.type === 'resistor') {
      const zigLen = Math.min(44, len * 0.55);
      const startZig = (len - zigLen) / 2;
      const endZig = startZig + zigLen;

      body.appendChild(svgEl('line', { x1: 0, y1: 0, x2: startZig, y2: 0, stroke, 'stroke-width': 2.3 }));
      body.appendChild(svgEl('line', { x1: endZig, y1: 0, x2: len, y2: 0, stroke, 'stroke-width': 2.3 }));

      // 6-peak IEEE zigzag
      const seg = zigLen / 6;
      const pts = [`${startZig},0`];
      for (let k = 0; k < 6; k++) {
        const px = startZig + (k + 0.5) * seg;
        const py = k % 2 === 0 ? -8 : 8;
        pts.push(`${px},${py}`);
      }
      pts.push(`${endZig},0`);
      body.appendChild(
        svgEl('polyline', {
          points: pts.join(' '),
          fill: 'none', stroke, 'stroke-width': 2.3, 'stroke-linejoin': 'round'
        })
      );
    } else if (c.type === 'voltage_source') {
      const r = 15;
      const cx = len / 2;
      body.appendChild(svgEl('line', { x1: 0, y1: 0, x2: cx - r, y2: 0, stroke, 'stroke-width': 2.3 }));
      body.appendChild(svgEl('line', { x1: cx + r, y1: 0, x2: len, y2: 0, stroke, 'stroke-width': 2.3 }));
      body.appendChild(
        svgEl('circle', {
          cx, cy: 0, r,
          fill: '#ffffff', stroke: selected ? '#2563eb' : '#1d4ed8', 'stroke-width': 2.4
        })
      );
      // '+' on n1 side (left of circle center) and '-' on n2 side (right of circle center)
      body.appendChild(svgEl('line', { x1: cx - 8, y1: 0, x2: cx - 2, y2: 0, stroke: '#dc2626', 'stroke-width': 2 }));
      body.appendChild(svgEl('line', { x1: cx - 5, y1: -3, x2: cx - 5, y2: 3, stroke: '#dc2626', 'stroke-width': 2 }));
      body.appendChild(svgEl('line', { x1: cx + 3, y1: 0, x2: cx + 9, y2: 0, stroke: '#334155', 'stroke-width': 2 }));
    } else if (c.type === 'switch') {
      const gap = Math.min(34, len * 0.45);
      const s0 = (len - gap) / 2;
      const s1 = s0 + gap;
      const swColor = c.closed ? '#059669' : '#d97706';

      body.appendChild(svgEl('line', { x1: 0, y1: 0, x2: s0, y2: 0, stroke, 'stroke-width': 2.3 }));
      body.appendChild(svgEl('line', { x1: s1, y1: 0, x2: len, y2: 0, stroke, 'stroke-width': 2.3 }));

      if (c.closed) {
        body.appendChild(svgEl('line', { x1: s0, y1: 0, x2: s1, y2: 0, stroke: swColor, 'stroke-width': 3.2 }));
      } else {
        body.appendChild(svgEl('line', { x1: s0, y1: 0, x2: s1 - 2, y2: -13, stroke: swColor, 'stroke-width': 2.8, 'stroke-linecap': 'round' }));
      }
      body.appendChild(svgEl('circle', { cx: s0, cy: 0, r: 3.2, fill: '#fff', stroke: swColor, 'stroke-width': 2 }));
      body.appendChild(svgEl('circle', { cx: s1, cy: 0, r: 3.2, fill: '#fff', stroke: swColor, 'stroke-width': 2 }));
    }

    g.appendChild(body);

    // Upright text label offset perpendicular to the component
    const nx = -dy / len;
    const ny = dx / len;
    // Prefer placing label above (negative y) or to the left/right cleanly
    const labelDist = c.type === 'voltage_source' ? 26 : 19;
    const lx = midX + nx * labelDist;
    const ly = midY + ny * labelDist;

    let specStr = '';
    if (c.type === 'resistor') specStr = Solver.formatResistance(c.value);
    else if (c.type === 'voltage_source') specStr = Solver.formatVoltage(c.value);
    else if (c.type === 'switch') specStr = c.closed ? 'CLOSED' : 'OPEN';

    const lbl = svgEl('text', {
      x: lx, y: ly + 3, 'text-anchor': 'middle',
      fill: '#0f172a', 'font-size': 11, 'font-weight': 700, 'font-family': 'var(--mono)'
    });
    lbl.textContent = `${c.label}: ${specStr}`;
    g.appendChild(lbl);

    // Current arrow + magnitude on the opposite side when solved
    if (br && br.currentMagnitude !== null && br.currentMagnitude > 1e-12) {
      let forward = true; // n1 -> n2
      if (br.type === 'resistor') {
        forward = br.signedCurrent >= 0;
      } else if (br.type === 'voltage_source') {
        // deliveredCurrent > 0 means current leaves (+) = n1 (i.e. n2 -> n1 inside source)
        forward = br.deliveredCurrent < 0;
      } else if (br.type === 'switch') {
        forward = br.signedCurrent >= 0;
      }

      const curDist = c.type === 'voltage_source' ? -25 : -19;
      const ux = dx / len;
      const uy = dy / len;
      const cx = midX + nx * curDist;
      const cy = midY + ny * curDist;

      const arrowHalf = 11;
      const ax1 = cx - (forward ? ux : -ux) * arrowHalf;
      const ay1 = cy - (forward ? uy : -uy) * arrowHalf;
      const ax2 = cx + (forward ? ux : -ux) * arrowHalf;
      const ay2 = cy + (forward ? uy : -uy) * arrowHalf;

      overlayLayer.appendChild(
        svgEl('line', {
          x1: ax1, y1: ay1, x2: ax2, y2: ay2,
          stroke: '#059669', 'stroke-width': 2,
          'marker-end': 'url(#arrowCurrent)'
        })
      );

      const curTxt = svgEl('text', {
        x: cx + nx * (curDist < 0 ? -11 : 11),
        y: cy + ny * (curDist < 0 ? -11 : 11) + 3,
        'text-anchor': 'middle',
        fill: '#047857', 'font-size': 10.5, 'font-weight': 700, 'font-family': 'var(--mono)'
      });
      curTxt.textContent = Solver.formatCurrent(br.currentMagnitude);
      overlayLayer.appendChild(curTxt);
    }

    componentLayer.appendChild(g);
  }

  function drawSolvedNodeBadges(res) {
    for (const node of res.nodes) {
      if (node.terminals.length === 0) continue;
      // Pick top-left-most terminal of this electrical node for a clean badge anchor
      const sortedTerms = node.terminals.slice().sort();
      const anchor = toPx(sortedTerms[0]);
      const textStr = node.isGround
        ? 'GND 0V'
        : `${node.id}: ${Solver.formatVoltage(node.voltage)}`;

      const w = Math.max(46, textStr.length * 6.5 + 10);
      const bx = anchor.x - w / 2;
      const by = anchor.y - 24;

      const badge = svgEl('g', { style: 'pointer-events:none' });
      badge.appendChild(
        svgEl('rect', {
          x: bx, y: by, width: w, height: 16, rx: 4,
          fill: node.isGround ? '#0f172a' : '#2563eb',
          opacity: 0.92
        })
      );
      const txt = svgEl('text', {
        x: anchor.x, y: by + 11.5, 'text-anchor': 'middle',
        fill: '#ffffff', 'font-size': 10, 'font-weight': 700, 'font-family': 'var(--mono)'
      });
      txt.textContent = textStr;
      badge.appendChild(txt);
      overlayLayer.appendChild(badge);
    }
  }

  function renderPreview() {
    previewLayer.innerHTML = '';
    if (state.hoverGrid && state.activeTool !== 'select' && state.activeTool !== 'delete') {
      const hp = toPx(state.hoverGrid);
      previewLayer.appendChild(
        svgEl('circle', {
          cx: hp.x, cy: hp.y, r: 6,
          fill: 'rgba(37,99,235,0.2)', stroke: '#2563eb', 'stroke-width': 1.5
        })
      );
    }
    if (state.pendingStart) {
      const sp = toPx(state.pendingStart);
      previewLayer.appendChild(
        svgEl('circle', {
          cx: sp.x, cy: sp.y, r: 6,
          fill: '#2563eb', stroke: '#ffffff', 'stroke-width': 2
        })
      );
      if (state.hoverGrid && state.hoverGrid !== state.pendingStart) {
        const hp = toPx(state.hoverGrid);
        previewLayer.appendChild(
          svgEl('line', {
            x1: sp.x, y1: sp.y, x2: hp.x, y2: hp.y,
            stroke: '#2563eb', 'stroke-width': 2.5, 'stroke-dasharray': '5 4'
          })
        );
      }
    }
  }

  // --------------------------------------------------------------------------
  // Canvas Pointer & Tool Interaction
  // --------------------------------------------------------------------------
  function setActiveTool(tool) {
    state.activeTool = tool;
    state.pendingStart = null;
    state.isDragging = false;
    state.dragStartGrid = null;

    document.querySelectorAll('#toolPalette .tool-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.tool === tool);
    });

    svg.classList.toggle('mode-select', tool === 'select');

    const hints = {
      select: 'Click a component to inspect or edit. Click a switch to toggle Open/Closed.',
      wire: 'Click start grid node and end grid node (or drag) to draw a wire.',
      voltage_source: 'Click (+) terminal node first, then (−) terminal node to place a DC Voltage Source.',
      resistor: 'Click start node and end node (or drag) to place a Resistor.',
      switch: 'Click start node and end node (or drag) to place a Switch.',
      ground: 'Click any grid node to place a 0 V Ground reference.',
      delete: 'Click any component or wire on the grid to delete it.'
    };
    toolHint.textContent = hints[tool] || '';
    renderPreview();
  }

  function findComponentIdFromTarget(target) {
    let el = target;
    while (el && el !== svg) {
      if (el.dataset && el.dataset.id) return el.dataset.id;
      el = el.parentNode;
    }
    return null;
  }

  svg.addEventListener('pointerdown', (evt) => {
    if (evt.button === 2) {
      state.pendingStart = null;
      state.isDragging = false;
      renderPreview();
      return;
    }

    const compId = findComponentIdFromTarget(evt.target);
    const gridKey = clientToGridKey(evt);

    if (state.activeTool === 'delete') {
      if (compId) deleteComponent(compId);
      return;
    }

    if (state.activeTool === 'select') {
      if (compId) {
        const comp = state.components.find((c) => c.id === compId);
        if (comp && comp.type === 'switch') {
          comp.closed = !comp.closed;
          state.selectedId = comp.id;
          onCircuitChanged();
        } else {
          state.selectedId = compId;
          updateInspector();
          renderSchematic();
          if (state.lastResult && state.lastResult.ok) {
            renderResultsTables(state.lastResult);
          }
        }
      } else {
        state.selectedId = null;
        updateInspector();
        renderSchematic();
      }
      return;
    }

    if (!gridKey) return;

    if (state.activeTool === 'ground') {
      addComponent('ground', gridKey);
      return;
    }

    // Two-terminal placement: support both click-click and drag-release
    if (!state.pendingStart) {
      state.pendingStart = gridKey;
      state.isDragging = true;
      state.dragStartGrid = gridKey;
      renderPreview();
    } else if (gridKey !== state.pendingStart) {
      addComponent(state.activeTool, state.pendingStart, gridKey);
      state.pendingStart = null;
      state.isDragging = false;
      renderPreview();
    }
  });

  svg.addEventListener('pointermove', (evt) => {
    const gridKey = clientToGridKey(evt);
    if (gridKey !== state.hoverGrid) {
      state.hoverGrid = gridKey;
      renderPreview();
    }
  });

  svg.addEventListener('pointerup', (evt) => {
    if (!state.isDragging || !state.dragStartGrid) return;
    state.isDragging = false;
    const endKey = clientToGridKey(evt);
    if (endKey && endKey !== state.dragStartGrid && state.pendingStart === state.dragStartGrid) {
      addComponent(state.activeTool, state.dragStartGrid, endKey);
      state.pendingStart = null;
      renderPreview();
    }
    state.dragStartGrid = null;
  });

  svg.addEventListener('contextmenu', (evt) => {
    if (state.pendingStart) {
      evt.preventDefault();
      state.pendingStart = null;
      renderPreview();
    }
  });

  document.addEventListener('keydown', (evt) => {
    if (evt.key === 'Escape' && state.pendingStart) {
      state.pendingStart = null;
      renderPreview();
    }
    if ((evt.key === 'Delete' || evt.key === 'Backspace') && state.selectedId) {
      const tag = document.activeElement && document.activeElement.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      deleteComponent(state.selectedId);
    }
  });

  // --------------------------------------------------------------------------
  // Inspector Controls
  // --------------------------------------------------------------------------
  function updateInspector() {
    inspectorError.classList.add('hidden');
    const comp = state.components.find((c) => c.id === state.selectedId);
    if (!comp) {
      inspectorEmpty.classList.remove('hidden');
      inspectorForm.classList.add('hidden');
      return;
    }

    inspectorEmpty.classList.add('hidden');
    inspectorForm.classList.remove('hidden');

    propLabel.value = comp.label;
    const typeNames = {
      voltage_source: 'DC Voltage Source',
      resistor: 'Resistor',
      switch: 'Switch',
      wire: 'Wire Segment',
      ground: 'Ground (0 V)'
    };
    propType.textContent = typeNames[comp.type] || comp.type;

    propValueRow.classList.add('hidden');
    propSwitchRow.classList.add('hidden');
    propFlipBtn.classList.toggle('hidden', comp.type === 'ground' || comp.type === 'wire');

    if (comp.type === 'resistor') {
      propValueRow.classList.remove('hidden');
      propValueLabel.textContent = 'Resistance';
      propValue.value = Solver.formatResistance(comp.value);
      propValueHelp.textContent = 'Supports Ω, kΩ, MΩ (e.g., 470, 1k, 2.2M)';
    } else if (comp.type === 'voltage_source') {
      propValueRow.classList.remove('hidden');
      propValueLabel.textContent = 'DC Voltage (V)';
      propValue.value = String(comp.value);
      propValueHelp.textContent = 'Positive at (+), negative at (−). E.g. 12, -5, 500m';
    } else if (comp.type === 'switch') {
      propSwitchRow.classList.remove('hidden');
      propToggleSwitchBtn.textContent = comp.closed ? 'Closed (0 Ω Short)' : 'Open (Disconnected)';
    }
  }

  inspectorForm.addEventListener('submit', (evt) => {
    evt.preventDefault();
    const comp = state.components.find((c) => c.id === state.selectedId);
    if (!comp) return;

    const newLabel = propLabel.value.trim();
    if (!newLabel) {
      inspectorError.textContent = 'Label cannot be empty.';
      inspectorError.classList.remove('hidden');
      return;
    }

    if (comp.type === 'resistor') {
      const ohms = Solver.parseResistance(propValue.value);
      if (!Number.isFinite(ohms) || ohms <= 0) {
        inspectorError.textContent = 'Enter a positive resistance (e.g., 1k, 470, 2.2M).';
        inspectorError.classList.remove('hidden');
        return;
      }
      comp.value = ohms;
    } else if (comp.type === 'voltage_source') {
      const volts = Solver.parseVoltage(propValue.value);
      if (!Number.isFinite(volts)) {
        inspectorError.textContent = 'Enter a valid DC voltage in Volts (e.g., 12, -5, 500m).';
        inspectorError.classList.remove('hidden');
        return;
      }
      comp.value = volts;
    }

    comp.label = newLabel;
    inspectorError.classList.add('hidden');
    onCircuitChanged();
  });

  propToggleSwitchBtn.addEventListener('click', () => {
    const comp = state.components.find((c) => c.id === state.selectedId);
    if (!comp || comp.type !== 'switch') return;
    comp.closed = !comp.closed;
    onCircuitChanged();
  });

  propFlipBtn.addEventListener('click', () => {
    const comp = state.components.find((c) => c.id === state.selectedId);
    if (!comp || !comp.n2) return;
    const tmp = comp.n1;
    comp.n1 = comp.n2;
    comp.n2 = tmp;
    onCircuitChanged();
  });

  propDeleteBtn.addEventListener('click', () => {
    if (state.selectedId) deleteComponent(state.selectedId);
  });

  // --------------------------------------------------------------------------
  // Tabs, Toolbar, Presets & Built-in Test Suite Runner
  // --------------------------------------------------------------------------
  function switchTab(tabId) {
    document.querySelectorAll('.tab-btn').forEach((b) => {
      b.classList.toggle('active', b.dataset.tab === tabId);
    });
    document.querySelectorAll('.tab-pane').forEach((p) => {
      p.classList.toggle('active', p.id === tabId);
    });
  }

  document.querySelectorAll('.tab-btn').forEach((btn) => {
    btn.addEventListener('click', () => switchTab(btn.dataset.tab));
  });

  toolPalette.addEventListener('click', (evt) => {
    const btn = evt.target.closest('.tool-btn');
    if (btn && btn.dataset.tool) {
      setActiveTool(btn.dataset.tool);
    }
  });

  function loadPreset(index) {
    const preset = PRESETS[index];
    if (!preset) return;
    state.components = preset.components.map((c) => ({ ...c }));
    state.selectedId = null;
    state.pendingStart = null;
    updateInspector();
    runSolver();
  }

  presetSelect.addEventListener('change', () => {
    loadPreset(Number(presetSelect.value));
  });

  runSolveBtn.addEventListener('click', () => {
    runSolver();
  });

  clearCanvasBtn.addEventListener('click', () => {
    state.components = [];
    state.selectedId = null;
    state.pendingStart = null;
    state.lastResult = null;
    updateInspector();
    clearResultsView();
    renderSchematic();
    canvasStatusText.textContent = 'Canvas cleared • Place components to begin';
  });

  function executeTestSuiteUI() {
    // Capture console output while still printing to real browser DevTools console
    const captured = [];
    const origLog = console.log;
    const origGroup = console.group;
    const origGroupEnd = console.groupEnd;

    console.group = function (...args) {
      captured.push(args.join(' '));
      return origGroup.apply(console, args);
    };
    console.log = function (...args) {
      captured.push(args.join(' '));
      return origLog.apply(console, args);
    };
    console.groupEnd = function () {
      return origGroupEnd.apply(console);
    };

    let summary;
    try {
      summary = Tests.runTestSuite();
    } finally {
      console.log = origLog;
      console.group = origGroup;
      console.groupEnd = origGroupEnd;
    }

    testBadge.classList.remove('hidden', 'badge-pass', 'badge-fail');
    testBadge.classList.add(summary.failed === 0 ? 'badge-pass' : 'badge-fail');
    testBadge.textContent = `${summary.passed}/${summary.total}`;

    testSummaryBanner.classList.remove('hidden', 'all-pass', 'has-fail');
    testSummaryBanner.classList.add(summary.failed === 0 ? 'all-pass' : 'has-fail');
    testSummaryBanner.textContent =
      summary.failed === 0
        ? `All ${summary.total} verification tests passed!`
        : `${summary.passed} of ${summary.total} tests passed (${summary.failed} failed).`;

    testResultsList.innerHTML = '';
    for (const r of summary.results) {
      const div = document.createElement('div');
      div.className = `test-item ${r.pass ? 'pass' : 'fail'}`;
      div.innerHTML = `
        <div class="test-item-head">
          <span>${escapeHtml(r.name)}</span>
          <span>${r.pass ? 'PASS' : 'FAIL'}</span>
        </div>
        <div class="test-item-detail">${escapeHtml(r.detail)}</div>
      `;
      testResultsList.appendChild(div);
    }

    testConsoleOutput.textContent = captured.join('\n');
    switchTab('testsTab');
  }

  runTestsBtn.addEventListener('click', executeTestSuiteUI);
  runTestsInsideBtn.addEventListener('click', executeTestSuiteUI);

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  // --------------------------------------------------------------------------
  // Initialize
  // --------------------------------------------------------------------------
  function init() {
    PRESETS.forEach((p, idx) => {
      const opt = document.createElement('option');
      opt.value = String(idx);
      opt.textContent = p.name;
      presetSelect.appendChild(opt);
    });

    drawGridOnce();
    setActiveTool('select');
    loadPreset(0);
  }

  init();
})();
