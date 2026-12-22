// Run with node --test taste.test.cjs
const assert = require("node:assert/strict");
const test = require("node:test");
const vm = require("node:vm");
const fs = require("node:fs");
function setup() {
  const db = { logs: [], favorites: [], queue: [], lists: [] };
  const engine = vm.runInNewContext(
    fs.readFileSync("catalog.js", "utf8") +
      "\n" +
      fs.readFileSync("assets/taste.js", "utf8") +
      "\n({catalog,...initTaste()})",
    {
      db,
      norm: (s) => s.toLowerCase().trim(),
      key: (a) => (a[1] + "|" + a[0]).toLowerCase(),
    },
  );
  const find = (name) => engine.catalog.find((a) => a[0] === name);
  const rec = () => engine.recommendations(engine.libraryPool());
  return { db, engine, find, rec };
}
test("Découverte sans historique et préférences explicites", () => {
  const { db, engine, rec } = setup();
  assert.equal(rec().personal, false);
  assert.equal(rec().items.length, 12);
  db.tastes = ["Shoegaze"];
  assert.ok(rec().items.every((i) => engine.styles(i.a).includes("Shoegaze")));
  assert.ok(engine.genreIndex.size > 2000);
});
test("La note modifie les groupes suggérés et la sélection exclut les écoutes", () => {
  const { db, find, rec, engine } = setup();
  const a = find("Souvlaki");
  db.logs = [{ album: a, rating: "★★★★★" }];
  const result = rec().items;
  assert.ok(result.some((i) => i.a[0] === "loveless"));
  assert.ok(!result.some((i) => i.a === a));
  assert.match(result[0].reason, /Souvlaki/);
  db.logs[0].rating = "★";
  assert.ok(rec().items.every((i) => !engine.styles(i.a).includes("Shoegaze")));
  db.logs.push({ album: a, rating: "★★★★★" });
  assert.equal(rec().personal, false);
});
test("Favoris anciens, file, masquage et genres personnalisés", () => {
  const { db, engine, rec, find } = setup();
  db.favorites = [find("Souvlaki").slice(0, 3)];
  const [one, two] = rec().items;
  db.queue = [one.a];
  db.skipped = [engine.canonical(two.a)];
  assert.ok(rec().items.every((i) => i.a !== one.a && i.a !== two.a));
  db.labels = [{ album: one.a, tags: ["Style perso"] }];
  assert.ok(engine.styles(one.a).includes("Style perso"));
});
