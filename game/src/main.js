// Banner of the Hollow Vale — game state, input, turn flow and animation.
// Rules live in tactics.js, drawing in render.js; this file conducts.
import { COLS, ROWS, TILE, BOARD_X, BOARD_Y, CLASSES } from "./config.js";
import { SCENARIOS } from "./maps.js";
import {
  reachableTiles, pathTo, canStrike, effectiveRange, forecast,
  resolveStrike, planEnemyMove, makeUnit, unitAt, key, manhattan,
} from "./tactics.js";
import { drawGame, BUTTONS, tileCenter } from "./render.js";
import { makeRandom } from "./random.js";
import { sfx, setMuted, isMuted } from "./audio.js";

const canvas = document.getElementById("board");
const ctx = canvas.getContext("2d");
const statusEl = document.getElementById("status");
const params = new URLSearchParams(location.search);
const seed = Number(params.get("seed") || 7);
const shot = params.get("shot");

const state = {
  mode: "title",            // title | play | victory | defeat
  phase: "player",          // player | enemy
  scenarioIndex: 0,
  scenario: SCENARIOS[0],
  units: [],
  selected: null,
  reachable: null,
  hover: null,
  hoverUnit: null,
  hoverPath: null,
  cursor: null,
  abilityMode: null,        // nova | mend | slam | volley
  turn: 1,
  totalTurns: 0,
  log: [],
  effects: [],
  banner: null,
  help: false,
  busy: false,
  rng: makeRandom(seed),
  shotMode: Boolean(shot),
  scenarioStartHp: [],
};

let nextId = 1;
const sleep = (ms) => new Promise((r) => setTimeout(r, state.shotMode ? 0 : ms));

function log(line) {
  state.log.push(line);
  if (state.log.length > 30) state.log.shift();
  statusEl.textContent = line;
}

function addEffect(effect) {
  state.effects.push({ age: 0, life: 900, seed: Math.random() * 6, ...effect });
}

function floatText(unit, str, color, size = 21) {
  const c = tileCenter(unit.x, unit.y);
  addEffect({ kind: "text", x: c.x, y: c.y - 52, str, color, size, life: 1150 });
}

// ------------------------------------------------------------ battle setup
function startScenario(index, carriedHp = null) {
  state.scenarioIndex = index;
  state.scenario = SCENARIOS[index];
  state.units = [];
  state.scenario.player.forEach(([classId, name, x, y], i) => {
    const u = makeUnit(classId, name, "player", x, y, nextId++);
    if (carriedHp && carriedHp[i] != null) {
      u.hp = Math.min(u.maxHp, Math.max(6, carriedHp[i] + 8)); // field dressing
    }
    state.units.push(u);
  });
  state.scenario.enemy.forEach(([classId, name, x, y]) => {
    state.units.push(makeUnit(classId, name, "enemy", x, y, nextId++));
  });
  for (const u of state.units) {
    const c = tileCenter(u.x, u.y);
    u.px = c.x; u.py = c.y;
  }
  state.scenarioStartHp = state.units
    .filter((u) => u.side === "player").map((u) => u.hp);
  state.turn = 1;
  state.phase = "player";
  state.selected = null;
  state.reachable = null;
  state.abilityMode = null;
  state.mode = "play";
  log(state.scenario.name + " — " + state.scenario.objective + ".");
}

function showBanner(title, sub, color, ms = 1900) {
  state.banner = { title, sub, color };
  if (!state.shotMode) {
    setTimeout(() => { if (state.banner?.title === title) state.banner = null; }, ms);
  }
}

function beginCampaign() {
  state.rng = makeRandom(seed);
  state.totalTurns = 0;
  state.log = [];
  startScenario(0);
  showBanner(state.scenario.name, state.scenario.intro, "#2c5f8f", 2600);
  sfx.horn();
  selectUnit(state.units.find((u) => u.side === "player"));
}

