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
      name: '1. Series Divider + Switch: 12 V + two 1 kΩ (0 / 6 mA)',
      components: [
        { id: 'c1', label: 'V1', type: 'voltage_source', n1: '3,2', n2: '3,6', value: 12 },
        { id: 'c2', label: 'SW1', type: 'switch', n1: '3,2', n2: '6,2', closed: true },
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
    activeTool: 'select', // select | wire | voltage_source | resistor | switch | ground | rotate | delete
    pendingStart: null,   // "x,y" while placing a 2-terminal part
    hoverGrid: null,      // "x,y"
    isDragging: false,
    dragStartGrid: null,
    rotatePivot: null,    // { id, cx, cy } stable pivot for odd-length 2-pin rotation
    rotateAnchors: {},    // { [compId]: { n1: string|null, n2: string|null } }
    lastNetlist: null,
    lastResult: null,
    animSegments: [],     // [{ id, x1, y1, x2, y2, len, current, speed, offset, skipCenterRadius? }]
    animRafId: null,
    lastAnimTime: 0,
    checkTargets: [],
    checkCorrect: 0,
    checkTotal: 0,
    checkHistory: [],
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
  const currentDotsLayer = document.getElementById('currentDotsLayer');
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
  const quickFlipSwitchBtn = document.getElementById('quickFlipSwitchBtn');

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
  const propRotateBtn = document.getElementById('propRotateBtn');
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

  const hideLiveLabelsToggle = document.getElementById('hideLiveLabelsToggle');
  const checkAnswerForm = document.getElementById('checkAnswerForm');
  const checkTargetSelect = document.getElementById('checkTargetSelect');
  const checkAnswerInput = document.getElementById('checkAnswerInput');
  const checkUnitHint = document.getElementById('checkUnitHint');
  const checkNextBtn = document.getElementById('checkNextBtn');
  const checkRevealBtn = document.getElementById('checkRevealBtn');
  const checkFeedback = document.getElementById('checkFeedback');
  const checkScoreBadge = document.getElementById('checkScoreBadge');
  const checkHistoryList = document.getElementById('checkHistoryList');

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
    state.components = state.components.filter((c) => c.id !== id && c.autoFor !== id);
    delete state.rotateAnchors[id];
    if (state.selectedId === id) state.selectedId = null;
    if (state.rotatePivot && state.rotatePivot.id === id) state.rotatePivot = null;
    onCircuitChanged();
  }

  function pointOnOrthogonalSegmentInterior(pt, a, b) {
    if (a.x === b.x && pt.x === a.x) {
      return pt.y > Math.min(a.y, b.y) && pt.y < Math.max(a.y, b.y);
    }
    if (a.y === b.y && pt.y === a.y) {
      return pt.x > Math.min(a.x, b.x) && pt.x < Math.max(a.x, b.x);
    }
    return false;
  }

  function pointOnAnySegment(pt, a, b, includeEnds) {
    const cross = (pt.x - a.x) * (b.y - a.y) - (pt.y - a.y) * (b.x - a.x);
    if (cross !== 0) return false;
    const minX = Math.min(a.x, b.x);
    const maxX = Math.max(a.x, b.x);
    const minY = Math.min(a.y, b.y);
    const maxY = Math.max(a.y, b.y);
    if (includeEnds) {
      return pt.x >= minX && pt.x <= maxX && pt.y >= minY && pt.y <= maxY;
    }
    return (
      pt.x >= minX &&
      pt.x <= maxX &&
      pt.y >= minY &&
      pt.y <= maxY &&
      !(pt.x === a.x && pt.y === a.y) &&
      !(pt.x === b.x && pt.y === b.y)
    );
  }

  function hasOtherComponentAt(key, excludeId) {
    const pt = parseCoord(key);
    for (const c of state.components) {
      if (c.id === excludeId || c.autoFor === excludeId) continue;
      if (c.n1 === key || c.n2 === key) return true;
      if (c.type === 'wire' && c.n2) {
        if (pointOnOrthogonalSegmentInterior(pt, parseCoord(c.n1), parseCoord(c.n2))) {
          return true;
        }
      }
    }
    return false;
  }

  function orthogonalSegmentsOverlap(a1, a2, b1, b2) {
    if (a1.x === a2.x && b1.x === b2.x && a1.x === b1.x) {
      const aMin = Math.min(a1.y, a2.y);
      const aMax = Math.max(a1.y, a2.y);
      const bMin = Math.min(b1.y, b2.y);
      const bMax = Math.max(b1.y, b2.y);
      return Math.min(aMax, bMax) > Math.max(aMin, bMin);
    }
    if (a1.y === a2.y && b1.y === b2.y && a1.y === b1.y) {
      const aMin = Math.min(a1.x, a2.x);
      const aMax = Math.max(a1.x, a2.x);
      const bMin = Math.min(b1.x, b2.x);
      const bMax = Math.max(b1.x, b2.x);
      return Math.min(aMax, bMax) > Math.max(aMin, bMin);
    }
    return false;
  }

  function compressPolyline(pts) {
    const out = [pts[0]];
    for (let i = 1; i < pts.length; i++) {
      const prev = out[out.length - 1];
      if (pts[i].x === prev.x && pts[i].y === prev.y) continue;
      if (out.length >= 2) {
        const pp = out[out.length - 2];
        if ((pp.x === prev.x && prev.x === pts[i].x) || (pp.y === prev.y && prev.y === pts[i].y)) {
          out[out.length - 1] = pts[i];
          continue;
        }
      }
      out.push(pts[i]);
    }
    return out;
  }

  function routeAutoWire(compId, anchorKey, newKey, compN1, compN2, otherAnchorKey) {
    if (anchorKey === newKey) return [];
    const a = parseCoord(anchorKey);
    const b = parseCoord(newKey);
    const c1 = parseCoord(compN1);
    const c2 = parseCoord(compN2);
    const otherA = otherAnchorKey ? parseCoord(otherAnchorKey) : null;

    const candidates = [];
    if (a.x === b.x || a.y === b.y) {
      candidates.push([a, b]);
      // Offset detours around straight path in case comp lies between a and b
      for (const delta of [-1, 1, -2, 2]) {
        if (a.x === b.x) {
          const x = a.x + delta;
          if (x >= 0 && x < GRID_COLS) candidates.push([a, { x, y: a.y }, { x, y: b.y }, b]);
        } else {
          const y = a.y + delta;
          if (y >= 0 && y < GRID_ROWS) candidates.push([a, { x: a.x, y }, { x: b.x, y }, b]);
        }
      }
    } else {
      // L-shaped paths
      candidates.push([a, { x: b.x, y: a.y }, b]);
      candidates.push([a, { x: a.x, y: b.y }, b]);
      // 1-cell outside doglegs to avoid overlapping nearby rails/components
      for (const delta of [-1, 1]) {
        const xOff = a.x + delta;
        if (xOff >= 0 && xOff < GRID_COLS) {
          candidates.push([a, { x: xOff, y: a.y }, { x: xOff, y: b.y }, b]);
        }
        const yOff = a.y + delta;
        if (yOff >= 0 && yOff < GRID_ROWS) {
          candidates.push([a, { x: a.x, y: yOff }, { x: b.x, y: yOff }, b]);
        }
      }
    }

    const otherComps = state.components.filter((c) => c.id !== compId && c.autoFor !== compId && c.n2);
    const otherEnd = newKey === compN1 ? c2 : c1;

    let bestPts = candidates[0];
    let bestScore = Infinity;

    for (const rawPts of candidates) {
      const pts = compressPolyline(rawPts);
      let score = pts.length * 4;
      for (let i = 0; i < pts.length - 1; i++) {
        const p1 = pts[i];
        const p2 = pts[i + 1];
        score += Math.abs(p2.x - p1.x) + Math.abs(p2.y - p1.y);

        // Strongly avoid touching the other end of the rotated component (would short it!)
        if (pointOnAnySegment(otherEnd, p1, p2, true)) score += 2000;
        // Avoid touching the other anchor (would short both sides together!)
        if (otherA && pointOnAnySegment(otherA, p1, p2, true)) score += 2000;
        // Avoid overlapping or crossing the rotated component's body
        if (orthogonalSegmentsOverlap(p1, p2, c1, c2)) score += 800;
        const midC = { x: (c1.x + c2.x) / 2, y: (c1.y + c2.y) / 2 };
        if (pointOnAnySegment(midC, p1, p2, false)) score += 500;

        // Prefer not running on top of existing non-wire components or unrelated wires
        for (const oc of otherComps) {
          const o1 = parseCoord(oc.n1);
          const o2 = parseCoord(oc.n2);
          if (orthogonalSegmentsOverlap(p1, p2, o1, o2)) {
            score += oc.type === 'wire' ? 120 : 400;
          }
          // Avoid hitting an unrelated terminal in the middle of our connector wire
          const o1Key = oc.n1;
          const o2Key = oc.n2;
          if (o1Key !== anchorKey && o1Key !== newKey && pointOnAnySegment(o1, p1, p2, false)) {
            score += 350;
          }
          if (o2Key !== anchorKey && o2Key !== newKey && pointOnAnySegment(o2, p1, p2, false)) {
            score += 350;
          }
        }
      }

      if (score < bestScore) {
        bestScore = score;
        bestPts = pts;
      }
    }

    const segments = [];
    for (let i = 0; i < bestPts.length - 1; i++) {
      const n1 = `${bestPts[i].x},${bestPts[i].y}`;
      const n2 = `${bestPts[i + 1].x},${bestPts[i + 1].y}`;
      if (n1 === n2) continue;
      segments.push({ n1, n2 });
    }
    return segments;
  }

  function addAutoWireSegments(compId, endName, segments) {
    for (const seg of segments) {
      const dup = state.components.some(
        (c) =>
          c.type === 'wire' &&
          ((c.n1 === seg.n1 && c.n2 === seg.n2) || (c.n1 === seg.n2 && c.n2 === seg.n1))
      );
      if (dup) continue;
      state.components.push({
        id: 'c_' + (++state.nextIdNum),
        label: nextLabel('wire'),
        type: 'wire',
        n1: seg.n1,
        n2: seg.n2,
        autoFor: compId,
        autoEnd: endName
      });
    }
  }

  function rotateComponent(id, direction = 1) {
    const comp = state.components.find((c) => c.id === id);
    if (!comp) return false;

    state.selectedId = comp.id;

    if (comp.type === 'ground') {
      const current = ((comp.rotation || 0) % 360 + 360) % 360;
      comp.rotation = (current + direction * 90 + 360) % 360;
      onCircuitChanged();
      return true;
    }

    if (!comp.n2) return false;

    const p1 = parseCoord(comp.n1);
    const p2 = parseCoord(comp.n2);
    const dx = p2.x - p1.x;
    const dy = p2.y - p1.y;

    let cx;
    let cy;
    let usingPivot = false;

    if ((dx + dy) % 2 === 0) {
      // Exact rotation around midpoint yields integer coordinates for even Manhattan length
      cx = (p1.x + p2.x) / 2;
      cy = (p1.y + p2.y) / 2;
      state.rotatePivot = null;
    } else {
      // Odd Manhattan length: reuse a stable integer pivot so 4 rotations return exactly
      if (state.rotatePivot && state.rotatePivot.id === comp.id) {
        cx = state.rotatePivot.cx;
        cy = state.rotatePivot.cy;
      } else {
        cx = Math.round((p1.x + p2.x) / 2);
        cy = Math.round((p1.y + p2.y) / 2);
        state.rotatePivot = { id: comp.id, cx, cy };
      }
      usingPivot = true;
    }

    // 90° rotation in screen coordinates (x right, y down):
    //   CW  (+1): (vx, vy) -> (-vy,  vx)
    //   CCW (-1): (vx, vy) -> ( vy, -vx)
    const rotPt = (pt) => {
      const vx = pt.x - cx;
      const vy = pt.y - cy;
      return {
        x: Math.round(cx + (direction >= 0 ? -vy : vy)),
        y: Math.round(cy + (direction >= 0 ? vx : -vx))
      };
    };

    let np1 = rotPt(p1);
    let np2 = rotPt(p2);

    const spanX = Math.abs(np2.x - np1.x);
    const spanY = Math.abs(np2.y - np1.y);
    if (spanX > GRID_COLS - 1 || spanY > GRID_ROWS - 1) {
      updateInspector();
      inspectorError.textContent = `Cannot rotate "${comp.label}": span exceeds the ${GRID_COLS}×${GRID_ROWS} grid bounds.`;
      inspectorError.classList.remove('hidden');
      renderSchematic();
      return false;
    }

    // Shift into grid bounds if rotation pushed an endpoint off-grid
    const minX = Math.min(np1.x, np2.x);
    const maxX = Math.max(np1.x, np2.x);
    const minY = Math.min(np1.y, np2.y);
    const maxY = Math.max(np1.y, np2.y);

    let shiftX = 0;
    let shiftY = 0;
    if (minX < 0) shiftX = -minX;
    else if (maxX >= GRID_COLS) shiftX = GRID_COLS - 1 - maxX;

    if (minY < 0) shiftY = -minY;
    else if (maxY >= GRID_ROWS) shiftY = GRID_ROWS - 1 - maxY;

    np1 = { x: np1.x + shiftX, y: np1.y + shiftY };
    np2 = { x: np2.x + shiftX, y: np2.y + shiftY };

    if (usingPivot && (shiftX !== 0 || shiftY !== 0) && state.rotatePivot) {
      state.rotatePivot.cx += shiftX;
      state.rotatePivot.cy += shiftY;
    }

    const newN1 = `${np1.x},${np1.y}`;
    const newN2 = `${np2.x},${np2.y}`;

    // Preserve connections with clean orthogonal auto-wires for non-wire components
    // (or any component that had other parts connected to its original terminals)
    let saved = state.rotateAnchors[comp.id];
    if (!saved) {
      saved = {
        n1: hasOtherComponentAt(comp.n1, comp.id) ? comp.n1 : null,
        n2: hasOtherComponentAt(comp.n2, comp.id) ? comp.n2 : null
      };
      if (saved.n1 || saved.n2) {
        state.rotateAnchors[comp.id] = saved;
      }
    } else {
      // Drop any saved anchor whose original junction no longer has another component
      if (saved.n1 && !hasOtherComponentAt(saved.n1, comp.id)) saved.n1 = null;
      if (saved.n2 && !hasOtherComponentAt(saved.n2, comp.id)) saved.n2 = null;
    }

    // Remove previous auto-generated connector wires for this component before re-routing
    state.components = state.components.filter((c) => c.autoFor !== comp.id);

    comp.n1 = newN1;
    comp.n2 = newN2;

    if (comp.type !== 'wire' && saved && (saved.n1 || saved.n2)) {
      const exactMatch = newN1 === saved.n1 && newN2 === saved.n2;
      const flippedMatch = Boolean(saved.n1 && saved.n2 && newN1 === saved.n2 && newN2 === saved.n1);

      if (exactMatch) {
        // Returned to original position — no jumper wires needed
        delete state.rotateAnchors[comp.id];
      } else if (!flippedMatch) {
        // Route orthogonal connector wires from each surviving anchor to its new terminal
        if (saved.n1 && newN1 !== saved.n1 && newN1 !== saved.n2) {
          const segs1 = routeAutoWire(comp.id, saved.n1, newN1, newN1, newN2, saved.n2);
          addAutoWireSegments(comp.id, 'n1', segs1);
        }
        if (saved.n2 && newN2 !== saved.n2 && newN2 !== saved.n1) {
          const segs2 = routeAutoWire(comp.id, saved.n2, newN2, newN1, newN2, saved.n1);
          addAutoWireSegments(comp.id, 'n2', segs2);
        }
      }
    }

    onCircuitChanged();
    return true;
  }

  function getTargetSwitch() {
    const selected = state.components.find((c) => c.id === state.selectedId && c.type === 'switch');
    if (selected) return selected;
    return state.components.find((c) => c.type === 'switch') || null;
  }

  function updateQuickSwitchButton() {
    if (!quickFlipSwitchBtn) return;
    const sw = getTargetSwitch();
    if (!sw) {
      quickFlipSwitchBtn.classList.add('hidden');
      return;
    }
    quickFlipSwitchBtn.classList.remove('hidden', 'sw-open', 'sw-closed');
    if (sw.closed) {
      quickFlipSwitchBtn.classList.add('sw-closed');
      quickFlipSwitchBtn.textContent = `Flip ${sw.label}: CLOSED → Open`;
    } else {
      quickFlipSwitchBtn.classList.add('sw-open');
      quickFlipSwitchBtn.textContent = `Flip ${sw.label}: OPEN (0 mA) → Close`;
    }
  }

  function onCircuitChanged() {
    updateInspector();
    updateQuickSwitchButton();
    if (autoSolveToggle.checked) {
      runSolver();
    } else {
      state.lastNetlist = null;
      state.lastResult = null;
      updateAnimationSegments(null, null);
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
    state.lastNetlist = netlist;
    state.lastResult = res;

    renderErrorAndWarnings(res);
    renderResultsTables(res);
    renderMnaMatrix(res);
    refreshCheckTargets(res);
    renderSchematic();
    updateAnimationSegments(res, netlist);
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
    refreshCheckTargets(null);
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

    // Draw Solved Node Voltage Badges (hidden during Check Answer practice mode)
    if (state.lastResult && state.lastResult.ok && !(hideLiveLabelsToggle && hideLiveLabelsToggle.checked)) {
      drawSolvedNodeBadges(state.lastResult);
    }

    renderPreview();
  }

  function drawGroundSymbol(c, selected) {
    const p = toPx(c.n1);
    const rot = ((c.rotation || 0) % 360 + 360) % 360;
    const color = selected ? '#2563eb' : '#0f172a';
    const g = svgEl('g', { 'data-id': c.id, style: 'cursor:pointer' });

    const body = svgEl('g', { transform: `translate(${p.x},${p.y}) rotate(${rot})` });
    body.appendChild(svgEl('circle', { cx: 0, cy: 8, r: 16, fill: 'transparent' }));
    body.appendChild(svgEl('line', { x1: 0, y1: 0, x2: 0, y2: 11, stroke: color, 'stroke-width': 2.5 }));
    body.appendChild(svgEl('line', { x1: -11, y1: 11, x2: 11, y2: 11, stroke: color, 'stroke-width': 2.5 }));
    body.appendChild(svgEl('line', { x1: -7, y1: 16, x2: 7, y2: 16, stroke: color, 'stroke-width': 2.2 }));
    body.appendChild(svgEl('line', { x1: -3, y1: 21, x2: 3, y2: 21, stroke: color, 'stroke-width': 2 }));
    g.appendChild(body);

    // Keep "0 V" label upright outside the rotated ground bars
    let lx = p.x;
    let ly = p.y + 33;
    if (rot === 90) {
      lx = p.x - 32;
      ly = p.y + 3.5;
    } else if (rot === 180) {
      lx = p.x;
      ly = p.y - 26;
    } else if (rot === 270) {
      lx = p.x + 32;
      ly = p.y + 3.5;
    }

    const txt = svgEl('text', {
      x: lx, y: ly, 'text-anchor': 'middle',
      fill: color, 'font-size': 10.5, 'font-weight': 700, 'font-family': 'var(--mono)'
    });
    txt.textContent = '0 V';
    g.appendChild(txt);

    componentLayer.appendChild(g);
  }

  function formatLiveCurrent(amps) {
    if (!Number.isFinite(amps) || Math.abs(amps) < 1e-12) return '0 mA';
    return Solver.formatCurrent(amps);
  }

  function dotSpeedFromCurrent(amps) {
    const mA = Math.abs(amps) * 1000;
    if (mA < 1e-9) return 0;
    return Math.min(200, Math.max(10, Math.pow(mA, 0.72) * 13));
  }

  function computeWireSegmentCurrent(wireSeg, netComponents, termToNode, branchById) {
    const targetNode = termToNode[wireSeg.n1];
    if (!targetNode) return null;

    // Build adjacency list of zero-ohm edges (wires + closed switches) inside this node excluding wireSeg
    const adj = new Map();
    for (const c of netComponents) {
      if (c.id === wireSeg.id) continue;
      if (c.type !== 'wire' && !(c.type === 'switch' && c.closed)) continue;
      if (termToNode[c.n1] !== targetNode) continue;
      if (!adj.has(c.n1)) adj.set(c.n1, []);
      if (!adj.has(c.n2)) adj.set(c.n2, []);
      adj.get(c.n1).push(c.n2);
      adj.get(c.n2).push(c.n1);
    }

    // BFS from wireSeg.n1 without using wireSeg
    const side1 = new Set([wireSeg.n1]);
    const queue = [wireSeg.n1];
    while (queue.length > 0) {
      const cur = queue.shift();
      for (const nxt of adj.get(cur) || []) {
        if (!side1.has(nxt)) {
          side1.add(nxt);
          queue.push(nxt);
        }
      }
    }

    // If wireSeg is in a parallel zero-ohm loop, current division is indeterminate
    if (side1.has(wireSeg.n2)) return null;

    // Sum active branch currents leaving side1 (signed n1 -> n2)
    let netLeaving = 0;
    for (const br of branchById.values()) {
      let i12 = 0;
      if (br.type === 'resistor') {
        i12 = br.signedCurrent || 0;
      } else if (br.type === 'voltage_source') {
        i12 = br.mnaCurrent || 0;
      } else {
        continue;
      }
      if (side1.has(br.n1)) netLeaving += i12;
      if (side1.has(br.n2)) netLeaving -= i12;
    }

    return Math.abs(netLeaving) < 1e-13 ? 0 : -netLeaving;
  }

  function updateAnimationSegments(res, netlist) {
    const prevOffsets = new Map();
    for (const seg of state.animSegments) {
      prevOffsets.set(seg.id, seg.offset);
    }

    const nextSegments = [];
    if (res && res.ok && netlist && Array.isArray(netlist.components)) {
      const branchById = new Map();
      for (const b of res.branches) {
        branchById.set(b.id, b);
      }

      const addSeg = (id, n1Key, n2Key, forward, amps, skipCenterRadius) => {
        const mag = Math.abs(amps);
        if (mag <= 1e-12) return;
        const p1 = toPx(n1Key);
        const p2 = toPx(n2Key);
        const x1 = forward ? p1.x : p2.x;
        const y1 = forward ? p1.y : p2.y;
        const x2 = forward ? p2.x : p1.x;
        const y2 = forward ? p2.y : p1.y;
        const len = Math.hypot(x2 - x1, y2 - y1);
        if (len < 12) return;
        nextSegments.push({
          id,
          x1,
          y1,
          x2,
          y2,
          len,
          current: mag,
          speed: dotSpeedFromCurrent(mag),
          offset: prevOffsets.get(id) || 0,
          skipCenterRadius: skipCenterRadius || 0
        });
      };

      // Active 2-terminal branches (resistors, voltage sources, closed switches)
      for (const br of res.branches) {
        if (br.currentMagnitude === null || br.currentMagnitude <= 1e-12) continue;
        let forward = true;
        let skipR = 0;
        if (br.type === 'resistor') {
          forward = br.signedCurrent >= 0;
        } else if (br.type === 'voltage_source') {
          forward = br.deliveredCurrent < 0;
          skipR = 16;
        } else if (br.type === 'switch') {
          forward = br.signedCurrent >= 0;
        }
        addSeg(br.id, br.n1, br.n2, forward, br.currentMagnitude, skipR);
      }

      // Split wire segments (exact cut-edge current from KCL)
      for (const w of netlist.components) {
        if (w.type !== 'wire') continue;
        const iw = computeWireSegmentCurrent(w, netlist.components, res.terminalToNode, branchById);
        if (iw === null || Math.abs(iw) <= 1e-12) continue;
        addSeg(w.id, w.n1, w.n2, iw >= 0, Math.abs(iw), 0);
      }
    }

    state.animSegments = nextSegments;
    renderCurrentDotsFrame(0);

    if (nextSegments.length > 0 && state.animRafId === null) {
      state.lastAnimTime = performance.now();
      state.animRafId = requestAnimationFrame(stepCurrentAnimation);
    } else if (nextSegments.length === 0 && state.animRafId !== null) {
      cancelAnimationFrame(state.animRafId);
      state.animRafId = null;
      currentDotsLayer.innerHTML = '';
    }
  }

  function renderCurrentDotsFrame(dt) {
    if (!currentDotsLayer) return;
    currentDotsLayer.innerHTML = '';
    const SPACING = 28;

    for (const seg of state.animSegments) {
      seg.offset = (seg.offset + seg.speed * dt) % SPACING;
      const ux = (seg.x2 - seg.x1) / seg.len;
      const uy = (seg.y2 - seg.y1) / seg.len;
      const midX = (seg.x1 + seg.x2) / 2;
      const midY = (seg.y1 + seg.y2) / 2;

      for (let d = seg.offset; d < seg.len - 2; d += SPACING) {
        const px = seg.x1 + ux * d;
        const py = seg.y1 + uy * d;
        if (seg.skipCenterRadius > 0 && Math.hypot(px - midX, py - midY) < seg.skipCenterRadius) {
          continue;
        }
        currentDotsLayer.appendChild(
          svgEl('circle', {
            cx: px.toFixed(1),
            cy: py.toFixed(1),
            r: 3.1,
            fill: '#10b981',
            stroke: '#ffffff',
            'stroke-width': 1
          })
        );
      }
    }
  }

  function stepCurrentAnimation(now) {
    if (state.animSegments.length === 0) {
      state.animRafId = null;
      return;
    }
    const dt = Math.min(0.05, Math.max(0, (now - state.lastAnimTime) / 1000));
    state.lastAnimTime = now;
    renderCurrentDotsFrame(dt);
    state.animRafId = requestAnimationFrame(stepCurrentAnimation);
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

    // Live V/I readout pill + current arrow on the opposite side when solved
    const hideLive = Boolean(hideLiveLabelsToggle && hideLiveLabelsToggle.checked);
    if (br && state.lastResult && state.lastResult.ok && !hideLive) {
      const hasCurrent = br.currentMagnitude !== null && br.currentMagnitude > 1e-12;
      let vMag = 0;
      if (br.type === 'resistor') {
        vMag = Math.abs(br.voltageDrop || 0);
      } else if (br.type === 'voltage_source') {
        vMag = Math.abs(br.voltage || 0);
      } else if (br.type === 'switch') {
        if (!br.closed) {
          const v1 = state.lastResult.nodeVoltages[br.fromNode] || 0;
          const v2 = state.lastResult.nodeVoltages[br.toNode] || 0;
          vMag = Math.abs(v1 - v2);
        } else {
          vMag = 0;
        }
      }

      const vText = Solver.formatVoltage(vMag);
      const iText = br.currentMagnitude === null ? '0 Ω loop' : formatLiveCurrent(br.currentMagnitude);
      const viText = `${vText} | ${iText}`;

      const curDist = c.type === 'voltage_source' ? -25 : -19;
      const ux = dx / len;
      const uy = dy / len;
      const cx = midX + nx * curDist;
      const cy = midY + ny * curDist;

      if (hasCurrent) {
        let forward = true; // n1 -> n2
        if (br.type === 'resistor') {
          forward = br.signedCurrent >= 0;
        } else if (br.type === 'voltage_source') {
          forward = br.deliveredCurrent < 0;
        } else if (br.type === 'switch') {
          forward = br.signedCurrent >= 0;
        }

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
      }

      const pillW = Math.max(54, viText.length * 6.2 + 12);
      const pillH = 16;
      const halfExtent = Math.abs(nx) * (pillW / 2) + Math.abs(ny) * (pillH / 2);
      const arrowClear = hasCurrent ? 12 : 2;
      const pillDist = Math.abs(curDist) + arrowClear + halfExtent;
      const rawTx = midX - nx * pillDist;
      const rawTy = midY - ny * pillDist;
      const tx = Math.min(800 - pillW / 2 - 4, Math.max(pillW / 2 + 4, rawTx));
      const ty = Math.min(500 - pillH / 2 - 4, Math.max(pillH / 2 + 4, rawTy));
      const isOpen = br.type === 'switch' && !br.closed;
      const pillFill = isOpen ? '#fffbeb' : hasCurrent ? '#ecfdf5' : '#f8fafc';
      const pillStroke = isOpen ? '#fcd34d' : hasCurrent ? '#6ee7b7' : '#cbd5e1';
      const textFill = isOpen ? '#92400e' : hasCurrent ? '#065f46' : '#475569';

      const pill = svgEl('g', { style: 'pointer-events:none' });
      pill.appendChild(
        svgEl('rect', {
          x: tx - pillW / 2, y: ty - pillH / 2,
          width: pillW, height: pillH, rx: 4,
          fill: pillFill, stroke: pillStroke, 'stroke-width': 1, opacity: 0.95
        })
      );
      const curTxt = svgEl('text', {
        x: tx, y: ty + 3.5,
        'text-anchor': 'middle',
        fill: textFill, 'font-size': 10, 'font-weight': 700, 'font-family': 'var(--mono)'
      });
      curTxt.textContent = viText;
      pill.appendChild(curTxt);
      overlayLayer.appendChild(pill);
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
    if (state.hoverGrid && state.activeTool !== 'select' && state.activeTool !== 'delete' && state.activeTool !== 'rotate') {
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
    svg.classList.toggle('mode-rotate', tool === 'rotate');

    const hints = {
      select: 'Click a component to inspect or edit. Click a switch to toggle Open/Closed.',
      wire: 'Click start grid node and end grid node (or drag) to draw a wire.',
      voltage_source: 'Click (+) terminal node first, then (−) terminal node to place a DC Voltage Source.',
      resistor: 'Click start node and end node (or drag) to place a Resistor.',
      switch: 'Click start node and end node (or drag) to place a Switch.',
      ground: 'Click any grid node to place a 0 V Ground reference.',
      rotate: 'Click any component or wire to rotate it 90° clockwise (or press R with a part selected).',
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

    if (state.activeTool === 'rotate') {
      if (compId) rotateComponent(compId, evt.shiftKey ? -1 : 1);
      return;
    }

    if (state.activeTool === 'select') {
      if (compId) {
        if (state.selectedId !== compId) state.rotatePivot = null;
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
        state.rotatePivot = null;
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
    if ((evt.key === 'r' || evt.key === 'R') && !evt.ctrlKey && !evt.metaKey && !evt.altKey && state.selectedId) {
      const tag = document.activeElement && document.activeElement.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      evt.preventDefault();
      rotateComponent(state.selectedId, evt.shiftKey ? -1 : 1);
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
      propToggleSwitchBtn.textContent = comp.closed
        ? 'Closed (0 Ω) — Click to Open'
        : 'Open (0 mA) — Click to Close';
    }
    updateQuickSwitchButton();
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

  if (quickFlipSwitchBtn) {
    quickFlipSwitchBtn.addEventListener('click', () => {
      const sw = getTargetSwitch();
      if (!sw) return;
      sw.closed = !sw.closed;
      state.selectedId = sw.id;
      onCircuitChanged();
    });
  }

  propRotateBtn.addEventListener('click', (evt) => {
    if (state.selectedId) rotateComponent(state.selectedId, evt.shiftKey ? -1 : 1);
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
    state.rotatePivot = null;
    state.rotateAnchors = {};
    updateInspector();
    updateQuickSwitchButton();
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
    state.rotatePivot = null;
    state.rotateAnchors = {};
    state.lastNetlist = null;
    state.lastResult = null;
    updateAnimationSegments(null, null);
    updateInspector();
    updateQuickSwitchButton();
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

  // --------------------------------------------------------------------------
  // Check My Answer (Interactive Hand-Calculation Verifier)
  // --------------------------------------------------------------------------
  function parseAnswerValue(raw, expectedUnit) {
    if (typeof raw !== 'string') return NaN;
    let s = raw.trim();
    if (!s) return NaN;

    // Strip optional trailing unit matching expected base unit (V, A, W)
    const unitRegex = expectedUnit === 'V'
      ? /volts?|v$/i
      : expectedUnit === 'A'
        ? /amps?|amperes?|a$/i
        : /watts?|w$/i;
    s = s.replace(unitRegex, '').trim();

    const mults = {
      '': 1,
      n: 1e-9,
      u: 1e-6,
      'µ': 1e-6,
      m: 1e-3,
      k: 1e3,
      K: 1e3,
      M: 1e6,
      G: 1e9
    };

    const match = /^([+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?)\s*([nuµmkKMG]?)$/.exec(s);
    if (!match) return NaN;
    const num = parseFloat(match[1]);
    const mult = mults[match[2] || ''];
    return mult !== undefined ? num * mult : NaN;
  }

  function formatTargetValue(val, unit) {
    if (unit === 'A' && Math.abs(val) < 1e-12) return '0 mA';
    return Solver.formatSI(val, unit, 4);
  }

  function updateCheckUnitHint() {
    if (!checkUnitHint || !checkTargetSelect) return;
    const target = state.checkTargets.find((t) => t.key === checkTargetSelect.value);
    if (!target) {
      checkUnitHint.textContent = 'Solve a valid circuit first to select a target.';
      return;
    }
    const examples = {
      V: 'e.g. 6 V, 500 mV, 0',
      A: 'e.g. 6 mA, 0.006 A, 10 µA, 0',
      W: 'e.g. 36 mW, 0.036 W, 0'
    };
    checkUnitHint.textContent = `${target.label} (${target.unit}): ${examples[target.unit] || ''}`;
  }

  function refreshCheckTargets(res) {
    if (!checkTargetSelect) return;
    const prevKey = checkTargetSelect.value;
    const targets = [];

    if (res && res.ok) {
      for (const node of res.nodes) {
        if (node.isGround) continue;
        targets.push({
          key: `node:${node.id}`,
          label: `V(${node.id}) — Node Voltage`,
          shortLabel: `V(${node.id})`,
          unit: 'V',
          value: node.voltage
        });
      }
      for (const br of res.branches) {
        if (br.currentMagnitude !== null) {
          targets.push({
            key: `cur:${br.id}`,
            label: `I(${br.label}) — Current`,
            shortLabel: `I(${br.label})`,
            unit: 'A',
            value: br.currentMagnitude
          });
        }
        if (br.type === 'resistor' || br.type === 'voltage_source') {
          targets.push({
            key: `pwr:${br.id}`,
            label: `P(${br.label}) — Power`,
            shortLabel: `P(${br.label})`,
            unit: 'W',
            value: br.power
          });
        }
      }
    }

    state.checkTargets = targets;
    checkTargetSelect.innerHTML = '';

    if (targets.length === 0) {
      const opt = document.createElement('option');
      opt.value = '';
      opt.textContent = '(Solve a valid circuit first)';
      checkTargetSelect.appendChild(opt);
      updateCheckUnitHint();
      return;
    }

    for (const t of targets) {
      const opt = document.createElement('option');
      opt.value = t.key;
      opt.textContent = t.label;
      checkTargetSelect.appendChild(opt);
    }

    if (targets.some((t) => t.key === prevKey)) {
      checkTargetSelect.value = prevKey;
    }
    updateCheckUnitHint();
  }

  function renderCheckHistory() {
    if (!checkHistoryList || !checkScoreBadge) return;
    checkScoreBadge.textContent = `${state.checkCorrect}/${state.checkTotal}`;
    checkScoreBadge.classList.remove('badge-neutral', 'badge-pass', 'badge-fail');
    if (state.checkTotal === 0) {
      checkScoreBadge.classList.add('badge-neutral');
      checkHistoryList.innerHTML = '<p class="muted-note">Select a voltage, current, or power above and enter your hand-calculated result.</p>';
      return;
    }
    checkScoreBadge.classList.add(state.checkCorrect === state.checkTotal ? 'badge-pass' : 'badge-fail');

    checkHistoryList.innerHTML = '';
    for (const entry of state.checkHistory.slice(0, 8)) {
      const div = document.createElement('div');
      div.className = `test-item ${entry.pass ? 'pass' : 'fail'}`;
      div.innerHTML = `
        <div class="test-item-head">
          <span>${escapeHtml(entry.shortLabel)}</span>
          <span>${entry.pass ? 'PASS' : 'MISS'}</span>
        </div>
        <div class="test-item-detail">${escapeHtml(entry.detail)}</div>
      `;
      checkHistoryList.appendChild(div);
    }
  }

  function showCheckFeedback(kind, text) {
    if (!checkFeedback) return;
    checkFeedback.classList.remove('hidden', 'is-pass', 'is-fail', 'is-info');
    checkFeedback.classList.add(kind === 'pass' ? 'is-pass' : kind === 'fail' ? 'is-fail' : 'is-info');
    checkFeedback.textContent = text;
  }

  if (hideLiveLabelsToggle) {
    hideLiveLabelsToggle.addEventListener('change', () => renderSchematic());
  }

  if (checkTargetSelect) {
    checkTargetSelect.addEventListener('change', () => {
      updateCheckUnitHint();
      if (checkFeedback) checkFeedback.classList.add('hidden');
    });
  }

  if (checkAnswerForm) {
    checkAnswerForm.addEventListener('submit', (evt) => {
      evt.preventDefault();
      const target = state.checkTargets.find((t) => t.key === checkTargetSelect.value);
      if (!target) {
        showCheckFeedback('info', 'Solve a valid circuit first before checking an answer.');
        return;
      }

      const entered = parseAnswerValue(checkAnswerInput.value, target.unit);
      if (!Number.isFinite(entered)) {
        showCheckFeedback('fail', `Could not parse "${checkAnswerInput.value}". Enter a number with optional SI prefix (e.g., 6 mA, 6 V, 36 mW).`);
        return;
      }

      const expected = target.value;
      const absErr = Math.abs(entered - expected);
      const tol = Math.max(1e-6, 0.01 * Math.abs(expected));
      const pass = absErr <= tol;

      state.checkTotal++;
      if (pass) state.checkCorrect++;

      const enteredStr = formatTargetValue(entered, target.unit);
      const expectedStr = formatTargetValue(expected, target.unit);
      const pctErr = Math.abs(expected) > 1e-12 ? (absErr / Math.abs(expected)) * 100 : (absErr > 0 ? 100 : 0);

      let msg;
      if (pass) {
        msg = `Correct! ${target.shortLabel} = ${enteredStr} matches the MNA solution (${expectedStr}, error ${pctErr.toFixed(2)}%).`;
      } else {
        const dir = entered > expected ? 'too high' : 'too low';
        let unitHint = '';
        if (Math.abs(expected) > 1e-12) {
          const ratio = Math.abs(entered / expected);
          if (Math.abs(ratio - 1000) < 10 || Math.abs(ratio - 0.001) < 0.0001) {
            unitHint = ' Hint: off by ×1000 — check your unit prefix (m, k, µ).';
          }
        }
        msg = `Not quite — ${enteredStr} is ${dir} (error ${pctErr.toFixed(1)}%).${unitHint}`;
      }

      showCheckFeedback(pass ? 'pass' : 'fail', msg);
      state.checkHistory.unshift({
        shortLabel: target.shortLabel,
        pass,
        detail: pass
          ? `Entered ${enteredStr} ≈ ${expectedStr}`
          : `Entered ${enteredStr} (expected ${expectedStr})`
      });
      renderCheckHistory();
    });
  }

  if (checkNextBtn) {
    checkNextBtn.addEventListener('click', () => {
      if (state.checkTargets.length === 0) return;
      const idx = state.checkTargets.findIndex((t) => t.key === checkTargetSelect.value);
      const nextIdx = (idx + 1) % state.checkTargets.length;
      checkTargetSelect.value = state.checkTargets[nextIdx].key;
      checkAnswerInput.value = '';
      if (checkFeedback) checkFeedback.classList.add('hidden');
      updateCheckUnitHint();
      checkAnswerInput.focus();
    });
  }

  if (checkRevealBtn) {
    checkRevealBtn.addEventListener('click', () => {
      const target = state.checkTargets.find((t) => t.key === checkTargetSelect.value);
      if (!target) return;
      const exactStr = formatTargetValue(target.value, target.unit);
      showCheckFeedback('info', `Exact MNA solution: ${target.shortLabel} = ${exactStr} (${target.value.toPrecision(5)} ${target.unit}).`);
    });
  }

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
