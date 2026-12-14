// Partitions : visionneuse et bouton d'ajout, utilisés par la page Morceaux.
import { h, toast, icon } from './ui.js';
import * as scores from './scores.js';

export function scoreViewer(rec, onBack) {
  let zoom = 1;
  const pages = h('div', { class: 'score-pages', 'aria-live': 'polite' }, h('p', { class: 'muted' }, 'Chargement de la partition…'));
  const wrap = h('div', { class: 'stack score-viewer' },
    h('div', { class: 'row wrap' },
      h('button', { class: 'back', type: 'button', onclick: onBack }, '← Retour'),
      h('span', { class: 'spacer' }),
      h('button', { class: 'btn ghost sm', type: 'button', 'aria-label': 'Dézoomer', onclick: () => { zoom = Math.max(0.6, zoom - 0.2); draw(); } }, '−'),
      h('button', { class: 'btn ghost sm', type: 'button', 'aria-label': 'Zoomer', onclick: () => { zoom = Math.min(2.4, zoom + 0.2); draw(); } }, '+'),
      h('button', { class: 'btn ghost sm', type: 'button', onclick: () => { (wrap.requestFullscreen ? wrap.requestFullscreen() : Promise.reject()).catch(() => toast('Plein écran indisponible ici.')); } }, 'Plein écran')),
    h('h1', { class: 'display' }, rec.name),
    pages);
  const draw = () => scores.render(pages, rec, zoom).catch((e) => { pages.replaceChildren(h('p', { class: 'bad' }, e.message || 'Impossible d’afficher ce fichier.')); });
  setTimeout(draw, 0);
  return wrap;
}

export function uploadButton(label, onFile) {
  const input = h('input', { type: 'file', accept: 'application/pdf,.pdf,image/*', hidden: true, onchange: (e) => { const f = e.target.files[0]; if (f) onFile(f); e.target.value = ''; } });
  return h('span', null, h('button', { class: 'btn sm', type: 'button', onclick: () => input.click() }, label), input);
}

// Relie une partition à un morceau d'après le nom du fichier (« Four_On_Six.pdf » → Four On Six).
export function guessSong(fileName, songs) {
  const norm = (x) => x.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/g, '');
  const f = norm(fileName);
  return (songs.find((song) => f.includes(norm(song.title))) || {}).id || '';
}
