// Filtre de contenu : gros mots, insultes et liens. Pour ajouter un mot, l'écrire sans accent.
const MOTS = `connard connasse conard conasse encule enculer enculee salope salopard salaud pute putain merde merdeux batard fdp ntm
nique niquer niquetamere bite couille couillon chier chiasse branleur branler bouffon abruti debile bougnoule bicot negre negro youpin
tarlouze tafiole gouine pouffiasse petasse trouduc suicidetoi
fuck fucker fucking motherfucker shit bitch asshole cunt dick whore slut nigger nigga faggot bastard kys`.split(/\s+/);
const SIGNES = { "0":"o", "1":"i", "!":"i", "3":"e", "4":"a", "@":"a", "5":"s", "$":"s", "7":"t", "€":"e" };
const serrer = m => m.replace(/(.)\1+/g, "$1");
const LISTE = new Set(MOTS.map(serrer));
const plat = t => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const interdit = m => { m = serrer(m); return LISTE.has(m) || LISTE.has(m.replace(/(s|x)$/, "")); };
// Renvoie "" si le texte passe, sinon la raison du refus.
export function verifier(texte) {
  const t = plat(texte);
  if (/https?:|www\.|\b[a-z0-9-]+\.(com|fr|net|org|io|gg|ru|xyz|me|be|tv|co|app|link|ly)\b/.test(t)) return "Les liens ne sont pas autorisés.";
  if (/(.)\1{7,}/.test(t)) return "Trop de caractères répétés.";
  // Ponctuation de fin retirée avant de lire « ! » comme un « i ».
  const mots = t.split(/\s+/).map(m => m.replace(/^[^a-z0-9@$€]+|[^a-z0-9@$€]+$/g, ""));
  const lus = mots.map(m => m.replace(/[013457!@$€]/g, c => SIGNES[c]));
  const morceaux = [];
  let lettres = "";
  for (const m of lus) {
    morceaux.push(m.replace(/[^a-z]/g, ""), ...m.split(/[^a-z]+/));
    if (/^[a-z]$/.test(m)) lettres += m; else { morceaux.push(lettres); lettres = ""; }
  }
  morceaux.push(lettres);
  return morceaux.some(m => m && interdit(m)) ? "Ce texte contient un mot interdit." : "";
}
