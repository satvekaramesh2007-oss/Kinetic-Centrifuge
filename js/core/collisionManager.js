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
      const collisions = {
        grounded: false,
        hitCeiling: false,
        hitWallLeft: false,
        hitWallRight: false
      };
      const horizontalDelta = velocity.x * deltaTime;
      const desiredX = body.x + horizontalDelta;
      let nextX = desiredX;

      for (const solid of solids) {
        const overlapsVertically = body.y < solid.y + solid.height &&
          body.y + body.height > solid.y;
        if (!overlapsVertically || horizontalDelta === 0) {
          continue;
        }

        const candidate = { ...body, x: nextX };
        if (horizontalDelta > 0 &&
            body.x + body.width <= solid.x &&
            desiredX + body.width > solid.x) {
          nextX = Math.min(nextX, solid.x - body.width);
          collisions.hitWallRight = true;
        } else if (horizontalDelta < 0 &&
            body.x >= solid.x + solid.width &&
            desiredX < solid.x + solid.width) {
          nextX = Math.max(nextX, solid.x + solid.width);
          collisions.hitWallLeft = true;
        } else if (this.overlaps(candidate, solid)) {
          if (horizontalDelta > 0) {
            nextX = Math.min(nextX, solid.x - body.width);
            collisions.hitWallRight = true;
          } else {
            nextX = Math.max(nextX, solid.x + solid.width);
            collisions.hitWallLeft = true;
          }
        }
      }
      body.x = nextX;
      if (collisions.hitWallLeft || collisions.hitWallRight) {
        velocity.x = 0;
      }

      const verticalDelta = velocity.y * deltaTime;
      const desiredY = body.y + verticalDelta;
      let nextY = desiredY;
      for (const solid of solids) {
        const overlapsHorizontally = body.x < solid.x + solid.width &&
          body.x + body.width > solid.x;
        if (!overlapsHorizontally || verticalDelta === 0) {
          continue;
        }

        const candidate = { ...body, y: nextY };
        if (verticalDelta > 0 &&
            body.y + body.height <= solid.y &&
            desiredY + body.height > solid.y) {
          nextY = Math.min(nextY, solid.y - body.height);
          collisions.grounded = true;
        } else if (verticalDelta < 0 &&
            body.y >= solid.y + solid.height &&
            desiredY < solid.y + solid.height) {
          nextY = Math.max(nextY, solid.y + solid.height);
          collisions.hitCeiling = true;
        } else if (this.overlaps(candidate, solid)) {
          if (verticalDelta > 0) {
            nextY = Math.min(nextY, solid.y - body.height);
            collisions.grounded = true;
          } else {
            nextY = Math.max(nextY, solid.y + solid.height);
            collisions.hitCeiling = true;
          }
        }
      }
      body.y = nextY;
      if (collisions.grounded || collisions.hitCeiling) {
        velocity.y = 0;
      }
      return collisions;
    }

    sweptOverlaps(previous, current, target) {
      if (this.overlaps(current, target) || this.overlaps(previous, target)) {
        return true;
      }

      const startX = previous.x + previous.width / 2;
      const startY = previous.y + previous.height / 2;
      const endX = current.x + current.width / 2;
      const endY = current.y + current.height / 2;
      const minX = target.x - previous.width / 2;
      const maxX = target.x + target.width + previous.width / 2;
      const minY = target.y - previous.height / 2;
      const maxY = target.y + target.height + previous.height / 2;

      const axisTimes = (start, delta, min, max) => {
        if (delta === 0) {
          return start >= min && start <= max
            ? { entry: -Infinity, exit: Infinity }
            : null;
        }
        const first = (min - start) / delta;
        const second = (max - start) / delta;
        return { entry: Math.min(first, second), exit: Math.max(first, second) };
      };

      const segmentIntersects = (fromX, fromY, toX, toY) => {
        const xTimes = axisTimes(fromX, toX - fromX, minX, maxX);
        const yTimes = axisTimes(fromY, toY - fromY, minY, maxY);
        if (!xTimes || !yTimes) {
          return false;
        }
        const entry = Math.max(xTimes.entry, yTimes.entry);
        const exit = Math.min(xTimes.exit, yTimes.exit);
        return entry <= exit && exit >= 0 && entry <= 1;
      };

      return segmentIntersects(startX, startY, endX, startY) ||
        segmentIntersects(endX, startY, endX, endY);
    }
  }

  window.KineticCentrifuge.register("CollisionManager", CollisionManager);
})();
