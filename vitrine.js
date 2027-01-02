{
const $=i=>document.getElementById(i);
const e=s=>String(s).replace(/[&<>"']/g,c=>"&#"+c.charCodeAt(0)+";");
const net=s=>s.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
const infos=j=>`${e(j.categorie)}${j.pokemon?" · fan Pokémon":""} · par <a href="${e(j.lienCreateur)}">${e(j.createur)}</a>`;
const u=JEUX.find(j=>j.une)||JEUX[0];
$("une").innerHTML=`<img src="${e(u.image)}" alt=""><div><h1>${e(u.nom)}</h1><p>${infos(u)}</p><p>${e(u.texte)}</p><a class="b" href="${e(u.jouer)}">Jouer</a></div>`;
let cat="Tous";
// Favoris : gardés seulement dans le navigateur du joueur.
const CLE="mbn-vitrine-favoris";
let fav=new Set();try{const v=JSON.parse(localStorage.getItem(CLE));if(Array.isArray(v))fav=new Set(v)}catch{}
let onglet=location.hash==="#recommandations"?"recommandations":"jeux";
const dans=j=>!!j.reco===(onglet==="recommandations");
const FONDS=["#23123a","#a3163a","#0b5d63","#7a3d00","#2b3f9e","#5b2a86"];
const image=j=>j.image?`<img src="${e(j.image)}" alt="" loading="lazy">`:`<div class="v" aria-hidden="true" style="background:${FONDS[JEUX.indexOf(j)%FONDS.length]}">${e(j.nom)}</div>`;
for(const b of $("onglets").children)b.querySelector("span").textContent=JEUX.filter(j=>!!j.reco===(b.dataset.o==="recommandations")).length;
const puces=()=>{const cats=["Tous","Favoris",...new Set(JEUX.filter(dans).map(j=>j.categorie))];if(!cats.includes(cat))cat="Tous";
for(const b of $("onglets").children)b.setAttribute("aria-pressed",b.dataset.o===onglet);$("reco").hidden=onglet!=="recommandations";
$("cats").innerHTML=cats.map(c=>`<button type="button" data-c="${e(c)}">${e(c)}</button>`).join("")};
const voir=()=>{
  const U=$("univers").value;
  const q=net($("q").value.trim());
  const l=JEUX.filter(j=>dans(j)&&(cat==="Tous"||(cat==="Favoris"&&fav.has(j.jouer))||j.categorie===cat)&&(!U||(U==="p")===!!j.pokemon)&&net([j.nom,j.categorie,j.texte,j.createur,j.encours?"en développement work in progress":""].join(" ")).includes(q)).sort((a,b)=>fav.has(b.jouer)-fav.has(a.jouer)||($("tri").value?a.nom.localeCompare(b.nom,"fr"):(a===u)-(b===u)));
  for(const b of $("cats").children)b.setAttribute("aria-pressed",b.dataset.c===cat);
  $("n").textContent=l.length?`${l.length} jeu${l.length>1?"x":""}`:cat==="Favoris"&&!JEUX.some(j=>dans(j)&&fav.has(j.jouer))?"Aucun favori pour l'instant. Clique sur le cœur d'un jeu pour le retrouver ici.":"Aucun jeu trouvé. Essaie un autre mot ou une autre catégorie.";
  const carte=j=>`<li>${image(j)}${j.encours?`<span class="dev">En développement</span>`:""}<button type="button" class="c" data-f="${e(j.jouer)}" aria-pressed="${fav.has(j.jouer)}" aria-label="Favori : ${e(j.nom)}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.5 4 12.6a5 5 0 0 1 7.1-7.1l.9.9.9-.9A5 5 0 0 1 20 12.6Z"/></svg></button><h2><a href="${e(j.jouer)}">${e(j.nom)}</a></h2><p class="m">${infos(j)}</p><p class="t">${e(j.texte)}</p><div class="p"><span class="b" aria-hidden="true">${e(j.bouton||"Jouer")}</span>${j.itch?`<a class="l" href="${e(j.itch)}">Page itch.io</a>`:""}${j.lien2?`<a class="l" href="${e(j.lien2.url)}">${e(j.lien2.texte)}</a>`:""}<button type="button" class="a" data-j="${e(j.id)}">Avis</button></div></li>`;
  $("grille").innerHTML=l.map(carte).join("");
};
$("onglets").addEventListener("click",v=>{const b=v.target.closest("button");if(!b)return;onglet=b.dataset.o;try{history.replaceState(null,"","#"+onglet)}catch{}puces();voir()});
addEventListener("hashchange",()=>{onglet=location.hash==="#recommandations"?"recommandations":"jeux";puces();voir()});
$("cats").addEventListener("click",v=>{const b=v.target.closest("button");if(b){cat=b.dataset.c;voir()}});
document.addEventListener("click",v=>{
  const b=v.target.closest(".c");if(!b)return;
  const k=b.dataset.f;fav.has(k)?fav.delete(k):fav.add(k);
  try{localStorage.setItem(CLE,JSON.stringify([...fav]))}catch{}
  document.dispatchEvent(new CustomEvent("favori",{detail:{jouer:k,plus:fav.has(k)}}));
  voir();[...document.querySelectorAll(".c")].find(x=>x.dataset.f===k)?.focus({preventScroll:true});
});
for(const i of ["q","univers","tri"])$(i).addEventListener("input",voir);
puces();voir();
}
