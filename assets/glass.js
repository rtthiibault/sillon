import { createLensMapGenerator, DEFAULT_LENS_PARAMS } from "./optics.js";

// Reuse Sam Asante's lens field across controls of the same size.
const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
svg.style.cssText = "position:absolute;width:0;height:0;pointer-events:none";
svg.setAttribute("aria-hidden", "true");
document.body.append(svg);
const generator = createLensMapGenerator(192);
const filters = new Map();
function applyLens(node) {
  const w = node.offsetWidth,
    h = node.offsetHeight;
  if (!w || !h) return;
  const radius = Math.min(
    parseFloat(getComputedStyle(node).borderRadius) || 24,
    h / 2,
  );
  const key = [w, h, radius].join("-");
  if (!filters.has(key)) {
    const id = "lens-" + filters.size;
    const map = generator.generate({
      ...DEFAULT_LENS_PARAMS,
      lensHalfWidth: w / 2,
      lensHalfHeight: h / 2,
      borderRadius: radius,
      depth: 0.82,
      curvature: 0.52,
      bend: 0.15,
      bendWidth: 0.25,
    });
    const filter = document.createElementNS(svg.namespaceURI, "filter");
    filter.id = id;
    filter.setAttribute("color-interpolation-filters", "sRGB");
    filter.setAttribute("filterUnits", "userSpaceOnUse");
    for (const [k, v] of Object.entries({ x: 0, y: 0, width: w, height: h }))
      filter.setAttribute(k, v);
    filter.innerHTML = `<feImage href="${map}" x="0" y="0" width="${w}" height="${h}" preserveAspectRatio="none" result="field"/><feDisplacementMap in="SourceGraphic" in2="field" scale="${Math.min(h * 0.36, 35)}" xChannelSelector="R" yChannelSelector="G"/>`;
    svg.append(filter);
    filters.set(key, id);
  }
  node.style.setProperty("--lens", "url(#" + filters.get(key) + ")");
}
if (
  /Chrome\//.test(navigator.userAgent) &&
  CSS.supports("backdrop-filter", "url(#x)")
) {
  let pending = false;
  const selector =
    "nav,#search,.transport,.hero .outline,.carousel,dialog,.mix,.genreBar>.outline";
  const observer = new ResizeObserver((entries) => {
    for (const { target } of entries) if (target.isConnected) applyLens(target);
  });
  function mount() {
    pending = false;
    observer.disconnect();
    if (filters.size > 48) {
      filters.clear();
      svg.replaceChildren();
    }
    document.querySelectorAll(selector).forEach((n) => observer.observe(n));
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
  mount();
}
