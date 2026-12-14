// Culture : fiche du jour, musiciens, courants, frise illustrée, et un quiz à trois thèmes
// (Culture, Harmonie, Écriture classique).
import { h, svg, shuffle, toast, weightedPick, resultTag, bestTag, icon } from './ui.js';
import * as audio from './audio.js';
import { REGLES, PARTITIONS } from './ecriture-data.js';
import * as store from './store.js';
import { MUSICIENS, STANDARDS, STANDARDS_PLUS, QUIZ, ALL_FICHES, COURANTS } from './culture-data.js';
import { PERIODES, EVENTS, TYPES } from './frise-data.js';
import { nextQuestion, THEMES } from './theorie.js';

const TOPICS = [
  { id: 'culture', label: 'Culture', icon: 'vinyl', color: '#B4621A', desc: 'Tes musiciens, les courants, la frise et les artistes de tes morceaux.' },
  { id: 'harmonie', label: 'Harmonie', icon: 'layers', color: '#6D4AC9', desc: 'Harmonisation des gammes et modes : notes, accords, couleurs.' },
  { id: 'ecriture', label: 'Écriture classique', icon: 'quill', color: '#2563C9', desc: 'Les règles de l’écriture à 4 voix, dont des exercices sur partition.' },
];
const SIZE = 8;

function dayIndex(n) { const d = new Date(); return (d.getFullYear() * 400 + d.getMonth() * 31 + d.getDate()) % n; }
const FICHES = new Map([...ALL_FICHES, ...STANDARDS_PLUS.map((f) => ({ ...f, cat: 'Standard' }))].map((f) => [f.id, f]));
const MINE = new Set([...MUSICIENS, ...STANDARDS, ...STANDARDS_PLUS].map((f) => f.id));

