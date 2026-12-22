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
const currentClip = () => trackList()[track][1];
function relayURL() {
  return customRecord
    ? "api/clip?lookup=1&album=" +
        Number(customRecord.album[5]) +
        "&track=" +
        track
    : "api/clip?album=" + slide + "&track=" + track;
}
const mini = document.createElement("aside");
mini.className = "mini";
mini.hidden = true;
mini.setAttribute("aria-label", "Mini-lecteur");
document.body.append(mini);
function refreshMini() {
  const panel = $(".transport");
  mini.hidden =
    !activeClip ||
    (!!panel &&
      panel.getBoundingClientRect().bottom > 0 &&
      panel.getBoundingClientRect().top < innerHeight);
}
function describeClip() {
  mini.innerHTML = `<button class="miniDisc" data-action="jump" aria-label="Retour à la platine">${art(heroAlbum())}</button><button data-action="jump" class="miniName">${esc(trackList()[track][0])}<small>${esc(heroAlbum()[1])}</small></button>${btnIcon("listen", audio.paused ? "play" : "pause", "Lecture ou pause", "miniPlay")}${btnIcon("forwardclip", "skip-forward", "Extrait suivant")}${btnIcon("tracks", "list", "Liste des titres")}${btnIcon("silence", "x", "Arrêter et fermer")}`;
  refreshMini();
}
addEventListener("scroll", refreshMini, { passive: true });
addEventListener("resize", refreshMini);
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
  if ($(".miniPlay"))
    $(".miniPlay").innerHTML = icon(playing ? "pause" : "play");
  mini.classList.toggle("playing", playing);
  refreshMini();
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
    audio.src = useRelay ? relayURL() : activeClip;
    angle = 0;
    if ($(".rotor")) $(".rotor").style.transform = "rotate(0deg)";
    describeClip();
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
  audio.src = relayURL();
  audio.load();
});
function playClip() {
  loadClip();
  const url = activeClip;
  audio.play().catch((e) => {
    if (url !== activeClip || e.name === "AbortError") return;
    if (audio.src === activeClip && e.name !== "NotAllowedError") {
      useRelay = true;
      audio.src = relayURL();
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
  if (action === "listen") {
    loadId++;
    toggleClip();
  }
  if (action === "backclip" || action === "forwardclip")
    switchClip(track + (action === "forwardclip" ? 1 : -1), !audio.paused);
  if (action === "tracks") showTracks();
  if (action === "jump") returnToDeck();
  if (action === "silence") {
    stopDeck();
    refreshMini();
  }
  if (action?.startsWith("pickclip:")) {
    dialog.close();
    switchClip(Number(action.split(":")[1]), true);
  }
  if (action?.startsWith("spin:")) spin(shown[Number(action.split(":")[1])]);
  if (action === "preview-album") spin(selected);
  if (action?.startsWith("heart:"))
    change("favorites", shown[Number(action.split(":")[1])]);
  if (action === "shortcuts") showGestures();
  if (["prev", "next", "slide"].includes(action)) loadId++;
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
  if (!turn || turn.id !== e.pointerId || !turn.disc.isConnected) return;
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
  if (activeClip !== currentClip()) {
    audio.pause();
    activeClip = "";
    audio.onloadedmetadata = null;
    angle = 0;
    turn = null;
  }
  refreshMini();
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
let loadId = 0;
function stopDeck() {
  loadId++;
  audio.pause();
  activeClip = "";
  audio.onloadedmetadata = null;
  audio.removeAttribute("src");
  audio.load();
  turn = null;
  angle = 0;
  if ($(".rotor")) $(".rotor").style.transform = "rotate(0deg)";
  position(0);
  updateState();
}
function switchClip(index, resume) {
  loadId++;
  const count = trackList().length;
  track = (index + count) % count;
  if ($(".transport")) $(".transport").innerHTML = playerMarkup();
  loadClip();
  if (resume) playClip();
  else updateState();
}
function showTracks() {
  modal(
    "Choisir un extrait",
    `<div class="row">${art(heroAlbum())}<div><b>${esc(heroAlbum()[0])}</b><p>${esc(heroAlbum()[1])} · Apple Music</p></div></div>
 <div class="trackList">${trackList()
   .map(([name], i) =>
     button(
       "pickclip:" + i,
       esc(name),
       i === track ? "audio-lines" : "play",
       "line " + (i === track ? "accent" : ""),
     ),
   )
   .join("")}</div>`,
  );
}
function returnToDeck() {
  if (page !== "explorer") home();
  window.scrollTo({ top: 0, behavior: reduced.matches ? "instant" : "smooth" });
}
const collections = new Map();
async function spin(a, fromDrop = false) {
  if (!a?.[5]) return toast("Aucun extrait disponible pour cet album.");
  if (activeClip && canonical(a) === canonical(heroAlbum())) {
    if (fromDrop) returnToDeck();
    else toggleClip();
    return;
  }
  const id = ++loadId;
  const initial = featured.findIndex(
    ([idx]) => canonical(catalog[idx]) === canonical(a),
  );
  let tracks = collections.get(a[5]);
  if (initial < 0 && !tracks) {
    const pending = dialog.open
      ? $('#albumActions [data-action="preview-album"]')
      : null;
    if (pending) pending.textContent = "Recherche…";
    else toast("Recherche des extraits de " + a[0] + "…");
    try {
      const result = await fetch("api/tracks?id=" + Number(a[5]), {
        signal: AbortSignal.timeout(15500),
      });
      if (!result.ok) throw Error();
      tracks = await result.json();
      if (!tracks.length) throw Error();
      collections.set(a[5], tracks);
    } catch {
      if (id !== loadId) return;
      if (pending && pending.isConnected) pending.textContent = "Aucun extrait";
      else toast("Aucun extrait Apple Music disponible pour ce disque.");
      return;
    }
    if (id !== loadId) return;
    if (pending && pending.isConnected) albumActions();
  }
  stopDeck();
  if (initial >= 0) {
    slide = initial;
    customRecord = null;
  } else customRecord = { album: a, tracks };
  track = 0;
  if ($(".hero")) $(".hero").outerHTML = hero();
  playClip();
  if (!dialog.open) toast(a[0] + " · Sur la platine");
  if (fromDrop) returnToDeck();
}
let dragging;
document.addEventListener("dragstart", (e) => {
  const card = e.target.closest(".jacket");
  if (!card || !$(".platter")) return;
  dragging = shown[Number(card.dataset.index)];
  e.dataTransfer.setData("text/plain", dragging[0]);
  e.dataTransfer.effectAllowed = "copy";
  $(".platter").classList.add("waiting");
});
document.addEventListener("dragover", (e) => {
  if (!dragging) return;
  const target = e.target.closest(".platter");
  $(".platter")?.classList.toggle("ready", !!target);
  if (target) {
    e.preventDefault();
    e.dataTransfer.dropEffect = "copy";
  }
});
document.addEventListener("drop", (e) => {
  if (!dragging || !e.target.closest(".platter")) return;
  e.preventDefault();
  spin(dragging, true);
});
document.addEventListener("dragend", () => {
  dragging = null;
  $(".platter")?.classList.remove("waiting", "ready");
});
// Swiping the sleeve or title changes the featured album. The disc stays dedicated to seeking.
let swipe;
document.addEventListener("pointerdown", (e) => {
  const area = e.target.closest(".liner,.sleeve");
  if (!area || e.target.closest(".actions") || e.button !== 0) return;
  swipe = { x: e.clientX, y: e.clientY, id: e.pointerId, area };
});
document.addEventListener("pointercancel", () => {
  swipe = null;
});
document.addEventListener("pointerup", (e) => {
  if (!swipe || swipe.id !== e.pointerId) return;
  const dx = e.clientX - swipe.x,
    dy = e.clientY - swipe.y;
  swipe = null;
  if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5)
    $('[data-action="' + (dx > 0 ? "prev" : "next") + '"]')?.click();
});
document.addEventListener("keydown", (e) => {
  if (
    dialog.open ||
    e.altKey ||
    e.ctrlKey ||
    e.metaKey ||
    e.target.closest("input,select,textarea,[contenteditable]")
  )
    return;
  if (e.key === "?") {
    showGestures();
    return;
  }
  if (
    (e.code === "Space" && e.target.closest("button,a")) ||
    (!activeClip && !$(".hero"))
  )
    return;
  if (e.code === "Space") {
    e.preventDefault();
    if (!e.repeat) toggleClip();
  }
  if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
    e.preventDefault();
    const delta = e.key === "ArrowRight" ? 1 : -1;
    if (e.shiftKey) switchClip(track + delta, !audio.paused);
    else
      seek(
        Math.max(
          0,
          Math.min(1, (audio.currentTime + 5 * delta) / (audio.duration || 30)),
        ),
      );
  }
});

function showGestures() {
  modal(
    "Gestes et raccourcis",
    `<div class="manual">
 <h3>Choisir un vinyle</h3><p>Survole une pochette pour la grossir. Glisse-la sur le disque ou appuie sur son bouton de lecture. Balaye le titre de la platine pour changer d’album.</p>
 <h3>Écouter</h3><p>Appuie sur le disque pour lancer ou suspendre la lecture. Tourne-le pour avancer ou revenir en arrière. Dans le lecteur, ouvre la liste pour choisir un extrait.</p>
 <h3>Naviguer</h3><p>Fais glisser la bulle du menu vers un autre onglet. Pour retrouver la platine, touche le titre dans le mini-lecteur.</p>
 <h3>Clavier</h3><p>Espace · Lecture ou pause<br>← ou → · Reculer ou avancer de 5 secondes<br>Maj + ← ou → · Changer de titre<br>/ · Recherche<br>? · Afficher cette aide</p></div>`,
  );
}
