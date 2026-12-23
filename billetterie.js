// billetterie.js — garder le lien de réservation quand deux fiches de la même sortie sont réunies (déc. 2026). Utilisé par split-data.js.
// Le tri garde la fiche la plus complète, souvent celle d'OpenAgenda : le lien Ticketmaster ou Shotgun de l'autre fiche était perdu, et « Réserver » avec lui.
// On retrouve la fiche retirée par son identifiant (« anciensIds »). Même jour et même heure exigés ; jamais sur une fiche de plusieurs jours (le lien ne vaut que pour une date).
// Le lien va dans « billetterie » : « link » reste la page d'où vient le texte.
// Pour annuler : retirer la ligne « billetterie.js » de split-data.js.
"use strict";
const HOTE = /^https:\/\/([^/]+\.)?(ticketmaster\.fr|shotgun\.live)\//;
const heure = (e) => String(e.time || "").slice(0, 5);
function garderBilletterie(items, sources) {
  const parId = new Map(); let n = 0;
  for (const l of sources) for (const e of l || []) if (e && e.id && HOTE.test(e.link || "")) parId.set(String(e.id), e);
  for (const ev of items) {
    if (ev.isPlace || HOTE.test(ev.link || "") || !Array.isArray(ev.anciensIds)) continue;
    const fin = ev.dateFin || ev.dateEnd;
    if (fin && fin !== ev.date) continue;
    const a = ev.anciensIds.map((id) => parId.get(String(id))).find((x) => x && x.date === ev.date && heure(x) === heure(ev));
    if (a) { ev.billetterie = a.link; n++; }
  }
  return n;
}
module.exports = { garderBilletterie };
