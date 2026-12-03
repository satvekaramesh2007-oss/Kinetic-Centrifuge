(() => {
  "use strict";

  const Kinetic = window.KineticCentrifuge;
  const { canvas: canvasConfig } = Kinetic.require("config");
  const canvas = document.getElementById("game-canvas");
  const statusElement = document.getElementById("game-status");
  const context = canvas.getContext("2d");

  if (!context) {
    statusElement.textContent = "Canvas could not be initialized in this browser.";
    return;
  }

  const eventBus = new (Kinetic.require("EventBus"))();
  const state = new (Kinetic.require("GameState"))(eventBus);
  const input = new (Kinetic.require("InputManager"))();
  const collisions = new (Kinetic.require("CollisionManager"))();
  const physics = new (Kinetic.require("PhysicsSystem"))(collisions);
  const hud = new (Kinetic.require("HUD"))(statusElement, eventBus);
  const sceneManager = new (Kinetic.require("SceneManager"))();
  const levels = [Kinetic.require("levelOne"), Kinetic.require("levelTwo")];
  const LevelScene = Kinetic.require("LevelScene");
  eventBus.on("ore:collected", ({ ore }) => state.collectOre(ore));
  let pixelRatio = 1;

  function resizeCanvas() {
    const rect = canvas.getBoundingClientRect();
    pixelRatio = Math.min(window.devicePixelRatio || 1, canvasConfig.pixelRatioLimit);
    canvas.width = Math.round(rect.width * pixelRatio);
    canvas.height = Math.round(rect.height * pixelRatio);
    context.setTransform(canvas.width / canvasConfig.width, 0, 0, canvas.height / canvasConfig.height, 0, 0);
  }

  function startLevel(index, restartMessage) {
    const levelIndex = (index + levels.length) % levels.length;
    const level = levels[levelIndex];
    state.beginLevel(levelIndex, level);
    if (restartMessage) {
      state.setStatus(restartMessage);
    }
    sceneManager.setScene(new LevelScene({
      level,
      levelIndex,
      state,
      eventBus,
      input,
      physics,
      collisionManager: collisions,
      hud,
      onRestart: startLevel,
      onComplete: completeLevel
    }));
  }

  function completeLevel(index) {
    if (index + 1 < levels.length) {
      startLevel(index + 1, `${levels[index].name} complete! Next: ${levels[index + 1].name}.`);
      return;
    }
    state.won = true;
    state.setStatus("All levels cleared! Press R to play again.");
  }

  window.addEventListener("resize", resizeCanvas);
  resizeCanvas();
  startLevel(0);

  let previousTime = 0;
  function gameLoop(timestamp) {
    const deltaTime = Math.min((timestamp - previousTime) / 1000 || 0, 1 / 30);
    previousTime = timestamp;
    state.time += deltaTime;
    sceneManager.update(deltaTime);
    sceneManager.render(context);
    input.endFrame();
    window.requestAnimationFrame(gameLoop);
  }

  window.requestAnimationFrame(gameLoop);
})();