// -------------------------------------------------------------- selection
function canSelect(u) {
  if (!u || !u.alive || u.side !== "player" || state.phase !== "player") return false;
  if (!u.acted) return true;
  // Tam may still trigger Second Wind after acting.
  return u.classId === "outrider" && u.cooldown <= 0 && !u.windUsed;
}

function selectUnit(u) {
  state.selected = u;
  state.abilityMode = null;
  state.reachable = u && !u.moved && !u.acted
    ? reachableTiles(state.scenario, state.units, u) : null;
  if (u) sfx.select();
}

function refreshReachable() {
  const u = state.selected;
  state.reachable = u && !u.moved && !u.acted
    ? reachableTiles(state.scenario, state.units, u) : null;
  updateHoverPath();
}

function updateHoverPath() {
  state.hoverPath = null;
  if (state.hover && state.reachable?.has(key(state.hover.x, state.hover.y))) {
    state.hoverPath = pathTo(state.reachable, state.hover.x, state.hover.y);
  }
}

function strikeableFoes(u) {
  const range = effectiveRange(state.scenario, u);
  return state.units.filter((e) => e.alive && e.side === "enemy"
    && manhattan(u, e) >= range[0] && manhattan(u, e) <= range[1]);
}

// ---------------------------------------------------------------- actions
async function tweenMove(unit, path) {
  for (const step of path.slice(1)) {
    const from = { x: unit.px, y: unit.py };
    const to = tileCenter(step.x, step.y);
    const t0 = performance.now();
    const dur = state.shotMode ? 0 : 150;
    await new Promise((resolve) => {
      const frame = (now) => {
        const t = dur === 0 ? 1 : Math.min(1, (now - t0) / dur);
        unit.px = from.x + (to.x - from.x) * t;
        unit.py = from.y + (to.y - from.y) * t - Math.sin(t * Math.PI) * 7;
        if (t < 1) requestAnimationFrame(frame); else resolve();
      };
      requestAnimationFrame(frame);
    });
    unit.x = step.x; unit.y = step.y;
    sfx.step();
  }
  const c = tileCenter(unit.x, unit.y);
  unit.px = c.x; unit.py = c.y;
}

async function animateStrike(attacker, defender, result) {
  const a = tileCenter(attacker.x, attacker.y);
  const d = tileCenter(defender.x, defender.y);
  if (attacker.range[1] > 1) {
    addEffect({
      kind: "projectile", x: a.x + 14, y: a.y - 26, tx: d.x, ty: d.y - 16,
      color: attacker.kind === "mage" ? "#ff9a4a" : "#e8e2cc",
      size: attacker.kind === "mage" ? 7 : 4, life: 380,
    });
    if (attacker.kind === "mage") sfx.fire(); else sfx.bow();
    await sleep(360);
  } else {
    const dx = Math.sign(d.x - a.x) * 20;
    const dy = Math.sign(d.y - a.y) * 14;
    attacker.px = a.x + dx; attacker.py = a.y + dy;
    sfx.sword();
    await sleep(170);
    attacker.px = a.x; attacker.py = a.y;
  }
  if (!result.hit) {
    floatText(defender, "MISS", "#cfd8dc", 18);
    sfx.miss();
    log(`${attacker.name} misses ${defender.name}.`);
  } else {
    defender.flash = 0.55;
    floatText(defender, `-${result.damage}${result.crit ? " CRIT!" : ""}`,
      result.crit ? "#ffd34a" : "#ff8a70", result.crit ? 26 : 21);
    sfx.hurt();
    log(`${attacker.name} hits ${defender.name} for ${result.damage}`
      + `${result.crit ? " (critical!)" : ""}.`);
    if (result.killed) {
      addEffect({ kind: "ring", x: d.x, y: d.y + 16, color: "#e8e2cc", radius: 56 });
      floatText(defender, "FALLEN", "#ffffff", 19);
      sfx.fall();
      log(`${defender.name} falls!`);
    }
  }
  await sleep(330);
}

