// Progression : joueurs, XP, niveaux nommés par des tempos, historique, quêtes.
// Tout est enregistré dans le navigateur de l'appareil : chaque appareil et chaque joueur a sa propre partie.
import { SEED_ID, SEED_SAVE } from './seed-save.js';
const PLAYERS_KEY = 'appli-piano-joueurs';
const OLD_KEY = 'appli-piano-v1';
const dataKey = (id) => `appli-piano-v1:${id}`;
export const DAILY_CAP = 300; // par domaine (Morceaux, Travail, Oreille, Culture) et par jour
export const QUEST_REWARD = 100;

export const TEMPOS = ['Largo', 'Larghetto', 'Adagio', 'Andante', 'Andantino', 'Moderato', 'Allegretto', 'Allegro', 'Vivace', 'Presto', 'Prestissimo'];
export const SKILLS = { rythme: 'Rythme', harmonie: 'Harmonie', licks: 'Licks', impro: 'Impro', oreille: 'Oreille', theorie: 'Théorie', morceaux: 'Morceaux', culture: 'Culture' };

// Un niveau par onglet, de 1 à 100. 100 = niveau d'un professionnel : la courbe est volontairement lente.
export const MAX_LEVEL = 100;
export const DOMAINS = {
  morceaux: { label: 'Morceaux', skills: ['morceaux'], tab: 'morceaux' },
  travail: { label: 'Travail', skills: ['rythme', 'harmonie', 'licks', 'impro'], tab: 'travail' },
  oreille: { label: 'Oreille', skills: ['oreille', 'theorie'], tab: 'oreille' },
  culture: { label: 'Culture', skills: ['culture'], tab: 'culture' },
};
export const SKILL_DOMAIN = { morceaux: 'morceaux', rythme: 'travail', harmonie: 'travail', licks: 'travail', impro: 'travail', oreille: 'oreille', theorie: 'oreille', culture: 'culture' };
// XP cumulée pour atteindre le niveau L : 30·(L−1)² + 70·(L−1)
// niv. 2 = 100 XP · niv. 10 ≈ 3 100 · niv. 30 ≈ 27 300 · niv. 50 ≈ 75 500 · niv. 100 ≈ 301 000
export function xpForLevel(L) { return 30 * (L - 1) ** 2 + 70 * (L - 1); }
export function domainXp(d) { return DOMAINS[d].skills.reduce((t, k) => t + (state.skills[k] || 0), 0); }
export function domainLevel(d) {
  const xp = domainXp(d);
  let L = 1;
  while (L < MAX_LEVEL && xp >= xpForLevel(L + 1)) L++;
  const from = xpForLevel(L);
  const to = L < MAX_LEVEL ? xpForLevel(L + 1) : from;
  return { level: L, xp, into: xp - from, need: to - from, pct: L >= MAX_LEVEL ? 100 : Math.round(((xp - from) / (to - from)) * 100), title: titleFor(L) };
}
// Titre selon la dizaine : Largo (1–9), Larghetto (10–19)… Presto (90–99), Prestissimo (100)
export function titleFor(L) { return TEMPOS[Math.min(TEMPOS.length - 1, Math.floor(L / 10))]; }

const MODULES = [
  { kind: 'theme', name: 'Thème' },
  { kind: 'comping', name: 'Accompagnement' },
  { kind: 'impro', name: 'Impro sur la grille' },
];
export function defaultModules(extra = []) {
  return [...MODULES, ...extra].map((m, i) => ({ id: `mod-${i}-${Math.random().toString(36).slice(2, 7)}`, status: 'todo', notes: '', minutes: 0, ...m }));
}

