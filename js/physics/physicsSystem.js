(() => {
  "use strict";

  const config = window.KineticCentrifuge.require("config").physics;

  class PhysicsSystem {
    constructor(collisionManager) {
      this.collisionManager = collisionManager;
    }

    update(player, input, solids, deltaTime, worldWidth) {
      if (player.charging || player.locked) {
        return;
      }

      if (player.grounded && (input.wasPressed(" ") || input.wasPressed("arrowup") || input.wasPressed("w"))) {
        player.velocity.y = config.jumpVelocity;
        player.grounded = false;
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

      player.velocity.x = Math.max(-config.maxSpeed, Math.min(config.maxSpeed, player.velocity.x));
      player.velocity.y = Math.min(config.maxFallSpeed, player.velocity.y + config.gravity * deltaTime);
      player.grounded = false;
      const collisions = this.collisionManager.move(player, player.velocity, solids, deltaTime);
      player.grounded = collisions.grounded;
      const maxX = Math.max(0, worldWidth - player.width);
      if (player.x < 0) {
        player.x = 0;
        player.velocity.x = Math.max(0, player.velocity.x);
      } else if (player.x > maxX) {
        player.x = maxX;
        player.velocity.x = Math.min(0, player.velocity.x);
      }
    }
  }

  window.KineticCentrifuge.register("PhysicsSystem", PhysicsSystem);
})();
