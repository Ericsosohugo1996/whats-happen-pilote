// Recherche d'amis : l'empreinte de l'email est un vrai SHA-256, la fiche ne reçoit pas l'email. Lancer : node tests/recherche-amis.test.js
const assert = require("assert"), fs = require("fs"), crypto = require("crypto");
const src = fs.readFileSync(__dirname + "/../friends.js", "utf8").replace(/\r\n/g, "\n");
const pris = (n) => new RegExp("  (async )?function " + n + "\\([\\s\\S]*?\\n  }\\n").exec(src)[0];
const empreinte = new Function(pris("empreinte") + "return empreinte;")();
for (let i = 0; i < 130; i++) {   // toutes les longueurs autour des blocs de 64 octets
  const e = "é".repeat(i % 3) + "a".repeat(i) + "@example.com";
  assert.strictEqual(empreinte(e), crypto.createHash("sha256").update(e).digest("hex"), e);
}
assert.strictEqual(empreinte(" Ami@Example.com "), empreinte("ami@example.com"));

const EFFACE = { efface: true };
function monde(base, refus) {
  const db = { collection: (c) => ({
    doc: (id) => ({
      set: async (v) => { base[c] = base[c] || {}; base[c][id] = { ...base[c][id], ...v }; for (const k in v) if (v[k] === EFFACE) delete base[c][id][k]; },
      get: async () => { if (refus === c) throw new Error("refus"); const d = (base[c] || {})[id]; return { exists: !!d, data: () => d }; } }),
    where: (k, o, v) => ({ limit: () => ({ get: async () => { const l = Object.keys(base[c] || {}).filter((i) => base[c][i][k] === v); return { empty: !l.length, docs: l.map((id) => ({ id })) }; } }) }) }) };
  const firebase = { firestore: { FieldValue: { delete: () => EFFACE } } };
  return new Function("db", "firebase", "niceName", pris("empreinte") + pris("upsertPublicProfile") + pris("findUserByEmail") + "return { upsertPublicProfile, findUserByEmail };")(db, firebase, () => "Ami");
}
(async () => {
  const base = { publicProfiles: { u: { email: "ami@example.com", name: "Ami" }, v: { email: "vieux@example.com" } } }, m = monde(base);
  await m.upsertPublicProfile({ uid: "u", email: "ami@example.com" });
  assert.deepStrictEqual(Object.keys(base.publicProfiles.u).sort(), ["name", "updatedAt"], "plus d'email dans la fiche");
  assert.deepStrictEqual(base.emailIndex, { [empreinte("ami@example.com")]: { uid: "u" } });
  assert.deepStrictEqual(await m.findUserByEmail("AMI@example.com"), { uid: "u", email: "ami@example.com" });
  assert.strictEqual((await m.findUserByEmail("vieux@example.com")).uid, "v", "compte pas encore rangé");
  assert.strictEqual(await m.findUserByEmail("inconnu@example.com"), null);
  assert.strictEqual((await monde(base, "emailIndex").findUserByEmail("vieux@example.com")).uid, "v", "avant la mise à jour des règles");
  console.log("recherche-amis : tout est bon");
})().catch((e) => { console.error(e); process.exit(1); });