async function performAttack(attacker, defender, opts = {}) {
  const result = resolveStrike(state.scenario, attacker, defender,
    state.rng, opts.bonusDamage || 0);
  await animateStrike(attacker, defender, result);
  if (opts.stun && result.hit && defender.alive) {
    defender.stunned = true;
    floatText(defender, "STUNNED", "#ffe9a8", 18);
    log(`${defender.name} is stunned and will lose a turn.`);
  }
  // Counter-attack, if the defender stands and can reach back.
  if (!opts.noCounter && defender.alive && attacker.alive
      && canStrike(defender, attacker)) {
    await sleep(160);
    const back = resolveStrike(state.scenario, defender, attacker, state.rng);
    await animateStrike(defender, attacker, back);
  }
  return result;
}

async function afterPlayerAction(unit) {
  unit.acted = true;
  state.abilityMode = null;
  if (checkBattleEnd()) return;
  const next = state.units.find((u) => canSelect(u) && !u.acted);
  if (next) selectUnit(next);
  else if (canSelect(unit)) {
    selectUnit(unit); // Tam's Second Wind window
    log("Tam can use Second Wind (Q) — or press E to end the turn.");
  }
  else {
    state.selected = null;
    state.reachable = null;
    await sleep(650);
    if (state.mode === "play" && state.phase === "player") endPlayerTurn();
  }
}

async function playerMoveTo(unit, x, y) {
  const path = pathTo(state.reachable, x, y);
  state.busy = true;
  await tweenMove(unit, path);
  unit.moved = true;
  state.busy = false;
  refreshReachable();
  const foes = strikeableFoes(unit);
  log(foes.length
    ? `${unit.name} advances — ${foes.map((f) => f.name).join(", ")} in range!`
    : `${unit.name} moves. Press W to wait, or Q for ${CLASSES[unit.classId].ability.name}.`);
}

async function playerAttack(unit, foe) {
  state.busy = true;
  await performAttack(unit, foe);
  state.busy = false;
  await afterPlayerAction(unit);
}

async function useAbility(unit) {
  const ability = CLASSES[unit.classId].ability;
  if (!ability || unit.cooldown > 0) return;
  if (unit.classId === "outrider") {
    unit.cooldown = ability.cooldown;
    unit.windUsed = true;
    unit.acted = false;
    unit.moved = false;
    const c = tileCenter(unit.x, unit.y);
    addEffect({ kind: "sparkle", x: c.x, y: c.y - 10, color: "#9fe8c8" });
    floatText(unit, "SECOND WIND", "#9fe8c8", 17);
    log("Tam catches a second wind and moves again!");
    sfx.heal();
    selectUnit(unit);
    return;
  }
  state.abilityMode = unit.classId === "embermage" ? "nova"
    : unit.classId === "mender" ? "mend"
    : unit.classId === "banneret" ? "slam" : "volley";
  log(`${ability.name}: ${ability.text}`);
  sfx.select();
}

