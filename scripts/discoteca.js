/**
 * Discoteca — jogo pessoal de foco em vinil.
 * Regra da casa: faixa que toca até o fim durante a sessão de foco
 * vira um disco na coleção. Tudo mora no IndexedDB do navegador.
 */
'use strict';

/* =========================================================================
   1. BANCO LOCAL (IndexedDB)
   ========================================================================= */
const DB_NAME = 'discoteca';
const DB_VERSION = 1;

function openDB() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains('tracks')) db.createObjectStore('tracks', { keyPath: 'id' });
      if (!db.objectStoreNames.contains('sessions')) db.createObjectStore('sessions', { keyPath: 'id' });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function dbCall(storeName, mode, fn) {
  return openDB().then(db => new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, mode);
    const req = fn(tx.objectStore(storeName));
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
    tx.oncomplete = () => db.close();
  }));
}

const dbGetAll = store => dbCall(store, 'readonly', s => s.getAll());
const dbPut = (store, value) => dbCall(store, 'readwrite', s => s.put(value));
const dbDelete = (store, id) => dbCall(store, 'readwrite', s => s.delete(id));

const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

/* =========================================================================
   2. CAPAS PIXEL ART GERADAS (quando o usuário não manda a original)
   ========================================================================= */
const COVER_PALETTES = [
  ['#ff2e88', '#2ee6ff', '#14101f', '#ffd23e'],
  ['#3eff8b', '#0d3b2e', '#f2e9ff', '#ff2e88'],
  ['#ffd23e', '#8f1d3f', '#241b3d', '#2ee6ff'],
  ['#7b5cff', '#ff9e2e', '#0d0a18', '#3eff8b'],
  ['#2ee6ff', '#123a6b', '#ffd23e', '#ff2e88'],
  ['#ff9e2e', '#5c2e0e', '#f2e9ff', '#2ee6ff']
];

function hashCode(str) {
  let h = 0;
  for (let i = 0; i < str.length; i++) h = ((h << 5) - h + str.charCodeAt(i)) | 0;
  return Math.abs(h);
}

function generateCoverBlob(name) {
  return new Promise(resolve => {
    const size = 64, cell = 4;
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    const ctx = canvas.getContext('2d');
    const palette = COVER_PALETTES[hashCode(name) % COVER_PALETTES.length];
    let seed = hashCode(name) || 42;
    const rand = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };

    ctx.fillStyle = palette[2];
    ctx.fillRect(0, 0, size, size);

    // Círculo do vinil pixelado
    for (let y = 0; y < size / cell; y++) {
      for (let x = 0; x < size / cell; x++) {
        const dx = x - 7.5, dy = y - 7.5;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist < 7.4 && dist > 2.4) {
          ctx.fillStyle = (Math.floor(dist * 2) % 2 === 0) ? '#18122b' : '#221a3d';
          ctx.fillRect(x * cell, y * cell, cell, cell);
        } else if (dist <= 2.4) {
          ctx.fillStyle = palette[0];
          ctx.fillRect(x * cell, y * cell, cell, cell);
        }
      }
    }
    // Brilho diagonal + confetes
    ctx.fillStyle = palette[1];
    for (let i = 0; i < 26; i++) {
      ctx.fillRect(Math.floor(rand() * 16) * cell, Math.floor(rand() * 16) * cell, cell, cell);
    }
    ctx.fillStyle = palette[3];
    for (let i = 0; i < 12; i++) {
      ctx.fillRect(Math.floor(rand() * 16) * cell, Math.floor(rand() * 16) * cell, cell, cell);
    }
    // Inicial do nome
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 20px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText((name.trim()[0] || 'D').toUpperCase(), size / 2, size / 2 + 1);

    canvas.toBlob(blob => resolve(blob), 'image/png');
  });
}

/* =========================================================================
   3. FAIXAS DEMO PROCEDURAIS (lo-fi gerado no Web Audio)
   ========================================================================= */
const DEMO_TRACKS = [
  {
    demoId: 'chuva-unai', name: 'Chuva em Unaí', artist: 'Discoteca Lo-fi Club',
    durationSec: 120, bpm: 72,
    chords: [[220.0, 261.6, 329.6, 392.0], [174.6, 220.0, 261.6, 329.6],
             [130.8, 196.0, 261.6, 329.6], [196.0, 246.9, 293.7, 392.0]],
    bass: [110.0, 87.3, 65.4, 98.0]
  },
  {
    demoId: 'quarto-lofi', name: 'Lo-fi do Quarto', artist: 'Discoteca Lo-fi Club',
    durationSec: 105, bpm: 80,
    chords: [[293.7, 349.2, 440.0, 523.3], [246.9, 293.7, 370.0, 440.0],
             [220.0, 261.6, 329.6, 440.0], [261.6, 329.6, 392.0, 493.9]],
    bass: [146.8, 123.5, 110.0, 130.8]
  },
  {
    demoId: 'madrugada-codigo', name: 'Madrugada de Código', artist: 'Discoteca Lo-fi Club',
    durationSec: 135, bpm: 66,
    chords: [[164.8, 196.0, 246.9, 329.6], [146.8, 220.0, 293.7, 349.2],
             [130.8, 164.8, 196.0, 261.6], [123.5, 185.0, 246.9, 293.7]],
    bass: [82.4, 73.4, 65.4, 61.7]
  }
];

class ProceduralPlayer {
  constructor(config, onEnded) {
    this.config = config;
    this.onEnded = onEnded;
    this.ctx = null;
    this.master = null;
    this.schedulerTimer = null;
    this.endTimer = null;
    this.bar = 0;
    this.nextBarTime = 0;
    this.startedAt = 0;
    this.elapsedBeforePause = 0;
    this.playing = false;
  }

  get duration() { return this.config.durationSec; }

  get currentTime() {
    if (!this.playing) return this.elapsedBeforePause;
    return Math.min(this.duration, this.elapsedBeforePause + (performance.now() - this.startedAt) / 1000);
  }

