(() => {
  "use strict";

  const gameConfig = window.KineticCentrifuge.require("config");
  const config = gameConfig.physics;

  class PhysicsSystem {
    constructor(collisionManager) {
      this.collisionManager = collisionManager;
    }

    update(player, input, solids, deltaTime, worldWidth) {
      player.justLanded = false;
      if (player.charging || player.locked) {
        return;
      }
      player.launchClearanceTimer = Math.max(0, player.launchClearanceTimer - deltaTime);

      const wasGrounded = player.grounded;
      if (input.wasPressed(" ") || input.wasPressed("arrowup") || input.wasPressed("w")) {
        player.jumpBufferTimer = config.jumpBufferTime;
      } else {
        player.jumpBufferTimer = Math.max(0, player.jumpBufferTimer - deltaTime);
      }
      player.coyoteTimer = player.grounded
        ? config.coyoteTime
        : Math.max(0, player.coyoteTimer - deltaTime);

      if (player.jumpBufferTimer > 0 && (player.grounded || player.coyoteTimer > 0)) {
        player.velocity.y = config.jumpVelocity;
        player.grounded = false;
        player.jumpBufferTimer = 0;
        player.coyoteTimer = 0;
      }

      const left = input.isDown("a") || input.isDown("arrowleft");
      const right = input.isDown("d") || input.isDown("arrowright");
      const direction = Number(right) - Number(left);
      const acceleration = player.grounded ? config.groundAcceleration : config.airAcceleration;
      const friction = player.grounded ? config.groundFriction : config.airFriction;

      if (direction !== 0) {
        player.velocity.x += direction * acceleration * deltaTime;
      } else {
        const drag = friction * deltaTime;
        player.velocity.x = Math.abs(player.velocity.x) <= drag
          ? 0
          : player.velocity.x - Math.sign(player.velocity.x) * drag;
      }

      let speedLimit = Math.max(config.maxSpeed, player.speedLimit || config.maxSpeed);
      if (direction === 0) {
        speedLimit = Math.max(config.maxSpeed, speedLimit - config.momentumDecay * deltaTime);
      }
      if (Math.abs(player.velocity.x) <= config.maxSpeed) {
        speedLimit = config.maxSpeed;
      }
      player.speedLimit = speedLimit;
      player.velocity.x = Math.max(-player.speedLimit, Math.min(player.speedLimit, player.velocity.x));
      player.velocity.y = Math.min(config.maxFallSpeed, player.velocity.y + config.gravity * deltaTime);
      player.grounded = false;
      const horizontalVelocityBeforeCollision = player.velocity.x;
      const collisions = this.collisionManager.move(player, player.velocity, solids, deltaTime);
      player.grounded = collisions.grounded;
      player.justLanded = !wasGrounded && collisions.grounded;
      player.landingTimer = player.justLanded
        ? config.landingAnimationTime
        : Math.max(0, player.landingTimer - deltaTime);
      if (collisions.hitWallLeft || collisions.hitWallRight) {
        if (player.launchClearanceTimer > 0 && player.velocity.y < 0) {
          player.velocity.x = horizontalVelocityBeforeCollision;
        } else {
          player.speedLimit = config.maxSpeed;
        }
      }
      const maxX = Math.max(0, worldWidth - player.width);
      if (player.x < 0) {
        player.x = 0;
        player.velocity.x = Math.max(0, player.velocity.x);
        player.speedLimit = config.maxSpeed;
      } else if (player.x > maxX) {
        player.x = maxX;
        player.velocity.x = Math.min(0, player.velocity.x);
        player.speedLimit = config.maxSpeed;
      }
      if (player.y < gameConfig.world.topBoundary) {
        player.y = gameConfig.world.topBoundary;
        player.velocity.y = Math.max(0, player.velocity.y);
      }
    }
  }

  window.KineticCentrifuge.register("PhysicsSystem", PhysicsSystem);
})();
