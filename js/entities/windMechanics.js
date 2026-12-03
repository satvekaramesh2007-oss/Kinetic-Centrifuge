(() => {
  "use strict";

  const { centrifuge: config } = window.KineticCentrifuge.require("config");

  class WindMechanics {
    constructor(eventBus) {
      this.eventBus = eventBus;
      this.active = false;
    }

    update(player, centrifuge, input, deltaTime, setStatus) {
      if (!this.active && input.wasPressed("e") && player.launchCooldown <= 0 && centrifuge.canEngage(player)) {
        this.active = true;
        player.charging = true;
        player.velocity.x = 0;
        player.velocity.y = 0;
        centrifuge.active = true;
        centrifuge.charge = 0;
        setStatus("Crank engaged — release E to launch!");
        this.eventBus.emit("centrifuge:engaged", centrifuge);
      }

      if (!this.active) {
        return;
      }
      if (input.isDown("e")) {
        centrifuge.charge = Math.min(1, centrifuge.charge + deltaTime * config.chargeRate);
      }
      if (input.wasReleased("e") || !input.isDown("e")) {
        const power = 0.55 + centrifuge.charge * 0.45;
        player.charging = false;
        player.velocity.x = config.launchSpeedX + power * config.launchSpeedXBonus;
        player.velocity.y = -(config.launchSpeedY + power * config.launchSpeedYBonus);
        player.grounded = false;
        player.launchCooldown = config.launchCooldown;
        centrifuge.active = false;
        this.active = false;
        setStatus("Nice launch! Carry your momentum across the gaps.");
        this.eventBus.emit("centrifuge:launched", { player, power });
      }
    }
  }

  window.KineticCentrifuge.register("WindMechanics", WindMechanics);
})();
