(() => {
  "use strict";

  const Kinetic = window.KineticCentrifuge;
  const gameConfig = Kinetic.require("config");
  const RotationalBody = Kinetic.require("RotationalBody");

  class CollectorRing extends RotationalBody {
    constructor(options) {
      const destination = gameConfig.oreDestinations.find((item) => item.id === options.destinationId);
      if (!destination) {
        throw new Error(`Collector ring "${options.id}" has an unknown destination.`);
      }
      if (!Number.isInteger(options.capacity) || options.capacity <= 0) {
        throw new RangeError(`Collector ring "${options.id}" must have a positive integer capacity.`);
      }

      const gearConfig = gameConfig.gearTrain;
      super({
        inertia: options.inertia || gearConfig.ringInertia,
        friction: gearConfig.ringFriction,
        maximumTorque: gearConfig.maximumRingTorque,
        maximumAngularAcceleration: gearConfig.maximumAngularAcceleration,
        maximumAngularSpeed: gearConfig.maximumAngularSpeed,
        speedTolerance: gearConfig.synchronizationSpeedTolerance,
        phaseTolerance: gearConfig.synchronizationPhaseTolerance,
        couplingStiffness: gearConfig.couplingStiffness,
        phaseStiffness: gearConfig.phaseStiffness
      });
      this.id = options.id;
      this.laneId = options.laneId || null;
      this.laneLabel = options.laneLabel || null;
      this.laneTarget = options.laneTarget === true;
      this.destinationId = destination.id;
      this.destinationLabel = destination.label;
      this.destinationColor = destination.color;
      this.x = options.x;
      this.y = options.y;
      this.radius = options.radius || 42;
      this.capacity = options.capacity;
      this.count = 0;
      this.receivedOreIds = new Set();
      this.feedback = null;
      this.feedbackTimer = 0;
      this.networkSynchronized = false;
    }

    receive(ore) {
      let reason = "accepted";
      if (this.receivedOreIds.has(ore.id)) {
        reason = "duplicate";
      } else if (ore.laneId !== this.laneId) {
        reason = "wrong-lane";
      } else if (ore.destinationId !== this.destinationId) {
        reason = "wrong-destination";
      } else if (!ore.separated) {
        reason = "not-separated";
      } else if (this.count >= this.capacity) {
        reason = "capacity";
      } else if (Math.abs(this.angularVelocity) < gameConfig.gearTrain.minimumRingSpeed) {
        reason = "unpowered";
      } else if (!this.sourceSynchronized) {
        reason = "unsynchronized";
      } else if (!this.isSynchronized) {
        reason = "misaligned";
      } else if (!this.networkSynchronized) {
        reason = "unsynchronized";
      }

      this.feedback = reason;
      this.feedbackTimer = 1.1;
      if (reason !== "accepted") {
        return {
          accepted: false,
          reason,
          ringId: this.id,
          destinationId: this.destinationId,
          count: this.count,
          capacity: this.capacity
        };
      }

      this.receivedOreIds.add(ore.id);
      this.count += 1;
      return {
        accepted: true,
        reason,
        ringId: this.id,
        destinationId: this.destinationId,
        count: this.count,
        capacity: this.capacity
      };
    }

    intersectsOre(ore, previousPosition) {
      const previous = previousPosition || { x: ore.x, y: ore.y };
      const segmentX = ore.x - previous.x;
      const segmentY = ore.y - previous.y;
      const segmentLengthSquared = segmentX * segmentX + segmentY * segmentY;
      const projection = segmentLengthSquared === 0
        ? 0
        : Math.max(0, Math.min(
          1,
          ((this.x - previous.x) * segmentX + (this.y - previous.y) * segmentY) /
            segmentLengthSquared
        ));
      const nearestX = previous.x + segmentX * projection;
      const nearestY = previous.y + segmentY * projection;
      return Math.hypot(this.x - nearestX, this.y - nearestY) <= this.radius + ore.radius;
    }

    contains(player) {
      const centerX = player.x + player.width / 2;
      const centerY = player.y + player.height / 2;
      return Math.hypot(centerX - this.x, centerY - this.y) < this.radius;
    }

    update(deltaTime, target, sourceSynchronized, driveStrength) {
      super.update(deltaTime, target, sourceSynchronized, driveStrength);
      this.feedbackTimer = Math.max(0, this.feedbackTimer - deltaTime);
      if (this.feedbackTimer === 0) {
        this.feedback = null;
      }
    }

    draw(context, cameraX) {
      const x = this.x - cameraX;
      const rejected = this.feedback && this.feedback !== "accepted";
      const activeColor = rejected
        ? "#ff655c"
        : this.feedback === "accepted"
          ? "#f5e1a4"
          : this.networkSynchronized && this.isSynchronized
            ? "#70d9c2"
            : this.destinationColor;
      context.save();
      context.translate(x, this.y);
      context.rotate(this.rotation);
      context.strokeStyle = `${this.destinationColor}88`;
      context.lineWidth = 7;
      context.beginPath();
      context.arc(0, 0, this.radius - 5, 0, Math.PI * 2);
      context.stroke();
      context.strokeStyle = activeColor;
      context.lineWidth = 4;
      context.beginPath();
      context.arc(0, 0, this.radius + 3, -Math.PI * 0.78, Math.PI * 0.78);
      context.stroke();
      context.strokeStyle = `${this.destinationColor}cc`;
      context.lineWidth = 3;
      context.beginPath();
      context.arc(0, 0, this.radius - 14, -Math.PI * 0.72, Math.PI * 0.72);
      context.stroke();
      context.restore();

      context.fillStyle = rejected ? "#ff9c8b" : "#eaf4ea";
      context.font = "600 9px Segoe UI, sans-serif";
      context.textAlign = "center";
      if (this.laneLabel) {
        context.fillStyle = this.destinationColor;
        context.fillText(
          `${this.laneLabel} ${this.laneTarget ? "TARGET" : "LANE"}`,
          x,
          this.y - this.radius - 19
        );
      }
      context.fillText(
        this.feedback === "accepted"
          ? "ACCEPTED"
          : this.feedback === "wrong-lane"
            ? "WRONG LANE"
          : this.feedback === "wrong-destination"
            ? "WRONG ORE"
            : this.feedback === "capacity"
              ? "RING FULL"
              : this.feedback === "duplicate"
                ? "DUPLICATE"
                : this.feedback === "not-separated"
                  ? "NO SEPARATION"
                    : this.feedback === "unpowered"
                      ? "NO GEAR POWER"
                      : this.feedback === "unsynchronized"
                        ? "GEARS UNSYNCED"
                        : this.feedback === "misaligned"
                          ? "RING MISALIGNED"
                          : this.networkSynchronized && this.isSynchronized
                            ? "SYNCHRONIZED"
                            : Math.abs(this.angularVelocity) > 0.05
                              ? "ALIGNING"
                              : "IDLE",
        x,
        this.y - this.radius - 7
      );
      context.fillStyle = this.destinationColor;
      context.fillText(
        `${this.destinationLabel} ${this.count}/${this.capacity} · ${Math.round(this.angularVelocity * 60 / (Math.PI * 2))} RPM`,
        x,
        this.y + this.radius + 17
      );
    }
  }

  window.KineticCentrifuge.register("CollectorRing", CollectorRing);
})();
