(() => {
  "use strict";

  const PHASE_TRANSITIONS = Object.freeze({
    menu: Object.freeze(["restarting"]),
    restarting: Object.freeze(["playing", "menu"]),
    playing: Object.freeze(["paused", "victory", "failure", "restarting", "menu"]),
    paused: Object.freeze(["playing", "restarting", "menu"]),
    victory: Object.freeze(["restarting", "menu"]),
    failure: Object.freeze(["restarting", "menu"])
  });

  class GameState {
    constructor(eventBus) {
      this.eventBus = eventBus;
      this.phase = "menu";
      this.levelIndex = 0;
      this.levelName = "";
      this.status = "Choose Play or select a level to begin.";
      this.oresCollected = 0;
      this.requiredOres = 0;
      this.cameraX = 0;
      this.time = 0;
      this.won = false;
      this.levelComplete = false;
      this.lastOutcome = null;
    }

    setPhase(phase, details = {}) {
      if (!Object.prototype.hasOwnProperty.call(PHASE_TRANSITIONS, phase)) {
        throw new RangeError(`Unknown game phase "${phase}".`);
      }
      if (phase === this.phase) {
        return false;
      }
      if (!PHASE_TRANSITIONS[this.phase].includes(phase)) {
        throw new Error(`Cannot transition game from "${this.phase}" to "${phase}".`);
      }
      this.phase = phase;
      this.eventBus.emit("game:phaseChanged", { phase, ...details });
      return true;
    }

    beginLevel(index, level) {
      this.setPhase("restarting", { index, name: level.name });
      this.levelIndex = index;
      this.levelName = level.name;
      this.oresCollected = 0;
      this.requiredOres = level.requiredOres;
      this.cameraX = 0;
      this.time = 0;
      this.won = false;
      this.levelComplete = false;
      this.lastOutcome = null;
      this.setStatus(`${level.name}: build momentum and collect ore.`);
      this.eventBus.emit("level:started", { index, name: level.name });
      this.setPhase("playing", { index, name: level.name });
    }

    pause() {
      if (!this.setPhase("paused", { index: this.levelIndex, name: this.levelName })) {
        return false;
      }
      this.setStatus("Game paused. Resume when you are ready.");
      return true;
    }

    resume() {
      if (!this.setPhase("playing", { index: this.levelIndex, name: this.levelName })) {
        return false;
      }
      this.setStatus(`${this.levelName}: build momentum and collect ore.`);
      return true;
    }

    completeLevel(isFinalLevel, statistics) {
      if (this.phase !== "playing" || !this.objectivesMet(statistics)) {
        return false;
      }
      this.levelComplete = !isFinalLevel;
      this.won = isFinalLevel;
      this.lastOutcome = { type: "victory", statistics };
      this.setPhase("victory", { index: this.levelIndex, name: this.levelName, statistics });
      this.eventBus.emit("level:completed", this.lastOutcome);
      return true;
    }

    failLevel(reason, statistics) {
      if (this.phase !== "playing" || typeof reason !== "string" || reason.length === 0) {
        return false;
      }
      this.won = false;
      this.levelComplete = false;
      this.lastOutcome = { type: "failure", reason, statistics };
      this.setPhase("failure", { index: this.levelIndex, name: this.levelName, reason, statistics });
      this.setStatus(`${this.levelName} failed: ${reason}`);
      this.eventBus.emit("level:failed", this.lastOutcome);
      return true;
    }

    enterMenu() {
      if (this.phase !== "menu") {
        this.setPhase("menu");
      }
      this.levelIndex = 0;
      this.levelName = "";
      this.oresCollected = 0;
      this.requiredOres = 0;
      this.cameraX = 0;
      this.time = 0;
      this.won = false;
      this.levelComplete = false;
      this.lastOutcome = null;
      this.setStatus("Choose Play or select a level to begin.");
    }

    objectivesMet(statistics) {
      if (!statistics ||
          !Number.isInteger(statistics.requiredOres) ||
          !Number.isInteger(statistics.collected) ||
          !Number.isInteger(statistics.delivered) ||
          !Number.isInteger(statistics.requiredTargets) ||
          statistics.requiredTargets < 0 ||
          statistics.collected < statistics.requiredOres ||
          statistics.delivered < statistics.requiredOres) {
        return false;
      }
      if (statistics.requiredTargets === 0) {
        return true;
      }
      return Array.isArray(statistics.lanes) &&
        statistics.lanes.length === statistics.requiredTargets &&
        statistics.lanes.every((lane) =>
          Number.isInteger(lane.required) &&
          Number.isInteger(lane.delivered) &&
          lane.delivered >= lane.required
        ) &&
        Number.isInteger(statistics.visitedTargets) &&
        statistics.visitedTargets >= statistics.requiredTargets;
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
