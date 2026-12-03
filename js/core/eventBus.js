(() => {
  "use strict";

  class EventBus {
    constructor() {
      this.listeners = new Map();
    }

    on(name, listener) {
      if (!this.listeners.has(name)) {
        this.listeners.set(name, new Set());
      }
      this.listeners.get(name).add(listener);
      return () => this.off(name, listener);
    }

    off(name, listener) {
      const listeners = this.listeners.get(name);
      if (listeners) {
        listeners.delete(listener);
      }
    }

    emit(name, payload) {
      const listeners = this.listeners.get(name);
      if (listeners) {
        for (const listener of listeners) {
          listener(payload);
        }
      }
    }
  }

  window.KineticCentrifuge.register("EventBus", EventBus);
})();
