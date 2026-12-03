(() => {
  "use strict";

  const palette = Object.freeze({
    skyTop: "#142a35",
    skyBottom: "#29434a",
    platform: "#263a3e",
    accent: "#6de0c0",
    player: "#edf5e9",
    crank: "#e4a857",
    ore: "#ffc56d",
    drum: "#59716b",
    gear: "#91a89f",
    text: "#dce9df"
  });

  function drawBackground(context, cameraX, time, width, height) {
    const sky = context.createLinearGradient(0, 0, 0, height);
    sky.addColorStop(0, palette.skyTop);
    sky.addColorStop(1, palette.skyBottom);
    context.fillStyle = sky;
    context.fillRect(0, 0, width, height);

    context.save();
    context.translate(-cameraX * 0.22, 0);
    context.fillStyle = "rgba(110, 169, 157, 0.08)";
    for (let i = 0; i < 14; i += 1) {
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
      const x = ((i * 197 + 63 - cameraX * 0.08) % width + width) % width;
      const y = 35 + (i * 71) % 310;
      context.fillRect(x, y + Math.sin(time + i) * 1.2, 2, 2);
    }
  }

  function drawPlatform(context, platform, cameraX) {
    const x = platform.x - cameraX;
    context.fillStyle = palette.platform;
    context.fillRect(x, platform.y, platform.width, platform.height);
    context.fillStyle = palette.accent;
    context.fillRect(x, platform.y, platform.width, 5);
    context.fillStyle = "rgba(7, 18, 22, 0.22)";
    for (let mark = x + 14; mark < x + platform.width; mark += 38) {
      context.fillRect(mark, platform.y + 18, 2, Math.max(0, platform.height - 18));
    }
  }

  window.KineticCentrifuge.register("assets", Object.freeze({
    palette,
    drawBackground,
    drawPlatform
  }));
})();
