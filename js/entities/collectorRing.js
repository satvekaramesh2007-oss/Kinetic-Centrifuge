(() => {
  "use strict";

  const gameConfig = window.KineticCentrifuge.require("config");
  const { palette } = window.KineticCentrifuge.require("assets");

  class CollectorRing {
    constructor(options) {
      this.x = options.x;
      this.y = options.y;
      this.radius = options.radius || 42;
      this.phase = 0;
      this.destinationCounts = Object.create(null);
      this.receivedOreIds = new Set();
      for (const destination of gameConfig.oreDestinations) {
        this.destinationCounts[destination.id] = 0;
      }
    }

    receive(ore) {
      if (!Object.prototype.hasOwnProperty.call(this.destinationCounts, ore.destinationId)) {
        throw new Error(`Collector ring cannot receive ore destination "${ore.destinationId}".`);
      }
      if (!this.receivedOreIds.has(ore.id)) {
        this.receivedOreIds.add(ore.id);
        this.destinationCounts[ore.destinationId] += 1;
      }
      return ore.destinationId;
    }

    contains(player) {
      const centerX = player.x + player.width / 2;
      const centerY = player.y + player.height / 2;
      return Math.hypot(centerX - this.x, centerY - this.y) < this.radius;
    }

    update(deltaTime) {
      this.phase += deltaTime * 2;
    }

    draw(context, cameraX) {
      const x = this.x - cameraX;
      context.save();
      context.translate(x, this.y);
      context.rotate(this.phase * 0.15);
      context.strokeStyle = palette.accent;
      context.lineWidth = 7;
      context.beginPath();
      context.arc(0, 0, this.radius - 5, 0, Math.PI * 2);
      context.stroke();
      context.strokeStyle = "rgba(255, 197, 109, 0.82)";
      context.lineWidth = 3;
      context.beginPath();
      context.arc(0, 0, this.radius + 5, -Math.PI * 0.74, Math.PI * 0.74);
      context.stroke();
      for (let index = 0; index < gameConfig.oreDestinations.length; index += 1) {
        const destination = gameConfig.oreDestinations[index];
        const start = -Math.PI / 2 + index * Math.PI * 2 / gameConfig.oreDestinations.length + 0.12;
        const end = -Math.PI / 2 + (index + 1) * Math.PI * 2 / gameConfig.oreDestinations.length - 0.12;
        context.strokeStyle = destination.color;
        context.lineWidth = 4;
        context.beginPath();
        context.arc(0, 0, this.radius - 14, start, end);
        context.stroke();
      }
      context.restore();
      context.fillStyle = "#eaf4ea";
      context.font = "600 11px Segoe UI, sans-serif";
      context.textAlign = "center";
      context.fillText("COLLECTOR", x, this.y + this.radius + 19);
      context.font = "8px Segoe UI, sans-serif";
      const legendWidth = 32 * gameConfig.oreDestinations.length;
      for (let index = 0; index < gameConfig.oreDestinations.length; index += 1) {
        const destination = gameConfig.oreDestinations[index];
        const labelX = x - legendWidth / 2 + index * 32;
        context.fillStyle = destination.color;
        context.fillRect(labelX, this.y + this.radius + 26, 4, 4);
        context.fillText(
          `${destination.symbol}:${this.destinationCounts[destination.id]}`,
          labelX + 16,
          this.y + this.radius + 33
        );
      }
    }
  }

  window.KineticCentrifuge.register("CollectorRing", CollectorRing);
})();
