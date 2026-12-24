const assert = require("assert"), { oublierPhotosMortes } = require("../photos-mortes.js");
const S = () => [1, 2, 3, 4].map((i) => ({ id: "a" + i, photo: "https://cdt66.tourinsoft.com/upload/" + i + ".jpg", photoCredit: "X" })).concat({ id: "b", photo: "https://cdt34.media.tourinsoft.eu/upload/1.jpg", photoCredit: "Y" }, { id: "c" });
let l = S(); assert.strictEqual(oublierPhotosMortes(l, () => "404"), 4); assert.ok(!l[0].photo && !l[0].photoCredit); assert.ok(l[4].photo && l[4].photoCredit);
l = S(); assert.strictEqual(oublierPhotosMortes(l, (u) => (/2\.jpg/.test(u) ? "200" : "404")), 0); assert.ok(l[0].photo);   // une seule image répond : le site vit
for (const r of ["", "000", "503", "403"]) { l = S(); assert.strictEqual(oublierPhotosMortes(l, () => r), 0, r); }   // panne ou refus : on ne touche à rien
l = S().slice(0, 2); assert.strictEqual(oublierPhotosMortes(l, () => "404"), 0);
console.log("photos-mortes : OK");
