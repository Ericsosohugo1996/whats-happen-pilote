// ids-uniques.js — deux fiches ne partagent jamais le même identifiant (30 déc. 2026). Appelé par split-data.js.
// 1) Même identifiant, même jour, même heure : c'est la même sortie, dont la source a changé le titre (« Camille + 1ère partie », « Camille + Gina Jacques »). Une seule reste.
// 2) Même identifiant, autre jour (agenda de Clermont) : toucher la séance de mars ouvrait celle de janvier. La première garde l'identifiant,
//    les suivantes prennent « identifiant-date » ; la première connaît aussi son nom daté, pour que les favoris tiennent quand elle change.
// Pour annuler : retirer la ligne « ids-uniques.js » de split-data.js.
"use strict";
const ANNULE = /annul[ée]/i, VAGUE = /\b1 ?[èe]re partie\b/i;
function rendreUniques(items) {
  const par = new Map(), retirer = new Set(), n = { memes: 0, seances: 0 };
  for (const e of items) { if (e.isPlace || e.id == null || !/^\d{4}-\d\d-\d\d/.test(String(e.date))) continue; const k = String(e.id); if (!par.has(k)) par.set(k, []); par.get(k).push(e); }
  for (const [id, tout] of par) {
    if (tout.length < 2) continue;
    const l = [];
    for (const e of tout) {
      const i = l.findIndex((x) => x.date === e.date && (x.time || "") === (e.time || "") && x.city === e.city);
      if (i < 0) { l.push(e); continue; }
      const garde = !ANNULE.test(l[i].title) && (ANNULE.test(e.title) || VAGUE.test(l[i].title) && !VAGUE.test(e.title)) ? e : l[i];   // l'une dit « annulé » : c'est elle qui compte, elle est retirée ensuite
      retirer.add(garde === e ? l[i] : e); l[i] = garde; n.memes++;
    }
    if (new Set(l.map((e) => e.city)).size > 1 || !/^cf-/.test(id)) continue;   // seulement l'agenda de Clermont : ailleurs l'identifiant porte déjà la date
    l.sort((a, b) => (a.date + (a.time || "") < b.date + (b.time || "") ? -1 : 1));
    const pris = new Set([id]);
    l.forEach((e, i) => {
      let d = id + "-" + e.date; if (pris.has(d)) d += "-h" + String(e.time || i).replace(/\D/g, "");
      pris.add(d);
      if (i) { e.id = d; n.seances++; } else if (l.length > 1) e.anciensIds = (e.anciensIds || []).concat(d);
    });
  }
  return { items: retirer.size ? items.filter((e) => !retirer.has(e)) : items, n };
}
module.exports = { rendreUniques };
