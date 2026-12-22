import { createLensMapGenerator, DEFAULT_LENS_PARAMS } from "./optics.js";
import { liquidRing } from "./liquid.js";

const motion = matchMedia("(prefers-reduced-motion: reduce)");
const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
svg.style.cssText = "position:absolute;width:0;height:0;pointer-events:none";
svg.setAttribute("aria-hidden", "true");
document.body.append(svg);
const generator = createLensMapGenerator(192);
const filters = new Map();
function lens(w, h, radius) {
  const key = [w, h, radius].join("-");
  if (filters.has(key)) return filters.get(key);
  const map = generator.generate({
    ...DEFAULT_LENS_PARAMS,
    lensHalfWidth: w / 2,
    lensHalfHeight: h / 2,
    borderRadius: radius,
    depth: 0.46,
    curvature: 0.8,
    bend: 0.44,
    bendWidth: 0.52,
    softEdge: true,
  });
  const id = "lens-" + filters.size;
  const filter = document.createElementNS(svg.namespaceURI, "filter");
  filter.id = id;
  filter.setAttribute("color-interpolation-filters", "sRGB");
  filter.setAttribute("filterUnits", "userSpaceOnUse");
  for (const [k, v] of Object.entries({ x: 0, y: 0, width: w, height: h }))
    filter.setAttribute(k, v);
  const scale = Math.min(h * (w > h * 4 ? 0.69 : 0.91), 60);
  // The same displacement field is used on the live backdrop and the silk layer.
  filter.innerHTML = `<feImage href="${map}" x="0" y="0" width="${w}" height="${h}" preserveAspectRatio="none" result="field"/><feDisplacementMap in="SourceGraphic" in2="field" scale="${scale}" xChannelSelector="R" yChannelSelector="G"/>`;
  svg.append(filter);
  filters.set(key, "url(#" + id + ")");
  return filters.get(key);
}
const backdrop =
  /Chrome\//.test(navigator.userAgent) &&
  CSS.supports("backdrop-filter", "url(#x)");
const selector =
  "nav,#search,.transport,.hero .outline,.carousel,dialog,.mix,.genreBar>.outline,.mini,.hero .primary,.shuffle";
function setLens(node) {
  const w = node.offsetWidth,
    h = node.offsetHeight;
  if (!w || !h) return;
  const radius = Math.min(
    parseFloat(getComputedStyle(node).borderRadius) || 24,
    h / 2,
  );
  const field = lens(w, h, radius);
  node.classList.add("water");
  if (backdrop) node.style.setProperty("--lens", field);
  node.style.setProperty("--refract", field);
  const box = node.getBoundingClientRect(),
    bg = document.querySelector("#silk").getBoundingClientRect();
  node.style.setProperty("--silk-size", bg.width + "px " + bg.height + "px");
  node.style.setProperty(
    "--silk-pos",
    bg.left - box.left + "px " + (bg.top - box.top) + "px",
  );
  if (node === nav && backdrop)
    thumb.style.setProperty("--lens", lens(100, 44, 22));
}
const observer = new ResizeObserver((entries) => {
  for (const { target } of entries) if (target.isConnected) setLens(target);
});
const nav = document.querySelector("nav");
const thumb = document.createElement("span");
thumb.className = "drop";
thumb.setAttribute("aria-hidden", "true");
nav.prepend(thumb);
let x = 0,
  v = 0,
  w = 0,
  goal = 0,
  span = 0,
  raf = 0,
  last = 0,
  held = null;
function draw(t) {
  raf = 0;
  const dt = Math.min(0.034, (t - last) / 1000);
  last = t;
  if (motion.matches) {
    x = goal;
    v = 0;
    w = span;
  } else {
    // Damped motion with a stretch along the direction of travel.
    for (let i = 0; i < 4; i++) {
      v += (((goal - x) * 480 - v * 32) * dt) / 4;
      x += (v * dt) / 4;
    }
    w += (span - w) * (1 - Math.exp(-22 * dt));
  }
  const stretch = motion.matches ? 0 : Math.min(0.48, Math.abs(v) / 1600);
  thumb.style.width = w + "px";
  thumb.style.transform = `translate3d(${x - w / 2}px,0,0) scale(${1 + stretch},${1 - stretch * 0.45})`;
  if (
    Math.abs(x - goal) > 0.15 ||
    Math.abs(v) > 0.2 ||
    Math.abs(w - span) > 0.15
  )
    raf = requestAnimationFrame(draw);
}
function aim(link, at) {
  link = link || nav.querySelector(".active") || nav.querySelector("a");
  thumb.hidden = !held && !nav.querySelector(".active") && at === undefined;
  span = link.offsetWidth;
  goal = at ?? link.offsetLeft + span / 2;
  if (!w || motion.matches) {
    x = goal;
    w = span;
  }
  if (!raf) raf = requestAnimationFrame(draw);
}
function snap() {
  if (!held) aim();
}
function trackNav(e) {
  const point = e.clientX - nav.getBoundingClientRect().left;
  const links = [...nav.querySelectorAll("a")];
  const near = links.reduce((a, b) =>
    Math.abs(a.offsetLeft + a.offsetWidth / 2 - point) <
    Math.abs(b.offsetLeft + b.offsetWidth / 2 - point)
      ? a
      : b,
  );
  const half = near.offsetWidth / 2;
  aim(near, Math.max(half + 3, Math.min(point, nav.clientWidth - half - 3)));
  return near;
}
nav.addEventListener("pointerdown", (e) => {
  if (e.button !== 0 || held) return;
  held = { start: e.clientX, id: e.pointerId };
  nav.classList.add("held");
});
nav.addEventListener("dragstart", (e) => e.preventDefault());
nav.addEventListener("pointermove", (e) => {
  if (held?.id !== e.pointerId) return;
  if (Math.abs(e.clientX - held.start) > 6) {
    held.moved = true;
    nav.setPointerCapture(e.pointerId);
  }
  if (held.moved) trackNav(e);
});
function endNav(e) {
  if (held?.id !== e.pointerId) return;
  const wasDrag = held.moved;
  held = null;
  nav.classList.remove("held");
  if (wasDrag && e.type === "pointerup") {
    const link = trackNav(e);
    link.click();
  }
  snap();
}
window.addEventListener("pointerup", endNav);
window.addEventListener("pointercancel", endNav);
nav.addEventListener("focusin", (e) => {
  if (e.target.matches("a")) aim(e.target);
});
nav.addEventListener("focusout", snap);
new ResizeObserver(snap).observe(nav);
new MutationObserver(snap).observe(nav, {
  subtree: true,
  attributes: true,
  attributeFilter: ["class"],
});
let pending = false;
function mount() {
  pending = false;
  observer.disconnect();
  if (filters.size > 48) {
    filters.clear();
    svg.replaceChildren();
  }
  document.querySelectorAll(selector).forEach((n) => observer.observe(n));
  snap();
}
const changes = new MutationObserver(() => {
  if (!pending) {
    pending = true;
    requestAnimationFrame(mount);
  }
});
for (const node of [
  document.querySelector("main"),
  document.querySelector("dialog"),
]) {
  changes.observe(node, { childList: true });
}
window.addEventListener("resize", () => {
  if (!pending) {
    pending = true;
    requestAnimationFrame(mount);
  }
});
mount();

