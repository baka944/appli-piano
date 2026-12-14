// Navigation : un accueil qui mène aux rubriques, une barre du haut (retour, titre, piano, réglages).
// Adresses : #travail (rubrique), #travail/rythme (exercice), #morceaux, #reglages.
import { h, toast, icon, VALIDE } from './ui.js';
import * as store from './store.js';
import * as midi from './midi.js';
import * as rythme from './rythme.js';
import * as oreille from './oreille.js';
import * as morceaux from './morceaux.js';
import * as culture from './culture.js';
import * as travail2 from './travail2.js';
import * as v3 from './v3.js';
import * as sync from './sync.js';
import * as modes from './modes.js';
import * as maj from './maj.js';
import { LICKS } from './licks-data.js';
import { band } from './pixel.js';

const app = {
  open(route) { location.hash = route; },
  celebrate() {}, // plus de niveaux : rien à fêter
};

// Clés de meilleurs scores d'un exercice (voir store.setBest dans chaque module).
const pre = (...ps) => (k) => ps.some((p) => k.startsWith(p));
const lickKey = (k) => LICKS.some((l) => k === `lick:${l.id}` || k === `lick:${l.id}:rythme`);

const SECTIONS = {
  travail: {
    label: 'Travail', icon: 'metronome', color: '#0F766E', sub: 'Rythme, licks, suites d’accords',
    intro: 'Au piano : la mise en place, le vocabulaire et les enchaînements.',
    items: [
      { id: 'rythme', sub: 'Le placement, au métronome', color: '#0F766E', label: 'Rythme', icon: 'metronome', keys: pre('rythme:'), run: (el, p) => rythme.render(el, app, p) },
      { id: 'licks', sub: 'Bebop, blues, funk, neo soul, modal', color: '#0E6E8C', label: 'Licks', icon: 'licks', keys: lickKey, run: (el) => v3.licks(el, app) },
      { id: 'suites', sub: 'Les grandes progressions', color: '#2F7D4A', label: 'Suites d’accords', icon: 'suites', keys: pre('suite:'), run: (el) => travail2.suites(el, app) },
    ],
  },
  harmonie: {
    label: 'Harmonie', icon: 'chord', color: '#6D4AC9', sub: 'Harmonisation, voicings, gammes',
    intro: 'Les accords de chaque gamme, les voicings et les gammes, joués au piano.',
    items: [
      { id: 'harmonisation', sub: 'Les accords de chaque gamme, leurs modes et leurs couleurs', color: '#6D4AC9', label: 'Harmonisation', icon: 'layers', keys: pre('harmo:'), run: (el) => modes.harmonisation(el, app) },
      { id: 'voicings', sub: 'À une et à deux mains', color: '#8A3FB0', label: 'Voicings', icon: 'piano', keys: pre('voicing:'), run: (el) => v3.voicings(el, app) },
      { id: 'gammes', sub: 'Majeures, mineures, symétriques, blues', color: '#4C4FD0', label: 'Gammes', icon: 'stairs', keys: pre('gamme:'), run: (el) => modes.gammes(el, app) },
    ],
  },
  oreille: {
    label: 'Oreille', icon: 'earshape', color: '#2563C9', sub: 'Intervalles, accords, progressions, motifs, théorie',
    intro: 'Reconnaître ce que tu entends, et la théorie qui va avec.',
    items: [
      { id: 'intervalles', sub: 'Nommer l’écart', color: '#2563C9', label: 'Intervalles', icon: 'interval', keys: pre('intervalles:N'), run: (el) => oreille.render(el, app, { mode: 'intervalles' }) },
      { id: 'accords', sub: 'Reconnaître la couleur', color: '#0E7490', label: 'Accords', icon: 'chord', keys: pre('accords:N'), run: (el) => oreille.render(el, app, { mode: 'accords' }) },
      { id: 'progressions', sub: 'Reconnaître les enchaînements', color: '#4F46E5', label: 'Progressions', icon: 'suites', keys: pre('progressions:N'), run: (el) => oreille.render(el, app, { mode: 'progressions' }) },
      { id: 'motifs', sub: 'Dictée à rejouer', color: '#1E6F9F', label: 'Motifs', icon: 'contour', keys: pre('motifs:N'), run: (el) => oreille.render(el, app, { mode: 'motifs' }) },
      { id: 'theorie', sub: 'Degrés, accords, modes', color: '#475B7A', label: 'Théorie', icon: 'notebook', keys: pre('theorie:N'), run: (el) => oreille.render(el, app, { mode: 'theorie' }) },
    ],
  },
  culture: {
    label: 'Culture', icon: 'culture', color: '#B4621A', sub: 'Musiciens, courants, frise, quiz',
    intro: 'Quelques minutes pour te cultiver. Chaque fait est sourcé.',
    items: [
      { id: 'jour', sub: 'Une fiche sourcée chaque jour', color: '#B4621A', label: 'Fiche du jour', icon: 'calendar' },
      { id: 'musiciens', sub: 'Tes artistes', color: '#B23B30', label: 'Musiciens', icon: 'person' },
      { id: 'courants', sub: 'Du ragtime à la neo soul', color: '#8A6414', label: 'Courants du jazz', icon: 'branches' },
      { id: 'frise', sub: 'De 1900 à aujourd’hui', color: '#9C4A1E', label: 'Frise', icon: 'timeline' },
      { id: 'quiz', sub: 'Culture, harmonie, écriture', color: '#B86E10', label: 'Quiz', icon: 'quiz', keys: (k) => ['culture:quiz:culture', 'culture:quiz:harmonie', 'culture:quiz:ecriture'].includes(k) },
    ].map((it) => ({ ...it, run: (el) => culture.render(el, app, { tab: it.id }) })),
  },
};
const HOME = [['travail'], ['harmonie'], ['oreille'], ['culture'], ['morceaux', { label: 'Morceaux', icon: 'songs', color: '#B4325A', sub: 'Tes partitions et tes notes' }]];

