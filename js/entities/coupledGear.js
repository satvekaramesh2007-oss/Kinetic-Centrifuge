(() => {
  "use strict";

  const { palette } = window.KineticCentrifuge.require("assets");

  class CoupledGear {
    constructor(options) {
      this.x = options.x;
      this.y = options.y;
      this.radius = options.radius || 25;
      this.rotation = options.rotation || 0;
      this.direction = options.direction || 1;
      this.speed = options.speed || 0.8;
      this.collisionBounds = {
        x: this.x - this.radius,
        y: this.y - this.radius,
        width: this.radius * 2,
        height: this.radius * 2
      };
    }

    update(deltaTime) {
      this.rotation += deltaTime * this.speed * this.direction;
    }

    draw(context, cameraX) {
      const x = this.x - cameraX;
      context.save();
      context.translate(x, this.y);
      context.rotate(this.rotation);
      context.fillStyle = "#344c4e";
      for (let tooth = 0; tooth < 10; tooth += 1) {
        context.rotate(Math.PI / 5);
        context.fillRect(-4, -this.radius - 5, 8, 11);
      }
      context.fillStyle = palette.gear;
      context.beginPath();
      context.arc(0, 0, this.radius - 4, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = "#25383b";
      context.beginPath();
      context.arc(0, 0, 7, 0, Math.PI * 2);
      context.fill();
      context.restore();
    }
  }

  window.KineticCentrifuge.register("CoupledGear", CoupledGear);
})();
