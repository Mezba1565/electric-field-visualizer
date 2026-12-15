// Pure physics helpers (no drawing). 1 pixel = 1 cm.
const K = 8.99e9;          // Coulomb constant, N·m²/C²
const NANO = 1e-9;         // charges are stored in nC
const PX_TO_M = 0.01;      // 1 px = 1 cm

/** Electric field (N/C) at point (x, y) in pixels, from an array of {x, y, q(nC)}. */
function fieldAt(charges, x, y) {
  let ex = 0, ey = 0;
  for (const c of charges) {
    const dx = (x - c.x) * PX_TO_M, dy = (y - c.y) * PX_TO_M;
    const r2 = dx * dx + dy * dy;
    if (r2 < 1e-8) continue;
    const r = Math.sqrt(r2);
    const e = (K * c.q * NANO) / r2;          // magnitude, sign gives direction
    ex += (e * dx) / r;
    ey += (e * dy) / r;
  }
  return { ex, ey, mag: Math.hypot(ex, ey) };
}

/** Electric potential (V) at point (x, y). */
function potentialAt(charges, x, y) {
  let v = 0;
  for (const c of charges) {
    const r = Math.max(Math.hypot(x - c.x, y - c.y) * PX_TO_M, 1e-4);
    v += (K * c.q * NANO) / r;
  }
  return v;
}

/**
 * Trace one field line with 4th-order Runge-Kutta, following the unit field
 * direction. dir = +1 follows E (away from +), -1 goes against E.
 */
function traceFieldLine(charges, x, y, dir, w, h, step = 3, maxSteps = 1600) {
  const pts = [[x, y]];
  const unit = (px, py) => {
    const f = fieldAt(charges, px, py);
    return f.mag === 0 ? [0, 0] : [(dir * f.ex) / f.mag, (dir * f.ey) / f.mag];
  };
  for (let i = 0; i < maxSteps; i++) {
    const k1 = unit(x, y);
    const k2 = unit(x + (k1[0] * step) / 2, y + (k1[1] * step) / 2);
    const k3 = unit(x + (k2[0] * step) / 2, y + (k2[1] * step) / 2);
    const k4 = unit(x + k3[0] * step, y + k3[1] * step);
    x += (step / 6) * (k1[0] + 2 * k2[0] + 2 * k3[0] + k4[0]);
    y += (step / 6) * (k1[1] + 2 * k2[1] + 2 * k3[1] + k4[1]);
    pts.push([x, y]);
    if (x < -50 || y < -50 || x > w + 50 || y > h + 50) break;
    // stop when the line reaches a charge of the opposite sign
    if (charges.some((c) => Math.hypot(c.x - x, c.y - y) < 6 && Math.sign(c.q) === -dir)) break;
  }
  return pts;
}

/**
 * Marching squares: returns line segments where the potential grid crosses `level`.
 * grid[j][i] holds V at (i*cell, j*cell).
 */
function contourSegments(grid, cell, level) {
  const segs = [];
  const lerp = (a, b, va, vb) => a + ((level - va) / (vb - va)) * (b - a);
  for (let j = 0; j < grid.length - 1; j++) {
    for (let i = 0; i < grid[0].length - 1; i++) {
      const v0 = grid[j][i], v1 = grid[j][i + 1], v2 = grid[j + 1][i + 1], v3 = grid[j + 1][i];
      const x = i * cell, y = j * cell;
      const pts = [];
      if ((v0 < level) !== (v1 < level)) pts.push([lerp(x, x + cell, v0, v1), y]);
      if ((v1 < level) !== (v2 < level)) pts.push([x + cell, lerp(y, y + cell, v1, v2)]);
      if ((v3 < level) !== (v2 < level)) pts.push([lerp(x, x + cell, v3, v2), y + cell]);
      if ((v0 < level) !== (v3 < level)) pts.push([x, lerp(y, y + cell, v0, v3)]);
      if (pts.length === 2) segs.push(pts);
      else if (pts.length === 4) segs.push([pts[0], pts[1]], [pts[2], pts[3]]);
    }
  }
  return segs;
}

/** Engineering notation helper: 12345 -> "12.3 k". */
function eng(v, unit) {
  const a = Math.abs(v);
  const table = [[1e9, "G"], [1e6, "M"], [1e3, "k"], [1, ""], [1e-3, "m"]];
  for (const [s, p] of table) if (a >= s) return `${(v / s).toFixed(2)} ${p}${unit}`;
  return `${v.toExponential(2)} ${unit}`;
}

if (typeof module !== "undefined") module.exports = { fieldAt, potentialAt, traceFieldLine, contourSegments, eng, K };
