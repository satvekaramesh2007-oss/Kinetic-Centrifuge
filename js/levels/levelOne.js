(() => {
  "use strict";

  window.KineticCentrifuge.register("levelOne", Object.freeze({
    name: "Foundry Run",
    worldWidth: 2600,
    start: Object.freeze({ x: 100, y: 430 }),
    wind: Object.freeze({
      baseStrength: 0.44,
      gustIntensity: 0.32,
      gustPeriod: 7.8,
      directionPeriod: 12,
      phaseOffset: 0.6,
      lullFirstDelay: 20,
      lullInterval: 30,
      lullDuration: 9.5,
      lullWarningDuration: 5,
      lullIntensity: 0.74
    }),
    requiredOres: 2,
    platforms: Object.freeze([
      { x: 0, y: 490, width: 720, height: 80 },
      { x: 835, y: 490, width: 425, height: 80 },
      { x: 1390, y: 490, width: 390, height: 80 },
      { x: 1900, y: 490, width: 700, height: 80 },
      { x: 920, y: 400, width: 150, height: 18 },
      { x: 1120, y: 330, width: 155, height: 18 },
      { x: 1450, y: 390, width: 170, height: 18 },
      { x: 1710, y: 320, width: 160, height: 18 },
      { x: 2070, y: 400, width: 170, height: 18 }
    ]),
    centrifuge: Object.freeze({ x: 560, y: 440, radius: 36 }),
    drums: Object.freeze([
      { x: 1060, y: 450, width: 76, height: 40, density: 2 },
      { x: 1605, y: 450, width: 76, height: 40, density: 3 }
    ]),
    ores: Object.freeze([
      { id: "foundry-quartz", type: "quartz", density: 1.35, x: 990, y: 365, value: 1, phase: 0.2 },
      { id: "foundry-copper-a", type: "copper", density: 2.2, x: 1195, y: 295, value: 1, phase: 1.4 },
      { id: "foundry-iron", type: "iron", density: 2.85, x: 1515, y: 355, value: 1, phase: 2.2 },
      { id: "foundry-copper-b", type: "copper", density: 2.4, x: 2145, y: 365, value: 1, phase: 0.8 }
    ]),
    rings: Object.freeze([
      { id: "foundry-light-ring", destinationId: "light", x: 2250, y: 451, radius: 35, capacity: 2 },
      { id: "foundry-medium-ring", destinationId: "medium", x: 2380, y: 451, radius: 35, capacity: 2 },
      { id: "foundry-heavy-ring", destinationId: "heavy", x: 2510, y: 451, radius: 35, capacity: 2 }
    ]),
    gears: Object.freeze([
      {
        id: "foundry-drive",
        x: 1300,
        y: 440,
        radius: 26,
        teeth: 26,
        inputSource: "centrifuge",
        inputRatio: 1,
        direction: 1
      },
      {
        id: "foundry-transfer",
        x: 1346,
        y: 440,
        radius: 19,
        teeth: 19,
        drivenBy: "foundry-drive",
        connectionType: "external",
        ringConnections: [
          { ringId: "foundry-light-ring", ratio: 0.6, direction: 1 }
        ]
      }
    ]),
    ringLinks: Object.freeze([
      {
        sourceRingId: "foundry-light-ring",
        ringId: "foundry-medium-ring",
        ratio: 1.1,
        connectionType: "external",
        direction: 1
      },
      {
        sourceRingId: "foundry-medium-ring",
        ringId: "foundry-heavy-ring",
        ratio: 0.9,
        connectionType: "external",
        direction: 1
      }
    ])
  }));
})();
