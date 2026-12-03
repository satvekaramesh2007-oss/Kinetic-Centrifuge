(() => {
  "use strict";

  const { centrifuge: config } = window.KineticCentrifuge.require("config");

  class WindMechanics {
    constructor(eventBus) {
      this.eventBus = eventBus;
      this.active = false;
      this.control = null;
    }

    update(player, centrifuge, input, deltaTime, setStatus, cameraX) {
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
          this.active = true;
          this.control = clickedCentrifuge ? "pointer" : "keyboard";
          player.charging = true;
          player.velocity.x = 0;
          player.velocity.y = 0;
          centrifuge.active = true;
          centrifuge.selected = true;
          centrifuge.charge = 0;
          setStatus(this.control === "pointer"
            ? "Crank engaged — release the mouse to launch!"
            : "Crank engaged — release E to launch!");
          this.eventBus.emit("centrifuge:engaged", centrifuge);
        }
      }

      if (!this.active) {
        return;
      }

      const isHoldingControl = this.control === "pointer" ? input.pointerDown : input.isDown("e");
      if (isHoldingControl) {
        centrifuge.charge = Math.min(1, centrifuge.charge + deltaTime * config.chargeRate);
      }
      if (!isHoldingControl ||
          (this.control === "pointer" && input.wasPointerReleased()) ||
          (this.control === "keyboard" && input.wasReleased("e"))) {
        const power = 0.55 + centrifuge.charge * 0.45;
        player.charging = false;
        player.velocity.x = config.launchSpeedX + power * config.launchSpeedXBonus;
        player.velocity.y = -(config.launchSpeedY + power * config.launchSpeedYBonus);
        player.grounded = false;
        player.launchCooldown = config.launchCooldown;
        centrifuge.active = false;
        this.active = false;
        this.control = null;
        setStatus("Nice launch! Carry your momentum across the gaps.");
        this.eventBus.emit("centrifuge:launched", { player, power });
      }
    }
  }

  window.KineticCentrifuge.register("WindMechanics", WindMechanics);
})();
