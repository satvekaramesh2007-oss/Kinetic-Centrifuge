(() => {
  "use strict";

  const { centrifuge: config } = window.KineticCentrifuge.require("config");
  const { palette } = window.KineticCentrifuge.require("assets");

  class Centrifuge {
    constructor(options) {
      this.x = options.x;
      this.y = options.y;
      this.radius = options.radius || 36;
      this.charge = 0;
      this.active = false;
      this.rotation = 0;
    }

    canEngage(player) {
      const centerX = player.x + player.width / 2;
      const centerY = player.y + player.height / 2;
      return Math.hypot(centerX - this.x, centerY - this.y) < config.interactionRadius;
    }

    update(deltaTime) {
      this.rotation += deltaTime * (this.active ? 4 + this.charge * 9 : 0.55);
    }

    draw(context, cameraX, player) {
      const x = this.x - cameraX;
      context.fillStyle = "#354a4c";
      context.fillRect(x - 52, this.y + 20, 104, 30);
      context.fillStyle = "#91a89f";
      context.fillRect(x - 42, this.y + 28, 84, 7);
      context.save();
      context.translate(x, this.y);
      context.rotate(this.rotation);
      context.strokeStyle = this.active ? palette.ore : palette.crank;
      context.lineWidth = 9;
      context.lineCap = "round";
      context.beginPath();
      context.moveTo(-26, 0);
      context.lineTo(26, 0);
      context.stroke();
      context.fillStyle = "#f4d293";
      context.beginPath();
      context.arc(29, 0, 8, 0, Math.PI * 2);
      context.fill();
      context.restore();
      context.fillStyle = "#e7bb72";
      context.beginPath();
      context.arc(x, this.y, 13, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = "#293d40";
      context.beginPath();
      context.arc(x, this.y, 5, 0, Math.PI * 2);
      context.fill();

      if (player.charging || (this.canEngage(player) && player.launchCooldown <= 0)) {
        context.fillStyle = "rgba(8, 20, 23, 0.72)";
        context.fillRect(x - 42, this.y - 75, 84, 10);
        context.fillStyle = palette.ore;
        context.fillRect(x - 40, this.y - 73, player.charging ? 80 * this.charge : 80, 6);
        context.fillStyle = "#eef4e9";
        context.font = "600 12px Segoe UI, sans-serif";
        context.textAlign = "center";
        context.fillText(player.charging ? "WINDING" : "HOLD E", x, this.y - 88);
      }
    }
  }

  window.KineticCentrifuge.register("Centrifuge", Centrifuge);
})();