function defaultSongs(withPersonal) {
  if (!withPersonal) return [];
  return [
    { id: 'love-and-death', title: 'Love and Death', artist: 'Ebo Taylor', jam: true, notes: 'Relevé du thème à l’oreille : 2e moitié à faire.', grid: '| F | Em |', meter: 4, tempo: 100, link: '', modules: defaultModules([{ kind: 'releve', name: 'Relevé du thème à l’oreille' }]) },
    { id: 'crazy-race', title: 'Crazy Race', artist: 'The RH Factor', jam: true, notes: '', grid: '', meter: 4, tempo: 120, link: '', modules: defaultModules() },
    { id: 'stolen-moments', title: 'Stolen Moments', artist: 'Oliver Nelson', jam: true, notes: '', grid: '', meter: 4, tempo: 90, link: '', modules: defaultModules() },
    { id: 'someday', title: 'Someday My Prince Will Come', artist: 'Références : Bill Evans, Miles Davis, Michel Petrucciani', jam: false, notes: '', grid: '', meter: 3, tempo: 140, link: '', modules: defaultModules() },
  ];
}

function fresh(withPersonal = false) {
  return {
    v: 1,
    xp: 0,
    skills: Object.fromEntries(Object.keys(SKILLS).map((k) => [k, 0])),
    daily: { date: '', xp: 0, byDomain: {} },
    history: [],
    items: {},
    best: {},
    quests: {},
    songs: defaultSongs(withPersonal),
    customPatterns: [],
    listening: [],
    settings: { theme: 'auto', minutes: 45, latencyMs: 0, calibrated: false, swing: true, bpm: 80, bars: 4, direction: 'asc' },
  };
}

function normalize(parsed) {
  const base = fresh(false);
  const s = { ...base, ...parsed, skills: { ...base.skills, ...(parsed.skills || {}) }, settings: { ...base.settings, ...(parsed.settings || {}) } };
  s.songs = (s.songs || []).map((song) => ({ grid: '', meter: 4, tempo: 100, link: '', modules: defaultModules(), ...song }));
  s.customPatterns = s.customPatterns || [];
  s.listening = s.listening || [];
  s.releves = s.releves || [];
  return s;
}

let players = { current: null, list: [] };
let state = fresh();
const listeners = new Set();

function readJson(key) { try { const r = localStorage.getItem(key); return r ? JSON.parse(r) : null; } catch (e) { return null; } }
function writeJson(key, v) { try { localStorage.setItem(key, JSON.stringify(v)); } catch (e) { /* stockage indisponible */ } }

export function load() {
  players = readJson(PLAYERS_KEY) || { current: null, list: [] };
  // Lien d'invitation (?invite) : un nouvel appareil démarre avec un profil vierge, jamais avec la partie de Christopher.
  let invite = false;
  try { invite = new URLSearchParams(location.search).has('invite'); } catch (e) { invite = false; }
  if (!players.list.length && invite) {
    const id = `ami-${Date.now().toString(36)}`;
    players = { current: id, list: [{ id, name: 'Joueur' }], invite: true };
    writeJson(PLAYERS_KEY, players);
    writeJson(dataKey(id), fresh(false));
  }
  if (!players.list.length) {
    const old = readJson(OLD_KEY);
    const id = 'p1';
    players = { current: id, list: [{ id, name: 'Christopher' }] };
    writeJson(PLAYERS_KEY, players);
    writeJson(dataKey(id), old ? normalize(old) : fresh(true));
  }
  if (!players.list.some((p) => p.id === players.current)) players.current = players.list[0].id;
  const data = readJson(dataKey(players.current));
  state = data ? normalize(data) : fresh(false);
  applySeeds();
  migrateDomainCap();
  migrateNotes();
  migrateQuizBest();
  return state;
}

// Un seul quiz (14 déc. 2026) : Culture, Harmonie, Écriture classique. Les meilleurs scores des anciens
// quiz y sont repris (le meilleur des deux pour Harmonie). Les anciennes clés restent, rien n'est effacé.
// Les cartes à retourner étaient auto-évaluées : leurs scores ne sont pas repris.
function migrateQuizBest() {
  const b = state.best || (state.best = {});
  const MAP = { 'culture:quiz:harmonie': ['culture:quiz:harmonisation', 'culture:quiz:modes'], 'culture:quiz:ecriture': ['culture:ecriture'] };
  let changed = false;
  for (const [to, froms] of Object.entries(MAP)) {
    const vals = froms.map((k) => b[k]).filter((v) => v != null);
    if (!vals.length) continue;
    const m = Math.max(...vals);
    if (b[to] == null || m > b[to]) { b[to] = m; changed = true; }
  }
  if (changed) writeJson(dataKey(players.current), state);
}

