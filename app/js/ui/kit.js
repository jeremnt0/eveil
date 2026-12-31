// Briques d'interface communes à tous les écrans.

import { daysBetween, shortDay } from '../engine/dates.js';
import { DOMAINS, STATS } from '../engine/rules.js';
import { html } from '../html.js';
import { useEffect, useRef, useState } from '../lib/preact.js';
import { Icon } from './icons.js';
import { closeSheet } from './stage.js';

export const nf = (n) => n.toLocaleString('fr-FR', { maximumFractionDigits: 2 });
export const percent = (x) => `${Math.round(x * 100)} %`;
export const plural = (n, one, many = `${one}s`) => `${nf(n)} ${Math.abs(n) < 2 ? one : many}`;

/** Fenêtre du Système : le cadre lumineux et son bandeau « ! ». */
export const Fen = ({ title, tone = '', cls = '', children, label }) => html`
  <section class=${`fen ${tone} ${cls}`} aria-label=${label || title}>
    ${title &&
    html`<header class="fen-t">
      <span class="bang" aria-hidden="true">!</span>
      <h2>${title}</h2>
    </header>`}
    ${children}
  </section>
`;

/** Jauge segmentée. `v` entre 0 et 1. */
export const Bar = ({ v, tone = '', label, marks, slim }) => html`
  <div
    class=${`bar ${tone} ${slim ? 'slim' : ''}`}
    role="progressbar"
    aria-label=${label}
    aria-valuemin="0"
    aria-valuemax="100"
    aria-valuenow=${Math.round(v * 100)}
  >
    <i style=${`--v:${Math.max(0, Math.min(1, v))}`}></i>
    ${marks?.map((m) => html`<b key=${m} class=${v >= m ? 'on' : ''} style=${`left:${m * 100}%`}></b>`)}
  </div>
`;

/** Étiquette de stat, colorée selon son domaine. */
export const Stat = ({ id, long }) => html`
  <span class="stat" data-dom=${STATS[id].dom}>
    <i aria-hidden="true"></i>${long ? STATS[id].name : html`<abbr title=${STATS[id].name}>${STATS[id].ab}</abbr>`}
  </span>
`;

/** Choix exclusif sous forme de boutons côte à côte. */
export const Seg = ({ label, options, value, onChange, cls = '' }) => html`
  <div class=${`seg ${cls}`} role="group" aria-label=${label}>
    ${options.map(
      (o) => html`
        <button type="button" key=${o.id} aria-pressed=${o.id === value} disabled=${o.disabled} onClick=${() => onChange(o.id)}>
          <span>${o.label}</span>
          ${o.sub != null && html`<small>${o.sub}</small>`}
        </button>
      `
    )}
  </div>
`;

/** Les 8 stats rangées par domaine. */
export const StatPicker = ({ value, onChange }) => html`
  <div class="picker" role="group" aria-label="Stat entraînée">
    ${Object.entries(DOMAINS).map(
      ([dom, d]) => html`
        <div key=${dom} class="picker-dom" data-dom=${dom}>
          <p>${d.name}</p>
          ${d.stats.map(
            (id) => html`
              <button type="button" key=${id} aria-pressed=${id === value} onClick=${() => onChange(id)}>
                <b>${STATS[id].name}</b><small>${STATS[id].what}</small>
              </button>
            `
          )}
        </div>
      `
    )}
  </div>
`;

export const Field = ({ label, hint, error, id, children }) => html`
  <div class="field">
    ${id ? html`<label for=${id}>${label}</label>` : html`<p class="label">${label}</p>`}
    ${children}
    ${error ? html`<p class="err" role="alert">${error}</p>` : hint && html`<p class="hint">${hint}</p>`}
  </div>
`;

export const Switch = ({ label, hint, on, onChange }) => html`
  <button type="button" class="switch" role="switch" aria-checked=${on} onClick=${() => onChange(!on)}>
    <span><b>${label}</b>${hint && html`<small>${hint}</small>`}</span>
    <i aria-hidden="true"></i>
  </button>
`;

export const Empty = ({ children }) => html`<div class="empty">${children}</div>`;

