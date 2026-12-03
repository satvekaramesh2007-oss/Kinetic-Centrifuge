(() => {
  "use strict";

  const STEPS = Object.freeze([
    Object.freeze({
      title: "Operate the crank",
      instruction: "Walk to the highlighted crank. Hold E, or click and hold the crank, to wind it."
    }),
    Object.freeze({
      title: "Build rotational momentum",
      instruction: "Keep holding E until the rotor reaches operating speed. Use A/D to align while winding."
    }),
    Object.freeze({
      title: "Align the density drums",
      instruction: "While holding E, use A/D until both drums align. Wind lulls begin after this step."
    }),
    Object.freeze({
      title: "Separate mixed ore",
      instruction: "Release E to launch, then steer through the floating ore. A fast, aligned rotor separates it."
    }),
    Object.freeze({
      title: "Collect ore in the correct rings",
      instruction: "Deliver correctly separated ore to its matching outer ring. Watch for lulls and recover at the crank."
    })
  ]);
  const STEP_DWELL_TIMES = Object.freeze([0, 0.8, 0.8, 0.45, 0]);

  class TutorialGuide {
    constructor(eventBus, requiredOres) {
      if (!Number.isInteger(requiredOres) || requiredOres <= 0) {
        throw new RangeError("Tutorial objectives require a positive integer ore target.");
      }
      this.eventBus = eventBus;
      this.requiredOres = requiredOres;
      this.stepIndex = 0;
      this.stepElapsed = 0;
      this.completed = false;
      this.lullsEnabled = false;
      this.lastProgressKey = "";
    }

    update(progress) {
      if (this.completed) {
        return;
      }

      const { centrifuge, windMechanics, oreSummary, collectedOres, remainingOres } = progress;
      let stepChanged = false;
      this.stepElapsed += progress.deltaTime;
      const stepReady = this.stepElapsed >= STEP_DWELL_TIMES[this.stepIndex];
      if (this.stepIndex === 0 && windMechanics.active) {
        this.stepIndex = 1;
        stepChanged = true;
      } else if (stepReady && this.stepIndex === 1 && centrifuge.minimumSpeedMet) {
        this.stepIndex = 2;
        stepChanged = true;
      } else if (stepReady && this.stepIndex === 2 && centrifuge.alignmentValid) {
        this.stepIndex = 3;
        this.lullsEnabled = true;
        stepChanged = true;
      } else if (stepReady && this.stepIndex === 3 && oreSummary.separated > 0) {
        this.stepIndex = 4;
        stepChanged = true;
      }
      if (stepChanged) {
        this.stepElapsed = 0;
      }

      const delivered = oreSummary.delivered;
      const progressKey = `${this.stepIndex}:${collectedOres}:${delivered}`;
      if (stepChanged || progressKey !== this.lastProgressKey) {
        this.lastProgressKey = progressKey;
        this.publish(collectedOres, delivered, remainingOres, oreSummary);
      }
    }

    publish(collectedOres = 0, delivered = 0, remainingOres = 0, oreSummary = null) {
      const step = STEPS[this.stepIndex];
      let instruction = step.instruction;
      if (this.stepIndex === 3 && oreSummary && oreSummary.collected > 0 && oreSummary.separated === 0) {
        instruction = remainingOres > 0
          ? "That load stayed mixed. Wind longer and align both drums before launching through the remaining ore."
          : "That load stayed mixed. Press R to retry with more spin and both drums aligned.";
      } else if (this.stepIndex === STEPS.length - 1) {
        if (collectedOres < this.requiredOres) {
          instruction = remainingOres > 0
            ? `Collect ${this.requiredOres - collectedOres} more ore. Return to the highlighted crank, wind, and launch through the remaining ore.`
            : "There is not enough ore left to finish this run. Press R to restart and build more spin before launching.";
        } else if (delivered < this.requiredOres) {
          instruction =
            `Reach the matching highlighted ring after ${this.requiredOres - delivered} more correctly separated ore is delivered.`;
        }
        instruction += ` Progress: ${collectedOres}/${this.requiredOres} ore collected, ${delivered}/${this.requiredOres} delivered.`;
      }
      this.eventBus.emit("tutorial:progress", {
        step: this.stepIndex + 1,
        total: STEPS.length,
        title: step.title,
        instruction,
        collected: collectedOres,
        delivered,
        required: this.requiredOres
      });
    }

    complete() {
      if (this.completed) {
        return;
      }
      this.completed = true;
      this.eventBus.emit("tutorial:completed");
    }

    getHighlights(scene) {
      if (this.completed) {
        return [];
      }
      const crank = { kind: "crank", entity: scene.centrifuge, label: "CRANK" };
      if (this.stepIndex === 0) {
        return [crank];
      }
      if (this.stepIndex === 1) {
        return [
          crank,
          ...scene.drums.map((entity) => ({ kind: "drum", entity, label: "ALIGN" }))
        ];
      }
      if (this.stepIndex === 2) {
        return scene.drums.map((entity) => ({ kind: "drum", entity, label: "ALIGN" }));
      }
      if (this.stepIndex === 3) {
        const ores = scene.ores
          .filter((ore) => ore.state === "uncollected")
          .map((entity) => ({ kind: "ore", entity, label: "ORE" }));
        return [crank, ...ores];
      }

      if (scene.state.oresCollected < this.requiredOres) {
        return [
          crank,
          ...scene.ores
            .filter((ore) => ore.state === "uncollected")
            .map((entity) => ({ kind: "ore", entity, label: "ORE" }))
        ];
      }

      const routingDestinations = new Set(
        scene.ores
          .filter((ore) => ore.state === "routing")
          .map((ore) => ore.destinationId)
      );
      const rings = scene.rings.filter((ring) =>
        routingDestinations.size > 0
          ? routingDestinations.has(ring.destinationId)
          : ring.count < ring.capacity
      );
      return rings.map((entity) => ({ kind: "ring", entity, label: "MATCHING RING" }));
    }
  }

  window.KineticCentrifuge.register("TutorialGuide", TutorialGuide);
})();