// Morceaux simplifiés (14 déc. 2026) : une seule zone de notes par morceau.
// Les notes des anciens sujets de travail (Thème, Accompagnement…) y sont recopiées, une fois.
function migrateNotes() {
  const FLAG = 'notes-simples';
  state.migrations = state.migrations || [];
  if (state.migrations.includes(FLAG)) return;
  state.songs.forEach((song) => {
    const parts = [];
    if (song.notes && song.notes.trim()) parts.push(song.notes.trim());
    (song.modules || []).forEach((m) => { if (m.notes && m.notes.trim()) parts.push(`${m.name} : ${m.notes.trim()}`); });
    song.notes = parts.join('\n\n');
  });
  state.migrations.push(FLAG);
  writeJson(dataKey(players.current), state);
}

// Le plafond de 300 XP par jour est passé de « toute la journée » à « par domaine » (3 nov. 2026).
// On recalcule chaque séance de l'historique avec la nouvelle règle et on rend l'XP qui avait été perdue.
function migrateDomainCap() {
  const FLAG = 'plafond-par-domaine';
  state.migrations = state.migrations || [];
  if (state.migrations.includes(FLAG)) return;
  const used = {};
  const chrono = state.history.slice().reverse();
  let added = 0;
  chrono.forEach((e) => {
    const dom = SKILL_DOMAIN[e.skill] || e.skill;
    const key = `${e.date}|${dom}`;
    const raw = e.raw != null ? e.raw : e.xp;
    const now = Math.min(raw, Math.max(0, DAILY_CAP - (used[key] || 0)));
    used[key] = (used[key] || 0) + now;
    const delta = now - (e.xp || 0);
    if (delta > 0) {
      state.skills[e.skill] = (state.skills[e.skill] || 0) + delta;
      state.xp += delta;
      added += delta;
      e.xp = now;
      e.rendu = delta;
    }
  });
  const d = today();
  state.daily = { date: d, xp: 0, byDomain: {} };
  Object.entries(used).forEach(([k, v]) => { const [date, dom] = k.split('|'); if (date === d) state.daily.byDomain[dom] = v; });
  state.migrations.push(FLAG);
  state.xpRendue = added;
  writeJson(dataKey(players.current), state);
}

