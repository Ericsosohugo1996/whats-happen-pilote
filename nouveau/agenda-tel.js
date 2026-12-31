// Whazup — « Ajouter à mon agenda » sur la fiche d'une sortie : l'agenda du téléphone rappelle la sortie, sans compte ni notification.
// Un petit fichier .ics est fabriqué sur place (comme pour « Surprends-moi ») : rien n'est envoyé ni enregistré par Whazup.
// Rien d'inventé : sans heure connue, la sortie est notée sur la journée ; sans heure de fin connue, aucune fin n'est écrite.
// Chargé après l'accueil par plus-tard.js. POUR ANNULER : retirer « nouveau/agenda-tel.js » de sa liste.
(function (racine) {
  "use strict";
  var p2 = function (n) { return (n < 10 ? "0" : "") + n; };
  var texte = function (t) { return String(t == null ? "" : t).replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n"); };
  // une ligne de 75 octets au plus, comme le veut le format ; la suite commence par une espace
  function plier(l) { var out = "", n = 0; Array.from(l).forEach(function (c) { var o = encodeURIComponent(c).replace(/%../g, "x").length; if (n + o > 73) { out += "\r\n "; n = 1; } out += c; n += o; }); return out; }
  function heure(t) { var m = /^(\d{1,2}):(\d{2})/.exec(t || ""); return !m || +m[1] > 23 || /^00:00/.test(t) ? null : p2(+m[1]) + m[2] + "00"; }
  function demain(iso) { var d = new Date(iso + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + 1); return d.toISOString().slice(0, 10); }
  function ics(ev, adresse, maintenant) {
    var j = ev.date.replace(/-/g, ""), h = ev.horaires && ev.horaires.debut || ev.time, d = heure(h), f = ev.horaires && ev.horaires.debut && heure(ev.horaires.fin);
    var L = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Whazup//Sortie//FR", "CALSCALE:GREGORIAN", "BEGIN:VEVENT", "UID:" + texte(ev.id) + "-" + j + "@whazup.fr",
      "DTSTAMP:" + (maintenant || new Date()).toISOString().replace(/[-:]|\.\d+/g, "")];
    if (d) { L.push("DTSTART:" + j + "T" + d); if (f) L.push("DTEND:" + (f > d ? j : demain(ev.date).replace(/-/g, "")) + "T" + f); }
    else L.push("DTSTART;VALUE=DATE:" + j, "DTEND;VALUE=DATE:" + demain(ev.date).replace(/-/g, ""));
    L.push("SUMMARY:" + texte(ev.title)); if (ev.place) L.push("LOCATION:" + texte(ev.place));
    L.push("DESCRIPTION:" + texte((d ? "" : "Horaire à vérifier avec l’organisateur.\n") + "Toutes les infos : " + adresse), "URL:" + adresse);
    if (d) L.push("BEGIN:VALARM", "ACTION:DISPLAY", "DESCRIPTION:" + texte(ev.title), "TRIGGER:-PT3H", "END:VALARM");
    return L.concat("END:VEVENT", "END:VCALENDAR").map(plier).join("\r\n") + "\r\n";
  }
  if (typeof module !== "undefined" && module.exports) { module.exports = { ics: ics }; return; }

  if (typeof openDetail !== "function" || document.getElementById("nv-agenda")) return;
  var quand = document.getElementById("detail-time"); if (!quand) return;
  var b = document.createElement("button"); b.type = "button"; b.id = "nv-agenda"; b.textContent = "Ajouter à mon agenda"; b.hidden = true;
  b.style.cssText = "display:block;min-height:36px;margin:4px 0 -4px;padding:6px 0;border:0;background:none;color:inherit;font:600 14px/1.3 Inter,system-ui,sans-serif;text-decoration:underline;text-underline-offset:3px;cursor:pointer;text-align:left";
  quand.parentNode.insertBefore(b, quand.nextSibling);
  function courant() { try { return findEventById(state.currentEventId); } catch (e) { return null; } }
  function voir() { var ev = courant(); b.hidden = b.disabled = !(ev && !ev.isPlace && !ev.isBar && /^\d{4}-\d{2}-\d{2}$/.test(ev.date || "") && ev.date >= window.__wzIsoDay(0) && !(window.wzProchaineOuverture && window.wzProchaineOuverture(ev) !== ev.date)); if (b.hidden) b.style.display = "none"; else b.style.display = "block"; }
  b.addEventListener("click", function (e) {
    e.stopPropagation(); var ev = courant(); if (!ev) return;
    var lien = "https://whazup.fr/?ev=" + encodeURIComponent(ev.id) + "&v=" + encodeURIComponent(ev.city || "") + "&d=" + ev.date;
    var a = document.createElement("a"), u = URL.createObjectURL(new Blob([ics(ev, lien)], { type: "text/calendar;charset=utf-8" }));
    a.href = u; a.download = "sortie-whazup.ics"; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(u); }, 20000);
  });
  var base = openDetail;
  openDetail = function () { var r = base.apply(this, arguments); try { voir(); } catch (e) {} return r; };   // eslint-disable-line no-global-assign
  try { voir(); } catch (e) {}   // fiche ouverte avant l'arrivée de ce fichier
})(this);