const view = document.getElementById('view');
const topbar = document.getElementById('topbar');
let cleanup = null;

function applyTheme() {
  const t = store.get().settings.theme;
  if (t === 'auto') delete document.documentElement.dataset.theme;
  else document.documentElement.dataset.theme = t;
}

// ---------- Adresse → page ----------
const LEGACY = { aujourdhui: '', journal: 'reglages', partitions: 'morceaux', 'travail/impro': 'travail', 'travail/voicings': 'harmonie/voicings', 'travail/gammes': 'harmonie/gammes', 'travail/harmonisation': 'harmonie/harmonisation', 'culture/standards': 'culture', 'culture/liste': 'culture', 'culture/cartes': 'culture/quiz', 'culture/ecriture': 'culture/quiz' };
function parseRoute() {
  let raw = decodeURIComponent(location.hash.replace(/^#\/?/, ''));
  if (raw in LEGACY) raw = LEGACY[raw];
  const [sec, sub] = raw.split('/');
  if (SECTIONS[sec]) {
    const item = sub && SECTIONS[sec].items.find((x) => x.id === sub);
    return item ? { kind: 'item', sec, item, parent: sec } : { kind: 'hub', sec, parent: '' };
  }
  if (sec === 'morceaux') return { kind: 'morceaux', parent: '' };
  if (sec === 'reglages') return { kind: 'reglages', parent: '' };
  return { kind: 'home' };
}
const titleOf = (r) => (r.kind === 'home' ? 'Appli piano' : r.kind === 'hub' ? SECTIONS[r.sec].label : r.kind === 'item' ? r.item.label : r.kind === 'morceaux' ? 'Morceaux' : 'Réglages');

// ---------- Progression ----------
function progressOf(keys) {
  const vals = Object.entries(store.get().best).filter(([k]) => keys(k)).map(([, v]) => v);
  return { n: vals.filter((v) => v >= VALIDE).length, top: vals.length ? Math.max(...vals) : null };
}
function progLine(p) {
  if (p.n) return h('span', { class: 'prog ok' }, `✓ ${p.n} validé${p.n > 1 ? 's' : ''}`);
  if (p.top != null) return h('span', { class: 'prog' }, `Meilleur : ${p.top} %`);
  return h('span', { class: 'prog' }, '');
}
const sectionProgress = (sec) => SECTIONS[sec].items.filter((it) => it.keys).reduce((a, it) => { const p = progressOf(it.keys); return { n: a.n + p.n, top: p.top == null ? a.top : Math.max(a.top ?? 0, p.top) }; }, { n: 0, top: null });

// ---------- Barre du haut ----------
function unsaved() {
  const s = store.get();
  if (sync.getStatus().status === 'ok') return false;
  return s.history.length && s.history[0].t > (s.settings.lastSave || '');
}
function renderTop() {
  const r = parseRoute();
  const ms = midi.getStatus();
  const on = ms.status === 'on';
  topbar.replaceChildren(
    r.kind === 'home'
      ? h('span', { class: 'tb-space' })
      : h('a', { class: 'tb-btn', href: `#${r.parent}`, 'aria-label': 'Retour' }, icon('back')),
    h('h1', { class: `tb-title${r.kind === 'home' ? ' brand' : ''}` }, titleOf(r)),
    h('button', { type: 'button', class: `tb-btn piano st-${ms.status}`, onclick: () => midi.connect(), 'aria-label': midi.statusLabel(ms), title: on && ms.inputs.length ? `Piano connecté (${ms.inputs.join(', ')})` : midi.statusLabel(ms) },
      icon('piano'), h('span', { class: `dot${on ? ' on' : ''}` })),
    r.kind === 'reglages' ? h('span', { class: 'tb-space' }) : h('a', { class: 'tb-btn', href: '#reglages', 'aria-label': unsaved() ? 'Réglages (progression pas encore sauvegardée)' : 'Réglages' },
      icon('gear'), unsaved() ? h('span', { class: 'dot warn' }) : null));
}

// ---------- Pages ----------
function home(el) {
  el.append(
    h('div', { class: 'home-head' },
      h('p', { class: 'muted' }, new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })),
      h('h2', { class: 'display' }, `Salut ${store.currentPlayer().name}`),
      band(['coeur', 'coeur', 'coeur', 'piece', 'epee', 'potion', 'coffre', 'cristal', 'etoile', 'note'], 3)),
    h('nav', { class: 'tiles', 'aria-label': 'Rubriques' }, HOME.map(([id, extra]) => {
      const sec = SECTIONS[id] || extra;
      const prog = SECTIONS[id] ? progLine(sectionProgress(id)) : h('span', { class: 'prog' }, `${store.get().songs.length} morceau${store.get().songs.length > 1 ? 'x' : ''}`);
      return h('a', { class: `tile${id === 'morceaux' ? ' wide' : ''}`, href: `#${id}`, style: { '--c': sec.color } },
        h('span', { class: 'app-bg', 'aria-hidden': 'true' }, icon(sec.icon)),
        h('span', { class: 'app-ic' }, icon(sec.icon)),
        h('span', { class: 'tile-text' }, h('strong', null, sec.label), h('span', { class: 'sub' }, sec.sub)),
        prog);
    })));
}