// Morceaux ajoutés à la demande de Christopher (joueur p1), une seule fois.
const SEEDS = [
  { id: '2026-11-10-donaldson', player: 'p1', listening: [{ id: 'l-blues-walk', title: 'Blues Walk (1958)', by: 'Lou Donaldson', status: 'todo', note: 'Son morceau signature : « un croisement entre le blues et le bebop ».' }] },
  {
    id: '2026-11-02', player: 'p1',
    songs: [
      {
        id: 'jungle-juice', title: 'Jungle Juice', artist: 'Horace Silver', jam: false, meter: 5, tempo: 120, link: '',
        notes: 'Grille tirée de ta partition (transcription Malo Vallois) : AABA, A en 5/4 sur 10 mesures, B en 6/4 sur 8 mesures. Tempo à ajuster à l\u2019enregistrement.',
        grid: '[5/4] | E-11 | % | % | % | % | % | C7 | % | E-11 | % |\n[5/4] | E-11 | % | % | % | % | % | C7 | % | E-11 | % |\n[6/4] | A-9 | % | E-11 | % | Db-11 | Eb-11 | F-11 | G-11 |\n[5/4] | E-11 | % | % | % | % | % | C7 | % | E-11 | % |',
      },
      {
        id: 'four-on-six', title: 'Four On Six', artist: 'Wes Montgomery', jam: false, meter: 4, tempo: 230, link: '',
        notes: 'Grille des solos (lettre B, 16 mesures) d\u2019après ta partition, tempo indiqué 230. Thème (lettre A) : Gm7 C7 sur 3 mesures, Gm7, puis en stop time Cm9 F7 | B\u266dm9 E\u266d7 | Am9 D7 | E\u266dm9 A\u266d9.',
        grid: '| Gm7 | % | % | % | Cm7 F7 | Bbm7 Eb7 |\n| Am7 D7 | Ebm7 Ab7 | Gm7 | % | % | Cm7 F7 |\n| Bbmaj7 Gm7 | Eb7 D7 | Gm7 | A7#5 D7 |',
      },
    ],
  },
];
function applySeeds() {
  state.seeds = state.seeds || [];
  let changed = false;
  // Sauvegarde envoyée : remplace la partie de l'appareil seulement si celle-ci est plus ancienne.
  const older = (state.updatedAt || '') < (SEED_SAVE.updatedAt || '') && (state.history || []).length <= SEED_SAVE.history.length;
  if (players.current === 'p1' && !state.seeds.includes(SEED_ID) && older) {
    const keep = state.seeds;
    state = normalize(JSON.parse(JSON.stringify(SEED_SAVE)));
    state.seeds = [...new Set([...(state.seeds || []), ...keep, SEED_ID])];
    changed = true;
  } else if (!state.seeds.includes(SEED_ID)) { state.seeds.push(SEED_ID); changed = true; }
  SEEDS.forEach((sd) => {
    if (players.current !== sd.player || state.seeds.includes(sd.id)) return;
    (sd.songs || []).forEach((song) => { if (!state.songs.some((x) => x.id === song.id)) state.songs.push({ ...song, modules: defaultModules() }); });
    (sd.listening || []).forEach((it) => { state.listening = state.listening || []; if (!state.listening.some((x) => x.id === it.id)) state.listening.push({ ...it }); });
    state.seeds.push(sd.id);
    changed = true;
  });
  if (changed) writeJson(dataKey(players.current), state);
}
export function save(touch = true) {
  if (touch) state.updatedAt = new Date().toISOString();
  writeJson(dataKey(players.current), state);
  listeners.forEach((f) => f(state));
}
// Remplace la partie locale par celle venue d'un autre appareil (synchro).
export function replace(data) {
  state = normalize(data);
  migrateDomainCap();
  migrateNotes();
  migrateQuizBest();
  writeJson(dataKey(players.current), state);
  listeners.forEach((f) => f(state));
}
export function get() { return state; }
export function subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); }
export function setSetting(k, v) { state.settings[k] = v; save(); }

// ---------- Joueurs ----------
export function playerList() { return players.list.slice(); }
export function currentPlayer() { return players.list.find((p) => p.id === players.current) || players.list[0]; }
export function switchPlayer(id) { players.current = id; writeJson(PLAYERS_KEY, players); load(); save(false); }
export function addPlayer(name) {
  const id = `p${Date.now().toString(36)}`;
  players.list.push({ id, name: name.trim().slice(0, 30) || 'Joueur' });
  writeJson(dataKey(id), fresh(false));
  switchPlayer(id);
}
export const needsName = () => !!players.invite && currentPlayer().name === 'Joueur';
export function renamePlayer(name) {
  const p = currentPlayer();
  p.name = name.trim().slice(0, 30) || p.name;
  writeJson(PLAYERS_KEY, players);
  save();
}
export function removeCurrentPlayer() {
  if (players.list.length < 2) return false;
  const id = players.current;
  try { localStorage.removeItem(dataKey(id)); } catch (e) { /* rien */ }
  players.list = players.list.filter((p) => p.id !== id);
  switchPlayer(players.list[0].id);
  return true;
}

export function exportJson() { return JSON.stringify({ ...state, player: currentPlayer().name }, null, 2); }
export function importJson(text) {
  const parsed = JSON.parse(text);
  if (!parsed || parsed.v !== 1 || typeof parsed.xp !== 'number') throw new Error('Ce fichier ne vient pas de l’appli piano.');
  delete parsed.player;
  state = normalize(parsed);
  migrateDomainCap();
  migrateNotes();
  migrateQuizBest();
  save();
}
export function reset() { state = fresh(false); save(); }

