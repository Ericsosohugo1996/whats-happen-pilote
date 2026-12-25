(function(){"use strict";var a="whazup.contact@gmail.com",c="#wz-report{display:block;margin:10px 0 0;font-size:12.5px;color:#9BA5C2;text-decoration:underline;cursor:pointer}#wz-report:focus-visible{outline:2px solid #E8604C;outline-offset:2px}";function d(){try{if(typeof state<"u"&&state&&state.currentEventId)return String(state.currentEventId)}catch{}return""}function u(){var t=document.getElementById("detail-title"),n=t?t.textContent.trim():"",e=d(),r="Signalement Whazup : "+n,l=`Bonjour,

Je souhaite signaler ce contenu :
Titre : `+n+`
`+(e?"Identifiant : "+e+`
`:"")+"Page : "+location.href+`

Motif (contenu inapproprié, informations fausses, droits d'auteur, autre) :

`;return"mailto:"+a+"?subject="+encodeURIComponent(r)+"&body="+encodeURIComponent(l)}function o(){var t=document.getElementById("detail-desc");if(!t)return!1;if(document.getElementById("wz-report"))return!0;if(!document.getElementById("wz-report-css")){var n=document.createElement("style");n.id="wz-report-css",n.textContent=c,document.head.appendChild(n)}var e=document.createElement("a");return e.id="wz-report",e.href="#",e.textContent="Signaler ce contenu",e.addEventListener("click",function(r){r.preventDefault(),location.href=u()}),t.insertAdjacentElement("afterend",e),!0}function i(){try{if(o())return;var t=0,n=setInterval(function(){t++,(o()||t>40)&&clearInterval(n)},500)}catch(e){console.error("report-content.js",e)}}document.readyState==="loading"?document.addEventListener("DOMContentLoaded",i):i()})();
