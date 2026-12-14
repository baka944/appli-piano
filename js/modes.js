// Gammes (majeure, mineures, symétriques, pentatoniques, blues) et leur harmonisation.
import { h, bestTag, resultTag } from './ui.js';
import * as store from './store.js';
import * as midi from './midi.js';
import * as audio from './audio.js';
import { screenKeyboard, chordCollector, mark } from './keyboard.js';
import { KEYS, nameFr, pc, FAMILIES, MODES, modeNotes, modeIntervals, harmonize, CHORDS, degreeLabel, voice, transpose, note, degName, ALTERE, chordSymbol } from './music.js';
import { degreeName } from './v3.js';

const PC = ['do', 'do♯', 'ré', 'mi♭', 'mi', 'fa', 'fa♯', 'sol', 'la♭', 'la', 'si♭', 'si'];
const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII'];
const inputHint = () => h('p', { class: 'muted small' }, midi.isOn() ? 'Joue au piano, dans n’importe quelle octave.' : 'Piano non connecté : utilise le clavier à l’écran.');
const keySelect = (id, value, onchange) => h('select', { id, onchange }, KEYS.map((k, i) => h('option', { value: i, selected: i === value }, nameFr(k))));

const SRC = {
  blues: { label: 'Wikipédia · Blues scale', url: 'https://en.wikipedia.org/wiki/Blues_scale' },
  penta: { label: 'MasterClass · gammes pentatoniques et blues', url: 'https://www.masterclass.com/articles/what-is-the-blues-scale-learn-how-to-play-major-and-minor-blues-scales' },
  russell: { label: 'R. Russell (UNC Wilmington) · Pentatonic harmony', url: 'https://people.uncw.edu/russellr/PentHarm.html' },
  tons: { label: 'Wikipédia · Whole-tone scale', url: 'https://en.wikipedia.org/wiki/Whole-tone_scale' },
  dim: { label: 'Alfred Music · Diminished scale harmony (PDF)', url: 'https://content.alfred.com/catpages/01-ADV11217.pdf' },
  bluesChords: { label: 'Taming the Saxophone · 12 bar blues chords', url: 'https://tamingthesaxophone.com/12-bar-blues-chords' },
  bluesHarmony: { label: 'Open Music Theory · Blues harmony', url: 'https://viva.pressbooks.pub/openmusictheory/chapter/blues-harmony/' },
};

