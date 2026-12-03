(() => {
  "use strict";

  window.KineticCentrifuge.register("config", Object.freeze({
    canvas: Object.freeze({ width: 960, height: 540, pixelRatioLimit: 2 }),
    world: Object.freeze({ height: 540, topBoundary: 0, fallResetY: 780 }),
    physics: Object.freeze({
      gravity: 1800,
      groundAcceleration: 2100,
      airAcceleration: 1250,
      groundFriction: 1500,
      airFriction: 260,
      maxSpeed: 430,
      maxFallSpeed: 1200,
      jumpVelocity: -690,
      jumpBufferTime: 0.12,
      coyoteTime: 0.1,
      landingAnimationTime: 0.12,
      momentumDecay: 260
    }),
    player: Object.freeze({ width: 28, height: 48 }),
    centrifuge: Object.freeze({
      interactionRadius: 92,
      chargeRate: 0.8,
      launchCooldown: 0.55,
      launchSpeedX: 430,
      launchSpeedXBonus: 470,
      launchSpeedY: 470,
      launchSpeedYBonus: 490,
      maxAngularSpeed: 6.5,
      minOperatingSpeed: 1.2,
      inertia: 1.4,
      driveTorque: 8.5,
      windTorque: 2.8,
      angularFriction: 1.2,
      maxAngularAcceleration: 8,
      windMomentumGain: 0.8,
      windMomentumDecay: 0.35,
      playerMomentumDecay: 1.2,
      maxWindMomentum: 1,
      alignmentTargetPhase: 1.05,
      alignmentControlRate: 1.5,
      alignmentTolerance: 0.28,
      drumRotationThreshold: 0.08,
      stopSpeed: 0.08,
      lullStallSpeed: 0.7,
      lullStallDuration: 2.5,
      lullStallRecoveryRate: 2.5,
      chargeDecay: 0.8,
      minimumSeparationPower: 0.55,
      minimumCentrifugalForce: 8
    }),
    wind: Object.freeze({
      baseStrength: 0.42,
      gustIntensity: 0.34,
      gustPeriod: 7.5,
      directionPeriod: 12,
      directionTransitionDuration: 2,
      phaseOffset: 0,
      environmentalTorque: 2.8,
      momentumGainScale: 0.5,
      lullFirstDelay: 20,
      lullInterval: 30,
      lullDuration: 10,
      lullWarningDuration: 5,
      lullIntensity: 0.78,
      lullFadeDuration: 0.8,
      particleCount: 24
    }),
    gearTrain: Object.freeze({
      minimumRingSpeed: 0.12,
      gearInertia: 0.5,
      ringInertia: 1,
      gearFriction: 0.18,
      ringFriction: 0.12,
      maximumGearTorque: 42,
      maximumRingTorque: 48,
      maximumSourceLoadTorque: 4.2,
      maximumAngularAcceleration: 20,
      maximumAngularSpeed: 12,
      synchronizationSpeedTolerance: 0.35,
      synchronizationPhaseTolerance: 0.35,
      couplingStiffness: 30,
      phaseStiffness: 1.8
    }),
    oreTypes: Object.freeze({
      quartz: Object.freeze({
        label: "Quartz",
        symbol: "QZ",
        density: 1.35,
        color: "#70d9c2",
        highlight: "#dcfff5",
        shape: "gem"
      }),
      copper: Object.freeze({
        label: "Copper",
        symbol: "Cu",
        density: 2.15,
        color: "#df8957",
        highlight: "#ffe0b0",
        shape: "hex"
      }),
      iron: Object.freeze({
        label: "Iron",
        symbol: "Fe",
        density: 2.8,
        color: "#b1b8cf",
        highlight: "#f0f3ff",
        shape: "rough"
      })
    }),
    oreDestinations: Object.freeze([
      Object.freeze({ id: "light", label: "LIGHT", symbol: "L", minDensity: 0, maxDensity: 1.7, color: "#70d9c2" }),
      Object.freeze({ id: "medium", label: "MEDIUM", symbol: "M", minDensity: 1.7, maxDensity: 2.5, color: "#df8957" }),
      Object.freeze({ id: "heavy", label: "HEAVY", symbol: "H", minDensity: 2.5, maxDensity: null, color: "#b1b8cf" })
    ])
  }));
})();
