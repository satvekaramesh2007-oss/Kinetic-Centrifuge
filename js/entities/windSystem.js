(() => {
  "use strict";

  const Kinetic = window.KineticCentrifuge;
  const defaults = Kinetic.require("config").wind;
  const TAU = Math.PI * 2;

  function clamp(value, minimum, maximum) {
    return Math.max(minimum, Math.min(maximum, value));
  }

  function smoothStep(value) {
    return value * value * (3 - 2 * value);
  }

  class WindSystem {
    constructor(levelOptions) {
      this.settings = Object.assign({}, defaults, levelOptions);
      for (const property of [
        "baseStrength",
        "gustIntensity",
        "gustPeriod",
        "directionPeriod",
        "directionTransitionDuration",
        "phaseOffset",
        "environmentalTorque",
        "momentumGainScale",
        "particleCount"
      ]) {
        if (!Number.isFinite(this.settings[property])) {
          throw new RangeError(`Wind setting "${property}" must be finite.`);
        }
      }
      if (this.settings.baseStrength < 0 ||
          this.settings.baseStrength > 1 ||
          this.settings.gustIntensity < 0 ||
          this.settings.gustIntensity > 1 ||
          this.settings.gustPeriod <= 0 ||
          this.settings.directionPeriod <= 0 ||
          this.settings.directionTransitionDuration <= 0 ||
          this.settings.directionTransitionDuration * 2 >= this.settings.directionPeriod ||
          this.settings.environmentalTorque < 0 ||
          this.settings.momentumGainScale < 0 ||
          !Number.isInteger(this.settings.particleCount) ||
          this.settings.particleCount < 0) {
        throw new RangeError("Wind settings are outside their supported ranges.");
      }

      this.time = 0;
      this.current = {
        strength: 0,
        direction: 1,
        gust: 0
      };
      this.update(0);
    }

    update(deltaTime) {
      if (!Number.isFinite(deltaTime) || deltaTime < 0) {
        throw new RangeError("Wind update requires a finite, non-negative delta time.");
      }
      this.time += deltaTime;

      const directionStep = Math.floor(this.time / this.settings.directionPeriod);
      const directionProgress = (this.time % this.settings.directionPeriod) /
        this.settings.directionPeriod;
      const direction = directionStep % 2 === 0 ? 1 : -1;
      const transitionProgress = Math.min(
        directionProgress * this.settings.directionPeriod,
        (1 - directionProgress) * this.settings.directionPeriod
      ) / this.settings.directionTransitionDuration;
      const transitionStrength = smoothStep(clamp(transitionProgress, 0, 1));

      const gustPhase = (this.time / this.settings.gustPeriod +
        this.settings.phaseOffset / TAU) * TAU;
      const gust = Math.pow(Math.max(0, Math.sin(gustPhase)), 3);
      const backgroundVariation = 0.88 +
        0.12 * (0.5 + 0.5 * Math.sin(
          this.time * TAU / (this.settings.gustPeriod * 2) + this.settings.phaseOffset
        ));
      const gustStrength = this.settings.gustIntensity * gust * transitionStrength;
      const baseStrength = this.settings.baseStrength * backgroundVariation * transitionStrength;
      const strength = clamp(baseStrength + gustStrength, 0, 1);

      this.current = { strength, direction, gust: gustStrength };
      return this.current;
    }

    draw(context, width, height) {
      const { strength, direction } = this.current;
      if (strength <= 0) {
        return;
      }

      const speed = 42 + strength * 150;
      const directionSign = direction;
      context.save();
      context.strokeStyle = "#b7e5d7";
      context.lineWidth = 1;
      context.globalAlpha = 0.08 + strength * 0.2;
      for (let index = 0; index < this.settings.particleCount; index += 1) {
        const lane = index * 0.61803398875;
        const progress = ((lane + this.time * speed / width * directionSign) % 1 + 1) % 1;
        const x = progress * width;
        const y = 42 + ((index * 67 + this.time * (12 + strength * 20)) % (height * 0.66));
        const length = 5 + strength * 18;
        const endX = x + directionSign * length;
        context.beginPath();
        context.moveTo(x, y);
        context.lineTo(endX, y - 1);
        context.lineTo(endX - directionSign * 4, y - 3);
        context.moveTo(endX, y - 1);
        context.lineTo(endX - directionSign * 4, y + 1);
        context.stroke();
      }
      context.restore();
    }
  }

  window.KineticCentrifuge.register("WindSystem", WindSystem);
})();
