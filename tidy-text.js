// Remet en forme les textes écrits EN MAJUSCULES par les organisateurs (titres, lieux) :
// « CONCERT DE CLÔTURE (TOULOUSE LES ORGUES) » -> « Concert de clôture (Toulouse les Orgues) ».
// Un texte déjà normal n'est jamais modifié.
const SMALL = new Set(["de", "du", "des", "la", "le", "les", "et", "à", "au", "aux", "en", "sur", "sous", "un", "une", "d", "l", "à", "ou", "par", "pour", "dans", "chez", "the", "of", "and", "in", "on", "at", "a"]);
const KEEP = /^(dj|mc|tv|tgv|ter|sncf|mjc|cgt|ps|vtt|bd|ufc|usa|uk|fr|ccas|ehpad|cmj|tnt|fc|ac|as|us|rc|sc|oc|bmx|dj's|xl|3d|2d)$/i;
const ROMAN = /^(?=[ivxlcdm]+$)m{0,3}(cm|cd|d?c{0,3})(xc|xl|l?x{0,3})(ix|iv|v?i{0,3})$/i;

function letters(s) { return (s.match(/[A-Za-zÀ-ÿŒœ]/g) || []); }
function mostlyUpper(s) {
  const l = letters(s);
  if (l.length < 4) return false;
  const up = l.filter((c) => c === c.toUpperCase() && c !== c.toLowerCase()).length;
  return up / l.length >= 0.6;
}
function fixWord(w, first) {
  const lower = w.toLowerCase();
  if (KEEP.test(w) || (ROMAN.test(w) && w.length <= 4 && w.length > 1 && !/^(mi|di|li|ci|mix|dix|mimi)$/i.test(w))) return w.toUpperCase();
  if (!first && SMALL.has(lower)) return lower;
  return lower.charAt(0).toUpperCase() + lower.slice(1);
}
const ordinal = (w) => w.replace(/^(\d+)(ÈMES?|EMES?|ÈRE|ERE|ER|NDE|ND)$/i, (m, n, f) => n + f.toLowerCase());   // « 2ÈME » -> « 2ème »
// fautes laissées par une mise en majuscule automatique, chez nous ou chez l'organisateur : « CŒUr », « 2ÈME », « C'Est », « New Year'S », « Xixe siècle »
const APRES = "Est|Es|Était|Étaient|Ai|As|Aime|Il|Ils|Elle|Elles|On|Un|Une|Y|En|Être|Avoir";
const LET = "A-Za-zÀ-ÿŒœ";
function retoucher(s) {
  if (mostlyUpper(s)) return s;   // tout en majuscules : tidyText s'en charge
  return s
    .replace(new RegExp("[" + LET + "]*Œ[A-ZÀ-Þ][a-zà-ÿ]+", "g"), (w) => w.charAt(0) + w.slice(1).toLowerCase())
    .replace(new RegExp("(?<![" + LET + "\\d])\\d+(?:ÈMES?|EMES?|ÈRE|ERE|ER|NDE|ND)(?![" + LET + "\\d])", "g"), ordinal)
    .replace(new RegExp("(?<=[a-zà-ÿ]['’])S(?![" + LET + "'’.])", "g"), "s")
    .replace(new RegExp("(?<![" + LET + "])([CcNnJjSsMmTt]|[Qq]u|[Ll]orsqu|[Pp]uisqu)(['’])(" + APRES + ")(?![" + LET + "'’])", "g"), (m, a, b, c) => a + b + c.toLowerCase())
    .replace(/(?<![A-Za-zÀ-ÿ])([DdLl]['’])(Une?|Être|Avoir|En|Y|On)(?![A-Za-zÀ-ÿ'’])/g, (m, a, b) => a + b.toLowerCase())   // pas « l'Est » (le point cardinal) ni « d'Aime » (la ville)
    .replace(/([Aa]ujourd['’])Hui(?![a-zà-ÿ])/g, "$1hui")
    .replace(/(?<![A-Za-zÀ-ÿ])(Xxi|Xx|Xix|Xviii|Xvii|Xvi|Xv|Xiv|Xiii|Xii)(?:e|eme|ème)(?![a-zà-ÿ])/g, (m, r) => r.toUpperCase() + "e");
}
function tidyText(s) {
  if (typeof s !== "string" || !mostlyUpper(s)) return s;
  let firstDone = false;
  return s.replace(/[A-Za-zÀ-ÿŒœ0-9]+/g, (w) => {
    if (/\d/.test(w)) return ordinal(w);
    const out = fixWord(w, !firstDone);
    if (/[A-Za-zÀ-ÿŒœ]/.test(w)) firstDone = true;
    return out;
  });
}
// « Place du 8 Mai, Place du 8 Mai, 41160 Morée » -> une seule fois. « Manziat, Manziat » reste tel quel : l'affichage le règle, et photo-du-lieu.js s'en sert.
function sansRepetition(s) {
  const p = s.split(/\s*,\s*/), q = p.filter((x, i) => !x || !i || x.toLowerCase() !== p[i - 1].toLowerCase());
  return q.length > 1 && q.length < p.length ? q.join(", ") : s;
}
// lieu : « MARCHÉ SAINT CYPRIEN Place Saint-Cyprien, Toulouse » -> seules les parties en majuscules sont retouchées
function tidyPlace(s) {
  // « Zénith de Dijon null Rue de Colchide » : case vide recopiée telle quelle par la source (en minuscules seulement, jamais « Null » dans un nom)
  if (typeof s === "string" && /\bnull\b/.test(s)) s = s.replace(/(\s*,)?\s*(?<![\p{L}\d])null(?![\p{L}\d])\s*(,\s*)?/gu, ", ").replace(/^, |, $/g, "");
  if (typeof s !== "string") return s;
  return sansRepetition(s).replace(/((?:[A-ZÀ-ÖØ-ÞŒ0-9'’\-]{2,}[ ]?)+)/g, (run) => {
    const t = run.trim();
    return letters(t).length >= 4 ? tidyText(t) + (run.endsWith(" ") ? " " : "") : run;
  });
}
// titre d'événement : balises HTML retirées, « &amp; » -> « & », espaces doubles et espaces en bord supprimés
function cleanTitle(s) {
  if (typeof s !== "string") return s;
  return s.replace(/<\/?[a-z][^>]*>/gi, " ").replace(/&amp;/gi, "&").replace(/&#0*39;|&apos;/gi, "'").replace(/&#8230;|&hellip;/gi, "…").replace(/&#821[67];|&[lr]squo;/gi, "’").replace(/[ \t\u00a0]{2,}/g, " ").trim();
}
// description : balises HTML retirées (<p>, <br>…), entités courantes décodées, espaces doubles supprimés.
// &lt; et &gt; restent tels quels exprès : on ne recrée jamais de balise.
function cleanDescription(s) {
  if (typeof s !== "string") return s;
  return s
    .replace(/<\s*(br|\/p|\/div|\/li|\/h[1-6])\b[^>]*>/gi, " ")
    .replace(/<\/?[a-z][^>]*>/gi, "")
    .replace(/&nbsp;/gi, " ").replace(/&quot;/gi, '"').replace(/&#0*39;|&apos;/gi, "'").replace(/&amp;/gi, "&")
    .replace(/[ \t\u00a0]{2,}/g, " ").replace(/ +([,.;:!?)])/g, (m, c) => (/[;:!?]/.test(c) ? " " + c : c)).trim();
}
// retours à la ligne perdus par la source : « One man Show musical60 minDate : », « deux heures de concertLe meilleur », « crise de rire ?Une comédie ».
// Un nom de marque (« HelloAsso », « YouTube », « iPhone »), une adresse internet ou « (Re)Découvrez » ne sont jamais coupés.
const COUPE_MOT = "Le|La|Les|Un|Une|Des|Du|De|Ce|Cette|Ces|Il|Elle|Ils|Elles|On|Nous|Vous|Tu|Je|Et|Avec|Dans|Pour|Par|Sur|Au|Aux|En|Entre|Date|Dates|Durée|Pitch|Auteur|Auteurs|Autrice|Mise|Texte|Musique|Avis|Tarif|Tarifs|Horaires?|Distribution|Synopsis|Réservations?|Public|Lieu|Artistes?|Interprètes?|Comédiens?|Spectacle|Concert|Présenté|Venez|Découvrez|Après|Depuis|Quand|Mais|Tout|Enfin";
const COLLE_MOT = new RegExp("(?<![A-Za-zÀ-ÿŒœ])(?!RandoDate)([A-Za-zÀ-ÿŒœ]?[a-zà-ÿœ]{2,})(?=(?:" + COUPE_MOT + ")(?![a-zà-ÿœ]))", "g"), COLLE_MIN = /(?<![A-Za-zÀ-ÿŒœ])([a-zà-ÿœ]{4,})(?=[A-ZÀÉÊ][a-zà-ÿœ]{2,}(?![A-ZÀ-Þ]))/g;
const COLLE_CHIFFRE = /(\d{1,2}h\d\d|\b20\d\d)(?=[A-ZÀ-Þ][a-zà-ÿ]{2,})/g, COLLE_POINT = /((?:[a-zà-ÿœ)»\d]{2}|[a-zà-ÿœ] )[.!?…]+|(?<=^)[!?]+|(?<!\([Rr]e)[)»])(?=[A-ZÀ-Þ][a-zà-ÿ]*(?:[\s,'’:]|$))/g;
const COLLE_MINUTES = /(\d ?)(min|mn|h)(?=(?:Date|Pitch|Durée|Auteur|Texte|Mise|De|Avec|Le|La|Les|Un|Une)(?![a-zà-ÿ]))/g, COLLE_NOMBRE = /(?<![A-Za-zÀ-ÿŒœ])([a-zà-ÿœ]{5,})(?=\d{1,3} ?(?:min|mn|minutes)(?![a-zà-ÿ]))/g;
const FINIE = /[.!?…»")\]]\s*$/;
function decoller(s) {
  if (typeof s !== "string") return s;
  const r = s.split(/(\s+)/).map((m) => (/[@/#]|www\.|\.(?:com|fr|org|net|eu)\b/i.test(m) ? m : m
    .replace(COLLE_MINUTES, "$1$2\n").replace(COLLE_CHIFFRE, "$1\n").replace(COLLE_MOT, "$1\n").replace(COLLE_MIN, "$1\n").replace(COLLE_POINT, "$1 "))).join("")
    .replace(COLLE_NOMBRE, "$1\n").replace(/ :(?=[A-ZÀ-Þ][a-zà-ÿ])/g, " : ");
  // texte coupé par la source : le site le reconnaît à sa longueur (fiche-texte.js), on la garde
  return r.length > s.length && !FINIE.test(s) && [160, 200, 255, 300, 400, 500].some((c) => s.length <= c && s.length >= c - 4) ? r.slice(0, s.length) : r;
}
module.exports = { retoucher, tidyText, tidyPlace, cleanTitle, cleanDescription, decoller };
