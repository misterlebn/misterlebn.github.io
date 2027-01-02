// Accès aux données des avis. Deux versions avec les mêmes fonctions : Firebase, ou exemples en mémoire.
import { demo, firebaseConfig } from "./avis-config.js";
export const estDemo = demo;
export const REFUS_MAX = 3, SIGNALEMENTS_MAX = 3, ATTENTE = 60;
const V = "https://www.gstatic.com/firebasejs/11.6.0/";

export const aujourdhui = () => Math.floor(Date.now() / 864e5); // numéro du jour, heure UTC

async function firebase() {
  const [A, U, F] = await Promise.all(["app", "auth", "firestore"].map(m => import(`${V}firebase-${m}.js`)));
  const app = A.initializeApp(firebaseConfig), auth = U.getAuth(app), db = F.getFirestore(app);
  const d = (...p) => F.doc(db, ...p), c = (...p) => F.collection(db, ...p);
  const lire = async r => { const s = await F.getDoc(r); return s.exists() ? s.data() : null; };
  const avisDe = s => s.docs.map(x => ({ ...x.data(), date: x.data().date?.toMillis() ?? Date.now() }));
  return {
    surCompte: f => U.onAuthStateChanged(auth, u => f(u ? { uid: u.uid } : null)),
    connecter: () => U.signInWithPopup(auth, new U.GoogleAuthProvider()),
    deconnecter: () => U.signOut(auth),
    profil: uid => lire(d("profils", uid)),
    seuil: async () => (await lire(d("reglages", "avis")))?.seuil ?? 3,
    changerSeuil: n => F.setDoc(d("reglages", "avis"), { seuil: n }),
    // La lecture n'est permise qu'au modérateur : si elle passe, c'est lui.
    estAdmin: async () => { try { await lire(d("admins", "acces")); return true; } catch { return false; } },
    async moyenne(jeu) {
      const s = (await F.getAggregateFromServer(c("jeux", jeu, "notes"), { n: F.count(), m: F.average("note") })).data();
      return { n: s.n, m: s.m || 0 };
    },
    maNote: async (jeu, uid) => (await lire(d("jeux", jeu, "notes", uid)))?.note || 0,
    noter: (jeu, uid, note) => F.setDoc(d("jeux", jeu, "notes", uid), { note, date: F.serverTimestamp() }),
    monAvis: (jeu, uid) => lire(d("jeux", jeu, "avis", uid)),
    avis: async jeu => avisDe(await F.getDocs(F.query(c("jeux", jeu, "avis"), F.where("statut", "==", "visible"), F.limit(100)))),
    async ecrire(jeu, uid, texte, pseudo) {
      const p = await lire(d("profils", uid)), s = (await lire(d("reglages", "avis")))?.seuil ?? 3;
      const ancien = await lire(d("jeux", jeu, "avis", uid));
      const statut = (p?.valides ?? 0) >= s && !["refuse", "masque"].includes(ancien?.statut) ? "visible" : "attente";
      const b = F.writeBatch(db), quand = F.serverTimestamp();
      if (p) b.update(d("profils", uid), { dernier: quand });
      else b.set(d("profils", uid), { pseudo, valides: 0, refus: 0, bloque: false, dernier: quand });
      b.set(d("jeux", jeu, "avis", uid), { jeu, uid, pseudo: p?.pseudo ?? pseudo, texte, statut, date: quand, signalements: ancien?.signalements ?? 0 });
      await b.commit(); return statut;
    },
    async signaler(jeu, auteur, uid) {
      const r = d("jeux", jeu, "avis", auteur), s = d("jeux", jeu, "avis", auteur, "signalements", uid);
      await F.runTransaction(db, async t => {
        const a = (await t.get(r)).data(), n = a.signalements + 1;
        t.set(s, { date: F.serverTimestamp() });
        t.update(r, { signalements: n, statut: n >= SIGNALEMENTS_MAX ? "masque" : "visible" });
      });
    },
    async effacer(uid, jeux) {
      for (const j of jeux) {
        await F.deleteDoc(d("jeux", j, "notes", uid));
        if (await lire(d("jeux", j, "avis", uid))) await F.deleteDoc(d("jeux", j, "avis", uid));
      }
      if (await lire(d("questions", uid))) await F.deleteDoc(d("questions", uid));
      if (await lire(d("profils", uid))) await F.deleteDoc(d("profils", uid));
    },
    async aModerer(jeux) {
      const l = await Promise.all(jeux.map(j => F.getDocs(F.query(c("jeux", j, "avis"), F.where("statut", "in", ["attente", "masque", "visible"]), F.limit(200)))));
      return l.flatMap(avisDe);
    },
    async bloques() { const s = await F.getDocs(F.query(c("profils"), F.where("bloque", "==", true), F.limit(200))); return s.docs.map(x => ({ uid: x.id, ...x.data() })); },
    maQuestion: uid => lire(d("questions", uid)),
    demander: (uid, texte) => F.setDoc(d("questions", uid), { uid, texte, reponse: "", date: F.serverTimestamp() }),
    questions: async () => avisDe(await F.getDocs(F.query(c("questions"), F.limit(200)))),
    repondre: (uid, reponse) => F.updateDoc(d("questions", uid), { reponse }),
    supprimerQuestion: uid => F.deleteDoc(d("questions", uid)),
    // Compteurs anonymes : aucun identifiant de joueur n'est envoyé.
    compterPartie: jeu => F.setDoc(d("jeux", jeu, "jours", String(aujourdhui())), { jour: aujourdhui(), joueurs: F.increment(1) }, { merge: true }),
    compterFavori: (jeu, plus) => F.setDoc(d("jeux", jeu, "compteurs", "favoris"), { n: F.increment(plus ? 1 : -1) }, { merge: true }),
    async stats(jeu, jours) {
      const [s, f] = await Promise.all([F.getDocs(F.query(c("jeux", jeu, "jours"), F.where("jour", ">", aujourdhui() - jours))), lire(d("jeux", jeu, "compteurs", "favoris"))]);
      const total = k => s.docs.reduce((t, x) => t + (x.data()[k] || 0), 0);
      return { joueurs: total("joueurs"), vitrine: total("vitrine"), lien: total("lien"), itch: total("itch"), favoris: f?.n || 0 };
    },
    accepter: a => F.runTransaction(db, async t => {
      const r = d("profils", a.uid), p = (await t.get(r)).data();
      t.update(d("jeux", a.jeu, "avis", a.uid), { statut: "visible", signalements: 0 });
      if (p && a.statut === "attente") t.update(r, { valides: p.valides + 1 });
    }),
    refuser: a => F.runTransaction(db, async t => {
      const r = d("profils", a.uid), p = (await t.get(r)).data();
      t.update(d("jeux", a.jeu, "avis", a.uid), { statut: "refuse" });
      if (p) t.update(r, { refus: p.refus + 1, bloque: p.bloque || p.refus + 1 >= REFUS_MAX });
    }),
    bloquer: (uid, oui) => F.updateDoc(d("profils", uid), oui ? { bloque: true } : { bloque: false, refus: 0 })
  };
}

