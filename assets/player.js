// One audio element persists across view updates. No playback before a gesture.
const audio = new Audio();
audio.preload = "none";
let useRelay = false,
  activeClip = "",
  angle = 0,
  turn = null,
  frame,
  lastTime = 0;
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const currentClip = () => clips[slide][track][1];
function position(p) {
  const hero = $(".hero");
  if (!hero) return;
  const fraction = Math.min(1, Math.max(0, p));
  hero.style.setProperty("--played", fraction * 100 + "%");
  hero.style.setProperty("--sweep", fraction * 14 + "deg");
  $(".timeline input").value = Math.round(fraction * 1000);
  const duration = audio.duration || 30;
  const seconds = Math.ceil(duration * (1 - fraction));
  $(".transport time").textContent = "0:" + String(seconds).padStart(2, "0");
}
function animateDisc(now) {
  const disc = $(".rotor");
  if (!disc || audio.paused) return;
  if (lastTime && !turn) angle += Math.min(100, now - lastTime) * 0.2;
  lastTime = now;
  disc.style.transform = "rotate(" + angle + "deg)";
  frame = requestAnimationFrame(animateDisc);
}
function updateState() {
  const playing = !audio.paused;
  const btn = $(".listen");
  cancelAnimationFrame(frame);
  if (!btn) return;
  $(".hero").classList.toggle("playing", playing);
  btn.innerHTML = icon(playing ? "pause" : "play");
  btn.title = playing ? "Pause" : "Écouter l’extrait";
  btn.setAttribute("aria-label", btn.title);
  $(".record").setAttribute("aria-pressed", String(playing));
  lastTime = 0;
  if (playing && !reduced.matches) frame = requestAnimationFrame(animateDisc);
}
function loadClip() {
  if (activeClip !== currentClip()) {
    audio.pause();
    activeClip = currentClip();
    audio.src = useRelay
      ? "api/clip?album=" + slide + "&track=" + track
      : activeClip;
    angle = 0;
    $(".rotor").style.transform = "rotate(0deg)";
    position(0);
  }
}
audio.addEventListener("error", () => {
  if (
    !activeClip ||
    audio.src !== activeClip ||
    !audio.paused ||
    !audio.onloadedmetadata
  )
    return;
  useRelay = true;
  audio.src = "api/clip?album=" + slide + "&track=" + track;
  audio.load();
});
function playClip() {
  loadClip();
  const url = activeClip;
  audio.play().catch((e) => {
    if (url !== activeClip || e.name === "AbortError") return;
    if (audio.src === activeClip && e.name !== "NotAllowedError") {
      useRelay = true;
      audio.src = "api/clip?album=" + slide + "&track=" + track;
      playClip();
      return;
    }
    toast("Extrait indisponible. Ouvre le titre sur Apple Music.");
    updateState();
  });
}
function toggleClip() {
  if (audio.paused) playClip();
  else audio.pause();
}
audio.onplay = audio.onpause = updateState;
audio.onended = () => {
  audio.currentTime = 0;
  updateState();
};
audio.ontimeupdate = () => {
  if (!turn) position(audio.currentTime / (audio.duration || 30));
};
function seek(fraction) {
  loadClip();
  const time = fraction * (audio.duration || 30);
  if (audio.readyState) audio.currentTime = time;
  else {
    const url = activeClip;
    audio.onloadedmetadata = () => {
      if (url === activeClip) audio.currentTime = time;
      audio.onloadedmetadata = null;
    };
    if (audio.networkState !== audio.NETWORK_LOADING) audio.load();
  }
  position(fraction);
}
document.addEventListener("input", (e) => {
  if (e.target.matches(".timeline input")) seek(Number(e.target.value) / 1000);
});
document.addEventListener("click", (e) => {
  const action = e.target.closest("button")?.dataset.action;
  if (action === "listen") toggleClip();
  if (action === "forwardclip" || action === "backclip") {
    const resume = !audio.paused;
    track = (track + (action === "forwardclip" ? 1 : 2)) % 3;
    $(".transport").innerHTML = playerMarkup();
    loadClip();
    if (resume) playClip();
  }
  if (e.target.closest(".record") && e.detail === 0) toggleClip();
});
function polar(e, rect) {
  return (
    (Math.atan2(
      e.clientY - rect.y - rect.height / 2,
      e.clientX - rect.x - rect.width / 2,
    ) *
      180) /
    Math.PI
  );
}
document.addEventListener("pointerdown", (e) => {
  const disc = e.target.closest(".record");
  if (!disc || turn || e.button !== 0) return;
  const rect = disc.getBoundingClientRect();
  turn = {
    rect,
    disc,
    last: polar(e, rect),
    distance: 0,
    id: e.pointerId,
    resume: !audio.paused,
    start: audio.currentTime / (audio.duration || 30),
  };
  disc.setPointerCapture(e.pointerId);
});
document.addEventListener("pointermove", (e) => {
  if (!turn && e.pointerType === "mouse" && !reduced.matches) {
    const disc = e.target.closest(".record");
    if (disc) {
      const rect = disc.getBoundingClientRect();
      disc.style.setProperty(
        "--light",
        -14 + 24 * ((e.clientX - rect.x) / rect.width - 0.5) + "deg",
      );
    }
  }
  if (!turn || turn.id !== e.pointerId) return;
  const current = polar(e, turn.rect);
  const delta = ((current - turn.last + 540) % 360) - 180;
  turn.distance += delta;
  turn.last = current;
  if (!turn.moved && Math.abs(turn.distance) < 3) return;
  if (!turn.moved) {
    audio.pause();
    turn.moved = true;
  }
  angle += delta;
  $(".rotor").style.transform = "rotate(" + angle + "deg)";
  turn.progress = Math.max(0, Math.min(1, turn.start + turn.distance / 540));
  position(turn.progress);
});
function release(e) {
  if (!turn || turn.id !== e.pointerId) return;
  const pointer = turn;
  turn = null;
  if (pointer.moved) {
    seek(pointer.progress);
    if (pointer.resume) playClip();
  } else if (e.type === "pointerup") toggleClip();
}
document.addEventListener("pointerup", release);
document.addEventListener("pointercancel", release);
function syncDeck() {
  const hero = $(".hero");
  document.body.dataset.color = hero ? slide : "mix";
  if (!hero || activeClip !== currentClip()) {
    audio.pause();
    activeClip = "";
    audio.onloadedmetadata = null;
    angle = 0;
    turn = null;
  }
  if (hero) {
    $(".rotor").style.transform = "rotate(" + angle + "deg)";
    if (activeClip) position(audio.currentTime / (audio.duration || 30));
    updateState();
  }
}
new MutationObserver(syncDeck).observe(main, { childList: true });
document.addEventListener("visibilitychange", () => {
  if (document.hidden) audio.pause();
});
syncDeck();
