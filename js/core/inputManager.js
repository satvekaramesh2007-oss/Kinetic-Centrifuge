(() => {
  "use strict";

  class InputManager {
    constructor(target = window) {
      this.down = new Set();
      this.pressed = new Set();
      this.released = new Set();
      this.target = target;
      this.handleKeyDown = this.handleKeyDown.bind(this);
      this.handleKeyUp = this.handleKeyUp.bind(this);
      this.handleBlur = this.handleBlur.bind(this);
      target.addEventListener("keydown", this.handleKeyDown);
      target.addEventListener("keyup", this.handleKeyUp);
      target.addEventListener("blur", this.handleBlur);
    }

    normalize(key) {
      return key.toLowerCase();
    }

    handleKeyDown(event) {
      const key = this.normalize(event.key);
      if (["arrowleft", "arrowright", "arrowup", " ", "a", "d", "w", "e", "r"].includes(key)) {
        event.preventDefault();
      }
      if (!this.down.has(key)) {
        this.pressed.add(key);
      }
      this.down.add(key);
    }

    handleKeyUp(event) {
      const key = this.normalize(event.key);
      if (this.down.delete(key)) {
        this.released.add(key);
      }
    }

    handleBlur() {
      for (const key of this.down) {
        this.released.add(key);
      }
      this.down.clear();
    }

    isDown(key) {
      return this.down.has(this.normalize(key));
    }

    wasPressed(key) {
      return this.pressed.has(this.normalize(key));
    }

    wasReleased(key) {
      return this.released.has(this.normalize(key));
    }

    endFrame() {
      this.pressed.clear();
      this.released.clear();
    }

    destroy() {
      this.target.removeEventListener("keydown", this.handleKeyDown);
      this.target.removeEventListener("keyup", this.handleKeyUp);
      this.target.removeEventListener("blur", this.handleBlur);
      this.down.clear();
      this.pressed.clear();
      this.released.clear();
    }
  }

  window.KineticCentrifuge.register("InputManager", InputManager);
})();
