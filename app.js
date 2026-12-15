// Electric Field & Equipotential Lab - drawing and interaction.
const canvas = document.getElementById("canvas");
const ctx = canvas.getContext("2d");
const $ = (id) => document.getElementById(id);

let charges = [];          // {x, y, q}  q in nC
let particles = [];        // test charges {x, y, vx, vy, trail: [], alive}
let W = 0, H = 0;
let cache = null;          // field lines + potential grid, rebuilt when charges change
let mouse = { x: -1, y: -1 };
let drag = null, downAt = null, moved = false;

const CELL = 8;
const LEVELS = [10, 20, 40, 80, 160, 320, 640, 1280];

function resize() {
  const dpr = window.devicePixelRatio || 1;
  W = canvas.clientWidth; H = canvas.clientHeight;
  canvas.width = W * dpr; canvas.height = H * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  invalidate();
}

function invalidate() { cache = null; requestDraw(); }

function buildCache() {
  // potential grid for heat-map and contours
  const cols = Math.ceil(W / CELL) + 1, rows = Math.ceil(H / CELL) + 1;
  const grid = [];
  for (let j = 0; j < rows; j++) {
    const row = new Float64Array(cols);
    for (let i = 0; i < cols; i++) row[i] = potentialAt(charges, i * CELL, j * CELL);
    grid.push(row);
  }
  // field lines start around positive charges (or negatives if there are no positives)
  const lines = [];
  const pos = charges.filter((c) => c.q > 0), neg = charges.filter((c) => c.q < 0);
  const seeds = pos.length ? pos.map((c) => [c, 1]) : neg.map((c) => [c, -1]);
  const totalQ = charges.reduce((s, c) => s + c.q, 0);
  if (pos.length && totalQ < 0) neg.forEach((c) => seeds.push([c, -1]));
  for (const [c, dir] of seeds) {
    const n = Math.min(40, 12 * Math.abs(c.q));
    for (let k = 0; k < n; k++) {
      const a = (2 * Math.PI * (k + 0.5)) / n;
      lines.push(traceFieldLine(charges, c.x + 9 * Math.cos(a), c.y + 9 * Math.sin(a), dir, W, H));
    }
  }
  const contours = [];
  for (const L of LEVELS) for (const s of [1, -1]) contours.push({ v: s * L, segs: contourSegments(grid, CELL, s * L) });
  cache = { grid, lines, contours };
}

let drawQueued = false;
function requestDraw() {
  if (!drawQueued) { drawQueued = true; requestAnimationFrame(frame); }
}

function frame() {
  drawQueued = false;
  if (!cache) buildCache();
  stepParticles();
  draw();
  if (particles.some((p) => p.alive)) requestDraw();
}

function draw() {
  ctx.fillStyle = "#0b1020";
  ctx.fillRect(0, 0, W, H);

  if ($("showHeat").checked) drawHeat();
  if ($("showEquip").checked) drawContours();
  if ($("showLines").checked) drawLines();
  if ($("showVectors").checked) drawVectors();
  drawParticles();
  drawCharges();
}

function drawHeat() {
  const { grid } = cache;
  for (let j = 0; j < grid.length; j++) {
    for (let i = 0; i < grid[0].length; i++) {
      const v = grid[j][i];
      const t = Math.min(1, Math.log10(1 + Math.abs(v)) / 3.3);
      ctx.fillStyle = v > 0 ? `rgba(248,113,113,${t * 0.55})` : `rgba(96,165,250,${t * 0.55})`;
      ctx.fillRect(i * CELL - CELL / 2, j * CELL - CELL / 2, CELL, CELL);
    }
  }
}

function drawContours() {
  ctx.setLineDash([4, 4]);
  ctx.lineWidth = 1;
  for (const { v, segs } of cache.contours) {
    ctx.strokeStyle = v > 0 ? "rgba(252,165,165,.55)" : "rgba(147,197,253,.55)";
    ctx.beginPath();
    for (const [a, b] of segs) { ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); }
    ctx.stroke();
  }
  ctx.setLineDash([]);
}

