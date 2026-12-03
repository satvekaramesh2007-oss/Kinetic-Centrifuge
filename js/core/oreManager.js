(() => {
  "use strict";

  const Kinetic = window.KineticCentrifuge;
  const Ore = Kinetic.require("Ore");
  const gameConfig = Kinetic.require("config");

  class OreManager {
    constructor(level, eventBus) {
      this.eventBus = eventBus;
      this.ores = level.ores.map((definition, index) => {
        const id = definition.id || `${level.name.toLowerCase().replace(/\s+/g, "-")}-ore-${index + 1}`;
        return new Ore({ ...definition, id });
      });
      this.oreById = new Map(this.ores.map((ore) => [ore.id, ore]));
      this.collectedOres = [];
      this.deliveredOres = [];
      this.separatedCount = 0;
      this.destinationCounts = Object.create(null);
      this.typeCounts = Object.create(null);
      for (const destination of gameConfig.oreDestinations) {
        this.destinationCounts[destination.id] = 0;
      }
    }

    update(player, collisionManager, deltaTime, previousBounds, centrifuge, drums) {
      const newlyClassified = [];
      for (const ore of this.ores) {
        const wasCollected = ore.collected;
        ore.update(player, collisionManager, this.eventBus, deltaTime, previousBounds);
        if (!wasCollected && ore.collected) {
          this.classify(ore, centrifuge, drums);
          newlyClassified.push(ore);
        }
      }
      return newlyClassified;
    }

    classify(ore, centrifuge, drums) {
      const destination = gameConfig.oreDestinations.find((candidate) =>
        ore.density >= candidate.minDensity &&
        (candidate.maxDensity === null || ore.density < candidate.maxDensity)
      );
      if (!destination) {
        throw new RangeError(`Ore "${ore.id}" has no destination for density ${ore.density}.`);
      }

      const separation = centrifuge.lastSeparation;
      const capableDrum = drums
        .filter((drum) => drum.density >= ore.density)
        .sort((first, second) => first.density - second.density)
        .find((drum) => separation.readyDrumDensities.includes(drum.density));
      ore.destinationId = destination.id;
      ore.destinationLabel = destination.label;
      ore.destinationColor = destination.color;
      ore.separationQuality = separation.quality;
      ore.separated = Boolean(
        separation.minimumSpeedMet &&
        separation.alignmentValid &&
        separation.quality >= gameConfig.centrifuge.minimumSeparationPower &&
        capableDrum
      );
      ore.separationStatus = ore.separated ? "separated" : "unseparated";
      this.collectedOres.push(ore);
      this.destinationCounts[destination.id] += 1;
      this.typeCounts[ore.type] = (this.typeCounts[ore.type] || 0) + 1;
      if (ore.separated) {
        this.separatedCount += 1;
      }
      this.eventBus.emit("ore:classified", {
        ore,
        destination,
        separated: ore.separated,
        separationQuality: ore.separationQuality
      });
    }

    deliver(ring) {
      const newlyDelivered = [];
      for (const ore of this.collectedOres) {
        if (ore.delivered) {
          continue;
        }
        ore.deliveryDestinationId = ring.receive(ore);
        ore.delivered = true;
        ore.separationStatus = "delivered";
        this.deliveredOres.push(ore);
        newlyDelivered.push(ore);
      }
      return newlyDelivered;
    }

    getSummary() {
      return {
        collected: this.collectedOres.length,
        separated: this.separatedCount,
        unseparated: this.collectedOres.length - this.separatedCount,
        delivered: this.deliveredOres.length,
        byDestination: { ...this.destinationCounts },
        byType: { ...this.typeCounts }
      };
    }
  }

  Kinetic.register("OreManager", OreManager);
})();
