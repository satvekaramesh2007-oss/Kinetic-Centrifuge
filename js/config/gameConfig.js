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
      spinUpAcceleration: 16,
      spinDownAcceleration: 2.4,
      chargeDecay: 0.8
    })
  }));
})();
