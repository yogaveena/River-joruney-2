/**
 * js/levels.js
 * Complete level definitions & procedural geometry helpers for all 5 levels of G0133: River Journey.
 */
(function (global) {
  "use strict";

  const LEVELS = [
    // =========================================================================
    // LEVEL 1: PEACEFUL RIVER
    // =========================================================================
    {
      id: 1,
      name: "Peaceful River",
      subtitle: "Static rocks and gentle morning currents",
      description: "Learn the ropes on a sunny meadow river. Dodge mossy boulders, gather coins, and dock safely.",
      theme: {
        waterTop: "#27a2d8",
        waterBottom: "#1772a3",
        bankOuter: "#4b8e3e",
        bankInner: "#6eb352",
        sand: "#e8cf97",
        foam: "rgba(255, 255, 255, 0.35)"
      },
      worldWidth: 1000,
      height: 2600,
      baseCurrent: 28,
      parTime: 55,
      requiredObjectives: { beacons: 0, treasures: 0 },
      objectiveLabel: "Reach the Dock",
      hint: "Steer with WASD / Arrows (or Touch Joystick). Press Space / Boost to surge!",
      bankPoints: [
        { y: 0, left: 260, right: 740 },
        { y: 400, left: 250, right: 730 },
        { y: 850, left: 320, right: 780 },
        { y: 1300, left: 210, right: 690 },
        { y: 1750, left: 280, right: 760 },
        { y: 2200, left: 240, right: 740 },
        { y: 2600, left: 270, right: 730 }
      ],
      islands: [],
      secrets: [],
      currents: [],
      whirlpools: [],
      rocks: [
        { x: 430, y: 2180, r: 28 },
        { x: 590, y: 2040, r: 32 },
        { x: 380, y: 1850, r: 30 },
        { x: 620, y: 1680, r: 34 },
        { x: 470, y: 1490, r: 28 },
        { x: 310, y: 1310, r: 32 },
        { x: 550, y: 1180, r: 36 },
        { x: 440, y: 980, r: 28 },
        { x: 660, y: 840, r: 34 },
        { x: 420, y: 650, r: 32 },
        { x: 580, y: 490, r: 28 },
        { x: 490, y: 330, r: 26 }
      ],
      logs: [],
      coins: [
        { x: 500, y: 2300 },
        { x: 560, y: 2180 },
        { x: 460, y: 2040 },
        { x: 520, y: 1880 },
        { x: 460, y: 1700 },
        { x: 380, y: 1510 },
        { x: 440, y: 1340 },
        { x: 410, y: 1180 },
        { x: 560, y: 1000 },
        { x: 520, y: 830 },
        { x: 560, y: 650 },
        { x: 440, y: 490 },
        { x: 370, y: 330 },
        { x: 500, y: 230 }
      ],
      treasures: [
        { x: 635, y: 1290, value: 100, label: "River Chest" }
      ],
      beacons: [],
      lilypads: [
        { x: 310, y: 2360, r: 20 },
        { x: 680, y: 2140, r: 22 },
        { x: 280, y: 1580, r: 21 },
        { x: 700, y: 940, r: 22 },
        { x: 310, y: 520, r: 19 }
      ],
      dock: { x: 500, y: 125, w: 150, h: 66 }
    },

    // =========================================================================
    // LEVEL 2: MOVING RAPIDS
    // =========================================================================
    {
      id: 2,
      name: "Moving Rapids",
      subtitle: "Drifting logs and dual beacon objectives",
      description: "Timber logs sweep across brisk rapids. Activate both River Beacons before reaching the harbor!",
      theme: {
        waterTop: "#1f95cf",
        waterBottom: "#115b8c",
        bankOuter: "#3b7a47",
        bankInner: "#5b9e56",
        sand: "#dcc38c",
        foam: "rgba(255, 255, 255, 0.45)"
      },
      worldWidth: 1000,
      height: 3100,
      baseCurrent: 52,
      parTime: 70,
      requiredObjectives: { beacons: 2, treasures: 0 },
      objectiveLabel: "Beacons & Dock",
      hint: "Collect BOTH glowing River Beacons on your way up to unlock the Harbor Dock!",
      bankPoints: [
        { y: 0, left: 260, right: 740 },
        { y: 500, left: 230, right: 760 },
        { y: 1050, left: 200, right: 800 },
        { y: 1600, left: 250, right: 750 },
        { y: 2150, left: 190, right: 810 },
        { y: 2650, left: 250, right: 750 },
        { y: 3100, left: 270, right: 730 }
      ],
      islands: [
        { x: 500, y: 2100, rx: 68, ry: 125 },
        { x: 500, y: 1020, rx: 68, ry: 125 }
      ],
      secrets: [],
      currents: [
        { x: 370, y: 1450, w: 260, h: 250, vx: 0, vy: 55 }
      ],
      whirlpools: [],
      rocks: [
        { x: 380, y: 2740, r: 28 },
        { x: 620, y: 2640, r: 30 },
        { x: 660, y: 2230, r: 28 },
        { x: 340, y: 1940, r: 28 },
        { x: 430, y: 1620, r: 28 },
        { x: 630, y: 1420, r: 30 },
        { x: 340, y: 1120, r: 28 },
        { x: 670, y: 880, r: 28 },
        { x: 420, y: 550, r: 30 },
        { x: 590, y: 360, r: 28 }
      ],
      logs: [
        { x: 500, y: 2500, len: 120, thick: 24, angle: 0, moveType: "horizontal", minX: 330, maxX: 670, speed: 120, phase: 0 },
        { x: 500, y: 1800, len: 125, thick: 24, angle: 0, moveType: "horizontal", minX: 330, maxX: 670, speed: 145, phase: 1.6 },
        { x: 500, y: 1320, len: 115, thick: 24, angle: 0.15, moveType: "horizontal", minX: 320, maxX: 680, speed: 155, phase: 3.1 },
        { x: 500, y: 720, len: 130, thick: 24, angle: 0, moveType: "horizontal", minX: 320, maxX: 680, speed: 165, phase: 0.7 },
        { x: 500, y: 450, len: 105, thick: 24, angle: -0.1, moveType: "horizontal", minX: 340, maxX: 660, speed: 145, phase: 2.3 }
      ],
      coins: [
        { x: 500, y: 2840 },
        { x: 480, y: 2660 },
        { x: 340, y: 2360 },
        { x: 320, y: 2120 },
        { x: 670, y: 2040 },
        { x: 500, y: 1680 },
        { x: 370, y: 1480 },
        { x: 680, y: 1200 },
        { x: 680, y: 1020 },
        { x: 330, y: 980 },
        { x: 500, y: 630 },
        { x: 500, y: 290 }
      ],
      treasures: [
        { x: 320, y: 1990, value: 120, label: "Rapids Chest" }
      ],
      beacons: [
        { x: 690, y: 2110, label: "South Beacon" },
        { x: 310, y: 1020, label: "North Beacon" }
      ],
      lilypads: [
        { x: 290, y: 2820, r: 19 },
        { x: 710, y: 1580, r: 20 }
      ],
      dock: { x: 500, y: 125, w: 150, h: 66 }
    },

    // =========================================================================
    // LEVEL 3: HIDDEN RIVER ROUTES
    // =========================================================================
    {
      id: 3,
      name: "Hidden River Routes",
      subtitle: "Secret vine channels and treasure hunting",
      description: "Sail through leafy vine curtains to discover hidden shortcuts and claim at least 2 Golden Treasures!",
      theme: {
        waterTop: "#1da39d",
        waterBottom: "#11666e",
        bankOuter: "#2d6d3b",
        bankInner: "#499752",
        sand: "#d8c488",
        foam: "rgba(255, 255, 255, 0.38)"
      },
      worldWidth: 1000,
      height: 3450,
      baseCurrent: 45,
      parTime: 85,
      requiredObjectives: { beacons: 0, treasures: 2 },
      objectiveLabel: "Treasures & Dock",
      hint: "Look for glowing leafy vine curtains along river islands—sail right through them!",
      bankPoints: [
        { y: 0, left: 260, right: 740 },
        { y: 600, left: 220, right: 780 },
        { y: 1150, left: 140, right: 830 },
        { y: 1700, left: 230, right: 770 },
        { y: 2250, left: 150, right: 840 },
        { y: 2800, left: 240, right: 760 },
        { y: 3450, left: 260, right: 740 }
      ],
      islands: [
        // Separates left secret route from main right river (y ~ 2250)
        { x: 390, y: 2260, rx: 85, ry: 210 },
        // Separates right secret route from main left river (y ~ 1150)
        { x: 615, y: 1160, rx: 85, ry: 215 }
      ],
      secrets: [
        {
          id: "secret-west",
          name: "Emerald Vine Passage",
          curtain: { x: 235, y: 2430, w: 120, h: 38 },
          zone: { x: 165, y: 2040, w: 150, h: 420 },
          bonus: 60
        },
        {
          id: "secret-east",
          name: "Sunlit Canopy Shortcut",
          curtain: { x: 755, y: 1340, w: 120, h: 38 },
          zone: { x: 690, y: 940, w: 150, h: 420 },
          bonus: 60
        }
      ],
      currents: [
        { x: 495, y: 2100, w: 230, h: 280, vx: 0, vy: 55 },
        { x: 265, y: 1000, w: 230, h: 280, vx: 0, vy: 55 }
      ],
      whirlpools: [],
      rocks: [
        { x: 430, y: 3020, r: 30 },
        { x: 620, y: 2880, r: 32 },
        { x: 570, y: 2400, r: 28 },
        { x: 730, y: 2240, r: 30 },
        { x: 560, y: 2060, r: 28 },
        { x: 400, y: 1750, r: 32 },
        { x: 630, y: 1640, r: 30 },
        { x: 340, y: 1320, r: 28 },
        { x: 470, y: 1140, r: 30 },
        { x: 340, y: 960, r: 28 },
        { x: 500, y: 690, r: 32 },
        { x: 390, y: 450, r: 28 },
        { x: 610, y: 390, r: 28 }
      ],
      logs: [
        { x: 630, y: 2240, len: 110, thick: 22, angle: 0, moveType: "horizontal", minX: 520, maxX: 760, speed: 125, phase: 0.4 },
        { x: 500, y: 1550, len: 120, thick: 24, angle: 0, moveType: "horizontal", minX: 310, maxX: 690, speed: 145, phase: 1.9 },
        { x: 380, y: 1140, len: 110, thick: 22, angle: 0, moveType: "horizontal", minX: 240, maxX: 490, speed: 125, phase: 1.1 }
      ],
      coins: [
        { x: 500, y: 3160 },
        { x: 540, y: 2940 },
        { x: 360, y: 2740 },
        // Inside West Secret Route
        { x: 235, y: 2350 },
        { x: 235, y: 2160 },
        // Main middle
        { x: 640, y: 2320 },
        { x: 500, y: 1840 },
        { x: 500, y: 1660 },
        // Inside East Secret Route
        { x: 760, y: 1250 },
        { x: 760, y: 1060 },
        // Upper river
        { x: 410, y: 820 },
        { x: 580, y: 620 },
        { x: 500, y: 320 }
      ],
      treasures: [
        { x: 235, y: 2255, value: 140, label: "Emerald Cove Chest" },
        { x: 760, y: 1155, value: 140, label: "Canopy Chest" },
        { x: 695, y: 1710, value: 130, label: "Boulder Cove Chest" }
      ],
      beacons: [],
      lilypads: [
        { x: 300, y: 3120, r: 22 },
        { x: 220, y: 2200, r: 18 },
        { x: 775, y: 1100, r: 18 },
        { x: 710, y: 560, r: 22 }
      ],
      dock: { x: 500, y: 125, w: 150, h: 66 }
    },

    // =========================================================================
    // LEVEL 4: DANGEROUS WATERS
    // =========================================================================
    {
      id: 4,
      name: "Dangerous Waters",
      subtitle: "Whirlpools, strong currents, and narrow canyons",
      description: "Fight the pull of swirling whirlpools, ride surging current jets, and thread tight canyon passages.",
      theme: {
        waterTop: "#1b78a8",
        waterBottom: "#0e4369",
        bankOuter: "#5c4a3e",
        bankInner: "#7d6859",
        sand: "#bba486",
        foam: "rgba(220, 245, 255, 0.5)"
      },
      worldWidth: 1000,
      height: 3850,
      baseCurrent: 70,
      parTime: 90,
      requiredObjectives: { beacons: 0, treasures: 0 },
      objectiveLabel: "Survive & Dock",
      hint: "Use Boost (Space) to break free from whirlpools and surge upstream through strong currents!",
      bankPoints: [
        { y: 0, left: 260, right: 740 },
        { y: 450, left: 290, right: 710 },
        { y: 950, left: 340, right: 660 },
        { y: 1450, left: 200, right: 800 },
        { y: 2000, left: 345, right: 655 },
        { y: 2550, left: 190, right: 810 },
        { y: 3100, left: 250, right: 750 },
        { y: 3850, left: 260, right: 740 }
      ],
      islands: [
        { x: 500, y: 1460, rx: 64, ry: 155 }
      ],
      secrets: [
        {
          id: "canyon-secret",
          name: "Smuggler's Cut",
          curtain: { x: 255, y: 2740, w: 110, h: 36 },
          zone: { x: 200, y: 2380, w: 130, h: 370 },
          bonus: 75
        }
      ],
      currents: [
        // Strong downstream surge
        { x: 360, y: 2950, w: 280, h: 300, vx: 0, vy: 95 },
        // Diagonal cross-current before narrow canyon
        { x: 340, y: 2150, w: 320, h: 210, vx: 85, vy: 50 },
        // Strong surge in upper narrow canyon
        { x: 385, y: 780, w: 230, h: 340, vx: 0, vy: 105 }
      ],
      whirlpools: [
        { x: 430, y: 3320, outerR: 125, coreR: 32, pull: 165, spin: 1 },
        { x: 580, y: 2580, outerR: 130, coreR: 34, pull: 175, spin: -1 },
        { x: 350, y: 1480, outerR: 118, coreR: 30, pull: 170, spin: 1 },
        { x: 515, y: 520, outerR: 125, coreR: 32, pull: 180, spin: -1 }
      ],
      rocks: [
        // Narrow canyon 1 walls (around y 2000)
        { x: 390, y: 2050, r: 30 },
        { x: 610, y: 2050, r: 30 },
        { x: 405, y: 1900, r: 28 },
        { x: 595, y: 1900, r: 28 },
        // Mid river boulders
        { x: 675, y: 1520, r: 30 },
        { x: 635, y: 1340, r: 28 },
        // Narrow canyon 2 walls (around y 950)
        { x: 390, y: 1020, r: 28 },
        { x: 610, y: 1020, r: 28 },
        { x: 410, y: 850, r: 28 },
        { x: 595, y: 850, r: 28 },
        // Near dock guards
        { x: 375, y: 340, r: 30 },
        { x: 625, y: 340, r: 30 }
      ],
      logs: [
        { x: 500, y: 3100, len: 125, thick: 24, angle: 0, moveType: "horizontal", minX: 320, maxX: 680, speed: 165, phase: 0 },
        { x: 500, y: 2310, len: 120, thick: 24, angle: 0, moveType: "horizontal", minX: 330, maxX: 670, speed: 175, phase: 1.5 },
        { x: 500, y: 1200, len: 115, thick: 24, angle: 0, moveType: "horizontal", minX: 340, maxX: 660, speed: 180, phase: 2.8 },
        { x: 500, y: 690, len: 110, thick: 24, angle: 0, moveType: "horizontal", minX: 340, maxX: 660, speed: 185, phase: 0.9 }
      ],
      coins: [
        { x: 585, y: 3320 },
        { x: 500, y: 3020 },
        { x: 360, y: 2850 },
        { x: 255, y: 2560 },
        { x: 500, y: 2210 },
        { x: 500, y: 1975 },
        { x: 670, y: 1650 },
        { x: 670, y: 1420 },
        { x: 500, y: 1120 },
        { x: 500, y: 940 },
        { x: 500, y: 780 },
        { x: 370, y: 520 },
        { x: 500, y: 280 }
      ],
      treasures: [
        { x: 255, y: 2470, value: 160, label: "Smuggler's Treasure" },
        { x: 695, y: 1430, value: 160, label: "Gorge Chest" }
      ],
      beacons: [],
      lilypads: [],
      dock: { x: 500, y: 125, w: 150, h: 66 }
    },

    // =========================================================================
    // LEVEL 5: FINAL RIVER ADVENTURE
    // =========================================================================
    {
      id: 5,
      name: "Final River Adventure",
      subtitle: "All hazards combined & the Final Treasure Challenge",
      description: "Conquer whirlpools, surging rapids, moving logs, and secret coves to claim the Golden River Crown and reach Grand Harbor!",
      theme: {
        waterTop: "#2080b8",
        waterBottom: "#103b66",
        bankOuter: "#6b4735",
        bankInner: "#9c6d45",
        sand: "#e6be7a",
        foam: "rgba(255, 240, 210, 0.48)"
      },
      worldWidth: 1000,
      height: 4400,
      baseCurrent: 78,
      parTime: 110,
      requiredObjectives: { beacons: 0, treasures: 1, requireCrown: true },
      objectiveLabel: "Claim Crown & Dock",
      hint: "Claim the Golden River Crown near the upper island before entering Grand Harbor!",
      bankPoints: [
        { y: 0, left: 250, right: 750 },
        { y: 450, left: 210, right: 790 },
        { y: 950, left: 175, right: 825 },
        { y: 1500, left: 320, right: 680 },
        { y: 2100, left: 200, right: 800 },
        { y: 2700, left: 160, right: 840 },
        { y: 3300, left: 250, right: 750 },
        { y: 3850, left: 230, right: 770 },
        { y: 4400, left: 260, right: 740 }
      ],
      islands: [
        // Lower twin-channel island
        { x: 430, y: 2720, rx: 75, ry: 175 },
        // Upper Final Treasure Vault Island
        { x: 600, y: 840, rx: 72, ry: 155 }
      ],
      secrets: [
        {
          id: "royal-secret",
          name: "Royal Vault Shortcut",
          curtain: { x: 235, y: 2890, w: 120, h: 38 },
          zone: { x: 175, y: 2520, w: 150, h: 390 },
          bonus: 100
        }
      ],
      currents: [
        { x: 350, y: 3550, w: 300, h: 280, vx: 0, vy: 95 },
        { x: 520, y: 2600, w: 250, h: 250, vx: 0, vy: 95 },
        { x: 365, y: 1420, w: 270, h: 300, vx: 0, vy: 105 },
        { x: 240, y: 740, w: 240, h: 260, vx: -60, vy: 85 }
      ],
      whirlpools: [
        { x: 560, y: 3820, outerR: 125, coreR: 32, pull: 175, spin: 1 },
        { x: 360, y: 3150, outerR: 125, coreR: 32, pull: 180, spin: -1 },
        { x: 645, y: 2150, outerR: 132, coreR: 34, pull: 185, spin: 1 },
        { x: 380, y: 1050, outerR: 122, coreR: 32, pull: 185, spin: -1 },
        { x: 520, y: 430, outerR: 128, coreR: 32, pull: 190, spin: 1 }
      ],
      rocks: [
        { x: 360, y: 3940, r: 30 },
        { x: 650, y: 3420, r: 30 },
        { x: 640, y: 2780, r: 28 },
        { x: 690, y: 2580, r: 28 },
        { x: 350, y: 2050, r: 30 },
        { x: 390, y: 1620, r: 30 },
        { x: 610, y: 1620, r: 30 },
        { x: 405, y: 1410, r: 28 },
        { x: 595, y: 1410, r: 28 },
        { x: 765, y: 695, r: 24 },
        { x: 355, y: 580, r: 30 },
        { x: 655, y: 580, r: 30 }
      ],
      logs: [
        { x: 500, y: 3650, len: 130, thick: 24, angle: 0, moveType: "horizontal", minX: 310, maxX: 690, speed: 175, phase: 0 },
        { x: 500, y: 3300, len: 125, thick: 24, angle: 0, moveType: "horizontal", minX: 310, maxX: 690, speed: 185, phase: 1.8 },
        { x: 500, y: 2360, len: 130, thick: 24, angle: 0, moveType: "horizontal", minX: 300, maxX: 700, speed: 190, phase: 0.7 },
        { x: 500, y: 1820, len: 120, thick: 24, angle: 0, moveType: "horizontal", minX: 310, maxX: 690, speed: 195, phase: 2.5 },
        { x: 500, y: 1240, len: 115, thick: 24, angle: 0, moveType: "horizontal", minX: 320, maxX: 680, speed: 195, phase: 1.2 },
        { x: 500, y: 630, len: 125, thick: 24, angle: 0, moveType: "horizontal", minX: 300, maxX: 700, speed: 205, phase: 0.3 }
      ],
      coins: [
        { x: 410, y: 4060 },
        { x: 420, y: 3820 },
        { x: 500, y: 3480 },
        { x: 590, y: 3140 },
        { x: 245, y: 2740 },
        { x: 245, y: 2580 },
        { x: 610, y: 2680 },
        { x: 430, y: 2220 },
        { x: 500, y: 1940 },
        { x: 500, y: 1520 },
        { x: 500, y: 1320 },
        { x: 560, y: 1050 },
        { x: 745, y: 740 },
        { x: 350, y: 760 },
        { x: 360, y: 430 },
        { x: 640, y: 430 },
        { x: 500, y: 270 }
      ],
      treasures: [
        { x: 245, y: 2660, value: 180, label: "Royal Secret Chest" },
        { x: 735, y: 920, value: 300, label: "Golden River Crown", isCrown: true }
      ],
      beacons: [],
      lilypads: [],
      dock: { x: 500, y: 125, w: 165, h: 70 }
    }
  ];

  /**
   * Smoothly interpolates left & right river bank X positions at world Y.
   */
  function getRiverBoundsAt(level, y) {
    const pts = level.bankPoints;
    if (y <= pts[0].y) {
      return { left: pts[0].left, right: pts[0].right };
    }
    const last = pts[pts.length - 1];
    if (y >= last.y) {
      return { left: last.left, right: last.right };
    }

    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i];
      const b = pts[i + 1];
      if (y >= a.y && y <= b.y) {
        const t = (y - a.y) / (b.y - a.y);
        // Cosine smoothing for natural curved river banks
        const s = 0.5 - 0.5 * Math.cos(Math.PI * t);
        return {
          left: a.left + (b.left - a.left) * s,
          right: a.right + (b.right - a.right) * s
        };
      }
    }
    return { left: 260, right: 740 };
  }

  global.RiverLevels = {
    LEVELS,
    getRiverBoundsAt
  };
})(window);
