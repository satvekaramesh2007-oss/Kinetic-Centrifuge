(() => {
  "use strict";

  const Kinetic = window.KineticCentrifuge;
  const CoupledGear = Kinetic.require("CoupledGear");
  const { palette } = Kinetic.require("assets");
  const config = Kinetic.require("config").gearTrain;
  const TAU = Math.PI * 2;
  const CONNECTION_TYPES = ["external", "internal", "belt", "crossed-belt"];

  function isDirection(value) {
    return value === 1 || value === -1;
  }

  function connectionSign(connectionType) {
    return connectionType === "external" || connectionType === "crossed-belt" ? -1 : 1;
  }

  class GearTrain {
    constructor(definitions, rings, ringLinks, synchronization = null) {
      if (synchronization !== null &&
          (!synchronization ||
            typeof synchronization !== "object" ||
            !Number.isFinite(synchronization.phaseStiffness) ||
            synchronization.phaseStiffness <= 0)) {
        throw new RangeError("Gear synchronization requires a positive finite phase stiffness.");
      }
      this.gears = definitions.map((definition) => new CoupledGear(definition));
      this.gearById = new Map(this.gears.map((gear) => [gear.id, gear]));
      if (this.gearById.size !== this.gears.length) {
        throw new Error("Gear IDs must be unique within a gear train.");
      }

      this.ringById = new Map(rings.map((ring) => [ring.id, ring]));
      if (this.ringById.size !== rings.length) {
        throw new Error("Collector ring IDs must be unique within a gear train.");
      }
      if (synchronization) {
        for (const body of [...this.gears, ...this.ringById.values()]) {
          body.phaseStiffness = synchronization.phaseStiffness;
        }
      }
      this.ringDrivers = new Map();
      this.ringOrder = [];
      this.updateOrder = [];
      this.isSynchronized = false;
      this.operatingLatch = false;
      this.inputLoadTorque = 0;
      this.resolveDriveOrder();
      this.resolveRingConnections(ringLinks);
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
        if (!isDirection(gear.direction) || !Number.isFinite(gear.phaseOffset)) {
          throw new RangeError(`Gear "${gear.id}" has invalid direction or phase alignment.`);
        }

        visiting.add(gear.id);
        if (gear.inputSource === "centrifuge") {
          if (gear.drivenBy || !Number.isFinite(gear.inputRatio) || gear.inputRatio <= 0) {
            throw new Error(`Input gear "${gear.id}" has an invalid centrifuge connection.`);
          }
          gear.resolvedRatio = gear.inputRatio;
          gear.transmissionDirection = gear.direction;
        } else {
          const parent = this.gearById.get(gear.drivenBy);
          if (!parent) {
            throw new Error(`Gear "${gear.id}" references missing driver "${gear.drivenBy}".`);
          }
          if (!CONNECTION_TYPES.includes(gear.connectionType)) {
            throw new Error(`Gear "${gear.id}" has unsupported connection type "${gear.connectionType}".`);
          }
          if (gear.ratio !== null && (!Number.isFinite(gear.ratio) || gear.ratio <= 0)) {
            throw new RangeError(`Gear "${gear.id}" ratio must be a positive finite number.`);
          }
          gear.parentGear = parent;
          visit(parent);
          gear.resolvedRatio = gear.ratio || parent.teeth / gear.teeth;
          gear.transmissionDirection = connectionSign(gear.connectionType) * gear.direction;
        }
        visiting.delete(gear.id);
        visited.add(gear.id);
        this.updateOrder.push(gear);
      };

      for (const gear of this.gears) {
        visit(gear);
      }
    }

    resolveRingConnections(ringLinks) {
      for (const gear of this.gears) {
        for (const connection of gear.ringConnections) {
          const ring = this.ringById.get(connection.ringId);
          if (!ring) {
            throw new Error(`Gear "${gear.id}" references missing ring "${connection.ringId}".`);
          }
          if (this.ringDrivers.has(ring.id)) {
            throw new Error(`Collector ring "${ring.id}" has multiple mechanical drivers.`);
          }
          if (!Number.isFinite(connection.ratio) ||
              connection.ratio <= 0 ||
              !isDirection(connection.direction) ||
              (connection.phaseOffset !== undefined && !Number.isFinite(connection.phaseOffset))) {
            throw new RangeError(`Gear "${gear.id}" has an invalid connection to ring "${ring.id}".`);
          }
          this.ringDrivers.set(ring.id, {
            sourceType: "gear",
            source: gear,
            ratio: connection.ratio,
            direction: connection.direction,
            phaseOffset: connection.phaseOffset === undefined ? 0 : connection.phaseOffset
          });
        }
      }

      for (const link of ringLinks) {
        const source = this.ringById.get(link.sourceRingId);
        const ring = this.ringById.get(link.ringId);
        if (!source || !ring || source.id === ring.id) {
          throw new Error(`Invalid neighboring ring connection "${link.sourceRingId}" to "${link.ringId}".`);
        }
        if (this.ringDrivers.has(ring.id)) {
          throw new Error(`Collector ring "${ring.id}" has multiple mechanical drivers.`);
        }
        if (!CONNECTION_TYPES.includes(link.connectionType) ||
            !Number.isFinite(link.ratio) ||
            link.ratio <= 0 ||
            !isDirection(link.direction) ||
            (link.phaseOffset !== undefined && !Number.isFinite(link.phaseOffset))) {
          throw new RangeError(`Ring link to "${ring.id}" has an invalid ratio, direction, or phase.`);
        }
        this.ringDrivers.set(ring.id, {
          sourceType: "ring",
          source,
          ratio: link.ratio,
          direction: link.direction * connectionSign(link.connectionType),
          phaseOffset: link.phaseOffset === undefined ? 0 : link.phaseOffset,
          connectionType: link.connectionType
        });
      }

      for (const ring of this.ringById.values()) {
        if (!this.ringDrivers.has(ring.id)) {
          throw new Error(`Collector ring "${ring.id}" is not connected to the gear train.`);
        }
      }

      const visiting = new Set();
      const visited = new Set();
      const visitRing = (ring) => {
        if (visited.has(ring.id)) {
          return;
        }
        if (visiting.has(ring.id)) {
          throw new Error(`Collector ring connections contain a cycle at "${ring.id}".`);
        }
        visiting.add(ring.id);
        const driver = this.ringDrivers.get(ring.id);
        if (driver.sourceType === "ring") {
          visitRing(driver.source);
        }
        visiting.delete(ring.id);
        visited.add(ring.id);
        this.ringOrder.push(ring);
      };
      for (const ring of this.ringById.values()) {
        visitRing(ring);
      }
    }

    update(deltaTime, source) {
      if (!source ||
          !Number.isFinite(source.angularVelocity) ||
          !Number.isFinite(source.angularAcceleration) ||
          !Number.isFinite(source.rotationPhase) ||
          !Number.isFinite(source.alignmentScore) ||
          typeof source.alignmentValid !== "boolean" ||
          typeof source.isOperational !== "boolean" ||
          typeof source.stalled !== "boolean") {
        throw new TypeError("Gear train requires a valid centrifuge rotation state.");
      }

      if (source.isOperational) {
        this.operatingLatch = true;
      }
      if (source.stalled ||
          !source.alignmentValid ||
          Math.abs(source.angularVelocity) <= config.minimumRingSpeed) {
        this.operatingLatch = false;
      }
      const sourceSynchronized = this.operatingLatch &&
        source.alignmentValid &&
        !source.stalled;
      const driveStrength = source.stalled
        ? 0
        : Math.max(0.05, Math.min(1, source.alignmentScore));
      const targets = new Map();
      const sourceStates = new Map();
      for (const gear of this.updateOrder) {
        const parent = gear.inputSource === "centrifuge" ? source : targets.get(gear.parentGear);
        const ratio = gear.resolvedRatio * gear.transmissionDirection;
        const target = {
          angularVelocity: parent.angularVelocity * ratio,
          angularAcceleration: parent.angularAcceleration * ratio,
          rotationPhase: parent.rotationPhase * ratio + gear.phaseOffset
        };
        targets.set(gear, target);
        sourceStates.set(gear, {
          synchronized: gear.inputSource === "centrifuge" ? sourceSynchronized : gear.parentGear.isSynchronized,
          driveStrength: gear.inputSource === "centrifuge" ? driveStrength : 1
        });
      }

      for (const ring of this.ringOrder) {
        const driver = this.ringDrivers.get(ring.id);
        const ratio = driver.ratio * driver.direction;
        const parent = targets.get(driver.source);
        targets.set(ring, {
          angularVelocity: parent.angularVelocity * ratio,
          angularAcceleration: parent.angularAcceleration * ratio,
          rotationPhase: parent.rotationPhase * ratio + driver.phaseOffset
        });
        sourceStates.set(ring, { synchronized: driver.source.isSynchronized, driveStrength: 1 });
      }

      const bodies = [...this.updateOrder, ...this.ringOrder];
      const childLoads = new Map(bodies.map((body) => [body, 0]));
      let inputLoadTorque = 0;
      for (let index = bodies.length - 1; index >= 0; index -= 1) {
        const body = bodies[index];
        const sourceState = sourceStates.get(body);
        body.update(
          deltaTime,
          targets.get(body),
          sourceState.synchronized,
          sourceState.driveStrength,
          childLoads.get(body)
        );

        if (body instanceof CoupledGear) {
          if (body.inputSource === "centrifuge") {
            inputLoadTorque += body.driveTorque * body.resolvedRatio * body.transmissionDirection;
          } else {
            const reflectedLoad = body.driveTorque * body.resolvedRatio * body.transmissionDirection;
            childLoads.set(
              body.parentGear,
              childLoads.get(body.parentGear) + reflectedLoad
            );
          }
        } else {
          const driver = this.ringDrivers.get(body.id);
          const reflectedLoad = body.driveTorque * driver.ratio * driver.direction;
          childLoads.set(driver.source, childLoads.get(driver.source) + reflectedLoad);
        }
      }

      this.inputLoadTorque = Math.max(
        -config.maximumSourceLoadTorque,
        Math.min(config.maximumSourceLoadTorque, sourceSynchronized ? inputLoadTorque : 0)
      );
      this.isSynchronized = sourceSynchronized &&
        this.gears.every((gear) => gear.isSynchronized) &&
        this.ringById.size > 0 &&
        Array.from(this.ringById.values()).every((ring) => ring.isSynchronized);
      for (const ring of this.ringById.values()) {
        ring.networkSynchronized = this.isSynchronized;
      }
    }

    getRingSpeed(ringId) {
      const ring = this.ringById.get(ringId);
      if (!ring) {
        throw new Error(`Collector ring "${ringId}" is not part of this gear train.`);
      }
      return ring.angularVelocity;
    }

    getReadout() {
      const speeds = this.gears
        .map((gear, index) => {
          const rpm = Math.round(gear.rpm);
          const signedRpm = rpm > 0 ? `+${rpm}` : `${rpm}`;
          return `G${index + 1} ${signedRpm}rpm ×${gear.resolvedRatio.toFixed(2)}`;
        })
        .join("  ");
      return `${speeds} · ${this.isSynchronized ? "SYNC" : "ALIGNING"}`;
    }

    drawConnections(context, cameraX, centrifuge) {
      context.save();
      context.lineCap = "round";

      for (const gear of this.gears) {
        if (gear.inputSource === "centrifuge") {
          this.drawPowerLink(context, cameraX, centrifuge, gear, gear.angularVelocity, gear.isSynchronized);
        } else {
          this.drawMechanicalLink(context, cameraX, gear.parentGear, gear, gear.connectionType);
        }

        for (const connection of gear.ringConnections) {
          const ring = this.ringById.get(connection.ringId);
          this.drawPowerLink(context, cameraX, gear, ring, ring.angularVelocity, ring.isSynchronized);
        }
      }
      for (const [ringId, driver] of this.ringDrivers) {
        if (driver.sourceType !== "ring") {
          continue;
        }
        const target = this.ringById.get(ringId);
        this.drawMechanicalLink(
          context,
          cameraX,
          driver.source,
          target,
          driver.connectionType,
          target.isSynchronized
        );
      }
      context.setLineDash([]);
      context.restore();
    }

    drawPowerLink(context, cameraX, source, target, angularVelocity, synchronized) {
      context.strokeStyle = synchronized
        ? "rgba(109, 224, 192, 0.62)"
        : Math.abs(angularVelocity) > 0.05
          ? "rgba(255, 197, 109, 0.42)"
          : "rgba(145, 168, 159, 0.22)";
      context.lineWidth = synchronized ? 2.5 : 1.5;
      context.setLineDash([6, 8]);
      context.beginPath();
      context.moveTo(source.x - cameraX, source.y);
      context.lineTo(target.x - cameraX, target.y);
      context.stroke();
    }

    drawMechanicalLink(context, cameraX, source, target, connectionType, synchronized) {
      const deltaX = target.x - source.x;
      const deltaY = target.y - source.y;
      const distance = Math.hypot(deltaX, deltaY);
      const unitX = distance === 0 ? 1 : deltaX / distance;
      const unitY = distance === 0 ? 0 : deltaY / distance;
      context.strokeStyle = synchronized
        ? palette.accent
        : "rgba(183, 200, 191, 0.65)";
      context.lineWidth = synchronized ? 3 : 2;
      if (connectionType === "belt" || connectionType === "crossed-belt") {
        const offsetX = -unitY * 4;
        const offsetY = unitX * 4;
        context.setLineDash(connectionType === "crossed-belt" ? [3, 5] : [7, 5]);
        for (const side of [-1, 1]) {
          context.beginPath();
          context.moveTo(source.x - cameraX + offsetX * side, source.y + offsetY * side);
          context.lineTo(target.x - cameraX + offsetX * side, target.y + offsetY * side);
          context.stroke();
        }
      } else {
        const startX = source.x + unitX * source.radius - cameraX;
        const startY = source.y + unitY * source.radius;
        const endX = target.x - unitX * target.radius - cameraX;
        const endY = target.y - unitY * target.radius;
        context.setLineDash([]);
        context.beginPath();
        context.moveTo(startX, startY);
        context.lineTo(endX, endY);
        context.stroke();
      }
      context.fillStyle = synchronized ? palette.accent : palette.crank;
      context.beginPath();
      context.arc(target.x - cameraX - unitX * target.radius, target.y - unitY * target.radius, 2.5, 0, TAU);
      context.fill();
      context.setLineDash([]);
    }
  }

  Kinetic.register("GearTrain", GearTrain);
})();
