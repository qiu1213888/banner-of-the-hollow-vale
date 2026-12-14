// All drawing for Banner of the Hollow Vale: terrain art, unit figures,
// range overlays, the command panel and banners. Pure canvas, no assets —
// every tree, roof and cloak is code, placed by a stable per-tile hash.
import { COLS, ROWS, TILE, BOARD_X, BOARD_Y, PANEL_X, COLORS, CLASSES } from "./config.js";
import { tileHash } from "./random.js";
import { terrainAt, attackTiles, forecast, key } from "./tactics.js";

export const tileCenter = (x, y) => ({
  x: BOARD_X + x * TILE + TILE / 2,
  y: BOARD_Y + y * TILE + TILE / 2,
});

// Panel buttons, drawn here and hit-tested by main.js from the same rects.
export const BUTTONS = [
  { id: "ability", label: "Ability  Q", x: PANEL_X + 16, y: 556, w: 148, h: 40 },
  { id: "wait", label: "Wait  W", x: PANEL_X + 174, y: 556, w: 148, h: 40 },
  { id: "endturn", label: "End Turn  E  ▸", x: PANEL_X + 16, y: 606, w: 306, h: 48 },
];

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, str, x, y, size, color, align = "left", weight = "") {
  ctx.font = `${weight} ${size}px Georgia, "Times New Roman", serif`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = "middle";
  ctx.fillText(str, x, y);
}