/** Curseur d'un graphique de `count` colonnes : au doigt, à la souris ou aux flèches du clavier. */
export function useCursor(count, width, pad) {
  const [sel, setSel] = useState(count - 1);
  const keep = (i) => Math.max(0, Math.min(count - 1, i));
  const slot = (width - pad.l - pad.r) / count;
  const find = (e) => {
    const box = e.currentTarget.getBoundingClientRect();
    setSel(keep(Math.floor((((e.clientX - box.left) / box.width) * width - pad.l) / slot)));
  };
  const onKeyDown = (e) => {
    const move = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (!move) return;
    e.preventDefault();
    setSel((i) => keep(i + move));
  };
  return { sel, slot, on: { tabindex: 0, onPointerDown: find, onPointerMove: find, onKeyDown } };
}

/** Courbe dans le temps, à partir de paires [jour, valeur]. Une seule série : le titre dit ce que c'est. */
export function Curve({ pts, unit }) {
  if (pts.length < 3) return null;
  const W = 320;
  const H = 96;
  const pad = { l: 4, r: 46, t: 12, b: 20 };
  const span = Math.max(1, daysBetween(pts[0][0], pts[pts.length - 1][0]));
  const vals = pts.map((p) => p[1]);
  const lo = Math.min(...vals);
  const hi = Math.max(...vals);
  const x = (d) => pad.l + ((W - pad.l - pad.r) * daysBetween(pts[0][0], d)) / span;
  const y = (v) => pad.t + (H - pad.t - pad.b) * (1 - (hi === lo ? 0.5 : (v - lo) / (hi - lo)));
  const line = pts.map(([d, v], i) => `${i ? 'L' : 'M'}${x(d).toFixed(1)} ${y(v).toFixed(1)}`).join('');
  const [ld, lv] = pts[pts.length - 1];
  return html`
    <svg class="curve" viewBox=${`0 0 ${W} ${H}`} role="img" aria-label=${`De ${nf(vals[0])} à ${nf(lv)} ${unit}`}>
      <path class="grid" d=${`M${pad.l} ${H - pad.b}H${W - pad.r}`} />
      <path class="area" d=${`${line}V${H - pad.b}H${x(pts[0][0])}Z`} />
      <path class="line" d=${line} />
      <circle cx=${x(ld)} cy=${y(lv)} r="4.5" />
      <text x=${x(ld) + 9} y=${y(lv) + 4}>${nf(lv)}</text>
      <text class="dim" x=${pad.l} y=${H - 5}>${shortDay(pts[0][0])}</text>
      <text class="dim" x=${x(ld)} y=${H - 5} text-anchor="end">${shortDay(ld)}</text>
    </svg>
  `;
}

/** Grande fenêtre du Système, au milieu de l'écran : annonces, rapports, chrono. */
export function Window({ title, tone = '', cls = '', children, onCancel }) {
  const ref = useRef(null);
  useEffect(() => {
    const d = ref.current;
    d.showModal();
    d.focus();
    return () => d.open && d.close();
  }, []);
  return html`
    <dialog
      class="scene"
      tabindex="-1"
      ref=${ref}
      aria-label=${title}
      onCancel=${(e) => {
        e.preventDefault();
        onCancel?.();
      }}
    >
      <div class=${`fen ${tone} ${cls}`}>
        <header class="fen-t"><span class="bang" aria-hidden="true">!</span><h2>${title}</h2></header>
        ${children}
      </div>
    </dialog>
  `;
}

/** Lit un nombre tapé à la française (« 1 000,5 »). Renvoie NaN si ce n'en est pas un. */
export const toNumber = (text) => {
  const clean = String(text).replace(/[\s\u00a0\u202f]/g, '').replace(',', '.');
  return clean === '' ? NaN : Number(clean);
};

/**
 * Panneau qui monte du bas de l'écran (au centre sur grand écran).
 * `solid` : toucher à côté ne le ferme pas, pour ne pas perdre un formulaire à moitié rempli.
 */
export function Sheet({ title, children, foot, solid, onClose = closeSheet }) {
  const ref = useRef(null);
  useEffect(() => {
    const d = ref.current;
    d.showModal();
    d.focus();
    return () => d.open && d.close();
  }, []);
  return html`
    <dialog
      class="sheet"
      tabindex="-1"
      ref=${ref}
      aria-labelledby="sheet-title"
      onCancel=${(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick=${(e) => !solid && e.target === ref.current && onClose()}
    >
      <div class="sheet-in">
        <header class="sheet-t">
          <h2 id="sheet-title">${title}</h2>
          <button type="button" class="icon-btn" aria-label="Fermer" onClick=${() => onClose()}><${Icon} name="close" /></button>
        </header>
        <div class="sheet-b">${children}</div>
        ${foot && html`<footer class="sheet-f">${foot}</footer>`}
      </div>
    </dialog>
  `;
}
