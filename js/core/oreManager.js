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
      this.misroutedOres = [];
      this.separatedCount = 0;
      this.destinationCounts = Object.create(null);
      this.typeCounts = Object.create(null);
      for (const destination of gameConfig.oreDestinations) {
        this.destinationCounts[destination.id] = 0;
      }
    }

    update(player, collisionManager, deltaTime, previousBounds, centrifuge, drums, rings) {
      const newlyClassified = [];
      for (const ore of this.ores) {
        const wasCollected = ore.collected;
        ore.update(player, collisionManager, this.eventBus, deltaTime, previousBounds);
        if (!wasCollected && ore.collected) {
          this.classify(ore, centrifuge, drums, rings);
          newlyClassified.push(ore);
        }
      }
      return newlyClassified;
    }

    classify(ore, centrifuge, drums, rings) {
      const destination = gameConfig.oreDestinations.find((candidate) =>
        ore.density >= candidate.minDensity &&
        (candidate.maxDensity === null || ore.density < candidate.maxDensity)
      );
      if (!destination) {
        throw new RangeError(`Ore "${ore.id}" has no destination for density ${ore.density}.`);
      }

      const separation = centrifuge.lastSeparation;
      if (!separation ||
          !Number.isFinite(separation.quality) ||
          !Number.isFinite(separation.rotationalSpeed) ||
          typeof separation.minimumSpeedMet !== "boolean" ||
          typeof separation.alignmentValid !== "boolean" ||
          !Array.isArray(separation.readyDrumDensities) ||
          !separation.readyDrumDensities.every(Number.isFinite)) {
        throw new TypeError("Centrifuge separation snapshot is incomplete or invalid.");
      }
      const rotationalSpeed = separation.rotationalSpeed;
      const centrifugalForce = ore.density * rotationalSpeed * rotationalSpeed;
      const forceRatio = Math.min(1, centrifugalForce / gameConfig.centrifuge.minimumCentrifugalForce);
      const capableDrum = drums
        .filter((drum) => drum.density >= ore.density)
        .sort((first, second) => first.density - second.density)
        .find((drum) => separation.readyDrumDensities.includes(drum.density));
      const targetRing = rings.find((ring) => ring.destinationId === destination.id);
      if (!targetRing) {
        throw new Error(`No collector ring is configured for the ${destination.label.toLowerCase()} destination.`);
      }

      ore.destinationId = destination.id;
      ore.destinationLabel = destination.label;
      ore.destinationColor = destination.color;
      ore.centrifugalForce = centrifugalForce;
      ore.separationQuality = separation.quality * forceRatio;
      ore.separated = Boolean(
        separation.minimumSpeedMet &&
        rotationalSpeed >= gameConfig.centrifuge.minOperatingSpeed &&
        separation.alignmentValid &&
        ore.separationQuality >= gameConfig.centrifuge.minimumSeparationPower &&
        centrifugalForce >= gameConfig.centrifuge.minimumCentrifugalForce &&
        capableDrum
      );
      ore.separationStatus = ore.separated ? "separating" : "unseparated";
      this.collectedOres.push(ore);
      this.destinationCounts[destination.id] += 1;
      this.typeCounts[ore.type] = (this.typeCounts[ore.type] || 0) + 1;
      if (ore.separated) {
        this.separatedCount += 1;
        const routeSpeed = 280 + rotationalSpeed * 70 + ore.separationQuality * 120;
        ore.startRouting(targetRing, routeSpeed);
      }

      this.eventBus.emit("ore:classified", {
        ore,
        destination,
        separated: ore.separated,
        centrifugalForce,
        separationQuality: ore.separationQuality
      });
    }

    updateRoutes(deltaTime, rings) {
      const results = [];
      for (const ore of this.collectedOres) {
        if (ore.state !== "routing") {
          continue;
        }

        const previousPosition = ore.advanceRoute(deltaTime);
        const collidedRing = rings.find((ring) => ring.intersectsOre(ore, previousPosition));
        if (!collidedRing) {
          continue;
        }

        const result = collidedRing.receive(ore);
        if (result.accepted) {
          ore.delivered = true;
          ore.deliveryDestinationId = result.destinationId;
          ore.separationStatus = "delivered";
          ore.state = "delivered";
          this.deliveredOres.push(ore);
          this.eventBus.emit("ore:delivered", { ore, ring: collidedRing, result });
        } else {
          ore.separationStatus = "misrouted";
          ore.state = "misrouted";
          ore.misrouteReason = result.reason;
          this.misroutedOres.push(ore);
          this.eventBus.emit("ore:misrouted", { ore, ring: collidedRing, result });
        }
        results.push({ ore, ring: collidedRing, ...result });
      }
      return results;
    }

    getSummary() {
      return {
        collected: this.collectedOres.length,
        separated: this.separatedCount,
        routing: this.collectedOres.filter((ore) => ore.state === "routing").length,
        unseparated: this.collectedOres.filter((ore) => !ore.separated).length,
        delivered: this.deliveredOres.length,
        misrouted: this.misroutedOres.length,
        byDestination: { ...this.destinationCounts },
        byType: { ...this.typeCounts }
      };
    }
  }

  Kinetic.register("OreManager", OreManager);
})();