async function resolveAbilityClick(unit, x, y) {
  const target = unitAt(state.units, x, y);
  state.busy = true;
  if (state.abilityMode === "nova") {
    const d = Math.abs(x - unit.x) + Math.abs(y - unit.y);
    if (d < 1 || d > 3) { state.busy = false; return false; }
    unit.cooldown = CLASSES.embermage.ability.cooldown;
    const c = tileCenter(x, y);
    const a = tileCenter(unit.x, unit.y);
    addEffect({ kind: "projectile", x: a.x + 16, y: a.y - 30, tx: c.x, ty: c.y,
      color: "#ff9a4a", size: 9, life: 420 });
    sfx.fire();
    await sleep(400);
    addEffect({ kind: "ring", x: c.x, y: c.y + 10, color: "#ff8a4a", radius: 110, life: 700 });
    const victims = state.units.filter((u) => u.alive && u.side === "enemy"
      && Math.abs(u.x - x) <= 1 && Math.abs(u.y - y) <= 1);
    for (const v of victims) {
      const dmg = state.rng.int(8, 12);
      v.hp = Math.max(0, v.hp - dmg);
      v.flash = 0.55;
      floatText(v, `-${dmg}`, "#ffb26a", 22);
      if (v.hp <= 0) { v.alive = false; floatText(v, "FALLEN", "#ffffff", 18); }
      log(`Ember Nova burns ${v.name} for ${dmg}.`);
    }
    if (!victims.length) log("Ember Nova scorches empty ground.");
    await sleep(450);
  } else if (state.abilityMode === "mend") {
    if (!target || target.side !== "player" || target === unit
        || manhattan(unit, target) > 2) { state.busy = false; return false; }
    const healed = Math.min(14, target.maxHp - target.hp);
    target.hp += healed;
    const c = tileCenter(target.x, target.y);
    addEffect({ kind: "sparkle", x: c.x, y: c.y - 12, color: "#7fd8a4" });
    floatText(target, `+${healed}`, "#7fd8a4", 23);
    sfx.heal();
    log(`Wren mends ${target.name} for ${healed} HP.`);
    await sleep(420);
  } else if (state.abilityMode === "slam") {
    if (!target || target.side !== "enemy" || manhattan(unit, target) !== 1) {
      state.busy = false; return false;
    }
    unit.cooldown = CLASSES.banneret.ability.cooldown;
    await performAttack(unit, target, { bonusDamage: 2, stun: true, noCounter: true });
  } else if (state.abilityMode === "volley") {
    const range = effectiveRange(state.scenario, unit);
    if (!target || target.side !== "enemy"
        || manhattan(unit, target) < range[0]
        || manhattan(unit, target) > range[1]) { state.busy = false; return false; }
    unit.cooldown = CLASSES.longbow.ability.cooldown;
    await performAttack(unit, target, { noCounter: true });
    const behind = unitAt(state.units,
      target.x + Math.sign(target.x - unit.x),
      target.y + Math.sign(target.y - unit.y));
    if (behind && behind.side === "enemy") {
      log("The arrow punches through!");
      const dmg = Math.max(1, forecast(state.scenario, unit, behind).damage - 3);
      behind.hp = Math.max(0, behind.hp - dmg);
      behind.flash = 0.55;
      floatText(behind, `-${dmg}`, "#ffe9a8", 20);
      if (behind.hp <= 0) behind.alive = false;
      await sleep(380);
    }
  }
  state.busy = false;
  await afterPlayerAction(unit);
  return true;
}

// ------------------------------------------------------------ enemy phase
async function endPlayerTurn() {
  if (state.mode !== "play" || state.phase !== "player") return;
  state.phase = "enemy";
  state.selected = null;
  state.reachable = null;
  state.abilityMode = null;
  showBanner("ENEMY TURN", "The ashen company moves…", "#8f3a2e", 1050);
  sfx.enemyHorn();
  await sleep(900);
  for (const unit of state.units.filter((u) => u.side === "enemy")) {
    if (state.mode !== "play") return;
    if (!unit.alive) continue;
    if (unit.stunned) {
      unit.stunned = false;
      floatText(unit, "STUNNED", "#ffe9a8", 16);
      log(`${unit.name} is stunned and loses the turn.`);
      await sleep(500);
      continue;
    }
    const plan = planEnemyMove(state.scenario, state.units, unit);
    if (plan.dest.x !== unit.x || plan.dest.y !== unit.y) {
      const reach = reachableTiles(state.scenario, state.units, unit);
      if (reach.has(key(plan.dest.x, plan.dest.y))) {
        await tweenMove(unit, pathTo(reach, plan.dest.x, plan.dest.y));
      }
    }
    if (plan.target && plan.target.alive && canStrike(unit, plan.target)) {
      await performAttack(unit, plan.target);
    }
    if (checkBattleEnd()) return;
    await sleep(240);
  }
  state.turn++;
  state.totalTurns++;
  state.phase = "player";
  for (const u of state.units) {
    if (u.side === "player") {
      u.acted = false;
      u.moved = false;
      u.windUsed = false;
      if (u.cooldown > 0) u.cooldown--;
    }
  }
  showBanner(`YOUR TURN — ROUND ${state.turn}`,
    state.scenario.objective + ".", "#2c5f8f", 1050);
  sfx.horn();
  const first = state.units.find((u) => canSelect(u));
  if (first) selectUnit(first);
}

