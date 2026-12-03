(() => {
  "use strict";

  const { centrifuge: config } = window.KineticCentrifuge.require("config");
  const { palette } = window.KineticCentrifuge.require("assets");

  class DensityDrum {
    constructor(options) {
      this.x = options.x;
      this.y = options.y;
      this.width = options.width || 76;
      this.height = options.height || 40;
      this.density = options.density || 1;
      this.rotation = 0;
      this.alignmentError = 0;
      this.alignmentScore = 0;
      this.isAligned = false;
      this.isRotating = false;
      this.bounds = { x: this.x, y: this.y, width: this.width, height: this.height };
    }

    update(deltaTime, centrifuge) {
      const gearRatio = 1 / Math.sqrt(this.density);
      this.rotation = (this.rotation + centrifuge.angularVelocity * deltaTime * gearRatio) % (Math.PI * 2);
      const target = (
        centrifuge.rotationPhase +
        centrifuge.alignmentTargetPhase -
        centrifuge.alignmentTrim
      ) * gearRatio;
      this.alignmentError = Math.atan2(Math.sin(target - this.rotation), Math.cos(target - this.rotation));
      this.alignmentScore = Math.max(0, 1 - Math.abs(this.alignmentError) / Math.PI);
      this.isAligned = Math.abs(this.alignmentError) <= config.alignmentTolerance;
      this.isRotating = centrifuge.angularVelocity * gearRatio >= config.drumRotationThreshold;
    }

    draw(context, cameraX) {
      const x = this.x - cameraX;
      const centerY = this.y + this.height / 2;
      context.fillStyle = "#354a4c";
      context.fillRect(x - 3, this.y + 7, this.width + 6, this.height - 7);
      context.fillStyle = palette.drum;
      context.beginPath();
      context.ellipse(x + this.width / 2, this.y + 8, this.width / 2, 9, 0, Math.PI, 0);
      context.lineTo(x + this.width, this.y + this.height - 8);
      context.ellipse(x + this.width / 2, this.y + this.height - 8, this.width / 2, 9, 0, 0, Math.PI);
      context.closePath();
      context.fill();
      context.strokeStyle = "rgba(220, 233, 223, 0.48)";
      context.lineWidth = 2;
      context.beginPath();
      context.ellipse(x + this.width / 2, this.y + 8, this.width / 2, 9, 0, 0, Math.PI * 2);
      context.stroke();

      context.strokeStyle = "#6b817c";
      context.lineWidth = 2;
      for (const axleX of [x + 7, x + this.width - 7]) {
        context.beginPath();
        context.ellipse(axleX, centerY, 5, 10, 0, 0, Math.PI * 2);
        context.stroke();
        context.fillStyle = "#273b3e";
        context.beginPath();
        context.arc(axleX, centerY, 3, 0, Math.PI * 2);
        context.fill();
      }

      context.fillStyle = "#263b3d";
      context.fillRect(x + 12, centerY - 2, this.width - 24, 4);
      context.save();
      context.translate(x + this.width / 2, centerY);
      context.fillStyle = "#263b3d";
      context.beginPath();
      context.arc(0, 0, 9, 0, Math.PI * 2);
      context.fill();
      context.strokeStyle = this.isAligned ? palette.accent : "#d99b6e";
      context.lineWidth = this.isRotating ? 2 : 1;
      context.beginPath();
      context.arc(0, 0, 8, 0, Math.PI * 2);
      context.stroke();
      context.rotate(this.rotation);
      context.strokeStyle = this.isRotating ? palette.accent : "#91a89f";
      context.lineWidth = 3;
      context.beginPath();
      context.moveTo(0, -7);
      context.lineTo(0, 7);
      context.stroke();
      context.fillStyle = palette.ore;
      context.beginPath();
      context.arc(0, -7, 2, 0, Math.PI * 2);
      context.fill();
      context.restore();

      context.fillStyle = "#dce9df";
      context.font = "10px Segoe UI, sans-serif";
      context.textAlign = "center";
      context.fillText(`D${this.density}`, x + this.width / 2, centerY + 14);
    }
  }

  window.KineticCentrifuge.register("DensityDrum", DensityDrum);
})();