  start(fromSec = 0) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!this.ctx) {
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.5;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 3200;
      this.master.connect(filter);
      filter.connect(this.ctx.destination);
    }
    this.ctx.resume();
    this.elapsedBeforePause = fromSec;
    this.startedAt = performance.now();
    this.playing = true;
    this.bar = Math.floor(fromSec / this.barDuration());
    this.nextBarTime = this.ctx.currentTime + 0.06;
    this.startCrackle();
    this.schedule();
    this.armEndTimer();
  }

  barDuration() { return (60 / this.config.bpm) * 4; }

  armEndTimer() {
    clearTimeout(this.endTimer);
    const remaining = (this.duration - this.currentTime) * 1000;
    this.endTimer = setTimeout(() => { this.stop(); this.onEnded && this.onEnded(); }, Math.max(0, remaining));
  }

  pause() {
    if (!this.playing) return;
    this.elapsedBeforePause = this.currentTime;
    this.playing = false;
    clearInterval(this.schedulerTimer);
    clearTimeout(this.endTimer);
    if (this.ctx) this.ctx.suspend();
  }

  resume() {
    if (this.playing || !this.ctx) return;
    this.ctx.resume();
    this.startedAt = performance.now();
    this.playing = true;
    this.nextBarTime = this.ctx.currentTime + 0.06;
    this.schedule();
    this.armEndTimer();
  }

  stop() {
    this.playing = false;
    clearInterval(this.schedulerTimer);
    clearTimeout(this.endTimer);
    if (this.crackleSource) { try { this.crackleSource.stop(); } catch (e) {} this.crackleSource = null; }
    if (this.ctx) this.ctx.close().catch(() => {});
    this.ctx = null;
  }

  startCrackle() {
    const len = this.ctx.sampleRate * 2;
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * 0.012;
      if (Math.random() < 0.0006) data[i] += (Math.random() * 2 - 1) * 0.25;
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;
    const gain = this.ctx.createGain();
    gain.gain.value = 0.6;
    src.connect(gain); gain.connect(this.master);
    src.start();
    this.crackleSource = src;
  }

  schedule() {
    clearInterval(this.schedulerTimer);
    const tick = () => {
      if (!this.playing) return;
      while (this.nextBarTime < this.ctx.currentTime + 0.35) {
        this.playBar(this.bar, this.nextBarTime);
        this.nextBarTime += this.barDuration();
        this.bar++;
      }
    };
    tick();
    this.schedulerTimer = setInterval(tick, 120);
  }

  playBar(bar, time) {
    const { chords, bass, bpm } = this.config;
    const chord = chords[bar % chords.length];
    const beat = 60 / bpm;

    // Acorde suave (teclas)
    chord.forEach(freq => {
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.value = freq;
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0, time);
      gain.gain.linearRampToValueAtTime(0.055, time + 0.4);
      gain.gain.setValueAtTime(0.055, time + beat * 3.4);
      gain.gain.linearRampToValueAtTime(0, time + beat * 4);
      osc.connect(gain); gain.connect(this.master);
      osc.start(time); osc.stop(time + beat * 4 + 0.1);
    });

    // Baixo
    const bassOsc = this.ctx.createOscillator();
    bassOsc.type = 'sine';
    bassOsc.frequency.value = bass[bar % bass.length];
    const bassGain = this.ctx.createGain();
    bassGain.gain.setValueAtTime(0.16, time);
    bassGain.gain.exponentialRampToValueAtTime(0.001, time + beat * 3.8);
    bassOsc.connect(bassGain); bassGain.connect(this.master);
    bassOsc.start(time); bassOsc.stop(time + beat * 4);

    // Bumbo nos tempos 1 e 3, chimbal nos contratempos
    [0, 2].forEach(b => {
      const kick = this.ctx.createOscillator();
      kick.type = 'sine';
      kick.frequency.setValueAtTime(120, time + b * beat);
      kick.frequency.exponentialRampToValueAtTime(45, time + b * beat + 0.12);
      const kg = this.ctx.createGain();
      kg.gain.setValueAtTime(0.5, time + b * beat);
      kg.gain.exponentialRampToValueAtTime(0.001, time + b * beat + 0.16);
      kick.connect(kg); kg.connect(this.master);
      kick.start(time + b * beat); kick.stop(time + b * beat + 0.2);
    });
    [0.5, 1.5, 2.5, 3.5].forEach(b => {
      const len = this.ctx.sampleRate * 0.04;
      const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const hat = this.ctx.createBufferSource();
      hat.buffer = buffer;
      const hp = this.ctx.createBiquadFilter();
      hp.type = 'highpass'; hp.frequency.value = 7000;
      const hg = this.ctx.createGain();
      hg.gain.value = 0.08;
      hat.connect(hp); hp.connect(hg); hg.connect(this.master);
      hat.start(time + b * beat);
    });
  }
}

/* =========================================================================
   4. ESTADO E ELEMENTOS
   ========================================================================= */
const $ = id => document.getElementById(id);

const state = {
  tracks: [],
  sessions: [],
  coverURLs: new Map(),
  audioURLs: new Map(),
  selectedMinutes: 25,
  session: null,        // { endsAt, remainingMs, paused, collectedIds, queue, startedAt, plannedMinutes }
  player: null,         // { track, kind: 'file'|'demo', audio?, procedural?, mode: 'session'|'free' }
  detailTrackId: null
};

function coverURL(track) {
  if (track.coverUrl) return track.coverUrl;
  if (!track.coverBlob) return '';
  if (!state.coverURLs.has(track.id)) {
    state.coverURLs.set(track.id, URL.createObjectURL(track.coverBlob));
  }
  return state.coverURLs.get(track.id);
}

function fmtTime(sec) {
  sec = Math.max(0, Math.floor(sec || 0));
  return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
}

let toastTimer = null;
function toast(message, ms = 3400) {
  const el = $('toast');
  el.textContent = message;
  el.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.add('hidden'), ms);
}

/* =========================================================================
   5. RENDERIZAÇÃO: CAIXA, ESTANTE, STATS
   ========================================================================= */
const crateTracks = () => state.tracks.filter(t => !t.collectedAt);
const shelfTracks = () => state.tracks.filter(t => t.collectedAt)
  .sort((a, b) => new Date(a.collectedAt) - new Date(b.collectedAt));

function renderStats() {
  const shelf = shelfTracks();
  $('stat-records').textContent = shelf.length;
  const cds = shelf.filter(t => t.format === 'cd').length;
  $('stat-records').parentElement.title =
    `${shelf.length - cds} vinil(is) e ${cds} CD(s) na coleção`;
  const focusedSec = state.sessions.reduce((sum, s) => sum + (s.focusedSeconds || 0), 0);
  $('stat-minutes').textContent = Math.round(focusedSec / 60);
  $('stat-sessions').textContent = state.sessions.filter(s => s.completed).length;
}

function renderCrate() {
  const list = $('crate-list');
  const crate = crateTracks();
  list.innerHTML = '';
  if (!crate.length) {
    list.innerHTML = '<div class="empty-note">Caixa vazia! Adicione faixas pra próxima sessão. 🎧</div>';
    return;
  }
  crate.forEach(track => {
    const item = document.createElement('div');
    item.className = 'crate-item' + (state.player && state.player.track.id === track.id ? ' playing' : '');
    item.innerHTML = `
      <img class="crate-cover" src="${coverURL(track)}" alt="">
      <div class="crate-info">
        <div class="crate-name">${escapeHtml(track.name)}</div>
        <div class="crate-artist">${escapeHtml(track.artist || 'Artista desconhecido')}${track.source === 'demo' ? ' · demo' : ''}</div>
      </div>
      <button class="px-btn small" data-play="${track.id}" title="Ouvir fora da sessão">▶</button>
      <button class="px-btn small danger" data-del="${track.id}" title="Remover da caixa">✕</button>
    `;
    list.appendChild(item);
  });
  list.querySelectorAll('[data-play]').forEach(btn =>
    btn.addEventListener('click', () => freePlay(btn.dataset.play)));
  list.querySelectorAll('[data-del]').forEach(btn =>
    btn.addEventListener('click', () => deleteTrack(btn.dataset.del)));
}

function shelfDecor(kind) {
  const el = document.createElement('div');
  el.className = 'decor decor-' + kind;
  el.setAttribute('aria-hidden', 'true');
  if (kind === 'plant') {
    el.innerHTML = '<span class="leaf l1"></span><span class="leaf l2"></span>' +
      '<span class="leaf l3"></span><span class="leaf l4"></span><span class="pot"></span>';
  } else if (kind === 'clock') {
    el.innerHTML = '<span class="clock-face"><span class="hand h"></span><span class="hand m"></span></span>';
  } else if (kind === 'books') {
    el.innerHTML = '<span class="book b1"></span><span class="book b2"></span><span class="book b3"></span>';
  } else if (kind === 'lamp') {
    el.innerHTML = '<span class="lamp-shade"></span><span class="lamp-stem"></span><span class="lamp-base"></span>';
  }
  return el;
}

