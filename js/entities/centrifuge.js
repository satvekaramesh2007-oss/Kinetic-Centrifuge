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
      this.angularVelocity = 0;
      this.selected = false;
      this.hovered = false;
      this.collisionBounds = { x: this.x - 59, y: this.y + 19, width: 118, height: 32 };
    }

    get motionState() {
      if (this.active) {
        return "winding";
      }
      return this.angularVelocity > 0 ? "coasting" : "stopped";
    }

    canEngage(player) {
      const centerX = player.x + player.width / 2;
      const centerY = player.y + player.height / 2;
      return Math.hypot(centerX - this.x, centerY - this.y) < config.interactionRadius;
    }

    containsPoint(x, y) {
      return Math.hypot(x - this.x, y - this.y) <= this.radius + 25;
    }

    update(deltaTime) {
      const targetSpeed = this.active
        ? config.maxAngularSpeed * (0.32 + this.charge * 0.68)
        : 0;
      const acceleration = this.active ? config.spinUpAcceleration : config.spinDownAcceleration;
      const speedChange = Math.max(
        -acceleration * deltaTime,
        Math.min(acceleration * deltaTime, targetSpeed - this.angularVelocity)
      );
      this.angularVelocity = Math.max(0, this.angularVelocity + speedChange);

      if (!this.active) {
        this.charge = Math.max(0, this.charge - config.chargeDecay * deltaTime);
        if (this.angularVelocity < 0.035) {
          this.angularVelocity = 0;
          this.charge = 0;
        }
      }

      this.rotation = (this.rotation + this.angularVelocity * deltaTime) % (Math.PI * 2);
    }

    draw(context, cameraX, player) {
      const x = this.x - cameraX;
      const highlighted = this.active || this.selected || this.hovered;
      const spinRatio = Math.min(1, this.angularVelocity / config.maxAngularSpeed);
      const machineColor = this.active ? palette.ore : palette.accent;
      if (highlighted) {
        context.fillStyle = this.active ? "rgba(255, 197, 109, 0.17)" : "rgba(109, 224, 192, 0.12)";
        context.beginPath();
        context.arc(x, this.y, this.radius + 23, 0, Math.PI * 2);
        context.fill();
        context.strokeStyle = this.active ? palette.ore : palette.accent;
        context.lineWidth = 2;
        context.beginPath();
        context.arc(x, this.y, this.radius + 20, 0, Math.PI * 2);
        context.stroke();
      }

      context.fillStyle = "#263b3d";
      context.fillRect(x - 59, this.y + 19, 118, 32);
      context.fillStyle = "#627a75";
      context.fillRect(x - 54, this.y + 21, 108, 6);
      context.fillStyle = "#91a89f";
      context.fillRect(x - 43, this.y + 34, 86, 7);
      context.fillStyle = "#354a4c";
      context.fillRect(x - 37, this.y + 12, 8, 12);
      context.fillRect(x + 29, this.y + 12, 8, 12);

      context.strokeStyle = this.active ? "rgba(255, 197, 109, 0.9)" : "rgba(145, 168, 159, 0.8)";
      context.lineWidth = 3;
      context.beginPath();
      context.moveTo(x - this.radius - 11, this.y + 1);
      context.lineTo(x + this.radius + 11, this.y + 1);
      context.stroke();
      for (const side of [-1, 1]) {
        context.save();
        context.translate(x + side * (this.radius + 11), this.y);
        context.rotate(this.rotation * 0.72 * side);
        context.fillStyle = "#344c4e";
        context.fillRect(-8, -14, 16, 28);
        context.strokeStyle = "#91a89f";
        context.lineWidth = 2;
        context.strokeRect(-8, -14, 16, 28);
        context.fillStyle = machineColor;
        context.fillRect(-2, -11, 4, 22);
        context.fillStyle = "#e7bb72";
        context.beginPath();
        context.arc(0, 0, 3, 0, Math.PI * 2);
        context.fill();
        context.restore();
      }

      context.strokeStyle = "#758985";
      context.lineWidth = 2;
      context.beginPath();
      context.arc(x, this.y, this.radius + 5, 0, Math.PI * 2);
      context.stroke();

      context.save();
      context.translate(x, this.y);
      context.rotate(this.rotation);
      context.strokeStyle = this.active ? palette.ore : "#91a89f";
      context.lineWidth = 4;
      context.beginPath();
      context.arc(0, 0, this.radius - 3, 0, Math.PI * 2);
      context.stroke();
      context.strokeStyle = "#b7c8bf";
      context.lineWidth = 3;
      for (let spoke = 0; spoke < 6; spoke += 1) {
        context.rotate(Math.PI / 3);
        context.beginPath();
        context.moveTo(10, 0);
        context.lineTo(this.radius - 6, 0);
        context.stroke();
      }

      context.strokeStyle = this.active ? palette.ore : palette.crank;
      context.lineWidth = 7;
      context.lineCap = "round";
      context.beginPath();
      context.moveTo(0, 0);
      context.lineTo(this.radius * 0.72, 0);
      context.stroke();
      context.fillStyle = "#b7c8bf";
      context.beginPath();
      context.arc(this.radius * 0.72, 0, 5, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = "#f4d293";
      context.beginPath();
      context.arc(this.radius * 0.92, 0, 7, 0, Math.PI * 2);
      context.fill();
      context.restore();

      context.fillStyle = "#263b3d";
      context.beginPath();
      context.arc(x, this.y, 13, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = "#e7bb72";
      context.beginPath();
      context.arc(x, this.y, 13, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = "#293d40";
      context.beginPath();
      context.arc(x, this.y, 5, 0, Math.PI * 2);
      context.fill();

      context.fillStyle = "rgba(8, 20, 23, 0.82)";
      context.fillRect(x - 48, this.y - 105, 96, 38);
      context.fillStyle = "#eef4e9";
      context.font = "600 10px Segoe UI, sans-serif";
      context.textAlign = "center";
      const stateLabel = this.motionState === "winding"
        ? "WINDING"
        : this.motionState === "coasting"
          ? "SPINNING DOWN"
          : "STOPPED";
      context.fillText(stateLabel, x, this.y - 93);

      context.fillStyle = "#415858";
      context.fillRect(x - 40, this.y - 87, 80, 6);
      context.fillStyle = machineColor;
      context.fillRect(x - 40, this.y - 87, 80 * (this.active ? this.charge : spinRatio), 6);
      context.fillStyle = "#b7c8bf";
      context.font = "9px Segoe UI, sans-serif";
      context.fillText(`${Math.round(this.angularVelocity * 60 / (Math.PI * 2))} RPM`, x, this.y - 73);

      if (player.charging || ((this.canEngage(player) || highlighted) && player.launchCooldown <= 0)) {
        const prompt = player.charging
          ? "RELEASE TO LAUNCH"
          : this.canEngage(player)
            ? "HOLD E OR CLICK"
            : this.selected
              ? "MOVE CLOSER"
              : "CLICK TO SELECT";
        context.fillStyle = this.active ? palette.ore : "#eef4e9";
        context.font = "600 10px Segoe UI, sans-serif";
        context.fillText(prompt, x, this.y - 62);
      }
    }
  }

  window.KineticCentrifuge.register("Centrifuge", Centrifuge);
})();