// ---------- Gammes ----------
// steps = lettre de chaque note (0 = fondamentale), pour bien écrire les altérations ; labels = degrés affichés.
export const SCALES = {
  majeure: { label: 'Gamme majeure', iv: [0, 2, 4, 5, 7, 9, 11], steps: [0, 1, 2, 3, 4, 5, 6], use: 'Les accords maj7, et la base de tous les modes.' },
  melodique: { label: 'Mineur mélodique', iv: [0, 2, 3, 5, 7, 9, 11], steps: [0, 1, 2, 3, 4, 5, 6], use: 'En jazz, la même à la montée et à la descente. Sur m(maj7) et m6.' },
  harmonique: { label: 'Mineur harmonique', iv: [0, 2, 3, 5, 7, 8, 11], steps: [0, 1, 2, 3, 4, 5, 6], use: 'La sensible en mineur : la seconde augmentée entre la ♭6 et la 7.' },
  tons: { label: 'Par tons', iv: [0, 2, 4, 6, 8, 10], steps: [0, 1, 2, 3, 4, 6], labels: ['1', '2', '3', '♯4', '♯5', '♭7'], use: 'Six notes à un ton d’écart. Sur les accords 7♯5 (7 avec ♯11 et ♭13). Il n’en existe que 2 différentes.', src: SRC.tons },
  tondemi: { label: 'Ton – demi-ton', iv: [0, 2, 3, 5, 6, 8, 9, 11], steps: [0, 1, 2, 3, 4, 5, 5, 6], labels: ['1', '2', '♭3', '4', '♭5', '♭6', '6', '7'], use: 'Huit notes, ton puis demi-ton. Sur les accords diminués (°7). Il n’en existe que 3 différentes.', src: SRC.dim },
  pentamaj: { label: 'Pentatonique majeure', iv: [0, 2, 4, 7, 9], steps: [0, 1, 2, 4, 5], labels: ['1', '2', '3', '5', '6'], use: 'La gamme majeure sans la 4 ni la 7 : aucune note ne frotte. Même notes que la pentatonique mineure de sa sixte (do majeur = la mineur).', src: SRC.penta },
  pentamin: { label: 'Pentatonique mineure', iv: [0, 3, 5, 7, 10], steps: [0, 2, 3, 4, 6], labels: ['1', '♭3', '4', '5', '♭7'], use: 'Le mineur naturel sans la 2 ni la ♭6. La base des phrases blues, funk et soul.', src: SRC.penta },
  blues: { label: 'Blues', iv: [0, 3, 5, 6, 7, 10], steps: [0, 2, 3, 4, 4, 6], labels: ['1', '♭3', '4', '♭5', '5', '♭7'], use: 'La pentatonique mineure plus la ♭5, la « blue note ». On la joue sur tout le blues, pas accord par accord.', src: SRC.blues },
  bluesmaj: { label: 'Blues majeure', iv: [0, 2, 3, 4, 7, 9], steps: [0, 1, 2, 2, 4, 5], labels: ['1', '2', '♭3', '3', '5', '6'], use: 'La pentatonique majeure plus la ♭3, qui glisse vers la tierce majeure.', src: SRC.blues },
};
const STEP_NAMES = (iv) => iv.slice(1).concat(12).map((x, i) => (x - iv[i] === 1 ? '½' : x - iv[i] === 2 ? 'T' : '1½'));
const ODD = (n) => Math.abs(n.a) > 1 || (n.a === 1 && (n.l === 2 || n.l === 6)) || (n.a === -1 && (n.l === 0 || n.l === 3)); // double altération, mi♯, si♯, do♭, fa♭
const plain = (n) => KEYS.find((k) => pc(k) === pc(n) && k.a === 0) || KEYS.find((k) => pc(k) === pc(n));
const spell = (tonic, sc) => sc.iv.map((x, k) => transpose(tonic, sc.steps[k], x));
const keyOfPc = (x) => KEYS.find((k) => pc(k) === (((x % 12) + 12) % 12));
function scaleNotes(tonic, sc) {
  if (sc.iv.length === 7) {
    // Gamme à 7 sons : on garde une lettre par note ; si l'écriture donne des doubles altérations
    // (sol♭ mineur), on prend la tonique enharmonique (fa♯ mineur).
    const cands = [0, 1, 2, 3, 4, 5, 6].map((l) => note(l, ((((pc(tonic) - [0, 2, 4, 5, 7, 9, 11][l]) % 12) + 18) % 12) - 6)).filter((n) => Math.abs(n.a) <= 1);
    const cost = (ns) => ns.reduce((a, n) => a + (Math.abs(n.a) > 1 ? 10 : Math.abs(n.a)), 0);
    const own = spell(tonic, sc);
    if (!own.some((n) => Math.abs(n.a) > 1)) return own;
    return cands.map((t) => spell(t, sc)).sort((a, b) => cost(a) - cost(b))[0];
  }
  // Autres gammes : une lettre peut revenir, on évite les doubles altérations et mi♯, si♯, do♭, fa♭.
  return spell(tonic, sc).map((n) => (ODD(n) ? plain(n) : n));
}
const scaleLabel = (sc, k) => (sc.labels ? sc.labels[k] : degName(k, sc.iv[k]));
const srcLink = (src) => (src ? h('a', { class: 'small', href: src.url, target: '_blank', rel: 'noopener' }, `Source : ${src.label}`) : null);

