(() => {
  "use strict";

  const Kinetic = window.KineticCentrifuge;
  const CoupledGear = Kinetic.require("CoupledGear");
  const { palette } = Kinetic.require("assets");
  const TAU = Math.PI * 2;

  function isDirection(value) {
    return value === 1 || value === -1;
  }

  class GearTrain {
    constructor(definitions, rings) {
      this.gears = definitions.map((definition) => new CoupledGear(definition));
      this.gearById = new Map(this.gears.map((gear) => [gear.id, gear]));
      if (this.gearById.size !== this.gears.length) {
        throw new Error("Gear IDs must be unique within a gear train.");
      }

      this.ringById = new Map(rings.map((ring) => [ring.id, ring]));
      this.ringSpeeds = new Map(rings.map((ring) => [ring.id, 0]));
      this.ringDrivers = new Map();
      this.updateOrder = [];
      this.resolveDriveOrder();
      this.resolveRingConnections();
    }

    resolveDriveOrder() {
      const visiting = new Set();
      const visited = new Set();
      const visit = (gear) => {
        if (visited.has(gear.id)) {
          return;
        }
        if (visiting.has(gear.id)) {
          throw new Error(`Gear train contains a cycle at "${gear.id}".`);
        }
        if (!isDirection(gear.direction)) {
          throw new RangeError(`Gear "${gear.id}" direction must be 1 or -1.`);
        }

        visiting.add(gear.id);
        if (gear.inputSource === "centrifuge") {
          if (gear.drivenBy || !Number.isFinite(gear.inputRatio) || gear.inputRatio <= 0) {
            throw new Error(`Input gear "${gear.id}" has an invalid centrifuge connection.`);
          }
          gear.resolvedRatio = gear.inputRatio;
        } else {
          const parent = this.gearById.get(gear.drivenBy);
          if (!parent) {
            throw new Error(`Gear "${gear.id}" references missing driver "${gear.drivenBy}".`);
          }
          if (!["external", "internal", "belt", "crossed-belt"].includes(gear.connectionType)) {
            throw new Error(`Gear "${gear.id}" has unsupported connection type "${gear.connectionType}".`);
          }
          if (gear.ratio !== null && (!Number.isFinite(gear.ratio) || gear.ratio <= 0)) {
            throw new RangeError(`Gear "${gear.id}" ratio must be a positive finite number.`);
          }
          gear.parentGear = parent;
          visit(parent);
          gear.resolvedRatio = gear.ratio || parent.teeth / gear.teeth;
        }
        visiting.delete(gear.id);
        visited.add(gear.id);
        this.updateOrder.push(gear);
      };

      for (const gear of this.gears) {
        visit(gear);
      }
    }

    resolveRingConnections() {
      for (const gear of this.gears) {
        for (const connection of gear.ringConnections) {
          const ring = this.ringById.get(connection.ringId);
          if (!ring) {
            throw new Error(`Gear "${gear.id}" references missing ring "${connection.ringId}".`);
          }
          if (this.ringDrivers.has(ring.id)) {
            throw new Error(`Collector ring "${ring.id}" has multiple gear drivers.`);
          }
          if (!Number.isFinite(connection.ratio) ||
              connection.ratio <= 0 ||
              !isDirection(connection.direction)) {
            throw new RangeError(`Gear "${gear.id}" has an invalid connection to ring "${ring.id}".`);
          }
          this.ringDrivers.set(ring.id, { gear, ratio: connection.ratio, direction: connection.direction });
        }
      }

      for (const ring of this.ringById.values()) {
        if (!this.ringDrivers.has(ring.id)) {
          throw new Error(`Collector ring "${ring.id}" is not connected to the gear train.`);
        }
      }
    }

    update(deltaTime, sourceAngularVelocity) {
      for (const gear of this.updateOrder) {
        const angularVelocity = gear.inputSource === "centrifuge"
          ? sourceAngularVelocity * gear.resolvedRatio * gear.direction
          : gear.parentGear.angularVelocity *
            gear.resolvedRatio *
            (gear.connectionType === "external" || gear.connectionType === "crossed-belt" ? -1 : 1) *
            gear.direction;
        gear.update(deltaTime, angularVelocity);
      }

      for (const [ringId, driver] of this.ringDrivers) {
        this.ringSpeeds.set(
          ringId,
          driver.gear.angularVelocity * driver.ratio * driver.direction
        );
      }
    }

    getRingSpeed(ringId) {
      if (!this.ringSpeeds.has(ringId)) {
        throw new Error(`Collector ring "${ringId}" is not part of this gear train.`);
      }
      return this.ringSpeeds.get(ringId);
    }

    getReadout() {
      return this.gears
        .map((gear, index) => {
          const rpm = Math.round(gear.rpm);
          const signedRpm = rpm > 0 ? `+${rpm}` : `${rpm}`;
          return `G${index + 1} ${signedRpm}rpm ×${gear.resolvedRatio.toFixed(2)}`;
        })
        .join("  ");
    }

    drawConnections(context, cameraX, centrifuge) {
      context.save();
      context.lineCap = "round";

      for (const gear of this.gears) {
        if (gear.inputSource === "centrifuge") {
          this.drawPowerLink(context, cameraX, centrifuge, gear, gear.angularVelocity);
        } else {
          this.drawGearLink(context, cameraX, gear.parentGear, gear);
        }

        for (const connection of gear.ringConnections) {
          const ring = this.ringById.get(connection.ringId);
          this.drawPowerLink(
            context,
            cameraX,
            gear,
            ring,
            this.getRingSpeed(ring.id)
          );
        }
      }
      context.setLineDash([]);
      context.restore();
    }

    drawPowerLink(context, cameraX, source, target, angularVelocity) {
      context.strokeStyle = Math.abs(angularVelocity) > 0.05
        ? "rgba(109, 224, 192, 0.42)"
        : "rgba(145, 168, 159, 0.22)";
      context.lineWidth = Math.abs(angularVelocity) > 0.05 ? 2 : 1;
      context.setLineDash([6, 8]);
      context.beginPath();
      context.moveTo(source.x - cameraX, source.y);
      context.lineTo(target.x - cameraX, target.y);
      context.stroke();
    }

    drawGearLink(context, cameraX, parent, child) {
      const deltaX = child.x - parent.x;
      const deltaY = child.y - parent.y;
      const distance = Math.hypot(deltaX, deltaY);
      const unitX = distance === 0 ? 1 : deltaX / distance;
      const unitY = distance === 0 ? 0 : deltaY / distance;
      context.strokeStyle = "rgba(183, 200, 191, 0.65)";
      context.lineWidth = 3;
      if (child.connectionType === "belt" || child.connectionType === "crossed-belt") {
        const offsetX = -unitY * 4;
        const offsetY = unitX * 4;
        context.setLineDash([7, 5]);
        for (const side of [-1, 1]) {
          context.beginPath();
          context.moveTo(parent.x - cameraX + offsetX * side, parent.y + offsetY * side);
          context.lineTo(child.x - cameraX + offsetX * side, child.y + offsetY * side);
          context.stroke();
        }
      } else {
        const startX = parent.x + unitX * parent.radius - cameraX;
        const startY = parent.y + unitY * parent.radius;
        const endX = child.x - unitX * child.radius - cameraX;
        const endY = child.y - unitY * child.radius;
        context.setLineDash([]);
        context.beginPath();
        context.moveTo(startX, startY);
        context.lineTo(endX, endY);
        context.stroke();
      }
      context.fillStyle = palette.accent;
      context.beginPath();
      context.arc(child.x - cameraX - unitX * child.radius, child.y - unitY * child.radius, 2.5, 0, TAU);
      context.fill();
      context.setLineDash([]);
    }
  }

  Kinetic.register("GearTrain", GearTrain);
})();
