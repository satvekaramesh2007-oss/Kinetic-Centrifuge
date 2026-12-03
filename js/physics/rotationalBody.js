(() => {
  "use strict";

  const TAU = Math.PI * 2;

  function clamp(value, minimum, maximum) {
    return Math.max(minimum, Math.min(maximum, value));
  }

  function wrapAngle(angle) {
    return ((angle + Math.PI) % TAU + TAU) % TAU - Math.PI;
  }

  class RotationalBody {
    constructor(options) {
      for (const property of [
        "inertia",
        "friction",
        "maximumTorque",
        "maximumAngularAcceleration",
        "maximumAngularSpeed",
        "speedTolerance",
        "phaseTolerance",
        "couplingStiffness",
        "phaseStiffness"
      ]) {
        if (!Number.isFinite(options[property]) || options[property] <= 0) {
          throw new RangeError(`Rotational body ${property} must be a positive finite number.`);
        }
      }

      this.inertia = options.inertia;
      this.friction = options.friction;
      this.maximumTorque = options.maximumTorque;
      this.maximumAngularAcceleration = options.maximumAngularAcceleration;
      this.maximumAngularSpeed = options.maximumAngularSpeed;
      this.speedTolerance = options.speedTolerance;
      this.phaseTolerance = options.phaseTolerance;
      this.couplingStiffness = options.couplingStiffness;
      this.phaseStiffness = options.phaseStiffness;
      this.rotationPhase = 0;
      this.rotation = 0;
      this.angularVelocity = 0;
      this.angularAcceleration = 0;
      this.rotationalMomentum = 0;
      this.driveTorque = 0;
      this.syncSpeedError = 0;
      this.syncPhaseError = 0;
      this.isSynchronized = false;
      this.sourceSynchronized = false;
    }

    get rpm() {
      return this.angularVelocity * 60 / TAU;
    }

    update(deltaTime, target, sourceSynchronized, driveStrength, externalLoadTorque = 0) {
      const inputs = [
        deltaTime,
        target.angularVelocity,
        target.angularAcceleration,
        target.rotationPhase,
        driveStrength,
        externalLoadTorque
      ];
      if (!inputs.every(Number.isFinite) || deltaTime < 0) {
        throw new RangeError("Rotational body update requires finite, non-negative inputs.");
      }

      const speedError = target.angularVelocity - this.angularVelocity;
      const phaseError = wrapAngle(this.rotationPhase - target.rotationPhase);
      const feedForwardTorque =
        target.angularAcceleration * this.inertia +
        target.angularVelocity * this.friction +
        externalLoadTorque;
      const feedbackTorque =
        speedError * this.couplingStiffness -
        phaseError * this.phaseStiffness;
      const torqueLimit = this.maximumTorque * clamp(driveStrength, 0, 1);
      this.driveTorque = clamp(
        feedForwardTorque + feedbackTorque,
        -torqueLimit,
        torqueLimit
      );
      this.angularAcceleration = clamp(
        (this.driveTorque - this.angularVelocity * this.friction - externalLoadTorque) / this.inertia,
        -this.maximumAngularAcceleration,
        this.maximumAngularAcceleration
      );
      this.angularVelocity = clamp(
        this.angularVelocity + this.angularAcceleration * deltaTime,
        -this.maximumAngularSpeed,
        this.maximumAngularSpeed
      );
      this.rotationPhase += this.angularVelocity * deltaTime;
      this.rotation = wrapAngle(this.rotationPhase);
      this.rotationalMomentum = this.inertia * this.angularVelocity;
      this.syncSpeedError = target.angularVelocity - this.angularVelocity;
      this.syncPhaseError = wrapAngle(this.rotationPhase - target.rotationPhase);
      this.sourceSynchronized = sourceSynchronized;
      this.isSynchronized = sourceSynchronized &&
        Math.abs(this.syncSpeedError) <= this.speedTolerance &&
        Math.abs(this.syncPhaseError) <= this.phaseTolerance;
    }
  }

  window.KineticCentrifuge.register("RotationalBody", RotationalBody);
})();
