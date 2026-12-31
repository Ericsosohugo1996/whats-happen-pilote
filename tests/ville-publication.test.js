// Formulaire « Publie ton événement » : la ville affichée est proposée, un choix fait à la main est gardé, aucun point tiré au hasard
const assert = require("assert"), fs = require("fs"), path = require("path");
const app = fs.readFileSync(path.join(__dirname, "..", "app.js"), "utf8");
const code = /function choisirVillePublication\(\)\{[\s\S]*?\n\}/.exec(app)[0];
let ecoute = null;
const select = { value: "aix", dataset: {}, options: [{ value: "aix" }, { value: "lyon" }, { value: "paris" }], addEventListener: (n, f) => { ecoute = f; } };
const state = { city: "lyon" };
const choisir = new Function("document", "state", code + "; return choisirVillePublication;")({ getElementById: () => select }, state);
const t = (n, f) => { try { f(); console.log("ok  ", n); } catch (e) { console.log("KO  ", n, "\n", e.message); process.exitCode = 1; } };
t("la ville du visiteur est proposée", () => { choisir(); assert.strictEqual(select.value, "lyon"); });
t("elle suit un changement de ville", () => { state.city = "paris"; choisir(); assert.strictEqual(select.value, "paris"); });
t("ville inconnue de la liste : rien ne change", () => { state.city = "nulle-part"; choisir(); assert.strictEqual(select.value, "paris"); });
t("un choix fait à la main est gardé", () => { select.value = "aix"; ecoute(); state.city = "lyon"; choisir(); assert.strictEqual(select.value, "aix"); });
t("adresse introuvable : centre de la ville ou de la commune, jamais un point au hasard", () => { const f = /publish-form"\)\.onsubmit[\s\S]*?photoAttente = ""/.exec(app)[0]; assert.ok(!/Math\.random/.test(f)); assert.ok(/centre = commune \|\| CITIES\[city\]/.test(f) && /lat: centre\.lat,/.test(f)); });