function exemples() {
  let moi = null, f = () => {}, seuil = 3;
  const J = "everything-is-morphix", h = 36e5, t = Date.now();
  const profils = { a: { pseudo: "Joueur A", valides: 4, refus: 0, bloque: false }, b: { pseudo: "Joueur B", valides: 0, refus: 1, bloque: false }, c: { pseudo: "Joueur C", valides: 0, refus: 3, bloque: true } };
  const notes = { [J]: { a: 5, b: 4 } };
  const avis = [
    { jeu: J, uid: "a", pseudo: "Joueur A", texte: "Exemple d'avis affiché.", statut: "visible", signalements: 0, date: t - 5 * h },
    { jeu: J, uid: "b", pseudo: "Joueur B", texte: "Exemple d'avis en attente de validation.", statut: "attente", signalements: 0, date: t - 2 * h },
    { jeu: "brumeval", uid: "a", pseudo: "Joueur A", texte: "Exemple d'avis masqué après trois signalements.", statut: "masque", signalements: 3, date: t - h }];
  const questions = { a: { uid: "a", texte: "Exemple de question : le jeu marche-t-il sur téléphone ?", reponse: "", date: t - h } };
  const trouver = (j, u) => avis.find(a => a.jeu === j && a.uid === u);
  const oui = async x => x;
  return {
    surCompte: g => { f = g; g(moi); }, connecter: async () => { moi = { uid: "moi" }; f(moi); }, deconnecter: async () => { moi = null; f(null); },
    profil: u => oui(profils[u] || null), seuil: () => oui(seuil), changerSeuil: async n => { seuil = n; }, estAdmin: () => oui(true),
    moyenne: async j => { const v = Object.values(notes[j] || {}); return { n: v.length, m: v.length ? v.reduce((x, y) => x + y) / v.length : 0 }; },
    maNote: (j, u) => oui(notes[j]?.[u] || 0), noter: async (j, u, n) => { (notes[j] ||= {})[u] = n; },
    monAvis: (j, u) => oui(trouver(j, u) || null), avis: j => oui(avis.filter(a => a.jeu === j && a.statut === "visible")),
    async ecrire(jeu, uid, texte, pseudo) {
      const p = profils[uid] ||= { pseudo, valides: 0, refus: 0, bloque: false };
      if (Date.now() - (p.dernier || 0) < ATTENTE * 1000) throw { code: "permission-denied" };
      p.dernier = Date.now();
      let a = trouver(jeu, uid); if (!a) avis.push(a = { jeu, uid, signalements: 0 });
      return Object.assign(a, { pseudo: p.pseudo, texte, date: Date.now(), statut: p.valides >= seuil ? "visible" : "attente" }).statut;
    },
    async signaler(j, u) { const a = trouver(j, u); if (++a.signalements >= SIGNALEMENTS_MAX) a.statut = "masque"; },
    async effacer(u) { for (const j in notes) delete notes[j][u]; for (let i = avis.length; i--;) if (avis[i].uid === u) avis.splice(i, 1); delete questions[u]; delete profils[u]; },
    aModerer: () => oui(avis.filter(a => a.statut !== "refuse").map(a => ({ ...a }))),
    bloques: () => oui(Object.entries(profils).filter(x => x[1].bloque).map(([uid, p]) => ({ uid, ...p }))),
    maQuestion: u => oui(questions[u] ? { ...questions[u] } : null), demander: async (uid, texte) => { questions[uid] = { uid, texte, reponse: "", date: Date.now() }; },
    questions: () => oui(Object.values(questions).map(q => ({ ...q }))), repondre: async (u, r) => { questions[u].reponse = r; }, supprimerQuestion: async u => { delete questions[u]; },
    compterPartie: async () => {}, compterFavori: async () => {},
    stats: async (j, n) => { const k = JEUX.findIndex(x => x.id === j); const joueurs = Math.round((k * 37 % 50 + 5) * n / 7), vitrine = Math.round(joueurs * .6), itch = Math.round(joueurs * .1); return { joueurs, vitrine, itch, lien: joueurs - vitrine - itch, favoris: k * 5 % 17 }; },
    async accepter(a) { const r = trouver(a.jeu, a.uid); if (r.statut === "attente") profils[a.uid].valides++; r.statut = "visible"; r.signalements = 0; },
    async refuser(a) { trouver(a.jeu, a.uid).statut = "refuse"; const p = profils[a.uid]; if (++p.refus >= REFUS_MAX) p.bloque = true; },
    async bloquer(u, o) { profils[u].bloque = o; if (!o) profils[u].refus = 0; }
  };
}
export const ouvrir = async () => demo ? exemples() : firebase();
export const message = e => /permission-denied/.test(e?.code) ? "Refusé. Attends une minute entre deux avis. Si cela continue, ton compte est peut-être bloqué."
  : /popup/.test(e?.code) ? "La fenêtre de connexion a été fermée ou bloquée." : "Cela n'a pas marché. Vérifie ta connexion et réessaie.";