export function gammes(root, app) {
  const st = store.get().settings;
  let sk = SCALES[st.scaleKind] ? st.scaleKind : 'majeure';
  let keyIdx = st.modeKey ?? 0;
  let both = st.scaleBoth ?? true;
  let cleanup = () => {};
  const persist = () => { Object.assign(st, { scaleKind: sk, modeKey: keyIdx, scaleBoth: both }); store.save(); };

  function setup() {
    cleanup();
    const sc = SCALES[sk];
    const notes = scaleNotes(KEYS[keyIdx], sc);
    const tonic = notes[0];
    root.replaceChildren(
      h('p', { class: 'lead' }, 'Majeure, mineures, symétriques, pentatoniques et blues, à jouer au piano. Les modes et leurs notes cibles sont dans Harmonisation.'),
      h('section', { class: 'card stack' },
        h('label', { for: 'sc-kind' }, 'Gamme'),
        h('select', { id: 'sc-kind', onchange: (e) => { sk = e.target.value; persist(); setup(); } }, Object.entries(SCALES).map(([k, x]) => h('option', { value: k, selected: k === sk }, x.label))),
        h('label', { for: 'sc-key' }, 'Tonalité'), keySelect('sc-key', keyIdx, (e) => { keyIdx = +e.target.value; persist(); setup(); }),
        h('label', { class: 'check' }, h('input', { id: 'sc-both', type: 'checkbox', checked: both, onchange: (e) => { both = e.target.checked; persist(); } }), 'Montante puis descendante')),
      h('section', { class: 'card stack mode-card' },
        h('div', { class: 'card-head' }, h('h2', { class: 'hand-title' }, `${nameFr(tonic)} · ${sc.label.toLowerCase()}`), bestTag(store.getBest(`gamme:${sk}:${keyIdx}`))),
        h('div', { class: 'chips' }, notes.map((n, k) => h('span', { class: 'chip' }, nameFr(n), h('small', null, ` ${scaleLabel(sc, k)}`)))),
        h('p', { class: 'muted small' }, `Écarts : ${STEP_NAMES(sc.iv).join(' – ')} (T = ton, ½ = demi-ton).`),
        h('p', { class: 'muted' }, sc.use),
        srcLink(sc.src),
        h('div', { class: 'row' },
          h('button', { class: 'btn ghost', type: 'button', onclick: async () => { await audio.unlock(); const t = audio.getCtx().currentTime + 0.1; const base = 60 + pc(tonic) - (pc(tonic) > 6 ? 12 : 0); sc.iv.concat(12).forEach((x, i) => audio.tone(base + x, t + i * 0.3, 0.5, 0.8)); } }, 'Écouter'),
          h('button', { class: 'btn', type: 'button', onclick: run }, 'Jouer la gamme'))));
  }
  function run() {
    cleanup();
    const sc = SCALES[sk];
    const notes = scaleNotes(KEYS[keyIdx], sc);
    const tonic = notes[0];
    const up = [...notes, notes[0]];
    const seq = both ? [...up, ...up.slice(0, -1).reverse()] : up;
    let i = 0;
    let errors = 0;
    let miss = 0;
    const chips = h('div', { class: 'chips seq' }, seq.map((n, k) => h('span', { class: `chip${k === 0 ? ' now' : ''}`, 'data-k': k }, nameFr(n))));
    const msg = h('p', { 'aria-live': 'polite' }, `Commence par ${nameFr(seq[0])}.`);
    const kb = screenKeyboard({ low: 48, octaves: 2 });
    root.replaceChildren(h('button', { class: 'back', type: 'button', onclick: setup }, '← Retour'),
      h('h2', { class: 'hand-title' }, `${nameFr(tonic)} · ${sc.label.toLowerCase()}`),
      h('section', { class: 'card stack' }, chips, msg, kb, inputHint()));
    const off = midi.onNote((e) => {
      if (e.note == null || i >= seq.length) return;
      if (e.note % 12 === pc(seq[i])) {
        chips.querySelector(`[data-k="${i}"]`).className = 'chip done';
        i++; miss = 0;
        if (i >= seq.length) return finish();
        chips.querySelector(`[data-k="${i}"]`).className = 'chip now';
        msg.textContent = 'Bien.';
      } else { errors++; miss++; msg.textContent = miss >= 2 ? `Attendu : ${nameFr(seq[i])}.` : `Pas cette note (${PC[e.note % 12]}).`; }
    });
    cleanup = () => { off(); kb.destroy && kb.destroy(); };
    function finish() {
      cleanup();
      const score = Math.round((seq.length / (seq.length + errors)) * 100);
      store.setBest(`gamme:${sk}:${keyIdx}`, score);
      store.award('harmonie', 8 + (score >= 90 ? 4 : 0), { activity: 'gammes', label: `${nameFr(tonic)} · ${sc.label.toLowerCase()}`, score });
      root.replaceChildren(h('section', { class: 'card stack center' }, h('div', { class: 'score' }, `${score} %`), resultTag(score),
        h('div', { class: 'row center' }, h('button', { class: 'btn ghost', type: 'button', onclick: setup }, 'Autre gamme'), h('button', { class: 'btn', type: 'button', onclick: run }, 'Rejouer'))));
    }
  }
  setup();
  return () => cleanup();
}

