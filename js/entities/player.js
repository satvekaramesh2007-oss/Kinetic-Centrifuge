(() => {
  "use strict";

  const { player: playerConfig } = window.KineticCentrifuge.require("config");
  const { palette } = window.KineticCentrifuge.require("assets");

  class Player {
    constructor(start) {
      this.width = playerConfig.width;
      this.height = playerConfig.height;
      this.reset(start);
    }

    reset(start) {
      this.x = start.x;
      this.y = start.y;
      this.velocity = { x: 0, y: 0 };
      this.grounded = false;
      this.charging = false;
      this.locked = false;
      this.launchCooldown = 0;
    }

    draw(context, cameraX) {
      const x = this.x - cameraX;
      context.fillStyle = "rgba(0, 0, 0, 0.2)";
      context.fillRect(x - 3, this.y + this.height - 2, this.width + 6, 5);
      context.fillStyle = this.charging ? palette.ore : palette.player;
      context.fillRect(x, this.y, this.width, this.height);
      context.fillStyle = palette.accent;
      context.fillRect(x + 5, this.y + 7, this.width - 10, 5);
      context.fillStyle = "#24383b";
      const facing = this.velocity.x < -5 ? -1 : 1;
      context.fillRect(x + (facing > 0 ? 18 : 6), this.y + 16, 4, 4);
      context.fillStyle = "#c5d5c9";
      context.fillRect(x + 4, this.y + this.height - 5, 7, 5);
      context.fillRect(x + this.width - 11, this.y + this.height - 5, 7, 5);
    }
  }

  window.KineticCentrifuge.register("Player", Player);
})();
