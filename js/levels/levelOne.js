(() => {
  "use strict";

  window.KineticCentrifuge.register("levelOne", Object.freeze({
    name: "Crank Yard Tutorial",
    worldWidth: 960,
    start: Object.freeze({ x: 340, y: 405 }),
    wind: Object.freeze({
      baseStrength: 0.48,
      gustIntensity: 0.28,
      gustPeriod: 8.2,
      directionPeriod: 16,
      phaseOffset: 0.6,
      lullFirstDelay: 24,
      lullInterval: 32,
      lullDuration: 8.5,
      lullWarningDuration: 6,
      lullIntensity: 0.68
    }),
    requiredOres: 2,
    platforms: Object.freeze([
      { x: 0, y: 490, width: 960, height: 80 },
      { x: 55, y: 412, width: 155, height: 16 },
      { x: 200, y: 350, width: 125, height: 16 },
      { x: 320, y: 453, width: 60, height: 16 }
    ]),
    centrifuge: Object.freeze({
      x: 440,
      y: 440,
      radius: 36,
      initialAngularVelocity: 0.9,
      initialWindMomentum: 0.2
    }),
    drums: Object.freeze([
      { x: 205, y: 450, width: 76, height: 40, density: 2 },
      { x: 615, y: 450, width: 76, height: 40, density: 3 }
    ]),
    ores: Object.freeze([
      { id: "yard-quartz", type: "quartz", density: 1.35, x: 570, y: 265, value: 1, phase: 0.2 },
      { id: "yard-copper", type: "copper", density: 2.2, x: 675, y: 230, value: 1, phase: 1.4 },
      { id: "yard-iron", type: "iron", density: 2.85, x: 785, y: 225, value: 1, phase: 2.2 }
    ]),
    rings: Object.freeze([
      { id: "foundry-light-ring", destinationId: "light", x: 755, y: 451, radius: 33, capacity: 2 },
      { id: "foundry-medium-ring", destinationId: "medium", x: 840, y: 451, radius: 33, capacity: 2 },
      { id: "foundry-heavy-ring", destinationId: "heavy", x: 925, y: 451, radius: 33, capacity: 2 }
    ]),
    gears: Object.freeze([
      {
        id: "foundry-drive",
        x: 540,
        y: 422,
        radius: 24,
        teeth: 24,
        inputSource: "centrifuge",
        inputRatio: 1,
        direction: 1
      },
      {
        id: "foundry-transfer",
        x: 582,
        y: 422,
        radius: 17,
        teeth: 17,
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
