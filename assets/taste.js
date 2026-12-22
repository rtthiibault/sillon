function initTaste() {
  // Album identity is stable across imports, storefronts and most reissues.
  function canonical(a) {
    return key(a)
      .replace(
        /\s*[(\[][^\])]*(?:deluxe|edition|remaster|anniversary|bonus track)[^\])]*[\])]/g,
        "",
      )
      .trim();
  }
  const byAlbum = new Map(catalog.map((a) => [canonical(a), a]));
  const byArtist = new Map(catalog.map((a) => [norm(a[1]), a[6]]));
  const aliases = {
    "hip-hop/rap": "Rap",
    "hip hop": "Rap",
    "hip-hop": "Rap",
    "r&b/soul": "R&B",
    electronic: "Électro",
    electronique: "Électro",
    electronica: "Électro",
    dance: "Électro",
    "alternative rock": "Alternative",
    "rock alternatif": "Alternative",
    alternatif: "Alternative",
    "musique alternative": "Alternative",
    classical: "Classique",
    "french pop": "Pop française",
    soundtrack: "Bande originale",
    "rap francais": "Rap français",
    "hard rock": "Hard rock",
    metal: "Metal",
  };
  const genreIndex = new Map();
  for (const name of genreNames)
    genreIndex.set(norm(name), name[0].toUpperCase() + name.slice(1));
  for (const a of catalog)
    for (const tag of a[6]) genreIndex.set(norm(tag), tag);
  function resolveGenre(name) {
    return genreIndex.get(norm(name)) || aliases[norm(name)] || name.trim();
  }
  function styles(a) {
    const info = byAlbum.get(canonical(a));
    const labels = info?.[6] || [
      ...(byArtist.get(norm(a[1])) || []),
      typeof a[4] === "string" ? a[4] : "",
    ];
    const custom =
      db.labels?.find((l) => canonical(l.album) === canonical(a))?.tags || [];
    return [
      ...new Set([...custom, ...labels].filter(Boolean).map(resolveGenre)),
    ];
  }
  function libraryPool() {
    const unique = new Map();
    for (const a of [
      ...catalog,
      ...(db.labels || []).map((l) => l.album),
      ...db.favorites,
      ...db.queue,
      ...db.logs.map((l) => l.album),
      ...db.lists.flatMap((l) => l.items),
    ]) {
      if (!unique.has(canonical(a))) unique.set(canonical(a), a);
    }
    return [...unique.values()];
  }
  // Treat repeated listens as one observation per album, using its average rating.
  function profileSignals() {
    const known = new Map();
    function add(a) {
      const k = canonical(a);
      if (!known.has(k)) known.set(k, { a, total: 0, count: 0, heart: false });
      return known.get(k);
    }
    for (const l of db.logs) {
      const item = add(l.album);
      if (l.rating) {
        item.total += l.rating.length;
        item.count++;
      }
    }
    for (const a of db.favorites) add(a).heart = true;
    const signals = [];
    for (const item of known.values()) {
      const { a, total, count, heart } = item;
      const mean = count ? total / count : 3;
      const weight = (heart ? 3 : 0) + mean - 3;
      if (weight)
        signals.push({
          artist: norm(a[1]),
          tags: styles(a),
          weight,
          reason:
            a[0] + (heart ? " ♥" : " · " + Number(mean.toFixed(1)) + "/5"),
        });
    }
    for (const tag of db.tastes || [])
      signals.push({ tags: [tag], weight: 2, reason: tag });
    return { signals, known };
  }
  function recommendations(pool, offset = 0) {
    const { signals, known } = profileSignals();
    const hidden = new Set([...(db.skipped || []), ...db.queue.map(canonical)]);
    const frequency = new Map();
    const records = pool.map((a) => {
      const tags = styles(a);
      for (const tag of tags) frequency.set(tag, 1 + (frequency.get(tag) || 0));
      return { a, tags };
    });
    const ranked = [];
    for (const { a, tags } of records) {
      const id = canonical(a);
      if (known.has(id) || hidden.has(id)) continue;
      let score = 0,
        strongest = 0,
        reason = "";
      for (const s of signals) {
        const same = s.artist === norm(a[1]);
        const matches = s.tags
          .filter((t) => tags.includes(t))
          .sort((x, y) => frequency.get(x) - frequency.get(y));
        const points =
          s.weight *
          ((same ? 2 : 0) +
            matches.reduce(
              (v, t) => v + Math.log(1 + pool.length / frequency.get(t)),
              0,
            ) /
              Math.sqrt(s.tags.length));
        score += points;
        if (points > strongest) {
          strongest = points;
          reason = s.artist
            ? s.reason + " → " + (matches[0] || a[1])
            : "Tu aimes le style " + s.reason;
        }
      }
      if (score < 0) continue;
      ranked.push({
        a,
        score,
        reason: reason || "Hors de tes habitudes · " + (tags[0] || a[1]),
      });
    }
    ranked.sort((x, y) => y.score - x.score);
    const positive = ranked.filter((r) => r.score > 0);
    const source = positive.length >= 6 ? positive : ranked;
    // Rotate through the best matches, keeping one record per artist before repeats.
    const start = source.length ? offset % source.length : 0;
    const ordered = source.slice(start).concat(source.slice(0, start));
    const artists = new Set(),
      first = [],
      more = [];
    for (const rec of ordered) {
      const artist = norm(rec.a[1]);
      if (artists.has(artist)) more.push(rec);
      else {
        artists.add(artist);
        first.push(rec);
      }
    }
    return {
      items: first.concat(more).slice(0, 12),
      personal: signals.some((s) => s.weight > 0),
      matches: positive.length,
    };
  }
  return {
    canonical,
    styles,
    resolveGenre,
    libraryPool,
    recommendations,
    genreIndex,
    aliases,
    profileSignals,
  };
}