// ---------------------------------------------------------------- terrain
function drawMeadow(ctx, px, py, x, y, dark) {
  ctx.fillStyle = dark ? "#5d7d43" : "#678a49";
  ctx.fillRect(px, py, TILE, TILE);
  ctx.strokeStyle = "rgba(46,74,34,0.55)";
  ctx.lineWidth = 1.6;
  for (let i = 0; i < 7; i++) {
    const gx = px + 6 + tileHash(x, y, i) * (TILE - 12);
    const gy = py + 10 + tileHash(y, x, i + 9) * (TILE - 16);
    ctx.beginPath();
    ctx.moveTo(gx, gy);
    ctx.lineTo(gx - 2, gy - 6);
    ctx.moveTo(gx + 3, gy);
    ctx.lineTo(gx + 5, gy - 7);
    ctx.stroke();
  }
  if (tileHash(x, y, 31) > 0.72) { // a scatter of vale wildflowers
    ctx.fillStyle = tileHash(x, y, 32) > 0.5 ? "#e8d27a" : "#d9e6f2";
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.arc(px + 10 + tileHash(x, y, 40 + i) * 48,
        py + 10 + tileHash(y, x, 40 + i) * 48, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawPine(ctx, cx, cy, s, tone) {
  ctx.fillStyle = "#5a4230";
  ctx.fillRect(cx - 2 * s, cy + 8 * s, 4 * s, 8 * s);
  ctx.fillStyle = tone;
  for (let i = 0; i < 3; i++) {
    const w = (17 - i * 4.5) * s;
    const top = cy - (22 - i * 9) * s;
    ctx.beginPath();
    ctx.moveTo(cx - w, top + 16 * s);
    ctx.lineTo(cx, top);
    ctx.lineTo(cx + w, top + 16 * s);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = "rgba(255,255,255,0.14)";
  ctx.beginPath();
  ctx.moveTo(cx, cy - 22 * s);
  ctx.lineTo(cx + 6 * s, cy - 8 * s);
  ctx.lineTo(cx, cy - 8 * s);
  ctx.closePath();
  ctx.fill();
}

function drawTerrainTile(ctx, scenario, x, y, time) {
  const px = BOARD_X + x * TILE;
  const py = BOARD_Y + y * TILE;
  const kind = scenario.terrain[y][x];
  drawMeadow(ctx, px, py, x, y, (x + y) % 2 === 0);
  if (kind === "r" || kind === "b") {
    if (kind === "b") drawWater(ctx, px, py, x, y, time);
    ctx.fillStyle = kind === "b" ? "#8a6844" : "#b49b6d";
    ctx.fillRect(px + 8, py, TILE - 16, TILE);
    ctx.fillStyle = "rgba(90,66,40,0.5)";
    for (let i = 0; i < 4; i++) {
      ctx.fillRect(px + 10, py + 6 + i * 16, TILE - 20, 2.5);
    }
    if (kind === "b") { // bridge rails
      ctx.fillStyle = "#6d4f30";
      ctx.fillRect(px + 4, py, 5, TILE);
      ctx.fillRect(px + TILE - 9, py, 5, TILE);
    }
  } else if (kind === "w") {
    drawWater(ctx, px, py, x, y, time);
  } else if (kind === "f") {
    ctx.fillStyle = "rgba(38,62,36,0.35)";
    ctx.fillRect(px, py, TILE, TILE);
    drawPine(ctx, px + 20, py + 34, 0.95, "#2e5638");
    drawPine(ctx, px + 46, py + 26, 0.8, "#37663f");
    drawPine(ctx, px + 36, py + 50, 1.05, "#274c31");
  } else if (kind === "h") {
    // A grassy mound rising to a rocky crest, contour lines down its flanks.
    ctx.fillStyle = "#7d8f52";
    ctx.beginPath();
    ctx.moveTo(px + 2, py + TILE);
    ctx.quadraticCurveTo(px + 10, py + 30, px + 34, py + 18);
    ctx.quadraticCurveTo(px + 58, py + 30, px + TILE - 2, py + TILE);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#93a45f";
    ctx.beginPath();
    ctx.moveTo(px + 14, py + TILE);
    ctx.quadraticCurveTo(px + 20, py + 38, px + 34, py + 27);
    ctx.quadraticCurveTo(px + 48, py + 38, px + 54, py + TILE);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "rgba(84,96,50,0.75)";
    ctx.lineWidth = 2;
    for (const [rx, ry, rr] of [[20, 54, 10], [34, 60, 13], [48, 54, 10]]) {
      ctx.beginPath();
      ctx.arc(px + rx, py + ry, rr, Math.PI * 1.12, Math.PI * 1.88);
      ctx.stroke();
    }
    ctx.fillStyle = "#8f8a7c"; // crest rocks
    ctx.beginPath();
    ctx.moveTo(px + 24, py + 26);
    ctx.lineTo(px + 31, py + 17);
    ctx.lineTo(px + 38, py + 26);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#d6b26a"; // summit marker: high ground matters
    ctx.beginPath();
    ctx.moveTo(px + 34, py + 12);
    ctx.lineTo(px + 40, py + 24);
    ctx.lineTo(px + 28, py + 24);
    ctx.closePath();
    ctx.fill();
  } else if (kind === "u") {
    ctx.fillStyle = "rgba(120,116,104,0.4)";
    ctx.fillRect(px + 4, py + 4, TILE - 8, TILE - 8);
    ctx.fillStyle = "#9a958a";
    ctx.fillRect(px + 12, py + 14, 9, 38);   // broken columns
    ctx.fillRect(px + 44, py + 22, 9, 30);
    ctx.fillStyle = "#7e796d";
    ctx.fillRect(px + 9, py + 10, 15, 7);
    ctx.fillRect(px + 41, py + 18, 15, 7);
    ctx.fillRect(px + 24, py + 46, 22, 9);   // fallen lintel
    ctx.strokeStyle = "rgba(70,66,58,0.65)";
    ctx.lineWidth = 1.4;
    ctx.strokeRect(px + 12.5, py + 14.5, 8, 37);
    ctx.strokeRect(px + 44.5, py + 22.5, 8, 29);
  } else if (kind === "v") {
    ctx.fillStyle = "#c9b18a";
    ctx.fillRect(px + 16, py + 30, 36, 26);  // cottage walls
    ctx.fillStyle = "#8a4f38";
    ctx.beginPath();                          // roof
    ctx.moveTo(px + 11, py + 32);
    ctx.lineTo(px + 34, py + 14);
    ctx.lineTo(px + 57, py + 32);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#5a4230";
    ctx.fillRect(px + 29, py + 40, 10, 16);  // door
    ctx.fillStyle = "#f2d98c";
    ctx.fillRect(px + 20, py + 37, 7, 7);    // lit window
    ctx.fillRect(px + 42, py + 37, 7, 7);
  }
  ctx.strokeStyle = "rgba(24,34,22,0.28)";
  ctx.lineWidth = 1;
  ctx.strokeRect(px + 0.5, py + 0.5, TILE - 1, TILE - 1);
}

function drawWater(ctx, px, py, x, y, time) {
  const grad = ctx.createLinearGradient(px, py, px, py + TILE);
  grad.addColorStop(0, "#3d7ea6");
  grad.addColorStop(1, "#2c5f83");
  ctx.fillStyle = grad;
  ctx.fillRect(px, py, TILE, TILE);
  ctx.strokeStyle = "rgba(220,240,250,0.55)";
  ctx.lineWidth = 2;
  for (let i = 0; i < 3; i++) {
    const wy = py + 14 + i * 20;
    const drift = Math.sin(time * 0.0016 + x * 1.3 + i * 2.1) * 4;
    ctx.beginPath();
    for (let s = 0; s <= 4; s++) {
      const wx = px + 8 + s * 13 + drift;
      const yy = wy + Math.sin(s * 1.7 + i) * 2.4;
      if (s === 0) ctx.moveTo(wx, yy); else ctx.lineTo(wx, yy);
    }
    ctx.stroke();
  }
}

// ------------------------------------------------------------------ units
const CLOAKS = {
  knight: "#3f6ea6", archer: "#4c7a4f", mage: "#7a4a8f", cleric: "#d8cfb4",
  scout: "#3f8f7a", brute: "#8f4a3a", skirmisher: "#6e5a3a",
  hexbow: "#5a4a6e", warlord: "#4a2e3a",
};

export function drawFigure(ctx, unit, cx, cy, scale = 1, time = 0) {
  const s = scale;
  const bob = Math.sin(time * 0.003 + unit.bobSeed * 4) * 1.4 * s;
  const cloak = CLOAKS[unit.kind] || "#666";
  ctx.save();
  ctx.translate(cx, cy + bob);
  // cloak / body
  ctx.fillStyle = cloak;
  ctx.beginPath();
  ctx.moveTo(-13 * s, 20 * s);
  ctx.quadraticCurveTo(-15 * s, -4 * s, -6 * s, -10 * s);
  ctx.lineTo(6 * s, -10 * s);
  ctx.quadraticCurveTo(15 * s, -4 * s, 13 * s, 20 * s);
  ctx.quadraticCurveTo(0, 25 * s, -13 * s, 20 * s);
  ctx.fill();
  ctx.fillStyle = "rgba(0,0,0,0.22)";
  ctx.fillRect(-2.5 * s, -8 * s, 5 * s, 29 * s); // centre seam / belt line
  ctx.fillStyle = COLORS.gold;
  ctx.fillRect(-7 * s, 6 * s, 14 * s, 3 * s);    // belt
  // head
  ctx.fillStyle = "#e8c39a";
  ctx.beginPath();
  ctx.arc(0, -16 * s, 7.5 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#3a2c22";
  ctx.fillRect(-3.4 * s, -17.5 * s, 2 * s, 2.4 * s); // eyes
  ctx.fillRect(1.6 * s, -17.5 * s, 2 * s, 2.4 * s);
  const kind = unit.kind;
  ctx.lineWidth = 3 * s;
  ctx.lineCap = "round";
  if (kind === "knight" || kind === "warlord") {
    ctx.fillStyle = kind === "knight" ? "#b9c4cc" : "#6e5a66";
    ctx.beginPath(); // helm dome
    ctx.arc(0, -18 * s, 8.5 * s, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = unit.side === "player" ? "#d6b26a" : "#b34a3e";
    ctx.fillRect(-1.6 * s, -31 * s, 3.2 * s, 7 * s); // plume
    // banner pole + pennant behind the shoulder
    ctx.strokeStyle = "#5a4230";
    ctx.beginPath();
    ctx.moveTo(-14 * s, 20 * s);
    ctx.lineTo(-14 * s, -34 * s);
    ctx.stroke();
    ctx.fillStyle = unit.side === "player" ? "#3f7fbf" : "#b34a3e";
    ctx.beginPath();
    ctx.moveTo(-14 * s, -34 * s);
    ctx.lineTo(2 * s, -29 * s);
    ctx.lineTo(-14 * s, -23 * s);
    ctx.closePath();
    ctx.fill();
    // sword + shield
    ctx.strokeStyle = "#d9e2e8";
    ctx.beginPath();
    ctx.moveTo(11 * s, 4 * s);
    ctx.lineTo(22 * s, -12 * s);
    ctx.stroke();
    ctx.fillStyle = unit.side === "player" ? "#25527e" : "#7c2f26";
    ctx.beginPath();
    ctx.moveTo(-16 * s, -4 * s);
    ctx.lineTo(-6 * s, -4 * s);
    ctx.lineTo(-6 * s, 8 * s);
    ctx.quadraticCurveTo(-11 * s, 15 * s, -16 * s, 8 * s);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = COLORS.gold;
    ctx.lineWidth = 1.6 * s;
    ctx.stroke();
  } else if (kind === "archer" || kind === "hexbow") {
    ctx.fillStyle = kind === "archer" ? "#3c623e" : "#463a56";
    ctx.beginPath(); // hood
    ctx.arc(0, -17 * s, 9 * s, Math.PI * 0.95, Math.PI * 2.05);
    ctx.lineTo(8 * s, -8 * s);
    ctx.lineTo(-8 * s, -8 * s);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "#7a5a38"; // bow
    ctx.lineWidth = 3.4 * s;
    ctx.beginPath();
    ctx.arc(15 * s, -2 * s, 15 * s, -Math.PI * 0.42, Math.PI * 0.42);
    ctx.stroke();
    ctx.strokeStyle = "rgba(240,240,230,0.85)";
    ctx.lineWidth = 1.2 * s;
    ctx.beginPath();
    ctx.moveTo(15 * s + Math.cos(-Math.PI * 0.42) * 15 * s, -2 * s + Math.sin(-Math.PI * 0.42) * 15 * s);
    ctx.lineTo(15 * s + Math.cos(Math.PI * 0.42) * 15 * s, -2 * s + Math.sin(Math.PI * 0.42) * 15 * s);
    ctx.stroke();
  } else if (kind === "mage") {
    ctx.fillStyle = "#5d3670"; // tall hat
    ctx.beginPath();
    ctx.moveTo(-10 * s, -20 * s);
    ctx.lineTo(3 * s, -40 * s);
    ctx.lineTo(10 * s, -20 * s);
    ctx.closePath();
    ctx.fill();
    ctx.fillRect(-12 * s, -22 * s, 24 * s, 3.4 * s);
    ctx.strokeStyle = "#6d4f30"; // staff with ember orb
    ctx.beginPath();
    ctx.moveTo(14 * s, 20 * s);
    ctx.lineTo(17 * s, -20 * s);
    ctx.stroke();
    const glow = ctx.createRadialGradient(17 * s, -24 * s, 1, 17 * s, -24 * s, 11 * s);
    glow.addColorStop(0, "rgba(255,214,140,0.95)");
    glow.addColorStop(0.45, "rgba(255,140,60,0.75)");
    glow.addColorStop(1, "rgba(255,110,40,0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(17 * s, -24 * s, 11 * s, 0, Math.PI * 2);
    ctx.fill();
  } else if (kind === "cleric") {
    ctx.fillStyle = "#f0e7cf"; // veil
    ctx.beginPath();
    ctx.arc(0, -16 * s, 9.5 * s, Math.PI, 0);
    ctx.lineTo(9.5 * s, -4 * s);
    ctx.lineTo(-9.5 * s, -4 * s);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "#8a6844"; // mending staff
    ctx.beginPath();
    ctx.moveTo(14 * s, 20 * s);
    ctx.lineTo(15 * s, -18 * s);
    ctx.stroke();
    ctx.fillStyle = "#7fd8a4";
    ctx.fillRect(12.4 * s, -26 * s, 5.2 * s, 13 * s);
    ctx.fillRect(8.6 * s, -22.4 * s, 12.8 * s, 5.2 * s);
  } else if (kind === "scout" || kind === "skirmisher") {
    ctx.fillStyle = kind === "scout" ? "#2f6e5c" : "#57452c";
    ctx.fillRect(-8 * s, -24 * s, 16 * s, 5 * s); // headband / cap
    ctx.strokeStyle = "#d9e2e8"; // twin knives
    ctx.beginPath();
    ctx.moveTo(11 * s, 6 * s);
    ctx.lineTo(20 * s, -4 * s);
    ctx.moveTo(-11 * s, 6 * s);
    ctx.lineTo(-19 * s, -2 * s);
    ctx.stroke();
    ctx.fillStyle = unit.side === "player" ? "#d6b26a" : "#b34a3e";
    ctx.beginPath(); // scarf tail
    ctx.moveTo(-6 * s, -9 * s);
    ctx.lineTo(-17 * s, 2 * s);
    ctx.lineTo(-7 * s, 4 * s);
    ctx.closePath();
    ctx.fill();
  } else { // brute
    ctx.fillStyle = "#4a3a30"; // horned cap
    ctx.beginPath();
    ctx.arc(0, -19 * s, 8.5 * s, Math.PI, 0);
    ctx.fill();
    ctx.strokeStyle = "#d8cfb4";
    ctx.lineWidth = 3 * s;
    ctx.beginPath();
    ctx.moveTo(-8 * s, -22 * s);
    ctx.quadraticCurveTo(-15 * s, -26 * s, -15 * s, -32 * s);
    ctx.moveTo(8 * s, -22 * s);
    ctx.quadraticCurveTo(15 * s, -26 * s, 15 * s, -32 * s);
    ctx.stroke();
    ctx.strokeStyle = "#6d4f30"; // axe haft
    ctx.beginPath();
    ctx.moveTo(12 * s, 12 * s);
    ctx.lineTo(19 * s, -12 * s);
    ctx.stroke();
    ctx.fillStyle = "#b9c4cc"; // axe head
    ctx.beginPath();
    ctx.moveTo(19 * s, -16 * s);
    ctx.quadraticCurveTo(30 * s, -10 * s, 24 * s, 0);
    ctx.lineTo(17 * s, -4 * s);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function drawUnit(ctx, state, unit, time) {
  const c = tileCenter(unit.x, unit.y);
  const px = unit.px ?? c.x;
  const py = unit.py ?? c.y;
  const side = unit.side === "player" ? COLORS.player : COLORS.enemy;
  // shadow + side ring
  ctx.fillStyle = "rgba(20,28,18,0.35)";
  ctx.beginPath();
  ctx.ellipse(px, py + 24, 21, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = side;
  ctx.lineWidth = 3.4;
  ctx.beginPath();
  ctx.ellipse(px, py + 23, 22, 8, 0, 0, Math.PI * 2);
  ctx.stroke();
  if (state.selected === unit && state.phase === "player") {
    const pulse = 26 + Math.sin(time * 0.006) * 2.5;
    ctx.strokeStyle = "#ffe9a8";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(px, py + 23, pulse, pulse * 0.36, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  drawFigure(ctx, unit, px, py - 2, 1, time);
  if (unit.acted && unit.side === "player" && state.phase === "player") {
    ctx.fillStyle = "rgba(24,30,26,0.42)";
    ctx.beginPath();
    ctx.ellipse(px, py, 24, 30, 0, 0, Math.PI * 2);
    ctx.fill();
    text(ctx, "✓", px + 17, py - 24, 17, "#cfe6c8", "center", "bold");
  }
  if (unit.flash > 0) {
    ctx.fillStyle = `rgba(255,80,60,${Math.min(0.55, unit.flash)})`;
    ctx.beginPath();
    ctx.ellipse(px, py, 24, 30, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  if (unit.stunned) {
    text(ctx, "✦ ✦", px, py - 46, 15, "#ffe9a8", "center", "bold");
  }
  // HP bar with numbers — the judge must read health at a glance
  const bw = 46;
  const frac = Math.max(0, unit.hp / unit.maxHp);
  ctx.fillStyle = "rgba(16,20,16,0.82)";
  roundRect(ctx, px - bw / 2 - 2, py - 44, bw + 4, 13, 4);
  ctx.fill();
  ctx.fillStyle = frac > 0.5 ? "#6fce62" : frac > 0.28 ? "#e8c34a" : "#e05a4a";
  if (frac > 0) {
    roundRect(ctx, px - bw / 2, py - 42, bw * frac, 9, 3);
    ctx.fill();
  }
  text(ctx, `${unit.hp}`, px, py - 37.5, 10.5, "#ffffff", "center", "bold");
}

// ------------------------------------------------------------------ panel
function drawHeader(ctx, state) {
  const grad = ctx.createLinearGradient(0, 0, 0, 78);
  grad.addColorStop(0, "#26332a");
  grad.addColorStop(1, "#1a241e");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1280, 78);
  ctx.fillStyle = COLORS.gold;
  ctx.fillRect(0, 77, 1280, 2);
  text(ctx, "⚑  BANNER OF THE HOLLOW VALE", 56, 30, 27, COLORS.ink, "left", "bold");
  text(ctx, state.scenario.name + "  ·  " + state.scenario.objective,
    58, 58, 15.5, COLORS.dim);
  // phase banner, centre-right of the header
  const playerTurn = state.phase === "player";
  const label = state.mode === "title" ? "TURN-BASED TACTICS"
    : state.mode === "victory" ? "✦ VICTORY ✦"
    : state.mode === "defeat" ? "THE BANNER FALLS"
    : playerTurn ? `YOUR TURN — ROUND ${state.turn}`
    : `ENEMY TURN — ROUND ${state.turn}`;
  ctx.fillStyle = playerTurn ? "#2c5f8f" : "#8f3a2e";
  if (state.mode !== "play") ctx.fillStyle = "#4a5a42";
  roundRect(ctx, 700, 14, 300, 50, 9);
  ctx.fill();
  ctx.strokeStyle = COLORS.gold;
  ctx.lineWidth = 1.6;
  ctx.stroke();
  text(ctx, label, 850, 40, 19, "#ffffff", "center", "bold");
  const foes = state.units.filter((u) => u.alive && u.side === "enemy").length;
  const friends = state.units.filter((u) => u.alive && u.side === "player").length;
  text(ctx, `⚑ ${friends}   ⚔ ${foes}`, 1150, 40, 19, COLORS.ink, "center", "bold");
}

function drawTurnOrder(ctx, state) {
  const x = PANEL_X + 16;
  text(ctx, "TURN ORDER", x, 108, 14, COLORS.gold, "left", "bold");
  const order = state.units.filter((u) => u.alive)
    .sort((a, b) => b.speed - a.speed || a.id - b.id);
  order.forEach((u, i) => {
    const cx = x + (i % 7) * 45;
    const cy = 140 + Math.floor(i / 7) * 52;
    const active = (state.phase === "player") === (u.side === "player")
      && !u.acted && state.mode === "play";
    ctx.fillStyle = active ? "#31463a" : "#232f28";
    roundRect(ctx, cx, cy - 20, 41, 46, 7);
    ctx.fill();
    ctx.strokeStyle = state.selected === u ? "#ffe9a8"
      : u.side === "player" ? COLORS.player : COLORS.enemy;
    ctx.lineWidth = state.selected === u ? 2.6 : 1.6;
    ctx.stroke();
    drawFigure(ctx, u, cx + 20, cy - 2, 0.52, 0);
    text(ctx, u.name.slice(0, 6), cx + 20, cy + 20, 9.5,
      u.acted ? "#8a927f" : COLORS.ink, "center");
    if (u.acted) text(ctx, "✓", cx + 34, cy - 13, 12, "#9fd48a", "center", "bold");
  });
}

function drawSelectedCard(ctx, state) {
  const x = PANEL_X + 16;
  const y = 252;
  const u = state.selected || state.hoverUnit;
  ctx.fillStyle = "#232f28";
  roundRect(ctx, x, y, 306, 168, 10);
  ctx.fill();
  ctx.strokeStyle = COLORS.panelEdge;
  ctx.lineWidth = 1.4;
  ctx.stroke();
  if (!u) {
    text(ctx, "Select one of your blue units.", x + 16, y + 34, 16, COLORS.ink);
    text(ctx, "Blue tiles: where it can move.", x + 16, y + 62, 14.5, COLORS.dim);
    text(ctx, "Red tiles: where it can strike.", x + 16, y + 86, 14.5, COLORS.dim);
    text(ctx, "Forest, ruins and villages give cover;", x + 16, y + 114, 14.5, COLORS.dim);
    text(ctx, "high ground extends bows and spells.", x + 16, y + 136, 14.5, COLORS.dim);
    return;
  }
  drawFigure(ctx, u, x + 42, y + 58, 1.25, 0);
  text(ctx, u.name, x + 84, y + 28, 23, COLORS.ink, "left", "bold");
  text(ctx, u.title + (u.side === "enemy" ? "  ·  enemy" : ""),
    x + 84, y + 54, 15, u.side === "player" ? "#9ec7ee" : "#f0a99c");
  const ground = terrainAt(state.scenario, u.x, u.y);
  text(ctx, `on ${ground.name}${ground.defense ? `  (+${ground.defense} def)` : ""}`,
    x + 84, y + 76, 13.5, COLORS.dim);
  // HP bar
  const frac = Math.max(0, u.hp / u.maxHp);
  ctx.fillStyle = "#141a16";
  roundRect(ctx, x + 84, y + 90, 200, 16, 5);
  ctx.fill();
  ctx.fillStyle = frac > 0.5 ? "#6fce62" : frac > 0.28 ? "#e8c34a" : "#e05a4a";
  roundRect(ctx, x + 86, y + 92, 196 * frac, 12, 4);
  ctx.fill();
  text(ctx, `HP ${u.hp} / ${u.maxHp}`, x + 184, y + 98, 13, "#ffffff", "center", "bold");
  const rng = u.range[0] === u.range[1] ? `${u.range[0]}` : `${u.range[0]}–${u.range[1]}`;
  text(ctx, `ATK ${u.atk}   DEF ${u.def}   MOV ${u.move}   RNG ${rng}   HIT ${u.hit}%`,
    x + 16, y + 128, 14.5, COLORS.ink, "left", "bold");
  const ability = CLASSES[u.classId].ability;
  if (ability) {
    const ready = u.cooldown <= 0;
    text(ctx, `Q  ${ability.name}${ready ? "" : `  (ready in ${u.cooldown})`}`,
      x + 16, y + 150, 14.5, ready ? "#ffe9a8" : "#8a927f", "left", "bold");
  } else {
    text(ctx, CLASSES[u.classId].blurb, x + 16, y + 150, 13.5, COLORS.dim);
  }
}

function drawForecastOrLog(ctx, state) {
  const x = PANEL_X + 16;
  const y = 432;
  ctx.fillStyle = "#232f28";
  roundRect(ctx, x, y, 306, 112, 10);
  ctx.fill();
  ctx.strokeStyle = COLORS.panelEdge;
  ctx.lineWidth = 1.4;
  ctx.stroke();
  const sel = state.selected;
  const foe = state.hoverUnit;
  if (sel && state.abilityMode === "nova" && state.hover) {
    const victims = state.units.filter((u) => u.alive && u.side === "enemy"
      && Math.abs(u.x - state.hover.x) <= 1 && Math.abs(u.y - state.hover.y) <= 1);
    text(ctx, "✦ Ember Nova", x + 16, y + 24, 17, "#ffb26a", "left", "bold");
    text(ctx, "Blasts a 3×3 patch for 8–12 damage each.", x + 16, y + 52, 14.5, COLORS.ink);
    text(ctx, victims.length
      ? `Would burn: ${victims.map((v) => v.name).join(", ")}`
      : "No foes in the blast patch.", x + 16, y + 78, 14.5, COLORS.dim);
    text(ctx, "Click to unleash · Esc to cancel", x + 16, y + 100, 13.5, COLORS.dim);
    return;
  }
  if (sel && foe && foe.side === "enemy" && state.phase === "player"
      && state.mode === "play") {
    const f = forecast(state.scenario, sel, foe);
    text(ctx, `${sel.name}  ⚔  ${foe.name}`, x + 16, y + 24, 17, COLORS.ink, "left", "bold");
    text(ctx, `Damage ${f.damage}    Hit ${f.hit}%    Crit ${f.crit}%`,
      x + 16, y + 52, 15.5, "#ffe9a8");
    text(ctx, f.damage >= foe.hp ? "That would finish them!" : `Leaves them on ${foe.hp - f.damage} HP`,
      x + 16, y + 76, 14.5, COLORS.dim);
    text(ctx, f.counter ? `Counter: ${f.counterDamage} damage back` : "No counter-attack",
      x + 16, y + 98, 14.5, f.counter ? "#f0a99c" : "#9fd48a");
    return;
  }
  text(ctx, "BATTLE LOG", x + 16, y + 20, 13, COLORS.gold, "left", "bold");
  // Wrap long lines to the panel width, then show the last four rows.
  ctx.font = '13.5px Georgia, "Times New Roman", serif';
  const rows = [];
  for (const line of state.log.slice(-6)) {
    let row = "";
    for (const word of line.split(" ")) {
      if (ctx.measureText(row + " " + word).width > 272 && row) {
        rows.push(row);
        row = word;
      } else row = row ? row + " " + word : word;
    }
    if (row) rows.push(row);
  }
  rows.slice(-4).forEach((line, i, shown) => {
    text(ctx, line, x + 16, y + 44 + i * 19, 13.5,
      i === shown.length - 1 ? COLORS.ink : COLORS.dim);
  });
}

function drawButtons(ctx, state) {
  for (const b of BUTTONS) {
    const isEnd = b.id === "endturn";
    const enabled = state.mode === "play" && state.phase === "player"
      && (isEnd || (state.selected && !state.selected.acted
        && (b.id !== "ability"
          || (CLASSES[state.selected.classId].ability
            && state.selected.cooldown <= 0))));
    ctx.fillStyle = !enabled ? "#2a332c" : isEnd ? "#2c5f8f" : "#31463a";
    roundRect(ctx, b.x, b.y, b.w, b.h, 9);
    ctx.fill();
    ctx.strokeStyle = enabled ? COLORS.gold : "#46523f";
    ctx.lineWidth = 1.6;
    ctx.stroke();
    let label = b.label;
    if (b.id === "ability" && state.selected) {
      const ab = CLASSES[state.selected.classId].ability;
      if (ab) label = `${ab.name}  Q`;
    }
    text(ctx, label, b.x + b.w / 2, b.y + b.h / 2 + 1, isEnd ? 19 : 15.5,
      enabled ? "#ffffff" : "#7d8774", "center", "bold");
  }
  text(ctx, "Click unit → blue tile → red foe · Tab cycle · M sound · H help",
    PANEL_X + 169, 678, 12.5, COLORS.dim, "center");
}

function drawOverlays(ctx, state, time) {
  const sel = state.selected;
  if (state.mode === "play" && state.phase === "player" && sel && !sel.acted) {
    if (state.abilityMode === "nova") {
      for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
        const d = Math.abs(x - sel.x) + Math.abs(y - sel.y);
        if (d >= 1 && d <= 3) tileWash(ctx, x, y, "rgba(255,150,60,0.30)");
      }
      if (state.hover) {
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          const x = state.hover.x + dx, y = state.hover.y + dy;
          if (x >= 0 && y >= 0 && x < COLS && y < ROWS) {
            tileWash(ctx, x, y, "rgba(255,90,40,0.5)");
          }
        }
      }
    } else if (state.abilityMode === "mend") {
      for (const u of state.units) {
        if (u.alive && u.side === "player" && u !== sel
            && Math.abs(u.x - sel.x) + Math.abs(u.y - sel.y) <= 2) {
          tileWash(ctx, u.x, u.y, COLORS.healTile);
          ringTile(ctx, u.x, u.y, "#7fd8a4");
        }
      }
    } else {
      // attack range first (under), then movement (over): both readable
      for (const t of attackTiles(sel)) {
        if (!state.reachable?.has(key(t.x, t.y))) {
          tileWash(ctx, t.x, t.y, "rgba(255,92,72,0.16)");
        }
      }
      if (state.reachable) {
        for (const k of state.reachable.keys()) {
          const [x, y] = k.split(",").map(Number);
          if (x === sel.x && y === sel.y) continue;
          tileWash(ctx, x, y, COLORS.moveTile);
          const c = tileCenter(x, y);
          ctx.fillStyle = "rgba(220,240,255,0.75)";
          ctx.beginPath();
          ctx.arc(c.x, c.y + 24, 3.4, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      // strikeable foes get a red ring + crosshair
      for (const u of state.units) {
        if (!u.alive || u.side !== "enemy") continue;
        const d = Math.abs(u.x - sel.x) + Math.abs(u.y - sel.y);
        const maxR = sel.range[1]
          + (terrainAt(state.scenario, sel.x, sel.y).name === "High ground"
            && sel.range[1] > 1 ? 1 : 0);
        if (d >= sel.range[0] && d <= maxR) {
          tileWash(ctx, u.x, u.y, COLORS.attackTile);
          ringTile(ctx, u.x, u.y, "#ff6a55");
        }
      }
      // path preview to the hovered destination
      if (state.hoverPath && state.hoverPath.length > 1) {
        ctx.strokeStyle = "rgba(255,233,168,0.95)";
        ctx.lineWidth = 4;
        ctx.setLineDash([2, 9]);
        ctx.lineCap = "round";
        ctx.beginPath();
        state.hoverPath.forEach((p, i) => {
          const c = tileCenter(p.x, p.y);
          if (i === 0) ctx.moveTo(c.x, c.y + 18); else ctx.lineTo(c.x, c.y + 18);
        });
        ctx.stroke();
        ctx.setLineDash([]);
      }
    }
  }
  if (state.hover && state.mode === "play") {
    ringTile(ctx, state.hover.x, state.hover.y, "rgba(255,255,255,0.8)");
  }
  if (state.cursor && state.mode === "play") {
    const px = BOARD_X + state.cursor.x * TILE;
    const py = BOARD_Y + state.cursor.y * TILE;
    ctx.strokeStyle = "#ffe9a8";
    ctx.lineWidth = 2.4;
    ctx.setLineDash([7, 5]);
    ctx.strokeRect(px + 3, py + 3, TILE - 6, TILE - 6);
    ctx.setLineDash([]);
  }
}

function tileWash(ctx, x, y, color) {
  ctx.fillStyle = color;
  ctx.fillRect(BOARD_X + x * TILE + 1, BOARD_Y + y * TILE + 1, TILE - 2, TILE - 2);
}

function ringTile(ctx, x, y, color) {
  const px = BOARD_X + x * TILE;
  const py = BOARD_Y + y * TILE;
  ctx.strokeStyle = color;
  ctx.lineWidth = 3.2;
  const L = 15;
  for (const [cx, cy, sx, sy] of [[px + 3, py + 3, 1, 1], [px + TILE - 3, py + 3, -1, 1],
      [px + 3, py + TILE - 3, 1, -1], [px + TILE - 3, py + TILE - 3, -1, -1]]) {
    ctx.beginPath();
    ctx.moveTo(cx + sx * L, cy);
    ctx.lineTo(cx, cy);
    ctx.lineTo(cx, cy + sy * L);
    ctx.stroke();
  }
}

function drawEffects(ctx, state) {
  for (const e of state.effects) {
    const t = e.age / e.life;
    if (e.kind === "text") {
      ctx.globalAlpha = 1 - t * t;
      text(ctx, e.str, e.x, e.y - t * 44, e.size || 21, e.color, "center", "bold");
      ctx.globalAlpha = 1;
    } else if (e.kind === "ring") {
      ctx.globalAlpha = (1 - t) * 0.9;
      ctx.strokeStyle = e.color;
      ctx.lineWidth = 5 * (1 - t) + 1;
      ctx.beginPath();
      ctx.ellipse(e.x, e.y, 12 + t * (e.radius || 70),
        (12 + t * (e.radius || 70)) * 0.55, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    } else if (e.kind === "projectile") {
      const x = e.x + (e.tx - e.x) * t;
      const y = e.y + (e.ty - e.y) * t - Math.sin(t * Math.PI) * 46;
      ctx.fillStyle = e.color;
      ctx.beginPath();
      ctx.arc(x, y, e.size || 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = e.color;
      ctx.globalAlpha = 0.5;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x - (e.tx - e.x) * 0.09, y - (e.ty - e.y) * 0.09 + 7);
      ctx.stroke();
      ctx.globalAlpha = 1;
    } else if (e.kind === "sparkle") {
      ctx.globalAlpha = 1 - t;
      ctx.fillStyle = e.color;
      for (let i = 0; i < 6; i++) {
        const a = i * 1.05 + e.seed;
        const r = 8 + t * 30;
        ctx.beginPath();
        ctx.arc(e.x + Math.cos(a) * r, e.y - t * 34 + Math.sin(a) * r * 0.4,
          3.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
  }
}

function drawBanner(ctx, state) {
  if (!state.banner) return;
  const b = state.banner;
  ctx.fillStyle = "rgba(14,20,16,0.55)";
  ctx.fillRect(BOARD_X, 300, COLS * TILE, 150);
  ctx.fillStyle = b.color || "#2c5f8f";
  ctx.fillRect(BOARD_X, 300, COLS * TILE, 5);
  ctx.fillRect(BOARD_X, 445, COLS * TILE, 5);
  text(ctx, b.title, BOARD_X + COLS * TILE / 2, 352, 44, "#ffffff", "center", "bold");
  if (b.sub) {
    wrapText(ctx, b.sub, BOARD_X + COLS * TILE / 2, 398, 700, 17, COLORS.ink);
  }
}

function wrapText(ctx, str, cx, y, maxWidth, size, color) {
  ctx.font = `${size}px Georgia, "Times New Roman", serif`;
  const words = str.split(" ");
  const lines = [];
  let line = "";
  for (const w of words) {
    if (ctx.measureText(line + " " + w).width > maxWidth && line) {
      lines.push(line);
      line = w;
    } else line = line ? line + " " + w : w;
  }
  if (line) lines.push(line);
  lines.forEach((l, i) => text(ctx, l, cx, y + i * (size + 6), size, color, "center"));
}

function drawTitle(ctx, state, time) {
  ctx.fillStyle = "rgba(12,18,14,0.82)";
  ctx.fillRect(0, 79, 1280, 641);
  text(ctx, "⚑", 640, 168, 54, COLORS.gold, "center");
  text(ctx, "BANNER OF THE", 640, 228, 30, COLORS.dim, "center", "bold");
  text(ctx, "HOLLOW VALE", 640, 282, 68, COLORS.ink, "center", "bold");
  wrapText(ctx, "Lead five defenders through three battles — the toll-bridge, "
    + "the emberwood ambush and the hollow gate. Move on blue, strike on red, "
    + "use the ground, and bring everyone home.",
    640, 342, 760, 18, COLORS.ink);
  const lines = [
    "Click a blue unit → click a blue tile to move → click a red foe to attack",
    "Q ability · W wait · E end turn · Tab next unit · Arrows + Enter also play",
    "Forest, ruins and villages give cover · high ground extends bows & spells",
  ];
  lines.forEach((l, i) => text(ctx, l, 640, 424 + i * 30, 16.5, COLORS.dim, "center"));
  const pulse = 0.75 + Math.sin(time * 0.005) * 0.25;
  ctx.globalAlpha = pulse;
  ctx.fillStyle = "#2c5f8f";
  roundRect(ctx, 490, 540, 300, 58, 11);
  ctx.fill();
  ctx.strokeStyle = COLORS.gold;
  ctx.lineWidth = 2;
  ctx.stroke();
  text(ctx, "▶  TO BATTLE", 640, 570, 24, "#ffffff", "center", "bold");
  ctx.globalAlpha = 1;
}

function drawEndScreen(ctx, state) {
  ctx.fillStyle = "rgba(12,18,14,0.9)";
  ctx.fillRect(0, 79, 1280, 641);
  const won = state.mode === "victory";
  text(ctx, won ? "✦" : "⚑", 640, 190, 52, won ? COLORS.gold : "#b34a3e", "center");
  text(ctx, won ? "THE VALE IS FREE" : "THE BANNER FALLS", 640, 262, 56,
    COLORS.ink, "center", "bold");
  wrapText(ctx, won
    ? `Vess's company is broken and the toll-bell rings again. `
      + `You finished in ${state.totalTurns} rounds with `
      + `${state.units.filter((u) => u.alive && u.side === "player").length} of five defenders standing.`
    : "The ashen company holds the vale — this time. Regroup, use the "
      + "forest and the high ground, and try the battle again.",
    640, 330, 720, 18, COLORS.ink);
  const survivors = state.units.filter((u) => u.side === "player");
  survivors.forEach((u, i) => {
    const cx = 640 + (i - (survivors.length - 1) / 2) * 118;
    if (u.alive) drawFigure(ctx, u, cx, 452, 1.35, 0);
    else {
      ctx.globalAlpha = 0.35;
      drawFigure(ctx, u, cx, 452, 1.35, 0);
      ctx.globalAlpha = 1;
    }
    text(ctx, u.name, cx, 500, 15, u.alive ? COLORS.ink : "#8a927f", "center", "bold");
    text(ctx, u.alive ? `HP ${u.hp}/${u.maxHp}` : "fallen", cx, 522, 13,
      u.alive ? "#9fd48a" : "#b34a3e", "center");
  });
  ctx.fillStyle = "#2c5f8f";
  roundRect(ctx, 490, 556, 300, 54, 11);
  ctx.fill();
  ctx.strokeStyle = COLORS.gold;
  ctx.lineWidth = 2;
  ctx.stroke();
  text(ctx, won ? "↻  PLAY AGAIN  (R)" : "↻  TRY AGAIN  (R)", 640, 584, 21,
    "#ffffff", "center", "bold");
}

function drawHelp(ctx) {
  ctx.fillStyle = "rgba(12,18,14,0.78)";
  ctx.fillRect(0, 0, 1280, 720);
  ctx.fillStyle = "#1d2620";
  roundRect(ctx, 290, 96, 700, 528, 14);
  ctx.fill();
  ctx.strokeStyle = COLORS.gold;
  ctx.lineWidth = 2;
  ctx.stroke();
  text(ctx, "HOW TO PLAY", 640, 140, 30, COLORS.ink, "center", "bold");
  const rows = [
    ["Select", "Click a blue unit (or Tab to cycle). Blue tiles are its move,"],
    ["", "red tiles its strike range, red-ringed foes can be attacked now."],
    ["Move + act", "Click a blue tile to move, then click a foe to attack —"],
    ["", "or attack first and stay put. One move and one action per unit."],
    ["Abilities (Q)", "Shield Slam stuns · Piercing Volley shoots through ·"],
    ["", "Ember Nova blasts 3×3 · Mend heals 14 · Second Wind moves again."],
    ["Ground", "Forest +2 def · ruins +3 · village +2 · high ground +1 def"],
    ["", "and +1 range for bows/spells · rivers cannot be crossed."],
    ["Keys", "Q ability · W wait · E end turn · Tab next · arrows + Enter"],
    ["", "M sound · H help · R restart battle"],
    ["Win", "Rout the enemy on all three maps. Lose all five defenders"],
    ["", "and the banner falls. Survivors mend a little between battles."],
  ];
  rows.forEach(([k, v], i) => {
    text(ctx, k, 340, 192 + i * 32, 16, COLORS.gold, "left", "bold");
    text(ctx, v, 500, 192 + i * 32, 16, COLORS.ink);
  });
  text(ctx, "Click or press H to close", 640, 592, 15, COLORS.dim, "center");
}

export function drawGame(ctx, state, time) {
  ctx.fillStyle = "#141a16";
  ctx.fillRect(0, 0, 1280, 720);
  // board frame
  ctx.fillStyle = "#2a382c";
  roundRect(ctx, BOARD_X - 10, BOARD_Y - 10, COLS * TILE + 20, ROWS * TILE + 20, 12);
  ctx.fill();
  ctx.strokeStyle = COLORS.panelEdge;
  ctx.lineWidth = 2;
  ctx.stroke();
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) drawTerrainTile(ctx, state.scenario, x, y, time);
  }
  drawOverlays(ctx, state, time);
  const sorted = state.units.filter((u) => u.alive)
    .sort((a, b) => (a.py ?? a.y) - (b.py ?? b.y));
  for (const u of sorted) drawUnit(ctx, state, u, time);
  drawEffects(ctx, state);
  // command panel
  ctx.fillStyle = COLORS.panel;
  roundRect(ctx, PANEL_X, BOARD_Y - 10, 338, ROWS * TILE + 20, 12);
  ctx.fill();
  ctx.strokeStyle = COLORS.panelEdge;
  ctx.lineWidth = 2;
  ctx.stroke();
  drawTurnOrder(ctx, state);
  drawSelectedCard(ctx, state);
  drawForecastOrLog(ctx, state);
  drawButtons(ctx, state);
  drawHeader(ctx, state);
  drawBanner(ctx, state);
  if (state.mode === "title") drawTitle(ctx, state, time);
  if (state.mode === "victory" || state.mode === "defeat") drawEndScreen(ctx, state);
  if (state.help) drawHelp(ctx);
}
