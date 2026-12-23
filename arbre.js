"use strict";
/* Lancée après la connexion, avec les données privées. */
export function start({ P, D, IMG, LETTERS }) {
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const plain = s => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const STATUS = { P: "Attesté", C: "Recoupé", S: "Sûr selon la famille", V: "À vérifier", K: "Selon l'arbre familial" };
const GEN = ["", P[1].f, "Parents", "Grands-parents", "Arrière-grands-parents", "5e génération", "6e génération", "7e génération", "8e génération", "9e génération"];
const name = id => esc(P[id].f + " " + P[id].n);
const link = id => "#" + (id[0] === "k" ? id.replace("k", "k-") : "p-" + id);
const isAncestor = id => id[0] !== "k";
const docsOf = id => D.filter(d => d.p.includes(id));
const img = f => IMG[f] || "";

/* Éventail */
function drawFan() {
  const R = [0, 62, 130, 200, 275, 350, 400, 440, 475, 505], cx = 500, cy = 525;
  const pt = (r, a) => [cx - r * Math.cos(a), cy - r * Math.sin(a)];
  let h = "";
  for (const id of Object.keys(P).filter(isAncestor)) {
    const s = +id, p = P[id], g = p.g;
    if (g === 1) {
      h += `<path tabindex="0" data-go="${id}" d="M${cx - 62} ${cy}A62 62 0 0 1 ${cx + 62} ${cy}Z" fill="var(--S)"/><text x="${cx}" y="${cy - 20}" font-size="17">${esc(P[1].f)}</text>`;
      continue;
    }
    const n = 2 ** (g - 1), i = s - n, a = Math.PI * i / n, b = Math.PI * (i + 1) / n, r = R[g - 1], q = R[g];
    const [x1, y1] = pt(r, a), [x2, y2] = pt(q, a), [x3, y3] = pt(q, b), [x4, y4] = pt(r, b);
    h += `<path tabindex="0" data-go="${id}" d="M${x1} ${y1}L${x2} ${y2}A${q} ${q} 0 0 1 ${x3} ${y3}L${x4} ${y4}A${r} ${r} 0 0 0 ${x1} ${y1}Z" fill="var(--${p.s})"><title>${name(id)}</title></path>`;
    if (g > 5) continue;
    const m = (a + b) / 2, [x, y] = pt((r + q) / 2, m), deg = m * 180 / Math.PI, first = p.f.split(/[ (]/)[0], last = p.n.split(" (")[0];
    const rot = g <= 3 ? deg - 90 : (deg < 90 ? deg : deg - 180), fs = g === 5 ? 11 : g === 4 ? 12.5 : 14;
    const lines = g <= 4 ? [first, ...last.split("-")] : [last.length > 11 ? last.split("-").pop() : last];
    h += `<text transform="translate(${x} ${y}) rotate(${rot})" font-size="${fs}"${p.s === "P" ? ' style="fill:#fff"' : ""}>` +
      lines.map((t, j) => `<tspan x="0" y="${(j - (lines.length - 1) / 2) * (fs + 1) + fs * .35}">${esc(t)}</tspan>`).join("") + "</text>";
  }
  $("fan").innerHTML = h;
}

/* Listes */
const docCard = d => `<a class="doc" href="#d-${d.id}"><img loading="lazy" alt="" src="${img(d.th)}"><b>${esc(d.t)}</b><small>${esc(d.d)} · ${esc(d.l)}</small></a>`;
const row = id => { const n = docsOf(id).length; return `<a class="row" href="${link(id)}"><i style="background:var(--${P[id].s})"></i><b>${name(id)}</b><span>${esc(P[id].y)}</span><em>${n ? n + (n > 1 ? " documents" : " document") : ""}</em></a>`; };
const FILTERS = [["Tous les ancêtres", isAncestor], ["Avec un document", id => docsOf(id).length > 0], ["Attestés", id => isAncestor(id) && P[id].s === "P"], ["À vérifier", id => isAncestor(id) && P[id].s === "V"], ["Frères, sœurs, oncles et cousins", id => !isAncestor(id)]];
let filter = 0;
function drawPeople() {
  $("flt").innerHTML = FILTERS.map((f, i) => `<button data-f="${i}" aria-pressed="${i === filter}">${f[0]}</button>`).join("");
  const ids = Object.keys(P).filter(FILTERS[filter][1]);
  $("ppl").innerHTML = GEN.map((g, i) => { const l = ids.filter(id => P[id].g === i); return l.length ? `<div class="gen"><h2>${i === 1 && l.some(x => !isAncestor(x)) ? "Ta génération" : g}</h2>${l.map(row).join("")}</div>` : ""; }).join("");
}

/* Fiche d'une personne */
function person(id) {
  const p = P[id], docs = docsOf(id), at = (d, l) => [d, l].filter(Boolean).map(esc).join(", ") || "inconnu";
  const kin = (t, ids) => ids.length ? `<h2>${t}</h2>` + ids.map(k => `<a href="${link(k)}">${name(k)} <small>${esc(P[k].y)}</small></a>`).join("") : "";
  const sib = [...new Set([p.fa, p.mo].filter(Boolean).flatMap(q => P[q].ch))].filter(k => k !== id);
  return `<div class="pf"><div><span class="tag t-${p.s}">${STATUS[p.s]}</span><h1>${name(id)}</h1>
<dl>${p.v ? "<dt>Dates</dt><dd>non affichées, personne vivante</dd>" : `<dt>Naissance</dt><dd>${at(p.b, p.bl)}</dd><dt>Décès</dt><dd>${at(p.d, p.dl)}</dd>`}${p.m ? `<dt>Mariage</dt><dd>${at(p.m[0], p.m[1])}, avec <a href="${link(p.sp)}">${name(p.sp)}</a></dd>` : ""}${p.w ? `<dt>Conjoint</dt><dd>${esc(p.w)}</dd>` : ""}</dl>
${p.t ? `<p class="lead">${esc(p.t)}</p>` : ""}
<h2>Documents</h2>${docs.length ? `<div class="docs">${docs.map(docCard).join("")}</div>` : `<p class="none">Aucun document trouvé pour l'instant.</p>`}
${p.l.length || p.tr.length ? `<h2>Autres sources</h2><ul class="links">${p.l.map(l => `<li><a href="${esc(l[1])}">${esc(l[0])}</a></li>`).join("")}${p.tr.map(l => `<li><a href="${esc(l[1])}">${esc(l[0])}</a>, arbre consulté pour cette branche</li>`).join("")}</ul>` : ""}</div>
<aside class="kin">${kin("Parents", [p.fa, p.mo].filter(Boolean))}${p.sp && P[p.sp] ? kin("Conjoint", [p.sp]) : ""}${kin("Enfants", p.ch)}${p.kd && p.kd.length ? "<h2>Enfants</h2>" + p.kd.map(k => `<div>${esc(k)}</div>`).join("") : ""}${kin("Frères et sœurs", sib)}</aside></div>`;
}

/* Page d'un document */
function doc(id) {
  const d = D.find(x => x.id === id);
  const label = (f, i) => f.startsWith("x-") ? "L'acte" : d.id === "legion-1920" ? `Page ${i + 1} sur ${d.im.length}` : d.im.length === 1 ? "Le document" : `Page entière du registre${d.im.length > 2 ? " " + i : ""}`;
  return `<h1>${esc(d.t)}</h1><dl><dt>Date</dt><dd>${esc(d.d)}</dd><dt>Lieu</dt><dd>${esc(d.l)}</dd><dt>Référence</dt><dd>${esc(d.c)}</dd><dt>Personnes</dt><dd>${d.p.map(k => `<a href="${link(k)}">${name(k)}</a>`).join(", ")}</dd></dl>
<h2>Ce que dit le document</h2><p class="lead">${esc(d.x)}</p><p>${d.u.map((u, i) => `<a class="act${i ? " b" : ""}" href="${esc(u[1])}">${esc(u[0])}</a>`).join("")}</p>
${d.im.map((f, i) => `<figure class="pg"><figcaption><b>${label(f, i)}</b><button data-z>Agrandir</button><a href="${img(f)}" target="_blank" rel="noopener">Ouvrir l'image</a></figcaption><div class="pan"><img loading="lazy" src="${img(f)}" alt="${esc(d.t)}, image ${i + 1}"></div></figure>`).join("")}`;
}

/* Navigation */
const VIEWS = ["arbre", "personnes", "documents", "a-completer", "corrections"];
function route() {
  const h = decodeURIComponent(location.hash.slice(1)) || "arbre";
  const m = /^(p|k|d)-(.+)$/.exec(h), id = m && (m[1] === "k" ? "k" + m[2] : m[2]);
  const ok = m && (m[1] === "d" ? D.some(d => d.id === id) : P[id]);
  const view = ok ? "fiche" : VIEWS.includes(h) ? h : "arbre";
  for (const v of [...VIEWS, "fiche"]) $("v-" + v).hidden = v !== view;
  if (ok) $("v-fiche").innerHTML = m[1] === "d" ? doc(id) : person(id);
  const tab = ok ? (m[1] === "d" ? "documents" : "personnes") : view;
  document.querySelectorAll("nav a").forEach(a => a.classList.toggle("on", a.getAttribute("href") === "#" + tab));
  $("hits").hidden = true;
  scrollTo(0, 0);
}
function zoom(pan) { const on = pan.classList.toggle("big"); pan.previousElementSibling.querySelector("button").textContent = on ? "Réduire" : "Agrandir"; }
function search() {
  const words = plain($("q").value.trim()).split(/\s+/).filter(Boolean);
  if (!words.length) { $("hits").hidden = true; return; }
  const hit = Object.keys(P).filter(id => { const t = plain([P[id].f, P[id].n, P[id].bl, P[id].dl].join(" ")); return words.every(w => t.includes(w)); }).slice(0, 12);
  $("hits").innerHTML = hit.length ? hit.map(id => `<a href="${link(id)}">${name(id)} <small>${esc(P[id].y)}</small></a>`).join("") : "<p>Aucune personne trouvée.</p>";
  $("hits").hidden = false;
}
document.addEventListener("click", async e => {
  const go = e.target.closest("[data-go]"); if (go) location.hash = link(go.dataset.go);
  const f = e.target.closest("[data-f]"); if (f) { filter = +f.dataset.f; drawPeople(); }
  const z = e.target.closest("[data-z]"); if (z) zoom(z.closest("figure").querySelector(".pan"));
  if (e.target.matches(".pan img")) zoom(e.target.parentNode);
  if (!e.target.closest(".find")) $("hits").hidden = true;
  const c = e.target.closest("[data-c]"); if (!c) return;
  try { await navigator.clipboard.writeText(LETTERS[c.dataset.c][2]); c.textContent = "Copié"; }
  catch { const r = document.createRange(); r.selectNodeContents($("l" + c.dataset.c)); getSelection().removeAllRanges(); getSelection().addRange(r); c.textContent = "Texte sélectionné, copie-le"; }
});
$("fan").addEventListener("keydown", e => { if (e.key === "Enter" && e.target.dataset.go) location.hash = link(e.target.dataset.go); });
$("q").addEventListener("input", search);
$("q").addEventListener("keydown", e => { if (e.key === "Enter") { const a = $("hits").querySelector("a"); if (a) { location.hash = a.getAttribute("href"); $("q").value = ""; } } });
$("ask").innerHTML = LETTERS.map((x, i) => `<details${i ? "" : " open"}><summary><b>${esc(x[0])}</b> : ${esc(x[1])}</summary><pre id="l${i}">${esc(x[2])}</pre><button data-c="${i}">Copier la demande</button></details>`).join("");
$("docs").innerHTML = D.map(docCard).join("");
drawFan(); drawPeople(); addEventListener("hashchange", route); route();

}