// A magnifying glass samples the sleeve itself, so its refraction also works
// where SVG backdrop filters are unavailable.
const loupe = document.createElement("span");
loupe.className = "loupe";
loupe.setAttribute("aria-hidden", "true");
let current = null;
function clear() {
  if (current) {
    current.classList.remove("lit");
    for (const name of ["--mx", "--my", "--flow-x", "--flow-y"])
      current.style.removeProperty(name);
  }
  current = null;
  loupe.remove();
}
function light(e) {
  if (motion.matches) return;
  const node = e.target.closest(
    ".water,.cover,.tags button,.line,.stat,.round,.listen,.outline,.primary",
  );
  if (current !== node) {
    clear();
    current = node;
    if (!node) return;
    node.classList.add("lit");
    if (node.matches(".cover") && e.pointerType === "mouse") {
      const img = node.querySelector("img");
      if (img?.naturalWidth) {
        loupe.style.setProperty(
          "--glassImg",
          'url("' + img.src.replaceAll('"', "%22") + '")',
        );
        loupe.style.setProperty("--zoom", lens(76, 76, 38));
        node.append(loupe);
      }
    }
  }
  if (!node) return;
  const r = node.getBoundingClientRect();
  const left = e.clientX - r.left,
    top = e.clientY - r.top;
  node.style.setProperty("--mx", left + "px");
  node.style.setProperty("--my", top + "px");
  if (node.classList.contains("water")) {
    node.style.setProperty("--flow-x", (left / r.width - 0.5) * 18 + "px");
    node.style.setProperty("--flow-y", (top / r.height - 0.5) * 10 + "px");
  }
  if (loupe.isConnected) {
    loupe.style.transform = `translate3d(${left - 38}px,${top - 38}px,0)`;
    loupe.style.backgroundSize =
      r.width * 1.35 + "px " + r.height * 1.35 + "px";
    loupe.style.backgroundPosition =
      38 - left * 1.35 + "px " + (38 - top * 1.35) + "px";
  }
}
document.addEventListener("pointermove", light, { passive: true });
document.addEventListener("pointerout", (e) => {
  if (!e.relatedTarget) clear();
});
document.addEventListener(
  "pointerdown",
  (e) => {
    if (motion.matches) return;
    light(e);
    const pane = e.target.closest(".water,.tags button,.line");
    if (pane && !pane.matches("dialog")) {
      const rect = pane.getBoundingClientRect();
      const wave = document.createElement("span");
      wave.className = "surfacePulse";
      wave.style.left = e.clientX - rect.left + "px";
      wave.style.top = e.clientY - rect.top + "px";
      wave.setAttribute("aria-hidden", "true");
      pane.append(wave);
      const size = Math.max(54, Math.min(186, rect.width));
      const ripple = wave.animate(
        [
          { opacity: 0.95, transform: "translate(-50%,-50%) scale(.12)" },
          {
            opacity: 0,
            transform: "translate(-50%,-50%) scale(" + size / 50 + ")",
          },
        ],
        { duration: 540, easing: "ease-out" },
      );
      ripple.onfinish = () => wave.remove();
    }
    const b = e.target.closest("button,.water a,.tags button");
    if (!b || b.matches(".record,.sleeve,.cover>button:first-child,.miniDisc"))
      return;
    b.animate(
      [
        { scale: "1" },
        { scale: ".91 1.07", offset: 0.27 },
        { scale: "1.045 .96", offset: 0.58 },
        { scale: "1" },
      ],
      { duration: 380, easing: "ease-out" },
    );
  },
  { passive: true },
);
document.addEventListener("pointerup", (e) => {
  if (e.pointerType !== "mouse") clear();
});
try {
  liquidRing();
} catch (error) {
  console.warn("Anneau en mode CSS", error);
}