function hub(el, sec) {
  const S = SECTIONS[sec];
  el.append(
    sec === 'culture' ? band(['piano', 'trompette', 'saxo', 'contrebasse', 'guitare', 'batterie'], 3.5) : null,
    h('p', { class: 'lead' }, S.intro),
    h('nav', { class: `apps n${S.items.length}`, 'aria-label': S.label }, S.items.map((it, i) => h('a', { class: `app-item${S.items.length % 2 && i === 0 ? ' wide' : ''}`, href: `#${sec}/${it.id}`, style: { '--c': it.color || S.color } },
      h('span', { class: 'app-bg', 'aria-hidden': 'true' }, icon(it.icon)),
      h('span', { class: 'app-ic' }, icon(it.icon)),
      h('span', { class: 'app-text' }, h('span', { class: 'name' }, it.label), it.sub ? h('span', { class: 'sub' }, it.sub) : null,
        it.keys ? progLine(progressOf(it.keys)) : null)))));
}

function settings(el) {
  const s = store.get();
  const ms = midi.getStatus();
  const players = store.playerList();
  const cur = store.currentPlayer();
  const fileIn = h('input', { id: 'import-file', type: 'file', accept: 'application/json,.json', hidden: true, onchange: async (e) => {
    const f = e.target.files[0];
    if (!f) return;
    try { store.importJson(await f.text()); applyTheme(); toast('Sauvegarde importée.'); route(); } catch (err) { toast(err.message || 'Import impossible.', 'bad'); }
    e.target.value = '';
  } });
  const newName = h('input', { id: 'new-player', type: 'text', placeholder: 'Prénom', autocomplete: 'off' });
  const delBox = h('div', { class: 'row', hidden: true },
    h('span', null, `Supprimer ${cur.name} et toute sa progression ?`),
    h('button', { class: 'btn danger sm', type: 'button', onclick: () => { store.removeCurrentPlayer(); applyTheme(); route(); } }, 'Supprimer'),
    h('button', { class: 'btn ghost sm', type: 'button', onclick: () => { delBox.hidden = true; } }, 'Annuler'));
  const confirmBox = h('div', { class: 'row', hidden: true },
    h('span', null, 'Effacer toute la progression de ce joueur ?'),
    h('button', { class: 'btn danger sm', type: 'button', onclick: () => { store.reset(); applyTheme(); toast('Progression effacée.'); route(); } }, 'Oui, tout effacer'),
    h('button', { class: 'btn ghost sm', type: 'button', onclick: () => { confirmBox.hidden = true; } }, 'Annuler'));
  const last = s.settings.lastSave ? new Date(s.settings.lastSave).toLocaleString('fr-FR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }) : null;

  el.append(
    h('section', { class: 'card stack' },
      h('h2', null, 'Sauvegarde'),
      h('p', { class: 'muted small' }, `${last ? `Dernière sauvegarde : ${last}.` : 'Pas encore de sauvegarde.'}${unsaved() ? ' Des progrès ne sont pas encore sauvegardés.' : ''} La progression reste dans ce navigateur : pour la retrouver sur un autre appareil, sauvegarde ici puis importe le fichier là-bas.`),
      h('div', { class: 'row wrap' },
        h('button', { class: 'btn', type: 'button', onclick: quickSave }, icon('save', 'ic sm'), 'Sauvegarder'),
        h('button', { class: 'btn ghost', type: 'button', onclick: () => fileIn.click() }, icon('upload', 'ic sm'), 'Importer'), fileIn)),
    h('section', { class: 'card stack' },
      h('h2', null, 'Joueur'),
      h('label', { for: 'player-name' }, 'Prénom'),
      h('input', { id: 'player-name', type: 'text', value: cur.name, autocomplete: 'given-name', onchange: (e) => { store.renamePlayer(e.target.value); renderTop(); } }),
      players.length > 1 ? [h('label', { for: 'player' }, 'Changer de joueur'),
        h('select', { id: 'player', onchange: (e) => { store.switchPlayer(e.target.value); applyTheme(); route(); } },
          players.map((p) => h('option', { value: p.id, selected: p.id === cur.id }, p.name)))] : null,
      h('div', { class: 'row wrap' }, newName,
        h('button', { class: 'btn ghost sm', type: 'button', onclick: () => { if (!newName.value.trim()) return; store.addPlayer(newName.value); applyTheme(); toast(`Nouveau joueur : ${newName.value.trim()}`); route(); } }, 'Ajouter un joueur')),
      players.length > 1 ? h('button', { class: 'btn ghost sm', type: 'button', onclick: () => { delBox.hidden = false; } }, `Supprimer ${cur.name}`) : null,
      delBox,
      h('p', { class: 'muted small' }, 'Chaque joueur a sa propre partie sur cet appareil.')),
    h('section', { class: 'card stack' },
      h('h2', null, 'Piano'),
      h('div', { class: 'row wrap' },
        h('span', null, `Piano : ${ms.status === 'off' ? 'non connecté' : midi.statusLabel(ms)}${ms.inputs.length ? ` (${ms.inputs.join(', ')})` : ''}`),
        h('button', { class: 'btn ghost sm', type: 'button', onclick: async () => { await midi.connect(); route(); } }, 'Connecter')),
      h('div', { class: 'row wrap' },
        h('span', null, s.settings.calibrated ? `Décalage compensé : ${s.settings.latencyMs} ms` : 'Pas encore calibré'),
        h('button', { class: 'btn ghost sm', type: 'button', onclick: () => { store.setSetting('calibrated', false); location.hash = 'travail/rythme'; } }, 'Recalibrer'))),
    h('section', { class: 'card stack' },
      h('h2', null, 'Apparence'),
      h('label', { for: 'theme' }, 'Thème'),
      h('select', { id: 'theme', onchange: (e) => { store.setSetting('theme', e.target.value); applyTheme(); } },
        [['auto', 'Comme l’appareil'], ['light', 'Clair (cahier)'], ['dark', 'Sombre (club)']].map(([v, l]) => h('option', { value: v, selected: s.settings.theme === v }, l)))),
    syncSection(),
    h('section', { class: 'card stack' },
      h('h2', null, 'À propos'),
      versionLine(),
      h('p', { class: 'muted small' }, `Un exercice est validé à partir de ${VALIDE} %.`),
      h('button', { class: 'btn ghost sm', type: 'button', onclick: () => { confirmBox.hidden = false; } }, 'Effacer ma progression'),
      confirmBox));
}

async function quickSave() {
  const name = store.currentPlayer().name;
  const fileName = `appli-piano-${name}-${store.today()}.json`;
  const text = store.exportJson();
  const file = new File([text], fileName, { type: 'application/json' });
  const done = () => { store.setSetting('lastSave', new Date().toISOString()); toast('Progression sauvegardée.'); route(); };
  try {
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      await navigator.share({ files: [file], title: 'Sauvegarde appli piano', text: `Sauvegarde de ${name} du ${store.today()}` });
      return done();
    }
  } catch (e) {
    if (e && e.name === 'AbortError') return;
  }
  const a = h('a', { href: URL.createObjectURL(file), download: fileName });
  document.body.append(a); a.click(); a.remove();
  done();
}

