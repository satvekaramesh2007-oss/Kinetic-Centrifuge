(() => {
  "use strict";

  window.KineticCentrifuge.register("levelTwo", Object.freeze({
    name: "Pressure Works",
    worldWidth: 2900,
    start: Object.freeze({ x: 90, y: 430 }),
    wind: Object.freeze({
      baseStrength: 0.34,
      gustIntensity: 0.46,
      gustPeriod: 6.4,
      directionPeriod: 9.5,
      phaseOffset: 2.1,
      lullFirstDelay: 18,
      lullInterval: 27,
      lullDuration: 10,
      lullWarningDuration: 5,
      lullIntensity: 0.82
    }),
    requiredOres: 2,
    platforms: Object.freeze([
      { x: 0, y: 490, width: 600, height: 80 },
      { x: 720, y: 490, width: 390, height: 80 },
      { x: 1260, y: 490, width: 420, height: 80 },
      { x: 1840, y: 490, width: 410, height: 80 },
      { x: 2410, y: 490, width: 490, height: 80 },
      { x: 760, y: 390, width: 145, height: 18 },
      { x: 980, y: 315, width: 160, height: 18 },
      { x: 1320, y: 390, width: 150, height: 18 },
      { x: 1560, y: 315, width: 150, height: 18 },
      { x: 1940, y: 390, width: 150, height: 18 },
      { x: 2180, y: 320, width: 150, height: 18 },
      { x: 2500, y: 405, width: 150, height: 18 }
    ]),
    centrifuge: Object.freeze({ x: 450, y: 440, radius: 36 }),
    drums: Object.freeze([
      { x: 865, y: 450, width: 76, height: 40, density: 3 },
      { x: 1740, y: 450, width: 76, height: 40, density: 4 },
      { x: 2300, y: 450, width: 76, height: 40, density: 2 }
    ]),
    ores: Object.freeze([
      { id: "pressure-quartz", type: "quartz", density: 1.45, x: 820, y: 355, value: 1, phase: 0.5 },
      { id: "pressure-copper", type: "copper", density: 2.25, x: 1040, y: 280, value: 1, phase: 1.5 },
      { id: "pressure-iron-a", type: "iron", density: 2.75, x: 1385, y: 355, value: 1, phase: 2.5 },
      { id: "pressure-iron-b", type: "iron", density: 2.95, x: 2225, y: 285, value: 1, phase: 0.9 }
    ]),
    rings: Object.freeze([
      { id: "pressure-light-ring", destinationId: "light", x: 2530, y: 451, radius: 35, capacity: 2 },
      { id: "pressure-medium-ring", destinationId: "medium", x: 2660, y: 451, radius: 35, capacity: 2 },
      { id: "pressure-heavy-ring", destinationId: "heavy", x: 2790, y: 451, radius: 35, capacity: 2 }
    ]),
    gears: Object.freeze([
      {
        id: "pressure-drive",
        x: 1155,
        y: 440,
        radius: 25,
        teeth: 25,
        inputSource: "centrifuge",
        inputRatio: 1,
        direction: 1
      },
      {
        id: "pressure-idler",
        x: 1200,
        y: 440,
        radius: 18,
        teeth: 18,
        drivenBy: "pressure-drive",
        connectionType: "external"
      },
      {
        id: "pressure-belt-drive",
        x: 1775,
        y: 440,
        radius: 28,
        teeth: 28,
        drivenBy: "pressure-idler",
        connectionType: "belt",
        ringConnections: [
          { ringId: "pressure-light-ring", ratio: 0.7, direction: 1 }
        ]
      }
    ]),
    ringLinks: Object.freeze([
      {
        sourceRingId: "pressure-light-ring",
        ringId: "pressure-medium-ring",
        ratio: 0.8,
        connectionType: "belt",
        direction: 1
      },
      {
        sourceRingId: "pressure-medium-ring",
        ringId: "pressure-heavy-ring",
        ratio: 1.25,
        connectionType: "crossed-belt",
        direction: 1
      }
    ])
  }));
})();