// ---------- Fiches ----------
const playChordThenScale = async (rootPc, semis, scaleIv) => {
  await audio.unlock();
  const t = audio.getCtx().currentTime + 0.1;
  const base = 60 + rootPc - (rootPc > 6 ? 12 : 0);
  audio.chord(semis.map((x) => base - 12 + x), t, 3.2, 0.4);
  if (scaleIv) scaleIv.concat(12).forEach((x, i) => audio.tone(base + x, t + 0.4 + i * 0.3, 0.5, 0.8));
};

// Fiche d'un mode d'une gamme à 7 sons : notes, notes cibles, note caractéristique, sensation.
function modeCard(tonic, fam, mi, chordType = null) {
  const m = MODES[fam][mi];
  const notes = modeNotes(tonic, fam, mi);
  const ivs = modeIntervals(fam, mi);
  const alt = m.name === 'Altéré';
  const lab = (k) => (alt ? ALTERE[k] : degName(k, ivs[k]));
  const ti = alt ? 3 : 2; // pour l'altéré, la tierce majeure est le 4e son (fa♭ = mi en do)
  const si = 6;
  return h('div', { class: 'stack mode-detail' },
    h('div', { class: 'row wrap' }, h('h3', { class: 'hand-title sm' }, `${nameFr(tonic)} ${m.name.toLowerCase()}`), h('span', { class: 'feel' }, m.feel)),
    h('div', { class: 'chips' }, notes.map((n, k) => h('span', { class: `chip${m.car.includes(ivs[k]) ? ' car' : ''}${k === ti || k === si ? ' guide' : ''}` }, nameFr(n), h('small', null, ` ${lab(k)}`)))),
    chordType && chordType !== m.chord ? h('p', { class: 'muted' }, `L’accord de la gamme est ${nameFr(tonic)} ${CHORDS[chordType].sym}, mais en jazz ce mode sert surtout sur ${nameFr(tonic)} ${m.name === 'Altéré' ? '7alt' : CHORDS[m.chord].sym} : c’est pour cet accord que sont données les notes cibles.`) : null,
    h('p', null, h('strong', null, 'Notes cibles : '), `la tierce (${nameFr(notes[ti])}${alt ? ', à entendre comme une tierce majeure' : ''}) et la septième (${nameFr(notes[si])}). Vise-les sur les temps forts.`),
    h('p', null, h('strong', null, 'Couleur : '), `${m.car.map((c) => nameFr(notes[ivs.indexOf(c)])).join(', ')} (${m.car.map((c) => lab(ivs.indexOf(c))).join(', ')}). ${m.txt}`),
    h('p', { class: 'muted small' }, 'Surlignée : la note caractéristique. Encadrées : tierce et septième.'),
    h('button', { class: 'btn ghost sm', type: 'button', onclick: () => playChordThenScale(pc(tonic), CHORDS[m.chord].iv.map(([, x]) => x), ivs) }, 'Écouter l’accord et le mode'));
}

// Notes de la gamme vues depuis un accord : « mi = 3, sol = 5… », notes de l'accord encadrées.
function scaleOverChord(scaleNotesArr, chord) {
  const chordPcs = chord.semis.map((x) => (chord.rootPc + x) % 12);
  const type = chord.nameType || chord.type;
  return h('div', { class: 'chips' }, scaleNotesArr.map((n) => {
    const st = (((pc(n) - chord.rootPc) % 12) + 12) % 12;
    return h('span', { class: `chip${chordPcs.includes(pc(n)) ? ' guide' : ''}` }, nameFr(n), h('small', null, ` ${degreeName(st, type)}`));
  }));
}

// ---------- Harmonisation ----------
const HARMO = [
  ['majeure', 'Gamme majeure'], ['harmonique', 'Mineur harmonique'], ['melodique', 'Mineur mélodique'],
  ['tons', 'Par tons'], ['tondemi', 'Ton – demi-ton'],
  ['pentamaj', 'Pentatonique majeure'], ['pentamin', 'Pentatonique mineure'], ['blues', 'Blues'], ['bluesmaj', 'Blues majeure'],
];
const mkChord = (rootNote, type, extra = {}) => ({ root: rootNote, type, symbol: chordSymbol(rootNote, type) + (extra.suffix || ''), rootPc: pc(rootNote), semis: CHORDS[type].iv.map(([, x]) => x), ...extra });