function versionLine() {
  const el = h('p', { class: 'muted small' }, 'Version de l’appli : …');
  maj.version().then((v) => { el.textContent = `Version de l’appli : ${v || 'inconnue'}`; });
  return el;
}

function syncSection() {
  const ss = sync.getStatus();
  const box = h('section', { class: 'card stack', id: 'synchro' }, h('h2', null, 'Synchro entre appareils'));
  const msg = h('p', { class: 'small', 'aria-live': 'polite' });
  if (ss.status === 'noconfig') {
    const url = h('input', { id: 'sb-url', type: 'url', placeholder: 'https://xxxx.supabase.co', autocomplete: 'off' });
    const key = h('input', { id: 'sb-key', type: 'text', placeholder: 'Clé « anon public »', autocomplete: 'off' });
    box.append(h('p', { class: 'muted small' }, 'Pas encore configurée. Une fois ton projet Supabase créé, colle ici son adresse et sa clé publique « anon » (Project Settings › API).'),
      h('details', { class: 'small' }, h('summary', null, 'Configurer'),
        h('label', { for: 'sb-url' }, 'Adresse du projet'), url, h('label', { for: 'sb-key' }, 'Clé anon'), key,
        h('button', { class: 'btn sm', type: 'button', onclick: async () => { await sync.setConfig(url.value, key.value); route(); } }, 'Enregistrer'),
        h('p', { class: 'muted' }, 'Script à lancer une fois dans Supabase (SQL Editor) :'), h('pre', { class: 'mono sql' }, sync.SETUP_SQL)));
    return box;
  }
  if (ss.status === 'signedout' || (ss.status === 'error' && !ss.email)) {
    const email = h('input', { id: 'sb-email', type: 'email', autocomplete: 'email', placeholder: 'ton@email.fr' });
    const pass = h('input', { id: 'sb-pass', type: 'password', autocomplete: 'current-password', placeholder: '6 caractères minimum' });
    const run = (fn) => async () => { msg.textContent = '…'; try { const r = await fn(email.value.trim(), pass.value); msg.textContent = r === 'confirm' ? 'Compte créé : clique sur le lien reçu par e-mail, puis connecte-toi ici.' : 'Connecté. Ta progression se synchronise.'; renderTop(); setTimeout(route, 800); } catch (e) { msg.textContent = e.message; } };
    box.append(h('p', { class: 'muted small' }, 'Connecte-toi avec le même compte sur chaque appareil : ta partie suit toute seule.'),
      h('label', { for: 'sb-email' }, 'E-mail'), email, h('label', { for: 'sb-pass' }, 'Mot de passe'), pass,
      h('div', { class: 'row wrap' }, h('button', { class: 'btn sm', type: 'button', onclick: run(sync.signIn) }, 'Se connecter'), h('button', { class: 'btn ghost sm', type: 'button', onclick: run(sync.signUp) }, 'Créer mon compte')),
      ss.error ? h('p', { class: 'bad small' }, ss.error) : null, msg);
    return box;
  }
  box.append(h('p', null, ss.status === 'error' ? `Problème de synchro : ${ss.error}` : `Synchro active pour ${ss.email}. Ta partie (${store.currentPlayer().name}) est envoyée automatiquement après chaque exercice et récupérée à l’ouverture.`),
    h('p', { class: 'muted small' }, 'Les partitions restent sur chaque appareil pour l’instant.'),
    h('div', { class: 'row wrap' },
      h('button', { class: 'btn ghost sm', type: 'button', onclick: async () => { await sync.pull(); toast('Synchronisé.'); route(); } }, 'Synchroniser maintenant'),
      h('button', { class: 'btn ghost sm', type: 'button', onclick: async () => { await sync.signOut(); route(); } }, 'Se déconnecter')));
  return box;
}

