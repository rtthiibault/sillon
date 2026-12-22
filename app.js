const $ = (s) => document.querySelector(s);
const main = $("main"),
  dialog = $("dialog");
const esc = (s) =>
  String(s ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const icon = (n) =>
  `<svg aria-hidden="true"><use href="assets/icons.svg#${n}"/></svg>`;
const button = (action, label, symbol = "", style = "", title = "") =>
  `<button type="button" class="${style}" data-action="${action}" ${title ? 'aria-label="' + esc(title) + '" title="' + esc(title) + '"' : ""}>${symbol ? icon(symbol) : ""}${label}</button>`;
const btnIcon = (action, n, title, style = "") =>
  button(action, "", n, "round " + style, title);
const norm = (s) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim();
const key = (a) => norm(a[1] + "|" + a[0]);
const has = (list, a) => list.some((b) => key(a) === key(b));
const today = () => new Date().toLocaleDateString("sv-SE");
const date = (d) =>
  new Date(d + "T12:00:00").toLocaleDateString("fr-FR", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
const pages = [
  ["explorer", "Explorer", "compass"],
  ["journal", "Journal", "book-open"],
  ["bibliotheque", "Bibliothèque", "library"],
  ["stats", "Stats", "chart-no-axes-column"],
];
$("nav").innerHTML = pages
  .map(([id, label, n]) => `<a href="#${id}">${icon(n)}${label}</a>`)
  .join("");
$("[data-icon]").outerHTML = icon("search");
let db = {
  logs: [],
  queue: [],
  favorites: [],
  lists: [],
  name: "",
  ...JSON.parse(localStorage.sillon || "{}"),
};
let page,
  genre = "Tous",
  slide = 0,
  tab = 0,
  sort = "",
  filter = "",
  stars = 0,
  selected,
  editing,
  shown = [],
  timer,
  request = 0,
  results = [],
  loading = false,
  error = false;
const featured = [
  [12, "#f5b2ca"],
  [2, "#a9d2ec"],
  [3, "#cfbaf8"],
  [1, "#ffb398"],
];
const heroAlbum = () => catalog[featured[slide][0]];
const currentList = () =>
  [db.queue, db.favorites, ...db.lists.map((l) => l.items)][tab];
function toast(message) {
  clearTimeout(timer);
  $("#toast").textContent = message;
  timer = setTimeout(() => ($("#toast").textContent = ""), 2500);
}
function commit(next, message) {
  try {
    localStorage.setItem("sillon", JSON.stringify(next));
  } catch {
    alert(
      "Stockage indisponible. Exporte tes données avant de libérer de la place.",
    );
    return false;
  }
  db = next;
  if (message) toast(message);
  return true;
}
const relay = new Set();
function art(a) {
  const url = catalog.find((b) => key(b) === key(a))?.[2] || a[2];
  return `<img class="art" alt="" src="${relay.has(url) ? "api/art?url=" + encodeURIComponent(url) : esc(url)}">`;
}
document.addEventListener(
  "error",
  (e) => {
    if (e.target.matches?.("img.art")) {
      if (
        e.target.dataset.failed ||
        e.target.getAttribute("src").startsWith("api/art?")
      ) {
        if (!e.target.src.endsWith("/mark.svg"))
          e.target.src = "assets/mark.svg";
        return;
      }
      e.target.dataset.failed = 1;
      const original = e.target.src;
      relay.add(original);

      e.target.src = "api/art?url=" + encodeURIComponent(original);
    }
  },
  true,
);
function hero() {
  const a = heroAlbum(),
    saved = has(db.queue, a);
  return `<section class="hero" style="--accent:${featured[slide][1]}">
 <svg class="waves" viewBox="0 0 1200 380" preserveAspectRatio="none" aria-hidden="true">${Array.from({ length: 60 }, (_, i) => `<path d="M${280 + i * 6} 440 C${600 + i * 5} ${295 - i * 6},${580 + i * 4} ${60 + i * 7},1260 ${-100 + i * 7}"/>`).join("")}</svg>
 <div class="eyebrow">${icon("audio-lines")}Album à la une</div>
 <h1 class="${a[0].length > 5 ? "long" : ""}">${esc(a[0])}</h1>
 <div class="artist">${esc(a[1])}</div><div class="meta">${a[3]} <i></i> ${a[4]}</div>
 <div class="actions">${button("feature", "Noter l’album", "star", "primary")}${button("save-feature", saved ? "Dans ma liste" : "À écouter", saved ? "check" : "bookmark", "outline")}</div>
 <div class="dots">${featured.map(([j], i) => button("slide:" + i, "", "", i === slide ? "active" : "", catalog[j][0])).join("")}</div>
 <button class="deck" data-action="feature" aria-label="Ouvrir ${esc(a[0])}"><span class="vinyl"></span>${art(a)}</button>
 <div class="slider">${btnIcon("prev", "arrow-left", "Album précédent")}${btnIcon("next", "arrow-right", "Album suivant")}</div></section>`;
}
const title = (label, action = "") =>
  `<div class="title"><h2>${esc(label)}</h2>${action}</div>`;
const shuffle = button(
  "shuffle",
  "Au hasard",
  "shuffle",
  "outline shuffle",
  "Choisir un album au hasard",
);
const tags = (labels, active, action) =>
  `<div class="tags">${labels.map((n, i) => button(action + ":" + i, esc(n), "", i === active ? "active" : "")).join("")}</div>`;
const genres = ["Tous", "Rap", "R&B", "Pop", "Rock", "Électro", "Soul"];
function grid(albums) {
  shown = albums;
  return (
    '<div class="grid">' +
    albums
      .map((a, i) => {
        const saved = has(db.queue, a),
          liked = has(db.favorites, a);
        const log = db.logs.find((l) => key(l.album) === key(a) && l.rating);
        return `<article><div class="cover">
 ${button("open:" + i, art(a), "", "", "Ouvrir " + a[0])}
 ${btnIcon("save:" + i, "bookmark", saved ? "Retirer de la file" : "À écouter", saved ? "on" : "")}</div>
 ${button("open:" + i, esc(a[0]), "", "name")}<p>${esc(a[1])}</p>
 <span class="accent">${liked ? "♥ " : ""}${esc(log?.rating)}</span></article>`;
      })
      .join("") +
    "</div>"
  );
}
function tools(journal = false) {
  return `<div class="tools"><input type="search" id="filter" value="${esc(filter)}" placeholder="Filtrer par titre ou artiste" aria-label="Filtrer"><select id="sort" aria-label="Trier">${[
    ["", journal ? "Plus récentes" : "Ajouts récents"],
    ["name", "Titre A – Z"],
    ["artist", "Artiste A – Z"],
    ...(journal
      ? [
          ["score", "Mieux notées"],
          ["old", "Plus anciennes"],
        ]
      : []),
  ]
    .map(
      ([v, n]) =>
        `<option value="${v}" ${sort === v ? "selected" : ""}>${n}</option>`,
    )
    .join("")}</select>${!journal ? shuffle : ""}</div>`;
}
function empty(text) {
  return `<div class="empty"><p>${esc(text)}</p><a class="pill primary" href="#explorer">Explorer les albums</a></div>`;
}
function rows() {
  const journal = page === "journal";
  const album = (x) => (journal ? x.album : x);
  const data = (journal ? db.logs : currentList()).filter((x) =>
    norm(album(x).slice(0, 2).join(" ") + " " + (x.review || "")).includes(
      norm(filter),
    ),
  );
  if (sort === "old") data.reverse();
  if (sort === "score") data.sort((a, b) => b.rating.length - a.rating.length);
  if (["name", "artist"].includes(sort)) {
    const i = sort === "artist" ? 1 : 0;
    data.sort((a, b) => album(a)[i].localeCompare(album(b)[i], "fr"));
  }
  $("#rows").innerHTML = !data.length
    ? empty(
        filter
          ? "Aucun résultat pour ce filtre."
          : journal
            ? "Note un premier album pour démarrer ton journal."
            : "Ajoute des albums depuis leur fiche.",
      )
    : journal
      ? data
          .map(
            (l) =>
              `<button class="line row" data-action="edit:${db.logs.indexOf(l)}">${art(l.album)}<div><b>${esc(l.album[0])}</b><p>${esc(l.album[1])} · ${date(l.date)}</p><span class="accent">${esc(l.rating)}</span><p>${esc(l.review)}</p></div>${icon("pencil")}</button>`,
          )
          .join("")
      : grid(data);
  if (!journal) shown = data;
}
function stats() {
  const logs = db.logs,
    rated = logs.filter((l) => l.rating);
  if (!logs.length)
    return empty("Tes statistiques apparaîtront après ta première écoute.");
  const count = new Map();
  logs.forEach(({ album: a }) => count.set(a[1], (count.get(a[1]) || 0) + 1));
  const values = [
    ["Écoutes", logs.length],
    ["Albums", new Set(logs.map((l) => key(l.album))).size],
    ["Artistes", count.size],
    [
      "Note moyenne",
      rated.length
        ? (
            rated.reduce((n, l) => n + l.rating.length, 0) / rated.length
          ).toLocaleString("fr", { maximumFractionDigits: 2 }) + " / 5"
        : "—",
    ],
  ];
  return (
    '<div class="stats">' +
    values.map(([k, v]) => `<div class="stat">${k}<b>${v}</b></div>`).join("") +
    "</div><h3>Artistes les plus écoutés</h3>" +
    [...count]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([a, n]) => `<div class="line row"><div>${esc(a)}</div>${n} ×</div>`)
      .join("") +
    "<h3>Répartition des notes</h3>" +
    [5, 4, 3, 2, 1]
      .map((n) => {
        const c = rated.filter((l) => l.rating.length === n).length;
        return `<div class="line row">${n} ★ <meter min="0" max="${rated.length || 1}" value="${c}"></meter>${c}</div>`;
      })
      .join("")
  );
}
function render() {
  $("#profile").innerHTML = db.name
    ? esc(db.name[0].toUpperCase())
    : icon("user-round");
  document
    .querySelectorAll("nav a")
    .forEach((a) => a.classList.toggle("active", a.hash === "#" + page));
  if (page === "explorer") {
    main.innerHTML =
      hero() +
      title("La sélection", shuffle) +
      tags(genres, genres.indexOf(genre), "genre") +
      grid(catalog.filter((a) => genre === "Tous" || a[4] === genre));
  } else if (page === "journal") {
    main.innerHTML =
      title("Mon journal", button("find", "Ajouter", "plus", "primary")) +
      tools(true) +
      '<div id="rows"></div>';
    rows();
  } else if (page === "bibliotheque") {
    main.innerHTML =
      title("Bibliothèque", button("new-list", "Liste", "plus", "primary")) +
      tags(
        ["À écouter", "Favoris", ...db.lists.map((l) => l.name)],
        tab,
        "tab",
      ) +
      (tab >= 2
        ? `<div class="tools">${button("rename", "Renommer", "pencil")}${button("delete-list", "Supprimer", "trash-2")}</div>`
        : "") +
      tools() +
      '<div id="rows"></div>';
    rows();
  } else if (page === "stats")
    main.innerHTML = title("Mes statistiques") + stats();
  else
    main.innerHTML =
      title("Résultats", button("home", "Retour", "arrow-left", "outline")) +
      (error
        ? "<p>Catalogue distant indisponible. Résultats locaux uniquement.</p>"
        : "") +
      (loading ? "<p>Recherche en cours…</p>" : "") +
      (results.length
        ? grid(results)
        : loading
          ? ""
          : empty("Aucun album trouvé. Essaie un autre titre."));
}
function revealTag() {
  const active = $(".tags .active");
  if (active)
    active.parentElement.scrollLeft =
      active.offsetLeft - active.parentElement.offsetLeft - 30;
}
function route() {
  clearTimeout(typing);
  request++;
  page = location.hash.slice(1);
  if (!pages.some((p) => p[0] === page)) page = "explorer";
  filter = sort = "";
  $("#query").value = "";
  dialog.close();
  render();
  window.scrollTo(0, 0);
}
window.onhashchange = route;
function home() {
  if (location.hash === "#explorer") route();
  else location.hash = "explorer";
}
$("nav").onclick = (e) => {
  if (e.target.closest("a")?.hash === location.hash) route();
};
$(".logo").onclick = () => {
  genre = "Tous";
  if (location.hash === "#explorer") route();
};
async function search() {
  const term = $("#query").value.trim(),
    id = ++request;
  if (!term) return route();
  page = "search";
  loading = true;
  error = false;
  results = catalog.filter((a) => norm(a[0] + " " + a[1]).includes(norm(term)));
  render();
  window.scrollTo(0, 0);
  try {
    let response;
    try {
      response = await fetch(
        "https://itunes.apple.com/search?entity=album&country=fr&limit=30&term=" +
          encodeURIComponent(term),
        { signal: AbortSignal.timeout(8000) },
      );
      if (!response.ok) throw Error();
    } catch {
      response = await fetch("api/search?q=" + encodeURIComponent(term), {
        signal: AbortSignal.timeout(9000),
      });
    }
    const data = await response.json();
    if (id !== request) return;
    for (const r of data.results) {
      if (!r.artworkUrl100 || !r.artistName || !r.collectionName) continue;
      const a = [
        r.collectionName,
        r.artistName,
        r.artworkUrl100.replace("100x100", "400x400"),
        r.releaseDate?.slice(0, 4) || "",
        r.primaryGenreName || "",
        r.collectionId,
      ];
      if (!has(results, a)) results.push(a);
    }
  } catch {
    if (id === request) error = true;
  }
  if (id === request) {
    loading = false;
    render();
  }
}
let typing;
$("#search").onsubmit = (e) => {
  e.preventDefault();
  clearTimeout(typing);
  search();
};
$("#query").oninput = () => {
  clearTimeout(typing);
  request++;
  typing = setTimeout(search, 450);
};
document.onkeydown = (e) => {
  if (dialog.open) return;
  if (e.key === "/" && !e.target.matches("input,textarea,select")) {
    e.preventDefault();
    $("#query").focus();
  }
  if (e.key === "Escape" && page === "search") home();
};
main.oninput = (e) => {
  if (e.target.id === "filter") {
    filter = e.target.value;
    rows();
  }
};
main.onchange = (e) => {
  if (e.target.id === "sort") {
    sort = e.target.value;
    rows();
  }
};
function modal(label, html) {
  dialog.innerHTML =
    `<div class="title"><h2 id="modalTitle">${esc(label)}</h2>${btnIcon("close", "x", "Fermer")}</div>` +
    html;
  if (!dialog.open) dialog.showModal();
}
function toggle(list, a) {
  return has(list, a) ? list.filter((b) => key(b) !== key(a)) : [a, ...list];
}
function change(field, a) {
  const list = toggle(db[field], a);
  if (
    commit(
      { ...db, [field]: list },
      has(list, a)
        ? field === "queue"
          ? "Ajouté à la file d’écoute"
          : "Ajouté aux favoris"
        : "Album retiré",
    )
  ) {
    render();
    if (dialog.open) albumActions();
  }
}
function albumActions() {
  const saved = has(db.queue, selected),
    liked = has(db.favorites, selected);
  $("#albumActions").innerHTML =
    button("favorite", "Favori", "heart", liked ? "on" : "") +
    button(
      "queue",
      saved ? "En attente" : "À écouter",
      "bookmark",
      saved ? "on" : "",
    ) +
    button("lists", "Listes", "list-plus") +
    btnIcon("share", "share-2", "Copier le lien Apple Music");
}
function setStars(n) {
  stars = n;
  document.querySelectorAll(".stars button").forEach((el, i) => {
    el.classList.toggle("rated", i < n);
    el.setAttribute("aria-pressed", i < n);
  });
  $("#score").textContent = n ? n + " / 5" : "Sans note";
}
function album(a, log = null) {
  selected = a;
  editing = log;
  const details = catalog.find((b) => key(a) === key(b)) || a;
  modal(
    log ? "Modifier l’écoute" : "Noter l’album",
    `
 <div class="row">${art(a)}<div><b>${esc(a[0])}</b><p>${esc(a[1])}</p><small>${esc(details.slice(3, 5).join(" · "))}</small></div>
 <a href="${musicUrl()}" aria-label="Ouvrir sur Apple Music" target="_blank" rel="noopener">${icon("external-link")}</a></div>
 <div id="albumActions" class="actions"></div>
 <div id="lists" hidden></div>
 <form id="entry">
 <label>Ta note · <span id="score"></span></label>
 <div class="stars">${[1, 2, 3, 4, 5].map((i) => button("star:" + i, "", "star", "", i + " sur 5")).join("")}</div>
 <label for="day">Date d’écoute</label><input id="day" type="date" required max="${today()}" value="${log?.date || today()}">
 <label for="review">Ta critique</label><textarea id="review" rows="3" placeholder="Ce que tu retiens de cet album…">${esc(log?.review)}</textarea>
 <div class="actions"><button class="primary wide" style="background:var(--pink)">${icon("check")}${log ? "Enregistrer les modifications" : "Ajouter au journal"}</button></div>
 </form>${log ? button("remove", "Supprimer cette écoute", "trash-2", "wide") : ""}`,
  );
  albumActions();
  setStars(log?.rating.length || 0);
  $("#entry").onsubmit = (e) => {
    e.preventDefault();
    const logs = [
      {
        album: a,
        date: $("#day").value,
        rating: "★".repeat(stars),
        review: $("#review").value.trim(),
      },
      ...db.logs.filter((x) => x !== log),
    ].sort((x, y) => y.date.localeCompare(x.date));
    if (
      commit(
        {
          ...db,
          logs,
          queue: log ? db.queue : db.queue.filter((b) => key(b) !== key(a)),
        },
        "Écoute enregistrée",
      )
    ) {
      dialog.close();
      render();
    }
  };
}
function musicUrl() {
  const a = catalog.find((b) => key(b) === key(selected)) || selected;
  return (
    "https://music.apple.com/fr/" +
    (Number.isInteger(a[5])
      ? "album/" + a[5]
      : "search?term=" + encodeURIComponent(a[0] + " " + a[1]))
  );
}
function lists() {
  $("#lists").hidden = false;
  $("#lists").innerHTML =
    db.lists
      .map((l, i) =>
        button(
          "list:" + i,
          esc(l.name),
          has(l.items, selected) ? "check" : "plus",
          "line",
        ),
      )
      .join("") + button("create", "Nouvelle liste", "plus", "accent");
}
function createList(rename = false, withAlbum = false) {
  const name = prompt(
    "Nom de la liste",
    rename ? db.lists[tab - 2].name : "",
  )?.trim();
  if (!name) return;
  if (
    db.lists.some(
      (l, i) => norm(l.name) === norm(name) && (!rename || i !== tab - 2),
    )
  )
    return alert("Ce nom existe déjà.");
  const next = db.lists.slice();
  if (rename) next[tab - 2] = { ...next[tab - 2], name };
  else next.push({ name, items: withAlbum ? [selected] : [] });
  if (commit({ ...db, lists: next })) {
    if (withAlbum) lists();
    else if (!rename) {
      tab = next.length + 1;
      filter = "";
    }
    render();
  }
}
function profile() {
  modal(
    "Mon profil",
    `<form id="identity"><label for="name">Pseudo</label><input id="name" maxlength="32" value="${esc(db.name)}" placeholder="Ton pseudo"><br><br><button class="primary wide">Enregistrer</button></form>
 <h3>Mes données</h3><p>Tes écoutes et tes listes restent dans ce navigateur. Exporte une copie avant de changer d’appareil ou de vider tes données.</p>
 ${button("export", "Exporter en JSON", "download", "line")}
 ${button("import", "Restaurer une sauvegarde", "upload", "line")}
 <input id="file" type="file" accept=".json" hidden>`,
  );
  $("#identity").onsubmit = (e) => {
    e.preventDefault();
    if (commit({ ...db, name: $("#name").value.trim() }, "Profil enregistré")) {
      dialog.close();
      render();
    }
  };
  $("#file").onchange = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      const data = {
        favorites: [],
        lists: [],
        name: "",
        ...JSON.parse(await file.text()),
      };
      const valid = (a) =>
        Array.isArray(a) &&
        a.length >= 3 &&
        a.slice(0, 3).every((x) => typeof x === "string") &&
        /^https:\/\/[\w.-]+\.mzstatic\.com\//.test(a[2]);
      if (
        typeof data.name !== "string" ||
        !data.queue.every(valid) ||
        !data.favorites.every(valid) ||
        !data.lists.every(
          (l) => typeof l.name === "string" && l.items.every(valid),
        ) ||
        !data.logs.every(
          (l) =>
            valid(l.album) &&
            typeof l.review === "string" &&
            typeof l.rating === "string" &&
            /^★{0,5}$/.test(l.rating) &&
            /^\d{4}-\d\d-\d\d$/.test(l.date),
        )
      )
        throw Error();
      if (
        confirm(
          "Remplacer tes données actuelles par cette sauvegarde de " +
            data.logs.length +
            " écoute(s) ?",
        ) &&
        commit(data, "Sauvegarde restaurée")
      ) {
        tab = 0;
        route();
      }
    } catch {
      alert("Sauvegarde Sillon non valide.");
    }
    e.target.value = "";
  };
}
$("#profile").onclick = $("#backup").onclick = profile;
document.addEventListener("click", async (e) => {
  const target = e.target.closest("[data-action]");
  if (!target) return;
  const [action, value] = target.dataset.action.split(":"),
    i = Number(value);
  switch (action) {
    case "close":
      dialog.close();
      break;
    case "home":
      home();
      break;
    case "next":
    case "prev":
    case "slide":
      slide =
        action === "slide"
          ? i
          : (slide + (action === "next" ? 1 : -1) + featured.length) %
            featured.length;
      $(".hero").outerHTML = hero();
      break;
    case "feature":
      album(heroAlbum());
      break;
    case "save-feature":
      change("queue", heroAlbum());
      break;
    case "genre":
      genre = genres[i];
      render();
      revealTag();
      break;
    case "tab":
      tab = i;
      filter = sort = "";
      render();
      revealTag();
      break;
    case "open":
      album(shown[i]);
      break;
    case "edit":
      album(db.logs[i].album, db.logs[i]);
      break;
    case "save":
      change("queue", shown[i]);
      break;
    case "favorite":
      change("favorites", selected);
      break;
    case "queue":
      change("queue", selected);
      break;
    case "star":
      setStars(stars === i ? 0 : i);
      break;
    case "share":
      try {
        await navigator.clipboard.writeText(musicUrl());
        target.innerHTML = icon("check");
      } catch {
        prompt("Lien Apple Music", musicUrl());
      }
      break;
    case "find":
      window.scrollTo(0, 0);
      $("#query").focus();
      break;
    case "shuffle":
      if (shown.length) album(shown[Math.floor(Math.random() * shown.length)]);
      else toast("Aucun album disponible");
      break;
    case "remove":
      if (
        confirm("Supprimer cette écoute ?") &&
        commit(
          { ...db, logs: db.logs.filter((l) => l !== editing) },
          "Écoute supprimée",
        )
      ) {
        dialog.close();
        render();
      }
      break;
    case "lists":
      if ($("#lists").hidden) lists();
      else $("#lists").hidden = true;
      break;
    case "list":
      if (
        commit({
          ...db,
          lists: db.lists.map((l, j) =>
            i === j ? { ...l, items: toggle(l.items, selected) } : l,
          ),
        })
      ) {
        lists();
        render();
      }
      break;
    case "create":
      createList(false, true);
      break;
    case "new-list":
      createList();
      break;
    case "rename":
      createList(true);
      break;
    case "delete-list":
      if (
        confirm("Supprimer cette liste ? Ton journal sera conservé.") &&
        commit({ ...db, lists: db.lists.filter((l, j) => j !== tab - 2) })
      ) {
        tab = 0;
        render();
      }
      break;
    case "export": {
      const link = document.createElement("a");
      link.href = URL.createObjectURL(
        new Blob([JSON.stringify(db, null, 2)], { type: "application/json" }),
      );
      link.download = "sillon-" + today() + ".json";
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 1000);
      break;
    }
    case "import":
      $("#file").click();
      break;
  }
});
route();
