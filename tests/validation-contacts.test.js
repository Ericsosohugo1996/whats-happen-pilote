// Validation d'une fiche envoyée par un visiteur : l'email et le contact vont dans « communityContacts », la fiche publique n'en garde rien
const assert = require("assert"), fs = require("fs"), path = require("path");
const app = fs.readFileSync(path.join(__dirname, "..", "app.js"), "utf8");
const code = /  function validerFiche\(id\)\{[\s\S]*?\n  \}/.exec(app)[0];
const EFFACE = { efface: true };
function essai(fiche, panne) {
  const base = { communityEvents: { x: { ...fiche } }, communityContacts: {} };
  const doc = (c, id) => ({ c, id, get: async () => ({ data: () => base[c][id] }) });
  const db = {
    collection: (c) => ({ doc: (id) => doc(c, id) }),
    batch: () => { const l = []; return {
      set: (r, v) => l.push(() => { base[r.c][r.id] = { ...base[r.c][r.id], ...v }; }),
      update: (r, v) => l.push(() => { for (const k in v) if (v[k] === EFFACE) delete base[r.c][r.id][k]; else base[r.c][r.id][k] = v[k]; }),
      commit: async () => { if (panne) throw new Error("panne"); l.forEach((f) => f()); } }; },
  };
  const firebase = { firestore: { FieldValue: { delete: () => EFFACE } } };
  return new Function("db", "firebase", "window", code + "; return validerFiche;")(db, firebase, {})("x").then(() => base, () => base);
}
const t = async (n, f) => { try { await f(); console.log("ok  ", n); } catch (e) { console.log("KO  ", n, "\n", e.message); process.exitCode = 1; } };
(async () => {
  await t("email et contact rangés à part, le reste intact", async () => {
    const b = await essai({ title: "Quiz", status: "pending", authorEmail: "a@example.com", contact: "@bar" });
    assert.deepStrictEqual(b.communityEvents.x, { title: "Quiz", status: "approved" });
    assert.deepStrictEqual(b.communityContacts.x, { authorEmail: "a@example.com", contact: "@bar" });
  });
  await t("email vide : retiré, rien à ranger", async () => {
    const b = await essai({ status: "pending", authorEmail: null });
    assert.deepStrictEqual(b, { communityEvents: { x: { status: "approved" } }, communityContacts: {} });
  });
  await t("panne : la fiche ne change pas", async () => {
    const f = { status: "pending", authorEmail: "a@example.com" }, b = await essai(f, true);
    assert.deepStrictEqual(b, { communityEvents: { x: f }, communityContacts: {} });
  });
  await t("aucune mise en ligne ne contourne le rangement", () => assert.ok(!/update\(\{ status: "approved" \}\)/.test(app)));
})();
