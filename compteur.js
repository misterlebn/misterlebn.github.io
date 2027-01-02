// Compteur de joueurs des jeux de Mister BN. Anonyme : une fois par jeu, par navigateur et par jour,
// au premier clic ou à la première touche. Seule la provenance est notée : vitrine, itch.io ou lien direct.
// Dans un jeu : <script src="https://misterlebn.github.io/compteur.js" data-jeu="identifiant" async></script>
(() => {
  const jeu = document.currentScript?.dataset.jeu, CLE = "mbn-vitrine-parties", hote = location.hostname;
  const surItch = /(^|\.)(itch\.io|itch\.zone|hwcdn\.net)$/.test(hote);
  if (!/^[a-z0-9-]{1,60}$/.test(jeu || "") || !(surItch || hote === "misterlebn.github.io")) return;
  let de = null; try { de = new URL(document.referrer); } catch {}
  const source = surItch || (de && /(^|\.)itch\.io$/.test(de.hostname)) ? "itch"
    : de && de.hostname === "misterlebn.github.io" && /^\/(index\.html)?$/.test(de.pathname) ? "vitrine" : "lien";
  const jour = () => Math.floor(Date.now() / 864e5);
  const lire = () => { const v = JSON.parse(localStorage.getItem(CLE) || "null"); return v && v.jour === jour() && Array.isArray(v.ids) ? v : { jour: jour(), ids: [] }; };
  const SIGNES = ["pointerdown", "keydown", "touchstart"];
  const compter = () => {
    SIGNES.forEach(s => removeEventListener(s, compter, true));
    try {
      const vu = lire(); if (vu.ids.includes(jeu)) return;
      vu.ids.push(jeu); localStorage.setItem(CLE, JSON.stringify(vu));
      const base = "projects/mister-bn-games/databases/(default)/documents", un = { integerValue: "1" };
      const oublier = () => { try { const v = lire(); v.ids = v.ids.filter(x => x !== jeu); localStorage.setItem(CLE, JSON.stringify(v)); } catch {} };
      fetch(`https://firestore.googleapis.com/v1/${base}:commit`, {
        method: "POST", keepalive: true, credentials: "omit", referrerPolicy: "no-referrer", headers: { "Content-Type": "text/plain" },
        body: JSON.stringify({ writes: [{
          update: { name: `${base}/jeux/${jeu}/jours/${vu.jour}`, fields: { jour: { integerValue: String(vu.jour) } } },
          updateMask: { fieldPaths: ["jour"] },
          updateTransforms: [{ fieldPath: "joueurs", increment: un }, { fieldPath: source, increment: un }]
        }] })
      }).then(r => { if (!r.ok) oublier(); }, () => {}); // envoi coupé : il a pu arriver, on ne recompte pas
    } catch {}
  };
  SIGNES.forEach(s => addEventListener(s, compter, { capture: true, passive: true }));
})();