function checkBattleEnd() {
  const foesLeft = state.units.some((u) => u.alive && u.side === "enemy");
  const friendsLeft = state.units.some((u) => u.alive && u.side === "player");
  if (!friendsLeft) {
    state.mode = "defeat";
    sfx.defeat();
    log("The banner falls…");
    return true;
  }
  if (!foesLeft) {
    if (state.scenarioIndex >= SCENARIOS.length - 1) {
      state.totalTurns += state.turn;
      state.mode = "victory";
      sfx.victory();
      log("The vale is free!");
    } else {
      const carried = state.units.filter((u) => u.side === "player")
        .map((u) => (u.alive ? u.hp : 6));
      const next = state.scenarioIndex + 1;
      state.totalTurns += state.turn;
      startScenario(next, carried);
      showBanner("BATTLE WON!", SCENARIOS[next].name + " — "
        + SCENARIOS[next].intro, "#2c5f8f", 2800);
      sfx.victory();
      selectUnit(state.units.find((u) => u.side === "player"));
    }
    return true;
  }
  return false;
}

// ------------------------------------------------------------------ input
function canvasPoint(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left) * (1280 / rect.width),
    y: (event.clientY - rect.top) * (720 / rect.height),
  };
}

function tileAtPoint(p) {
  const x = Math.floor((p.x - BOARD_X) / TILE);
  const y = Math.floor((p.y - BOARD_Y) / TILE);
  return x >= 0 && y >= 0 && x < COLS && y < ROWS ? { x, y } : null;
}

async function clickTile(x, y) {
  if (state.mode !== "play" || state.phase !== "player" || state.busy) return;
  const clicked = unitAt(state.units, x, y);
  const sel = state.selected;
  if (state.abilityMode && sel) {
    if (await resolveAbilityClick(sel, x, y)) return;
    if (clicked === sel) { state.abilityMode = null; log("Ability cancelled."); }
    return;
  }
  if (clicked && canSelect(clicked)) { selectUnit(clicked); return; }
  if (!sel || sel.acted) return;
  if (clicked && clicked.side === "enemy") {
    const range = effectiveRange(state.scenario, sel);
    const d = manhattan(sel, clicked);
    if (d >= range[0] && d <= range[1]) { await playerAttack(sel, clicked); return; }
    log(d < range[0]
      ? `${sel.name} is too close to shoot — step back or press W.`
      : `${clicked.name} is out of ${sel.name}'s range (${range[0]}–${range[1]}).`);
    sfx.miss();
    return;
  }
  if (state.reachable?.has(key(x, y)) && (x !== sel.x || y !== sel.y)) {
    await playerMoveTo(sel, x, y);
  }
}

canvas.addEventListener("pointermove", (event) => {
  const tile = tileAtPoint(canvasPoint(event));
  state.hover = tile;
  state.hoverUnit = tile ? unitAt(state.units, tile.x, tile.y) : null;
  updateHoverPath();
});

