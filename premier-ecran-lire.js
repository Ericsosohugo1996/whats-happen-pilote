// premier-ecran-lire.js — lit le vrai accueil dans un navigateur et rend le gabarit de premier-ecran.json. Lancé par « node premier-ecran.js lire http://localhost:8080 ».
"use strict";
const lire=async(rien)=>{   // rien : l'écran « Que fais-tu aujourd'hui ? » de la première visite, avant le choix d'une ville
  const sel=['.nv-head, header#nv-head','#nv-aurora',rien?'.locate-bar':'#nv-hero','#wz-nav'],garde=sel.map(s=>document.querySelector(s)).filter(Boolean);
  const H=new Map();   // vrai élément -> copie
  const balise=e=>e===document.documentElement?'x-html':e===document.body?'x-body':e.tagName.toLowerCase();
  const ATT=/^(class|id|type|aria-.*|data-nv|data-when|data-mag|data-view|data-i18n|data-wznav|data-city|data-wz-moment|placeholder|role|width|height|viewBox|d|fill|stroke.*|src|alt|href|style|hidden|cx|cy|r|x|y|rx|ry|x1|x2|y1|y2|points|transform)$/;
  const copie=(e,profond)=>{const n=document.createElementNS(e.namespaceURI,balise(e));for(const a of e.attributes)if(ATT.test(a.name)&&!(a.name==='style'&&(e===document.body||e===document.documentElement)))n.setAttribute(a.name,a.value);H.set(e,n);if(profond)for(const c of e.childNodes){if(c.nodeType===3)n.appendChild(document.createTextNode(c.data));else if(c.nodeType===1&&!/^(SCRIPT|STYLE|TEMPLATE)$/.test(c.tagName)&&!(rien&&c.closest('.locate-bar')&&getComputedStyle(c).display==='none'))n.appendChild(copie(c,true))}return n};
  const racine=copie(document.documentElement,false);
  const place=e=>{if(H.has(e))return H.get(e);const p=place(e.parentElement),n=copie(e,false);p.appendChild(n);return n};
  garde.forEach(e=>{const p=place(e.parentElement);p.appendChild(copie(e,true))});
  // ordre du document
  // règles utiles (celles de tous les moments de la journée, pas seulement du moment de la lecture)
  const els=[...H.keys()],net=s=>s.replace(/\[data-wz-moment=[^\]]*\]/g,'[data-wz-moment]').replace(/::?(before|after|placeholder|marker|selection|first-letter|first-line|-webkit-[\w-]+(\([^)]*\))?|-moz-[\w-]+|backdrop|file-selector-button)/g,'').replace(/:(hover|focus-visible|focus-within|focus|active|visited|disabled|checked|placeholder-shown)(?![\w-])/g,'');
  const utile=s=>{let t=net(s).trim();if(!t||/[>+~]$/.test(t))t+='*';t=t.replace(/([\s>+~])$/,'$1*');try{return els.some(e=>e.matches(t))}catch(x){return false}};
  const coupe=s=>{const o=[];let p=0,c='';for(const k of s){if('(['.includes(k))p++;if(')]'.includes(k))p--;if(k===','&&!p){o.push(c);c=''}else c+=k}o.push(c);return o};
  const nom=s=>s.replace(/(^|[\s>+~,(])html(?=[\s.#:\[>+~,)]|$)/g,'$1x-html').replace(/(^|[\s>+~,(])body(?=[\s.#:\[>+~,)]|$)/g,'$1x-body').replace(/:root/g,'x-html');
  const anim=new Set(),KF={};
  const blocs=t=>{t=t.replace(/\/\*[\s\S]*?\*\//g,'');const o=[];let i=0;while(i<t.length){let k=i,g='';for(;k<t.length;k++){const c=t[k];if(g){if(c==='\\')k++;else if(c===g)g=''}else if(c==='"'||c==="'")g=c;else if(c==='{'||c===';')break}if(k>=t.length)break;if(t[k]===';'){i=k+1;continue}let n=1,m=k+1;g='';for(;m<t.length&&n;m++){const c=t[m];if(g){if(c==='\\')m++;else if(c===g)g=''}else if(c==='"'||c==="'")g=c;else if(c==='{')n++;else if(c==='}')n--}o.push([t.slice(i,k).trim(),t.slice(k+1,m-1)]);i=m}return o};
  const lis=t=>{let o='';for(const [a,c] of blocs(t)){if(a[0]==='@'){if(/^@(media|supports)/.test(a)){if(/hover:\s*hover|print/.test(a))continue;const x=lis(c);if(x)o+=a+'{'+x+'}'}else if(/keyframes/.test(a))KF[a.split(/\s+/)[1]]=a+'{'+c+'}';continue}if(/wz-boot/.test(a)||!c.trim())continue;const q=coupe(a).filter(x=>!/:(hover|focus|active|visited)/.test(x)).filter(utile);if(!q.length)continue;(c.match(/animation(-name)?:[^;]+/g)||[]).forEach(x=>x.split(/[\s,:]+/).forEach(y=>anim.add(y)));o+=q.map(x=>nom(x.trim())).join(',')+'{'+c.trim().replace(/\s*\n\s*/g,'')+'}'}return o};
  let css='';for(const f of document.styleSheets){if(f.disabled)continue;let t='';if(f.href){try{t=await (await fetch(f.href)).text()}catch(x){continue}}else t=f.ownerNode.textContent;const x=lis(t),m=f.media&&f.media.mediaText;css+=m&&m!=='all'?(x?'@media '+m+'{'+x+'}':''):x}
  for(const k of anim)if(KF[k])css+=KF[k];
  return{css,html:racine.outerHTML}};
module.exports = async (adresse) => {
  const { chromium } = require("playwright"), b = await chromium.launch(), p = await b.newPage({ viewport: { width: 360, height: 800 }, locale: "fr-FR", timezoneId: "Europe/Paris" });
  await p.route(/firestore|identitytoolkit|whazup-chiffres/, (r) => r.abort());
  await p.goto(adresse + "/?ville=lyon&page=accueil"); await p.waitForFunction(() => document.body.classList.contains("wz-v2") && document.querySelector("#nv-mq .nv-min[data-ev]") && !document.documentElement.classList.contains("wz-boot") && !document.getElementById("wz-prem"), null, { timeout: 30000 });
  await p.waitForTimeout(3000); const g = await p.evaluate(lire); g.noms = await p.evaluate(() => Object.fromEntries(Object.keys(CITIES).map((k) => [k, CITIES[k].name])));
  const q = await (await b.newContext({ viewport: { width: 360, height: 800 }, locale: "fr-FR", timezoneId: "Europe/Paris" })).newPage(); await q.route(/firestore|identitytoolkit|whazup-chiffres/, (r) => r.abort());
  await q.goto(adresse + "/"); await q.waitForFunction(() => document.body.classList.contains("wz-nocity") && document.getElementById("wz-pop-cities") && document.getElementById("wz-regions-btn") && !document.documentElement.classList.contains("wz-boot"), null, { timeout: 30000 });
  await q.waitForTimeout(3000); g.rien = await q.evaluate(lire, true); await b.close(); return g;
};
