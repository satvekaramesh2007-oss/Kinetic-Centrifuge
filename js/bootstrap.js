(() => {
  "use strict";

  const REQUIRED_MODULES = [
    "config",
    "assets",
    "EventBus",
    "GameState",
    "InputManager",
    "CollisionManager",
    "PhysicsSystem",
    "RotationalBody",
    "Player",
    "Centrifuge",
    "DensityDrum",
    "Ore",
    "OreManager",
    "CollectorRing",
    "CoupledGear",
    "GearTrain",
    "WindSystem",
    "WindMechanics",
    "TutorialGuide",
    "levelOne",
    "levelTwo",
    "HUD",
    "LevelScene",
    "SceneManager"
  ];

  function isPositiveFiniteNumber(value) {
    return Number.isFinite(value) && value > 0;
  }

  function isValidOre(ore, gameConfig) {
    const type = ore && gameConfig.oreTypes && gameConfig.oreTypes[ore.type];
    const density = ore && ore.density === undefined && type ? type.density : ore && ore.density;
    return Boolean(
      ore &&
      type &&
      Number.isFinite(ore.x) &&
      Number.isFinite(ore.y) &&
      Number.isFinite(density) &&
      density > 0 &&
      Array.isArray(gameConfig.oreDestinations) &&
      gameConfig.oreDestinations.some((destination) =>
        density >= destination.minDensity &&
        (destination.maxDensity === null || density < destination.maxDensity)
      )
    );
  }

  function isValidRing(ring, gameConfig) {
    return Boolean(
      ring &&
      typeof ring.id === "string" &&
      ring.id.length > 0 &&
      Number.isFinite(ring.x) &&
      Number.isFinite(ring.y) &&
      isPositiveFiniteNumber(ring.radius) &&
      Number.isInteger(ring.capacity) &&
      ring.capacity > 0 &&
      Array.isArray(gameConfig.oreDestinations) &&
      gameConfig.oreDestinations.some((destination) => destination.id === ring.destinationId)
    );
  }

  function isValidGear(gear, ringIds) {
    const ringConnections = gear && gear.ringConnections === undefined ? [] : gear && gear.ringConnections;
    return Boolean(
      gear &&
      typeof gear.id === "string" &&
      gear.id.length > 0 &&
      Number.isFinite(gear.x) &&
      Number.isFinite(gear.y) &&
      isPositiveFiniteNumber(gear.radius) &&
      Number.isInteger(gear.teeth) &&
      gear.teeth >= 4 &&
      (gear.direction === undefined || gear.direction === 1 || gear.direction === -1) &&
      (gear.phaseOffset === undefined || Number.isFinite(gear.phaseOffset)) &&
      Array.isArray(ringConnections) &&
      ringConnections.every((connection) =>
        connection &&
        ringIds.has(connection.ringId) &&
        isPositiveFiniteNumber(connection.ratio) &&
        (connection.direction === 1 || connection.direction === -1)
      ) &&
      (gear.inputSource === "centrifuge"
        ? !gear.drivenBy &&
          (gear.inputRatio === undefined || isPositiveFiniteNumber(gear.inputRatio))
        : typeof gear.drivenBy === "string" &&
          (gear.connectionType === undefined ||
            ["external", "internal", "belt", "crossed-belt"].includes(gear.connectionType)) &&
          (gear.ratio === undefined || isPositiveFiniteNumber(gear.ratio)))
    );
  }

  function isValidGearNetwork(level) {
    if (!Array.isArray(level.gears) || level.gears.length === 0) {
      return false;
    }

    const gearIds = new Set(level.gears.map((gear) => gear && gear.id));
    const ringIds = new Set(level.rings.map((ring) => ring.id));
    if (gearIds.size !== level.gears.length ||
        !level.gears.every((gear) => isValidGear(gear, ringIds))) {
      return false;
    }

    const ringDrivers = new Set();
    for (const gear of level.gears) {
      for (const connection of gear.ringConnections || []) {
        if (ringDrivers.has(connection.ringId)) {
          return false;
        }
        ringDrivers.add(connection.ringId);
      }
    }
    for (const link of level.ringLinks || []) {
      if (ringDrivers.has(link.ringId)) {
        return false;
      }
      ringDrivers.add(link.ringId);
    }
    if (ringDrivers.size !== ringIds.size) {
      return false;
    }

    const ringDriverById = new Map();
    for (const gear of level.gears) {
      for (const connection of gear.ringConnections || []) {
        ringDriverById.set(connection.ringId, null);
      }
    }
    for (const link of level.ringLinks || []) {
      ringDriverById.set(link.ringId, link.sourceRingId);
    }
    const visited = new Set();
    const visiting = new Set();
    function reachesGear(gear) {
      if (visited.has(gear.id)) {
        return true;
      }
      if (visiting.has(gear.id)) {
        return false;
      }
      visiting.add(gear.id);
      if (gear.inputSource === "centrifuge") {
        if (gear.drivenBy) {
          return false;
        }
      } else {
        const parent = level.gears.find((candidate) => candidate.id === gear.drivenBy);
        if (!parent || !reachesGear(parent)) {
          return false;
        }
      }
      visiting.delete(gear.id);
      visited.add(gear.id);
      return true;
    }

    if (!level.gears.some((gear) => gear.inputSource === "centrifuge") ||
        !level.gears.every(reachesGear)) {
      return false;
    }

    const visitedRings = new Set();
    const visitingRings = new Set();
    function ringReachesGear(ringId) {
      if (visitedRings.has(ringId)) {
        return true;
      }
      if (visitingRings.has(ringId)) {
        return false;
      }
      visitingRings.add(ringId);
      const sourceRingId = ringDriverById.get(ringId);
      if (sourceRingId && !ringReachesGear(sourceRingId)) {
        return false;
      }
      visitingRings.delete(ringId);
      visitedRings.add(ringId);
      return true;
    }
    return Array.from(ringIds).every(ringReachesGear);
  }

  function isValidWind(levelWind, gameConfig) {
    if (!levelWind || typeof levelWind !== "object" || Array.isArray(levelWind)) {
      return false;
    }
    const wind = Object.assign({}, gameConfig.wind, levelWind);
    return Number.isFinite(wind.baseStrength) &&
      wind.baseStrength >= 0 &&
      wind.baseStrength <= 1 &&
      Number.isFinite(wind.gustIntensity) &&
      wind.gustIntensity >= 0 &&
      wind.gustIntensity <= 1 &&
      isPositiveFiniteNumber(wind.gustPeriod) &&
      isPositiveFiniteNumber(wind.directionPeriod) &&
      isPositiveFiniteNumber(wind.directionTransitionDuration) &&
      wind.directionTransitionDuration * 2 < wind.directionPeriod &&
      Number.isFinite(wind.phaseOffset) &&
      Number.isFinite(wind.environmentalTorque) &&
      wind.environmentalTorque >= 0 &&
      Number.isFinite(wind.momentumGainScale) &&
      wind.momentumGainScale >= 0 &&
      isPositiveFiniteNumber(wind.lullFirstDelay) &&
      isPositiveFiniteNumber(wind.lullInterval) &&
      isPositiveFiniteNumber(wind.lullDuration) &&
      wind.lullDuration < wind.lullInterval &&
      isPositiveFiniteNumber(wind.lullWarningDuration) &&
      wind.lullWarningDuration < wind.lullInterval - wind.lullDuration &&
      Number.isFinite(wind.lullIntensity) &&
      wind.lullIntensity >= 0 &&
      wind.lullIntensity <= 1 &&
      isPositiveFiniteNumber(wind.lullFadeDuration) &&
      wind.lullFadeDuration * 2 < wind.lullDuration &&
      Number.isInteger(wind.particleCount) &&
      wind.particleCount >= 0;
  }

  function isValidGearSynchronization(settings) {
    return settings === undefined ||
      Boolean(
        settings &&
        typeof settings === "object" &&
        !Array.isArray(settings) &&
        isPositiveFiniteNumber(settings.phaseStiffness)
      );
  }

  function isValidLaneConfiguration(level, canvasHeight, gameConfig) {
    if (level.lanes === undefined) {
      return level.ores.every((ore) => !ore.laneId) &&
        level.rings.every((ring) => !ring.laneId);
    }
    if (!Array.isArray(level.lanes) || level.lanes.length < 2) {
      return false;
    }

    const laneIds = new Set(level.lanes.map((lane) => lane && lane.id));
    if (laneIds.size !== level.lanes.length) {
      return false;
    }
    const ringById = new Map(level.rings.map((ring) => [ring.id, ring]));
    const ringAssignments = new Set();
    let requiredOres = 0;
    for (const lane of level.lanes) {
      if (!lane ||
          typeof lane.id !== "string" ||
          lane.id.length === 0 ||
          typeof lane.label !== "string" ||
          lane.label.length === 0 ||
          !Number.isFinite(lane.top) ||
          !Number.isFinite(lane.bottom) ||
          lane.top < 0 ||
          lane.bottom <= lane.top ||
          lane.bottom > canvasHeight ||
          typeof lane.color !== "string" ||
          typeof lane.tint !== "string" ||
          !Number.isInteger(lane.requiredOres) ||
          lane.requiredOres <= 0 ||
          typeof lane.targetRingId !== "string") {
        return false;
      }

      const laneOres = level.ores.filter((ore) => ore.laneId === lane.id);
      const laneRings = level.rings.filter((ring) => ring.laneId === lane.id);
      const targetRing = ringById.get(lane.targetRingId);
      if (laneOres.length < lane.requiredOres ||
          laneRings.length === 0 ||
          !targetRing ||
          targetRing.laneId !== lane.id ||
          targetRing.laneTarget !== true ||
          !laneOres.every((ore) =>
            ore.y - (ore.radius || 10) >= lane.top &&
            ore.y + (ore.radius || 10) <= lane.bottom
          )) {
        return false;
      }

      for (const ore of laneOres) {
        const destination = gameConfig.oreDestinations.find((candidate) =>
          ore.density >= candidate.minDensity &&
          (candidate.maxDensity === null || ore.density < candidate.maxDensity)
        );
        if (!destination ||
            !laneRings.some((ring) => ring.destinationId === destination.id)) {
          return false;
        }
      }

      for (const ring of laneRings) {
        const assignmentKey = `${lane.id}:${ring.destinationId}`;
        if (ringAssignments.has(assignmentKey)) {
          return false;
        }
        ringAssignments.add(assignmentKey);
      }
      requiredOres += lane.requiredOres;
    }

    return level.ores.every((ore) => laneIds.has(ore.laneId)) &&
      level.rings.every((ring) => laneIds.has(ring.laneId)) &&
      requiredOres === level.requiredOres;
  }

  function isValidLevel(level, canvasWidth, canvasHeight, gameConfig) {
    return Boolean(
      level &&
      typeof level.name === "string" &&
      isPositiveFiniteNumber(level.worldWidth) &&
      level.worldWidth >= canvasWidth &&
      (level.challengeDuration === undefined ||
        isPositiveFiniteNumber(level.challengeDuration)) &&
      isValidGearSynchronization(level.gearSynchronization) &&
      level.start &&
      Number.isFinite(level.start.x) &&
      Number.isFinite(level.start.y) &&
      level.centrifuge &&
      Number.isFinite(level.centrifuge.x) &&
      Number.isFinite(level.centrifuge.y) &&
      (level.centrifuge.initialAngularVelocity === undefined ||
        (Number.isFinite(level.centrifuge.initialAngularVelocity) &&
          level.centrifuge.initialAngularVelocity >= 0 &&
          level.centrifuge.initialAngularVelocity <= gameConfig.centrifuge.maxAngularSpeed)) &&
      (level.centrifuge.initialWindMomentum === undefined ||
        (Number.isFinite(level.centrifuge.initialWindMomentum) &&
          level.centrifuge.initialWindMomentum >= 0 &&
          level.centrifuge.initialWindMomentum <= gameConfig.centrifuge.maxWindMomentum)) &&
      (level.centrifuge.initialRotationPhase === undefined ||
        Number.isFinite(level.centrifuge.initialRotationPhase)) &&
      (level.centrifuge.inertia === undefined ||
        isPositiveFiniteNumber(level.centrifuge.inertia)) &&
      (level.centrifuge.angularFriction === undefined ||
        isPositiveFiniteNumber(level.centrifuge.angularFriction)) &&
      Array.isArray(level.platforms) &&
      Array.isArray(level.drums) &&
      Array.isArray(level.ores) &&
      level.ores.every((ore) => isValidOre(ore, gameConfig)) &&
      Array.isArray(level.rings) &&
      level.rings.length > 0 &&
      level.rings.every((ring) => isValidRing(ring, gameConfig)) &&
      new Set(level.rings.map((ring) => ring.id)).size === level.rings.length &&
      Array.isArray(gameConfig.oreDestinations) &&
      gameConfig.oreDestinations.every((destination) =>
        level.rings.some((ring) => ring.destinationId === destination.id)
      ) &&
      Array.isArray(level.ringLinks) &&
      level.ringLinks.every((link) =>
        link &&
        level.rings.some((ring) => ring.id === link.sourceRingId) &&
        level.rings.some((ring) => ring.id === link.ringId) &&
        link.sourceRingId !== link.ringId &&
        isPositiveFiniteNumber(link.ratio) &&
        (link.direction === 1 || link.direction === -1) &&
        (link.phaseOffset === undefined || Number.isFinite(link.phaseOffset)) &&
        ["external", "internal", "belt", "crossed-belt"].includes(link.connectionType)
      ) &&
      isValidGearNetwork(level) &&
      isValidWind(level.wind, gameConfig) &&
      Number.isInteger(level.requiredOres) &&
      level.requiredOres >= 0 &&
      level.requiredOres <= level.ores.length &&
      isValidLaneConfiguration(level, canvasHeight, gameConfig)
    );
  }

  function reportFailure(statusElement, message, error) {
    if (error) {
      console.error(`[Kinetic Centrifuge] ${message}`, error);
    } else {
      console.error(`[Kinetic Centrifuge] ${message}`);
    }
    if (statusElement) {
      statusElement.textContent = "Game could not start. See the browser console for details.";
    }
  }

  function validateStartup() {
    const errors = [];
    const canvas = document.getElementById("game-canvas");
    const statusElement = document.getElementById("game-status");
    const tutorialElements = {
      panel: document.getElementById("tutorial-guide"),
      title: document.getElementById("tutorial-step-title"),
      instruction: document.getElementById("tutorial-step-instruction")
    };
    const completionElements = {
      panel: document.getElementById("completion-overlay"),
      kicker: document.getElementById("completion-kicker"),
      title: document.getElementById("completion-title"),
      message: document.getElementById("completion-message"),
      hint: document.getElementById("completion-hint"),
      statistics: document.getElementById("completion-stats"),
      continueButton: document.getElementById("continue-level"),
      restartButton: document.getElementById("restart-level"),
      menuButton: document.getElementById("completion-menu")
    };
    const pauseElements = {
      panel: document.getElementById("pause-overlay"),
      statistics: document.getElementById("pause-stats"),
      resumeButton: document.getElementById("resume-game"),
      restartButton: document.getElementById("restart-paused-level"),
      menuButton: document.getElementById("pause-main-menu")
    };
    const failureElements = {
      panel: document.getElementById("failure-overlay"),
      title: document.getElementById("failure-title"),
      message: document.getElementById("failure-message"),
      statistics: document.getElementById("failure-stats"),
      retryButton: document.getElementById("retry-failed-level"),
      levelSelectButton: document.getElementById("failure-level-select"),
      menuButton: document.getElementById("failure-main-menu")
    };
    const navigationElements = {
      overlay: document.getElementById("navigation-overlay"),
      gameShell: document.querySelector(".game-shell"),
      mainMenu: document.getElementById("main-menu-screen"),
      levelSelect: document.getElementById("level-select-screen"),
      instructions: document.getElementById("instructions-screen"),
      exit: document.getElementById("exit-screen"),
      playButton: document.getElementById("play-button"),
      levelSelectButton: document.getElementById("open-level-select"),
      instructionsButton: document.getElementById("open-instructions"),
      exitButton: document.getElementById("exit-game"),
      selectLevelOneButton: document.getElementById("select-level-one"),
      selectLevelTwoButton: document.getElementById("select-level-two"),
      instructionsPlayButton: document.getElementById("instructions-play"),
      pauseButton: document.getElementById("pause-game"),
      backButtons: Array.from(document.querySelectorAll("[data-menu-back]"))
    };
    const telemetryElements = {
      panel: document.getElementById("live-hud"),
      levelName: document.getElementById("hud-level-name"),
      objectives: document.getElementById("hud-objectives"),
      player: document.getElementById("hud-player"),
      spin: document.getElementById("hud-spin"),
      momentum: document.getElementById("hud-momentum"),
      alignment: document.getElementById("hud-alignment"),
      ore: document.getElementById("hud-ore"),
      rings: document.getElementById("hud-rings"),
      gears: document.getElementById("hud-gears"),
      wind: document.getElementById("hud-wind")
    };
    const modules = Object.create(null);
    let context = null;
    let contextCreationFailed = false;

    if (!canvas) {
      errors.push({ component: "#game-canvas", reason: "Canvas element was not found in the document." });
    } else if (typeof canvas.getContext !== "function") {
      errors.push({ component: "#game-canvas", reason: "Element does not provide the Canvas API." });
    } else {
      try {
        context = canvas.getContext("2d");
      } catch (error) {
        contextCreationFailed = true;
        errors.push({ component: "Canvas 2D context", reason: "Could not create the rendering context.", error });
      }
      if ((!context || typeof context.setTransform !== "function") && !contextCreationFailed) {
        errors.push({ component: "Canvas 2D context", reason: "The browser did not provide a 2D rendering context." });
      }
    }

    if (!statusElement) {
      errors.push({ component: "#game-status", reason: "Status element was not found in the document." });
    }
    for (const [name, element] of Object.entries({
      "#tutorial-guide": tutorialElements.panel,
      "#tutorial-step-title": tutorialElements.title,
      "#tutorial-step-instruction": tutorialElements.instruction,
      "#completion-overlay": completionElements.panel,
      "#completion-kicker": completionElements.kicker,
      "#completion-title": completionElements.title,
      "#completion-message": completionElements.message,
      "#completion-hint": completionElements.hint,
      "#completion-stats": completionElements.statistics,
      "#continue-level": completionElements.continueButton,
      "#restart-level": completionElements.restartButton,
      "#completion-menu": completionElements.menuButton,
      "#pause-overlay": pauseElements.panel,
      "#pause-stats": pauseElements.statistics,
      "#resume-game": pauseElements.resumeButton,
      "#restart-paused-level": pauseElements.restartButton,
      "#pause-main-menu": pauseElements.menuButton,
      "#failure-overlay": failureElements.panel,
      "#failure-title": failureElements.title,
      "#failure-message": failureElements.message,
      "#failure-stats": failureElements.statistics,
      "#retry-failed-level": failureElements.retryButton,
      "#failure-level-select": failureElements.levelSelectButton,
      "#failure-main-menu": failureElements.menuButton,
      "#navigation-overlay": navigationElements.overlay,
      ".game-shell": navigationElements.gameShell,
      "#main-menu-screen": navigationElements.mainMenu,
      "#level-select-screen": navigationElements.levelSelect,
      "#instructions-screen": navigationElements.instructions,
      "#exit-screen": navigationElements.exit,
      "#play-button": navigationElements.playButton,
      "#open-level-select": navigationElements.levelSelectButton,
      "#open-instructions": navigationElements.instructionsButton,
      "#exit-game": navigationElements.exitButton,
      "#select-level-one": navigationElements.selectLevelOneButton,
      "#select-level-two": navigationElements.selectLevelTwoButton,
      "#instructions-play": navigationElements.instructionsPlayButton,
      "#pause-game": navigationElements.pauseButton,
      "#live-hud": telemetryElements.panel,
      "#hud-level-name": telemetryElements.levelName,
      "#hud-objectives": telemetryElements.objectives,
      "#hud-player": telemetryElements.player,
      "#hud-spin": telemetryElements.spin,
      "#hud-momentum": telemetryElements.momentum,
      "#hud-alignment": telemetryElements.alignment,
      "#hud-ore": telemetryElements.ore,
      "#hud-rings": telemetryElements.rings,
      "#hud-gears": telemetryElements.gears,
      "#hud-wind": telemetryElements.wind
    })) {
      if (!element) {
        errors.push({ component: name, reason: "A required game interface element was not found in the document." });
      }
    }
    if (navigationElements.backButtons.length !== 3) {
      errors.push({
        component: "[data-menu-back]",
        reason: "The navigation screens are missing one or more back-to-menu controls."
      });
    }
    if (typeof window.requestAnimationFrame !== "function") {
      errors.push({ component: "requestAnimationFrame", reason: "This browser does not support the game loop API." });
    }

    const registry = window.KineticCentrifuge;
    if (!registry || typeof registry.require !== "function") {
      errors.push({ component: "game module registry", reason: "The module registry was not initialized." });
      for (const name of REQUIRED_MODULES) {
        errors.push({ component: `game module "${name}"`, reason: "Cannot load it without the module registry." });
      }
    } else {
      for (const name of REQUIRED_MODULES) {
        try {
          const module = registry.require(name);
          if (module === undefined || module === null) {
            errors.push({ component: `game module "${name}"`, reason: "The module was registered without an implementation." });
          } else {
            modules[name] = module;
          }
        } catch (error) {
          errors.push({ component: `game module "${name}"`, reason: "The module is missing or failed to load.", error });
        }
      }
    }

    if (modules.config) {
      const canvasConfig = modules.config.canvas;
      if (!canvasConfig ||
          !isPositiveFiniteNumber(canvasConfig.width) ||
          !isPositiveFiniteNumber(canvasConfig.height) ||
          !isPositiveFiniteNumber(canvasConfig.pixelRatioLimit)) {
        errors.push({
          component: "config.canvas",
          reason: "Canvas width, height, and pixel ratio limit must be positive finite numbers."
        });
      } else {
        if (!modules.config.oreTypes || !Array.isArray(modules.config.oreDestinations) ||
            modules.config.oreDestinations.length === 0) {
          errors.push({
            component: "config.oreTypes",
            reason: "Ore types and density destinations must be configured."
          });
        }
        if (!modules.config.centrifuge ||
            !isPositiveFiniteNumber(modules.config.centrifuge.minimumCentrifugalForce) ||
            !isPositiveFiniteNumber(modules.config.centrifuge.minOperatingSpeed) ||
            !isPositiveFiniteNumber(modules.config.centrifuge.lullStallSpeed) ||
            modules.config.centrifuge.lullStallSpeed >= modules.config.centrifuge.minOperatingSpeed ||
            !isPositiveFiniteNumber(modules.config.centrifuge.lullStallDuration) ||
            !isPositiveFiniteNumber(modules.config.centrifuge.lullStallRecoveryRate)) {
          errors.push({
            component: "config.centrifuge",
            reason: "Minimum centrifugal force and wind-lull stall settings must be positive finite numbers."
          });
        }
        if (!modules.config.gearTrain ||
            !isPositiveFiniteNumber(modules.config.gearTrain.minimumRingSpeed) ||
            !isPositiveFiniteNumber(modules.config.gearTrain.gearInertia) ||
            !isPositiveFiniteNumber(modules.config.gearTrain.ringInertia) ||
            !isPositiveFiniteNumber(modules.config.gearTrain.gearFriction) ||
            !isPositiveFiniteNumber(modules.config.gearTrain.ringFriction) ||
            !isPositiveFiniteNumber(modules.config.gearTrain.maximumGearTorque) ||
            !isPositiveFiniteNumber(modules.config.gearTrain.maximumRingTorque) ||
            !isPositiveFiniteNumber(modules.config.gearTrain.maximumSourceLoadTorque) ||
            !isPositiveFiniteNumber(modules.config.gearTrain.maximumAngularAcceleration) ||
            !isPositiveFiniteNumber(modules.config.gearTrain.maximumAngularSpeed) ||
            !isPositiveFiniteNumber(modules.config.gearTrain.synchronizationSpeedTolerance) ||
            !isPositiveFiniteNumber(modules.config.gearTrain.synchronizationPhaseTolerance) ||
            !isPositiveFiniteNumber(modules.config.gearTrain.couplingStiffness) ||
            !isPositiveFiniteNumber(modules.config.gearTrain.phaseStiffness)) {
          errors.push({
            component: "config.gearTrain",
            reason: "Gear train inertia, torque, speed, and synchronization values must be positive finite numbers."
          });
        }
        for (const levelName of ["levelOne", "levelTwo"]) {
          if (modules[levelName] &&
              !isValidLevel(modules[levelName], canvasConfig.width, canvasConfig.height, modules.config)) {
            errors.push({
              component: `config.${levelName}`,
              reason: "Level data is incomplete or does not meet the game configuration."
            });
          }
        }
      }
    }

    if (errors.length > 0) {
      console.error("[Kinetic Centrifuge] Startup validation failed; the game loop was not started.");
      for (const error of errors) {
        if (error.error) {
          console.error(`[Kinetic Centrifuge] ${error.component}: ${error.reason}`, error.error);
        } else {
          console.error(`[Kinetic Centrifuge] ${error.component}: ${error.reason}`);
        }
      }
      if (statusElement) {
        statusElement.textContent = "Game could not start. See the browser console for details.";
      }
      return null;
    }

    return {
      canvas,
      context,
      statusElement,
      tutorialElements,
      completionElements,
      pauseElements,
      failureElements,
      navigationElements,
      telemetryElements,
      modules
    };
  }

  function initializeGame() {
    const startup = validateStartup();
    if (!startup) {
      return false;
    }

    const {
      canvas,
      context,
      statusElement,
      tutorialElements,
      completionElements,
      pauseElements,
      failureElements,
      navigationElements,
      telemetryElements,
      modules
    } = startup;
    let input = null;
    let hud = null;
    let resizeCanvas = null;
    let navigationHideTimer = null;
    const buttonHandlers = [];

    try {
      const canvasConfig = modules.config.canvas;
      const eventBus = new modules.EventBus();
      const state = new modules.GameState(eventBus);
      input = new modules.InputManager(canvas);
      const collisions = new modules.CollisionManager();
      const physics = new modules.PhysicsSystem(collisions);
      hud = new modules.HUD(statusElement, eventBus, telemetryElements);
      const sceneManager = new modules.SceneManager();
      const levels = [modules.levelOne, modules.levelTwo];
      const navigationScreens = [
        navigationElements.mainMenu,
        navigationElements.levelSelect,
        navigationElements.instructions,
        navigationElements.exit
      ];

      function showNavigationScreen(screenId) {
        if (navigationHideTimer !== null) {
          window.clearTimeout(navigationHideTimer);
          navigationHideTimer = null;
        }
        navigationElements.overlay.hidden = false;
        navigationElements.overlay.classList.remove("is-leaving");
        for (const screen of navigationScreens) {
          screen.hidden = screen.id !== screenId;
        }
        const activeScreen = navigationScreens.find((screen) => screen.id === screenId);
        const firstAction = activeScreen && activeScreen.querySelector("button");
        if (firstAction) {
          firstAction.focus();
        }
      }

      function hideNavigationOverlay() {
        if (navigationElements.overlay.hidden) {
          return;
        }
        navigationElements.overlay.classList.add("is-leaving");
        if (navigationHideTimer !== null) {
          window.clearTimeout(navigationHideTimer);
        }
        navigationHideTimer = window.setTimeout(() => {
          if (navigationElements.overlay.classList.contains("is-leaving")) {
            navigationElements.overlay.hidden = true;
          }
          navigationHideTimer = null;
        }, 190);
      }

      function setPlayingInterface(isPlaying) {
        navigationElements.gameShell.classList.toggle("menu-open", !isPlaying);
        telemetryElements.panel.hidden = !isPlaying;
        navigationElements.pauseButton.hidden = !isPlaying;
      }

      function formatDuration(seconds) {
        const totalSeconds = Math.max(0, Math.floor(seconds));
        return `${Math.floor(totalSeconds / 60)}:${String(totalSeconds % 60).padStart(2, "0")}`;
      }

      function renderRunStatistics(container, statistics) {
        container.replaceChildren();
        const rows = [
          ["Time", formatDuration(statistics.elapsedSeconds)],
          ["Ores", `${statistics.collected}/${statistics.requiredOres}`],
          ["Separated", statistics.separated],
          ["Delivered", statistics.delivered],
          ["Still mixed", statistics.mixed],
          ["Misrouted", statistics.misrouted]
        ];
        if (statistics.requiredTargets > 0) {
          rows.push(["Targets", `${statistics.visitedTargets}/${statistics.requiredTargets}`]);
          for (const lane of statistics.lanes) {
            rows.push([lane.label, `${lane.delivered}/${lane.required}`]);
          }
        }
        if (Number.isFinite(statistics.remainingSeconds)) {
          rows.push(["Time left", formatDuration(statistics.remainingSeconds)]);
        }
        for (const [label, value] of rows) {
          const item = document.createElement("div");
          const title = document.createElement("span");
          const result = document.createElement("strong");
          item.className = "outcome-stat";
          title.textContent = label;
          result.textContent = String(value);
          item.append(title, result);
          container.append(item);
        }
      }

      function objectivesSatisfied(index, statistics) {
        const level = levels[index];
        if (!level ||
            !statistics ||
            statistics.requiredOres !== level.requiredOres ||
            !Number.isInteger(statistics.collected) ||
            statistics.collected < level.requiredOres ||
            !Number.isInteger(statistics.delivered) ||
            statistics.delivered < level.requiredOres) {
          return false;
        }
        if (!level.lanes) {
          return statistics.requiredTargets === 0;
        }
        const laneStats = new Map(
          Array.isArray(statistics.lanes)
            ? statistics.lanes.map((lane) => [lane.id, lane])
            : []
        );
        return statistics.requiredTargets === level.lanes.length &&
          statistics.visitedTargets >= level.lanes.length &&
          level.lanes.every((lane) => {
            const progress = laneStats.get(lane.id);
            return progress &&
              progress.required === lane.requiredOres &&
              progress.delivered >= lane.requiredOres;
          });
      }

      eventBus.on("ore:collected", ({ ore }) => state.collectOre(ore));
      eventBus.on("tutorial:progress", (progress) => {
        tutorialElements.panel.hidden = false;
        tutorialElements.title.textContent =
          `Step ${progress.step}/${progress.total}: ${progress.title}`;
        tutorialElements.instruction.textContent = progress.instruction;
      });
      eventBus.on("tutorial:completed", () => {
        tutorialElements.panel.hidden = true;
      });
      eventBus.on("level:started", () => {
        tutorialElements.panel.hidden = true;
        completionElements.panel.hidden = true;
        pauseElements.panel.hidden = true;
        failureElements.panel.hidden = true;
      });

      resizeCanvas = () => {
        const rect = canvas.getBoundingClientRect();
        const pixelRatio = Math.min(window.devicePixelRatio || 1, canvasConfig.pixelRatioLimit);
        canvas.width = Math.round(rect.width * pixelRatio);
        canvas.height = Math.round(rect.height * pixelRatio);
        context.setTransform(canvas.width / canvasConfig.width, 0, 0, canvas.height / canvasConfig.height, 0, 0);
      };

      function startLevel(index, restartMessage) {
        const levelIndex = (index + levels.length) % levels.length;
        const level = levels[levelIndex];
        input.reset();
        setPlayingInterface(true);
        hideNavigationOverlay();
        state.beginLevel(levelIndex, level);
        if (restartMessage) {
          state.setStatus(restartMessage);
        }
        sceneManager.setScene(new modules.LevelScene({
          level,
          levelIndex,
          state,
          eventBus,
          input,
          physics,
          collisionManager: collisions,
          hud,
          onComplete: completeLevel,
          onFailure: failLevel
        }));
        sceneManager.update(0);
      }

      function completeLevel(index, statistics) {
        if (!objectivesSatisfied(index, statistics) ||
            !state.completeLevel(index === levels.length - 1, statistics)) {
          state.setStatus("Victory could not be confirmed because the level objectives are incomplete.");
          return false;
        }
        renderRunStatistics(completionElements.statistics, statistics);
        if (index === 0) {
          state.setStatus("Tutorial complete! Continue to Pressure Works or restart.");
          completionElements.kicker.textContent = "LEVEL 1 COMPLETE";
          completionElements.title.textContent = "Tutorial mastered!";
          completionElements.message.textContent =
            `You mastered the crank, aligned the drums, and sorted at least ${state.requiredOres} ores into the correct rings.`;
          completionElements.continueButton.textContent = `Continue to ${levels[1].name}`;
          completionElements.restartButton.textContent = "Restart tutorial";
          completionElements.hint.textContent = "Pressure Works adds two lanes, linked gears, and a wind-lull timer.";
          completionElements.panel.hidden = false;
          completionElements.continueButton.focus();
          return true;
        }
        state.setStatus("Both pressure targets cleared! Choose a new run or return to the menu.");
        completionElements.kicker.textContent = "ALL TARGETS CLEARED";
        completionElements.title.textContent = "Pressure Works mastered!";
        completionElements.message.textContent =
          `Both lanes met their quotas and targets. You routed at least ${state.requiredOres} ores through the synchronized collector network.`;
        completionElements.continueButton.textContent = "Replay Pressure Works";
        completionElements.restartButton.textContent = "Level selection";
        completionElements.hint.textContent = "The wind shifts each run. Keep both targets and the timer in view.";
        completionElements.panel.hidden = false;
        completionElements.continueButton.focus();
        return true;
      }

      function failLevel(index, reason, statistics) {
        if (!state.failLevel(reason, statistics)) {
          return false;
        }
        pauseElements.panel.hidden = true;
        completionElements.panel.hidden = true;
        failureElements.title.textContent = `${levels[index].name} run ended`;
        failureElements.message.textContent = reason;
        failureElements.retryButton.textContent = `Retry ${levels[index].name}`;
        renderRunStatistics(failureElements.statistics, statistics);
        failureElements.panel.hidden = false;
        failureElements.retryButton.focus();
        return true;
      }

      const handleContinue = () => {
        startLevel(state.levelIndex === 0 ? 1 : state.levelIndex);
        canvas.focus();
      };
      const handleRestart = () => {
        if (state.levelIndex === 0) {
          startLevel(0);
          canvas.focus();
        } else {
          returnToNavigation("level-select-screen");
        }
      };
      const returnToNavigation = (screenId) => {
        sceneManager.setScene(null);
        tutorialElements.panel.hidden = true;
        completionElements.panel.hidden = true;
        pauseElements.panel.hidden = true;
        failureElements.panel.hidden = true;
        setPlayingInterface(false);
        state.enterMenu();
        showNavigationScreen(screenId);
      };
      const handleReturnToMenu = () => returnToNavigation("main-menu-screen");
      const handlePause = () => {
        if (!state.pause()) {
          return;
        }
        const scene = sceneManager.activeScene;
        if (!scene || typeof scene.pause !== "function") {
          throw new Error("Cannot pause because the active level scene does not support suspension.");
        }
        input.releaseHeldInputs();
        scene.pause();
        pauseElements.panel.hidden = false;
        renderRunStatistics(pauseElements.statistics, scene.getRunStatistics());
        pauseElements.resumeButton.focus();
      };
      const handleResume = () => {
        if (state.resume()) {
          pauseElements.panel.hidden = true;
          canvas.focus();
        }
      };
      const retryCurrentLevel = () => {
        startLevel(state.levelIndex);
        canvas.focus();
      };
      const bindClick = (element, handler) => {
        element.addEventListener("click", handler);
        buttonHandlers.push([element, "click", handler]);
      };

      bindClick(completionElements.continueButton, handleContinue);
      bindClick(completionElements.restartButton, handleRestart);
      bindClick(completionElements.menuButton, handleReturnToMenu);
      bindClick(pauseElements.resumeButton, handleResume);
      bindClick(pauseElements.restartButton, retryCurrentLevel);
      bindClick(pauseElements.menuButton, handleReturnToMenu);
      bindClick(failureElements.retryButton, retryCurrentLevel);
      bindClick(failureElements.levelSelectButton, () => returnToNavigation("level-select-screen"));
      bindClick(failureElements.menuButton, handleReturnToMenu);
      bindClick(navigationElements.playButton, () => {
        startLevel(0);
        canvas.focus();
      });
      bindClick(navigationElements.levelSelectButton, () => showNavigationScreen("level-select-screen"));
      bindClick(navigationElements.instructionsButton, () => showNavigationScreen("instructions-screen"));
      bindClick(navigationElements.selectLevelOneButton, () => {
        startLevel(0);
        canvas.focus();
      });
      bindClick(navigationElements.selectLevelTwoButton, () => {
        startLevel(1);
        canvas.focus();
      });
      bindClick(navigationElements.instructionsPlayButton, () => {
        startLevel(0);
        canvas.focus();
      });
      bindClick(navigationElements.pauseButton, handlePause);
      for (const button of navigationElements.backButtons) {
        bindClick(button, () => showNavigationScreen(button.dataset.menuBack));
      }
      bindClick(navigationElements.exitButton, () => {
        try {
          window.close();
        } catch (error) {
          console.warn("[Kinetic Centrifuge] The browser did not allow the game tab to close.", error);
        }
        if (!window.closed) {
          showNavigationScreen("exit-screen");
          state.setStatus("Your browser blocked automatic tab closing. Close this tab to exit.");
        }
      });

      let previousTime = 0;
      function gameLoop(timestamp) {
        const deltaTime = Math.min((timestamp - previousTime) / 1000 || 0, 1 / 30);
        previousTime = timestamp;
        if (state.phase === "playing") {
          state.time += deltaTime;
          if (input.wasPressed("r")) {
            retryCurrentLevel();
          } else if (input.wasPressed("p") || input.wasPressed("escape")) {
            handlePause();
          } else {
            sceneManager.update(deltaTime);
          }
        } else if (state.phase === "paused") {
          if (input.wasPressed("p") || input.wasPressed("escape")) {
            handleResume();
          }
        } else if (state.phase === "failure") {
          if (input.wasPressed("r")) {
            retryCurrentLevel();
          }
        } else if (state.phase === "victory" && input.wasPressed("r")) {
          startLevel(state.won ? 0 : state.levelIndex);
        }
        sceneManager.render(context);
        input.endFrame();
        window.requestAnimationFrame(gameLoop);
      }

      resizeCanvas();
      sceneManager.setScene(null);
      setPlayingInterface(false);
      showNavigationScreen("main-menu-screen");
      state.setStatus("Choose Play or select a level to begin.");
      sceneManager.update(0);
      sceneManager.render(context);
      window.addEventListener("resize", resizeCanvas);
      window.requestAnimationFrame(gameLoop);
      return true;
    } catch (error) {
      for (const [element, eventName, handler] of buttonHandlers) {
        element.removeEventListener(eventName, handler);
      }
      if (resizeCanvas) {
        window.removeEventListener("resize", resizeCanvas);
      }
      if (navigationHideTimer !== null) {
        window.clearTimeout(navigationHideTimer);
      }
      if (input) {
        input.destroy();
      }
      if (hud) {
        hud.destroy();
      }
      reportFailure(statusElement, "Game initialization failed; the game loop was not started.", error);
      return false;
    }
  }

  initializeGame();
})();