// ---------- Niveaux ----------
export function levelInfo(xp, scale = 1) {
  let level = 1;
  let acc = 0;
  let need = 100 * scale;
  while (xp >= acc + need) { acc += need; level++; need = (100 + 50 * (level - 1)) * scale; }
  return { level, into: xp - acc, need, pct: Math.min(100, Math.round(((xp - acc) / need) * 100)) };
}
export function skillLevel(skill) { return domainLevel(SKILL_DOMAIN[skill] || 'travail'); }

// ---------- Dates ----------
export function today(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
export function isoWeek(date = new Date()) {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const day = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - day);
  const y0 = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const w = Math.ceil(((d - y0) / 86400000 + 1) / 7);
  return { id: `${d.getUTCFullYear()}-S${String(w).padStart(2, '0')}`, n: w };
}
function weekOf(iso) { return isoWeek(new Date(iso)).id; }
// XP gagnée aujourd'hui dans un domaine (ou au total si aucun domaine n'est donné).
export function dailyXp(dom) {
  if (state.daily.date !== today()) return 0;
  const by = state.daily.byDomain || {};
  return dom ? by[dom] || 0 : Object.values(by).reduce((a, b) => a + b, 0);
}

// ---------- XP ----------
export function award(skill, amount, entry = {}) {
  amount = Math.max(0, Math.round(amount));
  if (state.daily.date !== today()) state.daily = { date: today(), xp: 0, byDomain: {} };
  state.daily.byDomain = state.daily.byDomain || {};
  const d0 = SKILL_DOMAIN[skill] || skill;
  const room = Math.max(0, DAILY_CAP - (state.daily.byDomain[d0] || 0));
  const gained = Math.min(amount, room);
  state.daily.byDomain[d0] = (state.daily.byDomain[d0] || 0) + gained;
  const dom = SKILL_DOMAIN[skill];
  const before = dom ? domainLevel(dom).level : null;
  state.xp += gained;
  state.skills[skill] = (state.skills[skill] || 0) + gained;
  state.history.unshift({ t: new Date().toISOString(), date: today(), skill, xp: gained, raw: amount, ...entry });
  if (state.history.length > 500) state.history.length = 500;
  const result = {
    gained,
    capped: gained < amount,
    domainUp: dom && domainLevel(dom).level > before ? { domain: dom, label: DOMAINS[dom].label, ...domainLevel(dom), titleChanged: titleFor(domainLevel(dom).level) !== titleFor(before) } : null,
    quests: [],
  };
  result.quests = checkQuests();
  save();
  return result;
}

export function recordItem(key, ok) {
  const it = state.items[key] || { ok: 0, ko: 0 };
  if (ok) it.ok++; else it.ko++;
  state.items[key] = it;
}
export function itemWeight(key) {
  const it = state.items[key];
  if (!it) return 2;
  return Math.max(0.4, Math.min(6, 1 + it.ko * 1.5 - it.ok * 0.3));
}
export function setBest(key, score) { if (state.best[key] == null || score > state.best[key]) state.best[key] = score; }
export function getBest(key) { return state.best[key]; }

export function historyToday() { return state.history.filter((h) => h.date === today()); }
export function historyWeek() { const w = isoWeek().id; return state.history.filter((h) => weekOf(h.t) === w); }

