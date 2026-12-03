(() => {
  "use strict";

  const { palette } = window.KineticCentrifuge.require("assets");

  class CollectorRing {
    constructor(options) {
      this.x = options.x;
      this.y = options.y;
      this.radius = options.radius || 42;
      this.phase = 0;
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
      context.restore();
      context.fillStyle = "#eaf4ea";
      context.font = "600 11px Segoe UI, sans-serif";
      context.textAlign = "center";
      context.fillText("COLLECTOR", x, this.y + this.radius + 19);
    }
  }

  window.KineticCentrifuge.register("CollectorRing", CollectorRing);
})();
