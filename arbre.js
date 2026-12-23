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

/* Lien de parenté avec la personne de départ */
function relation(id) {
  const p = P[id], f = p.x === "F", up = n => n.toString(2).length - 1;
  if (id === "1") return "Point de départ de l'arbre";
  const n = isAncestor(id) ? +id : +p.fa / 2, d = up(n), side = d ? (n.toString(2)[1] === "0" ? ", côté paternel" : ", côté maternel") : "";
  const far = (k, a, b) => k <= 0 ? "" : "arrière-".repeat(k) + (f ? b : a);
  if (isAncestor(id)) return (d === 1 ? (f ? "Ta mère" : "Ton père") : d === 2 ? (f ? "Ta grand-mère" : "Ton grand-père") + side : `Ton ${far(d - 2, "grand-père", "grand-mère")}`.replace(/^Ton (?=arr)/, d > 4 ? "Ton aïeul" + (f ? "e" : "") + ", " : "Ton ") + side);
  return d === 0 ? (f ? "Ta sœur" : "Ton frère") : d === 1 ? (f ? "Ta tante" : "Ton oncle") + side : (d === 2 ? (f ? "Ta grand-tante" : "Ton grand-oncle") : `Ton ${"arrière-".repeat(d - 2)}${f ? "grand-tante" : "grand-oncle"}`) + side;
}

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
    const rot = g <= 3 ? deg - 90 : (deg < 90 ? deg : deg - 180), base = g === 5 ? 11 : g === 4 ? 12.5 : 14;
    const lines = g <= 4 ? [first, ...last.split("-")] : [last.length > 11 ? last.split("-").pop() : last];
    const fs = g > 3 ? Math.min(base, 69 / (.58 * Math.max(...lines.map(t => t.length)))) : base;
    h += `<text transform="translate(${x} ${y}) rotate(${rot})" font-size="${fs}"${p.s === "P" ? ' style="fill:#fff"' : ""}>` +
      lines.map((t, j) => `<tspan x="0" y="${(j - (lines.length - 1) / 2) * (fs + 1) + fs * .35}">${esc(t)}</tspan>`).join("") + "</text>";
  }
  $("fan").innerHTML = h;
}