// ---------- Quêtes : chacune applique un principe de pratique, pas un compteur pour le plaisir ----------
const jamSongs = () => state.songs.filter((s) => s.jam);
const QUEST_POOL = [
  {
    id: 'repertoire', domain: 'morceaux', always: true,
    text: () => 'Travailler chaque morceau de la jam au moins une fois',
    why: 'Ta priorité du moment, c’est la jam : chaque morceau doit avancer chaque semaine.',
    target: () => Math.max(1, jamSongs().length),
    count: (hs) => new Set(hs.filter((h) => (h.activity === 'morceau' || h.activity === 'playalong') && jamSongs().some((s) => s.id === h.song)).map((h) => h.song)).size,
  },
  {
    id: 'regularite', domain: 'equilibre', text: () => 'Pratiquer 5 jours différents', target: () => 5,
    why: 'Répartir le travail sur plusieurs jours aide à retenir (effet d’espacement).',
    count: (hs) => new Set(hs.filter((h) => !h.bonus).map((h) => h.date)).size,
  },
  {
    id: 'melange', domain: 'equilibre', text: () => 'Mélanger au moins 3 types d’exercices dans une même journée, 3 jours', target: () => 3,
    why: 'Alterner les exercices plutôt que répéter un seul bloc favorise la rétention.',
    count: (hs) => {
      const byDay = {};
      hs.filter((h) => !h.bonus).forEach((h) => { (byDay[h.date] = byDay[h.date] || new Set()).add(h.activity); });
      return Object.values(byDay).filter((s) => s.size >= 3).length;
    },
  },
  {
    id: 'lent-vite', domain: 'travail', text: () => 'Réussir un rythme à 90 % à 70 BPM ou moins, puis le même 20 BPM plus vite à 80 %', target: () => 1,
    why: 'Ralentir jusqu’à jouer juste, puis accélérer : c’est ce que font les pianistes qui progressent le mieux.',
    count: (hs) => {
      const r = hs.filter((h) => h.activity === 'rythme' && h.bpm).slice().reverse();
      for (let i = 0; i < r.length; i++) {
        if (r[i].score >= 90 && r[i].bpm <= 70) {
          if (r.slice(i + 1).some((x) => x.pattern === r[i].pattern && x.score >= 80 && x.bpm >= r[i].bpm + 20)) return 1;
        }
      }
      return 0;
    },
  },
  {
    id: 'contexte', domain: 'morceaux', text: () => 'Jouer 3 fois sur la grille d’un morceau avec l’accompagnement', target: () => 3,
    why: 'La technique sert les morceaux : la jouer en situation, sur une grille, la rend utilisable.',
    count: (hs) => hs.filter((h) => h.activity === 'playalong').length,
  },
  {
    id: 'ecoute', domain: 'culture', text: () => 'Noter 3 écoutes actives dans ta liste d’écoute', target: () => 3,
    why: 'Écouter les maîtres de près nourrit le son, le phrasé et le vocabulaire.',
    count: (hs) => hs.filter((h) => h.activity === 'ecoute').length,
  },
];

export function weekQuests() {
  const { id, n } = isoWeek();
  const hs = historyWeek();
  const claimed = state.quests[id] || [];
  const rotating = QUEST_POOL.filter((q) => !q.always);
  const picks = [];
  if (jamSongs().length) picks.push(QUEST_POOL.find((q) => q.always));
  picks.push(rotating[n % rotating.length], rotating[(n + 2) % rotating.length]);
  return picks.map((q) => {
    const target = q.target();
    return { id: q.id, domain: q.domain, text: q.text(), why: q.why, target, progress: Math.min(target, q.count(hs)), done: claimed.includes(q.id) };
  });
}

function checkQuests() {
  return []; // quêtes retirées à la demande de Christopher (02/11/2026)
  const { id } = isoWeek();
  const done = [];
  weekQuests().forEach((q) => {
    if (!q.done && q.progress >= q.target) {
      state.quests[id] = [...(state.quests[id] || []), q.id];
      state.xp += QUEST_REWARD;
      // la récompense va dans l'onglet concerné ; les quêtes d'équilibre la répartissent entre les quatre
      const split = q.domain === 'equilibre' ? ['morceaux', 'rythme', 'oreille', 'culture'] : [DOMAINS[q.domain].skills[0]];
      split.forEach((k) => { state.skills[k] = (state.skills[k] || 0) + QUEST_REWARD / split.length; });
      state.history.unshift({ t: new Date().toISOString(), date: today(), skill: 'bonus', xp: QUEST_REWARD, raw: QUEST_REWARD, activity: 'quete', label: `Quête réussie : ${q.text}`, bonus: true });
      done.push(q);
    }
  });
  return done;
}

// Pour les modules qui enregistrent sans XP (liste d'écoute, etc.)
export function log(entry) {
  state.history.unshift({ t: new Date().toISOString(), date: today(), skill: entry.skill || 'bonus', xp: 0, raw: 0, ...entry });
  const q = checkQuests();
  save();
  return q;
}