function welcome() {
  const input = h('input', { id: 'wl-name', type: 'text', autocomplete: 'given-name', maxlength: 30, placeholder: 'Ton prénom' });
  const go = () => { store.renamePlayer(input.value || 'Joueur'); players0 = false; route(); };
  topbar.replaceChildren(h('span', { class: 'tb-space' }), h('h1', { class: 'tb-title brand' }, 'Appli piano'));
  view.replaceChildren(h('section', { class: 'card stack' },
    h('h2', { class: 'display' }, 'Bienvenue !'),
    h('p', { class: 'lead' }, 'Une appli pour travailler le piano jazz : rythme, licks, harmonie, oreille, culture et tes partitions. Ta progression reste sur cet appareil.'),
    h('label', { for: 'wl-name' }, 'Comment tu t’appelles ?'), input,
    h('p', { class: 'muted small' }, 'Branche un piano MIDI en USB et ouvre l’appli dans Chrome pour jouer au piano. Sans piano, un clavier à l’écran est disponible.'),
    h('button', { class: 'btn', type: 'button', onclick: go }, 'C’est parti')));
}
let players0 = true;

function route() {
  if (players0 && store.needsName()) { welcome(); return; }
  if (cleanup) { try { cleanup(); } catch (e) { /* rien */ } }
  cleanup = null;
  const r = parseRoute();
  renderTop();
  view.replaceChildren();
  view.dataset.page = r.kind;
  window.scrollTo(0, 0);
  if (r.kind === 'home') home(view);
  else if (r.kind === 'hub') hub(view, r.sec);
  else if (r.kind === 'item') cleanup = r.item.run(view, {}) || null;
  else if (r.kind === 'morceaux') cleanup = morceaux.render(view, app, {}) || null;
  else settings(view);
}

// ---------- Démarrage ----------
store.load();
applyTheme();
midi.onStatus(renderTop);
store.subscribe(() => { if (!players0 || !store.needsName()) renderTop(); });
window.addEventListener('hashchange', route);
route();
sync.onStatus((st) => { renderTop(); if (st.pulled) { applyTheme(); route(); toast('Progression récupérée depuis ton autre appareil.'); } });
sync.init();
maj.start();
if (navigator.permissions && midi.supported) {
  navigator.permissions.query({ name: 'midi' }).then((p) => { if (p.state === 'granted') midi.connect(); }).catch(() => {});
}
