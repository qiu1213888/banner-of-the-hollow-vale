// Banner of the Hollow Vale — shared constants: board geometry, terrain
// rules and the unit roster. Everything the rules and the renderer agree on
// lives here so the two never drift apart.

export const COLS = 12;
export const ROWS = 9;
export const TILE = 68;
// Board origin on the 1280x720 canvas; the right 348px is the command panel.
export const BOARD_X = 56;
export const BOARD_Y = 86;
export const PANEL_X = 902;

export const TERRAIN = {
  ".": { name: "Meadow", cost: 1, defense: 0, avoid: 0 },
  "r": { name: "Old road", cost: 1, defense: 0, avoid: 0 },
  "f": { name: "Pinewood", cost: 2, defense: 2, avoid: 15 },
  "h": { name: "High ground", cost: 2, defense: 1, avoid: 10 },
  "u": { name: "Ruins", cost: 2, defense: 3, avoid: 10 },
  "w": { name: "River", cost: Infinity, defense: 0, avoid: 0 },
  "b": { name: "Bridge", cost: 1, defense: 0, avoid: 0 },
  "v": { name: "Village", cost: 1, defense: 2, avoid: 10 },
};

// kind: how the figure is drawn. range: [min, max] attack distance (Manhattan).
// ability: the unit's special action, on a cooldown counted in its own turns.
export const CLASSES = {
  banneret: {
    title: "Banneret", kind: "knight", hp: 30, atk: 11, def: 5, move: 4,
    range: [1, 1], hit: 92, crit: 8, speed: 6,
    ability: { name: "Shield Slam", key: "Q", cooldown: 3,
      text: "Strike an adjacent foe and stun it for its next turn." },
    blurb: "Carries the vale's banner. Sturdy, and hits like a falling gate.",
  },
  longbow: {
    title: "Longbow", kind: "archer", hp: 20, atk: 10, def: 2, move: 4,
    range: [2, 3], hit: 88, crit: 14, speed: 8,
    ability: { name: "Piercing Volley", key: "Q", cooldown: 3,
      text: "Shoot through a foe: full damage to it and the one behind." },
    blurb: "Cannot shoot point-blank. Deadly from the high ground.",
  },
  embermage: {
    title: "Embermage", kind: "mage", hp: 18, atk: 12, def: 1, move: 4,
    range: [1, 2], hit: 86, crit: 10, speed: 5,
    ability: { name: "Ember Nova", key: "Q", cooldown: 3,
      text: "Blast a 3x3 patch of ground; every foe in it burns." },
    blurb: "Frail, slow, and the answer to a packed enemy line.",
  },
  mender: {
    title: "Mender", kind: "cleric", hp: 21, atk: 7, def: 3, move: 4,
    range: [1, 2], hit: 90, crit: 4, speed: 7,
    ability: { name: "Mend", key: "Q", cooldown: 0,
      text: "Heal an ally in range for 14 HP instead of attacking." },
    blurb: "Keeps the banner flying. Her staff stings more than it looks.",
  },
  outrider: {
    title: "Outrider", kind: "scout", hp: 23, atk: 9, def: 3, move: 6,
    range: [1, 1], hit: 94, crit: 18, speed: 10,
    ability: { name: "Second Wind", key: "Q", cooldown: 3,
      text: "Move again after acting — dart in, strike, dart out." },
    blurb: "Fastest feet in the vale. Crits often, finishes wounded foes.",
  },
  raider: {
    title: "Raider", kind: "brute", hp: 27, atk: 10, def: 3, move: 4,
    range: [1, 1], hit: 86, crit: 6, speed: 5,
    blurb: "Ashen-company muscle with a notched axe.",
  },
  skirmisher: {
    title: "Skirmisher", kind: "skirmisher", hp: 19, atk: 8, def: 2, move: 6,
    range: [1, 1], hit: 90, crit: 12, speed: 9,
    blurb: "Quick knives; hunts whoever looks weakest.",
  },
  hexbow: {
    title: "Hexbow", kind: "hexbow", hp: 18, atk: 9, def: 1, move: 4,
    range: [2, 3], hit: 84, crit: 10, speed: 6,
    blurb: "Ashen archer. Keep your mender out of her sights.",
  },
  warlord: {
    title: "Warlord Vess", kind: "warlord", hp: 40, atk: 13, def: 5, move: 4,
    range: [1, 1], hit: 90, crit: 12, speed: 7,
    blurb: "She burned the toll-bridge. End her company here.",
  },
};

export const COLORS = {
  ink: "#f3e9d2",
  dim: "#c9b995",
  gold: "#d6b26a",
  panel: "#1d2620",
  panelEdge: "#3d4c3a",
  player: "#3f7fbf",
  playerDark: "#25527e",
  enemy: "#b34a3e",
  enemyDark: "#7c2f26",
  moveTile: "rgba(88, 164, 255, 0.34)",
  attackTile: "rgba(255, 92, 72, 0.34)",
  healTile: "rgba(110, 231, 160, 0.38)",
};
