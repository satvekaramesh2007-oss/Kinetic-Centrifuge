(() => {
  "use strict";

  const gameConfig = window.KineticCentrifuge.require("config");
  const { palette } = window.KineticCentrifuge.require("assets");

  class HUD {
    constructor(statusElement, eventBus, telemetryElements = null) {
      this.statusElement = statusElement;
      this.telemetryElements = telemetryElements;
      this.ringStatusSignature = "";
      this.lastTelemetryUpdate = -Infinity;
      this.unsubscribe = eventBus.on("status:changed", (message) => {
        this.statusElement.textContent = message;
      });
      this.unsubscribeLevel = eventBus.on("level:started", () => {
        this.lastTelemetryUpdate = -Infinity;
        this.ringStatusSignature = "";
      });
    }

    draw(
      context,
      state,
      player,
      level,
      width,
      centrifuge,
      oreManager,
      gearTrain,
      windSystem,
      tutorialGuide,
      visitedLaneTargets,
      challengeTimeRemaining,
      rings = []
    ) {
      const oreSummary = oreManager.getSummary();
      const laneProgress = oreSummary.lanes;
      const hasLanes = laneProgress.length > 0;
      const verticalOffset = hasLanes ? 26 : 0;
      this.updateTelemetry(
        state,
        player,
        level,
        centrifuge,
        oreSummary,
        gearTrain,
        windSystem,
        visitedLaneTargets,
        rings
      );
      context.fillStyle = "rgba(9, 20, 24, 0.72)";
      context.fillRect(18, 18, 350, hasLanes ? 254 : 216);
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
      context.font = "9px Segoe UI, sans-serif";
      context.fillText(
        `ORE ${oreSummary.collected}/${state.requiredOres} · SEP ${oreSummary.separated} · UNSEP ${oreSummary.unseparated} · FLIGHT ${oreSummary.routing} · BIN ${oreSummary.delivered} · ERR ${oreSummary.misrouted}`,
        31,
        77
      );
      let typeX = 31;
      for (const [type, info] of Object.entries(gameConfig.oreTypes)) {
        context.fillStyle = info.color;
        context.fillText(`${info.symbol} ${oreSummary.byType[type] || 0}`, typeX, 92);
        typeX += 58;
      }

      let destinationX = 31;
      context.fillStyle = "#b7c8bf";
      context.fillText("ROUTE", destinationX, 107);
      destinationX += 38;
      for (const destination of gameConfig.oreDestinations) {
        context.fillStyle = destination.color;
        context.fillText(
          `${destination.symbol} ${oreSummary.byDestination[destination.id] || 0}`,
          destinationX,
          107
        );
        destinationX += 51;
      }

      if (hasLanes) {
        laneProgress.forEach((lane, index) => {
          context.fillStyle = index === 0 ? "#8de1cc" : "#ffd08a";
          const targetStatus = visitedLaneTargets.has(lane.id) ? "VISITED" : "TARGET";
          context.fillText(
            `${lane.id.toUpperCase()} ${lane.collected}/${lane.required} ORE · BIN ${lane.delivered}/${lane.required} · ${targetStatus}`,
            31,
            120 + index * 13
          );
        });
      }

      if (centrifuge) {
        const rpm = Math.round(centrifuge.angularVelocity * 60 / (Math.PI * 2));
        context.fillStyle = "#b7c8bf";
        context.font = "10px Segoe UI, sans-serif";
        context.fillText(
          `SPIN ${centrifuge.angularVelocity.toFixed(2)} rad/s · ${rpm} RPM · α ${centrifuge.angularAcceleration.toFixed(2)} rad/s²`,
          31,
          122 + verticalOffset
        );
        context.fillText(
          `MOMENTUM ${centrifuge.rotationalMomentum.toFixed(2)} · WIND ${Math.round(centrifuge.windMomentum * 100)}%`,
          31,
          137 + verticalOffset
        );
        context.fillStyle = centrifuge.stalled
          ? palette.ore
          : centrifuge.isOperational
            ? palette.accent
            : "#b7c8bf";
        context.fillText(
          `DRUMS ${centrifuge.alignedDrums}/${centrifuge.totalDrums} ALIGNED · ${Math.round(centrifuge.alignmentScore * 100)}% · ${centrifuge.motionState.toUpperCase()}`,
          31,
          152 + verticalOffset
        );
        context.fillStyle = "#a9bfbd";
        context.font = "9px Segoe UI, sans-serif";
        let gearReadout = gearTrain.getReadout();
        if (hasLanes) {
          const ringById = new Map(level.rings.map((ring) => [ring.id, ring]));
          const crossLaneLinks = level.ringLinks.filter((link) =>
            ringById.get(link.sourceRingId).laneId !== ringById.get(link.ringId).laneId
          ).length;
          const linkLabel = `${crossLaneLinks} CROSS-LANE LINK${crossLaneLinks === 1 ? "" : "S"}`;
          gearReadout = `${gearTrain.isSynchronized ? "SYNC" : "ALIGNING"} · ${gearTrain.gears.length} GEARS · ${linkLabel}`;
        }
        context.fillText(`GEARS ${gearReadout}`, 31, 169 + verticalOffset);
        const remainingSeconds = Number.isFinite(challengeTimeRemaining)
          ? Math.ceil(Math.max(0, challengeTimeRemaining))
          : null;
        const transferReadout = remainingSeconds === null
          ? `TRANSFER LOAD ${gearTrain.inputLoadTorque.toFixed(2)} Nm`
          : `LOAD ${gearTrain.inputLoadTorque.toFixed(2)} Nm · ${Math.floor(remainingSeconds / 60)}:${String(remainingSeconds % 60).padStart(2, "0")} · TARGETS ${visitedLaneTargets.size}/${level.lanes.length}`;
        context.fillStyle = remainingSeconds !== null && remainingSeconds <= 20
          ? palette.ore
          : "#a9bfbd";
        context.fillText(transferReadout, 31, 181 + verticalOffset);
        const wind = windSystem.current;
        const windDirection = wind.direction > 0 ? "EAST" : "WEST";
        context.fillStyle = "#b7d8cb";
        context.fillText(
          `WIND ${windDirection} ${Math.round(wind.strength * 100)}% · GUST ${Math.round(wind.gust * 100)}%`,
          31,
          197 + verticalOffset
        );
        context.fillStyle = "rgba(220, 233, 223, 0.2)";
        context.fillRect(31, 204 + verticalOffset, 116, 4);
        context.fillStyle = "#8cd8c2";
        context.fillRect(31, 204 + verticalOffset, 116 * wind.strength, 4);
        const lullMessage = !wind.lullsEnabled
          ? "LULLS UNLOCK AFTER DRUM ALIGNMENT"
          : centrifuge.stalled
            ? "STALLED · HOLD E; USE A/D TO ALIGN"
          : wind.lullActive
            ? `WIND LULL ${wind.lullSecondsRemaining.toFixed(1)}s · HOLD E, ALIGN A/D`
            : wind.lullWarning
              ? `LULL IN ${wind.lullStartsIn.toFixed(1)}s · KEEP SPINNING`
              : `NEXT LULL IN ${Math.ceil(wind.lullStartsIn)}s`;
        context.fillStyle = centrifuge.stalled || wind.lullActive
          ? palette.ore
          : wind.lullWarning
            ? "#ffd78a"
            : "#91a89f";
        context.fillText(lullMessage, 31, 220 + verticalOffset);
      }

      if (tutorialGuide && !tutorialGuide.completed) {
        context.fillStyle = "#ffd78a";
        context.fillText(
          `TUTORIAL STEP ${tutorialGuide.stepIndex + 1}/5`,
          width - 150,
          39
        );
      }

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

    updateTelemetry(state, player, level, centrifuge, oreSummary, gearTrain, windSystem, visitedLaneTargets, rings) {
      const elements = this.telemetryElements;
      if (!elements || state.time - this.lastTelemetryUpdate < 0.1) {
        return;
      }
      this.lastTelemetryUpdate = state.time;

      const setText = (element, value) => {
        if (element.textContent !== value) {
          element.textContent = value;
        }
      };
      const playerActivity = player.charging
        ? "Winding crank"
        : player.animationState === "run"
          ? "Moving"
          : player.animationState === "jump"
            ? "Jumping"
            : player.animationState === "fall"
              ? "Falling"
              : player.animationState === "land"
                ? "Landing"
                : "Ready";
      const playerGrounding = player.grounded ? "grounded" : "airborne";
      const rpm = Math.round(centrifuge.angularVelocity * 60 / (Math.PI * 2));
      const wind = windSystem.current;
      const direction = wind.direction > 0 ? "East" : "West";
      const lullReadout = !wind.lullsEnabled
        ? "Lulls unlock after alignment"
        : wind.lullActive
          ? `Lull ${wind.lullSecondsRemaining.toFixed(1)}s`
          : wind.lullWarning
            ? `Lull in ${wind.lullStartsIn.toFixed(1)}s`
            : `Next lull in ${Math.ceil(wind.lullStartsIn)}s`;

      setText(elements.levelName, level.name);
      setText(
        elements.player,
        `${playerActivity} · ${playerGrounding} · ${Math.round(Math.abs(player.velocity.x))} u/s`
      );
      setText(elements.spin, `${centrifuge.angularVelocity.toFixed(2)} rad/s · ${rpm} RPM`);
      setText(
        elements.momentum,
        `${centrifuge.rotationalMomentum.toFixed(2)} · wind ${Math.round(centrifuge.windMomentum * 100)}%`
      );
      setText(
        elements.alignment,
        `${centrifuge.alignedDrums}/${centrifuge.totalDrums} aligned · ${Math.round(centrifuge.alignmentScore * 100)}% · ${centrifuge.motionState}`
      );
      const oreTypeReadout = Object.entries(gameConfig.oreTypes)
        .map(([type, info]) => `${info.symbol} ${oreSummary.byType[type] || 0}`)
        .join(" ");
      setText(
        elements.ore,
        `${oreSummary.collected}/${level.requiredOres} collected · ${oreTypeReadout} · ${oreSummary.unseparated} mixed · ${oreSummary.separated} separated · ${oreSummary.routing} routing · ${oreSummary.delivered} delivered · ${oreSummary.misrouted} misrouted`
      );

      const objectiveReadout = level.lanes
        ? `${level.lanes.map((lane) => {
          const progress = oreSummary.lanes.find((item) => item.id === lane.id);
          const targetState = visitedLaneTargets.has(lane.id) ? "target visited" : "target pending";
          return `${lane.label}: ${progress ? progress.delivered : 0}/${lane.requiredOres} delivered, ${targetState}`;
        }).join(" · ")} · targets ${visitedLaneTargets.size}/${level.lanes.length}`
        : `${oreSummary.collected}/${level.requiredOres} ores collected · ${oreSummary.delivered}/${level.requiredOres} delivered correctly`;
      setText(elements.objectives, objectiveReadout);
      setText(
        elements.gears,
        `${gearTrain.isSynchronized ? "Synchronized" : "Aligning"} · ${gearTrain.gears.length} gears · ${gearTrain.inputLoadTorque.toFixed(2)} Nm load`
      );
      setText(
        elements.wind,
        `${direction} · ${Math.round(wind.strength * 100)}% strength · ${Math.round(wind.gust * 100)}% gust · ${lullReadout}`
      );

      const ringSignature = rings.map((ring) =>
        `${ring.id}:${ring.count}/${ring.capacity}:${ring.networkSynchronized ? 1 : 0}:${ring.isSynchronized ? 1 : 0}:${Math.abs(ring.angularVelocity) > 0.05 ? 1 : 0}`
      ).join("|");
      if (ringSignature !== this.ringStatusSignature) {
        this.ringStatusSignature = ringSignature;
        elements.rings.replaceChildren();
        for (const ring of rings) {
          const chip = document.createElement("span");
          const lane = ring.laneLabel || (ring.laneId ? ring.laneId.toUpperCase() : "");
          const destination = ring.destinationLabel.charAt(0);
          const ringState = ring.networkSynchronized && ring.isSynchronized
            ? "SYNC"
            : Math.abs(ring.angularVelocity) > 0.05
              ? "ALIGN"
              : "IDLE";
          chip.className = `ring-chip${ring.count >= ring.capacity ? " is-full" : ""}${ringState === "SYNC" ? " is-synchronized" : ""}`;
          chip.textContent = `${lane ? `${lane} ` : ""}${destination} ${ring.count}/${ring.capacity} · ${ringState}`;
          chip.title = `${ring.destinationLabel}${lane ? ` · ${lane}` : ""}: ${ring.count} of ${ring.capacity} collected; ${ringState.toLowerCase()}`;
          elements.rings.append(chip);
        }
      }
    }

    destroy() {
      this.unsubscribe();
      this.unsubscribeLevel();
    }
  }

  window.KineticCentrifuge.register("HUD", HUD);
})();