function renderShelf(newTrackId = null) {
  const shelf = $('shelf');
  const records = shelfTracks();
  $('shelf-count').textContent = records.length ? `${records.length} disco${records.length > 1 ? 's' : ''}` : '';
  shelf.innerHTML = '';

  // Quantos discos cabem por prateleira, conforme a largura da estante
  const width = shelf.clientWidth || 1000;
  const capacity = Math.max(4, Math.floor((width - 90) / 108));
  const rowCount = Math.max(3, Math.ceil(records.length / capacity));

  for (let row = 0; row < rowCount; row++) {
    const rowEl = document.createElement('div');
    rowEl.className = 'shelf-row';
    const inRow = records.slice(row * capacity, (row + 1) * capacity);

    inRow.forEach(track => {
      const el = document.createElement('div');
      el.className = 'record' + (track.format === 'cd' ? ' cd' : '') + (track.id === newTrackId ? ' new' : '');
      el.title = `${track.name} — ${track.artist || ''}`;
      const lean = ((hashCode(track.id) % 5) - 2) * 0.55;
      el.style.setProperty('--lean', lean + 'deg');
      el.innerHTML = `<img src="${coverURL(track)}" alt="Capa de ${escapeHtml(track.name)}">
        <span class="record-name">${escapeHtml(track.name)}</span>`;
      el.addEventListener('click', () => openRecordDetail(track.id));
      rowEl.appendChild(el);
    });

    if (row === 0 && !records.length) {
      const note = document.createElement('div');
      note.className = 'shelf-empty-note';
      note.textContent = 'A estante está vazia… por enquanto. Conquiste o primeiro disco no pomodoro!';
      rowEl.appendChild(note);
    }

    const plank = document.createElement('div');
    plank.className = 'plank';
    rowEl.appendChild(plank);
    shelf.appendChild(rowEl);
  }
}

let shelfResizeTimer = null;
window.addEventListener('resize', () => {
  clearTimeout(shelfResizeTimer);
  shelfResizeTimer = setTimeout(() => {
    if (!$('view-shelf').classList.contains('hidden')) renderShelf();
  }, 200);
});

