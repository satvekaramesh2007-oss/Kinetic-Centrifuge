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
        "lullFirstDelay",
        "lullInterval",
        "lullDuration",
        "lullWarningDuration",
        "lullIntensity",
        "lullFadeDuration",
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
          this.settings.lullFirstDelay <= 0 ||
          this.settings.lullInterval <= this.settings.lullDuration ||
          this.settings.lullDuration <= 0 ||
          this.settings.lullWarningDuration <= 0 ||
          this.settings.lullWarningDuration >= this.settings.lullInterval - this.settings.lullDuration ||
          this.settings.lullIntensity < 0 ||
          this.settings.lullIntensity > 1 ||
          this.settings.lullFadeDuration <= 0 ||
          this.settings.lullFadeDuration * 2 >= this.settings.lullDuration ||
          !Number.isInteger(this.settings.particleCount) ||
          this.settings.particleCount < 0) {
        throw new RangeError("Wind settings are outside their supported ranges.");
      }

      this.time = 0;
      this.lullTime = 0;
      this.lullsEnabled = true;
      this.current = {
        strength: 0,
        direction: 1,
        gust: 0,
        lull: 0,
        lullsEnabled: true,
        lullActive: false,
        lullWarning: false,
        lullStartsIn: this.settings.lullFirstDelay,
        lullSecondsRemaining: 0
      };
      this.update(0);
    }

    setLullsEnabled(enabled) {
      if (typeof enabled !== "boolean") {
        throw new TypeError("Wind-lull availability must be a boolean.");
      }
      if (this.lullsEnabled === enabled) {
        return;
      }
      this.lullsEnabled = enabled;
      if (enabled) {
        this.lullTime = 0;
      }
      this.update(0);
    }

    update(deltaTime) {
      if (!Number.isFinite(deltaTime) || deltaTime < 0) {
        throw new RangeError("Wind update requires a finite, non-negative delta time.");
      }
      this.time += deltaTime;
      if (this.lullsEnabled) {
        this.lullTime += deltaTime;
      }

      const directionStep = Math.floor(this.time / this.settings.directionPeriod);
      const directionProgress = (this.time % this.settings.directionPeriod) /
        this.settings.directionPeriod;
      const direction = directionStep % 2 === 0 ? 1 : -1;
      const transitionProgress = Math.min(
        directionProgress * this.settings.directionPeriod,
        (1 - directionProgress) * this.settings.directionPeriod
      ) / this.settings.directionTransitionDuration;
      const transitionStrength = smoothStep(clamp(transitionProgress, 0, 1));

      const timeSinceFirstLull = this.lullsEnabled
        ? this.lullTime - this.settings.lullFirstDelay
        : -1;
      const lullCycleTime = timeSinceFirstLull < 0
        ? -1
        : timeSinceFirstLull % this.settings.lullInterval;
      const lullActive = lullCycleTime >= 0 && lullCycleTime < this.settings.lullDuration;
      const lullSecondsRemaining = lullActive
        ? this.settings.lullDuration - lullCycleTime
        : 0;
      const lullStartsIn = timeSinceFirstLull < 0
        ? this.lullsEnabled
          ? this.settings.lullFirstDelay - this.lullTime
          : 0
        : this.settings.lullInterval - lullCycleTime;
      const lullWarning = !lullActive &&
        lullStartsIn <= this.settings.lullWarningDuration;
      const lullEdgeProgress = lullActive
        ? Math.min(lullCycleTime, lullSecondsRemaining) / this.settings.lullFadeDuration
        : 0;
      const lull = this.settings.lullIntensity *
        smoothStep(clamp(lullEdgeProgress, 0, 1));

      const gustPhase = (this.time / this.settings.gustPeriod +
        this.settings.phaseOffset / TAU) * TAU;
      const gust = Math.pow(Math.max(0, Math.sin(gustPhase)), 3);
      const backgroundVariation = 0.88 +
        0.12 * (0.5 + 0.5 * Math.sin(
          this.time * TAU / (this.settings.gustPeriod * 2) + this.settings.phaseOffset
        ));
      const lullSupport = 1 - lull;
      const gustStrength = this.settings.gustIntensity * gust * transitionStrength * lullSupport;
      const baseStrength = this.settings.baseStrength * backgroundVariation *
        transitionStrength * lullSupport;
      const strength = clamp(baseStrength + gustStrength, 0, 1);

      this.current = {
        strength,
        direction,
        gust: gustStrength,
        lull,
        lullsEnabled: this.lullsEnabled,
        lullActive,
        lullWarning,
        lullStartsIn: Math.max(0, lullStartsIn),
        lullSecondsRemaining
      };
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
