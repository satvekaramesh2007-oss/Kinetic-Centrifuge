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
      this.position = { x: this.x, y: this.y };
      this.radius = options.radius || 10;
      this.value = options.value === undefined ? 1 : options.value;
      this.collected = false;
      this.separated = false;
      this.delivered = false;
      this.separationQuality = 0;
      this.separationStatus = "uncollected";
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
        this.separationStatus = "collected";
        eventBus.emit("ore:collected", {
          ore: this,
          value: this.value,
          type: this.type,
          density: this.density
        });
      }
    }

    draw(context, cameraX) {
      if (this.collected) {
        return;
      }

      const x = this.x - cameraX;
      const y = this.y + Math.sin(this.phase) * 4;
      const points = oreShapes[this.shape];

      context.save();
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
      context.fillStyle = this.destinationColor;
      context.fillRect(-24, -this.radius - 22, 3, 13);
      context.fillStyle = "#eef4e9";
      context.font = "600 7px Segoe UI, sans-serif";
      context.textAlign = "center";
      context.fillText(`${this.symbol} ${this.density.toFixed(1)}`, 1, -this.radius - 13);
      context.restore();
    }
  }

  window.KineticCentrifuge.register("Ore", Ore);
})();
