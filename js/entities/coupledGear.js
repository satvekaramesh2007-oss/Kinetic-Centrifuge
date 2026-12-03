(() => {
  "use strict";

  const Kinetic = window.KineticCentrifuge;
  const RotationalBody = Kinetic.require("RotationalBody");
  const { palette } = Kinetic.require("assets");
  const { gearTrain: config } = Kinetic.require("config");

  class CoupledGear extends RotationalBody {
    constructor(options) {
      if (typeof options.id !== "string" || !options.id) {
        throw new Error("Every coupled gear must have an ID.");
      }
      if (!Number.isInteger(options.teeth) || options.teeth < 4) {
        throw new RangeError(`Gear "${options.id}" must have at least four teeth.`);
      }

      super({
        inertia: options.inertia || config.gearInertia,
        friction: config.gearFriction,
        maximumTorque: config.maximumGearTorque,
        maximumAngularAcceleration: config.maximumAngularAcceleration,
        maximumAngularSpeed: config.maximumAngularSpeed,
        speedTolerance: config.synchronizationSpeedTolerance,
        phaseTolerance: config.synchronizationPhaseTolerance,
        couplingStiffness: config.couplingStiffness,
        phaseStiffness: config.phaseStiffness
      });
      this.id = options.id;
      this.x = options.x;
      this.y = options.y;
      this.radius = options.radius || 25;
      this.teeth = options.teeth;
      this.direction = options.direction === undefined ? 1 : options.direction;
      this.inputSource = options.inputSource || null;
      this.inputRatio = options.inputRatio === undefined ? 1 : options.inputRatio;
      this.drivenBy = options.drivenBy || null;
      this.ratio = options.ratio === undefined ? null : options.ratio;
      this.connectionType = options.connectionType || "external";
      this.phaseOffset = options.phaseOffset === undefined ? 0 : options.phaseOffset;
      this.ringConnections = options.ringConnections || [];
      this.collisionBounds = {
        x: this.x - this.radius,
        y: this.y - this.radius,
        width: this.radius * 2,
        height: this.radius * 2
      };
    }

    draw(context, cameraX) {
      const x = this.x - cameraX;
      const toothPitch = Math.PI * 2 * this.radius / this.teeth;
      const toothWidth = Math.min(8, toothPitch * 0.78);
      const toothHeight = Math.min(9, this.radius * 0.28);
      context.save();
      context.translate(x, this.y);
      context.rotate(this.rotation);
      context.fillStyle = "#344c4e";
      for (let tooth = 0; tooth < this.teeth; tooth += 1) {
        context.save();
        context.rotate(Math.PI * 2 * tooth / this.teeth);
        context.fillRect(-toothWidth / 2, -this.radius - toothHeight + 2, toothWidth, toothHeight);
        context.restore();
      }
      context.fillStyle = palette.gear;
      context.beginPath();
      context.arc(0, 0, this.radius - 4, 0, Math.PI * 2);
      context.fill();
      context.strokeStyle = "rgba(220, 233, 223, 0.55)";
      context.lineWidth = 2;
      context.beginPath();
      context.arc(0, 0, this.radius - 8, 0, Math.PI * 2);
      context.stroke();
      context.fillStyle = "#25383b";
      context.beginPath();
      context.arc(0, 0, 7, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = palette.accent;
      for (let bolt = 0; bolt < 4; bolt += 1) {
        const angle = bolt * Math.PI / 2;
        context.beginPath();
        context.arc(Math.cos(angle) * (this.radius - 11), Math.sin(angle) * (this.radius - 11), 2, 0, Math.PI * 2);
        context.fill();
      }
      if (Math.abs(this.angularVelocity) > 0.05) {
        context.strokeStyle = palette.accent;
        context.lineWidth = 2;
        context.beginPath();
        const direction = Math.sign(this.angularVelocity);
        context.arc(0, 0, this.radius - 2, -Math.PI * 0.28, Math.PI * 0.28, direction < 0);
        context.stroke();
      }
      context.restore();
    }
  }

  window.KineticCentrifuge.register("CoupledGear", CoupledGear);
})();
