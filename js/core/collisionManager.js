(() => {
  "use strict";

  class CollisionManager {
    overlaps(a, b) {
      return a.x < b.x + b.width &&
        a.x + a.width > b.x &&
        a.y < b.y + b.height &&
        a.y + a.height > b.y;
    }

    move(body, velocity, solids, deltaTime) {
      const collisions = { grounded: false };
      body.x += velocity.x * deltaTime;
      for (const solid of solids) {
        if (!this.overlaps(body, solid)) {
          continue;
        }
        if (velocity.x > 0) {
          body.x = solid.x - body.width;
        } else if (velocity.x < 0) {
          body.x = solid.x + solid.width;
        }
        velocity.x = 0;
      }

      body.y += velocity.y * deltaTime;
      for (const solid of solids) {
        if (!this.overlaps(body, solid)) {
          continue;
        }
        if (velocity.y > 0) {
          body.y = solid.y - body.height;
          collisions.grounded = true;
        } else if (velocity.y < 0) {
          body.y = solid.y + solid.height;
        }
        velocity.y = 0;
      }
      return collisions;
    }
  }

  window.KineticCentrifuge.register("CollisionManager", CollisionManager);
})();