function escapeHtml(str) {
  return String(str || '').replace(/[&<>"']/g, c =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function renderAll(newTrackId = null) {
  renderStats();
  renderCrate();
  renderShelf(newTrackId);
}


/* =========================================================================
   5b. YOUTUBE MUSIC — importar por link e tocar pelo player oficial
   ========================================================================= */
let ytPlayer = null;
let ytState = -1;
let ytApiPromise = null;

function loadYouTubeApi() {
  if (ytApiPromise) return ytApiPromise;
  ytApiPromise = new Promise((resolve, reject) => {
    if (window.YT && window.YT.Player) { resolve(); return; }
    const prev = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => { if (prev) prev(); resolve(); };
    const tag = document.createElement('script');
    tag.src = 'https://www.youtube.com/iframe_api';
    tag.onerror = () => reject(new Error('sem rede pro YouTube'));
    document.head.appendChild(tag);
    setTimeout(() => reject(new Error('YouTube demorou pra responder')), 15000);
  });
  return ytApiPromise;
}

async function ensureYtPlayer() {
  await loadYouTubeApi();
  if (ytPlayer) return ytPlayer;
  await new Promise(resolve => {
    ytPlayer = new YT.Player('yt-host', {
      width: '200', height: '113',
      playerVars: { autoplay: 0, controls: 0, disablekb: 1, modestbranding: 1, rel: 0 },
      events: {
        onReady: () => resolve(),
        onStateChange: e => {
          ytState = e.data;
          if (e.data === YT.PlayerState.ENDED &&
              state.player && state.player.kind === 'youtube') {
            handleTrackEnded();
          }
        },
        onError: e => {
          if (!state.player || state.player.kind !== 'youtube') return;
          const name = state.player.track.name;
          toast(`"${name}" bloqueia o player embutido do YouTube, pulando…`);
          if (state.session && state.player.mode === 'session') {
            state.player = null;
            playNextInQueue();
          } else {
            stopPlayer();
          }
        }
      }
    });
  });
  return ytPlayer;
}

function parseYouTubeLink(link) {
  try {
    const url = new URL(link.trim());
    const list = url.searchParams.get('list');
    let video = url.searchParams.get('v');
    if (!video && url.hostname.includes('youtu.be')) {
      video = url.pathname.slice(1) || null;
    }
    if (!video && url.pathname.startsWith('/shorts/')) {
      video = url.pathname.split('/')[2] || null;
    }
    return { list, video };
  } catch {
    return { list: null, video: null };
  }
}

async function playlistVideoIds(listId) {
  const player = await ensureYtPlayer();
  player.cuePlaylist({ list: listId, listType: 'playlist', index: 0 });
  for (let i = 0; i < 40; i++) {
    await new Promise(r => setTimeout(r, 300));
    const ids = player.getPlaylist && player.getPlaylist();
    if (ids && ids.length) return ids;
  }
  throw new Error('não consegui ler essa playlist (privada?)');
}

async function youtubeMetadata(videoId) {
  const res = await fetch(
    'https://www.youtube.com/oembed?format=json&url=' +
    encodeURIComponent('https://www.youtube.com/watch?v=' + videoId));
  if (!res.ok) throw new Error('oEmbed ' + res.status);
  const data = await res.json();
  return {
    name: data.title || videoId,
    artist: (data.author_name || '').replace(/ - Topic$/, ''),
    coverUrl: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`
  };
}

async function importYouTubeIds(ids, collect = false, onProgress = null, format = 'vinyl') {
  const byVideo = new Map(state.tracks.filter(t => t.videoId).map(t => [t.videoId, t]));
  let added = 0, skipped = 0, failed = 0;
  const synced = [];
  for (const id of ids) {
    const existing = byVideo.get(id);
    if (existing) {
      skipped++;
      if (collect && !existing.collectedAt) {
        existing.collectedAt = new Date().toISOString();
        existing.format = format;
        await dbPut('tracks', existing);
      }
      if (collect) synced.push(existing);
      continue;
    }
    try {
      const meta = await youtubeMetadata(id);
      const track = {
        id: 'yt-' + id,
        name: meta.name,
        artist: meta.artist,
        source: 'youtube',
        videoId: id,
        coverUrl: meta.coverUrl,
        coverBlob: null,
        audioBlob: null,
        collectedAt: collect ? new Date().toISOString() : null,
        format: collect ? format : null,
        playCount: collect ? 1 : 0,
        addedAt: new Date().toISOString()
      };
      await dbPut('tracks', track);
      state.tracks.push(track);
      byVideo.set(id, track);
      added++;
      if (collect) synced.push(track);
      if (onProgress) onProgress(added);
    } catch { failed++; }
  }
  return { added, skipped, failed, synced };
}

async function importYouTubeLink() {
  const input = $('input-yt-link');
  const { list, video } = parseYouTubeLink(input.value);
  if (!list && !video) {
    toast('Esse link não parece do YouTube Music. Cola o link da playlist ou da música.');
    return;
  }
  const btn = $('btn-import-yt');
  btn.disabled = true;
  btn.textContent = 'Importando…';
  try {
    const ids = list ? await playlistVideoIds(list) : [video];
    const { added, skipped, failed } = await importYouTubeIds(ids, false,
      n => { btn.textContent = `Importando ${n}/${ids.length}…`; });
    renderAll();
    input.value = '';
    toast(`💿 ${added} faixa(s) na caixa` +
      (skipped ? `, ${skipped} já estavam` : '') +
      (failed ? `, ${failed} não deu pra ler` : '') + '.');
  } catch (err) {
    toast('Não consegui importar: ' + err.message);
  } finally {
    btn.disabled = false;
    btn.textContent = 'Importar';
  }
}

/* =========================================================================
   5c. DIÁRIO DA SESSÃO — anotar o que ouviu e sincronizar com a estante
   ========================================================================= */
async function saveSessionNote() {
  const record = state.sessions.find(s => s.id === state.lastSessionId);
  const note = $('input-session-note').value.trim();
  if (!record || !note) { toast('Escreve o que você ouviu primeiro.'); return; }
  const btn = $('btn-save-note');
  btn.disabled = true;
  btn.textContent = 'Sincronizando…';
  try {
    const urls = note.match(/https?:\/\/[^\s]+/g) || [];
    const lines = note.split('\n').map(l => l.trim())
      .filter(l => l && !/^https?:\/\//.test(l));
    const heard = [];

    for (const url of urls) {
      const { list, video } = parseYouTubeLink(url);
      if (!list && !video) continue;
      const ids = list ? await playlistVideoIds(list) : [video];
      const { synced } = await importYouTubeIds(ids, true, null, formatForMinutes(record.plannedMinutes));
      heard.push(...synced.map(t => t.id));
    }

    for (const line of lines) {
      const [left, ...rest] = line.split(' - ');
      const artist = rest.length ? left.trim() : '';
      const name = rest.length ? rest.join(' - ').trim() : line;
      const dupe = state.tracks.find(t =>
        t.name.toLowerCase() === name.toLowerCase() &&
        (t.artist || '').toLowerCase() === artist.toLowerCase());
      if (dupe) {
        if (!dupe.collectedAt) {
          dupe.collectedAt = new Date().toISOString();
          dupe.format = formatForMinutes(record.plannedMinutes);
          await dbPut('tracks', dupe);
        }
        heard.push(dupe.id);
        continue;
      }
      const track = {
        id: uid(),
        name,
        artist,
        source: 'manual',
        format: formatForMinutes(record.plannedMinutes),
        coverBlob: await generateCoverBlob(name),
        audioBlob: null,
        collectedAt: new Date().toISOString(),
        playCount: 1,
        addedAt: new Date().toISOString()
      };
      await dbPut('tracks', track);
      state.tracks.push(track);
      heard.push(track.id);
    }

    record.note = note;
    record.heardIds = [...new Set([...(record.heardIds || []), ...heard])];
    record.collectedIds = [...new Set([...record.collectedIds, ...heard])];
    await dbPut('sessions', record);
    renderAll();
    btn.textContent = 'Salvo e sincronizado ✓';
    toast(`📓 Diário salvo: ${heard.length} disco(s) sincronizado(s) na estante.`);
  } catch (err) {
    toast('Não consegui sincronizar: ' + err.message);
    btn.disabled = false;
    btn.textContent = 'Salvar no diário e sincronizar';
  }
}

function renderDiary() {
  const list = $('diary-list');
  const sessions = [...state.sessions].reverse();
  if (!sessions.length) {
    list.innerHTML = '<div class="empty-note">Nenhuma sessão ainda. A primeira página do diário te espera.</div>';
    return;
  }
  list.innerHTML = sessions.map(s => {
    const when = new Date(s.startedAt).toLocaleString('pt-BR',
      { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
    const mins = Math.floor(s.focusedSeconds / 60);
    const discs = (s.collectedIds || []).length;
    return `<div class="diary-entry">
      <div class="diary-when">${when} · ${mins}min de foco${s.completed ? ' · sessão completa' : ''}</div>
      ${s.note ? `<div class="diary-note">${escapeHtml(s.note)}</div>` : ''}
      <div class="diary-meta">💿 ${discs} disco(s) nessa sessão</div>
    </div>`;
  }).join('');
}

/* =========================================================================
   6. PLAYER (arquivo do usuário, demo procedural ou YouTube)
   ========================================================================= */
function stopPlayer() {
  if (!state.player) return;
  if (state.player.kind === 'file' && state.player.audio) {
    state.player.audio.pause();
    state.player.audio.removeAttribute('src');
  }
  if (state.player.kind === 'demo' && state.player.procedural) {
    state.player.procedural.stop();
  }
  if (state.player.kind === 'youtube' && ytPlayer) {
    try { ytPlayer.stopVideo(); } catch {}
  }
  state.player = null;
  updateNowPlaying();
  renderCrate();
}

function playTrack(track, mode) {
  stopPlayer();
  const player = { track, mode, kind: track.source };

  if (player.kind === 'youtube') {
    ensureYtPlayer()
      .then(p => { if (state.player === player) p.loadVideoById(track.videoId); })
      .catch(() => toast('Não consegui carregar o player do YouTube.'));
  } else if (player.kind === 'demo') {
    const config = DEMO_TRACKS.find(d => d.demoId === track.demoId);
    player.procedural = new ProceduralPlayer(config, () => handleTrackEnded());
    player.procedural.start(0);
  } else {
    if (!state.audioURLs.has(track.id)) {
      state.audioURLs.set(track.id, URL.createObjectURL(track.audioBlob));
    }
    player.audio = new Audio(state.audioURLs.get(track.id));
    player.audio.addEventListener('ended', () => handleTrackEnded());
    player.audio.play().catch(() => toast('O navegador bloqueou o áudio. Clique em iniciar de novo.'));
  }

  state.player = player;
  updateNowPlaying();
  renderCrate();
}

function playerTimes() {
  const p = state.player;
  if (!p) return { current: 0, duration: 0 };
  if (p.kind === 'demo') return { current: p.procedural.currentTime, duration: p.procedural.duration };
  if (p.kind === 'youtube') {
    try {
      return { current: ytPlayer.getCurrentTime() || 0, duration: ytPlayer.getDuration() || 0 };
    } catch { return { current: 0, duration: 0 }; }
  }
  return { current: p.audio.currentTime || 0, duration: p.audio.duration || 0 };
}

function playerIsPlaying() {
  const p = state.player;
  if (!p) return false;
  if (p.kind === 'demo') return p.procedural.playing;
  if (p.kind === 'youtube') return ytState === 1;
  return !p.audio.paused;
}

function pausePlayer() {
  const p = state.player;
  if (!p) return;
  if (p.kind === 'demo') p.procedural.pause();
  else if (p.kind === 'youtube') { try { ytPlayer.pauseVideo(); } catch {} }
  else p.audio.pause();
}

function resumePlayer() {
  const p = state.player;
  if (!p) return;
  if (p.kind === 'demo') p.procedural.resume();
  else if (p.kind === 'youtube') { try { ytPlayer.playVideo(); } catch {} }
  else p.audio.play().catch(() => {});
}

function updateNowPlaying() {
  const p = state.player;
  if (!p) {
    $('np-label').textContent = 'Nenhum disco no toca-discos';
    $('np-title').textContent = 'Adicione faixas à caixa e inicie uma sessão';
    $('np-cover').removeAttribute('src');
    $('np-progress').style.width = '0%';
    $('np-time').textContent = '0:00 / 0:00';
    return;
  }
  $('np-label').textContent = p.mode === 'session' ? '▶ Tocando na sessão — vale disco!' : '▶ Ouvindo livre';
  $('np-title').textContent = `${p.track.name}${p.track.artist ? ' · ' + p.track.artist : ''}`;
  $('np-cover').src = coverURL(p.track);
}

function tickNowPlaying() {
  if (!state.player) return;
  const { current, duration } = playerTimes();
  $('np-progress').style.width = duration ? `${Math.min(100, (current / duration) * 100)}%` : '0%';
  $('np-time').textContent = `${fmtTime(current)} / ${fmtTime(duration)}`;
}

async function handleTrackEnded() {
  const p = state.player;
  if (!p) return;
  const track = p.track;
  const wasSession = p.mode === 'session' && state.session && !state.session.paused;
  state.player = null;

  track.playCount = (track.playCount || 0) + 1;

  if (wasSession && !track.collectedAt) {
    track.collectedAt = new Date().toISOString();
    track.format = state.session.format || 'vinyl';
    state.session.collectedIds.push(track.id);
    await dbPut('tracks', track);
    renderAll(track.id);
    toast(`${track.format === 'cd' ? '📀' : '💿'} Novo ${formatName(track.format)} na estante: ${track.name}!`);
  } else {
    await dbPut('tracks', track);
    renderAll();
  }

  if (state.session && wasSession) {
    playNextInQueue();
  } else {
    updateNowPlaying();
  }
}

function freePlay(trackId) {
  if (state.session) { toast('Sessão rolando! Encerre pra ouvir livre.'); return; }
  const track = state.tracks.find(t => t.id === trackId);
  if (track) playTrack(track, 'free');
}

async function deleteTrack(trackId) {
  const track = state.tracks.find(t => t.id === trackId);
  if (!track) return;
  if (!confirm(`Remover "${track.name}" da Discoteca?`)) return;
  if (state.player && state.player.track.id === trackId) stopPlayer();
  await dbDelete('tracks', trackId);
  state.tracks = state.tracks.filter(t => t.id !== trackId);
  renderAll();
  toast('Faixa removida.');
}

/* =========================================================================
   7. SESSÃO DE FOCO (Pomodoro)
   ========================================================================= */
function setSessionUI(running) {
  $('btn-start-session').classList.toggle('hidden', running);
  $('view-nav').classList.toggle('hidden', running);
  $('btn-pause-session').classList.toggle('hidden', !running);
  $('btn-skip-track').classList.toggle('hidden', !running);
  $('btn-end-session').classList.toggle('hidden', !running);
  document.querySelectorAll('.preset').forEach(b => b.disabled = running);
  $('custom-minutes').disabled = running;
  $('timer-display').classList.toggle('running', running);
}

function formatForMinutes(minutes) {
  return minutes >= 25 ? 'vinyl' : 'cd';
}
function formatName(format) {
  return format === 'cd' ? 'CD' : 'disco de vinil';
}

function startSession() {
  const crate = crateTracks();
  if (!crate.length) {
    toast('A caixa está vazia! Adicione uma faixa antes de focar. 📦');
    return;
  }
  stopPlayer();
  const minutes = state.selectedMinutes;
  state.session = {
    plannedMinutes: minutes,
    format: formatForMinutes(minutes),
    startedAt: Date.now(),
    endsAt: Date.now() + minutes * 60000,
    remainingMs: minutes * 60000,
    paused: false,
    collectedIds: [],
    queue: crate.map(t => t.id)
  };
  setSessionUI(true);
  $('session-hint').innerHTML = state.session.format === 'cd'
    ? 'Sessão curta: cada faixa que terminar vira <strong>CD</strong> na estante. Sessão de 25min ou mais rende vinil.'
    : 'Foco! Cada faixa que terminar vira <strong>disco de vinil</strong>. Pular devolve a faixa pra caixa.';
  playNextInQueue();
  tickTimer();
}

function playNextInQueue() {
  const session = state.session;
  if (!session) return;
  while (session.queue.length) {
    const nextId = session.queue.shift();
    const track = state.tracks.find(t => t.id === nextId && !t.collectedAt);
    if (track) { playTrack(track, 'session'); return; }
  }
  updateNowPlaying();
  $('np-label').textContent = 'Caixa vazia';
  $('np-title').textContent = 'Todas as faixas viraram disco. Silêncio até o fim da sessão…';
  toast('💿 Caixa zerada! Todos os discos conquistados nesta sessão.');
}

function pauseSession() {
  const session = state.session;
  if (!session) return;
  if (session.paused) {
    session.paused = false;
    session.endsAt = Date.now() + session.remainingMs;
    resumePlayer();
    $('btn-pause-session').textContent = '⏸ Pausar';
  } else {
    session.paused = true;
    session.remainingMs = Math.max(0, session.endsAt - Date.now());
    pausePlayer();
    $('btn-pause-session').textContent = '▶ Retomar';
  }
}

function skipTrack() {
  if (!state.session || !state.player) return;
  const name = state.player.track.name;
  stopPlayer();
  toast(`⏭ "${name}" voltou pra caixa sem virar disco.`);
  playNextInQueue();
}

async function finishSession(completed) {
  const session = state.session;
  if (!session) return;
  const remainingMs = session.paused ? session.remainingMs : Math.max(0, session.endsAt - Date.now());
  const focusedSeconds = Math.round(session.plannedMinutes * 60 - remainingMs / 1000);
  stopPlayer();
  state.session = null;
  setSessionUI(false);
  $('btn-pause-session').textContent = '⏸ Pausar';
  $('session-hint').innerHTML = 'Regra da casa: só vira disco a faixa que tocar <strong>até o fim</strong> durante a sessão.';
  updateTimerDisplay(state.selectedMinutes * 60);

  const record = {
    id: uid(),
    startedAt: new Date(session.startedAt).toISOString(),
    plannedMinutes: session.plannedMinutes,
    focusedSeconds: Math.max(0, focusedSeconds),
    completed,
    collectedIds: session.collectedIds
  };
  await dbPut('sessions', record);
  state.sessions.push(record);
  renderAll();
  showSummary(record);
}

function showSummary(record) {
  state.lastSessionId = record.id;
  $('input-session-note').value = record.note || '';
  const saveBtn = $('btn-save-note');
  saveBtn.disabled = false;
  saveBtn.textContent = 'Salvar no diário e sincronizar';
  $('summary-title').textContent = record.completed ? 'Sessão concluída! 💿' : 'Sessão encerrada';
  const collected = record.collectedIds
    .map(id => state.tracks.find(t => t.id === id))
    .filter(Boolean);
  const mins = Math.floor(record.focusedSeconds / 60);
  const secs = record.focusedSeconds % 60;
  let html = `<p>Você focou por <strong>${mins}min ${String(secs).padStart(2, '0')}s</strong>.</p>`;
  if (collected.length) {
    html += `<p>Discos conquistados nesta sessão:</p><div class="summary-records">` +
      collected.map(t => `<figure><img src="${coverURL(t)}" alt=""><figcaption>${escapeHtml(t.name)}</figcaption></figure>`).join('') +
      `</div>`;
  } else {
    html += `<p>Nenhum disco desta vez — a faixa precisa tocar até o fim. Na próxima vai! 💪</p>`;
  }
  $('summary-body').innerHTML = html;
  $('modal-summary').classList.remove('hidden');
}

function updateTimerDisplay(totalSeconds) {
  $('timer-display').textContent =
    `${String(Math.floor(totalSeconds / 60)).padStart(2, '0')}:${String(Math.floor(totalSeconds % 60)).padStart(2, '0')}`;
}

function tickTimer() {
  const session = state.session;
  if (!session) return;
  const remainingMs = session.paused ? session.remainingMs : session.endsAt - Date.now();
  if (remainingMs <= 0) {
    updateTimerDisplay(0);
    finishSession(true);
    return;
  }
  updateTimerDisplay(Math.ceil(remainingMs / 1000));
}

/* =========================================================================
   8. PALCO PIXEL ART — toca-discos visto de cima, luz amarela de casa antiga
   ========================================================================= */
const stage = $('stage');
const sctx = stage.getContext('2d');
sctx.imageSmoothingEnabled = false;
// Cena desenhada em metade da resolução e ampliada em blocos: pixel de verdade
const stageOff = document.createElement('canvas');
stageOff.width = 128;
stageOff.height = 80;
const offCtx = stageOff.getContext('2d');
offCtx.imageSmoothingEnabled = false;

let vinylAngle = 0;
let lastFrame = performance.now();
const coverImageCache = new Map();

function coverImage(track) {
  if (!track) return null;
  if (!coverImageCache.has(track.id)) {
    const img = new Image();
    img.src = coverURL(track);
    coverImageCache.set(track.id, img);
  }
  const img = coverImageCache.get(track.id);
  return img.complete && img.naturalWidth ? img : null;
}

function drawSpeaker(c, x, y, w, h, pulse) {
  // Caixa de madeira simples e modesta
  c.fillStyle = '#4a2c17';
  c.fillRect(x, y, w, h);
  c.fillStyle = '#5d3a1f';
  c.fillRect(x, y, w, 5);
  c.fillRect(x, y, 4, h);
  c.strokeStyle = '#2b1a0c';
  c.lineWidth = 2;
  c.strokeRect(x + 1, y + 1, w - 2, h - 2);
  c.lineWidth = 1;
  // Tela de tecido
  c.fillStyle = '#33241a';
  c.fillRect(x + 5, y + 6, w - 10, h - 12);
  c.fillStyle = 'rgba(216,189,147,0.16)';
  for (let fy = y + 8; fy < y + h - 8; fy += 4) c.fillRect(x + 6, fy, w - 12, 1);
  // Woofer + tweeter
  const cx = x + w / 2;
  c.fillStyle = '#1c130c';
  c.beginPath(); c.arc(cx, y + h - 24, 13 + pulse * 0.5, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#2e1d11';
  c.beginPath(); c.arc(cx, y + h - 24, 8 + pulse * 0.4, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#8a5a33';
  c.beginPath(); c.arc(cx, y + h - 24, 3, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#1c130c';
  c.beginPath(); c.arc(cx, y + 18, 6, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#8a5a33';
  c.beginPath(); c.arc(cx, y + 18, 2, 0, Math.PI * 2); c.fill();
}

let lastStageDraw = 0;
function drawStage(now) {
  // 8-bit: a cena anda em quadros, não desliza
  if (now - lastStageDraw < 125) {
    requestAnimationFrame(drawStage);
    return;
  }
  lastStageDraw = now;
  const playing = playerIsPlaying();
  if (playing) vinylAngle += Math.PI / 7; // giro em passos, como sprite antigo
  const t = Math.floor(now / 250) / 4; // tempo em quartos de segundo
  const W = 320, H = 200;
  const c = offCtx;
  c.setTransform(0.4, 0, 0, 0.4, 0, 0);

  // Mesa de madeira antiga (vista de cima)
  c.fillStyle = '#4a2f1a';
  c.fillRect(0, 0, W, H);
  for (let row = 0; row < 7; row++) {
    c.fillStyle = row % 2 ? '#52341d' : '#472b16';
    c.fillRect(0, row * 30, W, 29);
    c.fillStyle = 'rgba(0,0,0,0.35)';
    c.fillRect(0, row * 30 + 29, W, 1);
    // veios da madeira
    c.fillStyle = 'rgba(0,0,0,0.13)';
    for (let i = 0; i < 5; i++) {
      const gy = row * 30 + 5 + ((hashCode('grain' + row + i) % 20));
      const gx = hashCode('grainx' + row + i) % 240;
      c.fillRect(gx, gy, 34 + (hashCode('grainw' + row + i) % 50), 1);
    }
  }

  // Caixas de som simples e modestas, uma de cada lado
  const pulse = playing ? (Math.floor(t * 4) % 2) : 0;
  drawSpeaker(c, 14, 52, 46, 96, pulse);
  drawSpeaker(c, 260, 52, 46, 96, pulse);

  const sceneFormat = (state.session && state.session.format) ||
    (state.player && state.player.track.format) || 'vinyl';
  const isCd = sceneFormat === 'cd';

  // Plinto de madeira do toca-discos (ou bandeja do CD player)
  const px = 78, py = 22, pw = 164, ph = 156;
  c.fillStyle = 'rgba(0,0,0,0.45)';
  c.fillRect(px + 5, py + 7, pw, ph);
  c.fillStyle = isCd ? '#3a3a40' : '#6b4226';
  c.fillRect(px, py, pw, ph);
  c.fillStyle = isCd ? '#4a4a52' : '#7d4f2c';
  c.fillRect(px, py, pw, 6);
  c.fillRect(px, py, 6, ph);
  c.fillStyle = 'rgba(0,0,0,0.18)';
  for (let i = 0; i < 7; i++) c.fillRect(px + 8, py + 14 + i * 21, pw - 16, 1);
  c.strokeStyle = '#2b1a0c';
  c.lineWidth = 2;
  c.strokeRect(px + 1, py + 1, pw - 2, ph - 2);
  c.lineWidth = 1;

  // Prato + vinil (de cima, limpo, só o disco)
  const vx = 152, vy = 100, vr = 64;
  c.fillStyle = isCd ? '#232328' : '#241610';
  c.beginPath(); c.arc(vx, vy, vr + 5, 0, Math.PI * 2); c.fill();
  c.fillStyle = isCd ? '#c9ccd4' : '#17100b';
  c.beginPath(); c.arc(vx, vy, vr, 0, Math.PI * 2); c.fill();
  if (isCd) {
    // reflexo arco-íris do CD girando
    const rainbow = ['rgba(255,90,90,.35)', 'rgba(255,190,80,.35)',
      'rgba(120,220,120,.35)', 'rgba(90,160,255,.35)', 'rgba(190,120,255,.35)'];
    c.save();
    c.translate(vx, vy);
    c.rotate(vinylAngle * 1.6);
    rainbow.forEach((color, i) => {
      c.fillStyle = color;
      c.beginPath();
      c.moveTo(0, 0);
      c.arc(0, 0, vr, i * 0.42, i * 0.42 + 0.3);
      c.closePath(); c.fill();
    });
    c.restore();
    c.fillStyle = 'rgba(255,255,255,.5)';
    c.beginPath(); c.arc(vx, vy, vr, 0, Math.PI * 2);
    c.arc(vx, vy, vr - 4, 0, Math.PI * 2, true); c.fill();
  }
  // Sulcos
  c.strokeStyle = isCd ? 'rgba(90,95,110,0.35)' : 'rgba(216,189,147,0.14)';
  [58, 52, 46, 40, 34].forEach(r => {
    c.beginPath(); c.arc(vx, vy, r, 0, Math.PI * 2); c.stroke();
  });
  // Brilho quente girando sobre o vinil
  c.save();
  c.translate(vx, vy);
  c.rotate(vinylAngle);
  c.fillStyle = 'rgba(255,200,120,0.13)';
  c.beginPath();
  c.moveTo(0, 0);
  c.arc(0, 0, vr, -0.5, 0.15);
  c.closePath(); c.fill();
  c.fillStyle = 'rgba(255,200,120,0.08)';
  c.beginPath();
  c.moveTo(0, 0);
  c.arc(0, 0, vr, Math.PI - 0.5, Math.PI + 0.15);
  c.closePath(); c.fill();
  c.restore();

  // Rótulo central: a capa do disco girando junto
  const labelR = isCd ? 15 : 21;
  c.save();
  c.translate(vx, vy);
  c.rotate(vinylAngle);
  c.beginPath(); c.arc(0, 0, labelR, 0, Math.PI * 2); c.clip();
  const img = state.player ? coverImage(state.player.track) : null;
  if (img) {
    c.drawImage(img, -labelR, -labelR, labelR * 2, labelR * 2);
  } else {
    c.fillStyle = '#b5502f';
    c.fillRect(-labelR, -labelR, labelR * 2, labelR * 2);
    c.fillStyle = '#f7ecd4';
    c.font = 'bold 7px monospace';
    c.textAlign = 'center';
    c.fillText('DISCO', 0, -2);
    c.fillText('TECA', 0, 7);
  }
  c.restore();
  c.strokeStyle = 'rgba(0,0,0,0.5)';
  c.beginPath(); c.arc(vx, vy, labelR, 0, Math.PI * 2); c.stroke();
  // Pino central
  c.fillStyle = isCd ? '#2b1c10' : '#d8bd93';
  c.beginPath(); c.arc(vx, vy, isCd ? 7 : 3, 0, Math.PI * 2); c.fill();
  c.fillStyle = isCd ? '#e8eaf0' : '#8a5a33';
  c.beginPath(); c.arc(vx, vy, isCd ? 3.4 : 1.4, 0, Math.PI * 2); c.fill();

  // Braço do toca-discos (CD player não tem)
  if (!isCd) {
  const { current, duration } = playerTimes();
  const progress = duration ? current / duration : 0;
  const pivotX = px + pw - 20, pivotY = py + 20;
  // Agulha pousa na borda do vinil e anda pro centro conforme a faixa toca
  let needleX, needleY, angle;
  if (state.player) {
    const grooveR = 57 - progress * 31;
    const theta = -0.82 + progress * 0.38;
    needleX = vx + Math.cos(theta) * grooveR;
    needleY = vy + Math.sin(theta) * grooveR;
    angle = Math.atan2(pivotX - needleX, needleY - pivotY);
  } else {
    angle = 0.32; // braço descansando fora do disco
    needleX = pivotX - Math.sin(angle) * 74;
    needleY = pivotY + Math.cos(angle) * 74 * 0.82;
  }
  c.fillStyle = 'rgba(0,0,0,0.35)';
  c.beginPath(); c.arc(pivotX + 2, pivotY + 3, 10, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#2b1a0c';
  c.beginPath(); c.arc(pivotX, pivotY, 10, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#8a5a33';
  c.beginPath(); c.arc(pivotX, pivotY, 6, 0, Math.PI * 2); c.fill();
  // contrapeso atrás do pivô
  const cwX = pivotX + Math.sin(angle) * 15;
  const cwY = pivotY - Math.cos(angle) * 13;
  c.strokeStyle = '#8a5a33';
  c.lineWidth = 5;
  c.beginPath();
  c.moveTo(pivotX, pivotY);
  c.lineTo(cwX, cwY);
  c.stroke();
  c.fillStyle = '#2b1a0c';
  c.beginPath(); c.arc(cwX, cwY, 7, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#4a2c17';
  c.beginPath(); c.arc(cwX - 2, cwY - 2, 3, 0, Math.PI * 2); c.fill();
  // braço
  c.strokeStyle = 'rgba(0,0,0,0.4)';
  c.lineWidth = 5;
  c.beginPath();
  c.moveTo(pivotX + 2, pivotY + 3);
  c.lineTo(needleX + 2, needleY + 3);
  c.stroke();
  c.strokeStyle = '#e8d5ae';
  c.lineWidth = 4;
  c.beginPath();
  c.moveTo(pivotX, pivotY);
  c.lineTo(needleX, needleY);
  c.stroke();
  c.lineWidth = 1;
  // Cápsula + agulha pousada no sulco
  c.save();
  c.translate(needleX, needleY);
  c.rotate(angle - 0.5);
  c.fillStyle = 'rgba(0,0,0,0.45)';
  c.fillRect(-5, -1, 19, 8);
  c.fillStyle = '#b5502f';
  c.fillRect(-7, -4, 19, 8);
  c.fillStyle = '#d96f45';
  c.fillRect(-7, -4, 19, 3);
  c.fillStyle = '#f7ecd4';
  c.fillRect(9, -3, 3, 6);
  c.restore();
  // ponta da agulha brilhando no vinil
  c.fillStyle = '#ffffff';
  c.fillRect(needleX - 1.5, needleY - 1.5, 3, 3);
  c.fillStyle = '#ffb84d';
  c.fillRect(needleX - 0.5, needleY - 0.5, 1.6, 1.6);
  }

  // Botões e luzinha do aparelho
  c.fillStyle = '#2b1a0c';
  c.beginPath(); c.arc(px + 16, py + ph - 16, 6, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#8a5a33';
  c.beginPath(); c.arc(px + 16, py + ph - 16, 3.5, 0, Math.PI * 2); c.fill();
  c.fillStyle = playing ? '#ffb84d' : '#6e5233';
  if (playing) { c.shadowColor = '#ffb84d'; c.shadowBlur = 8; }
  c.fillRect(px + 30, py + ph - 19, 5, 5);
  c.shadowBlur = 0;
  c.fillStyle = 'rgba(247,236,212,0.75)';
  c.font = 'bold 7px monospace';
  c.textAlign = 'left';
  c.fillText(isCd ? 'CD' : '33', px + 12, py + 16);

  // Xícara de café do lado, com fumacinha
  const cupX = 40, cupY = 172;
  c.fillStyle = 'rgba(0,0,0,0.35)';
  c.beginPath(); c.arc(cupX + 2, cupY + 3, 12, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#f7ecd4';
  c.beginPath(); c.arc(cupX, cupY, 12, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#4a2c17';
  c.beginPath(); c.arc(cupX, cupY, 9, 0, Math.PI * 2); c.fill();
  c.fillStyle = 'rgba(255,220,170,0.5)';
  c.beginPath(); c.arc(cupX - 3, cupY - 3, 3, 0, Math.PI * 2); c.fill();
  c.strokeStyle = '#f7ecd4';
  c.lineWidth = 3;
  c.beginPath(); c.arc(cupX + 13, cupY, 5, -1.1, 1.1); c.stroke();
  c.lineWidth = 1;
  c.fillStyle = 'rgba(247,236,212,0.55)';
  for (let i = 0; i < 3; i++) {
    const sy = cupY - 16 - ((Math.floor(t * 4) * 5 + i * 7) % 20);
    const sx = cupX - 4 + i * 4 + (Math.floor(t * 2 + i) % 2) * 3;
    c.fillRect(sx, sy, 2.5, 5);
  }

  // Luz amarela 8-bit: pontinhos de dithering, sem cobrir a cena
  const dither = (color, cell, density, inside) => {
    c.fillStyle = color;
    for (let gy = 0; gy * cell < H; gy++) {
      for (let gx = 0; gx * cell < W; gx++) {
        if ((gx + gy * 2) % density !== 0) continue;
        const x = gx * cell, y = gy * cell;
        if (inside(x + cell / 2, y + cell / 2)) c.fillRect(x, y, cell, cell);
      }
    }
  };
  const distC = (x, y) => Math.hypot(x - 160, (y - 96) * 1.25);
  const foraDoDisco = (x, y) => Math.hypot(x - 152, y - 100) > 68;
  if (playing) {
    dither('#d8a860', 2.5, 3, (x, y) => distC(x, y) < 80 && foraDoDisco(x, y));
    dither('#b57f3a', 2.5, 6, (x, y) => distC(x, y) >= 80 && distC(x, y) < 126 && foraDoDisco(x, y));
  } else {
    dither('#a8743f', 2.5, 6, (x, y) => distC(x, y) < 100 && foraDoDisco(x, y));
  }
  dither('#170e07', 2.5, 2, (x, y) => distC(x, y) > 172);
  dither('#170e07', 2.5, 4, (x, y) => distC(x, y) > 146 && distC(x, y) <= 172);

  // Poeirinha dançando na luz
  c.fillStyle = '#ffd98a';
  for (let i = 0; i < 16; i++) {
    const dx = (hashCode('dust' + i) % W + Math.round(Math.sin(t + i) * 2) * 5 + W) % W;
    const dy = (hashCode('dusty' + i) % H + Math.round(Math.cos(t + i * 2) * 2) * 5 + H) % H;
    if ((Math.floor(t * 2) + i) % 3 !== 0) c.fillRect(dx, dy, 2.5, 2.5);
  }

  c.setTransform(1, 0, 0, 1, 0, 0);
  sctx.imageSmoothingEnabled = false;
  sctx.drawImage(stageOff, 0, 0, 320, 200);

  requestAnimationFrame(drawStage);
}

/* =========================================================================
   8b. TELAS — pomodoro é só o toca-discos; a estante vem depois
   ========================================================================= */
function showView(name) {
  $('view-turntable').classList.toggle('hidden', name !== 'turntable');
  $('view-shelf').classList.toggle('hidden', name !== 'shelf');
  $('nav-turntable').classList.toggle('active', name === 'turntable');
  $('nav-shelf').classList.toggle('active', name === 'shelf');
  window.scrollTo({ top: 0, behavior: 'smooth' });
}
$('nav-turntable').addEventListener('click', () => showView('turntable'));
$('nav-shelf').addEventListener('click', () => showView('shelf'));
$('nav-crate').addEventListener('click', () => $('modal-crate').classList.remove('hidden'));
$('btn-import-yt').addEventListener('click', importYouTubeLink);
$('btn-save-note').addEventListener('click', saveSessionNote);
$('nav-diary').addEventListener('click', () => { renderDiary(); $('modal-diary').classList.remove('hidden'); });
$('input-yt-link').addEventListener('keydown', e => { if (e.key === 'Enter') importYouTubeLink(); });
$('btn-summary-shelf').addEventListener('click', () => {
  $('modal-summary').classList.add('hidden');
  showView('shelf');
});

/* =========================================================================
   9. MODAIS E FORMULÁRIOS
   ========================================================================= */
function openRecordDetail(trackId) {
  const track = state.tracks.find(t => t.id === trackId);
  if (!track) return;
  state.detailTrackId = trackId;
  $('record-title').textContent = track.name;
  $('record-cover').src = coverURL(track);
  $('record-artist').textContent = track.artist || 'Artista desconhecido';
  $('record-collected').textContent = track.collectedAt
    ? `💿 Conquistado em ${new Date(track.collectedAt).toLocaleDateString('pt-BR')} focando`
    : '📦 Ainda na caixa, esperando uma sessão';
  $('record-plays').textContent = `▶ Tocou até o fim ${track.playCount || 0} vez${(track.playCount || 0) === 1 ? '' : 'es'}`;
  $('modal-record').classList.remove('hidden');
}

document.querySelectorAll('[data-close]').forEach(btn => {
  btn.addEventListener('click', () => $(btn.dataset.close).classList.add('hidden'));
});
document.querySelectorAll('.overlay').forEach(overlay => {
  overlay.addEventListener('click', e => {
    if (e.target === overlay) overlay.classList.add('hidden');
  });
});

$('btn-add-track').addEventListener('click', () => {
  $('modal-add').classList.remove('hidden');
  $('input-name').focus();
});

$('input-cover').addEventListener('change', e => {
  const file = e.target.files[0];
  const preview = $('cover-preview');
  if (file) {
    preview.src = URL.createObjectURL(file);
    preview.classList.remove('hidden');
  } else {
    preview.classList.add('hidden');
  }
});

$('input-audio').addEventListener('change', e => {
  const file = e.target.files[0];
  if (file && !$('input-name').value.trim()) {
    $('input-name').value = file.name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ');
  }
});

$('form-add-track').addEventListener('submit', async e => {
  e.preventDefault();
  const name = $('input-name').value.trim();
  const artist = $('input-artist').value.trim();
  const audioFile = $('input-audio').files[0];
  const coverFile = $('input-cover').files[0];
  if (!name || !audioFile) return;

  const track = {
    id: uid(),
    name,
    artist,
    source: 'file',
    audioBlob: audioFile,
    coverBlob: coverFile || await generateCoverBlob(name),
    collectedAt: null,
    playCount: 0,
    addedAt: new Date().toISOString()
  };
  await dbPut('tracks', track);
  state.tracks.push(track);
  renderAll();
  e.target.reset();
  $('cover-preview').classList.add('hidden');
  $('modal-add').classList.add('hidden');
  toast(`📦 "${name}" entrou na caixa!`);
});

$('btn-play-record').addEventListener('click', () => {
  $('modal-record').classList.add('hidden');
  if (state.detailTrackId) freePlay(state.detailTrackId);
});

$('btn-delete-record').addEventListener('click', async () => {
  $('modal-record').classList.add('hidden');
  if (state.detailTrackId) await deleteTrack(state.detailTrackId);
});

$('btn-rename-record').addEventListener('click', async () => {
  const track = state.tracks.find(t => t.id === state.detailTrackId);
  if (!track) return;
  const name = prompt('Novo nome do disco:', track.name);
  if (!name || !name.trim()) return;
  track.name = name.trim();
  await dbPut('tracks', track);
  renderAll();
  openRecordDetail(track.id);
});

/* =========================================================================
   10. CONTROLES DE SESSÃO
   ========================================================================= */
document.querySelectorAll('.preset').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.preset').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    state.selectedMinutes = Number(btn.dataset.minutes);
    $('custom-minutes').value = '';
    if (!state.session) updateTimerDisplay(state.selectedMinutes * 60);
  });
});

$('custom-minutes').addEventListener('change', e => {
  const value = Math.max(1, Math.min(240, Number(e.target.value) || 25));
  state.selectedMinutes = value;
  document.querySelectorAll('.preset').forEach(b => b.classList.remove('active'));
  if (!state.session) updateTimerDisplay(value * 60);
});

$('btn-start-session').addEventListener('click', startSession);
$('btn-pause-session').addEventListener('click', pauseSession);
$('btn-skip-track').addEventListener('click', skipTrack);
$('btn-end-session').addEventListener('click', () => finishSession(false));

setInterval(() => { tickTimer(); tickNowPlaying(); }, 250);

/* =========================================================================
   11. INICIALIZAÇÃO
   ========================================================================= */
async function seedDemoTracks() {
  for (const demo of DEMO_TRACKS) {
    const track = {
      id: uid(),
      name: demo.name,
      artist: demo.artist,
      source: 'demo',
      demoId: demo.demoId,
      audioBlob: null,
      coverBlob: await generateCoverBlob(demo.name),
      collectedAt: null,
      playCount: 0,
      addedAt: new Date().toISOString()
    };
    await dbPut('tracks', track);
    state.tracks.push(track);
  }
}

(async function init() {
  state.tracks = await dbGetAll('tracks');
  state.sessions = await dbGetAll('sessions');
  if (!state.tracks.length) {
    await seedDemoTracks();
    toast('💿 Bem-vindo à Discoteca! 3 faixas demo na caixa pra primeira sessão.', 5200);
  }
  renderAll();
  updateTimerDisplay(state.selectedMinutes * 60);
  requestAnimationFrame(drawStage);
})();
