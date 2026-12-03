(() => {
  "use strict";

  const WIDTH = 960;
  const HEIGHT = 540;
  const WORLD_WIDTH = 2600;
  const GRAVITY = 1800;
  const canvas = document.getElementById("game-canvas");
  const statusElement = document.getElementById("game-status");
  const context = canvas.getContext("2d");

  if (!context) {
    statusElement.textContent = "Canvas could not be initialized in this browser.";
    return;
  }

  const keys = new Set();
  const platforms = [
    { x: 0, y: 490, width: 720, height: 80 },
    { x: 835, y: 490, width: 425, height: 80 },
    { x: 1390, y: 490, width: 390, height: 80 },
    { x: 1900, y: 490, width: 700, height: 80 },
    { x: 920, y: 400, width: 150, height: 18 },
    { x: 1120, y: 330, width: 155, height: 18 },
    { x: 1450, y: 390, width: 170, height: 18 },
    { x: 1710, y: 320, width: 160, height: 18 },
    { x: 2070, y: 400, width: 170, height: 18 }
  ];
  const crank = { x: 560, y: 440, radius: 36, charge: 0, active: false };
  const player = {
    x: 100,
    y: 430,
    width: 28,
    height: 48,
    vx: 0,
    vy: 0,
    grounded: false,
    charging: false,
    launchCooldown: 0
  };
  const state = {
    cameraX: 0,
    time: 0,
    won: false,
    lastStatus: ""
  };

  function resizeCanvas() {
    const rect = canvas.getBoundingClientRect();
    const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(rect.width * pixelRatio);
    canvas.height = Math.round(rect.height * pixelRatio);
    context.setTransform(canvas.width / WIDTH, 0, 0, canvas.height / HEIGHT, 0, 0);
  }

  function setStatus(message) {
    if (state.lastStatus !== message) {
      statusElement.textContent = message;
      state.lastStatus = message;
    }
  }

  function resetGame() {
    player.x = 100;
    player.y = 430;
    player.vx = 0;
    player.vy = 0;
    player.grounded = false;
    player.charging = false;
    player.launchCooldown = 0;
    crank.charge = 0;
    crank.active = false;
    state.cameraX = 0;
    state.won = false;
    setStatus("Find the crank and build momentum.");
  }

  function isNearCrank() {
    const playerCenterX = player.x + player.width / 2;
    const playerCenterY = player.y + player.height / 2;
    return Math.hypot(playerCenterX - crank.x, playerCenterY - crank.y) < 92;
  }

  function startCrank() {
    if (isNearCrank() && player.launchCooldown <= 0 && !state.won) {
      player.charging = true;
      player.vx = 0;
      player.vy = 0;
      crank.active = true;
      crank.charge = 0;
      setStatus("Crank engaged — release E to launch!");
    }
  }

  function releaseCrank() {
    if (!player.charging) {
      return;
    }
    const power = 0.55 + crank.charge * 0.45;
    player.charging = false;
    player.vx = 430 + power * 470;
    player.vy = -(470 + power * 490);
    player.grounded = false;
    player.launchCooldown = 0.55;
    crank.active = false;
    crank.charge = 0;
    setStatus("Nice launch! Carry your momentum across the gaps.");
  }

  function handleKeyDown(event) {
    const key = event.key.toLowerCase();
    if (["arrowleft", "arrowright", "arrowup", " ", "a", "d", "w", "e", "r"].includes(key)) {
      event.preventDefault();
    }
    if (!keys.has(key) && (key === " " || key === "arrowup" || key === "w")) {
      if (player.grounded && !player.charging) {
        player.vy = -690;
        player.grounded = false;
      }
    }
    if (!keys.has(key) && key === "e") {
      startCrank();
    }
    if (key === "r") {
      resetGame();
    }
    keys.add(key);
  }

  function handleKeyUp(event) {
    const key = event.key.toLowerCase();
    keys.delete(key);
    if (key === "e") {
      releaseCrank();
    }
  }

  window.addEventListener("keydown", handleKeyDown);
  window.addEventListener("keyup", handleKeyUp);
  window.addEventListener("blur", () => {
    keys.clear();
    releaseCrank();
  });
  window.addEventListener("resize", resizeCanvas);
  resizeCanvas();

  function movePlayer(deltaTime) {
    if (player.charging || state.won) {
      return;
    }

    const moveLeft = keys.has("a") || keys.has("arrowleft");
    const moveRight = keys.has("d") || keys.has("arrowright");
    const direction = Number(moveRight) - Number(moveLeft);
    const acceleration = player.grounded ? 2100 : 1250;
    const friction = player.grounded ? 1500 : 260;
    const maxSpeed = 430;

    if (direction !== 0) {
      player.vx += direction * acceleration * deltaTime;
    } else {
      const drag = friction * deltaTime;
      player.vx = Math.abs(player.vx) <= drag ? 0 : player.vx - Math.sign(player.vx) * drag;
    }
    player.vx = Math.max(-maxSpeed, Math.min(maxSpeed, player.vx));
    player.vy += GRAVITY * deltaTime;
    player.grounded = false;

    player.x += player.vx * deltaTime;
    for (const platform of platforms) {
      if (overlaps(player, platform)) {
        if (player.vx > 0) {
          player.x = platform.x - player.width;
        } else if (player.vx < 0) {
          player.x = platform.x + platform.width;
        }
        player.vx = 0;
      }
    }

    player.y += player.vy * deltaTime;
    for (const platform of platforms) {
      if (overlaps(player, platform)) {
        if (player.vy > 0) {
          player.y = platform.y - player.height;
          player.grounded = true;
        } else if (player.vy < 0) {
          player.y = platform.y + platform.height;
        }
        player.vy = 0;
      }
    }
    player.x = Math.max(0, Math.min(WORLD_WIDTH - player.width, player.x));
  }

  function overlaps(a, b) {
    return a.x < b.x + b.width &&
      a.x + a.width > b.x &&
      a.y < b.y + b.height &&
      a.y + a.height > b.y;
  }

  function update(deltaTime) {
    state.time += deltaTime;
    player.launchCooldown = Math.max(0, player.launchCooldown - deltaTime);
    if (player.charging) {
      crank.charge = Math.min(1, crank.charge + deltaTime * 0.8);
    }
    movePlayer(deltaTime);

    if (player.y > HEIGHT + 240) {
      resetGame();
      setStatus("You fell! Try another run.");
    }
    if (player.x > 2390 && player.y + player.height < 490) {
      state.won = true;
      player.vx = 0;
      player.vy = 0;
      setStatus("Course cleared! Press R to play again.");
    }
    if (!player.charging && player.launchCooldown <= 0 && isNearCrank()) {
      setStatus("Hold E to wind the centrifuge, release to launch.");
    } else if (!player.charging && !state.won && state.lastStatus.startsWith("Hold E")) {
      setStatus("Find the crank and build momentum.");
    }

    const targetCameraX = Math.max(0, Math.min(WORLD_WIDTH - WIDTH, player.x + player.width / 2 - WIDTH * 0.38));
    state.cameraX += (targetCameraX - state.cameraX) * Math.min(1, deltaTime * 5);
  }

  function drawBackground() {
    const sky = context.createLinearGradient(0, 0, 0, HEIGHT);
    sky.addColorStop(0, "#142a35");
    sky.addColorStop(1, "#29434a");
    context.fillStyle = sky;
    context.fillRect(0, 0, WIDTH, HEIGHT);

    context.save();
    context.translate(-state.cameraX * 0.22, 0);
    context.fillStyle = "rgba(110, 169, 157, 0.08)";
    for (let i = 0; i < 12; i += 1) {
      const x = i * 210 - 35;
      context.beginPath();
      context.moveTo(x, 430);
      context.lineTo(x + 95, 250 + (i % 3) * 32);
      context.lineTo(x + 210, 430);
      context.closePath();
      context.fill();
    }
    context.restore();

    context.fillStyle = "rgba(223, 246, 232, 0.55)";
    for (let i = 0; i < 38; i += 1) {
      const x = ((i * 197 + 63) - state.cameraX * 0.08) % WIDTH;
      const y = 35 + (i * 71) % 310;
      context.fillRect((x + WIDTH) % WIDTH, y, 2, 2);
    }
  }

  function drawPlatforms() {
    for (const platform of platforms) {
      const x = platform.x - state.cameraX;
      if (x + platform.width < -5 || x > WIDTH + 5) {
        continue;
      }
      context.fillStyle = "#263a3e";
      context.fillRect(x, platform.y, platform.width, platform.height);
      context.fillStyle = "#6de0c0";
      context.fillRect(x, platform.y, platform.width, 5);
      context.fillStyle = "rgba(7, 18, 22, 0.22)";
      for (let mark = x + 14; mark < x + platform.width; mark += 38) {
        context.fillRect(mark, platform.y + 18, 2, Math.max(0, platform.height - 18));
      }
    }
    context.fillStyle = "rgba(244, 181, 91, 0.16)";
    context.fillRect(1260 - state.cameraX, 486, 130, 4);
    context.fillRect(1780 - state.cameraX, 486, 120, 4);
  }

  function drawCrank() {
    const x = crank.x - state.cameraX;
    const rotation = state.time * (crank.active ? 4 + crank.charge * 9 : 0.55);
    context.fillStyle = "#354a4c";
    context.fillRect(x - 52, 460, 104, 30);
    context.fillStyle = "#91a89f";
    context.fillRect(x - 42, 468, 84, 7);
    context.save();
    context.translate(x, crank.y);
    context.rotate(rotation);
    context.strokeStyle = crank.active ? "#ffc56d" : "#e4a857";
    context.lineWidth = 9;
    context.lineCap = "round";
    context.beginPath();
    context.moveTo(-26, 0);
    context.lineTo(26, 0);
    context.stroke();
    context.fillStyle = "#f4d293";
    context.beginPath();
    context.arc(29, 0, 8, 0, Math.PI * 2);
    context.fill();
    context.restore();
    context.fillStyle = "#e7bb72";
    context.beginPath();
    context.arc(x, crank.y, 13, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = "#293d40";
    context.beginPath();
    context.arc(x, crank.y, 5, 0, Math.PI * 2);
    context.fill();

    if (player.charging || (isNearCrank() && player.launchCooldown <= 0)) {
      context.fillStyle = "rgba(8, 20, 23, 0.72)";
      context.fillRect(x - 42, 365, 84, 10);
      context.fillStyle = "#ffc56d";
      context.fillRect(x - 40, 367, player.charging ? 80 * crank.charge : 80, 6);
      context.fillStyle = "#eef4e9";
      context.font = "600 12px Segoe UI, sans-serif";
      context.textAlign = "center";
      context.fillText(player.charging ? "WINDING" : "HOLD E", x, 352);
    }
  }

  function drawPlayer() {
    const x = player.x - state.cameraX;
    const y = player.y;
    context.fillStyle = "rgba(0, 0, 0, 0.2)";
    context.fillRect(x - 3, y + player.height - 2, player.width + 6, 5);
    context.fillStyle = player.charging ? "#ffc56d" : "#edf5e9";
    context.fillRect(x, y, player.width, player.height);
    context.fillStyle = "#6de0c0";
    context.fillRect(x + 5, y + 7, player.width - 10, 5);
    context.fillStyle = "#24383b";
    const facing = player.vx < -5 ? -1 : 1;
    context.fillRect(x + (facing > 0 ? 18 : 6), y + 16, 4, 4);
    context.fillStyle = "#c5d5c9";
    context.fillRect(x + 4, y + player.height - 5, 7, 5);
    context.fillRect(x + player.width - 11, y + player.height - 5, 7, 5);
  }

  function drawHUD() {
    context.fillStyle = "rgba(9, 20, 24, 0.62)";
    context.fillRect(18, 18, 206, 52);
    context.fillStyle = "#dce9df";
    context.font = "600 13px Segoe UI, sans-serif";
    context.textAlign = "left";
    context.fillText("SPEED", 31, 39);
    context.fillStyle = "#6de0c0";
    context.fillRect(83, 30, 122 * Math.min(1, Math.abs(player.vx) / 650), 9);
    context.strokeStyle = "rgba(220, 233, 223, 0.3)";
    context.strokeRect(82.5, 29.5, 123, 10);
    context.fillStyle = "#a9bfbd";
    context.font = "12px Segoe UI, sans-serif";
    context.fillText(`${Math.round(Math.abs(player.vx))} u/s`, 31, 58);
    if (state.won) {
      context.fillStyle = "rgba(8, 20, 23, 0.72)";
      context.fillRect(250, 190, 460, 112);
      context.fillStyle = "#ffc56d";
      context.font = "700 30px Segoe UI, sans-serif";
      context.textAlign = "center";
      context.fillText("COURSE CLEARED", WIDTH / 2, 239);
      context.fillStyle = "#e2efea";
      context.font = "15px Segoe UI, sans-serif";
      context.fillText("Press R to run it again", WIDTH / 2, 270);
    }
  }

  function render() {
    context.clearRect(0, 0, WIDTH, HEIGHT);
    drawBackground();
    drawPlatforms();
    drawCrank();
    drawPlayer();
    drawHUD();
  }

  let previousTime = 0;
  function gameLoop(timestamp) {
    const deltaTime = Math.min((timestamp - previousTime) / 1000 || 0, 1 / 30);
    previousTime = timestamp;
    update(deltaTime);
    render();
    window.requestAnimationFrame(gameLoop);
  }

  window.requestAnimationFrame(gameLoop);
})();
