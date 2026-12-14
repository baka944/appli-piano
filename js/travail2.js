// Suites d'accords jouées au piano, vérifiées au MIDI.
import { h, toast, bestTag, resultTag } from './ui.js';
import * as store from './store.js';
import * as midi from './midi.js';
import * as audio from './audio.js';
import { screenKeyboard, chordCollector, mark } from './keyboard.js';
import {
  KEYS, majorScale, nameFr, pc, DIATONIC, CHORDS, chordSymbol, degreeLabel, PROGRESSIONS, progById, realize, CIRCLE_FOURTHS,
  chordPcs, guideTones, voice,
} from './music.js';

const pcName = (p) => ['do', 'do♯', 'ré', 'mi♭', 'mi', 'fa', 'fa♯', 'sol', 'la♭', 'la', 'si♭', 'si'][p];

function inputNote() {
  return midi.isOn()
    ? h('p', { class: 'muted small' }, 'Joue au piano. Le clavier à l’écran reste disponible.')
    : h('p', { class: 'muted small' }, 'Piano non connecté : utilise le clavier à l’écran, ou connecte le piano en haut à droite.');
}
function keySelect(id, value, onchange) {
  return h('select', { id, onchange }, KEYS.map((k, i) => h('option', { value: i, selected: i === value }, `${nameFr(k)} majeur`)));
}

function chordDrill(root, app, back, { title, chords, label, strictAll, onDone }) {
  let i = 0;
  let firstTry = 0;
  let triedThis = false;
  const chips = h('div', { class: 'chips seq hand big' }, chords.map((c, k) => h('span', { class: `chip${k === 0 ? ' now' : ''}`, 'data-k': k }, c.symbol)));
  const msg = h('p', { 'aria-live': 'polite' }, `Joue ${chords[0].symbol}.`);
  const kb = screenKeyboard({ low: 48, octaves: 2 });
  const validateBtn = h('button', { class: 'btn ghost sm', type: 'button', onclick: () => col.validate() }, 'Valider l’accord');
  const hintBtn = h('button', { class: 'btn ghost sm', type: 'button', onclick: () => {
    const c = chords[i];
    const v = voice(c.rootPc, c.semis, 52);
    mark(kb, v.notes, 'hint');
    audio.unlock().then(() => audio.chord(v.notes, null, 1.4));
    triedThis = true;
  } }, 'Montrer et écouter');
  root.replaceChildren(back(), h('div', { class: 'page-head' }, h('h1', { class: 'display' }, title), h('p', { class: 'lead' }, label)),
    h('section', { class: 'card stack' }, chips, msg, kb, h('div', { class: 'row' }, validateBtn, hintBtn), inputNote(),
      h('p', { class: 'muted small' }, strictAll ? 'Toutes les notes de l’accord doivent y être, dans l’ordre et l’octave que tu veux.' : 'La tierce et la septième suffisent (voicing « shell ») ; la fondamentale et la quinte sont facultatives.')));
  const col = chordCollector((notes) => {
    const c = chords[i];
    const pcs = new Set(notes.map((m) => m % 12));
    const need = strictAll ? chordPcs(c.rootPc, c.semis) : (c.semis.length >= 4 ? guideTones(c.rootPc, c.semis) : chordPcs(c.rootPc, c.semis));
    const missing = need.filter((p) => !pcs.has(p));
    if (!missing.length) {
      if (!triedThis) firstTry++;
      chips.querySelector(`[data-k="${i}"]`).className = 'chip done';
      mark(kb, [], 'hint');
      i++;
      triedThis = false;
      if (i >= chords.length) return finish();
      chips.querySelector(`[data-k="${i}"]`).className = 'chip now';
      msg.textContent = `Bien. Maintenant ${chords[i].symbol}.`;
    } else {
      triedThis = true;
      msg.textContent = `Il manque : ${missing.map(pcName).join(', ')}.`;
    }
  });
  function finish() {
    col.destroy();
    kb.destroy && kb.destroy();
    const score = Math.round((firstTry / chords.length) * 100);
    onDone(score);
  }
  return () => { col.destroy(); kb.destroy && kb.destroy(); };
}

// ---------- Suites d'accords ----------
export function suites(root, app) {
  const back = () => h('button', { class: 'back', type: 'button', onclick: () => setup() }, '← Retour');
  const st = store.get().settings;
  let progId = st.suiteProg || 'ii-v-i';
  let keyMode = st.suiteKeys || 'one';
  let keyIdx = st.suiteKey ?? 0;
  let cleanup = () => {};
  function setup() {
    cleanup();
    const p = progById[progId];
    root.replaceChildren(
      h('p', { class: 'lead' }, 'Joue les grandes progressions au piano, dans une tonalité ou dans les 12.'),
      h('section', { class: 'card stack' },
        h('label', { for: 'su-prog' }, 'Progression'),
        h('select', { id: 'su-prog', onchange: (e) => { progId = e.target.value; st.suiteProg = progId; store.save(); setup(); } }, PROGRESSIONS.map((x) => h('option', { value: x.id, selected: x.id === progId }, x.name))),
        h('p', { class: 'muted small' }, p.info),
        h('label', { for: 'su-keys' }, 'Tonalités'),
        h('select', { id: 'su-keys', onchange: (e) => { keyMode = e.target.value; st.suiteKeys = keyMode; store.save(); setup(); } },
          [['one', 'Une tonalité'], ['cycle', 'Les 12, par quartes (do, fa, si♭…)']].map(([v, l]) => h('option', { value: v, selected: keyMode === v }, l))),
        keyMode === 'one' ? keySelect('su-key', keyIdx, (e) => { keyIdx = +e.target.value; st.suiteKey = keyIdx; store.save(); setup(); }) : null,
        h('p', { class: 'hand' }, `En ${nameFr(keyMode === 'one' ? KEYS[keyIdx] : KEYS[0])}${p.minor ? ' mineur' : ''} : ${realize(p, keyMode === 'one' ? KEYS[keyIdx] : KEYS[0]).map((c) => c.symbol).join(' – ')}`),
        h('div', { class: 'row wrap' }, h('button', { class: 'btn', type: 'button', onclick: run }, 'Commencer'), bestTag(store.getBest(`suite:${progId}:${keyMode}`)))));
  }
  function run() {
    cleanup();
    const p = progById[progId];
    const keys = keyMode === 'one' ? [KEYS[keyIdx]] : CIRCLE_FOURTHS;
    const chords = keys.flatMap((k) => realize(p, k));
    cleanup = chordDrill(root, app, back, {
      title: p.name, label: keyMode === 'one' ? `En ${nameFr(keys[0])}${p.minor ? ' mineur' : ''}` : 'Dans les 12 tonalités, par quartes', chords, strictAll: false,
      onDone: (score) => {
        store.setBest(`suite:${progId}:${keyMode}`, score);
        store.award('harmonie', Math.min(40, 6 + Math.round(chords.length * 0.8)) + (score >= 85 ? 5 : 0), { activity: 'suites', label: `${p.name} · ${keyMode === 'one' ? nameFr(keys[0]) : '12 tonalités'}`, score });
                root.replaceChildren(back(), h('section', { class: 'card stack center' },
          h('div', { class: 'score' }, `${score} %`), h('p', { class: 'muted' }, 'Part des accords trouvés du premier coup.'),
          resultTag(score),
          h('div', { class: 'row center' }, h('button', { class: 'btn ghost', type: 'button', onclick: setup }, 'Réglages'), h('button', { class: 'btn', type: 'button', onclick: run }, 'Rejouer'))));
      },
    });
  }
  setup();
  return () => cleanup();
}
