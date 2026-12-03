(() => {
  "use strict";

  const { centrifuge: config, physics: physicsConfig } = window.KineticCentrifuge.require("config");

  class WindMechanics {
    constructor(eventBus) {
      this.eventBus = eventBus;
      this.active = false;
      this.control = null;
      this.cancelledTimer = 0;
    }

    update(player, centrifuge, input, deltaTime, setStatus, cameraX) {
      this.cancelledTimer = Math.max(0, this.cancelledTimer - deltaTime);
      if (this.active && input.wasCancelled()) {
        this.active = false;
        this.control = null;
        this.cancelledTimer = 1.2;
        player.charging = false;
        centrifuge.active = false;
        centrifuge.inputEffort = 0;
        setStatus("Centrifuge winding cancelled.");
        this.eventBus.emit("centrifuge:cancelled", centrifuge);
        return;
      }

      const pointer = input.pointerWorldPosition(cameraX);
      centrifuge.hovered = Boolean(pointer && centrifuge.containsPoint(pointer.x, pointer.y));
      const clickedCentrifuge = Boolean(
        input.wasPointerPressed() &&
        pointer &&
        centrifuge.containsPoint(pointer.x, pointer.y)
      );

      if (input.wasPointerPressed()) {
        centrifuge.selected = clickedCentrifuge;
      }

      if (!this.active && (input.wasPressed("e") || clickedCentrifuge)) {
        if (player.launchCooldown > 0) {
          setStatus("The centrifuge is recharging.");
        } else if (!centrifuge.canEngage(player)) {
          if (clickedCentrifuge) {
            centrifuge.selected = true;
            setStatus("Centrifuge selected — move closer to operate it.");
          }
        } else {
          const wasStalled = centrifuge.stalled;
          this.active = true;
          this.control = clickedCentrifuge ? "pointer" : "keyboard";
          player.charging = true;
          centrifuge.playerMomentum = Math.min(1, Math.abs(player.velocity.x) / physicsConfig.maxSpeed);
          if (!wasStalled) {
            centrifuge.stallTimer = 0;
          }
          centrifuge.stalled = wasStalled;
          player.velocity.x = 0;
          player.velocity.y = 0;
          player.speedLimit = physicsConfig.maxSpeed;
          centrifuge.active = true;
          centrifuge.selected = true;
          centrifuge.charge = 0;
          setStatus(wasStalled
            ? "Crank engaged — keep winding; use A/D to align if needed."
            : this.control === "pointer"
              ? "Crank engaged — A/D align drums; release to launch!"
              : "Crank engaged — A/D align drums; release E to launch!");
          this.eventBus.emit("centrifuge:engaged", centrifuge);
        }
      }

      if (!this.active) {
        return;
      }

      const isHoldingControl = this.control === "pointer" ? input.pointerDown : input.isDown("e");
      centrifuge.inputEffort = isHoldingControl ? 1 : 0;
      if (isHoldingControl) {
        centrifuge.charge = Math.min(1, centrifuge.charge + deltaTime * config.chargeRate);
        const alignDirection = Number(input.isDown("d") || input.isDown("arrowright")) -
          Number(input.isDown("a") || input.isDown("arrowleft"));
        centrifuge.alignmentTrim = Math.max(
          -Math.PI,
          Math.min(Math.PI, centrifuge.alignmentTrim + alignDirection * config.alignmentControlRate * deltaTime)
        );
      }
      if (!isHoldingControl ||
          (this.control === "pointer" && input.wasPointerReleased()) ||
          (this.control === "keyboard" && input.wasReleased("e"))) {
        centrifuge.inputEffort = 0;
        const speedFactor = Math.max(0, Math.min(
          1,
          (centrifuge.angularVelocity - config.minOperatingSpeed) /
            (config.maxAngularSpeed - config.minOperatingSpeed)
        ));
        const windFactor = centrifuge.windMomentum / config.maxWindMomentum;
        const rawPower = 0.18 +
          centrifuge.charge * 0.28 +
          windFactor * 0.18 +
          speedFactor * 0.25 +
          centrifuge.playerMomentum * 0.11;
        const alignmentFactor = 0.55 + centrifuge.alignmentScore * 0.45;
        const speedFactorPenalty = centrifuge.minimumSpeedMet ? 1 : 0.6;
        const stallPenalty = centrifuge.stalled ? 0.35 : 1;
        const power = Math.max(0.1, Math.min(1, rawPower * alignmentFactor * speedFactorPenalty * stallPenalty));
        centrifuge.lastSeparation = {
          quality: power,
          rotationalSpeed: centrifuge.angularVelocity,
          windMomentum: centrifuge.windMomentum,
          minimumSpeedMet: centrifuge.minimumSpeedMet,
          alignmentValid: centrifuge.alignmentValid,
          alignmentScore: centrifuge.alignmentScore,
          readyDrumDensities: centrifuge.drumReadiness
            .filter((drum) => drum.aligned && drum.rotating)
            .map((drum) => drum.density)
        };
        player.charging = false;
        player.velocity.x = config.launchSpeedX + power * config.launchSpeedXBonus;
        player.velocity.y = -(config.launchSpeedY + power * config.launchSpeedYBonus);
        player.speedLimit = Math.max(physicsConfig.maxSpeed, Math.abs(player.velocity.x));
        player.grounded = false;
        player.launchClearanceTimer = 0.12;
        player.launchCooldown = config.launchCooldown;
        centrifuge.active = false;
        this.active = false;
        this.control = null;
        const message = centrifuge.stalled
          ? "Centrifuge stalled — launch power reduced; align the drums while winding."
          : !centrifuge.minimumSpeedMet
            ? "Low spin speed — keep winding longer for a stronger launch."
            : !centrifuge.alignmentValid
              ? `Drums misaligned (${centrifuge.alignedDrums}/${centrifuge.totalDrums}) — launch power reduced.`
              : "Nice launch! Carry your momentum across the gaps.";
        setStatus(message);
        this.eventBus.emit("centrifuge:launched", { player, power });
      }
    }
  }

  window.KineticCentrifuge.register("WindMechanics", WindMechanics);
})();
