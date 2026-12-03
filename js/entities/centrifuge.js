(() => {
  "use strict";

  const { centrifuge: config, wind: windConfig } = window.KineticCentrifuge.require("config");
  const { palette } = window.KineticCentrifuge.require("assets");

  function clamp(value, minimum, maximum) {
    return Math.max(minimum, Math.min(maximum, value));
  }

  class Centrifuge {
    constructor(options) {
      const initialAngularVelocity = options.initialAngularVelocity === undefined
        ? 0
        : options.initialAngularVelocity;
      const initialWindMomentum = options.initialWindMomentum === undefined
        ? 0
        : options.initialWindMomentum;
      const initialRotationPhase = options.initialRotationPhase === undefined
        ? 0
        : options.initialRotationPhase;
      const inertia = options.inertia === undefined ? config.inertia : options.inertia;
      const angularFriction = options.angularFriction === undefined
        ? config.angularFriction
        : options.angularFriction;
      if (!Number.isFinite(initialAngularVelocity) ||
          initialAngularVelocity < 0 ||
          initialAngularVelocity > config.maxAngularSpeed ||
          !Number.isFinite(initialWindMomentum) ||
          initialWindMomentum < 0 ||
          initialWindMomentum > config.maxWindMomentum ||
          !Number.isFinite(initialRotationPhase) ||
          !Number.isFinite(inertia) ||
          inertia <= 0 ||
          !Number.isFinite(angularFriction) ||
          angularFriction <= 0) {
        throw new RangeError("Centrifuge rotation and physical settings are invalid.");
      }
      this.x = options.x;
      this.y = options.y;
      this.radius = options.radius || 36;
      this.inertia = inertia;
      this.angularFriction = angularFriction;
      this.charge = 0;
      this.windMomentum = initialWindMomentum;
      this.playerMomentum = 0;
      this.active = false;
      this.inputEffort = 0;
      this.rotationPhase = initialRotationPhase;
      this.rotation = this.rotationPhase % (Math.PI * 2);
      this.angularVelocity = initialAngularVelocity;
      this.angularAcceleration = 0;
      this.rotationalMomentum = this.inertia * initialAngularVelocity;
      this.externalLoadTorque = 0;
      this.environmentalWindTorque = 0;
      this.alignmentTargetPhase = config.alignmentTargetPhase;
      this.alignmentTrim = 0;
      this.alignmentScore = 0;
      this.alignedDrums = 0;
      this.totalDrums = 0;
      this.alignmentValid = false;
      this.drumReadiness = [];
      this.lastSeparation = {
        quality: 0,
        rotationalSpeed: 0,
        minimumSpeedMet: false,
        alignmentValid: false,
        readyDrumDensities: []
      };
      this.stallTimer = 0;
      this.stalled = false;
      this.selected = false;
      this.hovered = false;
      this.collisionBounds = { x: this.x - 59, y: this.y + 19, width: 118, height: 32 };
    }

    get motionState() {
      if (this.stalled) {
        return "stalled";
      }
      if (this.active) {
        return "winding";
      }
      if (this.angularVelocity >= config.minOperatingSpeed) {
        return "coasting";
      }
      return this.angularVelocity > 0 ? "low-speed" : "stopped";
    }

    get minimumSpeedMet() {
      return this.angularVelocity >= config.minOperatingSpeed;
    }

    get isOperational() {
      return this.minimumSpeedMet && this.alignmentValid && !this.stalled;
    }

    canEngage(player) {
      const centerX = player.x + player.width / 2;
      const centerY = player.y + player.height / 2;
      return Math.hypot(centerX - this.x, centerY - this.y) < config.interactionRadius;
    }

    containsPoint(x, y) {
      return Math.hypot(x - this.x, y - this.y) <= this.radius + 25;
    }

    update(deltaTime, externalLoadTorque = 0, wind = null) {
      if (!Number.isFinite(externalLoadTorque) ||
          (wind !== null &&
            (!Number.isFinite(wind.strength) ||
             wind.strength < 0 ||
             wind.strength > 1 ||
             (wind.direction !== 1 && wind.direction !== -1) ||
             (wind.lull !== undefined &&
               (!Number.isFinite(wind.lull) || wind.lull < 0 || wind.lull > 1)) ||
             (wind.lullActive !== undefined && typeof wind.lullActive !== "boolean")))) {
        throw new RangeError("Centrifuge update requires a finite load and valid wind state.");
      }
      this.externalLoadTorque = externalLoadTorque;
      const effort = this.active ? clamp(this.inputEffort, 0, 1) : 0;
      const windStrength = wind ? wind.strength : 0;
      const windDirection = wind ? wind.direction : 1;
      const signedWindStrength = windStrength * windDirection;
      const favorableWind = Math.max(0, signedWindStrength);
      const opposingWind = Math.max(0, -signedWindStrength);
      const momentumGain = effort * config.windMomentumGain * (0.65 + this.playerMomentum * 0.35) +
        favorableWind * config.windMomentumGain * windConfig.momentumGainScale;
      const momentumDecay = config.windMomentumDecay * (1 - favorableWind * 0.75 + opposingWind);
      this.windMomentum = clamp(
        this.windMomentum + (momentumGain - momentumDecay) * deltaTime,
        0,
        config.maxWindMomentum
      );
      this.environmentalWindTorque = signedWindStrength * windConfig.environmentalTorque;
      if (!this.active) {
        this.charge = Math.max(0, this.charge - config.chargeDecay * deltaTime);
        this.playerMomentum = Math.max(0, this.playerMomentum - config.playerMomentumDecay * deltaTime);
      }

      const alignmentEfficiency = 0.1 + this.alignmentScore * 0.9;
      const driveTorque = effort * (config.driveTorque + this.windMomentum * config.windTorque) *
        alignmentEfficiency + this.environmentalWindTorque;
      const frictionTorque = this.angularVelocity * this.angularFriction;
      this.angularAcceleration = clamp(
        (driveTorque - frictionTorque - externalLoadTorque) / this.inertia,
        -config.maxAngularAcceleration,
        config.maxAngularAcceleration
      );
      this.angularVelocity = clamp(
        this.angularVelocity + this.angularAcceleration * deltaTime,
        0,
        config.maxAngularSpeed
      );
      if (!this.active && this.angularVelocity <= config.stopSpeed) {
        this.angularVelocity = 0;
      }
      if ((this.angularVelocity === 0 && this.angularAcceleration < 0) ||
          (this.angularVelocity === config.maxAngularSpeed && this.angularAcceleration > 0)) {
        this.angularAcceleration = 0;
      }

      const lullActive = Boolean(wind && wind.lullActive && wind.lull > 0);
      if (this.active && effort > 0) {
        this.stallTimer = Math.max(
          0,
          this.stallTimer - config.lullStallRecoveryRate * effort * deltaTime
        );
        if (this.stalled &&
            this.stallTimer <= 0 &&
            this.angularVelocity >= config.minOperatingSpeed) {
          this.stalled = false;
        }
      } else if (lullActive && this.angularVelocity <= config.lullStallSpeed) {
        this.stallTimer = Math.min(
          config.lullStallDuration,
          this.stallTimer + deltaTime * (0.5 + wind.lull * 0.5)
        );
        if (this.stallTimer >= config.lullStallDuration) {
          this.stalled = true;
        }
      } else if (!this.stalled) {
        this.stallTimer = Math.max(0, this.stallTimer - deltaTime * 0.5);
      }

      this.rotationalMomentum = this.inertia * this.angularVelocity;
      this.rotationPhase += this.angularVelocity * deltaTime;
      this.rotation = this.rotationPhase % (Math.PI * 2);
    }

    updateAlignment(drums) {
      this.totalDrums = drums.length;
      this.drumReadiness = drums.map((drum) => ({
        density: drum.density,
        aligned: drum.isAligned,
        rotating: drum.isRotating
      }));
      if (this.totalDrums === 0) {
        this.alignedDrums = 0;
        this.alignmentScore = 1;
        this.alignmentValid = true;
        return;
      }

      let totalAlignment = 0;
      this.alignedDrums = 0;
      for (const drum of drums) {
        totalAlignment += drum.alignmentScore;
        if (drum.isAligned) {
          this.alignedDrums += 1;
        }
      }
      this.alignmentScore = totalAlignment / this.totalDrums;
      this.alignmentValid = this.alignedDrums === this.totalDrums;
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
      context.fillRect(x - 52, this.y - 111, 104, 55);
      context.fillStyle = "#eef4e9";
      context.font = "600 10px Segoe UI, sans-serif";
      context.textAlign = "center";
      const stateLabel = this.motionState === "winding" && !this.minimumSpeedMet
        ? "WINDING · LOW SPEED"
        : this.motionState === "winding"
          ? "WINDING"
          : this.motionState === "coasting"
            ? "COASTING"
            : this.motionState === "low-speed"
              ? "BELOW MINIMUM"
              : this.motionState.toUpperCase();
      context.fillStyle = this.stalled ? palette.ore : "#eef4e9";
      context.fillText(stateLabel, x, this.y - 99);

      context.fillStyle = "#415858";
      context.fillRect(x - 40, this.y - 93, 80, 6);
      context.fillStyle = machineColor;
      context.fillRect(x - 40, this.y - 93, 80 * spinRatio, 6);
      context.strokeStyle = "#eef4e9";
      context.lineWidth = 1;
      const minimumSpeedX = x - 40 + 80 * config.minOperatingSpeed / config.maxAngularSpeed;
      context.beginPath();
      context.moveTo(minimumSpeedX, this.y - 96);
      context.lineTo(minimumSpeedX, this.y - 84);
      context.stroke();
      context.fillStyle = "#b7c8bf";
      context.font = "9px Segoe UI, sans-serif";
      context.fillText(`${this.angularVelocity.toFixed(2)} rad/s · ${Math.round(this.angularVelocity * 60 / (Math.PI * 2))} RPM`, x, this.y - 81);
      context.fillStyle = this.alignmentValid ? palette.accent : "#d99b6e";
      context.fillText(`DRUMS ${this.alignedDrums}/${this.totalDrums} · ${Math.round(this.alignmentScore * 100)}%`, x, this.y - 69);

      if (player.charging || ((this.canEngage(player) || highlighted) && player.launchCooldown <= 0)) {
        const prompt = player.charging
          ? "A/D ALIGN · RELEASE TO LAUNCH"
          : this.canEngage(player)
            ? "HOLD E OR CLICK"
            : this.selected
              ? "MOVE CLOSER"
              : "CLICK TO SELECT";
        context.fillStyle = this.active ? palette.ore : "#eef4e9";
        context.font = "600 9px Segoe UI, sans-serif";
        context.fillText(prompt, x, this.y - 56);
      }
    }
  }

  window.KineticCentrifuge.register("Centrifuge", Centrifuge);
})();
