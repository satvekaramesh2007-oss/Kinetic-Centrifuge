(() => {
  "use strict";

  const { canvas: canvasConfig } = window.KineticCentrifuge.require("config");

  class InputManager {
    constructor(canvas, target = window) {
      this.down = new Set();
      this.pressed = new Set();
      this.released = new Set();
      this.target = target;
      this.canvas = canvas;
      this.pointer = { x: 0, y: 0 };
      this.pointerInside = false;
      this.pointerDown = false;
      this.pointerPressed = false;
      this.pointerReleased = false;
      this.pointerId = null;
      this.cancelled = false;
      this.handleKeyDown = this.handleKeyDown.bind(this);
      this.handleKeyUp = this.handleKeyUp.bind(this);
      this.handleBlur = this.handleBlur.bind(this);
      this.handlePointerDown = this.handlePointerDown.bind(this);
      this.handlePointerMove = this.handlePointerMove.bind(this);
      this.handlePointerUp = this.handlePointerUp.bind(this);
      this.handlePointerLeave = this.handlePointerLeave.bind(this);
      target.addEventListener("keydown", this.handleKeyDown);
      target.addEventListener("keyup", this.handleKeyUp);
      target.addEventListener("blur", this.handleBlur);
      if (canvas) {
        canvas.addEventListener("pointerdown", this.handlePointerDown);
        canvas.addEventListener("pointermove", this.handlePointerMove);
        canvas.addEventListener("pointerleave", this.handlePointerLeave);
        target.addEventListener("pointerup", this.handlePointerUp);
        target.addEventListener("pointercancel", this.handlePointerUp);
      }
    }

    normalize(key) {
      return key.toLowerCase();
    }

    handleKeyDown(event) {
      const key = this.normalize(event.key);
      if (["arrowleft", "arrowright", "arrowup", " ", "a", "d", "w", "e", "r", "p", "escape"].includes(key)) {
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
      this.releaseHeldInputs();
      this.pointerId = null;
      this.pointerInside = false;
    }

    releaseHeldInputs() {
      if (this.down.size > 0 || this.pointerDown) {
        this.cancelled = true;
      }
      for (const key of this.down) {
        this.released.add(key);
      }
      this.down.clear();
      if (this.pointerDown) {
        this.pointerDown = false;
        this.pointerReleased = true;
      }
      this.pointerId = null;
    }

    reset() {
      this.down.clear();
      this.pressed.clear();
      this.released.clear();
      this.pointerDown = false;
      this.pointerPressed = false;
      this.pointerReleased = false;
      this.pointerId = null;
      this.pointerInside = false;
      this.cancelled = false;
    }

    updatePointer(event) {
      if (!this.canvas) {
        return;
      }
      const rect = this.canvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) {
        this.pointerInside = false;
        return;
      }
      const x = event.clientX - rect.left;
      const y = event.clientY - rect.top;
      this.pointer.x = x * (canvasConfig.width / rect.width);
      this.pointer.y = y * (canvasConfig.height / rect.height);
      this.pointerInside = x >= 0 && x <= rect.width && y >= 0 && y <= rect.height;
    }

    handlePointerDown(event) {
      if (event.button !== 0) {
        return;
      }
      this.updatePointer(event);
      if (!this.pointerInside) {
        return;
      }
      event.preventDefault();
      this.canvas.focus();
      this.pointerDown = true;
      this.pointerPressed = true;
      this.pointerId = event.pointerId;
    }

    handlePointerMove(event) {
      this.updatePointer(event);
    }

    handlePointerUp(event) {
      if (!this.pointerDown || (this.pointerId !== null && event.pointerId !== this.pointerId)) {
        return;
      }
      this.updatePointer(event);
      this.pointerDown = false;
      this.pointerReleased = true;
      this.pointerId = null;
    }

    handlePointerLeave() {
      if (!this.pointerDown) {
        this.pointerInside = false;
      }
    }

    wasPointerPressed() {
      return this.pointerPressed;
    }

    wasPointerReleased() {
      return this.pointerReleased;
    }

    wasCancelled() {
      return this.cancelled;
    }

    pointerWorldPosition(cameraX) {
      if (!this.pointerInside) {
        return null;
      }
      return { x: this.pointer.x + cameraX, y: this.pointer.y };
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
      this.pointerPressed = false;
      this.pointerReleased = false;
      this.cancelled = false;
    }

    destroy() {
      this.target.removeEventListener("keydown", this.handleKeyDown);
      this.target.removeEventListener("keyup", this.handleKeyUp);
      this.target.removeEventListener("blur", this.handleBlur);
      if (this.canvas) {
        this.canvas.removeEventListener("pointerdown", this.handlePointerDown);
        this.canvas.removeEventListener("pointermove", this.handlePointerMove);
        this.canvas.removeEventListener("pointerleave", this.handlePointerLeave);
        this.target.removeEventListener("pointerup", this.handlePointerUp);
        this.target.removeEventListener("pointercancel", this.handlePointerUp);
      }
      this.down.clear();
      this.pressed.clear();
      this.released.clear();
      this.cancelled = false;
    }
  }

  window.KineticCentrifuge.register("InputManager", InputManager);
})();