function drawLines() {
  ctx.strokeStyle = "rgba(226,232,240,.7)";
  ctx.lineWidth = 1.1;
  for (const pts of cache.lines) {
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (const p of pts) ctx.lineTo(p[0], p[1]);
    ctx.stroke();
    // small arrow head in the middle of the line, pointing along E
    const m = Math.floor(pts.length / 2);
    if (pts.length > 20) {
      const f = fieldAt(charges, pts[m][0], pts[m][1]);
      arrowHead(pts[m][0], pts[m][1], Math.atan2(f.ey, f.ex), 6, "rgba(226,232,240,.9)");
    }
  }
}

function arrowHead(x, y, ang, size, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x + size * Math.cos(ang), y + size * Math.sin(ang));
  ctx.lineTo(x + size * Math.cos(ang + 2.5), y + size * Math.sin(ang + 2.5));
  ctx.lineTo(x + size * Math.cos(ang - 2.5), y + size * Math.sin(ang - 2.5));
  ctx.fill();
}

function drawVectors() {
  const step = 36;
  for (let y = step / 2; y < H; y += step) {
    for (let x = step / 2; x < W; x += step) {
      const f = fieldAt(charges, x, y);
      if (f.mag === 0) continue;
      const len = Math.min(16, 3 * Math.log10(1 + f.mag));
      const ang = Math.atan2(f.ey, f.ex);
      const t = Math.min(1, Math.log10(1 + f.mag) / 5);
      const col = `hsl(${50 - t * 50}, 95%, ${45 + t * 20}%)`;
      ctx.strokeStyle = col;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(x - (len / 2) * Math.cos(ang), y - (len / 2) * Math.sin(ang));
      ctx.lineTo(x + (len / 2) * Math.cos(ang), y + (len / 2) * Math.sin(ang));
      ctx.stroke();
      arrowHead(x + (len / 2) * Math.cos(ang), y + (len / 2) * Math.sin(ang), ang, 4, col);
    }
  }
}

function drawCharges() {
  for (const c of charges) {
    const r = 10 + 2 * Math.min(6, Math.abs(c.q));
    const g = ctx.createRadialGradient(c.x - r / 3, c.y - r / 3, 2, c.x, c.y, r);
    g.addColorStop(0, c.q > 0 ? "#fecaca" : "#bfdbfe");
    g.addColorStop(1, c.q > 0 ? "#dc2626" : "#2563eb");
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(c.x, c.y, r, 0, 2 * Math.PI); ctx.fill();
    ctx.fillStyle = "#fff";
    ctx.font = "bold 12px system-ui";
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText((c.q > 0 ? "+" : "") + c.q, c.x, c.y);
  }
}

// ---------- test charges ----------
function launch(x, y) {
  particles.push({ x, y, vx: 0, vy: 0, trail: [[x, y]], alive: true });
  requestDraw();
}

function stepParticles() {
  for (const p of particles) {
    if (!p.alive) continue;
    for (let s = 0; s < 4; s++) {                       // 4 small sub-steps per frame
      const f = fieldAt(charges, p.x, p.y);
      const a = 0.0004;                                // (q/m) scaled to pixels
      p.vx += f.ex * a; p.vy += f.ey * a;
      const sp = Math.hypot(p.vx, p.vy);
      if (sp > 6) { p.vx *= 6 / sp; p.vy *= 6 / sp; }  // speed limit keeps it visible
      p.x += p.vx; p.y += p.vy;
    }
    p.trail.push([p.x, p.y]);
    if (p.trail.length > 900) p.trail.shift();
    const hit = charges.some((c) => c.q < 0 && Math.hypot(c.x - p.x, c.y - p.y) < 12);
    if (hit || p.x < -40 || p.y < -40 || p.x > W + 40 || p.y > H + 40) p.alive = false;
  }
}

function drawParticles() {
  for (const p of particles) {
    ctx.strokeStyle = "rgba(250,204,21,.8)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    p.trail.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.stroke();
    ctx.fillStyle = "#facc15";
    ctx.beginPath(); ctx.arc(p.x, p.y, 4, 0, 2 * Math.PI); ctx.fill();
  }
}

