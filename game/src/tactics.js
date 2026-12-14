// Pure tactics rules: movement flood-fill with terrain costs, attack
// ranges, damage forecasts and the enemy's target scoring. No drawing and
// no DOM here, so the same code drives the player UI and the enemy AI.
import { COLS, ROWS, TERRAIN, CLASSES } from "./config.js";

export const key = (x, y) => x + "," + y;
export const inBounds = (x, y) => x >= 0 && y >= 0 && x < COLS && y < ROWS;
export const manhattan = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

export function terrainAt(scenario, x, y) {
  return TERRAIN[scenario.terrain[y][x]];
}

export function unitAt(units, x, y) {
  return units.find((u) => u.alive && u.x === x && u.y === y) || null;
}

// Dijkstra over terrain costs. Allies may be passed through but not stopped
// on; enemies block entirely. Returns a Map of "x,y" -> {cost, prev}.
export function reachableTiles(scenario, units, unit) {
  const start = key(unit.x, unit.y);
  const best = new Map([[start, { cost: 0, prev: null }]]);
  const queue = [{ x: unit.x, y: unit.y, cost: 0 }];
  while (queue.length) {
    queue.sort((a, b) => a.cost - b.cost);
    const cur = queue.shift();
    if (cur.cost > best.get(key(cur.x, cur.y)).cost) continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cur.x + dx, ny = cur.y + dy;
      if (!inBounds(nx, ny)) continue;
      const step = terrainAt(scenario, nx, ny).cost;
      if (!isFinite(step)) continue;
      const occupant = unitAt(units, nx, ny);
      if (occupant && occupant.side !== unit.side) continue;
      const cost = cur.cost + step;
      if (cost > unit.move) continue;
      const k = key(nx, ny);
      if (!best.has(k) || cost < best.get(k).cost) {
        best.set(k, { cost, prev: key(cur.x, cur.y) });
        queue.push({ x: nx, y: ny, cost });
      }
    }
  }
  // Tiles occupied by allies are pass-through only, never a destination.
  for (const k of [...best.keys()]) {
    const [x, y] = k.split(",").map(Number);
    const occupant = unitAt(units, x, y);
    if (occupant && occupant !== unit) best.delete(k);
  }
  return best;
}

export function pathTo(reachable, x, y) {
  const path = [];
  let k = key(x, y);
  while (k) {
    const [px, py] = k.split(",").map(Number);
    path.unshift({ x: px, y: py });
    k = reachable.get(k)?.prev;
  }
  return path;
}

// Every tile a unit could strike from where it stands (its attack range).
export function attackTiles(unit, from = unit) {
  const tiles = [];
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      const d = Math.abs(x - from.x) + Math.abs(y - from.y);
      if (d >= unit.range[0] && d <= unit.range[1]) tiles.push({ x, y });
    }
  }
  return tiles;
}

export function canStrike(attacker, defender, from = attacker) {
  const d = Math.abs(defender.x - from.x) + Math.abs(defender.y - from.y);
  return d >= attacker.range[0] && d <= attacker.range[1];
}

// High ground extends a bow or a spell by one tile and adds bite.
export function effectiveRange(scenario, unit, from = unit) {
  const bonus = terrainAt(scenario, from.x, from.y) === TERRAIN.h
    && unit.range[1] > 1 ? 1 : 0;
  return [unit.range[0], unit.range[1] + bonus];
}

export function forecast(scenario, attacker, defender, from = attacker) {
  const ground = terrainAt(scenario, defender.x, defender.y);
  const highBonus = terrainAt(scenario, from.x, from.y) === TERRAIN.h ? 1 : 0;
  const damage = Math.max(1, attacker.atk + highBonus - defender.def - ground.defense);
  const hit = Math.max(35, Math.min(100, attacker.hit - ground.avoid));
  const crit = attacker.crit;
  const counter = defender.alive
    && canStrike(defender, attacker, defender)
    && manhattan(from, defender) >= defender.range[0]
    && manhattan(from, defender) <= defender.range[1];
  const counterDamage = counter
    ? Math.max(1, defender.atk - attacker.def
        - terrainAt(scenario, from.x, from.y).defense)
    : 0;
  return { damage, hit, crit, counter, counterDamage };
}

// Resolve one strike. Returns what happened so the caller can animate it.
export function resolveStrike(scenario, attacker, defender, rng, bonusDamage = 0) {
  const f = forecast(scenario, attacker, defender);
  if (!rng.chance(f.hit / 100)) return { hit: false, damage: 0, crit: false, killed: false };
  const crit = rng.chance(f.crit / 100);
  const damage = Math.round((f.damage + bonusDamage) * (crit ? 1.6 : 1));
  defender.hp = Math.max(0, defender.hp - damage);
  const killed = defender.hp <= 0;
  if (killed) defender.alive = false;
  return { hit: true, damage, crit, killed };
}

// Enemy brain: score every (destination, target) pair the unit could reach
// this turn, preferring kills, then damage, then safe ground, then closing
// distance. Returns {dest, target} — target may be null (just advance).
export function planEnemyMove(scenario, units, unit) {
  const foes = units.filter((u) => u.alive && u.side !== unit.side);
  if (!foes.length) return { dest: { x: unit.x, y: unit.y }, target: null };
  const reachable = reachableTiles(scenario, units, unit);
  let best = null;
  for (const k of reachable.keys()) {
    const [x, y] = k.split(",").map(Number);
    const dest = { x, y };
    const ground = terrainAt(scenario, x, y);
    const nearest = Math.min(...foes.map((f) => manhattan(dest, f)));
    let score = -nearest * 2 + ground.defense * 3 + ground.avoid * 0.12;
    // Staying put while a foe is in reach is fine; wandering is not.
    if (x === unit.x && y === unit.y) score += 1;
    let target = null;
    for (const foe of foes) {
      const range = effectiveRange(scenario, unit, dest);
      const d = manhattan(dest, foe);
      if (d < range[0] || d > range[1]) continue;
      const f = forecast(scenario, unit, foe, dest);
      let value = f.damage * (f.hit / 100) * 4;
      if (f.damage >= foe.hp) value += 60;               // finish them
      value += (1 - foe.hp / foe.maxHp) * 14;            // hunt the wounded
      if (foe.classId === "mender") value += 8;          // silence the healer
      if (f.counter) value -= f.counterDamage * 1.6;     // mind the reply
      if (!target || value > target.value) target = { foe, value };
    }
    if (target) score += target.value;
    if (!best || score > best.score) {
      best = { score, dest, target: target ? target.foe : null };
    }
  }
  return best;
}

export function makeUnit(classId, name, side, x, y, id) {
  const c = CLASSES[classId];
  return {
    id, classId, name, side, x, y,
    title: c.title, kind: c.kind,
    hp: c.hp, maxHp: c.hp, atk: c.atk, def: c.def, move: c.move,
    range: [...c.range], hit: c.hit, crit: c.crit, speed: c.speed,
    alive: true, acted: false, moved: false, stunned: false,
    cooldown: 0, flash: 0, bobSeed: id * 1.37,
  };
}