canvas.addEventListener("pointerdown", async (event) => {
  const p = canvasPoint(event);
  if (state.help) { state.help = false; return; }
  if (state.mode === "title") { beginCampaign(); return; }
  if (state.mode === "victory" || state.mode === "defeat") {
    if (state.mode === "victory") beginCampaign();
    else {
      startScenario(state.scenarioIndex,
        state.scenarioStartHp.map((hp) => hp - 8));
      selectUnit(state.units.find((u) => u.side === "player"));
    }
    return;
  }
  const button = BUTTONS.find((b) => p.x >= b.x && p.x <= b.x + b.w
    && p.y >= b.y && p.y <= b.y + b.h);
  if (button && !state.busy && state.phase === "player") {
    if (button.id === "endturn") endPlayerTurn();
    else if (button.id === "wait" && state.selected && !state.selected.acted) {
      log(`${state.selected.name} waits.`);
      await afterPlayerAction(state.selected);
    } else if (button.id === "ability" && state.selected) {
      await useAbility(state.selected);
    }
    return;
  }
  const tile = tileAtPoint(p);
  if (tile) {
    state.cursor = tile;
    await clickTile(tile.x, tile.y);
  }
});

window.addEventListener("keydown", async (event) => {
  const k = event.key.toLowerCase();
  if (k === "m") { setMuted(!isMuted()); log(isMuted() ? "Sound off." : "Sound on."); return; }
  if (k === "h") { state.help = !state.help; return; }
  if (state.help) { state.help = false; return; }
  if (state.mode === "title" && (k === "enter" || k === " ")) { beginCampaign(); return; }
  if ((state.mode === "victory" || state.mode === "defeat") && k === "r") {
    canvas.dispatchEvent(new PointerEvent("pointerdown"));
    return;
  }
  if (state.mode !== "play" || state.busy) return;
  if (k === "r") {
    startScenario(state.scenarioIndex, state.scenarioStartHp.map((hp) => hp - 8));
    selectUnit(state.units.find((u) => u.side === "player"));
    log("Battle restarted.");
    return;
  }
  if (state.phase !== "player") return;
  if (k === "tab") {
    event.preventDefault();
    const ready = state.units.filter((u) => canSelect(u) && !u.acted);
    if (ready.length) {
      const i = ready.indexOf(state.selected);
      selectUnit(ready[(i + 1) % ready.length]);
    }
  } else if (k === "e") endPlayerTurn();
  else if (k === "w" && state.selected && !state.selected.acted) {
    log(`${state.selected.name} waits.`);
    await afterPlayerAction(state.selected);
  } else if (k === "q" && state.selected) await useAbility(state.selected);
  else if (k === "escape") {
    state.abilityMode = null;
    state.selected = null;
    state.reachable = null;
  } else if (k.startsWith("arrow")) {
    event.preventDefault();
    const cur = state.cursor || (state.selected
      ? { x: state.selected.x, y: state.selected.y } : { x: 0, y: 0 });
    if (k === "arrowleft") cur.x = Math.max(0, cur.x - 1);
    if (k === "arrowright") cur.x = Math.min(COLS - 1, cur.x + 1);
    if (k === "arrowup") cur.y = Math.max(0, cur.y - 1);
    if (k === "arrowdown") cur.y = Math.min(ROWS - 1, cur.y + 1);
    state.cursor = cur;
    state.hover = cur;
    state.hoverUnit = unitAt(state.units, cur.x, cur.y);
    updateHoverPath();
  } else if (k === "enter" && state.cursor) {
    await clickTile(state.cursor.x, state.cursor.y);
  }
});

