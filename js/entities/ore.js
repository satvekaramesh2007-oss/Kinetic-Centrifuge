(() => {
  "use strict";

  const gameConfig = window.KineticCentrifuge.require("config");

  function destinationForDensity(density) {
    return gameConfig.oreDestinations.find((destination) =>
      density >= destination.minDensity &&
      (destination.maxDensity === null || density < destination.maxDensity)
    );
  }

  const oreShapes = Object.freeze({
    gem: Object.freeze([[-0.8, -0.3], [-0.45, -1], [0.45, -1], [0.8, -0.3], [0.58, 0.6], [0, 1], [-0.58, 0.6]]),
    hex: Object.freeze([[-0.7, -0.7], [0, -1], [0.7, -0.7], [1, 0], [0.7, 0.7], [0, 1], [-0.7, 0.7], [-1, 0]]),
    rough: Object.freeze([[-0.85, -0.45], [-0.3, -1], [0.55, -0.82], [1, -0.1], [0.55, 0.85], [-0.25, 1], [-0.95, 0.4]])
  });

  class Ore {
    constructor(options) {
      const typeInfo = gameConfig.oreTypes[options.type];
      if (!typeInfo) {
        throw new Error(`Unknown ore type "${options.type}".`);
      }

      this.id = options.id;
      this.type = options.type;
      this.label = typeInfo.label;
      this.symbol = options.symbol || typeInfo.symbol;
      this.shape = typeInfo.shape;
      this.color = options.color || typeInfo.color;
      this.highlight = typeInfo.highlight;
      this.density = options.density === undefined ? typeInfo.density : options.density;
      if (!Number.isFinite(this.density) || this.density <= 0) {
        throw new RangeError(`Ore "${this.id}" must have a positive finite density.`);
      }

      const destination = destinationForDensity(this.density);
      if (!destination) {
        throw new RangeError(`Ore "${this.id}" density does not match a collector destination.`);
      }

      this.classification = destination.id;
      this.destinationId = null;
      this.destinationLabel = destination.label;
      this.destinationColor = destination.color;
      this.x = options.x;
      this.y = options.y;
      this.laneId = options.laneId || null;
      this.position = { x: this.x, y: this.y };
      this.radius = options.radius || 10;
      this.value = options.value === undefined ? 1 : options.value;
      this.collected = false;
      this.separated = false;
      this.delivered = false;
      this.separationQuality = 0;
      this.separationStatus = "uncollected";
      this.state = "uncollected";
      this.routeRingId = null;
      this.routeWaypoints = [];
      this.routeSpeed = 0;
      this.previousRoutePosition = { x: this.x, y: this.y };
      this.phase = options.phase || 0;
    }

    get collisionBounds() {
      return {
        x: this.x - this.radius,
        y: this.y - this.radius,
        width: this.radius * 2,
        height: this.radius * 2
      };
    }

    update(player, collisionManager, eventBus, deltaTime, previousBounds) {
      if (this.collected) {
        return;
      }
      this.phase += deltaTime * 2;
      const bounds = this.collisionBounds;
      const collected = collisionManager.overlaps(player, bounds) ||
        (previousBounds && collisionManager.sweptOverlaps(previousBounds, player, bounds));
      if (collected) {
        this.collected = true;
        this.state = "collected";
        this.separationStatus = "collected";
        eventBus.emit("ore:collected", {
          ore: this,
          value: this.value,
          type: this.type,
          density: this.density
        });
      }
    }

    startRouting(ring, speed) {
      const laneY = Math.min(this.y, ring.y - ring.radius - this.radius - 14);
      this.routeRingId = ring.id;
      this.routeSpeed = speed;
      this.routeWaypoints = [
        { x: ring.x, y: laneY },
        { x: ring.x, y: ring.y }
      ];
      this.previousRoutePosition = { x: this.x, y: this.y };
      this.state = "routing";
      this.separationStatus = "routing";
    }

    advanceRoute(deltaTime) {
      if (this.state !== "routing") {
        return null;
      }

      this.previousRoutePosition = { x: this.x, y: this.y };
      let distanceLeft = this.routeSpeed * deltaTime;
      while (distanceLeft > 0 && this.routeWaypoints.length > 0) {
        const waypoint = this.routeWaypoints[0];
        const deltaX = waypoint.x - this.x;
        const deltaY = waypoint.y - this.y;
        const distance = Math.hypot(deltaX, deltaY);
        if (distance <= distanceLeft) {
          this.x = waypoint.x;
          this.y = waypoint.y;
          distanceLeft -= distance;
          this.routeWaypoints.shift();
        } else {
          this.x += deltaX / distance * distanceLeft;
          this.y += deltaY / distance * distanceLeft;
          distanceLeft = 0;
        }
      }
      this.position.x = this.x;
      this.position.y = this.y;
      return this.previousRoutePosition;
    }

    draw(context, cameraX) {
      if (this.state !== "uncollected" &&
          this.state !== "routing" &&
          this.state !== "misrouted") {
        return;
      }

      const x = this.x - cameraX;
      const y = this.y + (this.state === "uncollected" ? Math.sin(this.phase) * 4 : 0);
      const points = oreShapes[this.shape];

      context.save();
      if (this.state === "routing") {
        context.strokeStyle = `${this.destinationColor}88`;
        context.lineWidth = 2;
        context.beginPath();
        context.moveTo(this.previousRoutePosition.x - cameraX, this.previousRoutePosition.y);
        context.lineTo(x, y);
        context.stroke();
        context.fillStyle = `${this.destinationColor}26`;
        context.beginPath();
        context.arc(x, y, this.radius + 9, 0, Math.PI * 2);
        context.fill();
      }
      context.translate(x, y);
      context.rotate(Math.sin(this.phase * 0.35) * 0.08);
      context.globalAlpha = 0.2;
      context.fillStyle = this.highlight;
      context.beginPath();
      points.forEach(([pointX, pointY], index) => {
        const drawX = pointX * (this.radius + 5);
        const drawY = pointY * (this.radius + 5);
        if (index === 0) {
          context.moveTo(drawX, drawY);
        } else {
          context.lineTo(drawX, drawY);
        }
      });
      context.closePath();
      context.fill();
      context.globalAlpha = 1;

      context.fillStyle = this.color;
      context.beginPath();
      points.forEach(([pointX, pointY], index) => {
        const drawX = pointX * this.radius;
        const drawY = pointY * this.radius;
        if (index === 0) {
          context.moveTo(drawX, drawY);
        } else {
          context.lineTo(drawX, drawY);
        }
      });
      context.closePath();
      context.fill();
      context.strokeStyle = this.highlight;
      context.lineWidth = 1.5;
      context.beginPath();
      context.moveTo(0, -this.radius * 0.72);
      context.lineTo(0, this.radius * 0.5);
      context.moveTo(-this.radius * 0.5, -this.radius * 0.1);
      context.lineTo(this.radius * 0.45, this.radius * 0.1);
      context.stroke();

      context.fillStyle = "rgba(8, 20, 23, 0.84)";
      context.fillRect(-24, -this.radius - 22, 48, 13);
      context.fillStyle = this.state === "misrouted" ? "#ff655c" : this.destinationColor;
      context.fillRect(-24, -this.radius - 22, 3, 13);
      context.fillStyle = "#eef4e9";
      context.font = "600 7px Segoe UI, sans-serif";
      context.textAlign = "center";
      context.fillText(
        this.state === "misrouted" ? "REJECTED" : `${this.symbol} ${this.density.toFixed(1)}`,
        1,
        -this.radius - 13
      );
      if (this.state === "misrouted") {
        context.strokeStyle = "#ff655c";
        context.lineWidth = 2;
        context.beginPath();
        context.moveTo(-this.radius * 0.6, -this.radius * 0.6);
        context.lineTo(this.radius * 0.6, this.radius * 0.6);
        context.moveTo(this.radius * 0.6, -this.radius * 0.6);
        context.lineTo(-this.radius * 0.6, this.radius * 0.6);
        context.stroke();
      }
      context.restore();
    }
  }

  window.KineticCentrifuge.register("Ore", Ore);
})();
