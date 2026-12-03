(() => {
  "use strict";

  const { palette } = window.KineticCentrifuge.require("assets");

  class HUD {
    constructor(statusElement, eventBus) {
      this.statusElement = statusElement;
      this.unsubscribe = eventBus.on("status:changed", (message) => {
        this.statusElement.textContent = message;
      });
    }

    draw(context, state, player, level, width) {
      context.fillStyle = "rgba(9, 20, 24, 0.72)";
      context.fillRect(18, 18, 252, 68);
      context.textAlign = "left";
      context.fillStyle = palette.text;
      context.font = "600 13px Segoe UI, sans-serif";
      context.fillText(`LEVEL ${state.levelIndex + 1}  ·  ${level.name}`, 31, 39);
      context.fillStyle = palette.accent;
      context.fillRect(31, 51, 142 * Math.min(1, Math.abs(player.velocity.x) / 650), 8);
      context.strokeStyle = "rgba(220, 233, 223, 0.3)";
      context.strokeRect(30.5, 50.5, 143, 9);
      context.fillStyle = "#a9bfbd";
      context.font = "12px Segoe UI, sans-serif";
      context.fillText(`SPEED ${Math.round(Math.abs(player.velocity.x))} u/s`, 184, 59);
      context.fillStyle = palette.ore;
      context.fillText(`ORE ${state.oresCollected}/${state.requiredOres}`, 31, 77);

      if (state.won) {
        context.fillStyle = "rgba(8, 20, 23, 0.82)";
        context.fillRect(width / 2 - 230, 190, 460, 112);
        context.fillStyle = palette.ore;
        context.font = "700 30px Segoe UI, sans-serif";
        context.textAlign = "center";
        context.fillText("ALL LEVELS CLEARED", width / 2, 239);
        context.fillStyle = "#e2efea";
        context.font = "15px Segoe UI, sans-serif";
        context.fillText("Press R to play again", width / 2, 270);
      }
    }

    destroy() {
      this.unsubscribe();
    }
  }

  window.KineticCentrifuge.register("HUD", HUD);
})();
