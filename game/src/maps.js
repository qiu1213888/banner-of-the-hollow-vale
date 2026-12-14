// The three maps of the campaign. Terrain rows use the letters from
// config.js TERRAIN. Squads list [classId, name, x, y]; the player's five
// carry over between maps (healed a little), the enemy is fresh each time.

export const SCENARIOS = [
  {
    name: "I. The Toll-Bridge",
    objective: "Rout the raiders holding the bridge",
    intro: "Raiders seized the toll-bridge at dawn. Take it back before the "
      + "village carts roll — forest and ruins blunt their axes.",
    terrain: [
      "..ff....ff..",
      ".f....hh..f.",
      "....r...h...",
      "..f.r.ww....",
      "....rbbw.f..",
      ".u..r.ww..u.",
      "....r.ww....",
      ".f..r....f..",
      "..ff.r..ff..",
    ],
    player: [
      ["banneret", "Sella", 2, 4],
      ["longbow", "Perrin", 1, 3],
      ["embermage", "Odile", 1, 5],
      ["mender", "Wren", 0, 4],
      ["outrider", "Tam", 2, 6],
    ],
    enemy: [
      ["raider", "Raider", 8, 3],
      ["raider", "Raider", 8, 5],
      ["skirmisher", "Skirmisher", 9, 4],
      ["hexbow", "Hexbow", 10, 3],
      ["raider", "Raider", 10, 6],
      ["skirmisher", "Skirmisher", 7, 6],
    ],
  },
  {
    name: "II. Emberwood Ambush",
    objective: "Break the ambush in the pinewood",
    intro: "The company fell back into the emberwood and dug in among the "
      + "pines. Trees give cover — use them, or burn them out with Odile.",
    terrain: [
      "ff..f..ff.f.",
      "f..ff.h..ff.",
      "..f....f..h.",
      ".f..uu...f..",
      "....uu..f...",
      "..f....hh.f.",
      ".h..f.....f.",
      "..ff..f.ff..",
      "f....f....f.",
    ],
    player: [
      ["banneret", "Sella", 1, 4],
      ["longbow", "Perrin", 0, 3],
      ["embermage", "Odile", 0, 5],
      ["mender", "Wren", 1, 6],
      ["outrider", "Tam", 2, 4],
    ],
    enemy: [
      ["skirmisher", "Skirmisher", 6, 2],
      ["raider", "Raider", 7, 4],
      ["raider", "Raider", 8, 5],
      ["hexbow", "Hexbow", 10, 2],
      ["hexbow", "Hexbow", 10, 6],
      ["skirmisher", "Skirmisher", 7, 7],
      ["raider", "Raider", 9, 4],
    ],
  },
  {
    name: "III. The Hollow Gate",
    objective: "Defeat Warlord Vess and her guard",
    intro: "Vess makes her stand at the hollow gate above the village. "
      + "Hold the high ground, mend who you must, and finish it.",
    terrain: [
      "..hh....hh..",
      ".h..uuuu..h.",
      "....u..u....",
      ".f...rr...f.",
      ".....rr..v..",
      "..f..rr.vv..",
      ".....rr.....",
      ".ff..rr..ff.",
      "..f......f..",
    ],
    player: [
      ["banneret", "Sella", 5, 7],
      ["longbow", "Perrin", 4, 8],
      ["embermage", "Odile", 7, 8],
      ["mender", "Wren", 6, 8],
      ["outrider", "Tam", 7, 7],
    ],
    enemy: [
      ["warlord", "Vess", 5, 2],
      ["raider", "Gate guard", 4, 3],
      ["raider", "Gate guard", 7, 3],
      ["hexbow", "Hexbow", 3, 1],
      ["hexbow", "Hexbow", 8, 1],
      ["skirmisher", "Skirmisher", 2, 4],
      ["skirmisher", "Skirmisher", 9, 4],
      ["raider", "Raider", 6, 1],
    ],
  },
];
