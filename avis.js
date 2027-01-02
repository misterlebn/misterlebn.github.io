// Étoiles et avis sur la page des jeux.
import { ouvrir, estDemo, message, aujourdhui } from "./base.js";
import { verifier } from "./filtre.js";
const el = (n, p = {}, ...e) => { const x = Object.assign(document.createElement(n), p); x.append(...e); return x; };
const fr = m => m.toFixed(1).replace(".", ",");
const B = await ouvrir();
const moy = new Map();
let moi = null, jeu = null, note = 0;

const boite = document.getElementById("avis"), $ = i => document.getElementById(i);
const libelle = id => { const v = moy.get(id); return v?.n ? `★ ${fr(v.m)} (${v.n}) · Avis` : "Donner un avis"; };
const poser = () => { for (const b of document.querySelectorAll(".a")) b.textContent = libelle(b.dataset.j); };
const charger = async id => { try { moy.set(id, await B.moyenne(id)); poser(); } catch {} };
document.documentElement.classList.add("avis-ok");
new MutationObserver(l => { if (l.some(m => [...m.addedNodes].some(n => n.querySelector))) poser(); })
  .observe(document.body, { childList: true, subtree: true });
poser(); JEUX.forEach(j => charger(j.id));

const dire = t => { $("a-info").textContent = t; };
const etoiles = () => { for (const b of $("a-notes").children) { b.setAttribute("aria-pressed", +b.dataset.n === note); b.classList.toggle("on", +b.dataset.n <= note); } };
async function montrer() {
  const id = jeu.id, u = moi;
  $("a-anonyme").hidden = !!u; $("a-form").hidden = !u;
  try {
    const [liste, p, n, a] = await Promise.all([B.avis(id), u && B.profil(u.uid), u ? B.maNote(id, u.uid) : 0, u && B.monAvis(id, u.uid)]);
    if (jeu?.id !== id || moi !== u) return;
    note = n; etoiles();
    $("a-pseudo").value = p?.pseudo || $("a-pseudo").value; $("a-pseudo").disabled = !!p;
    $("a-texte").value = a?.texte || ""; compter();
    $("a-etat").textContent = p?.bloque ? "Ton compte est bloqué : tu ne peux plus publier." :
      { attente: "Ton avis attend la validation.", refuse: "Ton avis a été refusé. Tu peux le modifier.", masque: "Ton avis est masqué en attendant une vérification." }[a?.statut] || "";
    $("a-liste").replaceChildren(...(liste.length ? liste.sort((x, y) => y.date - x.date).map(ligne) : [el("li", { textContent: "Aucun avis écrit pour l'instant." })]));
  } catch (e) { dire(message(e)); }
}
function ligne(a) {
  const li = el("li", {}, el("b", { textContent: a.pseudo }), el("span", { textContent: " · " + new Date(a.date).toLocaleDateString("fr-FR") }), el("p", { textContent: a.texte }));
  if (moi && a.uid !== moi.uid) {
    const b = el("button", { type: "button", className: "lien", textContent: "Signaler" });
    b.onclick = async () => { b.disabled = true; try { await B.signaler(a.jeu, a.uid, moi.uid); b.textContent = "Signalé, merci"; } catch { b.textContent = "Déjà signalé"; } };
    li.append(b);
  }
  return li;
}
const compter = () => { $("a-compte").textContent = `${$("a-texte").value.length} / 200`; };
document.addEventListener("click", v => {
  const b = v.target.closest(".a"); if (!b) return;
  jeu = JEUX.find(j => j.id === b.dataset.j); $("a-titre").textContent = jeu.nom; dire(""); $("a-liste").replaceChildren(); $("a-texte").value = ""; $("a-etat").textContent = ""; note = 0; etoiles();
  boite.showModal(); montrer();
});
$("a-demo").hidden = !estDemo;
$("a-fermer").onclick = () => boite.close();
boite.addEventListener("click", v => { if (v.target === boite) boite.close(); });
$("a-connexion").onclick = async () => { try { await B.connecter(); } catch (e) { dire(message(e)); } };
$("a-quitter").onclick = () => B.deconnecter();
$("a-texte").addEventListener("input", compter);
$("a-notes").addEventListener("click", async v => {
  const n = +v.target.closest("button")?.dataset.n; if (!n || !moi) return;
  const avant = note, id = jeu.id; note = n; etoiles();
  try { await B.noter(id, moi.uid, n); dire("Note enregistrée."); charger(id); } catch (e) { note = avant; etoiles(); dire(message(e)); }
});
$("a-form").addEventListener("submit", async v => {
  v.preventDefault();
  const t = $("a-texte").value.trim(), p = $("a-pseudo").value.trim(), id = jeu.id;
  if (p.length < 2) return dire("Choisis un pseudo d'au moins 2 caractères.");
  if (t.length < 2) return dire("Écris ton avis avant de l'envoyer.");
  const non = verifier(t) || (verifier(p) && "Ce pseudo n'est pas autorisé."); if (non) return dire(non);
  $("a-envoyer").disabled = true;
  try { const s = await B.ecrire(id, moi.uid, t, p); dire(s === "visible" ? "Avis publié." : "Avis envoyé. Il s'affichera après validation."); await montrer(); }
  catch (e) { dire(message(e)); }
  $("a-envoyer").disabled = false;
});
let sur = false;
$("a-effacer").onclick = async () => {
  if (!sur) { sur = true; $("a-effacer").textContent = "Confirmer : tout supprimer"; return; }
  sur = false; $("a-effacer").textContent = "Supprimer mes notes, avis et questions";
  try { await B.effacer(moi.uid, JEUX.map(j => j.id)); dire("Tes notes, avis et questions sont supprimés."); }
  catch { dire("Une partie n'a pas pu être supprimée. Demande-le sur le Discord."); }
  JEUX.forEach(j => charger(j.id)); montrer(); suivre();
};
// Statistiques anonymes : une partie comptée par jeu, par navigateur et par jour.
// Mes jeux se comptent eux-mêmes (compteur.js) ; ici, seulement les recommandations.
const idDe = lien => JEUX.find(j => j.jouer === lien)?.id;
document.addEventListener("click", v => {
  const a = v.target.closest("a"), id = a && idDe(a.getAttribute("href")); if (!id || !JEUX.find(j => j.id === id).reco) return;
  const cle = "mbn-vitrine-parties", jour = aujourdhui();
  let vu = {}; try { vu = JSON.parse(localStorage.getItem(cle)) || {}; } catch {}
  if (vu.jour !== jour) vu = { jour, ids: [] };
  if (vu.ids.includes(id)) return;
  vu.ids.push(id); try { localStorage.setItem(cle, JSON.stringify(vu)); } catch { return; }
  const fait = B.compterPartie(id).catch(() => {});
  if (estDemo || v.ctrlKey || v.metaKey || v.shiftKey || a.target) return;
  // Laisse au compteur le temps de partir, sans jamais retenir le joueur plus d'une demi-seconde.
  v.preventDefault(); Promise.race([fait, new Promise(r => setTimeout(r, 500))]).then(() => { location.href = a.href; });
});
document.addEventListener("favori", v => { const id = idDe(v.detail.jouer); if (id) B.compterFavori(id, v.detail.plus).catch(() => {}); });
$("question").hidden = false;
const qDire = t => { $("q-info").textContent = t; };
async function suivre() {
  const u = moi; $("q-connexion").hidden = !!u; $("q-form").hidden = true; $("q-suivi").hidden = true; if (!u) return;
  try {
    const q = await B.maQuestion(u.uid); if (moi !== u) return;
    if (q) $("q-suivi").replaceChildren(el("b", { textContent: "Ta question" }), el("p", { textContent: q.texte }), el("b", { textContent: q.reponse ? "Réponse du développeur" : "En attente de réponse" }), el("p", { textContent: q.reponse || "Tu pourras en poser une autre après la réponse." }));
    $("q-suivi").hidden = !q; $("q-form").hidden = !!q && !q.reponse;
  } catch (e) { qDire(message(e)); }
}
$("q-connexion").onclick = async () => { try { await B.connecter(); } catch (e) { qDire(message(e)); } };
$("q-form").addEventListener("submit", async v => {
  v.preventDefault(); const t = $("q-texte").value.trim();
  if (t.length < 5) return qDire("Écris ta question avant de l'envoyer.");
  const non = verifier(t); if (non) return qDire(non);
  try { await B.demander(moi.uid, t); $("q-texte").value = ""; qDire("Question envoyée. La réponse s'affichera ici."); await suivre(); }
  catch (e) { qDire(e?.code === "permission-denied" ? "Envoi refusé. Ton compte est peut-être bloqué." : message(e)); }
});
const bc = $("compte"); bc.hidden = false;
bc.onclick = async () => { try { await (moi ? B.deconnecter() : B.connecter()); } catch { bc.textContent = "Connexion annulée, réessayer"; } };
B.surCompte(async u => {
  moi = u; bc.textContent = u ? "Se déconnecter" : "Se connecter"; $("gestion").hidden = true;
  if (boite.open) montrer();
  suivre();
  // Le bouton est une commodité : ce sont les règles Firebase qui protègent les données.
  if (u && await B.estAdmin() && moi === u) $("gestion").hidden = false;
});
