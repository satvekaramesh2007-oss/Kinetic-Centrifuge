(() => {
  "use strict";

  const { physics: physicsConfig, player: playerConfig } = window.KineticCentrifuge.require("config");
  const { palette } = window.KineticCentrifuge.require("assets");

  class Player {
    constructor(start) {
      this.width = playerConfig.width;
      this.height = playerConfig.height;
      this.reset(start);
    }

    reset(start) {
      this.x = start.x;
      this.y = start.y;
      this.velocity = { x: 0, y: 0 };
      this.speedLimit = physicsConfig.maxSpeed;
      this.grounded = false;
      this.charging = false;
      this.locked = false;
      this.launchCooldown = 0;
      this.launchClearanceTimer = 0;
      this.jumpBufferTimer = 0;
      this.coyoteTimer = 0;
      this.landingTimer = 0;
      this.justLanded = false;
      this.animationState = "idle";
      this.animationTime = 0;
      this.animationClock = 0;
      this.facing = 1;
    }

    updateAnimation(deltaTime) {
      this.animationClock += deltaTime;
      this.facing = this.velocity.x < -5 ? -1 : this.velocity.x > 5 ? 1 : this.facing;

      let nextState = "idle";
      if (this.charging) {
        nextState = "interact";
      } else if (!this.grounded) {
        nextState = this.velocity.y < 0 ? "jump" : "fall";
      } else if (this.landingTimer > 0) {
        nextState = "land";
      } else if (Math.abs(this.velocity.x) > 24) {
        nextState = "run";
      }

      if (nextState !== this.animationState) {
        this.animationState = nextState;
        this.animationTime = 0;
      } else {
        this.animationTime += deltaTime;
      }
    }

    draw(context, cameraX) {
      const x = this.x - cameraX;
      const bob = this.animationState === "idle" ? Math.sin(this.animationClock * 2.8) * 1.2 : 0;
      const stride = this.animationState === "run" ? Math.sin(this.animationTime * 13) : 0;
      const centerX = x + this.width / 2;
      const squash = this.animationState === "land" ? 3 : 0;
      const bodyTop = this.y + 11 + bob + squash;
      const legSwing = stride * 5;
      const armSwing = stride * 4;

      context.save();
      if (this.animationState === "interact") {
        context.fillStyle = "rgba(255, 197, 109, 0.18)";
        context.beginPath();
        context.arc(centerX, this.y + this.height / 2, 24 + Math.sin(this.animationClock * 12) * 2, 0, Math.PI * 2);
        context.fill();
      }

      context.fillStyle = "rgba(0, 0, 0, 0.2)";
      context.beginPath();
      context.ellipse(centerX, this.y + this.height - 1, 17, 3, 0, 0, Math.PI * 2);
      context.fill();

      context.lineCap = "round";
      context.lineWidth = 4;
      context.strokeStyle = this.charging ? palette.ore : "#c5d5c9";
      context.beginPath();
      if (this.animationState === "jump") {
        context.moveTo(x + 6, bodyTop + 12);
        context.lineTo(x + 1, bodyTop + 4);
        context.moveTo(x + 22, bodyTop + 12);
        context.lineTo(x + 27, bodyTop + 4);
      } else if (this.animationState === "fall") {
        context.moveTo(x + 6, bodyTop + 12);
        context.lineTo(x - 1, bodyTop + 15);
        context.moveTo(x + 22, bodyTop + 12);
        context.lineTo(x + 29, bodyTop + 15);
      } else {
        context.moveTo(x + 6, bodyTop + 12);
        context.lineTo(x + 3 + armSwing, bodyTop + 21);
        context.moveTo(x + 22, bodyTop + 12);
        context.lineTo(x + 25 - armSwing, bodyTop + 21);
      }
      context.stroke();

      context.fillStyle = this.charging ? palette.ore : palette.player;
      context.beginPath();
      context.arc(centerX, this.y + 9 + bob + squash, 9, 0, Math.PI * 2);
      context.fill();
      context.fillRect(x + 5, bodyTop + 4, this.width - 10, this.animationState === "land" ? 16 : 19);
      context.fillStyle = palette.accent;
      context.fillRect(x + 8, this.y + 7 + bob, this.width - 16, 4);
      context.fillStyle = "#24383b";
      const blink = this.animationClock % 4.2 > 4.05;
      context.fillRect(x + (this.facing > 0 ? 16 : 8), this.y + 10 + bob, 4, blink ? 1 : 3);

      context.strokeStyle = this.charging ? palette.ore : "#c5d5c9";
      context.lineWidth = 5;
      context.beginPath();
      if (this.animationState === "land") {
        context.moveTo(x + 10, this.y + 39);
        context.lineTo(x + 7, this.y + 43);
        context.moveTo(x + 18, this.y + 39);
        context.lineTo(x + 21, this.y + 43);
      } else if (this.animationState === "jump") {
        context.moveTo(x + 10, this.y + 39);
        context.lineTo(x + 7, this.y + 44);
        context.moveTo(x + 18, this.y + 39);
        context.lineTo(x + 21, this.y + 44);
      } else if (this.animationState === "fall") {
        context.moveTo(x + 10, this.y + 39);
        context.lineTo(x + 7, this.y + 47);
        context.moveTo(x + 18, this.y + 39);
        context.lineTo(x + 21, this.y + 47);
      } else {
        context.moveTo(x + 10, this.y + 39);
        context.lineTo(x + 9 + legSwing, this.y + 46);
        context.moveTo(x + 18, this.y + 39);
        context.lineTo(x + 19 - legSwing, this.y + 46);
      }
      context.stroke();
      context.restore();
    }
  }

  window.KineticCentrifuge.register("Player", Player);
})();
