(() => {
  "use strict";

  const Kinetic = window.KineticCentrifuge;
  const Player = Kinetic.require("Player");
  const Centrifuge = Kinetic.require("Centrifuge");
  const DensityDrum = Kinetic.require("DensityDrum");
  const OreManager = Kinetic.require("OreManager");
  const CollectorRing = Kinetic.require("CollectorRing");
  const GearTrain = Kinetic.require("GearTrain");
  const WindSystem = Kinetic.require("WindSystem");
  const WindMechanics = Kinetic.require("WindMechanics");
  const TutorialGuide = Kinetic.require("TutorialGuide");
  const { world, canvas } = Kinetic.require("config");
  const assets = Kinetic.require("assets");

  class LevelScene {
    constructor(options) {
      this.level = options.level;
      this.levelIndex = options.levelIndex;
      this.state = options.state;
      this.eventBus = options.eventBus;
      this.input = options.input;
      this.physics = options.physics;
      this.collisionManager = options.collisionManager;
      this.hud = options.hud;
      this.onComplete = options.onComplete;
      this.onFailure = options.onFailure;
      this.player = new Player(this.level.start);
      this.centrifuge = new Centrifuge(this.level.centrifuge);
      this.drums = this.level.drums.map((drum) => new DensityDrum(drum));
      this.oreManager = new OreManager(this.level, this.eventBus);
      this.ores = this.oreManager.ores;
      this.rings = this.level.rings.map((ring) => new CollectorRing(ring));
      this.gearTrain = new GearTrain(
        this.level.gears,
        this.rings,
        this.level.ringLinks,
        this.level.gearSynchronization
      );
      this.gears = this.gearTrain.gears;
      this.windSystem = new WindSystem(this.level.wind);
      this.tutorialGuide = this.levelIndex === 0
        ? new TutorialGuide(this.eventBus, this.level.requiredOres)
        : null;
      if (this.tutorialGuide) {
        this.windSystem.setLullsEnabled(false);
      }
      this.windMechanics = new WindMechanics(this.eventBus);
      this.solids = [
        ...this.level.platforms,
        ...this.drums.map((drum) => drum.bounds),
        this.centrifuge.collisionBounds,
        ...this.gears.map((gear) => gear.collisionBounds)
      ];
      this.completionRequested = false;
      this.fallRequested = false;
      this.visitedLaneTargets = new Set();
      this.elapsedTime = 0;
      this.challengeTimeRemaining = Number.isFinite(this.level.challengeDuration)
        ? this.level.challengeDuration
        : null;
    }

    getRunStatistics(summary = this.oreManager.getSummary()) {
      return {
        elapsedSeconds: this.elapsedTime,
        collected: summary.collected,
        requiredOres: this.level.requiredOres,
        separated: summary.separated,
        mixed: summary.unseparated,
        delivered: summary.delivered,
        misrouted: summary.misrouted,
        visitedTargets: this.visitedLaneTargets.size,
        requiredTargets: this.level.lanes ? this.level.lanes.length : 0,
        remainingSeconds: this.challengeTimeRemaining,
        lanes: summary.lanes.map((lane) => ({
          id: lane.id,
          label: lane.label,
          required: lane.required,
          delivered: lane.delivered
        }))
      };
    }

    objectivesMet(summary) {
      if (summary.collected < this.level.requiredOres ||
          summary.delivered < this.level.requiredOres) {
        return false;
      }
      if (!this.level.lanes) {
        return true;
      }
      return summary.lanes.length === this.level.lanes.length &&
        summary.lanes.every((lane) => lane.delivered >= lane.required) &&
        this.visitedLaneTargets.size === this.level.lanes.length;
    }

    pause() {
      if (!this.windMechanics.active) {
        return;
      }
      this.windMechanics.active = false;
      this.windMechanics.control = null;
      this.player.charging = false;
      this.centrifuge.active = false;
      this.centrifuge.inputEffort = 0;
      this.centrifuge.selected = false;
    }

    failRun(reason) {
      if (this.state.phase !== "playing") {
        return false;
      }
      this.onFailure(this.levelIndex, reason, this.getRunStatistics());
      return true;
    }

    update(deltaTime) {
      if (this.state.phase !== "playing") {
        return;
      }
      this.elapsedTime += deltaTime;
      if (this.challengeTimeRemaining !== null) {
        this.challengeTimeRemaining = Math.max(0, this.challengeTimeRemaining - deltaTime);
        if (this.challengeTimeRemaining === 0) {
          this.failRun("Time expired before both lane targets were cleared.");
          return;
        }
      }

      this.windSystem.update(deltaTime);
      this.windMechanics.update(
        this.player,
        this.centrifuge,
        this.input,
        deltaTime,
        (message) => this.state.setStatus(message),
        this.state.cameraX
      );
      this.centrifuge.update(
        deltaTime,
        this.gearTrain.inputLoadTorque,
        this.windSystem.current
      );
      if (this.centrifuge.stalled && !this.state.status.startsWith("Centrifuge stalled")) {
        this.state.setStatus("Centrifuge stalled in the wind lull — hold E at the crank; use A/D to align if needed.");
      } else if (!this.centrifuge.stalled && this.state.status.startsWith("Centrifuge stalled")) {
        this.state.setStatus("Centrifuge recovered — keep winding to reach operating speed.");
      }
      this.player.launchCooldown = Math.max(0, this.player.launchCooldown - deltaTime);
      const previousPlayerBounds = {
        x: this.player.x,
        y: this.player.y,
        width: this.player.width,
        height: this.player.height
      };
      this.physics.update(
        this.player,
        this.input,
        this.solids,
        deltaTime,
        this.level.worldWidth
      );
      this.player.updateAnimation(deltaTime);

      const newlyClassifiedOres = this.oreManager.update(
        this.player,
        this.collisionManager,
        deltaTime,
        previousPlayerBounds,
        this.centrifuge,
        this.drums,
        this.rings
      );
      for (const ore of newlyClassifiedOres) {
        const status = ore.separated
          ? `${ore.label} separation started — routing to the ${ore.destinationLabel.toLowerCase()} ring.`
          : `${ore.label} held — stronger aligned spin is needed for the ${ore.destinationLabel.toLowerCase()} ring.`;
        this.state.setStatus(status);
      }
      for (const drum of this.drums) {
        drum.update(deltaTime, this.centrifuge);
      }
      this.centrifuge.updateAlignment(this.drums);
      this.gearTrain.update(deltaTime, this.centrifuge);
      for (const result of this.oreManager.updateRoutes(deltaTime, this.rings)) {
        const status = result.accepted
          ? `${result.ore.label} accepted by the ${result.ore.destinationLabel.toLowerCase()} ring (${result.count}/${result.capacity}).`
          : `${result.ore.label} rejected: ${result.reason.replace("-", " ")} at the ${result.ring.destinationLabel.toLowerCase()} ring.`;
        this.state.setStatus(status);
      }
      const summary = this.oreManager.getSummary();
      if (this.challengeTimeRemaining !== null) {
        const impossibleLane = summary.lanes.find((lane) => {
          const recoverableOres = this.ores.filter((ore) =>
            ore.laneId === lane.id &&
            (ore.state === "uncollected" || ore.state === "routing")
          ).length;
          return lane.delivered + recoverableOres < lane.required;
        });
        if (impossibleLane) {
          this.failRun(
            `${impossibleLane.label} no longer has enough ore to meet its ${impossibleLane.required}-ore quota.`
          );
          return;
        }
      }
      if (this.tutorialGuide) {
        const lullsWereEnabled = this.tutorialGuide.lullsEnabled;
        this.tutorialGuide.update({
          centrifuge: this.centrifuge,
          windMechanics: this.windMechanics,
          oreSummary: this.oreManager.getSummary(),
          collectedOres: this.state.oresCollected,
          remainingOres: this.ores.filter((ore) => ore.state === "uncollected").length,
          deltaTime
        });
        if (lullsWereEnabled !== this.tutorialGuide.lullsEnabled) {
          this.windSystem.setLullsEnabled(this.tutorialGuide.lullsEnabled);
        }
      }
      for (const ring of this.rings) {
        if (!ring.contains(this.player)) {
          continue;
        }
        const lane = this.level.lanes &&
          this.level.lanes.find((candidate) => candidate.id === ring.laneId);
        if (lane && ring.id === lane.targetRingId) {
          const laneProgress = summary.lanes.find((progress) => progress.id === lane.id);
          if (laneProgress.delivered < lane.requiredOres) {
            this.state.setStatus(
              `${lane.label} target locked — deliver ${lane.requiredOres - laneProgress.delivered} more ore first.`
            );
            continue;
          }
          this.visitedLaneTargets.add(lane.id);
        }
        if (this.state.oresCollected < this.level.requiredOres) {
          this.state.setStatus(`Collector locked — find ${this.level.requiredOres - this.state.oresCollected} more ore.`);
        } else if (summary.delivered < this.level.requiredOres) {
          this.state.setStatus(
            `Collector waiting — ${this.level.requiredOres - summary.delivered} more correctly separated ore needed.`
          );
        } else if (summary.lanes.some((laneProgress) => laneProgress.delivered < laneProgress.required)) {
          const laneProgress = summary.lanes.find((item) => item.delivered < item.required);
          this.state.setStatus(
            `${laneProgress.label}: deliver ${laneProgress.required - laneProgress.delivered} more ore to this lane.`
          );
        } else if (this.level.lanes &&
            this.level.lanes.some((candidate) => !this.visitedLaneTargets.has(candidate.id))) {
          const targetLane = this.level.lanes.find((candidate) => !this.visitedLaneTargets.has(candidate.id));
          this.state.setStatus(`Collection complete — visit the ${targetLane.label.toLowerCase()} target.`);
        } else if (!this.completionRequested) {
          this.completionRequested = true;
          if (this.tutorialGuide) {
            this.tutorialGuide.complete();
          }
          if (!this.objectivesMet(summary)) {
            this.state.setStatus("The level objectives have not all been met yet.");
            return;
          }
          const completed = this.onComplete(
            this.levelIndex,
            this.getRunStatistics(summary)
          );
          if (!completed) {
            this.state.setStatus("Victory could not be confirmed. Restart the level and try again.");
          }
          return;
        }
      }

      if (this.player.y > world.fallResetY && !this.fallRequested) {
        this.fallRequested = true;
        this.failRun("You fell out of the workshop.");
        return;
      }
      if (this.windMechanics.cancelledTimer <= 0) {
        if (!this.player.charging && this.player.launchCooldown <= 0 && this.centrifuge.canEngage(this.player)) {
          this.state.setStatus("Hold E to wind the centrifuge, release to launch.");
        } else if (!this.player.charging && this.state.status.startsWith("Hold E")) {
          this.state.setStatus(`${this.level.name}: build momentum and collect ore.`);
        }
      }

      const targetCameraX = Math.max(
        0,
        Math.min(this.level.worldWidth - canvas.width, this.player.x + this.player.width / 2 - canvas.width * 0.38)
      );
      this.state.cameraX += (targetCameraX - this.state.cameraX) * Math.min(1, deltaTime * 5);
    }

    render(context) {
      context.clearRect(0, 0, canvas.width, canvas.height);
      assets.drawBackground(context, this.state.cameraX, this.state.time, canvas.width, canvas.height);
      this.drawLaneGuides(context, canvas.width);
      this.windSystem.draw(context, canvas.width, canvas.height);

      for (const platform of this.level.platforms) {
        if (platform.x + platform.width >= this.state.cameraX && platform.x <= this.state.cameraX + canvas.width) {
          assets.drawPlatform(context, platform, this.state.cameraX);
        }
      }
      this.gearTrain.drawConnections(context, this.state.cameraX, this.centrifuge);
      for (const ring of this.rings) {
        ring.draw(context, this.state.cameraX);
      }
      for (const gear of this.gears) {
        gear.draw(context, this.state.cameraX);
      }
      for (const drum of this.drums) {
        drum.draw(context, this.state.cameraX);
      }
      this.centrifuge.draw(context, this.state.cameraX, this.player);
      for (const ore of this.ores) {
        ore.draw(context, this.state.cameraX);
      }
      this.player.draw(context, this.state.cameraX);
      this.drawTutorialHighlights(context);
      this.hud.draw(
        context,
        this.state,
        this.player,
        this.level,
        canvas.width,
        this.centrifuge,
        this.oreManager,
        this.gearTrain,
        this.windSystem,
        this.tutorialGuide,
        this.visitedLaneTargets,
        this.challengeTimeRemaining,
        this.rings
      );
    }

    drawLaneGuides(context, width) {
      if (!this.level.lanes) {
        return;
      }
      for (const lane of this.level.lanes) {
        context.fillStyle = lane.tint;
        context.fillRect(0, lane.top, width, lane.bottom - lane.top);
        if (lane.bottom < canvas.height) {
          context.strokeStyle = `${lane.color}66`;
          context.lineWidth = 1;
          context.setLineDash([10, 10]);
          context.beginPath();
          context.moveTo(0, lane.bottom);
          context.lineTo(width, lane.bottom);
          context.stroke();
        }

        const labelY = lane.top < canvas.height / 2
          ? lane.top + 70
          : lane.top + 8;
        context.fillStyle = "rgba(8, 20, 23, 0.76)";
        context.fillRect(18, labelY, 230, 23);
        context.fillStyle = lane.color;
        context.font = "700 9px Segoe UI, sans-serif";
        context.textAlign = "left";
        context.fillText(
          `${lane.label.toUpperCase()} · ${lane.requiredOres} REQUIRED`,
          28,
          labelY + 15
        );
      }
      context.setLineDash([]);
    }

    drawTutorialHighlights(context) {
      if (!this.tutorialGuide) {
        return;
      }
      const pulse = 0.55 + Math.sin(this.state.time * 4) * 0.2;
      for (const target of this.tutorialGuide.getHighlights(this)) {
        const { entity, kind } = target;
        let x = entity.x - this.state.cameraX;
        let y = entity.y;
        let radius = 30;
        if (kind === "crank") {
          radius = entity.radius + 29;
        } else if (kind === "drum") {
          x += entity.width / 2;
          y += entity.height / 2;
          radius = Math.max(entity.width, entity.height) / 2 + 12;
        } else if (kind === "ore") {
          radius = entity.radius + 13;
        } else if (kind === "ring") {
          radius = entity.radius + 12;
        }

        context.save();
        context.globalAlpha = pulse;
        context.strokeStyle = "#ffd78a";
        context.lineWidth = 3;
        context.setLineDash([7, 5]);
        context.beginPath();
        context.arc(x, y, radius, 0, Math.PI * 2);
        context.stroke();
        context.setLineDash([]);
        context.font = "700 9px Segoe UI, sans-serif";
        context.textAlign = "center";
        context.fillStyle = "#fff0c8";
        context.fillText(target.label, x, y - radius - 7);
        context.restore();
      }
    }
  }

  window.KineticCentrifuge.register("LevelScene", LevelScene);
})();
