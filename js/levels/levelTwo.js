(() => {
  "use strict";

  window.KineticCentrifuge.register("levelTwo", Object.freeze({
    name: "Pressure Works",
    worldWidth: 2900,
    start: Object.freeze({ x: 90, y: 430 }),
    challengeDuration: 100,
    gearSynchronization: Object.freeze({ phaseStiffness: 5.2 }),
    wind: Object.freeze({
      baseStrength: 0.34,
      gustIntensity: 0.52,
      gustPeriod: 6.2,
      directionPeriod: 9.5,
      phaseOffset: 2.1,
      lullFirstDelay: 16,
      lullInterval: 24,
      lullDuration: 9,
      lullWarningDuration: 4.5,
      lullIntensity: 0.88
    }),
    requiredOres: 5,
    lanes: Object.freeze([
      Object.freeze({
        id: "upper",
        label: "Upper pressure lane",
        top: 220,
        bottom: 390,
        tint: "rgba(109, 224, 192, 0.07)",
        color: "#6de0c0",
        requiredOres: 2,
        targetRingId: "pressure-upper-heavy-ring"
      }),
      Object.freeze({
        id: "lower",
        label: "Lower pressure lane",
        top: 390,
        bottom: 540,
        tint: "rgba(255, 197, 109, 0.055)",
        color: "#ffc56d",
        requiredOres: 3,
        targetRingId: "pressure-lower-heavy-ring"
      })
    ]),
    platforms: Object.freeze([
      { x: 0, y: 490, width: 650, height: 80 },
      { x: 720, y: 490, width: 390, height: 80 },
      { x: 1180, y: 490, width: 420, height: 80 },
      { x: 1670, y: 490, width: 430, height: 80 },
      { x: 2170, y: 490, width: 730, height: 80 },
      { x: 250, y: 380, width: 110, height: 18 },
      { x: 535, y: 380, width: 45, height: 18 },
      { x: 650, y: 368, width: 320, height: 18 },
      { x: 1030, y: 380, width: 330, height: 18 },
      { x: 1420, y: 368, width: 330, height: 18 },
      { x: 1810, y: 380, width: 330, height: 18 },
      { x: 2200, y: 368, width: 300, height: 18 },
      { x: 2560, y: 380, width: 340, height: 18 }
    ]),
    centrifuge: Object.freeze({
      x: 450,
      y: 440,
      radius: 36,
      inertia: 3.5,
      angularFriction: 0.45
    }),
    drums: Object.freeze([
      { x: 670, y: 450, width: 76, height: 40, density: 1.8 },
      { x: 1120, y: 450, width: 76, height: 40, density: 2.7 },
      { x: 1680, y: 450, width: 76, height: 40, density: 3.4 },
      { x: 2280, y: 450, width: 76, height: 40, density: 4.1 }
    ]),
    ores: Object.freeze([
      { id: "pressure-upper-quartz-a", laneId: "upper", type: "quartz", density: 1.4, x: 820, y: 335, value: 1, phase: 0.5 },
      { id: "pressure-upper-copper-a", laneId: "upper", type: "copper", density: 2.15, x: 950, y: 325, value: 1, phase: 1.5 },
      { id: "pressure-upper-iron-b", laneId: "upper", type: "iron", density: 3.25, x: 1470, y: 335, value: 1, phase: 2.5 },
      { id: "pressure-upper-copper-b", laneId: "upper", type: "copper", density: 2.45, x: 1600, y: 325, value: 1, phase: 0.9 },
      { id: "pressure-upper-quartz-c", laneId: "upper", type: "quartz", density: 1.62, x: 2070, y: 335, value: 1, phase: 1.1 },
      { id: "pressure-upper-iron-c", laneId: "upper", type: "iron", density: 3.85, x: 2200, y: 325, value: 1, phase: 2.1 },
      { id: "pressure-lower-quartz-a", laneId: "lower", type: "quartz", density: 1.55, x: 820, y: 435, value: 1, phase: 0.8 },
      { id: "pressure-lower-copper-a", laneId: "lower", type: "copper", density: 2.35, x: 950, y: 435, value: 1, phase: 1.8 },
      { id: "pressure-lower-iron-b", laneId: "lower", type: "iron", density: 2.9, x: 1470, y: 435, value: 1, phase: 2.8 },
      { id: "pressure-lower-iron-b2", laneId: "lower", type: "iron", density: 3.75, x: 1600, y: 435, value: 1, phase: 0.6 },
      { id: "pressure-lower-quartz-c", laneId: "lower", type: "quartz", density: 1.25, x: 2070, y: 435, value: 1, phase: 1.3 },
      { id: "pressure-lower-copper-c", laneId: "lower", type: "copper", density: 2.45, x: 2200, y: 435, value: 1, phase: 2.3 }
    ]),
    rings: Object.freeze([
      { id: "pressure-upper-light-ring", laneId: "upper", laneLabel: "UPPER", destinationId: "light", x: 2500, y: 330, radius: 32, capacity: 2 },
      { id: "pressure-upper-medium-ring", laneId: "upper", laneLabel: "UPPER", destinationId: "medium", x: 2610, y: 330, radius: 32, capacity: 2 },
      { id: "pressure-upper-heavy-ring", laneId: "upper", laneLabel: "UPPER", laneTarget: true, destinationId: "heavy", x: 2720, y: 330, radius: 32, capacity: 2 },
      { id: "pressure-lower-light-ring", laneId: "lower", laneLabel: "LOWER", destinationId: "light", x: 2500, y: 451, radius: 32, capacity: 2 },
      { id: "pressure-lower-medium-ring", laneId: "lower", laneLabel: "LOWER", destinationId: "medium", x: 2610, y: 451, radius: 32, capacity: 2 },
      { id: "pressure-lower-heavy-ring", laneId: "lower", laneLabel: "LOWER", laneTarget: true, destinationId: "heavy", x: 2720, y: 451, radius: 32, capacity: 2 }
    ]),
    gears: Object.freeze([
      {
        id: "pressure-main-drive",
        x: 570,
        y: 420,
        radius: 23,
        teeth: 24,
        inputSource: "centrifuge",
        inputRatio: 1,
        direction: 1
      },
      {
        id: "pressure-main-idler",
        x: 615,
        y: 420,
        radius: 18,
        teeth: 18,
        drivenBy: "pressure-main-drive",
        connectionType: "external"
      },
      {
        id: "pressure-splitter",
        x: 720,
        y: 420,
        radius: 22,
        teeth: 22,
        drivenBy: "pressure-main-idler",
        connectionType: "belt"
      },
      {
        id: "pressure-upper-drive",
        x: 1320,
        y: 330,
        radius: 24,
        teeth: 24,
        drivenBy: "pressure-splitter",
        connectionType: "crossed-belt",
        ringConnections: [
          { ringId: "pressure-upper-light-ring", ratio: 0.62, direction: 1 }
        ]
      },
      {
        id: "pressure-lower-drive",
        x: 1320,
        y: 430,
        radius: 22,
        teeth: 22,
        drivenBy: "pressure-splitter",
        connectionType: "belt",
        ringConnections: [
          { ringId: "pressure-lower-light-ring", ratio: 0.62, direction: 1 }
        ]
      }
    ]),
    ringLinks: Object.freeze([
      {
        sourceRingId: "pressure-upper-light-ring",
        ringId: "pressure-upper-medium-ring",
        ratio: 1.05,
        connectionType: "external",
        direction: 1
      },
      {
        sourceRingId: "pressure-upper-medium-ring",
        ringId: "pressure-upper-heavy-ring",
        ratio: 0.95,
        connectionType: "external",
        direction: 1
      },
      {
        sourceRingId: "pressure-upper-heavy-ring",
        ringId: "pressure-lower-medium-ring",
        ratio: 0.88,
        connectionType: "crossed-belt",
        direction: 1
      },
      {
        sourceRingId: "pressure-lower-medium-ring",
        ringId: "pressure-lower-heavy-ring",
        ratio: 1.1,
        connectionType: "crossed-belt",
        direction: 1
      }
    ])
  }));
})();
