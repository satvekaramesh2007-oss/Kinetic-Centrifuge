(() => {
  "use strict";

  class GameState {
    constructor(eventBus) {
      this.eventBus = eventBus;
      this.levelIndex = 0;
      this.levelName = "";
      this.status = "Find the crank and build momentum.";
      this.oresCollected = 0;
      this.requiredOres = 0;
      this.cameraX = 0;
      this.time = 0;
      this.won = false;
      this.levelComplete = false;
    }

    beginLevel(index, level) {
      this.levelIndex = index;
      this.levelName = level.name;
      this.oresCollected = 0;
      this.requiredOres = level.requiredOres;
      this.cameraX = 0;
      this.won = false;
      this.levelComplete = false;
      this.setStatus(`${level.name}: build momentum and collect ore.`);
      this.eventBus.emit("level:started", { index, name: level.name });
    }

    setStatus(message) {
      if (this.status === message) {
        return;
      }
      this.status = message;
      this.eventBus.emit("status:changed", message);
    }

    collectOre(ore) {
      this.oresCollected += 1;
      this.eventBus.emit("ore:countChanged", {
        ore,
        count: this.oresCollected,
        required: this.requiredOres
      });
    }
  }

  window.KineticCentrifuge.register("GameState", GameState);
})();