// Accords d'une gamme : pour chacun, une étiquette, un nom, une fiche.
function harmoChords(fam, tonicIdx) {
  // Gammes à 7 sons : un accord à 4 sons par degré et son mode.
  if (FAMILIES[fam]) {
    const tonic = scaleNotes(KEYS[tonicIdx], SCALES[fam])[0];
    return {
      tonic,
      intro: `Les 7 accords à 4 sons de la gamme, du Ier au VIIe degré. Référence : ${FAMILIES[fam].ref}.`,
      chords: harmonize(tonic, fam).map((c, d) => ({ ...c, tag: degreeLabel(d), sub: MODES[fam][d].name, feel: MODES[fam][d].feel, card: () => modeCard(c.root, fam, d, c.type) })),
    };
  }
  const sc = SCALES[fam];
  const notes = scaleNotes(KEYS[tonicIdx], sc);
  const tonic = notes[0];
  // Gammes symétriques : on empile une note sur deux, comme pour la gamme majeure.
  if (fam === 'tons') {
    return {
      tonic,
      intro: 'En empilant une note sur deux, chaque degré donne le même accord : un 7♯5 (triade augmentée + ♭7). Toutes les notes sont à un ton d’écart, aucune ne domine : la gamme sonne flottante.',
      src: SRC.tons,
      chords: notes.map((n, d) => mkChord(n, 'dom7s5', {
        tag: `${ROMAN[d]}e`.replace(/^Ie$/, 'Ier'), sub: 'Par tons', feel: 'flottant',
        card: () => h('div', { class: 'stack mode-detail' },
          h('div', { class: 'row wrap' }, h('h3', { class: 'hand-title sm' }, `${nameFr(n)} par tons sur ${chordSymbol(n, 'dom7s5')}`), h('span', { class: 'feel' }, 'flottant')),
          scaleOverChord(scaleNotes(n, sc), mkChord(n, 'dom7s5')),
          h('p', null, h('strong', null, 'Notes cibles : '), `la tierce et la ♭7 de l’accord. Couleur : la 9, la ♯11 et la ♯5 (♭13).`),
          h('p', { class: 'muted small' }, 'Encadrées : les notes de l’accord.'),
          srcLink(SRC.tons),
          h('button', { class: 'btn ghost sm', type: 'button', onclick: () => playChordThenScale(pc(n), CHORDS.dom7s5.iv.map(([, x]) => x), sc.iv) }, 'Écouter l’accord et la gamme')),
      })),
    };
  }
  if (fam === 'tondemi') {
    return {
      tonic,
      intro: 'En empilant une note sur deux, chaque degré donne un accord diminué (°7). Les degrés pairs portent aussi un accord 7 : vue depuis eux, la même gamme devient la demi-ton – ton, celle des dominantes ♭9.',
      src: SRC.dim,
      chords: notes.map((n, d) => {
        const even = d % 2 === 1;
        return mkChord(n, 'dim7', {
          tag: `${ROMAN[d]}e`.replace(/^Ie$/, 'Ier'), sub: even ? `ou ${chordSymbol(n, 'dom7')}♭9` : 'Ton – demi-ton', feel: even ? 'tendu' : 'suspendu',
          card: () => h('div', { class: 'stack mode-detail' },
            h('div', { class: 'row wrap' }, h('h3', { class: 'hand-title sm' }, `${nameFr(n)} sur ${chordSymbol(n, 'dim7')}${even ? ` ou ${chordSymbol(n, 'dom7')}♭9` : ''}`), h('span', { class: 'feel' }, even ? 'tendu' : 'suspendu')),
            scaleOverChord(scaleNotes(notes[0], sc), mkChord(n, 'dim7')),
            h('p', null, h('strong', null, 'Notes cibles : '), 'les quatre notes de l’accord diminué, toutes à une tierce mineure.'),
            h('p', null, h('strong', null, 'Couleur : '), even ? 'vue depuis ce degré, la gamme donne ♭9, ♯9, ♯11 et 13 sur l’accord 7 : c’est la gamme demi-ton – ton.' : 'les notes un ton au-dessus de l’accord : 9, 11, ♭13 et 7.'),
            even ? scaleOverChord(scaleNotes(notes[0], sc), mkChord(n, 'dom7')) : null,
            h('p', { class: 'muted small' }, 'Encadrées : les notes de l’accord.'),
            srcLink(SRC.dim),
            h('button', { class: 'btn ghost sm', type: 'button', onclick: () => playChordThenScale(pc(n), CHORDS[even ? 'dom7' : 'dim7'].iv.map(([, x]) => x)) }, `Écouter ${even ? chordSymbol(n, 'dom7') : chordSymbol(n, 'dim7')}`)),
        });
      }),
    };
  }
  // Pentatoniques : 5 sons, empiler une note sur deux ne donne pas des accords en tierces.
  // On montre donc sur quels accords la jouer (règles de R. Russell, exprimées avec la pentatonique mineure).
  if (fam === 'pentamaj' || fam === 'pentamin') {
    const m = fam === 'pentamaj' ? (pc(tonic) + 9) % 12 : pc(tonic); // racine de la pentatonique mineure
    const at = (st) => keyOfPc(m - st);
    const R = {
      min: 'Sur un accord mineur, la pentatonique mineure peut partir de sa fondamentale, de sa 2de ou de sa quinte.',
      maj: 'Sur un accord majeur, elle peut partir de sa tierce ou de sa sixte, et de sa 7e pour un son lydien (♯11).',
      dom: 'Sur une dominante non altérée ou un 7sus4, elle peut partir de sa 2de, de sa quinte ou de sa sixte.',
      alt: 'Sur une dominante altérée, elle part de sa ♯9.',
    };
    const uses = [
      [at(0), 'm7', 'Accord mineur', 'depuis sa fondamentale', R.min],
      [at(2), 'm7', 'Accord mineur', 'depuis sa 2de', R.min],
      [at(7), 'm7', 'Accord mineur', 'depuis sa quinte', R.min],
      [at(4), 'maj7', 'Accord majeur', 'depuis sa tierce', R.maj],
      [at(9), 'maj7', 'Accord majeur', 'depuis sa sixte', R.maj],
      [at(11), 'maj7', 'Son lydien', 'depuis sa 7e (♯11)', R.maj],
      [at(2), 'dom7', 'Dominante, 7sus4', 'depuis sa 2de', R.dom],
      [at(7), 'dom7', 'Dominante, 7sus4', 'depuis sa quinte', R.dom],
      [at(9), 'dom7', 'Dominante, 7sus4', 'depuis sa sixte', R.dom],
      [at(3), 'dom7', 'Dominante altérée', 'depuis sa ♯9', R.alt, 'alt'],
    ];
    const minName = `${nameFr(keyOfPc(m))} mineur pentatonique`;
    return {
      tonic,
      intro: `Une pentatonique n’a que 5 sons : empiler une note sur deux donne des triades et des accords serrés, pas une suite d’accords en tierces. Voici plutôt les accords sur lesquels elle sonne, et ce qu’elle y apporte. Les règles partent de la pentatonique mineure (ici ${minName}${fam === 'pentamaj' ? `, mêmes notes que ${nameFr(tonic)} majeur pentatonique` : ''}).`,
      src: SRC.russell,
      chords: uses.map(([r, type, role, why, rule, alt]) => mkChord(r, type, {
        suffix: alt ? 'alt' : '', tag: role, sub: why, nameType: type,
        card: () => h('div', { class: 'stack mode-detail' },
          h('h3', { class: 'hand-title sm' }, `${nameFr(tonic)} ${SCALES[fam].label.toLowerCase()} sur ${chordSymbol(r, type)}${alt ? 'alt' : ''}`),
          scaleOverChord(notes, mkChord(r, type)),
          h('p', null, h('strong', null, 'Règle : '), rule),
          h('p', { class: 'muted small' }, 'Encadrées : les notes de l’accord. Les autres sont les couleurs que la gamme ajoute.'),
          srcLink(SRC.russell),
          h('button', { class: 'btn ghost sm', type: 'button', onclick: () => playChordThenScale(pc(r), CHORDS[type].iv.map(([, x]) => x), sc.iv.map((x) => (((x + pc(tonic) - pc(r)) % 12) + 12) % 12).sort((a, b) => a - b)) }, 'Écouter l’accord et la gamme')),
      })),
    };
  }
  // Blues : on la joue sur les trois accords du blues ; le blues mineur garde la même gamme.
  if (fam === 'blues') {
    const I = tonic;
    const IV = keyOfPc(pc(tonic) + 5);
    const V = keyOfPc(pc(tonic) + 7);
    const uses = [[I, 'dom7', 'I7', 'Blues'], [IV, 'dom7', 'IV7', 'Blues'], [V, 'dom7', 'V7', 'Blues'], [I, 'm7', 'Im7', 'Blues mineur'], [IV, 'm7', 'IVm7', 'Blues mineur']];
    return {
      tonic,
      intro: 'La gamme blues ne s’harmonise pas degré par degré : on garde la même gamme sur les trois accords du blues, I7, IV7 et V7, tous des accords de septième de dominante. Dans un blues mineur, le I et le IV deviennent des m7.',
      src: SRC.bluesChords,
      chords: uses.map(([r, type, tag, sub]) => mkChord(r, type, {
        tag, sub,
        card: () => h('div', { class: 'stack mode-detail' },
          h('h3', { class: 'hand-title sm' }, `${nameFr(tonic)} blues sur ${chordSymbol(r, type)}`),
          scaleOverChord(notes, mkChord(r, type)),
          h('p', null, 'Les notes qui ne sont pas dans l’accord sont les « blue notes » et les frottements qui font le son du blues : à faire glisser vers une note de l’accord plutôt qu’à tenir.'),
          h('p', { class: 'muted small' }, 'Encadrées : les notes de l’accord.'),
          srcLink(type === 'm7' ? SRC.bluesHarmony : SRC.bluesChords),
          h('button', { class: 'btn ghost sm', type: 'button', onclick: () => playChordThenScale(pc(r), CHORDS[type].iv.map(([, x]) => x), sc.iv.map((x) => (((x + pc(tonic) - pc(r)) % 12) + 12) % 12).sort((a, b) => a - b)) }, 'Écouter l’accord et la gamme')),
      })),
    };
  }
  // Blues majeure : c'est la pentatonique majeure plus la ♭3 ; elle sert surtout sur l'accord de tonique.
  const uses = [[tonic, 'maj', 'I', 'Accord de tonique'], [tonic, 'dom7', 'I7', 'Tonique d’un blues'], [keyOfPc(pc(tonic) + 9), 'm7', 'VIm7', 'Même notes que sa pentatonique']];
  return {
    tonic,
    intro: 'La blues majeure, c’est la pentatonique majeure plus la ♭3, qui glisse vers la tierce. Elle sonne surtout sur l’accord de tonique, majeur ou 7.',
    src: SRC.blues,
    chords: uses.map(([r, type, tag, sub]) => mkChord(r, type, {
      tag, sub,
      card: () => h('div', { class: 'stack mode-detail' },
        h('h3', { class: 'hand-title sm' }, `${nameFr(tonic)} blues majeure sur ${chordSymbol(r, type)}`),
        scaleOverChord(notes, mkChord(r, type)),
        h('p', null, 'La ♭3 (♯9) est une note de passage : glisse-la vers la tierce majeure.'),
        h('p', { class: 'muted small' }, 'Encadrées : les notes de l’accord.'),
        srcLink(SRC.blues),
        h('button', { class: 'btn ghost sm', type: 'button', onclick: () => playChordThenScale(pc(r), CHORDS[type].iv.map(([, x]) => x), sc.iv.map((x) => (((x + pc(tonic) - pc(r)) % 12) + 12) % 12).sort((a, b) => a - b)) }, 'Écouter l’accord et la gamme')),
    })),
  };
}