/* Arbre classique : la personne de départ en bas, ses ancêtres au-dessus. On déplie branche par branche. */
const BW = 164, BH = 66, GX = 14, GY = 46;
const opened = new Set(["1", "2", "3", "4", "5", "6", "7"]);
let box = null, extent = null;
const parentsOf = id => [P[id].fa, P[id].mo].filter(Boolean);
const cut = (t, n) => t.length > n ? t.slice(0, n - 1).trim() + "…" : t;
/* Tout l'arbre si c'est lisible, sinon une vue à taille lisible centrée sur une personne. */
function frame(focus) {
  const c = $("tree"), cw = c.clientWidth || 1200, ch = c.clientHeight || 600, MAX = 1.35;
  if (extent[2] / cw <= MAX && extent[3] / ch <= MAX) { box = [...extent]; return; }
  const [x, y] = spots[focus] || spots["1"], w = cw * MAX * .8, h = ch * MAX * .8;
  box = [x + BW / 2 - w / 2, focus === "1" ? y + BH + 24 - h : y + BH / 2 - h * .6, w, h];
}
let spots = {};
function drawTree(focus) {
  let next = 0, top = 1; const pos = {}, lines = [];
  const place = (id, g) => {
    top = Math.max(top, g);
    const up = opened.has(id) ? parentsOf(id) : [];
    const xs = up.map(q => place(q, g + 1));
    const x = xs.length ? (xs[0] + xs[xs.length - 1]) / 2 : next++ * (BW + GX);
    pos[id] = [x, -g * (BH + GY)];
    return x;
  };
  place("1", 1);
  let h = "";
  for (const [id, [x, y]] of Object.entries(pos)) {
    const p = P[id], up = parentsOf(id), cx = x + BW / 2;
    if (opened.has(id)) for (const q of up) { const [px, py] = pos[q]; lines.push(`M${cx} ${y}V${y - GY / 2}H${px + BW / 2}V${py + BH}`); }
    h += `<g class="bx${id === last && id !== "1" ? " me" : ""}" tabindex="0" role="link" data-go="${id}"><rect x="${x}" y="${y}" width="${BW}" height="${BH}" rx="6"/><rect x="${x}" y="${y}" width="${BW}" height="7" rx="3" fill="var(--${p.s})"/><title>${name(id)}</title>
<text x="${cx}" y="${y + 25}" font-size="13">${esc(cut(p.f.split(" (")[0], 21))}</text><text x="${cx}" y="${y + 41}" font-size="13">${esc(cut(p.n.split(" (")[0], 21))}</text><text class="dt" x="${cx}" y="${y + 57}" font-size="12">${esc(p.y)}</text></g>`;
    if (up.length) h += `<g class="pl" data-open="${id}" role="button" tabindex="0" aria-label="${opened.has(id) ? "Replier" : "Déplier"} les parents de ${name(id)}"><circle cx="${cx}" cy="${y}" r="10"/><text x="${cx}" y="${y + 5}" font-size="15">${opened.has(id) ? "−" : "+"}</text></g>`;
  }
  const w = Math.max(1, next) * (BW + GX) - GX;
  extent = [-20, -top * (BH + GY) - 20, w + 40, (top - 1) * (BH + GY) + BH + 40];
  $("tree").innerHTML = `<path class="ln" d="${lines.join("")}"/>` + h;
  spots = pos;
  frame(focus || "1");
  $("tree").setAttribute("viewBox", box.join(" "));
}
function zoomTree(f, px, py) {
  const [x, y, w, h] = box, r = $("tree").getBoundingClientRect(), s = Math.max(w / r.width, h / r.height);
  const cx = px === undefined ? x + w / 2 : x + w / 2 + (px - r.left - r.width / 2) * s, cy = py === undefined ? y + h / 2 : y + h / 2 + (py - r.top - r.height / 2) * s;
  const k = Math.min(Math.max(w * f, 260), extent[2] * 3) / w;
  box = [cx - (cx - x) * k, cy - (cy - y) * k, w * k, h * k];
  $("tree").setAttribute("viewBox", box.join(" "));
}
let mode = "fan", last = "1";
if (innerWidth < 820) mode = "tree";
try { mode = localStorage.getItem("vue-arbre-2") || mode; } catch { /* stockage indisponible */ }
function setMode(m, keep) {
  mode = m === "tree" ? "tree" : "fan";
  try { localStorage.setItem("vue-arbre-2", mode); } catch { /* stockage indisponible */ }
  const t = mode === "tree";
  $("fan").toggleAttribute("hidden", t); $("tree").toggleAttribute("hidden", !t);
  document.querySelector(".tools").hidden = !t; document.querySelector(".stage").classList.toggle("t", t);
  document.querySelectorAll("[data-mode]").forEach(b => b.setAttribute("aria-pressed", b.dataset.mode === mode));
  if (t && !(keep && box)) drawTree(last);
}
function bindTree() {
  const el = $("tree"), pts = new Map(); let moved = 0, dist = 0;
  el.addEventListener("wheel", e => { e.preventDefault(); if (e.ctrlKey || Math.abs(e.deltaY) > Math.abs(e.deltaX)) zoomTree(Math.exp(Math.max(-60, Math.min(60, e.deltaY)) * .006), e.clientX, e.clientY); else { box[0] += e.deltaX * box[2] / el.clientWidth; el.setAttribute("viewBox", box.join(" ")); } }, { passive: false });
  el.addEventListener("pointerdown", e => { pts.set(e.pointerId, [e.clientX, e.clientY]); if (pts.size === 1) moved = 0; dist = 0; });
  addEventListener("pointermove", e => {
    const o = pts.get(e.pointerId); if (!o) return;
    const r = el.getBoundingClientRect(), s = Math.max(box[2] / r.width, box[3] / r.height);
    if (pts.size === 1) { const dx = e.clientX - o[0], dy = e.clientY - o[1]; moved += Math.abs(dx) + Math.abs(dy); if (moved > 5) { el.classList.add("drag"); box[0] -= dx * s; box[1] -= dy * s; el.setAttribute("viewBox", box.join(" ")); } }
    pts.set(e.pointerId, [e.clientX, e.clientY]);
    if (pts.size === 2) { const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); moved = 99; if (dist) zoomTree(dist / d, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); dist = d; }
  });
  for (const n of ["pointerup", "pointercancel"]) addEventListener(n, e => { pts.delete(e.pointerId); el.classList.remove("drag"); });
  el.addEventListener("click", e => { if (moved > 5) { e.stopPropagation(); moved = 0; } }, true);
}
function toggleBranch(id) {
  if (opened.has(id)) { const close = q => { opened.delete(q); parentsOf(q).forEach(close); }; close(id); } else opened.add(id);
  last = id; drawTree(id);
}
function treeTool(t) {
  if (t === "in") zoomTree(.75); else if (t === "out") zoomTree(1.33); else if (t === "fit") { box = [...extent]; $("tree").setAttribute("viewBox", box.join(" ")); }
  else { const all = Object.keys(P).filter(isAncestor), full = all.every(id => opened.has(id)); opened.clear(); (full ? all.slice(0, 7) : all).forEach(id => opened.add(id)); document.querySelector('[data-t="more"]').textContent = full ? "Tout déplier" : "Tout replier"; last = "1"; drawTree("1"); }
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
  const ev = p.ev || [], row = (t, v) => v ? `<dt>${t}</dt><dd>${v}</dd>` : "", many = a => a && a.length ? a.map(esc).join("<br>") : "";
  const src = e => e[5] ? `<a href="#d-${e[5]}">Voir l'acte</a>` : e[6] ? `<span>${esc(e[6])}</span>` : "";
  const step = e => `<li class="ev-${e[1]}"><div class="w"><b>${esc(e[0] || "Date inconnue")}</b>${e[7] ? `<small>${esc(e[7])}</small>` : ""}</div><div><b>${e[1] === "j" || e[1] === "r" ? `<i>${esc(e[2])}</i> ${esc(e[3] || e[4])}` : esc(e[2])}${e[8] ? `${e[1] === "m" ? " " : ", "}<a href="${link(e[8])}">${name(e[8])}</a>` : ""}</b>${e[3] && e[1] !== "j" && e[1] !== "r" ? `<p>${esc(e[3])}</p>` : ""}<p class="o">${[e[1] === "r" && !e[3] ? "" : esc(e[4]), src(e)].filter(Boolean).join(" · ")}</p></div></li>`;
  return `<div class="pf"><div><span class="tag t-${p.s}">${STATUS[p.s]}</span><h1>${name(id)}</h1><p class="rel">${relation(id)}</p>
<dl>${row("Naissance", at(p.b, p.bl))}${p.v ? "" : row("Décès", at(p.d, p.dl) + (p.ag ? ` (${esc(p.ag)})` : ""))}${p.m ? row("Mariage", `${at(p.m[0], p.m[1])}, avec <a href="${link(p.sp)}">${name(p.sp)}</a>`) : ""}${p.w ? row("Conjoint", esc(p.w)) : ""}${row(p.jb && p.jb.length > 1 ? "Métiers" : "Métier", many(p.jb))}${row(p.rs && p.rs.length > 1 ? "Domiciles" : "Domicile", many(p.rs))}${p.ch.length ? row("Enfants", String(p.ch.length) + " connu" + (p.ch.length > 1 ? "s" : "")) : ""}</dl>
${ev.length ? `<h2>Sa vie, date par date</h2><ol class="vie">${ev.map(step).join("")}</ol>` : ""}
${p.t ? `<h2>Ce qu'on sait, et d'où ça vient</h2><p class="lead">${esc(p.t)}</p>` : ""}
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
/* Retour : chaque page visitée a un numéro dans l'historique, et garde sa position de défilement. */
const trail = []; let at = -1;
try { history.scrollRestoration = "manual"; } catch { /* réglage indisponible */ }
function step() {
  const n = history.state && history.state.n, known = Number.isInteger(n);
  if (trail[at]) trail[at].y = scrollY;
  if (known) at = n; else { at++; trail.length = at; try { history.replaceState({ n: at }, ""); } catch { /* historique indisponible */ } }
  const back = known && trail[at] ? trail[at] : null;
  trail[at] = { y: back ? back.y : 0 };
  return back;
}
const backBar = tree => { const b = trail[at - 1]; return `<div class="back"><button data-back>← ${at > 0 ? "Retour" + (b && b.t ? ` : ${esc(b.t)}` : "") : "Retour à l'arbre"}</button>${tree ? `<button data-seen="${tree}">Voir dans l'arbre</button>` : ""}</div>`; };
function goBack() { if (at > 0) history.back(); else location.hash = "#arbre"; }
function showInTree(id) { for (let n = +id; n >= 1; n >>= 1) opened.add(String(n)); last = id; box = null; mode = "tree"; location.hash = "#arbre"; }
const VIEWS = ["arbre", "personnes", "documents", "a-completer", "corrections"];
function route() {
  const h = decodeURIComponent(location.hash.slice(1)) || "arbre";
  const m = /^(p|k|d)-(.+)$/.exec(h), id = m && (m[1] === "k" ? "k" + m[2] : m[2]);
  const ok = m && (m[1] === "d" ? D.some(d => d.id === id) : P[id]);
  const back = step(); trail[at].t = ok ? (m[1] === "d" ? D.find(d => d.id === id).t : P[id].f.split(/[ (]/)[0] + " " + P[id].n.split(" (")[0]) : { arbre: "Arbre", personnes: "Personnes", documents: "Documents", "a-completer": "À compléter", corrections: "Corrections" }[h] || "Arbre";
  const view = ok ? "fiche" : VIEWS.includes(h) ? h : "arbre";
  for (const v of [...VIEWS, "fiche"]) $("v-" + v).hidden = v !== view;
  if (ok) $("v-fiche").innerHTML = backBar(m[1] === "p" ? id : "") + (m[1] === "d" ? doc(id) : person(id));
  const tab = ok ? (m[1] === "d" ? "documents" : "personnes") : view;
  document.querySelectorAll("nav a").forEach(a => a.classList.toggle("on", a.getAttribute("href") === "#" + tab));
  $("hits").hidden = true;
  document.body.classList.toggle("at-home", view === "arbre");
  if (view === "arbre") setMode(mode, back);
  scrollTo(0, trail[at].y);
}
function zoom(pan) { const on = pan.classList.toggle("big"); pan.previousElementSibling.querySelector("button").textContent = on ? "Réduire" : "Agrandir"; }
let index = null;
function buildIndex() {
  const who = Object.keys(P).map(id => { const p = P[id]; return { id, a: plain(p.f + " " + p.n), t: plain([p.f, p.n, p.b, p.bl, p.d, p.dl, p.t, ...(p.jb || []), ...(p.rs || []), ...(p.ev || []).filter(e => "bdmejr".includes(e[1])).map(e => e[0] + " " + e[2] + " " + e[3] + " " + e[4])].join(" ")) }; });
  return { who, acts: D.map(d => ({ d, t: plain([d.t, d.d, d.l, d.c, d.x].join(" ")) })) };
}
function search() {
  const words = plain($("q").value.trim()).split(/\s+/).filter(Boolean);
  if (!words.length) { $("hits").hidden = true; return; }
  index = index || buildIndex();
  const all = t => words.every(w => t.includes(w));
  const near = index.who.filter(x => all(x.a)), far = index.who.filter(x => !near.includes(x) && all(x.t)), acts = index.acts.filter(x => all(x.t)).slice(0, 8);
  const line = x => `<a href="${link(x.id)}">${name(x.id)} <small>${esc(P[x.id].y)}</small></a>`;
  $("hits").innerHTML = (near.slice(0, 12).map(line).join("") + (far.length ? "<h3>Dans leur fiche</h3>" + far.slice(0, 12).map(line).join("") : "") + (acts.length ? "<h3>Documents</h3>" + acts.map(({ d }) => `<a href="#d-${d.id}">${esc(d.t)} <small>${esc(d.d)}</small></a>`).join("") : "")) || "<p>Aucun résultat.</p>";
  $("hits").hidden = false;
}
document.addEventListener("click", async e => {
  if (e.target.closest("[data-back]")) { goBack(); return; }
  const sn = e.target.closest("[data-seen]"); if (sn) { showInTree(sn.dataset.seen); return; }
  const pl = e.target.closest("[data-open]"); if (pl) { toggleBranch(pl.dataset.open); return; }
  const md = e.target.closest("[data-mode]"); if (md) setMode(md.dataset.mode);
  const tt = e.target.closest("[data-t]"); if (tt) treeTool(tt.dataset.t);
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
$("tree").addEventListener("keydown", e => { if (e.key !== "Enter") return; if (e.target.dataset.go) location.hash = link(e.target.dataset.go); if (e.target.dataset.open) toggleBranch(e.target.dataset.open); });
addEventListener("keydown", e => { if (e.key === "Escape" && !$("v-fiche").hidden && e.target !== $("q")) goBack(); });
$("q").addEventListener("input", search);
$("q").addEventListener("keydown", e => {
  const L = [...$("hits").querySelectorAll("a")], step = { ArrowDown: 1, ArrowUp: -1 }[e.key];
  if (e.key === "Escape") { $("hits").hidden = true; return; }
  if (step && L.length) { e.preventDefault(); L[step > 0 ? 0 : L.length - 1].focus(); }
});
$("hits").addEventListener("keydown", e => { const L = [...$("hits").querySelectorAll("a")], i = L.indexOf(document.activeElement), k = { ArrowDown: 1, ArrowUp: -1 }[e.key]; if (k) { e.preventDefault(); (L[i + k] || $("q")).focus(); } if (e.key === "Escape") { $("hits").hidden = true; $("q").focus(); } });
$("q").addEventListener("keydown", e => { if (e.key === "Enter") { const a = $("hits").querySelector("a"); if (a) { location.hash = a.getAttribute("href"); $("q").value = ""; } } });
$("ask").innerHTML = LETTERS.map((x, i) => `<details${i ? "" : " open"}><summary><b>${esc(x[0])}</b> : ${esc(x[1])}</summary><pre id="l${i}">${esc(x[2])}</pre><button data-c="${i}">Copier la demande</button></details>`).join("");
$("docs").innerHTML = D.map(docCard).join("");
const head = document.querySelector("header"), size = () => document.documentElement.style.setProperty("--hd", head.offsetHeight + "px");
const headObserver = new ResizeObserver(size); headObserver.observe(head); size();
drawFan(); bindTree(); drawPeople(); addEventListener("hashchange", route); route();

}
