// Fixed seed keeps the fine filaments aligned when switching records.
const silk = document.querySelector("#silk");
const ctx = silk.getContext("2d");
let seed = 417;
const rand = () =>
  (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
function ribbon(x, y, a, b, c, d, e, f, spread, hue, n) {
  for (let j = 0; j < n; j++) {
    const t = rand(),
      z = t * t;
    const path = new Path2D();
    path.moveTo(x, y + z * spread);
    path.bezierCurveTo(
      a + t * 160,
      b + z * spread * 0.9,
      c - t * 240,
      d - z * spread * 1.6,
      e,
      f + z * spread * 0.7,
    );
    ctx.strokeStyle =
      "hsla(" +
      (hue + t * 42) +
      ",95%," +
      (66 + rand() * 25) +
      "%," +
      (0.03 + rand() * 0.12) +
      ")";
    ctx.lineWidth = 0.4 + rand() * 0.9;
    ctx.stroke(path);
  }
}
ctx.globalCompositeOperation = "screen";
ribbon(-10, 160, 590, 1580, 1240, -240, 2080, 260, 500, 304, 940);
ribbon(-10, 640, 710, 1280, 1460, -30, 2060, 460, 440, 341, 720);
ribbon(480, -20, 1180, 800, 1610, 20, 2060, 760, 310, 227, 420);
ribbon(-10, 40, 520, 510, 900, -470, 2070, 310, 320, 261, 380);
for (let i = 0; i < 1800; i++) {
  ctx.fillStyle = "rgba(255,235,245," + rand() * 0.55 + ")";
  ctx.beginPath();
  ctx.arc(rand() * 2000, rand() * 940, rand() ** 3 * 1.6, 0, Math.PI * 2);
  ctx.fill();
}
