import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.121.0/+esm";
import { URL_SUPABASE, CLE_PUBLIQUE } from "./config.js";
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
    const [tree, pages] = await Promise.all([json("data.json"), json("pages.json")]);
    const files = [...new Set(tree.D.flatMap(d => [...d.im, d.th]))];
    const { data, error } = await BUCKET.createSignedUrls(files.map(f => `docs/${f}.jpg`), 12 * 3600);
    if (error) throw error;
    const IMG = Object.fromEntries(files.map((f, i) => [f, data[i].signedUrl]));
    $("app").innerHTML = pages.body + '<button id="out">Se déconnecter</button>';
    $("login").hidden = true;
    $("out").onclick = async () => { await sb.auth.signOut(); location.replace(location.pathname); };
    if (/access_token|error|code=/.test(location.href)) history.replaceState(null, "", location.pathname);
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
