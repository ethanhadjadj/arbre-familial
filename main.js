import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.121.0/+esm";
import { URL_SUPABASE, CLE_PUBLIQUE, VERSIONS } from "./config.js";
import { start } from "./arbre.js";

const sb = createClient(URL_SUPABASE, CLE_PUBLIQUE), $ = id => document.getElementById(id);
const BUCKET = sb.storage.from("arbre");
let open = false;

async function json(name) {
  const { data, error } = await BUCKET.download(name);
  if (error) throw error;
  return JSON.parse(await data.text());
}
async function enter() {
  if (open) return;
  open = true;
  $("msg").textContent = "Ouverture de l'arbre…";
  try {
    let dir = "", got;
    // Les données viennent de la base ; les anciens fichiers du stockage servent de secours.
    const { data: base } = await sb.rpc("lire_arbre");
    if (base && base.donnees) got = [base.donnees, base.pages];
    if (!got) for (const [b, end] of VERSIONS) {
      try { got = await Promise.all([json(`${b}data${end}.json`), json(`${b}pages${end}.json`)]); dir = b; break; } catch { }
    }
    if (!got) throw 0;
    const [tree, pages] = got, where = tree.W || {}, IMG = {};
    const files = [...new Set(tree.D.flatMap(d => [...d.im, d.th]))];
    // Les adresses des images durent 12 heures : on les renouvelle avant.
    let signed = 0;
    const sign = async () => {
      const { data, error } = await BUCKET.createSignedUrls(files.map(f => folder(where[f], dir) + f + ".jpg"), 12 * 3600);
      if (error) throw error;
      files.forEach((f, i) => { IMG[f] = data[i].signedUrl; }); signed = Date.now();
    };
    await sign();
    const renew = async () => { if (Date.now() - signed > 10 * 3600e3) try { await sign(); dispatchEvent(new HashChangeEvent("hashchange")); } catch { } };
    setInterval(renew, 6e5); document.addEventListener("visibilitychange", () => { if (!document.hidden) renew(); });
    $("app").innerHTML = pages.body + '<button id="out">Se déconnecter</button>';
    $("login").hidden = true;
    $("out").onclick = async () => { await sb.auth.signOut(); location.replace(location.pathname); };
    if (/access_token|error|code=/.test(location.href)) history.replaceState(null, "", location.pathname);
    if (!$("tree")) adapt(tree.P);
    start({ P: tree.P, D: tree.D, IMG, LETTERS: pages.letters });
  } catch {
    open = false;
    $("msg").textContent = "Tu es connecté, mais l'arbre n'est pas accessible : fichiers pas encore envoyés, ou adresse non invitée. Recharge la page pour réessayer.";
  }
}
$("login").querySelector("form").addEventListener("submit", async e => {
  e.preventDefault();
  const email = $("mail").value.trim(), password = $("pass").value;
  $("msg").textContent = "Connexion…";
  if (password) {
    const { error } = await sb.auth.signInWithPassword({ email, password });
    if (error) $("msg").textContent = "Adresse ou mot de passe incorrect.";
    return;
  }
  const { error } = await sb.auth.signInWithOtp({ email, options: { emailRedirectTo: location.origin + location.pathname, shouldCreateUser: false } });
  if (error) { $("msg").textContent = "Impossible d'envoyer l'e-mail. Vérifie que cette adresse a été invitée, ou réessaie dans une minute."; return; }
  $("msg").textContent = "E-mail envoyé. Tape le code reçu, ou ouvre le lien sur cet appareil.";
  $("codebox").hidden = false; $("code").focus();
});
$("okcode").addEventListener("click", async () => {
  const token = $("code").value.replace(/\D/g, "");
  if (token.length < 6) { $("msg").textContent = "Le code contient au moins 6 chiffres."; return; }
  $("msg").textContent = "Vérification…";
  const { error } = await sb.auth.verifyOtp({ email: $("mail").value.trim(), token, type: "email" });
  if (error) $("msg").textContent = "Code incorrect ou expiré. Demande un nouvel e-mail.";
});
$("code").addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); $("okcode").click(); } });
sb.auth.onAuthStateChange((_e, session) => { if (session) setTimeout(enter, 0); });
if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});

/* Pages envoyées avant la nouvelle vue d'accueil : on refait ce bloc à partir des données. */
function adapt(P) {
  const v = $("v-arbre"), t = v.querySelector("h1").textContent, n = { P: 0, C: 0, S: 0, V: 0 };
  Object.values(P).forEach(p => { if (p.s in n) n[p.s]++; });
  v.className = "view dark home";
  v.innerHTML = `<div class="bar"><h1></h1><div class="seg" role="group" aria-label="Affichage"><button data-mode="fan">Éventail</button><button data-mode="tree">Arbre classique</button></div></div><div class="stage"><svg id="fan" viewBox="118 24 860 504" role="img" aria-label="Éventail des ancêtres"></svg><svg id="tree" role="img" aria-label="Arbre classique" hidden></svg><div class="tools" hidden><button data-t="in" aria-label="Zoomer">+</button><button data-t="out" aria-label="Dézoomer">−</button><button data-t="fit">Tout voir</button><button data-t="more">Tout déplier</button></div></div><div class="key">` +
    [["P", "attestés par un document"], ["C", "recoupés, acte non vu"], ["S", "sûrs selon la famille"], ["V", "à vérifier"]].map(([k, l]) => `<span><i style="background:var(--${k})"></i><b>${n[k]}</b> ${l}</span>`).join("") + "</div>";
  v.querySelector("h1").textContent = t;
}

/* Dossier d'une image : d'origine, de la première mise à jour (renommé par Supabase), ou de la dernière. */
const folder = (w, dir) => !w ? "docs/" : w === "maj-1" ? " (1).docs/" : dir + w + "/";