// ------------------------------------------------------- screenshot staging
// ?shot=cover|move|nova|victory poses real game states (the same units,
// ranges and panels a player sees) so screenshots show the game itself.
function stageShot(name) {
  state.mode = "play";
  if (name === "cover") {
    startScenario(1);
    const squad = state.units.filter((u) => u.side === "player");
    const spots = [[4, 4, 24], [3, 3, 17], [4, 5, 15], [3, 6, 19], [5, 3, 20]];
    squad.forEach((u, i) => {
      u.x = spots[i][0]; u.y = spots[i][1]; u.hp = spots[i][2];
      const c = tileCenter(u.x, u.y); u.px = c.x; u.py = c.y;
    });
    const foes = state.units.filter((u) => u.side === "enemy");
    const foeSpots = [[6, 2, 12], [6, 5, 18], [8, 5, 27], [10, 2, 18],
      [10, 6, 11], [7, 7, 19], [9, 4, 21]];
    foes.forEach((u, i) => {
      u.x = foeSpots[i][0]; u.y = foeSpots[i][1]; u.hp = foeSpots[i][2];
      const c = tileCenter(u.x, u.y); u.px = c.x; u.py = c.y;
    });
    state.turn = 3;
    squad[1].acted = true;
    log("Perrin hits Skirmisher for 7.");
    log("Raider hits Sella for 4. Forest cover helps!");
    log("Odile to act — two raiders in Ember Nova reach.");
    const odile = squad[2];
    selectUnit(odile);
    state.hover = { x: 6, y: 5 };
    state.hoverUnit = unitAt(state.units, 6, 5);
    const c = tileCenter(6, 5);
    addEffect({ kind: "text", x: c.x, y: c.y - 78, str: "-7", color: "#ff8a70", size: 22, life: 4000 });
    state.effects.forEach((e) => { e.age = 300; });
  } else if (name === "move") {
    startScenario(0);
    state.turn = 2;
    log("Tam the outrider can reach the bridge in one move.");
    const tam = state.units.find((u) => u.name === "Tam");
    selectUnit(tam);
    state.hover = { x: 6, y: 4 };
    state.hoverUnit = null;
    updateHoverPath();
  } else if (name === "nova") {
    startScenario(2);
    const squad = state.units.filter((u) => u.side === "player");
    const spots = [[5, 6, 22], [4, 7, 20], [5, 5, 14], [6, 7, 18], [7, 6, 19]];
    squad.forEach((u, i) => {
      u.x = spots[i][0]; u.y = spots[i][1]; u.hp = spots[i][2];
      const c = tileCenter(u.x, u.y); u.px = c.x; u.py = c.y;
    });
    state.turn = 4;
    log("Vess holds the gate with her guard packed tight.");
    log("Ember Nova: click the gate to blast the whole knot.");
    selectUnit(squad[2]);
    state.abilityMode = "nova";
    state.hover = { x: 5, y: 2 };
    state.hoverUnit = unitAt(state.units, 5, 2);
  } else if (name === "victory") {
    startScenario(2);
    for (const u of state.units) {
      if (u.side === "enemy") u.alive = false;
      else u.hp = Math.max(9, u.maxHp - 7);
    }
    state.totalTurns = 17;
    state.mode = "victory";
  }
}

// ------------------------------------------------------------------- loop
let last = performance.now();
function frame(now) {
  const dt = Math.min(50, now - last);
  last = now;
  if (!state.shotMode) {
    for (const e of state.effects) e.age += dt;
    state.effects = state.effects.filter((e) => e.age < e.life);
    for (const u of state.units) if (u.flash > 0) u.flash -= dt / 450;
  }
  drawGame(ctx, state, now);
  requestAnimationFrame(frame);
}

startScenario(0);
state.mode = "title";
selectUnit(state.units.find((u) => u.side === "player"));
state.selected = null;
state.reachable = null;
if (shot) stageShot(shot);
requestAnimationFrame(frame);

// Test/debug handle: a read-only snapshot plus tile centres for drivers.
window.__banner = {
  snapshot: () => ({
    mode: state.mode,
    phase: state.phase,
    scenario: state.scenarioIndex,
    turn: state.turn,
    selected: state.selected?.name || null,
    abilityMode: state.abilityMode,
    busy: state.busy,
    reachable: state.reachable ? [...state.reachable.keys()] : [],
    log: [...state.log],
    units: state.units.map((u) => ({
      name: u.name, classId: u.classId, side: u.side,
      x: u.x, y: u.y, hp: u.hp, maxHp: u.maxHp,
      alive: u.alive, acted: u.acted, stunned: u.stunned, range: u.range,
    })),
  }),
  tile: (x, y) => tileCenter(x, y),
};