export function render(el, app, params = {}) {
  const s = store.get();
  const tab = params.tab || 'jour';
  const root = h('div', { class: 'stack' });
  el.append(root);

  function sources(list, prefix = 'Sources : ') {
    return h('p', { class: 'src small' }, prefix, list.map((src, i) => [i ? ' · ' : '', h('a', { href: src.url, target: '_blank', rel: 'noopener' }, src.label), src.type ? h('span', { class: 'muted' }, ` (${src.type})`) : null]));
  }

  function fiche(f, open = false) {
    return h('details', { class: 'card fiche', open },
      h('summary', null, h('span', { class: 'tag' }, f.cat || ''), h('strong', null, f.name), h('span', { class: 'muted small' }, f.role)),
      h('p', { class: 'why' }, f.why),
      h('ul', { class: 'facts' }, f.facts.map((x) => h('li', null, x))),
      f.who ? h('p', null, h('strong', null, 'Grands représentants : '), f.who.join(', '), '.') : null,
      f.listen && f.listen.length ? h('div', { class: 'stack gap4' }, h('span', { class: 'small muted' }, 'À écouter'),
        h('ul', { class: 'listen' }, f.listen.map((l) => h('li', null, h('em', null, l.title), l.year ? ` (${l.year})` : '', l.note ? h('span', { class: 'muted small' }, ` · ${l.note}`) : null)))) : null,
      sources(f.sources));
  }

  function draw() {
    root.replaceChildren();
    if (tab === 'jour') {
      const f = ALL_FICHES[dayIndex(ALL_FICHES.length)];
      root.append(fiche(f, true), h('button', { class: 'btn ghost sm', type: 'button', onclick: () => {
        store.award('culture', 3, { activity: 'culture', label: `Fiche : ${f.name}` });
        toast('Fiche notée comme lue.');
      } }, 'J’ai lu la fiche'));
    } else if (tab === 'musiciens') root.append(...MUSICIENS.map((f) => fiche({ ...f, cat: 'Musicien' })));
    else if (tab === 'courants') {
      root.append(h('p', { class: 'muted small' }, 'Du plus ancien au plus récent. Un style ne naît pas un jour précis : ces dates sont des repères, et les sources ne les placent pas toujours au même endroit. Touche un courant pour l’ouvrir.'),
        ...COURANTS.map((f) => fiche({ ...f, cat: 'Courant' })));
    } else if (tab === 'frise') frise();
    else quiz();
  }

  // ---------- Frise ----------
  function frise() {
    const FILTRES = [['tout', 'Tout'], ['disque', 'Albums'], ['groupe', 'Formations'], ['miles', 'Miles Davis'], ['mine', 'Tes artistes'], ['event', 'Événements'], ['courant', 'Courants']];
    let filtre = FILTRES.some(([id]) => id === s.settings.friseFilter) ? s.settings.friseFilter : 'tout';
    const keep = (ev) => filtre === 'tout' || (filtre === 'miles' ? ev.miles : filtre === 'mine' ? MINE.has(ev.ref) : ev.t === filtre);
    const body = h('div', { class: 'frise' });
    const nav = h('nav', { class: 'frise-nav', 'aria-label': 'Périodes' });
    const seg = h('div', { class: 'seg small scroll', role: 'tablist', 'aria-label': 'Filtrer la frise' });

    const eventCard = (ev) => {
      const T = TYPES[ev.t];
      const f = ev.ref ? FICHES.get(ev.ref) : null;
      const title = ev.title || (f ? f.name : '');
      const text = ev.text || (ev.t === 'courant' && f ? f.why : '');
      const src = ev.src || (f ? f.sources : []);
      const slot = h('div', { class: 'ev-fiche' });
      const card = h('div', { class: 'ev-card' },
        h('div', { class: 'ev-top' }, h('span', { class: 'ev-date hand' }, ev.d), h('span', { class: `ev-type t-${ev.t}` }, T.label), ev.miles ? h('span', { class: 'ev-type t-miles' }, 'Miles') : null),
        h('h3', { class: 'ev-title' }, title),
        text ? h('p', { class: 'ev-text' }, text) : null,
        ev.lineup ? h('ul', { class: 'lineup' }, ev.lineup.map((m) => { const [who, inst] = m.split(' · '); return h('li', null, h('strong', null, who), inst ? h('span', null, inst) : null); })) : null,
        h('div', { class: 'ev-foot' },
          f ? h('button', { class: 'linkish small', type: 'button', 'aria-expanded': 'false', onclick: (e) => {
            const open = !slot.childElementCount;
            slot.replaceChildren(...(open ? [fiche(f, true)] : []));
            e.currentTarget.setAttribute('aria-expanded', String(open));
            e.currentTarget.textContent = open ? 'Fermer la fiche' : `Fiche : ${f.name}`;
          } }, `Fiche : ${f.name}`) : null,
          src.length ? h('details', { class: 'ev-src small' }, h('summary', null, `Source${src.length > 1 ? 's' : ''}`), sources(src, '')) : null),
        slot);
      return h('li', { class: `ev t-${ev.t}${ev.big ? ' big' : ''}` }, h('span', { class: 'ev-dot', 'aria-hidden': 'true' }, icon(T.icon)), card);
    };

    const paint = () => {
      seg.replaceChildren(...FILTRES.map(([id, label]) => h('button', { type: 'button', role: 'tab', 'aria-selected': String(filtre === id), class: filtre === id ? 'on' : '', onclick: () => { filtre = id; store.setSetting('friseFilter', id); paint(); } }, label)));
      const eras = PERIODES.map((p) => ({ p, evs: EVENTS.filter((ev) => ev.y >= p.from && ev.y < p.to + 1 && keep(ev)).sort((a, b) => a.y - b.y) })).filter((x) => x.evs.length);
      nav.replaceChildren(...eras.map(({ p }) => h('button', { type: 'button', class: 'era-chip', style: { '--era': p.color }, onclick: () => document.getElementById(`era-${p.id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }) }, p.years.replace('Vers ', ''))));
      body.replaceChildren(...eras.map(({ p, evs }) => h('section', { class: `era${p.gold ? ' gold' : ''}`, id: `era-${p.id}`, style: { '--era': p.color } },
        h('header', { class: 'era-head' },
          h('span', { class: 'era-years' }, p.years),
          h('h2', null, p.label),
          h('p', null, p.intro),
          h('span', { class: 'era-count' }, `${evs.length} repère${evs.length > 1 ? 's' : ''}`)),
        h('ol', { class: 'era-events' }, evs.map(eventCard)))));
      if (!eras.length) body.append(h('p', { class: 'muted' }, 'Rien pour ce filtre.'));
    };
    paint();
    root.append(
      h('p', { class: 'lead' }, 'Les grandes périodes du jazz, ses albums cultes, les formations de Miles Davis et tes artistes. Chaque date est sourcée.'),
      nav, seg, body);
  }

  // ---------- Quiz ----------
  function cultureQuestions() {
    const pool = QUIZ.map((q, i) => ({ ...q, id: `quiz:${i}` }));
    // Les artistes de tes morceaux.
    const artists = [...new Set(s.songs.map((x) => x.artist).filter((a) => a && !/^Références/.test(a)))];
    const others = [...new Set([...artists, ...MUSICIENS.map((m) => m.name)])];
    s.songs.forEach((song) => {
      if (!song.artist || /^Références/.test(song.artist)) return;
      const wrong = shuffle(others.filter((a) => a !== song.artist)).slice(0, 3);
      if (wrong.length === 3) pool.push({ q: `« ${song.title} » : de qui ?`, a: song.artist, wrong, id: `art:${song.id}`, why: 'D’après tes morceaux.' });
    });
    const out = [];
    while (out.length < SIZE && pool.length) {
      const c = weightedPick(pool, (x) => store.itemWeight(x.id));
      out.push({ ...c, opts: shuffle([c.a, ...c.wrong]) });
      pool.splice(pool.indexOf(c), 1);
    }
    return out;
  }
  function harmonieQuestions() {
    const types = [...THEMES.harmonisation.types, ...THEMES.modes.types];
    const seen = new Set();
    return Array.from({ length: SIZE }, () => nextQuestion(3, types, seen, (k) => store.itemWeight(`theorie:${k}`)))
      .map((q) => ({ q: q.q, a: q.a, opts: q.opts, why: q.why, id: `theorie:${q.key}` }));
  }
  function ecritureQuestions() {
    const deck = [];
    const pool = REGLES.map((r, i) => ({ ...r, id: `ecr:${i}` }));
    const scores = PARTITIONS.map((r, i) => ({ ...r, id: `ecrp:${i}` }));
    while (deck.length < 3 && scores.length) { const c = weightedPick(scores, (x) => store.itemWeight(x.id)); deck.push(c); scores.splice(scores.indexOf(c), 1); }
    while (deck.length < SIZE && pool.length) { const c = weightedPick(pool, (x) => store.itemWeight(x.id)); deck.push(c); pool.splice(pool.indexOf(c), 1); }
    return shuffle(deck).map((r) => ({ ...r, opts: shuffle([r.a, ...r.wrong]) }));
  }

  function quiz() {
    let topic = s.settings.quizTheme;
    if (topic === 'harmonisation' || topic === 'modes') topic = 'harmonie';
    const counts = { culture: QUIZ.length, harmonie: null, ecriture: REGLES.length + PARTITIONS.length };
    const choose = () => {
      root.classList.add('fill');
      root.replaceChildren(
        h('p', { class: 'lead' }, 'Choisis un thème : 8 questions. Celles que tu rates reviennent plus souvent.'),
        h('div', { class: 'topics' }, TOPICS.map((t) => h('button', { type: 'button', class: 'topic', style: { '--c': t.color }, onclick: () => { store.setSetting('quizTheme', t.id); run(t); } },
          h('span', { class: 'app-ic' }, icon(t.icon)),
          h('span', { class: 'topic-text' }, h('strong', null, t.label), h('span', { class: 'sub' }, t.desc),
            counts[t.id] ? h('span', { class: 'sub' }, `${counts[t.id]} questions`) : h('span', { class: 'sub' }, 'Questions générées sur toutes les gammes')),
          bestTag(store.getBest(`culture:quiz:${t.id}`))))));
    };
    const run = (t) => {
      const qs = t.id === 'culture' ? cultureQuestions() : t.id === 'harmonie' ? harmonieQuestions() : ecritureQuestions();
      let i = 0;
      let correct = 0;
      const stage = h('section', { class: 'card stack' });
      root.classList.remove('fill');
      root.replaceChildren(h('div', { class: 'row' }, h('button', { class: 'linkish small', type: 'button', onclick: choose }, '← Thèmes'), h('span', { class: 'spacer' }), h('span', { class: 'tag' }, t.label)), stage);
      const next = () => {
        if (i >= qs.length) {
          const pct = Math.round((correct / qs.length) * 100);
          store.setBest(`culture:quiz:${t.id}`, pct);
          const dom = t.id === 'harmonie' ? 'theorie' : 'culture';
          store.award(dom, correct * 2 + (correct === qs.length ? 3 : 0), { activity: dom, label: `Quiz · ${t.label}`, score: pct, correct, total: qs.length });
          stage.replaceChildren(h('div', { class: 'score' }, `${correct} / ${qs.length}`), resultTag(pct),
            h('div', { class: 'row wrap center' },
              h('button', { class: 'btn', type: 'button', onclick: () => run(t) }, 'Nouvelle série'),
              h('button', { class: 'btn ghost', type: 'button', onclick: choose }, 'Changer de thème')));
          return;
        }
        const q = qs[i++];
        let done = false;
        const box = h('div', { class: 'opts col' }, q.opts.map((o) => h('button', { class: 'opt', type: 'button', onclick: (e) => {
          if (done) return;
          done = true;
          const ok = o === q.a;
          if (ok) correct++;
          store.recordItem(q.id, ok);
          store.save();
          box.querySelectorAll('.opt').forEach((b) => { b.disabled = true; if (b.textContent === q.a) b.classList.add('right'); });
          if (!ok) e.currentTarget.classList.add('wrong');
          const f = q.ref ? FICHES.get(q.ref) : null;
          stage.append(h('p', { class: ok ? 'good' : 'bad' }, ok ? 'Juste !' : `Réponse : ${q.a}`),
            q.why ? h('p', { class: 'muted' }, q.why) : null,
            q.regle ? h('div', { class: `rule${ok ? '' : ' missed'}` }, h('strong', null, ok ? 'La règle' : 'Rappel de la règle'), h('p', null, q.regle),
              q.src && q.src.url ? h('a', { class: 'small', href: q.src.url, target: '_blank', rel: 'noopener' }, `Source : ${q.src.label}`) : q.src ? h('span', { class: 'small muted' }, `Source : ${q.src.label}`) : null) : null,
            f ? h('p', { class: 'muted small' }, `Fiche : ${f.name}`) : null,
            !q.regle && q.src ? h('a', { class: 'small', href: q.src.url, target: '_blank', rel: 'noopener' }, `Source : ${q.src.label}`) : null,
            h('button', { class: 'btn', type: 'button', onclick: next }, i >= qs.length ? 'Voir le résultat' : 'Suivant'));
        } }, o)));
        let sc = null;
        if (q.chords) {
          const pic = scoreSvg(q.chords);
          sc = h('div', { class: 'score-box' }, pic.el,
            h('button', { class: 'btn ghost sm', type: 'button', onclick: async () => { await audio.unlock(); const t0 = audio.getCtx().currentTime + 0.1; pic.midis.forEach((ch, k) => audio.chord(ch, t0 + k * 1.3, 1.2, 0.6)); } }, 'Écouter'),
            h('p', { class: 'muted small' }, 'En haut (clé de sol) : soprano et alto. En bas (clé de fa) : ténor et basse.'));
        }
        stage.replaceChildren(h('div', { class: 'muted small' }, `Question ${i} / ${qs.length}${q.chords ? ' · sur partition' : ''}`), h('h2', { class: 'q' }, q.q), sc, box);
      };
      next();
    };
    choose();
  }

  // Écriture classique à 4 voix : test des règles, rappel de la règle après chaque réponse
  // Petite partition : grand-portée, rondes, soprano et ténor hampe en haut, alto et basse hampe en bas.
  function scoreSvg(chords) {
    const L = 'CDEFGAB';
    const parse = (n) => { const m = /^([A-G])([#b]?)(\d)$/.exec(n); return { d: +m[3] * 7 + L.indexOf(m[1]), acc: m[2], midi: 12 * (+m[3] + 1) + [0, 2, 4, 5, 7, 9, 11][L.indexOf(m[1])] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) }; };
    const H = 5; // demi-interligne
    const top1 = 20; // ligne du haut de la clé de sol (fa5, d = 38)
    const top2 = top1 + 10 * H + 34; // ligne du haut de la clé de fa (la3, d = 26)
    const yT = (d) => top1 + (38 - d) * H;
    const yB = (d) => top2 + (26 - d) * H;
    const W = 70 + chords.length * 70;
    let m = `<svg class="score-svg" viewBox="0 0 ${W} ${top2 + 8 * H + 30}" width="${W}" role="img" aria-label="Partition à quatre voix">`;
    [top1, top2].forEach((t) => { for (let i = 0; i < 5; i++) m += `<line x1="6" x2="${W - 6}" y1="${t + i * 2 * H}" y2="${t + i * 2 * H}" class="st"/>`; });
    m += `<line x1="6" x2="6" y1="${top1}" y2="${top2 + 8 * H}" class="st"/><line x1="${W - 6}" x2="${W - 6}" y1="${top1}" y2="${top2 + 8 * H}" class="st bar"/>`;
    m += `<text x="12" y="${top1 + 7 * H}" class="clef">𝄞</text><text x="12" y="${top2 + 5 * H}" class="clef fa">𝄢</text>`;
    chords.forEach((ch, k) => {
      const x = 70 + k * 70;
      if (k) m += `<line x1="${x - 35}" x2="${x - 35}" y1="${top1}" y2="${top2 + 8 * H}" class="st"/>`;
      ch.forEach((n, v) => {
        const p = parse(n);
        const treble = v < 2;
        const y = treble ? yT(p.d) : yB(p.d);
        const first = treble ? 30 : 18; // d de la ligne du bas
        const last = treble ? 38 : 26;
        for (let d = first - 2; d >= p.d; d -= 2) if (d % 2 === first % 2) m += `<line x1="${x - 9}" x2="${x + 9}" y1="${treble ? yT(d) : yB(d)}" y2="${treble ? yT(d) : yB(d)}" class="st"/>`;
        for (let d = last + 2; d <= p.d; d += 2) m += `<line x1="${x - 9}" x2="${x + 9}" y1="${treble ? yT(d) : yB(d)}" y2="${treble ? yT(d) : yB(d)}" class="st"/>`;
        // deux voix à une seconde sur la même portée : on décale la note du bas
        const other = ch[v % 2 === 0 ? v + 1 : v - 1];
        const shift = other && Math.abs(parse(other).d - p.d) === 1 && p.d < parse(other).d ? 13 : 0;
        if (other && parse(other).d === p.d && v % 2 === 1) { m += `<ellipse cx="${x + 13}" cy="${y}" rx="6.5" ry="4.6" class="nh v${v}"/>`; }
        else m += `<ellipse cx="${x + shift}" cy="${y}" rx="6.5" ry="4.6" class="nh v${v}"/><ellipse cx="${x + shift}" cy="${y}" rx="3" ry="2.6" transform="rotate(-30 ${x + shift} ${y})" class="hole"/>`;
        if (p.acc) m += `<text x="${x - 20}" y="${y + 4}" class="acc">${p.acc === '#' ? '♯' : '♭'}</text>`;
      });
    });
    m += '</svg>';
    const el = svg(m);
    const midis = chords.map((ch) => ch.map((n) => parse(n).midi));
    return { el, midis };
  }

  draw();
}
