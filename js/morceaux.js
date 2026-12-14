// Morceaux : tes partitions, à ouvrir en un geste, et une note par morceau.
import { h, toast, icon } from './ui.js';
import * as store from './store.js';
import * as scores from './scores.js';
import { scoreViewer, uploadButton, guessSong } from './partitions.js';

export function render(el, app, params = {}) {
  const s = store.get();
  const player = store.currentPlayer().id;
  const root = h('div', { class: 'stack' });
  el.append(root);
  let flush = () => {};

  const openScore = async (id, back) => {
    const rec = await scores.get(id);
    if (!rec) { toast('Partition introuvable.'); return back(); }
    window.scrollTo(0, 0);
    root.replaceChildren(scoreViewer(rec, back));
  };
  const addScore = (label, songId = null, after = list) => uploadButton(label, async (f) => {
    const rec = await scores.add(player, f, songId ?? guessSong(f.name, s.songs));
    const song = s.songs.find((x) => x.id === rec.songId);
    toast(song ? `Partition reliée à ${song.title}.` : 'Partition ajoutée.');
    after();
  });

  // ---------- Liste ----------
  async function list() {
    const all = await scores.list(player);
    const of = (song) => all.filter((x) => x.songId === song.id);
    const loose = all.filter((x) => !x.songId || !s.songs.some((song) => song.id === x.songId));
    const newBox = h('form', { class: 'card stack', hidden: true, onsubmit: (e) => {
      e.preventDefault();
      const title = newBox.querySelector('#new-title').value.trim();
      if (!title) return;
      s.songs.push({ id: `m-${Date.now().toString(36)}`, title, artist: newBox.querySelector('#new-artist').value.trim(), notes: '', jam: false, modules: [] });
      store.save();
      list();
    } },
    h('label', { for: 'new-title' }, 'Titre'), h('input', { id: 'new-title', type: 'text', required: true, autocomplete: 'off' }),
    h('label', { for: 'new-artist' }, 'Artiste'), h('input', { id: 'new-artist', type: 'text', autocomplete: 'off' }),
    h('div', { class: 'row' }, h('button', { class: 'btn sm', type: 'submit' }, 'Ajouter'), h('button', { class: 'btn ghost sm', type: 'button', onclick: () => { newBox.hidden = true; } }, 'Annuler')));

    root.replaceChildren(
      h('div', { class: 'row wrap' },
        addScore('Ajouter une partition'),
        h('button', { class: 'btn ghost sm', type: 'button', onclick: () => { newBox.hidden = false; newBox.querySelector('#new-title').focus(); } }, icon('plus', 'ic sm'), 'Nouveau morceau')),
      newBox,
      s.songs.length ? h('div', { class: 'list' }, s.songs.map((song) => {
        const mine = of(song);
        return h('div', { class: 'list-row' },
          h('button', { class: 'list-main', type: 'button', onclick: () => detail(song.id), 'aria-label': `${song.title} : notes et partitions` },
            h('strong', null, song.title),
            h('span', null, [song.artist, song.notes ? 'notes' : null].filter(Boolean).join(' · ') || 'Toucher pour ajouter des notes')),
          mine.length
            ? h('button', { class: 'btn sm', type: 'button', onclick: () => (mine.length === 1 ? openScore(mine[0].id, list) : detail(song.id)) }, icon('score', 'ic sm'), mine.length === 1 ? 'Partition' : `${mine.length} partitions`)
            : h('span', { class: 'muted small' }, 'Pas de partition'));
      })) : h('p', { class: 'muted' }, 'Aucun morceau. Ajoute une partition ou un morceau.'),
      loose.length ? h('h2', { class: 'section-title' }, 'Partitions sans morceau') : null,
      loose.length ? h('div', { class: 'list' }, loose.map((it) => h('div', { class: 'list-row' },
        h('button', { class: 'list-main', type: 'button', onclick: () => openScore(it.id, list) }, h('strong', null, it.name), h('span', null, it.type.includes('pdf') ? 'PDF' : 'Image')),
        h('select', { 'aria-label': `Relier ${it.name} à un morceau`, class: 'inline-select', onchange: async (e) => { await scores.update(it.id, { songId: e.target.value }); toast('Partition reliée.'); list(); } },
          h('option', { value: '' }, 'Relier à…'), s.songs.map((song) => h('option', { value: song.id }, song.title)))))) : null,
      h('p', { class: 'muted small' }, 'Les partitions restent dans ce navigateur : rien n’est publié sur le site. Un PDF qui porte le nom d’un morceau y est relié tout seul.'));
  }

  // ---------- Un morceau : ses partitions et ses notes ----------
  async function detail(id) {
    const song = s.songs.find((x) => x.id === id);
    if (!song) return list();
    window.scrollTo(0, 0);
    const mine = (await scores.list(player)).filter((x) => x.songId === song.id);
    let timer = null;
    const saved = h('span', { class: 'muted small', 'aria-live': 'polite' }, '');
    const notes = h('textarea', { id: 'song-notes', rows: 8, placeholder: 'Où j’en suis, ce qu’il reste à travailler…', oninput: (e) => {
      song.notes = e.target.value;
      clearTimeout(timer);
      timer = setTimeout(() => { store.save(); saved.textContent = 'Enregistré'; }, 600);
    }, onchange: () => { clearTimeout(timer); store.save(); } }, song.notes || '');
    flush = () => { if (timer) { clearTimeout(timer); store.save(); } };
    const confirmDel = h('div', { class: 'row', hidden: true },
      h('span', null, 'Supprimer ce morceau et ses notes ? Les partitions restent dans la liste.'),
      h('button', { class: 'btn danger sm', type: 'button', onclick: () => { s.songs = s.songs.filter((x) => x.id !== song.id); store.save(); list(); } }, 'Supprimer'),
      h('button', { class: 'btn ghost sm', type: 'button', onclick: () => { confirmDel.hidden = true; } }, 'Annuler'));

    root.replaceChildren(
      h('button', { class: 'back', type: 'button', onclick: list }, '← Tous les morceaux'),
      h('div', null, h('h2', { class: 'song-title' }, song.title), song.artist ? h('p', { class: 'muted' }, song.artist) : null),
      h('section', { class: 'card stack' },
        h('div', { class: 'card-head' }, h('strong', null, 'Partitions'), addScore('Ajouter', song.id, () => detail(song.id))),
        mine.length ? h('div', { class: 'row wrap' }, mine.map((it) => h('button', { class: 'btn ghost sm', type: 'button', onclick: () => openScore(it.id, () => detail(song.id)) }, icon('score', 'ic sm'), it.name)))
          : h('p', { class: 'muted small' }, 'Pas encore de partition pour ce morceau.')),
      h('section', { class: 'card stack' },
        h('div', { class: 'card-head' }, h('label', { for: 'song-notes' }, h('strong', null, 'Notes')), saved),
        notes),
      h('details', { class: 'card' },
        h('summary', null, 'Modifier le morceau'),
        h('label', { for: 'song-title' }, 'Titre'),
        h('input', { id: 'song-title', type: 'text', value: song.title, onchange: (e) => { song.title = e.target.value.trim() || song.title; store.save(); } }),
        h('label', { for: 'song-artist' }, 'Artiste'),
        h('input', { id: 'song-artist', type: 'text', value: song.artist || '', onchange: (e) => { song.artist = e.target.value; store.save(); } }),
        mine.length ? h('div', { class: 'stack gap4' }, h('span', { class: 'small muted' }, 'Retirer une partition'),
          mine.map((it) => h('button', { class: 'btn ghost sm', type: 'button', onclick: async () => { await scores.remove(it.id); toast('Partition retirée.'); detail(song.id); } }, `Retirer ${it.name}`))) : null,
        h('button', { class: 'btn ghost sm', type: 'button', onclick: () => { confirmDel.hidden = false; } }, 'Supprimer le morceau'),
        confirmDel));
  }

  if (params.song) detail(params.song); else list();
  return () => flush();
}