export function harmonisation(root, app) {
  const st = store.get().settings;
  let fam = HARMO.some(([k]) => k === st.harmFam) ? st.harmFam : 'majeure';
  let keyIdx = st.harmKey ?? 0;
  let sel = 0;
  let cleanup = () => {};
  const persist = () => { Object.assign(st, { harmFam: fam, harmKey: keyIdx }); store.save(); };
  const famLabel = () => HARMO.find(([k]) => k === fam)[1];
  const label = () => `${nameFr(harmoChords(fam, keyIdx).tonic)} · ${famLabel().toLowerCase()}`;
  function setup() {
    cleanup();
    const H = harmoChords(fam, keyIdx);
    const ch = H.chords;
    const detail = h('div', { 'aria-live': 'polite' });
    const show = (d) => {
      sel = d;
      list.querySelectorAll('button').forEach((b, k) => { b.classList.toggle('on', k === d); b.setAttribute('aria-pressed', k === d ? 'true' : 'false'); });
      detail.replaceChildren(ch[d].card());
    };
    const list = h('div', { class: `harmo-list${FAMILIES[fam] || fam === 'tons' || fam === 'tondemi' ? '' : ' wide'}` }, ch.map((c, d) => h('button', { type: 'button', 'aria-pressed': 'false', onclick: () => show(d) },
      h('span', { class: 'muted small' }, c.tag), h('strong', { class: 'hand' }, c.symbol), h('span', { class: 'muted small' }, c.sub), c.feel ? h('span', { class: 'feel sm' }, c.feel) : null)));
    root.replaceChildren(
      h('p', { class: 'lead' }, 'Les accords de chaque gamme, leur mode, leurs notes cibles et leur couleur, puis à jouer au piano.'),
      h('section', { class: 'card stack' },
        h('label', { for: 'hm-fam' }, 'Gamme'),
        h('select', { id: 'hm-fam', onchange: (e) => { fam = e.target.value; sel = 0; persist(); setup(); } }, HARMO.map(([k, l]) => h('option', { value: k, selected: k === fam }, l))),
        h('label', { for: 'hm-key' }, 'Tonalité'), keySelect('hm-key', keyIdx, (e) => { keyIdx = +e.target.value; persist(); setup(); }),
        h('p', { class: 'muted small' }, H.intro), H.src ? srcLink(H.src) : null,
        list,
        h('p', { class: 'muted small' }, FAMILIES[fam] ? 'Touche un accord pour voir son mode, les notes cibles et la couleur. La sensation en un mot est un repère d’écoute courant, pas une règle : elle reste subjective.' : 'Touche un accord pour voir ce que la gamme y apporte.'),
        detail,
        h('div', { class: 'row wrap' }, h('button', { class: 'btn', type: 'button', onclick: run }, `Jouer les ${ch.length} accords`), bestTag(store.getBest(`harmo:${fam}:${keyIdx}`)))));
    show(Math.min(sel, ch.length - 1));
  }
  function run() {
    cleanup();
    const chords = harmoChords(fam, keyIdx).chords;
    let i = 0;
    let first = 0;
    let tried = false;
    const chips = h('div', { class: 'chips seq hand big' }, chords.map((c, k) => h('span', { class: `chip${k === 0 ? ' now' : ''}`, 'data-k': k }, c.symbol)));
    const msg = h('p', { 'aria-live': 'polite' }, `Joue ${chords[0].symbol}.`);
    const kb = screenKeyboard({ low: 48, octaves: 2 });
    const col = chordCollector((played) => {
      const c = chords[i];
      const set = new Set(played.map((m) => m % 12));
      const need = [...new Set(c.semis.map((x) => (c.rootPc + x) % 12))];
      const missing = need.filter((x) => !set.has(x));
      if (!missing.length) {
        if (!tried) first++;
        chips.querySelector(`[data-k="${i}"]`).className = 'chip done';
        mark(kb, [], 'hint');
        i++; tried = false;
        if (i >= chords.length) return finish();
        chips.querySelector(`[data-k="${i}"]`).className = 'chip now';
        msg.textContent = `Bien. Maintenant ${chords[i].symbol}.`;
      } else { tried = true; msg.textContent = `Il manque : ${missing.map((x) => PC[x]).join(', ')}.`; }
    });
    cleanup = () => { col.destroy(); kb.destroy && kb.destroy(); };
    root.replaceChildren(h('button', { class: 'back', type: 'button', onclick: setup }, '← Retour'),
      h('h2', { class: 'hand-title' }, label()),
      h('section', { class: 'card stack' }, chips, msg, kb,
        h('div', { class: 'row' },
          h('button', { class: 'btn ghost sm', type: 'button', onclick: () => col.validate() }, 'Valider l’accord'),
          h('button', { class: 'btn ghost sm', type: 'button', onclick: () => { tried = true; const v = voice(chords[i].rootPc, chords[i].semis, 52); mark(kb, v.notes, 'hint'); audio.unlock().then(() => audio.chord(v.notes, null, 1.4)); } }, 'Montrer et écouter')),
        inputHint()));
    function finish() {
      cleanup();
      const score = Math.round((first / chords.length) * 100);
      store.setBest(`harmo:${fam}:${keyIdx}`, score);
      store.award('harmonie', 10 + (score >= 85 ? 5 : 0), { activity: 'harmonisation', label: `Harmonisation · ${label()}`, score });
      root.replaceChildren(h('section', { class: 'card stack center' }, h('div', { class: 'score' }, `${score} %`), h('p', { class: 'muted' }, 'Accords trouvés du premier coup.'), resultTag(score),
        h('div', { class: 'row center' }, h('button', { class: 'btn ghost', type: 'button', onclick: setup }, 'Autre gamme'), h('button', { class: 'btn', type: 'button', onclick: run }, 'Rejouer'))));
    }
  }
  setup();
  return () => cleanup();
}
