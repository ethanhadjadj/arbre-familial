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
    for (const [base, end] of VERSIONS) {
      try { got = await Promise.all([json(`${base}data${end}.json`), json(`${base}pages${end}.json`)]); dir = base; break; } catch { }
    }
    if (!got) throw 0;
    const [tree, pages] = got, where = tree.W || {};
    const files = [...new Set(tree.D.flatMap(d => [...d.im, d.th]))];
    const { data, error } = await BUCKET.createSignedUrls(files.map(f => folder(where[f], dir) + f + ".jpg"), 12 * 3600);
    if (error) throw error;
    const IMG = Object.fromEntries(files.map((f, i) => [f, data[i].signedUrl]));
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
  $("msg").textContent = error ? "Impossible d'envoyer le lien. Vérifie que cette adresse a été invitée." : "Lien envoyé. Ouvre-le sur cet appareil.";
});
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
