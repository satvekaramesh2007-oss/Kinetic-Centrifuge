(() => {
  "use strict";

  class SceneManager {
    constructor() {
      this.activeScene = null;
    }

    setScene(scene) {
      if (this.activeScene && typeof this.activeScene.destroy === "function") {
        this.activeScene.destroy();
      }
      this.activeScene = scene;
      if (scene && typeof scene.enter === "function") {
        scene.enter();
      }
    }

    update(deltaTime) {
      if (this.activeScene) {
        this.activeScene.update(deltaTime);
      }
    }

    render(context) {
      if (this.activeScene) {
        this.activeScene.render(context);
      }
    }
  }

  window.KineticCentrifuge.register("SceneManager", SceneManager);
})();
