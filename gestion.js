import { ouvrir, estDemo, message } from "./base.js";
const $ = i => document.getElementById(i), el = (n, p = {}, ...e) => { const x = Object.assign(document.createElement(n), p); x.append(...e); return x; };
const B = await ouvrir(), dire = t => { $("info").textContent = t; };
$("demo").hidden = !estDemo;
const bouton = (t, c, f) => { const b = el("button", { type: "button", textContent: t, className: c }); b.onclick = async () => { b.disabled = true; try { await f(); dire(""); await voir(); } catch (e) { dire(message(e)); b.disabled = false; } }; return b; };
const nom = id => JEUX.find(j => j.id === id)?.nom || id;
const carte = (a, ...b) => el("li", {}, el("b", { textContent: a.pseudo }), el("span", { className: "g", textContent: ` · ${nom(a.jeu)} · ${new Date(a.date).toLocaleDateString("fr-FR")}${a.statut === "masque" ? " · masqué après signalements" : ""}` }), el("p", { textContent: a.texte }), el("div", { className: "r" }, ...b));
const remplir = (id, l, vide) => $(id).replaceChildren(...(l.length ? l : [el("li", { className: "g", textContent: vide })]));
async function voir() {
  const [l, b] = await Promise.all([B.aModerer(JEUX.map(j => j.id)), B.bloques()]);
  l.sort((x, y) => y.date - x.date);
  const bloquer = a => bouton("Bloquer le compte", "x", async () => { await B.refuser(a); await B.bloquer(a.uid, true); });
  remplir("attente", l.filter(a => a.statut !== "visible").map(a => carte(a, bouton(a.statut === "masque" ? "Réafficher" : "Accepter", "o", () => B.accepter(a)), bouton("Refuser", "", () => B.refuser(a)), bloquer(a))), "Rien à traiter.");
  remplir("visibles", l.filter(a => a.statut === "visible").map(a => carte(a, bouton("Retirer", "", () => B.refuser(a)), bloquer(a))), "Aucun avis affiché.");
  remplir("bloques", b.map(p => el("li", { className: "r" }, el("b", { textContent: p.pseudo }), bouton("Débloquer", "", () => B.bloquer(p.uid, false)))), "Aucun compte bloqué.");
}
$("entrer").onclick = async () => { try { await B.connecter(); } catch (e) { dire(message(e)); } };
$("changer").onclick = () => B.deconnecter();
$("reglage").onsubmit = async v => { v.preventDefault(); try { await B.changerSeuil(+$("seuil").value); dire("Réglage enregistré."); } catch (e) { dire(message(e)); } };
let S = [];
const note = s => s.n ? `${s.m.toFixed(1).replace(".", ",")} (${s.n})` : "aucune";
// D'où viennent les joueurs. Les recommandations ne se comptent que depuis la vitrine.
const provenance = s => {
  if (!s.joueurs) return ""; if (s.reco) return "Depuis la vitrine";
  const autre = s.joueurs - s.vitrine - s.lien - s.itch;
  return [`Vitrine ${s.vitrine}`, `Lien direct ${s.lien}`, `itch.io ${s.itch}`, ...(autre > 0 ? [`Non précisé ${autre}`] : [])].join(" · ");
};
const bilan = () => { const t = { joueurs: 0, vitrine: 0, lien: 0, itch: 0 }; for (const s of S) if (!s.reco) for (const k in t) t[k] += s[k]; return `Mes jeux : ${t.joueurs} joueur${t.joueurs > 1 ? "s" : ""}${t.joueurs ? ` (${provenance(t)})` : ""}`; };
function tracer() {
  $("bilan").textContent = bilan();
  const k = $("ordre").value, max = Math.max(1, ...S.map(s => s[k])); S.sort((a, b) => b[k] - a[k]);
  $("lignes").replaceChildren(...S.map(s => { const i = el("i"); i.style.width = `${s[k] / max * 100}%`; return el("tr", {}, el("td", { textContent: s.nom }, el("span", { className: "g prov", textContent: provenance(s) }), i), el("td", { textContent: s.joueurs }), el("td", { textContent: s.favoris }), el("td", { textContent: note(s) })); }));
}
async function stats() {
  const n = +$("periode").value;
  try { const l = await Promise.all(JEUX.map(async j => ({ nom: j.nom, reco: !!j.reco, ...await B.stats(j.id, n), ...await B.moyenne(j.id) }))); if (n === +$("periode").value) { S = l; tracer(); } } catch (e) { dire(message(e)); }
}
async function questions() {
  const l = (await B.questions()).sort((a, b) => !!a.reponse - !!b.reponse || b.date - a.date);
  remplir("l-questions", l.map(q => {
    const t = el("textarea", { rows: 3, maxLength: 1000, value: q.reponse }); t.setAttribute("aria-label", "Ta réponse");
    const agir = (nom, c, f) => { const b = el("button", { type: "button", textContent: nom, className: c }); b.onclick = async () => { b.disabled = true; try { await f(); dire(""); await questions(); } catch (e) { dire(message(e)); b.disabled = false; } }; return b; };
    return el("li", {}, el("span", { className: "g", textContent: `${new Date(q.date).toLocaleDateString("fr-FR")} · ${q.reponse ? "répondu" : "à répondre"}` }), el("p", { textContent: q.texte }), t,
      el("div", { className: "r" }, agir(q.reponse ? "Modifier la réponse" : "Répondre", "o", async () => { const r = t.value.trim(); if (r) await B.repondre(q.uid, r); }), agir("Supprimer", "", () => B.supprimerQuestion(q.uid))));
  }), "Aucune question.");
}
const VUES = { avis: ["moderer", voir], questions: ["questions", questions], stats: ["stats", stats] };
for (const k in VUES) $("o-" + k).onclick = async () => {
  for (const x in VUES) { $(VUES[x][0]).hidden = x !== k; $("o-" + x).setAttribute("aria-pressed", x === k); }
  try { await VUES[k][1](); } catch (e) { dire(message(e)); }
};
$("periode").onchange = stats; $("ordre").onchange = tracer;
$("copier").onclick = async () => {
  const t = [$("periode").selectedOptions[0].text, bilan(), ...S.map(s => `${s.nom} : ${s.joueurs} joueurs${s.joueurs ? ` (${provenance(s)})` : ""}, ${s.favoris} favoris, note ${note(s)}`)].join("\n");
  try { await navigator.clipboard.writeText(t); dire("Résumé copié."); } catch { dire("La copie n'a pas marché."); }
};
B.surCompte(async u => {
  if (estDemo) u ||= { uid: "demo" };
  $("entrer").hidden = !!u; $("tout").hidden = true; $("changer").hidden = true;
  if (!u) return dire("Connecte-toi avec ton compte pour modérer.");
  if (!await B.estAdmin(u.uid)) return dire("Ce compte n'a pas accès à la gestion."), $("changer").hidden = false;
  try { dire(""); $("seuil").value = await B.seuil(); await voir(); $("tout").hidden = false; } catch (e) { dire(message(e)); }
});
