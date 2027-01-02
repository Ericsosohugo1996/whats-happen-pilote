// Écrit dans index.html par premier-ecran.js (lire ce fichier d'abord). Pas chargé à part.
/* premier écran : gabarit de l'accueil, rempli avec la ville et les cartes choisies par le robot (data/premieres). Le vrai accueil prend la place dès qu'il est prêt. */
(function(){
  var P=document.getElementById("wz-prem"),T=document.getElementById("wz-prem-t"),u=new URLSearchParams(location.search),v="",d=document,autre=location.hash.length>1;
  u.forEach(function(x,k){ if(!/^(ville|page|utm_\w+|fbclid|gclid)$/.test(k)||(k==="page"&&x!=="accueil")) autre=true; });
  v=u.get("ville")||"";
  // visiteur qui revient : sa dernière ville (pas une commune ni une position)
  if(!v) try{ var o=JSON.parse(localStorage.getItem("wz_last_open_v1")||"null"); if(o&&o.city&&!o.com&&!o.pos&&!localStorage.getItem("wz_pending_soiree")) v=o.city; }catch(e){}
  // première visite : aucune ville dans l'adresse ni en mémoire, l'écran « Que fais-tu aujourd'hui ? »
  var rien=false; if(!v) try{ rien=!(JSON.parse(localStorage.getItem("wz_last_open_v1")||"null")||{}).city&&!localStorage.getItem("wz_pending_soiree"); }catch(e){}
  if(!P) return; if(autre||!rien&&(!/^[a-z0-9]+$/.test(v)||!NOMS[v])||!P.attachShadow){ P.remove(); return; }
  window.__wzPrem=1600;   // le bonhomme finit son clin d'œil (nouveau/ouverture-3d.js)
  var R=P.attachShadow({mode:"open"});
  if(rien){
    R.appendChild(document.getElementById("wz-prem-r").content.cloneNode(true)); var hh=new Date().getHours(); R.querySelector("x-body").setAttribute("data-wz-moment",hh>=18?"soir":hh>=12?"aprem":hh>=5?"matin":"nuit"); P.hidden=false;   // même règle que city-picker.js
    try{ navigator.permissions.query({name:"geolocation"}).then(function(r){ if(r.state==="granted") P.remove(); }).catch(function(){}); }catch(e){}   // position déjà permise : l'accueil arrive avec sa ville (warm-theme.js)
    return; }
  R.appendChild(T.content.cloneNode(true)); P.hidden=false;
  var $=function(s){ return R.querySelector(s); }, nom=NOMS[v]; $(".nv-city").textContent=$(".nv-count u").textContent=nom;
  var esc=function(s){ return String(s==null?"":s).replace(/[&<>"]/g,function(c){ return "&#"+c.charCodeAt(0)+";"; }); };
  function hash(s){ var x=0x811c9dc5; for(var i=0;i<s.length;i++){ x^=s.charCodeAt(i); x=Math.imul(x,0x01000193)>>>0; } return ("00000000"+x.toString(16)).slice(-8); }
  function photo(e){ var U=e.photo,m; if(!/^https?:/.test(U)) return U; if(e.local) return "photos-local/"+hash(U)+".webp"; m=/^https:\/\/upload\.wikimedia\.org\/wikipedia\/commons\/([0-9a-f]\/[0-9a-f]{2})\/([^\/?#]+\.(?:jpe?g|png))(?:[?#].*)?$/i.exec(U); if(m) U="https://thumb.wikimedia.org/wikipedia/commons/thumb/"+m[1]+"/"+m[2]+"/500px-"+m[2]; return "https://wsrv.nl/?url="+encodeURIComponent(U)+"&w=640&output=webp&q=75"; }
  var Z="Europe/Paris"; try{ var z=Intl.DateTimeFormat().resolvedOptions().timeZone; if(/^(America\/(Martinique|Guadeloupe|Port_of_Spain|Puerto_Rico|Marigot|St_Barthelemy|Cayenne|Miquelon)|Indian\/(Reunion|Mayotte)|Pacific\/(Noumea|Tahiti|Marquesas|Gambier|Wallis))$/.test(z)) Z=z; }catch(x){}   // outre-mer : même règle que window.__wzFuseau (app.js)
  var h=function(m){ return new Date(Date.now()-m*6e4).toLocaleTimeString("fr-FR",{timeZone:Z,hour:"2-digit",minute:"2-digit"}); },jour=function(n){ return new Date(Date.now()+n*864e5).toLocaleDateString("en-CA",{timeZone:Z,year:"numeric",month:"2-digit",day:"2-digit"}); };
  function quand(e){ var m=String(e.time||"").split(":"),H=parseInt(m[0],10),mi=String(m[1]||"00").slice(0,2),t=isNaN(H)||(H===0&&mi==="00")||(H===23&&mi==="59")?"":H+" h"+(mi==="00"?"":" "+mi),j=e.date===jour(0)?(t&&H>=17?"Ce soir":"Aujourd’hui"):e.date===jour(1)?"Demain":new Date(e.date+"T12:00:00").toLocaleDateString("fr-FR",{weekday:"short",day:"numeric",month:"short"}); return j.charAt(0).toUpperCase()+j.slice(1)+(t?" · "+t:""); }
  function carte(e,i){ var km=e.distance!=null?(Math.round(e.distance*10)/10).toString().replace(".",",")+" km":"",c=d.createElement("button"); c.type="button"; c.className="nv-aff nv-min"; c.setAttribute("data-q",'#nv-mq [data-ev="'+CSS.escape(e.id)+'"]');
    c.innerHTML='<span class="thumb"><img alt="" decoding="async" referrerpolicy="no-referrer"></span><span class="nv-top"><span class="nv-when">'+esc(quand(e))+'</span></span><span class="info"><span class="cat">'+esc(e.category)+'</span><span class="title">'+esc(e.ti||e.title)+'</span><span class="nv-l">'+PIN+"<span>"+esc([String(e.place||"").split(",")[0],km].filter(Boolean).join(" · "))+"</span></span>"+(e.photoCredit?'<span class="nv-k">📷 '+esc(e.photoCredit)+"</span>":"")+"</span>";
    var im=c.querySelector("img"); im.onload=function(){ im.classList.add("wz-in"); if(im.naturalWidth/im.naturalHeight<1.18||e.source==="shotgun"){ c.classList.add("nv-full"); c.style.setProperty("--im","url("+JSON.stringify(im.currentSrc||im.src)+")"); } }; if(i<2) im.fetchPriority="high"; im.src=photo(e); return c; }
  fetch("/data/premieres/"+v+".json").then(function(r){ return r.ok?r.json():null; }).then(function(D){
    var c=D&&D.j&&D.j[jour(0)]; if(!c||!c.length) return; var m=+h(0).slice(0,2)*60+ +h(0).slice(3),now=m<20?"00:00":h(20),ici=c[0]; c.forEach(function(x){ if(x[0]<=h(0)) ici=x; });
    var l=ici[1].map(function(i){ return D.e[i]; }).filter(function(e){ return e&&(e.date>jour(0)||(e.lim?m<=e.lim:!(e.time<now))); }); if(l.length<2) return;
    var p=ici[2]||"wz-tonight",b=$('[data-when="'+p+'"]'); if(b) b.setAttribute("aria-pressed","true");
    $(".nv-mqh b").textContent="À ne pas manquer"+(ici[3]?" bientôt":{today:" aujourd’hui","wz-tonight":" ce soir",tomorrow:" demain","wz-weekend":" ce week-end"}[p]||"");
    var z=$(".nv-mqr"); z.textContent=""; l.forEach(function(e,i){ z.appendChild(carte(e,i)); });
  }).catch(function(){});
})();
/* relais des touchers : le premier écran est dessiné avant que le site soit prêt. Un bouton touché s'enfonce tout de suite ; son action part dès que le vrai bouton est là. */
(function(){
  var h=document.documentElement,P=document.getElementById("wz-prem"),R=P&&P.shadowRoot,q="",champ=null,fini=false,appui=null;
  if(!R) return;
  function marque(t){ R.querySelectorAll(".wz-att").forEach(function(x){x.classList.remove("wz-att")}); if(t) t.classList.add("wz-att"); }
  function cible(e){ return e.target.closest&&e.target.closest("[data-q]"); }
  R.addEventListener("pointerdown",function(e){ var t=cible(e); appui=t; if(t) marque(t); },{passive:true});
  R.addEventListener("pointercancel",function(){ appui=null; if(!q) marque(null); },{passive:true});
  R.addEventListener("click",function(e){ e.preventDefault(); var t=cible(e); appui=null; if(!t) return; q=t.getAttribute("data-q"); champ=t.tagName==="INPUT"?t:null; marque(t); window.__wzTouche=Math.round(performance.now()); if(/surprise|idea|sur-top/.test(q)) ["min/nouveau/surprise.js","min/idea.js"].forEach(function(f){ var l=document.createElement("link"); l.rel="preload"; l.as="script"; l.href=f; document.head.appendChild(l); }); });   // « Surprends-moi » et « Une idée ? » : leurs fichiers partent au toucher, sans attendre la première photo
  // la première visite peut déjà faire défiler l'écran écrit : le vrai reprend à la même hauteur
  // (pendant qu'il se prépare, la page s'élargit un instant et cet écran revenait tout en haut : un saut sans doigt posé est annulé)
  var H=R.querySelector(".wz-nocity")&&R.querySelector("x-html"),haut=0,doigt=0;
  if(H){ H.addEventListener("touchmove",function(){ doigt=Date.now(); },{passive:true}); H.addEventListener("scroll",function(){ if(!H.scrollTop&&haut>40&&Date.now()-doigt>800) H.scrollTop=haut; else haut=H.scrollTop; },{passive:true}); }
  function partir(){ if(haut>0){ window.dispatchEvent(new Event("wheel")); window.scrollTo({top:haut,behavior:"instant"}); } P.remove(); }
  function lancer(){ var fin=Date.now()+4000; (function voir(){ var t=document.querySelector(q);
      if(t&&!P.contains(t)){ window.dispatchEvent(new Event("wheel")); if(champ){ var v=champ.value; t.focus({preventScroll:true}); if(v&&!t.value){ t.value=v; t.dispatchEvent(new Event("input",{bubbles:true})); } t.click(); } else t.click(); window.__wzLance=Math.round(performance.now()); q=""; P.remove(); return; }
      if(Date.now()<fin) setTimeout(voir,30); else partir(); })(); }
  // la place n'est rendue qu'à un accueil qui montre la même ville et, si des cartes sont dessinées, les mêmes avec leurs photos (2 s au plus) : rien ne change sous les yeux
  function pareil(){ if(H) return document.body.classList.contains("wz-nocity")&&["wz-locate-top","wz-pop-cities","wz-regions-btn"].every(function(id){ var a=R.getElementById(id),b=document.getElementById(id); return !!b&&Math.abs(a.getBoundingClientRect().top+H.scrollTop-b.getBoundingClientRect().top-window.scrollY)<3; }); var n=R.querySelector(".nv-city"),c=document.querySelector("#nv-head .nv-city"),i=document.querySelectorAll("#nv-mq .nv-min[data-ev] img"); return !document.body.classList.contains("wz-nocity")&&!!c&&!!n&&c.textContent.trim()===n.textContent.trim()&&(!R.querySelector(".nv-aff:not(.nv-sk)")||!!document.querySelector("[data-when][aria-pressed=true]")&&i.length>1&&i[0].complete&&i[1].complete); }
  function pret(){ if(fini||h.classList.contains("wz-boot")) return; fini=true; o.disconnect(); requestAnimationFrame(function(){ var fin=Date.now()+600,tard=Date.now()+2000; (function voir(){ if(appui&&Date.now()<fin||Date.now()<tard&&!pareil()) return setTimeout(voir,20); if(q) lancer(); else partir(); })(); }); }
  var o=new MutationObserver(pret); o.observe(h,{attributes:true,attributeFilter:["class"]});
})();