// ---------- probe ----------
function updateProbe() {
  if (mouse.x < 0) return;
  const f = fieldAt(charges, mouse.x, mouse.y);
  const v = potentialAt(charges, mouse.x, mouse.y);
  $("pPos").textContent = `(${(mouse.x / 100).toFixed(2)}, ${(mouse.y / 100).toFixed(2)}) m`;
  $("pE").textContent = eng(f.mag, "N/C");
  $("pDir").textContent = f.mag ? `${((-Math.atan2(f.ey, f.ex) * 180) / Math.PI).toFixed(1)}°` : "-";
  $("pV").textContent = eng(v, "V");
}

// ---------- presets ----------
const PRESETS = {
  dipole: () => [{ x: W / 2 - 120, y: H / 2, q: 2 }, { x: W / 2 + 120, y: H / 2, q: -2 }],
  like: () => [{ x: W / 2 - 120, y: H / 2, q: 2 }, { x: W / 2 + 120, y: H / 2, q: 2 }],
  quad: () => [
    { x: W / 2 - 100, y: H / 2 - 100, q: 2 }, { x: W / 2 + 100, y: H / 2 - 100, q: -2 },
    { x: W / 2 - 100, y: H / 2 + 100, q: -2 }, { x: W / 2 + 100, y: H / 2 + 100, q: 2 },
  ],
  plates: () => {
    const out = [];
    for (let i = -5; i <= 5; i++) {
      out.push({ x: W / 2 + i * 26, y: H / 2 - 90, q: 1 });
      out.push({ x: W / 2 + i * 26, y: H / 2 + 90, q: -1 });
    }
    return out;
  },
  single: () => [{ x: W / 2, y: H / 2, q: 3 }],
  clear: () => [],
};

function chargeAt(x, y) {
  return charges.find((c) => Math.hypot(c.x - x, c.y - y) < 10 + 2 * Math.min(6, Math.abs(c.q)) + 3);
}

// ---------- events ----------
canvas.addEventListener("mousedown", (e) => {
  const x = e.offsetX, y = e.offsetY;
  drag = chargeAt(x, y) || null;
  downAt = { x, y, shift: e.shiftKey };
  moved = false;
});
canvas.addEventListener("mousemove", (e) => {
  mouse = { x: e.offsetX, y: e.offsetY };
  if (drag) { drag.x = mouse.x; drag.y = mouse.y; moved = true; invalidate(); }
  updateProbe();
});
canvas.addEventListener("mouseup", (e) => {
  if (!drag && downAt && Math.hypot(e.offsetX - downAt.x, e.offsetY - downAt.y) < 4) {
    charges.push({ x: downAt.x, y: downAt.y, q: downAt.shift ? -1 : 1 });
    invalidate();
  }
  drag = null; downAt = null;
});
canvas.addEventListener("dblclick", (e) => {
  const c = chargeAt(e.offsetX, e.offsetY);
  if (c) {
    // the two clicks of a double-click may have added a charge; remove the clicked one
    charges = charges.filter((x) => x !== c);
    invalidate();
  }
});
canvas.addEventListener("wheel", (e) => {
  const c = chargeAt(e.offsetX, e.offsetY);
  if (!c) return;
  e.preventDefault();
  let q = c.q + (e.deltaY < 0 ? 1 : -1);
  if (q === 0) q = e.deltaY < 0 ? 1 : -1;
  c.q = Math.max(-6, Math.min(6, q));
  invalidate(); updateProbe();
}, { passive: false });
canvas.addEventListener("mouseleave", () => { mouse = { x: -1, y: -1 }; });
window.addEventListener("keydown", (e) => {
  if (e.key.toLowerCase() === "t" && mouse.x >= 0) launch(mouse.x, mouse.y);
});
document.querySelectorAll("[data-preset]").forEach((b) => b.addEventListener("click", () => {
  charges = PRESETS[b.dataset.preset]();
  particles = [];
  invalidate();
}));
["showLines", "showEquip", "showHeat", "showVectors"].forEach((id) => $(id).addEventListener("change", requestDraw));
$("clearTraces").addEventListener("click", () => { particles = []; requestDraw(); });
window.addEventListener("resize", resize);

resize();
charges = PRESETS.dipole();
invalidate();
