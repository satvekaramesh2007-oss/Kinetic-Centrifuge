(() => {
  "use strict";

  const { palette } = window.KineticCentrifuge.require("assets");

  class Ore {
    constructor(options) {
      this.x = options.x;
      this.y = options.y;
      this.radius = options.radius || 10;
      this.value = options.value || 1;
      this.collected = false;
      this.phase = options.phase || 0;
    }

    update(player, collisionManager, eventBus, deltaTime, previousBounds) {
      if (this.collected) {
        return;
      }
      this.phase += deltaTime * 2;
      const bounds = {
        x: this.x - this.radius,
        y: this.y - this.radius,
        width: this.radius * 2,
        height: this.radius * 2
      };
      const collected = collisionManager.overlaps(player, bounds) ||
        (previousBounds && collisionManager.sweptOverlaps(previousBounds, player, bounds));
      if (collected) {
        this.collected = true;
        eventBus.emit("ore:collected", { ore: this, value: this.value });
      }
    }

    draw(context, cameraX) {
      if (this.collected) {
        return;
      }
      const x = this.x - cameraX;
      const y = this.y + Math.sin(this.phase) * 4;
      context.save();
      context.translate(x, y);
      context.rotate(Math.PI / 4);
      context.fillStyle = "rgba(255, 197, 109, 0.18)";
      context.fillRect(-this.radius - 5, -this.radius - 5, (this.radius + 5) * 2, (this.radius + 5) * 2);
      context.fillStyle = palette.ore;
      context.fillRect(-this.radius, -this.radius, this.radius * 2, this.radius * 2);
      context.fillStyle = "#fff1c8";
      context.fillRect(-3, -this.radius + 2, 4, 5);
      context.restore();
    }
  }

  window.KineticCentrifuge.register("Ore", Ore);
})();
