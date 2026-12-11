const cv = document.getElementById('c');
const g = cv.getContext('2d', { alpha: false });
const W = 900, H = 500, L = 50, T = 50, R = 850, B = 450, BR = 10;

// HiDPI / Retina scaling — fixes jagged cue stick and ball edges on mobile
(function scaleCanvasForDPR() {
  const dpr = Math.min(window.devicePixelRatio || 1, 3);
  cv.width  = W * dpr;
  cv.height = H * dpr;
  cv.style.width  = '100%';
  cv.style.height = 'auto';
  g.scale(dpr, dpr);
  g.imageSmoothingEnabled = true;
  g.imageSmoothingQuality = 'high';
})();
const TABLE_CENTER_Y = H / 2;
const HEAD_STRING = L + (R - L) / 4;
const FOOT_SPOT = L + (R - L) * 3 / 4;
const GAME_MODES = Object.freeze({ eightBall: '8ball', nineBall: '9ball' });
let POCKETS = [[L, T, 22], [450, T - 4, 20], [R, T, 22], [L, B, 22], [450, B + 4, 20], [R, B, 22]];
let TABLE_POLYGON = [[L, T], [R, T], [R, B], [L, B]];
const TABLE_SHAPE_IDS = new Set(['classic', 'octagon-table', 'hexagon-table', 'pentagon-table', 'v-table', 'l-table']);
const BALL_BALL_RESTITUTION = 0.94;
const CUSHION_RESTITUTION = 0.8;
const ROLLING_DECELERATION = 0.14;
const PHYSICS_STEP = 1 / 60;
const MAX_FRAME_DELTA = 0.25;
const TURN_DURATION = 30;
const COL = ['', '#f2c230', '#2b5fc4', '#d6382f', '#6b3fa0', '#f08a24', '#2e9b5a', '#8b2a2a', '#161616'];
const NINE_BALL_COLORS = ['', '#f2c230', '#2b5fc4', '#d6382f', '#6b3fa0', '#f08a24', '#2e9b5a', '#8b2a2a', '#161616', '#c78312'];
const WHITE = '#f7f5ee';
const cuePalettes = {
  wood:    { main: '#d9b27a', dark: '#5b3a1e', glow: 'rgba(195,144,63,0.32)' },
  black:   { main: '#f3f6ff', dark: '#23262b', glow: 'rgba(113,118,130,0.28)' },
  gold:    { main: '#f3d27b', dark: '#795f18', glow: 'rgba(221,180,85,0.32)' },
  neon:    { main: '#16d69a', dark: '#0d7b60', glow: 'rgba(22,214,154,0.32)' },
  chrome:  { main: '#e8edf5', dark: '#6a7080', glow: 'rgba(180,190,210,0.35)' },
  crimson: { main: '#e84040', dark: '#6b0f0f', glow: 'rgba(220,50,50,0.32)' },
  carbon: { main: '#c4d2d6', dark: '#25343a', glow: 'rgba(130,190,200,0.28)' },
  ivory: { main: '#fff2d6', dark: '#88795e', glow: 'rgba(255,230,180,0.28)' },
  obsidian: { main: '#9fa9c1', dark: '#171a25', glow: 'rgba(135,145,180,0.34)' },
  bamboo: { main: '#c7dc8e', dark: '#40552b', glow: 'rgba(165,210,105,0.28)' },
  phantom: { main: '#d8e6ff', dark: '#6b7896', glow: 'rgba(160,205,255,0.45)' },
  inferno: { main: '#ff9b59', dark: '#742716', glow: 'rgba(255,100,45,0.42)' },
  ghost: { main: '#b5fff0', dark: '#366c68', glow: 'rgba(95,255,220,0.48)' },
  'legend-cue': { main: '#ffe69a', dark: '#7c5c20', glow: 'rgba(255,210,90,0.5)' }
};
const feltPalettes = {
  green:   { top:'#2a7a4a', center:'#1e6038', bottom:'#163d24', cushionTop:'#1a5c34', cushionCenter:'#144a28', cushionBottom:'#0e3319' },
  blue:    { top:'#1a4a8a', center:'#133670', bottom:'#0c2450', cushionTop:'#122e6a', cushionCenter:'#0d2254', cushionBottom:'#081840' },
  burgundy:{ top:'#7a1a2e', center:'#5e1222', bottom:'#3e0c18', cushionTop:'#5e1222', cushionCenter:'#4a0e1c', cushionBottom:'#360a14' },
  slate:   { top:'#3a4a5a', center:'#2c3a48', bottom:'#1e2a36', cushionTop:'#2c3a48', cushionCenter:'#222e3a', cushionBottom:'#18242e' },
  sand:    { top:'#8a7040', center:'#6e5830', bottom:'#4e3e20', cushionTop:'#6e5830', cushionCenter:'#5a4828', cushionBottom:'#40341c' },
  midnight: { top:'#26304f', center:'#182139', bottom:'#0d1226', cushionTop:'#202944', cushionCenter:'#141d35', cushionBottom:'#0a1024' },
  crimson: { top:'#9b2039', center:'#70172e', bottom:'#45101f', cushionTop:'#761b32', cushionCenter:'#5e1429', cushionBottom:'#3a0c1a' },
  'obsidian-felt': { top:'#343741', center:'#242731', bottom:'#11131a', cushionTop:'#292c36', cushionCenter:'#1c1f29', cushionBottom:'#0c0e14' },
  galaxy: { top:'#493176', center:'#2b2050', bottom:'#16162e', cushionTop:'#392660', cushionCenter:'#251b46', cushionBottom:'#11132a' }
};
const playerNames = ['Player One', 'Player 2'];
const playerAvatars = ['marlow', 'rook'];
let groupBallNumbers = [null, null];
let balls, cue, state, turn, groups, aim, pocketed, msg, winner, ptr = { x: HEAD_STRING, y: TABLE_CENTER_Y };
let selectedCue = 'wood';
let last = null, acc = 0;
let lastOnlineStateAt = 0;
let lastOnlineTurnSecond = 0;
let aimPointerId = null, placePointerId = null, powerPointerId = null, powerPointerActive = false;
let aimHandleActive = false;
let aimPointerStartAim = 0, aimPointerStartAngle = null, aimPointerSensitivity = 0.45;
let powerPullStart = null, powerStartingValue = 50, powerPullAxis = null;
let botMode = false, botMascot = 'marlow', botDifficulty = 'medium', botTimer = null, botSafetyTimer = null;
let botTurnToken = 0;
let botMatchTableShape = 'classic';
let onlineMode = false;
let onlineRole = null;
let onlineLocalPlayer = 0;
let remoteStateReceivedAt = 0;
let remoteStateInterval = 1000 / 20;
let view3d = false;
let selectedFelt = 'green';
let selectedTableShape = 'classic';
let activeTableShape = 'classic';
let onlineSelectedTableShape = 'classic';
let onlineTableVoteActive = false;
let onlineTableVoteDeadline = 0;
let onlineTableVotes = [null, null];
let onlineLocalTableVote = null;
let onlineTableVoteTimer = null;
let selectedBallSkin = 'classic';
let turnRemaining = TURN_DURATION;
let strikePoint = { x: 0, y: 0 };
let shotSideSpin = 0, shotFollowSpin = 0;
let gameZoom = 1;
let foulFlashTimer = null;
let firstHit = null, eightBallReadyAtShot = false;
let gameMode = GAME_MODES.eightBall;
let shotTargetBall = null, railContactAfterFirstHit = false;
let nineBallBreak = false, ballsRailContactedAfterFirstHit = new Set();
let pushOutAvailable = false, pushOutArmed = false, pushOutShot = false, pushOutChoicePending = false;
let breakBallsCrossedHeadString = new Set(), threeBallChoicePending = false;
let extraShots = 0; // 2-shot rule: opponent gets 2 shots after a foul
let localFoulBonus = 0;
let foulCounts = [0, 0];
let audioContext = null, masterGain = null, musicBus = null, effectsBus = null;
let musicTimer = null, musicEnabled = false, musicStarting = false, sfxEnabled = true, lastMenuSound = 0;
let loungeMeasureIndex = 0;
let tableColors = {};
const pocketedToasts = []; // { n, x, y, born }
const cueTrailSamples = [];
const lastSoundAt = new Map();
const recentPhysicalSounds = [];
let lastImpactSoundAt = 0;
let lastRollingSampleAt = 0;
const audioSettings = { master: 0.75, music: 0.18, effects: 0.55 };

function canActOnCurrentTurn() {
  if (botMode && turn === 1) return false;
  if (!onlineMode) return true;
  return onlineRole === 'host' ? turn === 0 : onlineRole === 'guest' && turn === 1;
}

function tableGeometry(shape = activeTableShape) {
  const polygons = {
    classic: [[L, T], [R, T], [R, B], [L, B]],
    'octagon-table': [[L + 95, T], [R - 95, T], [R, T + 95], [R, B - 95], [R - 95, B], [L + 95, B], [L, B - 95], [L, T + 95]],
    'hexagon-table': [[L + 140, T], [R - 140, T], [R, TABLE_CENTER_Y], [R - 140, B], [L + 140, B], [L, TABLE_CENTER_Y]],
    'pentagon-table': [[L + 120, T], [R - 120, T], [R, B - 90], [TABLE_CENTER_Y, B], [L, B - 90]],
    'v-table': [[L, T], [R, T], [R, B - 90], [450, B], [L, B - 90]],
    'l-table': [[L, T], [R, T], [R, T + 210], [L + 240, T + 210], [L + 240, B], [L, B]]
  };
  const polygon = polygons[TABLE_SHAPE_IDS.has(shape) ? shape : 'classic'];
  let pockets;
  if (shape === 'classic') {
    pockets = [[L, T, 22], [450, T - 4, 20], [R, T, 22], [L, B, 22], [450, B + 4, 20], [R, B, 22]];
  } else if (shape === 'octagon-table') {
    pockets = polygon.map(([x, y]) => [x, y, 20]);
  } else if (shape === 'hexagon-table' || shape === 'pentagon-table' || shape === 'l-table') {
    pockets = polygon.map(([x, y]) => [x, y, 21]);
  } else {
    pockets = [[L, T, 20], [450, T, 20], [R, T, 20], [R, B - 90, 20], [450, B, 22], [L, B - 90, 20]];
  }
  return { polygon, pockets };
}

function polygonArea(polygon) {
  return polygon.reduce((area, point, index) => {
    const next = polygon[(index + 1) % polygon.length];
    return area + point[0] * next[1] - next[0] * point[1];
  }, 0) / 2;
}

function pointInPolygon(x, y, polygon = TABLE_POLYGON) {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const [xi, yi] = polygon[i];
    const [xj, yj] = polygon[j];
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

function configureTableShape(shape) {
  activeTableShape = TABLE_SHAPE_IDS.has(shape) ? shape : 'classic';
  const geometry = tableGeometry();
  TABLE_POLYGON = geometry.polygon;
  POCKETS = geometry.pockets;
}

function tableContainsBall(x, y) {
  if (!pointInPolygon(x, y)) return false;
  for (let i = 0; i < TABLE_POLYGON.length; i++) {
    const [x1, y1] = TABLE_POLYGON[i];
    const [x2, y2] = TABLE_POLYGON[(i + 1) % TABLE_POLYGON.length];
    const dx = x2 - x1;
    const dy = y2 - y1;
    const lengthSquared = dx * dx + dy * dy;
    const projection = Math.max(0, Math.min(1, ((x - x1) * dx + (y - y1) * dy) / lengthSquared));
    if (Math.hypot(x - (x1 + projection * dx), y - (y1 + projection * dy)) < BR) return false;
  }
  return true;
}

function collideWithTable(ball) {
  const ccw = polygonArea(TABLE_POLYGON) > 0;
  for (let i = 0; i < TABLE_POLYGON.length; i++) {
    const [x1, y1] = TABLE_POLYGON[i];
    const [x2, y2] = TABLE_POLYGON[(i + 1) % TABLE_POLYGON.length];
    const edgeX = x2 - x1;
    const edgeY = y2 - y1;
    const edgeLength = Math.hypot(edgeX, edgeY);
    const inwardX = ccw ? -edgeY / edgeLength : edgeY / edgeLength;
    const inwardY = ccw ? edgeX / edgeLength : -edgeX / edgeLength;
    const projection = Math.max(0, Math.min(1, ((ball.x - x1) * edgeX + (ball.y - y1) * edgeY) / (edgeLength * edgeLength)));
    const nearestX = x1 + projection * edgeX;
    const nearestY = y1 + projection * edgeY;
    const distance = Math.hypot(ball.x - nearestX, ball.y - nearestY);
    const signedDistance = (ball.x - nearestX) * inwardX + (ball.y - nearestY) * inwardY;
    if (distance >= BR || signedDistance >= BR) continue;
    if (POCKETS.some(([x, y, radius]) => Math.hypot(ball.x - x, ball.y - y) < radius)) continue;
    if (firstHit !== null) {
      railContactAfterFirstHit = true;
      if (ball !== cue) ballsRailContactedAfterFirstHit.add(ball.n);
    }
    const normalSpeed = ball.vx * inwardX + ball.vy * inwardY;
    if (Math.abs(normalSpeed) > 0.6) requestSound('cushion', Math.min(1.3, Math.abs(normalSpeed) / 11));
    ball.x += inwardX * (BR - signedDistance);
    ball.y += inwardY * (BR - signedDistance);
    if (normalSpeed < 0) {
      ball.vx -= (1 + CUSHION_RESTITUTION) * normalSpeed * inwardX;
      ball.vy -= (1 + CUSHION_RESTITUTION) * normalSpeed * inwardY;
    }
    if (ball === cue) {
      ball.vx += inwardY * shotSideSpin * 0.04;
      ball.vy -= inwardX * shotSideSpin * 0.04;
      shotSideSpin *= 0.75;
    }
  }
}

function tracePolygon(context, polygon) {
  context.beginPath();
  context.moveTo(polygon[0][0], polygon[0][1]);
  for (let i = 1; i < polygon.length; i++) context.lineTo(polygon[i][0], polygon[i][1]);
  context.closePath();
}

function insetPolygon(polygon, scale) {
  const center = polygon.reduce((sum, point) => [sum[0] + point[0] / polygon.length, sum[1] + point[1] / polygon.length], [0, 0]);
  return polygon.map(([x, y]) => [center[0] + (x - center[0]) * scale, center[1] + (y - center[1]) * scale]);
}

function grp(n) {
  if (n > 0 && n < 8) return 'solid';
  if (n > 8 && n < 16) return 'stripes'; // match CSS data-group="stripes"
  return 'eight';
}

function normalizeGameMode(mode) {
  return mode === GAME_MODES.nineBall ? GAME_MODES.nineBall : GAME_MODES.eightBall;
}

function lowestBallOnTable() {
  return balls.reduce((lowest, ball) => (
    ball.on && ball.n > 0 ? Math.min(lowest, ball.n) : lowest
  ), Infinity);
}

function updateGameModeLabels() {
  const isNineBall = gameMode === GAME_MODES.nineBall;
  document.getElementById('lobby-mode-name').textContent = isNineBall ? '9-Ball Pool' : '8-Ball Pool';
  document.getElementById('lobby-rule-mode').textContent = isNineBall ? '◆ 9-ball · lowest ball first' : '♧ Classic 8-ball';
  document.getElementById('lobby-rule-foul').textContent = isNineBall ? '⚑ Fouls = ball in hand' : '⚑ Fouls = 2 shots';
  document.getElementById('lobby-rule-end').textContent = isNineBall ? 'Legal 9 wins · push-out after break' : '8 Scratch = loss';
  const modeHint = document.getElementById('game-mode-hint');
  if (modeHint) {
    modeHint.textContent = isNineBall
      ? '9-Ball: hit the lowest ball first; any ball can drop. A break must pocket or send 3 balls past the head string. After a legal break you may push out; after a short break, your opponent may accept or return it. Fouls give ball-in-hand; pocket the 9 legally to win.'
      : '8-Ball: clear your group, then legally pocket the 8-ball to win.';
  }
}

function updateAvatarDisplays() {
  const avatars = {
    profile: playerAvatars[0],
    'room-host': playerAvatars[0],
    'player-0': playerAvatars[0],
    'player-1': playerAvatars[1],
    'result-0': playerAvatars[0],
    'result-1': playerAvatars[1]
  };
  document.querySelectorAll('[data-avatar-display]').forEach((element) => {
    element.innerHTML = window.FeltoraMascots.render(avatars[element.dataset.avatarDisplay]);
  });
  document.querySelectorAll('[data-avatar]').forEach((button) => {
    const selected = button.dataset.avatar === playerAvatars[0];
    const artEl = button.querySelector('.avatar-choice-art'); if (artEl) artEl.innerHTML = window.FeltoraMascots.render(button.dataset.avatar);
    button.classList.toggle('active', selected);
    button.setAttribute('aria-pressed', String(selected));
  });
  document.querySelectorAll('[data-bot]').forEach((button) => {
    const botArtEl = button.querySelector('.bot-avatar-art'); if (botArtEl) botArtEl.innerHTML = window.FeltoraMascots.render(button.dataset.bot);
    const selected = button.dataset.bot === botMascot;
    button.classList.toggle('active', selected);
    button.setAttribute('aria-pressed', String(selected));
  });
  const selectedMascot = window.FeltoraMascots.resolve(playerAvatars[0]);
  const username = window.FeltoraAuth && window.FeltoraAuth.currentUser();
  const account = username && window.FeltoraAuth.getAccount(username);
  document.getElementById('profile-mascot-title').textContent =
    (account && (account.customTitle || account.title)) || `${selectedMascot.name} · ${selectedMascot.title}`;
}

function setCueStyle(style, syncProfile = false) {
  if (syncProfile && window.FeltoraStore && !window.FeltoraStore.owns('cues', style)) {
    if (window.FeltoraPhone) window.FeltoraPhone.openApp('store');
    return;
  }
  selectedCue = style;
  const palette = cuePalettes[style] || cuePalettes.wood;
  document.documentElement.style.setProperty('--cue-main', palette.main);
  document.documentElement.style.setProperty('--cue-dark', palette.dark);
  document.documentElement.style.setProperty('--cue-glow', palette.glow);
  document.querySelectorAll('[data-cue]').forEach((b) => {
    const selected = b.dataset.cue === style;
    b.classList.toggle('active', selected);
    b.setAttribute('aria-pressed', String(selected));
  });
  if (syncProfile && window.FeltoraAuth && window.FeltoraAuth.currentUser()) window.FeltoraAuth.update({ cue: style });
  try { localStorage.setItem('feltora-cue', style); } catch {}
}

function setFelt(felt, syncProfile = false) {
  if (syncProfile && window.FeltoraStore && !window.FeltoraStore.owns('felts', felt)) {
    if (window.FeltoraPhone) window.FeltoraPhone.openApp('store');
    return;
  }
  selectedFelt = felt;
  const p = feltPalettes[felt] || feltPalettes.green;
  const r = document.documentElement;
  r.style.setProperty('--felt-top',        p.top);
  r.style.setProperty('--felt-center',     p.center);
  r.style.setProperty('--felt-bottom',     p.bottom);
  r.style.setProperty('--cushion-top',     p.cushionTop);
  r.style.setProperty('--cushion-center',  p.cushionCenter);
  r.style.setProperty('--cushion-bottom',  p.cushionBottom);
  updateTableColors();
  document.querySelectorAll('[data-felt]').forEach((b) => {
    const selected = b.dataset.felt === felt;
    b.classList.toggle('active', selected);
    b.setAttribute('aria-pressed', String(selected));
  });
  if (syncProfile && window.FeltoraAuth && window.FeltoraAuth.currentUser()) window.FeltoraAuth.update({ felt });
  try { localStorage.setItem('feltora-felt', felt); } catch {}
}

function setBallSkin(skin, syncProfile = false) {
  if (syncProfile && window.FeltoraStore && !window.FeltoraStore.owns('balls', skin)) {
    if (window.FeltoraPhone) window.FeltoraPhone.openApp('store');
    return;
  }
  selectedBallSkin = skin || 'classic';
  if (syncProfile && window.FeltoraAuth && window.FeltoraAuth.currentUser()) {
    window.FeltoraAuth.update({ ballSkin: selectedBallSkin });
  }
  try { localStorage.setItem('feltora-ball-skin', selectedBallSkin); } catch {}
}

function setTableShape(shape, syncProfile = false) {
  if (!TABLE_SHAPE_IDS.has(shape)) return false;
  if (syncProfile && window.FeltoraStore && !window.FeltoraStore.owns('tables', shape)) {
    if (window.FeltoraPhone) window.FeltoraPhone.openApp('store');
    return false;
  }
  selectedTableShape = shape;
  if (syncProfile && window.FeltoraAuth && window.FeltoraAuth.currentUser()) {
    window.FeltoraAuth.update({ tableShape: shape });
  }
  try { localStorage.setItem('feltora-table-shape', shape); } catch {}
  return true;
}

function toggle3D() {
  view3d = !view3d;
  const shell = document.querySelector('.table-shell');
  const btn   = document.getElementById('toggle-3d');
  if (view3d) {
    shell.style.transition = 'transform 0.55s cubic-bezier(0.34,1.56,0.64,1), box-shadow 0.55s ease, filter 0.55s ease';
    shell.style.transform  = 'perspective(1000px) rotateX(28deg) rotateY(-2deg) scale(1.04)';
    shell.style.boxShadow  = '0 40px 80px rgba(0,0,0,0.75), 0 20px 40px rgba(0,0,0,0.5), 0 0 0 2px rgba(245,200,66,0.3)';
    shell.style.filter     = 'drop-shadow(0 20px 28px rgba(0,0,0,0.55))';
    shell.style.borderRadius = '14px';
  } else {
    shell.style.transition = 'transform 0.4s cubic-bezier(0.22,1,0.36,1), box-shadow 0.4s ease, filter 0.4s ease';
    shell.style.transform  = '';
    shell.style.boxShadow  = '';
    shell.style.filter     = '';
    shell.style.borderRadius = '';
  }
  shell.classList.toggle('view-3d', view3d);
  btn.setAttribute('aria-pressed', String(view3d));
  btn.classList.toggle('active', view3d);
}

function updateTableColors() {
  const styles = getComputedStyle(document.documentElement);
  for (const name of [
    '--wood-highlight', '--wood-upper', '--wood-center', '--wood-lower', '--wood-shadow',
    '--cushion-top', '--cushion-center', '--cushion-bottom',
    '--felt-top', '--felt-center', '--felt-bottom'
  ]) {
    tableColors[name] = styles.getPropertyValue(name).trim();
  }
  // map new token names to legacy canvas keys
  tableColors['--accent-2'] = styles.getPropertyValue('--gold').trim();
  tableColors['--accent-3'] = styles.getPropertyValue('--gold').trim();
}

function saveAudioSettings() {
  try {
    localStorage.setItem('feltora-audio', JSON.stringify({
      ...audioSettings,
      muted: document.getElementById('master-mute').checked
    }));
  } catch (error) {
    console.warn('Audio settings could not be saved.', error);
  }
}

function updateAudioMix() {
  if (!audioContext || !masterGain) return;
  const now = audioContext.currentTime;
  masterGain.gain.setTargetAtTime(
    document.getElementById('master-mute').checked ? 0 : audioSettings.master,
    now,
    0.035
  );
  if (musicBus) musicBus.gain.setTargetAtTime(audioSettings.music, now, 0.035);
  if (effectsBus) effectsBus.gain.setTargetAtTime(audioSettings.effects, now, 0.025);
}

async function ensureAudio() {
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextClass) return false;
  audioContext ||= new AudioContextClass();
  if (!masterGain) {
    masterGain = audioContext.createGain();
    musicBus = audioContext.createGain();
    effectsBus = audioContext.createGain();
    musicBus.connect(masterGain);
    effectsBus.connect(masterGain);
    masterGain.connect(audioContext.destination);
    updateAudioMix();
  }
  await audioContext.resume();
  return true;
}

function playPluck(frequency, startAt, volume, destination, duration = 1.4) {
  if (!audioContext || !destination) return;
  const partials = [
    { ratio: 1, level: 1 },
    { ratio: 2.01, level: 0.22 },
    { ratio: 3.98, level: 0.055 }
  ];
  for (const partial of partials) {
    const oscillator = audioContext.createOscillator();
    const envelope = audioContext.createGain();
    const filter = audioContext.createBiquadFilter();
    oscillator.type = 'sine';
    oscillator.frequency.setValueAtTime(frequency * partial.ratio, startAt);
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(2200, startAt);
    envelope.gain.setValueAtTime(0.0001, startAt);
    envelope.gain.exponentialRampToValueAtTime(Math.max(0.0002, volume * partial.level), startAt + 0.012);
    envelope.gain.exponentialRampToValueAtTime(0.0001, startAt + duration);
    oscillator.connect(filter);
    filter.connect(envelope);
    envelope.connect(destination);
    oscillator.start(startAt);
    oscillator.stop(startAt + duration + 0.03);
    oscillator.addEventListener('ended', () => {
      oscillator.disconnect();
      filter.disconnect();
      envelope.disconnect();
    }, { once: true });
  }
}

function playNoiseBurst(startAt, duration, volume, filterFrequency, destination) {
  if (!audioContext || !destination) return;
  const frameCount = Math.ceil(audioContext.sampleRate * duration);
  const buffer = audioContext.createBuffer(1, frameCount, audioContext.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < frameCount; i++) data[i] = Math.random() * 2 - 1;
  const source = audioContext.createBufferSource();
  const filter = audioContext.createBiquadFilter();
  const envelope = audioContext.createGain();
  source.buffer = buffer;
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(filterFrequency, startAt);
  envelope.gain.setValueAtTime(volume, startAt);
  envelope.gain.exponentialRampToValueAtTime(0.0001, startAt + duration);
  source.connect(filter);
  filter.connect(envelope);
  envelope.connect(destination);
  source.start(startAt);
  source.stop(startAt + duration);
  source.addEventListener('ended', () => {
    source.disconnect();
    filter.disconnect();
    envelope.disconnect();
  }, { once: true });
}

async function playGameSound(kind, strength = 1) {
  if (!sfxEnabled || document.getElementById('master-mute').checked) return;
  const timestamp = performance.now();
  const limits = { collision: 95, cushion: 95, pocket: 110, rolling: 165, menu: 85, notification: 250 };
  if (limits[kind] && timestamp - (lastSoundAt.get(kind) || 0) < limits[kind]) return;
  if ((kind === 'collision' || kind === 'cushion') && timestamp - lastImpactSoundAt < 55) return;
  const physicalSound = ['cue', 'collision', 'cushion', 'pocket', 'rolling'].includes(kind);
  while (recentPhysicalSounds.length && timestamp - recentPhysicalSounds[0] > 140) recentPhysicalSounds.shift();
  if (physicalSound && ['collision', 'cushion', 'rolling'].includes(kind) && recentPhysicalSounds.length >= 3) return;
  if (physicalSound) recentPhysicalSounds.push(timestamp);
  if (kind === 'collision' || kind === 'cushion') lastImpactSoundAt = timestamp;
  lastSoundAt.set(kind, timestamp);
  if (!await ensureAudio() || !effectsBus) return;
  const now = audioContext.currentTime;
  const level = Math.max(0.12, Math.min(1.3, strength));

  if (kind === 'cue') {
    playNoiseBurst(now, 0.045, (0.035 + 0.13 * level), 1800, effectsBus);
    playPluck(76 + level * 34, now, 0.035 + 0.075 * level, effectsBus, 0.14);
  } else if (kind === 'collision') {
    playNoiseBurst(now, 0.025, 0.012 + 0.045 * level, 3200, effectsBus);
    playPluck(390 + Math.random() * 170, now, 0.02 + 0.055 * level, effectsBus, 0.09);
  } else if (kind === 'cushion') {
    playNoiseBurst(now, 0.045, 0.018 + 0.05 * level, 1700, effectsBus);
    playPluck(155 + level * 85, now, 0.025 + 0.04 * level, effectsBus, 0.11);
  } else if (kind === 'pocket') {
    playNoiseBurst(now, 0.12, 0.035 + 0.04 * level, 720, effectsBus);
    playPluck(78, now, 0.035 + 0.035 * level, effectsBus, 0.2);
  } else if (kind === 'rolling') {
    playNoiseBurst(now, 0.105, 0.008 + 0.018 * level, 520, effectsBus);
  } else if (kind === 'menu') {
    playPluck(740, now, 0.035, effectsBus, 0.24);
  } else if (kind === 'notification') {
    playPluck(880, now, 0.075, effectsBus, 0.32);
    playPluck(1174.66, now + 0.09, 0.11, effectsBus, 0.28);
  } else if (kind === 'victory') {
    [523.25, 659.25, 783.99].forEach((note, index) => {
      playPluck(note, now + index * 0.13, 0.11, effectsBus, 0.7);
    });
  } else if (kind === 'defeat') {
    [392, 311.13, 233.08].forEach((note, index) => {
      playPluck(note, now + index * 0.16, 0.085, effectsBus, 0.65);
    });
  }
}

function reportAudioFailure(error) {
  console.error('The audio engine could not play sound.', error);
  setMusicButtons('Audio unavailable', false);
}

function requestSound(kind, strength = 1) {
  void playGameSound(kind, strength).catch(reportAudioFailure);
}

function scheduleLoungeMeasure() {
  if (!musicEnabled || !audioContext || !musicBus) return;
  const chords = [
    [196, 246.94, 293.66, 369.99],
    [174.61, 220, 261.63, 329.63],
    [130.81, 196, 246.94, 293.66],
    [146.83, 220, 261.63, 329.63]
  ];
  const chord = chords[loungeMeasureIndex % chords.length];
  loungeMeasureIndex += 1;
  const start = audioContext.currentTime + 0.04;
  playPluck(chord[0] / 2, start, 0.038, musicBus, 1.5);
  chord.forEach((note, index) => {
    playPluck(note, start + index * 0.42, 0.035, musicBus, 1.2);
  });
}

async function startLoungeMusic() {
  if (musicEnabled || musicStarting || document.getElementById('master-mute').checked) return;
  musicStarting = true;
  if (!await ensureAudio()) {
    musicStarting = false;
    setMusicButtons('Lounge unavailable', false);
    return;
  }
  musicBus.gain.setTargetAtTime(audioSettings.music, audioContext.currentTime, 0.04);
  musicEnabled = true;
  musicStarting = false;
  scheduleLoungeMeasure();
  musicTimer = window.setInterval(scheduleLoungeMeasure, 2400);
  setMusicButtons('Lounge: On', true);
}

function stopLoungeMusic() {
  musicEnabled = false;
  window.clearInterval(musicTimer);
  musicTimer = null;
  if (audioContext && musicBus) musicBus.gain.setTargetAtTime(0, audioContext.currentTime, 0.04);
  setMusicButtons('Lounge: Off', false);
}

function setMusicButtons(label, enabled) {
  document.querySelectorAll('[data-music-toggle]').forEach((button) => {
    button.textContent = label;
    button.setAttribute('aria-pressed', String(enabled));
  });
}

function applyTheme(theme) {
  const next = theme === 'light' ? 'light' : 'dark';
  document.documentElement.setAttribute('data-theme', next);
  document.body.dataset.theme = next;
  updateTableColors();
  try {
    localStorage.setItem('pool-theme', next);
  } catch (error) {
    console.warn('Theme preference could not be saved.', error);
  }
  const toggle = document.getElementById('theme-toggle');
  toggle.textContent = next === 'dark' ? 'Light' : 'Dark';
  document.documentElement.style.setProperty('color-scheme', next === 'dark' ? 'dark' : 'light');
}

function clearBotTimers() {
  window.clearTimeout(botTimer);
  window.clearTimeout(botSafetyTimer);
  botTimer = null;
  botSafetyTimer = null;
  botTurnToken++;
}

function showScreen(screenName) {
  if (screenName !== 'game') {
    clearBotTimers();
    if (state === 'bot') state = 'aim';
  }
  document.getElementById('auth-screen').classList.toggle('active', screenName === 'auth');
  document.getElementById('lobby-screen').classList.toggle('active', screenName === 'lobby');
  document.getElementById('game-screen').classList.toggle('active', screenName === 'game');
  document.getElementById('results-screen').classList.toggle('active', screenName === 'results');
  document.getElementById('community-screen').classList.toggle('active', screenName === 'community');
  if (screenName === 'game' || screenName === 'lobby') {
    setTimeout(() => typeof startTutorial === 'function' && startTutorial(false), 900);
  }
  const fab = document.getElementById('game-phone-fab');
  if (fab) fab.style.display = screenName === 'game' ? 'flex' : 'none';
  const nav = document.getElementById('lobby-bottom-nav');
  if (nav) nav.hidden = screenName !== 'lobby' && screenName !== 'community';
}

function updatePlayerDisplay() {
  for (let i = 0; i < 2; i++) {
    const card = document.getElementById('player-card-' + i);
    const tag = card.querySelector('.player-tag');
    card.querySelector('.player-title').textContent = playerNames[i];
    const group = document.getElementById('group-' + i);
    const groupPill = document.getElementById('group-pill-' + i);
    const groupRemaining = document.getElementById('group-remaining-' + i);
    const ballRack = document.getElementById('player-ball-rack-' + i);
    const resultGroup = document.getElementById('result-group-' + i);
    const isNineBall = gameMode === GAME_MODES.nineBall;
    const remainingBalls = isNineBall
      ? balls.filter((ball) => ball.on && ball.n > 0).sort((a, b) => a.n - b.n)
      : groups[i]
      ? balls.filter((ball) => ball.on && grp(ball.n) === groups[i]).sort((a, b) => a.n - b.n)
      : [];
    const remaining = remainingBalls.length;
    const target = isNineBall ? lowestBallOnTable() : null;
    const label = isNineBall
      ? (Number.isFinite(target) ? `Target ${target}` : '9-Ball')
      : groups[i] ? (groups[i] === 'solid' ? 'Solids' : 'Stripes') : 'Open';
    group.textContent = label;
    groupRemaining.textContent = isNineBall ? `${remaining} left` : groups[i] ? `${remaining} left` : '';
    groupRemaining.hidden = !isNineBall && !groups[i];
    groupPill.setAttribute(
      'aria-label',
      isNineBall
        ? `${label}, ${remaining} ${remaining === 1 ? 'ball' : 'balls'} remaining`
        : groups[i] ? `${label}, ${remaining} ${remaining === 1 ? 'ball' : 'balls'} remaining` : 'Group not assigned'
    );
    ballRack.replaceChildren();
    ballRack.setAttribute(
      'aria-label',
      isNineBall
        ? `${label}: ${remainingBalls.map((ball) => ball.n).join(', ') || 'no balls remaining'}`
        : groups[i] ? `${label}: ${remainingBalls.map((ball) => ball.n).join(', ') || 'no balls remaining'}` : 'No group assigned yet'
    );
    for (const ball of isNineBall || groups[i] ? remainingBalls : []) {
      const marker = document.createElement('span');
      marker.className = `rack-ball${!isNineBall && ball.n > 8 ? ' stripe' : ''}`;
      marker.dataset.number = String(ball.n);
      marker.style.setProperty('--ball-color', isNineBall
        ? NINE_BALL_COLORS[ball.n]
        : COL[ball.n > 8 ? ball.n - 8 : ball.n]);
      marker.textContent = isNineBall ? '' : String(ball.n);
      marker.setAttribute('aria-hidden', 'true');
      ballRack.append(marker);
    }
    resultGroup.textContent = isNineBall ? '9-Ball' : label;
    card.classList.toggle('active', state !== 'over' && turn === i);
    tag.textContent = state === 'bot' && turn === i
      ? 'Choosing a shot'
      : state === 'rolling' && turn === i
      ? 'Shot in motion'
      : state === 'place' && turn === i
        ? extraShots > 0 ? `Cue in hand · ${extraShots} shots` : 'Cue ball in hand'
        : turn === i
          ? extraShots > 0
            ? `${extraShots} shot${extraShots > 1 ? 's' : ''} · ${displayedTurnSeconds()}s`
            : `Playing now · ${displayedTurnSeconds()}s`
          : 'Up next';
  }
  updateTurnTimerRing();
}

function displayedTurnSeconds() {
  return Math.max(1, Math.ceil(turnRemaining));
}

function updateTurnTimerRing() {
  const progress = Math.max(0, Math.min(1, turnRemaining / TURN_DURATION));
  for (let i = 0; i < 2; i++) {
    const card = document.getElementById('player-card-' + i);
    const ring = card.querySelector('.turn-timer-ring');
    const circle = ring && ring.querySelector('circle');
    if (!circle) continue;
    const active = state !== 'over' && turn === i;
    circle.style.strokeDashoffset = String((1 - progress) * 120);
    ring.classList.toggle('timer-critical', active && turnRemaining <= 5);
  }
}

function updateStatusText() {
  const status = document.getElementById('status');
  let text = msg || '';
  if (state === 'over') {
    text = `${playerNames[winner]} wins. ${msg}`;
  } else if (state === 'bot') {
    text = gameMode === GAME_MODES.nineBall && Number.isFinite(lowestBallOnTable())
      ? `${playerNames[turn]} is lining up a shot at the glowing target (${lowestBallOnTable()})…`
      : `${playerNames[turn]} is lining up a shot…`;
  } else if (state === 'place') {
    text = `${msg ? `${msg} ` : ''}${playerNames[turn]} has the cue ball in hand. Tap or drag to place it · ${displayedTurnSeconds()}s.`;
  } else if (state === 'pushout-choice') {
    text = `${playerNames[turn]} chooses: take the push-out shot or pass it back · ${displayedTurnSeconds()}s.`;
  } else if (state === 'threeball-choice') {
    text = `${playerNames[turn]}: accept this break or return the table to the breaker · ${displayedTurnSeconds()}s.`;
  } else if (state === 'aim') {
    const target = gameMode === GAME_MODES.nineBall
      ? `Hit the glowing lowest ball first (ball ${Number.isFinite(lowestBallOnTable()) ? lowestBallOnTable() : 'none'}). Any ball can drop; pocket the gold 9 legally to win.${pushOutAvailable ? ' Push out is available after the break.' : ''}`
      : groups[turn]
        ? `Target: ${groups[turn] === 'solid' ? 'solids' : 'stripes'}.`
        : 'Open table: hit any numbered ball except the 8.';
    const powerInstruction = isHorizontalPowerBar()
      ? 'drag right or pull up on the power control and release to shoot.'
      : 'pull up on the power control and release to shoot.';
    text = `${msg ? `${msg} ` : ''}${playerNames[turn]}’s turn · ${displayedTurnSeconds()}s. ${target} Drag around the cue to aim gently; the arrows adjust 0.5°. Then ${powerInstruction}`;
  } else if (state === 'rolling') {
    text = 'Balls rolling…';
  }
  status.textContent = text;
  const canControlTurn = canActOnCurrentTurn();
  const nineBallActions = document.getElementById('nine-ball-actions');
  const pushOutToggle = document.getElementById('push-out-toggle');
  const takePushOut = document.getElementById('push-out-take');
  const returnPushOut = document.getElementById('push-out-return');
  const acceptBreak = document.getElementById('three-ball-accept');
  const returnBreak = document.getElementById('three-ball-return');
  if (nineBallActions && pushOutToggle && takePushOut && returnPushOut && acceptBreak && returnBreak) {
    const showPushOut = gameMode === GAME_MODES.nineBall && state === 'aim' && pushOutAvailable && canControlTurn;
    const showChoice = gameMode === GAME_MODES.nineBall && state === 'pushout-choice' && pushOutChoicePending && canControlTurn;
    const showBreakChoice = gameMode === GAME_MODES.nineBall && state === 'threeball-choice' && threeBallChoicePending && canControlTurn;
    nineBallActions.hidden = !showPushOut && !showChoice && !showBreakChoice;
    pushOutToggle.hidden = !showPushOut;
    pushOutToggle.textContent = pushOutArmed ? 'Push-out selected · cancel' : 'Push out';
    pushOutToggle.setAttribute('aria-pressed', String(pushOutArmed));
    takePushOut.hidden = !showChoice;
    returnPushOut.hidden = !showChoice;
    acceptBreak.hidden = !showBreakChoice;
    returnBreak.hidden = !showBreakChoice;
  }
  const powerBox = document.getElementById('power-box');
  const canShoot = state === 'aim' && canControlTurn;
  const horizontalPowerBar = isHorizontalPowerBar();
  powerBox.hidden = false;
  powerBox.setAttribute('aria-disabled', String(!canShoot));
  powerBox.setAttribute('aria-orientation', horizontalPowerBar ? 'horizontal' : 'vertical');
  powerBox.setAttribute(
    'aria-label',
    horizontalPowerBar
      ? 'Shot power. Drag right or pull up to increase, release to shoot.'
      : 'Shot power. Pull up to increase, release to shoot.'
  );
  powerBox.tabIndex = canShoot ? 0 : -1;
  document.getElementById('power-hint').textContent = canShoot
    ? (horizontalPowerBar ? 'Drag → / ↑' : 'Pull up')
    : state === 'rolling'
      ? 'In motion'
      : state === 'bot'
        ? 'Bot turn'
        : state === 'place'
          ? 'Place cue'
          : 'Unavailable';
  updatePowerReadout();
}

function setPower(value) {
  const power = Math.max(0, Math.min(100, Math.round(value)));
  const slider = document.getElementById('pw');
  slider.value = String(power);
  const powerBox = document.getElementById('power-box');
  powerBox.setAttribute('aria-valuenow', String(power));
  powerBox.setAttribute('aria-valuetext', `${power}%`);
  const fill = document.getElementById('power-bar-fill');
  const gradientDirection = isHorizontalPowerBar() ? 'to right' : 'to top';
  if (isHorizontalPowerBar()) {
    fill.style.width = `${power}%`;
    fill.style.height = '100%';
  } else {
    fill.style.height = `${power}%`;
    fill.style.width = '';
  }
  // colour zones
  let fillColor;
  if (power >= 100) {
    fillColor = `linear-gradient(${gradientDirection}, #ff2d17, #ff6a1a, #ffd33d)`;
    fill.dataset.fire = 'true';
  } else if (power >= 80) {
    fillColor = `linear-gradient(${gradientDirection}, #e92e20, #ff6b25, #ff9a36)`;
    fill.dataset.fire = '';
  } else if (power >= 60) {
    fillColor = `linear-gradient(${gradientDirection}, #d67620, #f3ac32, #ffd25a)`;
    fill.dataset.fire = '';
  } else if (power >= 40) {
    fillColor = `linear-gradient(${gradientDirection}, #a99a25, #d7ce3d, #f1e86c)`;
    fill.dataset.fire = '';
  } else if (power >= 20) {
    fillColor = `linear-gradient(${gradientDirection}, #248b56, #44c875, #83ef9b)`;
    fill.dataset.fire = '';
  } else {
    fillColor = `linear-gradient(${gradientDirection}, #176d4c, #22aa66, #62d99a)`;
    fill.dataset.fire = '';
  }
  fill.style.background = fillColor;
  document.getElementById('power-readout').textContent = `${power}%`;
}

function updatePowerReadout() {
  setPower(Number(document.getElementById('pw').value));
}

function showResults() {
  const localWon = winner === onlineLocalPlayer;
  const winnerName = playerNames[winner] || 'Player 1';
  const resultsScreen = document.getElementById('results-screen');
  resultsScreen.dataset.outcome = localWon ? 'win' : 'loss';
  const communityShareButton = document.getElementById('btn-post-community');
  communityShareButton.textContent = localWon ? '🏆 Share Win' : '🎱 Share Loss';
  communityShareButton.setAttribute(
    'aria-label',
    localWon ? 'Share this win to the community' : 'Share this loss to the community'
  );
  document.getElementById('winner-name').textContent = localWon ? 'You win!' : 'So close!';
  for (let i = 0; i < 2; i++) {
    document.getElementById(`result-player-name-${i}`).textContent = playerNames[i];
    document.getElementById(`result-player-${i}`).classList.toggle('winner', winner === i);
  }
  updateAvatarDisplays();
  document.getElementById('results-badge').textContent = localWon ? 'Victory' : 'Frame lost';
  document.getElementById('results-outcome').textContent =
    localWon
      ? `You beat ${playerNames[1 - winner]}!`
      : `${winnerName} takes this frame. Rematch?`;
  document.getElementById('winner-summary').textContent = msg || `${winnerName} wins the frame.`;
  const lossContext = document.getElementById('loss-context');
  if (lossContext) {
    const lossMessages = [
      'You were one ball away. Bring that focus into the next frame.',
      'The table turned on that last shot. Rematch?',
      'Close frame. Take a breath and try again.',
      'A tricky layout, not the end of the run. Rematch?',
      'The final pocket was just out of reach. Reset and play again?',
      'Every frame teaches something. Ready for another?'
    ];
    lossContext.hidden = localWon;
    if (!localWon) lossContext.textContent = lossMessages[Math.floor(Math.random() * lossMessages.length)];
  }
  const resultsProgression = document.getElementById('results-progression');
  const rankOverlay = document.getElementById('rank-up-overlay');
  let gameProgress = null;
  if (window.FeltoraStore && window.FeltoraAuth && window.FeltoraAuth.currentUser()) {
    gameProgress = window.FeltoraStore.recordGame({ won: localWon, foulBonus: localFoulBonus });
  }
  if (resultsProgression) resultsProgression.hidden = !gameProgress;
  if (gameProgress) {
    const currentRank = gameProgress.rank;
    const nextTarget = currentRank.next;
    const rankStart = currentRank.min;
    const fillPercent = nextTarget
      ? Math.max(0, Math.min(100, (gameProgress.xp - rankStart) / (nextTarget - rankStart) * 100))
      : 100;
    document.getElementById('results-xp-gained').textContent = '+' + gameProgress.xpGained + ' XP';
    document.getElementById('results-rank-copy').textContent = currentRank.name;
    document.getElementById('results-xp-progress').textContent = nextTarget
      ? gameProgress.xp + ' / ' + nextTarget + ' XP to ' + (window.FeltoraAuth.rankForXp(nextTarget).name)
      : gameProgress.xp + ' XP · Highest rank';
    document.getElementById('results-streak').textContent = 'Day ' + gameProgress.dailyStreak + ' · +' + gameProgress.pointsGained + ' points today';
    const resultsFill = document.getElementById('results-xp-fill');
    if (resultsFill) {
      resultsFill.style.width = '0%';
      requestAnimationFrame(() => { resultsFill.style.width = fillPercent + '%'; });
    }
    updateProgressionDisplay(window.FeltoraAuth.getAccount(window.FeltoraAuth.currentUser()));
    const rankUp = gameProgress.previousRank.name !== currentRank.name;
    if (rankOverlay) {
      rankOverlay.hidden = !rankUp;
      if (rankUp) document.getElementById('rank-up-title').textContent = currentRank.name;
    }
  } else {
    if (rankOverlay) rankOverlay.hidden = true;
  }
  showScreen('results');
  requestSound(localWon ? 'victory' : 'defeat');
  // mark spot as full so other users can't join a finished game
  if (onlineMode && onlineRole === 'host' && window.FeltoraOnline) {
    window.FeltoraOnline.markSpotFull();
  }
  if (localWon && window.FeltoraCommunity && window.FeltoraCommunity.recordWin) {
    window.FeltoraCommunity.recordWin().catch((error) => console.error('Weekly win could not be recorded:', error));
  }
  // confetti burst for winner
  if (localWon) {
    const panel = document.getElementById('results-screen');
    const colors = ['#f2c230','#2b5fc4','#d6382f','#6b3fa0','#f08a24','#2e9b5a','#16d69a'];
    for (let i = 0; i < 28; i++) {
      const el = document.createElement('div');
      el.className = 'confetti-piece';
      el.style.cssText = `left:${10+Math.random()*80}%;top:0;background:${colors[i%colors.length]};animation-delay:${Math.random()*0.8}s;animation-duration:${1.1+Math.random()*0.8}s`;
      panel.appendChild(el);
      setTimeout(() => el.remove(), 2200);
    }
  }
  // Record stats for the logged-in local player.
  if (window.FeltoraAuth && window.FeltoraAuth.currentUser()) {
    window.FeltoraAuth.recordResult(localWon);
    const acc = window.FeltoraAuth.getAccount(window.FeltoraAuth.currentUser());
    if (acc) {
      document.getElementById('stat-wins').textContent   = acc.stats.wins;
      document.getElementById('stat-losses').textContent = acc.stats.losses;
      document.getElementById('stat-frames').textContent = acc.stats.frames;
      updateProgressionDisplay(acc);
    }
  }
}

function ui() {
  updatePlayerDisplay();
  updateStatusText();
}

function newGame(options = {}) {
  const { openGame = true, mode, tableShape } = options;
  if (mode !== undefined) gameMode = normalizeGameMode(mode);
  const matchTableShape = onlineMode
    ? (TABLE_SHAPE_IDS.has(tableShape) ? tableShape : 'classic')
    : botMode
      ? (TABLE_SHAPE_IDS.has(tableShape) ? tableShape : botMatchTableShape)
      : 'classic';
  configureTableShape(matchTableShape);
  const modeSelector = document.getElementById('game-mode');
  if (modeSelector) modeSelector.value = gameMode;
  updateGameModeLabels();
  // reset rematch button state
  const rematchBtn = document.getElementById('rematch');
  if (rematchBtn) { rematchBtn.textContent = 'Rematch'; rematchBtn.disabled = false; }
  clearBotTimers();
  const rackCenterY = activeTableShape === 'l-table' ? T + 100 : TABLE_CENTER_Y;
  const breakOffsetY = gameMode === GAME_MODES.nineBall ? (Math.random() - 0.5) * 24 : 0;
  balls = [{ n: 0, x: HEAD_STRING, y: TABLE_CENTER_Y + breakOffsetY, vx: 0, vy: 0, on: true }];
  cue = balls[0];
  // Shuffle only balls whose rack positions are not fixed by the selected ruleset.
  function rackShuffle(arr) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
  }
  let slots;
  let rowDef;
  if (gameMode === GAME_MODES.nineBall) {
    slots = new Array(9);
    slots[0] = 1;
    slots[4] = 9;
    const rest = [2, 3, 4, 5, 6, 7, 8];
    rackShuffle(rest);
    let ri = 0;
    for (let i = 0; i < slots.length; i++) {
      if (slots[i] === undefined) slots[i] = rest[ri++];
    }
    rowDef = [1, 2, 3, 2, 1];
  } else {
    const solids = [1, 2, 3, 4, 5, 6, 7];
    const stripes = [9, 10, 11, 12, 13, 14, 15];
    rackShuffle(solids);
    rackShuffle(stripes);
    slots = new Array(15);
    slots[0] = solids.pop();
    slots[4] = 8;
    slots[14] = stripes.pop();
    const rest = [...solids, ...stripes];
    rackShuffle(rest);
    let ri = 0;
    for (let i = 0; i < slots.length; i++) {
      if (slots[i] === undefined) slots[i] = rest[ri++];
    }
    rowDef = [1, 2, 3, 4, 5];
  }
  let si = 0;
  rowDef.forEach((count, i) => {
    for (let j = 0; j < count; j++) {
      balls.push({ n: slots[si++], x: FOOT_SPOT + i * 17.7, y: rackCenterY + (j - (count - 1) / 2) * 20.4, vx: 0, vy: 0, on: true });
    }
  });
  state = 'aim';
  turn = 0;
  groups = [null, null];
  groupBallNumbers = [null, null];
  aim = gameMode === GAME_MODES.nineBall
    ? Math.atan2(rackCenterY - cue.y, FOOT_SPOT - cue.x)
    : 0;
  pocketed = [];
  msg = '';
  winner = -1;
  turnRemaining = TURN_DURATION;
  shotSideSpin = shotFollowSpin = 0;
  gameZoom = 1;
  setStrikePoint(0, 0);
  updateZoomToggle();
  document.getElementById('spin-panel').hidden = true;
  document.getElementById('spin-toggle').setAttribute('aria-expanded', 'false');
  extraShots = 0;
  localFoulBonus = 0;
  foulCounts = [0, 0];
  firstHit = null;
  eightBallReadyAtShot = false;
  shotTargetBall = null;
  railContactAfterFirstHit = false;
  ballsRailContactedAfterFirstHit = new Set();
  nineBallBreak = gameMode === GAME_MODES.nineBall;
  pushOutAvailable = false;
  pushOutArmed = false;
  pushOutShot = false;
  pushOutChoicePending = false;
  breakBallsCrossedHeadString = new Set();
  threeBallChoicePending = false;
  aimPointerId = null;
  aimPointerStartAngle = null;
  placePointerId = null;
  powerPointerId = null;
  powerPullStart = null;
  powerPullAxis = null;
  powerPointerActive = false;
  document.getElementById('power-box').classList.remove('power-charging');
  ptr = { x: HEAD_STRING, y: TABLE_CENTER_Y };
  setPower(50);
  if (openGame) showScreen('game');
  ui();
}

function sink(b) {
  const entrySpeed = Math.hypot(b.vx, b.vy);
  // snap to pocket center so ball can't bounce back
  for (const p of POCKETS) {
    if (Math.hypot(b.x - p[0], b.y - p[1]) < p[2]) {
      b.x = p[0]; b.y = p[1];
      break;
    }
  }
  b.on = false;
  b.vx = b.vy = 0;
  pocketed.push(b.n);
  requestSound('pocket', Math.min(1.2, entrySpeed / 12));
  if (b.n > 0) pocketedToasts.push({ n: b.n, x: b.x, y: b.y, born: performance.now() });
}

function spotNineBall() {
  const nine = balls.find((ball) => ball.n === 9);
  if (!nine || nine.on) return;
  nine.on = false;
  nine.vx = nine.vy = 0;
  const candidates = [{ x: FOOT_SPOT, y: TABLE_CENTER_Y }];
  for (let offset = 1; offset <= 12; offset++) {
    const distance = offset * BR * 2.1;
    candidates.push(
      { x: FOOT_SPOT + distance, y: TABLE_CENTER_Y },
      { x: FOOT_SPOT - distance, y: TABLE_CENTER_Y },
      { x: FOOT_SPOT, y: TABLE_CENTER_Y + distance },
      { x: FOOT_SPOT, y: TABLE_CENTER_Y - distance }
    );
  }
  const spot = candidates.find(({ x, y }) => valid(x, y));
  if (spot) {
    nine.x = spot.x;
    nine.y = spot.y;
    nine.renderX = spot.x;
    nine.renderY = spot.y;
    nine.on = true;
  }
}

function triggerFoulFlash() {
  const overlay = document.getElementById('foul-flash');
  if (!overlay) return;
  window.clearTimeout(foulFlashTimer);
  overlay.hidden = true;
  requestAnimationFrame(() => { overlay.hidden = false; });
  foulFlashTimer = window.setTimeout(() => {
    overlay.hidden = true;
    foulFlashTimer = null;
  }, 450);
}

function physics() {
  const N = 6;
  for (let s = 0; s < N; s++) {
    for (const b of balls) {
      if (b.on) {
        b.x += b.vx / N;
        b.y += b.vy / N;
        if (nineBallBreak && b !== cue && b.x < HEAD_STRING) {
          breakBallsCrossedHeadString.add(b.n);
        }
      }
    }
    for (let i = 0; i < balls.length; i++) {
      const a = balls[i];
      if (!a.on) continue;
      for (let j = i + 1; j < balls.length; j++) {
        const b = balls[j];
        if (!b.on) continue;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d2 = dx * dx + dy * dy;
        if (d2 >= 4 * BR * BR) continue;
        const d = Math.sqrt(d2);
        const nx = d > 1e-8 ? dx / d : 1;
        const ny = d > 1e-8 ? dy / d : 0;
        const ov = (2 * BR - d) / 2;
        a.x -= nx * ov;
        a.y -= ny * ov;
        b.x += nx * ov;
        b.y += ny * ov;
        const rel = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
        if (rel < 0) {
          const cueCollision = a === cue || b === cue;
          const firstCueContact = cueCollision && firstHit === null;
          if (cueCollision) {
            if (firstHit === null) firstHit = a === cue ? b : a;
          }
          if (Math.abs(rel) > 0.35) requestSound('collision', Math.min(1.3, Math.abs(rel) / 9));
          const imp = -(1 + BALL_BALL_RESTITUTION) * rel / 2;
          a.vx -= imp * nx;
          a.vy -= imp * ny;
          b.vx += imp * nx;
          b.vy += imp * ny;
          if (firstCueContact) {
            const cueToOtherX = a === cue ? nx : -nx;
            const cueToOtherY = a === cue ? ny : -ny;
            const sideImpulse = shotSideSpin * 0.08;
            const followImpulse = shotFollowSpin * 0.16;
            cue.vx -= cueToOtherY * sideImpulse;
            cue.vy += cueToOtherX * sideImpulse;
            cue.vx += Math.cos(aim) * followImpulse;
            cue.vy += Math.sin(aim) * followImpulse;
            shotSideSpin *= 0.35;
            shotFollowSpin = 0;
          }
        }
      }
    }
    for (const b of balls) {
      if (!b.on) continue;
      for (const p of POCKETS) {
        if (Math.hypot(b.x - p[0], b.y - p[1]) < p[2]) {
          sink(b);
          break;
        }
      }
      if (!b.on) continue;
      collideWithTable(b);
    }
  }
  for (const b of balls) {
    if (!b.on) continue;
    const speed = Math.hypot(b.vx, b.vy);
    if (speed <= ROLLING_DECELERATION) {
      b.vx = b.vy = 0;
      continue;
    }
    const rollingFactor = (speed - ROLLING_DECELERATION) / speed;
    b.vx *= rollingFactor;
    b.vy *= rollingFactor;
  }
}

function endShot() {
  const p = pocketed;
  pocketed = [];
  const me = turn;
  const cueIn = p.includes(0);
  const obj = p.filter((n) => n > 0);
  if (gameMode === GAME_MODES.nineBall) {
    const wasBreakShot = nineBallBreak;
    const firstHitLegal = firstHit !== null && firstHit.n === shotTargetBall;
    const breakLegal = !wasBreakShot || obj.length > 0 || ballsRailContactedAfterFirstHit.size >= 4;
    const ballsAcrossHeadString = new Set([...obj, ...breakBallsCrossedHeadString]);
    const breakRuleFailed = wasBreakShot && breakLegal && ballsAcrossHeadString.size < 3;
    const foul = cueIn
      || (!pushOutShot && !firstHitLegal)
      || (!pushOutShot && !breakLegal)
      || (!pushOutShot && !obj.length && !railContactAfterFirstHit && !wasBreakShot);
    nineBallBreak = false;
    breakBallsCrossedHeadString = new Set();
    msg = '';

    if (p.includes(9) && !foul && !pushOutShot && !breakRuleFailed) {
      winner = me;
      state = 'over';
      msg = 'The 9-ball was legally pocketed. Victory.';
      ui();
      if (onlineMode && onlineRole === 'host') sendOnlineState();
      showResults();
      return;
    }

    if (p.includes(9)) spotNineBall();
    if (foul) {
      triggerFoulFlash();
      foulCounts[me]++;
      localFoulBonus = foulCounts[1 - onlineLocalPlayer] * 10;
      pushOutAvailable = false;
      pushOutArmed = false;
      pushOutShot = false;
      pushOutChoicePending = false;
      threeBallChoicePending = false;
      cue.on = true;
      cue.vx = cue.vy = 0;
      turn = 1 - me;
      extraShots = 0;
      state = 'place';
      msg = cueIn
        ? 'Scratch! Opponent gets ball in hand.'
        : !firstHitLegal
          ? firstHit
            ? `Foul: you hit a different ball first. Hit the glowing target (${shotTargetBall}) first. Opponent gets ball in hand.`
            : `Foul: the cue ball missed every ball. Aim for the glowing target (${shotTargetBall}) first. Opponent gets ball in hand.`
          : !breakLegal
            ? 'Foul break: pocket a ball or drive four object balls to rails. Opponent gets ball in hand.'
            : 'Foul: no ball was pocketed or reached a rail after contact. Try a stronger shot. Opponent gets ball in hand.';
      announceGameAction('⚠ ' + msg + ' — tap the table to place it', 8000);
    } else if (pushOutShot) {
      pushOutShot = false;
      pushOutArmed = false;
      pushOutAvailable = false;
      pushOutChoicePending = true;
      turn = 1 - me;
      state = 'pushout-choice';
      msg = 'Push-out played. Choose who shoots next.';
    } else if (breakRuleFailed) {
      pushOutAvailable = false;
      pushOutArmed = false;
      threeBallChoicePending = true;
      turn = 1 - me;
      state = 'threeball-choice';
      msg = p.includes(9)
        ? 'Short break: the 9 was spotted. Accept the table or return it to the breaker.'
        : 'Short break: accept the table or return it to the breaker.';
    } else if (obj.length > 0) {
      pushOutAvailable = wasBreakShot;
      pushOutArmed = false;
      state = 'aim';
      msg = p.includes(9)
        ? 'The 9-ball was spotted. Continue your turn.'
        : 'Ball potted. Shoot again.';
    } else {
      pushOutAvailable = wasBreakShot;
      pushOutArmed = false;
      turn = 1 - me;
      state = 'aim';
      msg = '';
    }

    aim = Math.atan2(TABLE_CENTER_Y - cue.y, FOOT_SPOT - cue.x);
    turnRemaining = TURN_DURATION;
    setPower(50);
    ui();
    if (onlineMode && onlineRole === 'host') sendOnlineState();
    scheduleBotTurn();
    return;
  }

  const firstHitLegal = firstHit !== null && (
    groups[me]
      ? grp(firstHit.n) === groups[me] || (firstHit.n === 8 && eightBallReadyAtShot)
      : firstHit.n !== 8
  );
  const foul = cueIn || !firstHitLegal;
  msg = '';

  if (p.includes(8)) {
    const mine = groups[me];
    // check if all own group balls are now gone (including ones pocketed this shot)
    const left = mine ? balls.some((b) => b.on && b.n > 0 && b.n !== 8 && grp(b.n) === mine) : true;
    // also count balls pocketed THIS shot — if they cleared their last ball and 8 in same shot, that's legal
    const readyNow = eightBallReadyAtShot || (!left && !!mine);
    const win = !!mine && !left && !foul && readyNow;
    winner = win ? me : 1 - me;
    state = 'over';
    msg = win
      ? 'The 8-ball was legally pocketed. Victory.'
      : cueIn
        ? 'Scratch on the 8-ball. Instant loss.'
        : !firstHitLegal
          ? 'Foul: wrong ball hit first. Opponent wins.'
        : !mine || left
          ? 'The 8-ball was pocketed too early. Opponent wins.'
          : 'The 8-ball was not pocketed legally. Opponent wins.';
    ui();
    if (onlineMode && onlineRole === 'host') sendOnlineState();
    showResults();
    return;
  }

  if (!groups[me] && obj.length && !foul) {
    groups[me] = grp(obj[0]);
    groups[1 - me] = groups[me] === 'solid' ? 'stripes' : 'solid';
    groupBallNumbers[me] = obj[0];
    const oppGroup = groups[1 - me];
    const oppBall = balls.find((b) => b.on && grp(b.n) === oppGroup);
    if (oppBall) groupBallNumbers[1 - me] = oppBall.n;
    announceGameAction(`🎱 ${playerNames[me]}: ${groups[me] === 'solid' ? 'Solids' : 'Stripes'} — ${playerNames[1 - me]}: ${groups[1 - me] === 'solid' ? 'Solids' : 'Stripes'}`, 3500);
  } else if (!foul && groups[me] && groupBallNumbers[me] === null) {
    groupBallNumbers[me] = obj.find((n) => grp(n) === groups[me]) ?? null;
  }

  const own = !!groups[me] && obj.some((n) => grp(n) === groups[me]);
  const opponentBallPotted = !!groups[me] && obj.some((n) => grp(n) !== groups[me] && n !== 8);
  if (foul) {
    triggerFoulFlash();
    foulCounts[me]++;
    localFoulBonus = foulCounts[1 - onlineLocalPlayer] * 10;
    cue.on = true;
    cue.vx = cue.vy = 0;
    turn = 1 - me;
    extraShots = 2;
    state = 'place';
    msg = cueIn
      ? 'Scratch! Opponent gets 2 shots with cue ball in hand.'
      : firstHit === null
        ? 'Foul: cue ball missed everything. Opponent gets 2 shots.'
        : 'Foul: wrong group hit first. Opponent gets 2 shots.';
    announceGameAction('⚠ ' + msg + ' — tap the table to place it', 8000);
  } else if (own) {
    // potted own ball — consume one extra shot if active, keep turn
    if (extraShots > 0) extraShots--;
    state = 'aim';
    msg = opponentBallPotted
      ? "Nice pot. Opponent's ball stays pocketed. Shoot again."
      : 'Nice pot, shoot again.';
  } else {
    // missed or potted wrong group
    if (extraShots > 0) {
      extraShots--;
      state = 'aim';
      msg = extraShots > 0
        ? `${extraShots} shot${extraShots > 1 ? 's' : ''} remaining.`
        : 'Last extra shot used.';
    } else {
      turn = 1 - me;
      state = 'aim';
      msg = opponentBallPotted
        ? "Opponent's ball stays pocketed. Turn passes."
        : obj.length ? 'Wrong group potted.' : '';
    }
  }

  const nextTurn = groups[turn];
  if (state === 'aim' && nextTurn && !balls.some((b) => b.on && b.n > 0 && b.n !== 8 && grp(b.n) === nextTurn) && !msg) {
    msg = 'Only the 8-ball is left.';
  }

  aim = Math.atan2(TABLE_CENTER_Y - cue.y, FOOT_SPOT - cue.x);
  turnRemaining = TURN_DURATION;
  setPower(50);
  ui();
  if (onlineMode && onlineRole === 'host') sendOnlineState();
  scheduleBotTurn();
}

function shoot(contactPoint = strikePoint) {
  const shotPoint = normalizeStrikePoint(contactPoint && contactPoint.x, contactPoint && contactPoint.y);
  if (state !== 'aim') return;
  if (onlineMode && onlineRole === 'guest') {
    window.FeltoraOnline.send({
      type: 'shoot',
      angle: aim,
      power: Number(document.getElementById('pw').value),
      strikePoint: shotPoint,
      pushOut: pushOutArmed
    });
    return;
  }
  const power = Number(document.getElementById('pw').value);
  if (power === 0) {
    msg = `Shot cancelled at 0% power. ${isHorizontalPowerBar() ? 'Drag right' : 'Pull up'} to set shot strength.`;
    ui();
    return;
  }
  pushOutShot = gameMode === GAME_MODES.nineBall && pushOutAvailable && pushOutArmed;
  if (pushOutAvailable) pushOutAvailable = false;
  pushOutArmed = false;
  const sp = 46 * (power / 100) ** 1.06;
  shotSideSpin = shotPoint.x * sp;
  shotFollowSpin = -shotPoint.y * sp;
  const group = groups[turn];
  eightBallReadyAtShot = !!group && !balls.some((b) => b.on && b.n !== 8 && b.n > 0 && grp(b.n) === group);
  shotTargetBall = gameMode === GAME_MODES.nineBall ? lowestBallOnTable() : null;
  firstHit = null;
  railContactAfterFirstHit = false;
  ballsRailContactedAfterFirstHit = new Set();
  requestSound('cue', sp / 23);
  lastRollingSampleAt = performance.now();
  cue.vx = Math.cos(aim) * sp;
  cue.vy = Math.sin(aim) * sp;
  for (const ball of balls) {
    ball.renderX = ball.x;
    ball.renderY = ball.y;
  }
  acc = 0;
  pocketed = [];
  msg = '';
  aimPointerId = null;
  state = 'rolling';
  ui();
}

function isHorizontalPowerBar() {
  // portrait mobile uses horizontal bar
  return window.matchMedia('(max-width: 680px) and (orientation: portrait)').matches;
}

function updatePulledPower(clientX, clientY) {
  if (powerPullStart === null) return;
  const deltaX = clientX - powerPullStart.x;
  const deltaY = clientY - powerPullStart.y;
  if (powerPullAxis === null && Math.max(Math.abs(deltaX), Math.abs(deltaY)) >= 4) {
    powerPullAxis = isHorizontalPowerBar() && Math.abs(deltaX) >= Math.abs(deltaY) ? 'x' : 'y';
  }
  if (powerPullAxis === 'x') {
    setPower(powerStartingValue + deltaX);
  } else if (powerPullAxis === 'y') {
    setPower(powerStartingValue - deltaY);
  } else {
    setPower(powerStartingValue);
  }
}

function segmentIsClear(start, end, ignoredBall) {
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const lengthSquared = dx * dx + dy * dy;
  if (!lengthSquared) return true;
  return balls.every((ball) => {
    if (!ball.on || ball === ignoredBall || ball === cue) return true;
    const projection = Math.max(0, Math.min(1, ((ball.x - start.x) * dx + (ball.y - start.y) * dy) / lengthSquared));
    const nearestX = start.x + projection * dx;
    const nearestY = start.y + projection * dy;
    return Math.hypot(ball.x - nearestX, ball.y - nearestY) > BR * 2.15;
  });
}

function botTargets() {
  if (gameMode === GAME_MODES.nineBall) {
    const target = lowestBallOnTable();
    return balls.filter((ball) => ball.on && ball.n === target);
  }
  const group = groups[1];
  if (!group) return balls.filter((ball) => ball.on && ball !== cue && ball.n !== 8);
  const groupBalls = balls.filter((ball) => ball.on && ball !== cue && grp(ball.n) === group);
  return groupBalls.length ? groupBalls : balls.filter((ball) => ball.on && ball.n === 8);
}

function chooseBotShot() {
  const targets = botTargets();
  const candidates = [];
  for (const target of targets) {
    for (const pocket of POCKETS) {
      const pocketDirectionX = pocket[0] - target.x;
      const pocketDirectionY = pocket[1] - target.y;
      const pocketDistance = Math.hypot(pocketDirectionX, pocketDirectionY);
      if (pocketDistance < 1) continue;
      const unitX = pocketDirectionX / pocketDistance;
      const unitY = pocketDirectionY / pocketDistance;
      const ghost = {
        x: target.x - unitX * BR * 2,
        y: target.y - unitY * BR * 2
      };
      if (ghost.x < L + BR || ghost.x > R - BR || ghost.y < T + BR || ghost.y > B - BR) continue;
      const clearCuePath = segmentIsClear(cue, ghost, target);
      const clearPocketPath = segmentIsClear(target, pocket, target);
      const cueDistance = Math.hypot(ghost.x - cue.x, ghost.y - cue.y);
      const angle = Math.atan2(ghost.y - cue.y, ghost.x - cue.x);
      const score = cueDistance + pocketDistance * 0.38 + (clearCuePath ? 0 : 500) + (clearPocketPath ? 0 : 500);
      candidates.push({ angle, score, cueDistance, clearCuePath, clearPocketPath });
    }
  }
  if (!candidates.length) {
    const target = targets[0] || balls.find((ball) => ball.on && ball !== cue);
    if (!target) return { angle: aim, power: 50 };
    return {
      angle: Math.atan2(target.y - cue.y, target.x - cue.x),
      power: botDifficulty === 'easy' ? 45 : 55
    };
  }

  candidates.sort((a, b) => a.score - b.score);
  let candidate = candidates[0];
  if (botDifficulty === 'easy') {
    candidate = candidates[Math.floor(Math.random() * candidates.length)];
  } else if (botDifficulty === 'medium') {
    const viable = candidates.filter((shot) => shot.clearCuePath && shot.clearPocketPath).slice(0, 4);
    if (viable.length) candidate = viable[Math.floor(Math.random() * viable.length)];
  }

  const inaccuracy = botDifficulty === 'easy' ? 0.14 : botDifficulty === 'medium' ? 0.035 : 0.006;
  const power = botDifficulty === 'easy'
    ? 38 + Math.random() * 32
    : Math.max(42, Math.min(88, 48 + candidate.cueDistance * 0.08));
  return {
    angle: candidate.angle + (Math.random() * 2 - 1) * inaccuracy,
    power
  };
}

function placeBotCueBall() {
  let best = { x: HEAD_STRING, y: TABLE_CENTER_Y, clearance: -Infinity };
  for (let x = L + BR + 4; x <= R - BR - 4; x += 24) {
    for (let y = T + BR + 4; y <= B - BR - 4; y += 24) {
      if (!valid(x, y)) continue;
      const clearance = balls.reduce((nearest, ball) => (
        ball.on && ball !== cue ? Math.min(nearest, Math.hypot(ball.x - x, ball.y - y)) : nearest
      ), Infinity);
      if (clearance > best.clearance) best = { x, y, clearance };
    }
  }
  cue.x = best.x;
  cue.y = best.y;
  cue.on = true;
  cue.vx = cue.vy = 0;
  aim = Math.atan2(TABLE_CENTER_Y - cue.y, FOOT_SPOT - cue.x);
}

function finishBotTurn(needsPlacement, token, useFallback, needsPushOutChoice = false, needsThreeBallChoice = false) {
  if (token !== botTurnToken || !botMode || turn !== 1 || state !== 'bot') return;
  if (!document.getElementById('game-screen').classList.contains('active')) return;

  window.clearTimeout(botTimer);
  botTimer = null;
  if (needsPushOutChoice || needsThreeBallChoice) {
    if (needsThreeBallChoice) {
      state = 'threeball-choice';
      resolveThreeBallBreak(true);
      return;
    }
    state = 'pushout-choice';
    choosePushOut(true);
    return;
  }
  if (needsPlacement) placeBotCueBall();

  let shot;
  if (useFallback) {
    const target = botTargets()[0] || balls.find((ball) => ball.on && ball !== cue);
    shot = target
      ? { angle: Math.atan2(target.y - cue.y, target.x - cue.x), power: 55 }
      : { angle: aim, power: 50 };
  } else {
    shot = chooseBotShot();
  }

  window.clearTimeout(botSafetyTimer);
  botSafetyTimer = null;
  aim = shot.angle;
  setPower(shot.power);
  state = 'aim';
  ui();
  shoot();
}

function scheduleBotTurn() {
  if (!botMode || turn !== 1 || !document.getElementById('game-screen').classList.contains('active')) return;
  if (state !== 'aim' && state !== 'place' && state !== 'pushout-choice' && state !== 'threeball-choice') return;
  clearBotTimers();
  const needsPlacement = state === 'place';
  const needsPushOutChoice = state === 'pushout-choice';
  const needsThreeBallChoice = state === 'threeball-choice';
  const token = botTurnToken;
  state = 'bot';
  ui();
  botTimer = window.setTimeout(() => {
    botTimer = null;
    finishBotTurn(needsPlacement, token, false, needsPushOutChoice, needsThreeBallChoice);
  }, botDifficulty === 'easy' ? 1100 : 850);
  botSafetyTimer = window.setTimeout(() => {
    console.warn('Bot turn exceeded 5 seconds; using a fallback shot.');
    finishBotTurn(needsPlacement, token, true, needsPushOutChoice, needsThreeBallChoice);
  }, 5000);
}

function ray() {
  const dx = Math.cos(aim), dy = Math.sin(aim);
  let t = 1e9, hit = null;
  for (const b of balls) {
    if (!b.on || b === cue) continue;
    const ox = b.x - cue.x;
    const oy = b.y - cue.y;
    const pr = ox * dx + oy * dy;
    if (pr <= 0) continue;
    const d2 = ox * ox + oy * oy - pr * pr;
    if (d2 >= 4 * BR * BR) continue;
    const tt = pr - Math.sqrt(4 * BR * BR - d2);
    if (tt < t) {
      t = tt;
      hit = b;
    }
  }
  let tw = 1e9;
  for (let i = 0; i < TABLE_POLYGON.length; i++) {
    const [x1, y1] = TABLE_POLYGON[i];
    const [x2, y2] = TABLE_POLYGON[(i + 1) % TABLE_POLYGON.length];
    const edgeX = x2 - x1;
    const edgeY = y2 - y1;
    const denominator = dx * edgeY - dy * edgeX;
    if (Math.abs(denominator) < 1e-8) continue;
    const offsetX = x1 - cue.x;
    const offsetY = y1 - cue.y;
    const distance = (offsetX * edgeY - offsetY * edgeX) / denominator;
    const edgePosition = (offsetX * dy - offsetY * dx) / denominator;
    if (distance > 0 && edgePosition >= 0 && edgePosition <= 1) tw = Math.min(tw, distance - BR);
  }
  if (tw < t) {
    t = tw;
    hit = null;
  }
  return { t, hit, dx, dy };
}

function drawBall(b, x, y) {
  g.save();
  g.translate(x, y);
  // enhanced shadow — deeper offset when 3D view is active
  const shadowOffsetX = view3d ? 4 : 2;
  const shadowOffsetY = view3d ? 6 : 3;
  const shadowBlur   = view3d ? 8 : 4;
  g.fillStyle = view3d ? 'rgba(0,0,0,.45)' : 'rgba(0,0,0,.3)';
  g.beginPath();
  g.arc(shadowOffsetX, shadowOffsetY, BR + (view3d ? 1 : 0), 0, 7);
  g.fill();
  if (view3d) {
    // soft ambient shadow ring
    const sg = g.createRadialGradient(shadowOffsetX, shadowOffsetY, BR * 0.5, shadowOffsetX, shadowOffsetY, BR * 2);
    sg.addColorStop(0, 'rgba(0,0,0,0.25)');
    sg.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = sg;
    g.beginPath();
    g.arc(shadowOffsetX, shadowOffsetY, BR * 2, 0, 7);
    g.fill();
  }
  const isNineBall = gameMode === GAME_MODES.nineBall;
  const nineBallTarget = isNineBall
    && (state === 'aim' || state === 'place' || state === 'bot')
    && b.on && b.n === lowestBallOnTable();
  if (nineBallTarget) {
    g.strokeStyle = '#00f0a8';
    g.lineWidth = 2.5;
    g.beginPath();
    g.arc(0, 0, BR + 4, 0, Math.PI * 2);
    g.stroke();
  }
  g.beginPath();
  g.arc(0, 0, BR, 0, 7);
  g.clip();
  const isStripe = b.n > 8 && !isNineBall;
  const c = b.n === 0 ? WHITE : isNineBall ? NINE_BALL_COLORS[b.n] : COL[b.n > 8 ? b.n - 8 : b.n];
  const isRolling = Math.hypot(b.vx || 0, b.vy || 0) > 0.45;
  if (selectedBallSkin === 'chrome-balls' && isRolling) {
    g.filter = `brightness(${1.06 + Math.sin(performance.now() / 170) * 0.08}) saturate(0.65)`;
  } else if (selectedBallSkin === 'gold-balls') {
    g.filter = 'sepia(.78) saturate(1.35)';
  }
  g.fillStyle = isStripe || b.n === 0 ? WHITE : c;
  g.fillRect(-BR, -BR, 2 * BR, 2 * BR);
  g.filter = 'none';
  if (isStripe) {
    g.fillStyle = c;
    g.fillRect(-BR, -5, 2 * BR, 10);
  }
  if (b.n > 0 && (isNineBall || selectedBallSkin !== 'unmarked-balls')) {
    g.fillStyle = WHITE;
    g.beginPath();
    g.arc(0, 0, 5, 0, 7);
    g.fill();
    g.fillStyle = '#111';
    g.font = 'bold 6.8px system-ui,sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(b.n, 0, 0.5);
  }
  g.fillStyle = 'rgba(255,255,255,.35)';
  g.beginPath();
  g.arc(-3, -3.5, 2.4, 0, 7);
  g.fill();
  if (selectedBallSkin === 'marble-balls') {
    g.strokeStyle = 'rgba(110,220,205,.36)';
    g.lineWidth = 1.4;
    g.beginPath();
    g.arc(-1, 1, BR * 0.72, -2.4, 0.5);
    g.stroke();
  } else if (selectedBallSkin === 'gold-balls') {
    g.strokeStyle = 'rgba(255,230,150,.52)';
    g.lineWidth = 1;
    g.beginPath();
    g.arc(0, 0, BR - .8, -.9, 1.1);
    g.stroke();
  } else if (selectedBallSkin === 'chrome-balls' && isRolling) {
    g.strokeStyle = 'rgba(255,255,255,.62)';
    g.lineWidth = 1.2;
    g.beginPath();
    g.arc(0, 0, BR - 1, -1.5 + Math.sin(performance.now() / 140) * .2, -.4);
    g.stroke();
  }
  g.restore();
}

function drawCueTrail() {
  const trailColors = {
    phantom: '135,205,255',
    inferno: '255,91,36',
    ghost: '100,255,225',
    'legend-cue': '255,215,100'
  };
  const color = trailColors[selectedCue];
  if (!color || !cue || !cue.on || state !== 'rolling' || Math.hypot(cue.vx, cue.vy) < 0.45) {
    cueTrailSamples.length = 0;
    return;
  }
  const now = performance.now();
  const lastSample = cueTrailSamples[cueTrailSamples.length - 1];
  if (!lastSample || Math.hypot(cue.x - lastSample.x, cue.y - lastSample.y) >= 2.8) {
    cueTrailSamples.push({ x: cue.x, y: cue.y, at: now });
  }
  while (cueTrailSamples.length && now - cueTrailSamples[0].at > 500) cueTrailSamples.shift();
  if (cueTrailSamples.length < 2) return;
  g.save();
  g.lineCap = 'round';
  g.lineWidth = selectedCue === 'legend-cue' ? 3.2 : 2.5;
  g.shadowColor = 'rgba(' + color + ',.8)';
  g.shadowBlur = selectedCue === 'legend-cue' ? 12 : 8;
  for (let i = 1; i < cueTrailSamples.length; i++) {
    const previous = cueTrailSamples[i - 1];
    const point = cueTrailSamples[i];
    g.globalAlpha = Math.max(0.03, 1 - (now - point.at) / 500);
    g.strokeStyle = 'rgba(' + color + ',.8)';
    g.beginPath();
    g.moveTo(previous.x, previous.y);
    g.lineTo(point.x, point.y);
    g.stroke();
  }
  g.restore();
}

function draw() {
  g.clearRect(0, 0, W, H);
  g.save();
  if (gameZoom > 1) {
    const zoomCenter = cue && cue.on ? cue : { x: W / 2, y: H / 2 };
    g.translate(W / 2 - zoomCenter.x * gameZoom, H / 2 - zoomCenter.y * gameZoom);
    g.scale(gameZoom, gameZoom);
  }
  const color = (name) => tableColors[name];
  const cushionPolygon = activeTableShape === 'classic'
    ? [[36, 36], [864, 36], [864, 464], [36, 464]]
    : insetPolygon(TABLE_POLYGON, 1.04);
  const feltPolygon = TABLE_POLYGON;

  g.save();
  g.shadowColor = 'rgba(0,0,0,.48)';
  g.shadowBlur = 20;
  g.shadowOffsetY = 10;
  const wood = g.createLinearGradient(0, 8, 0, H - 8);
  wood.addColorStop(0, color('--wood-highlight'));
  wood.addColorStop(.22, color('--wood-upper'));
  wood.addColorStop(.52, color('--wood-center'));
  wood.addColorStop(.82, color('--wood-lower'));
  wood.addColorStop(1, color('--wood-shadow'));
  g.fillStyle = wood;
  if (activeTableShape === 'classic') {
    g.beginPath();
    g.roundRect(8, 8, W - 16, H - 16, 26);
  } else {
    tracePolygon(g, insetPolygon(TABLE_POLYGON, 1.12));
  }
  g.fill();
  g.restore();

  g.strokeStyle = color('--accent-2');
  g.globalAlpha = document.documentElement.dataset.theme === 'light' ? .8 : .62;
  g.lineWidth = 2;
  if (activeTableShape === 'classic') {
    g.beginPath();
    g.roundRect(16, 16, W - 32, H - 32, 21);
  } else {
    tracePolygon(g, insetPolygon(TABLE_POLYGON, 1.09));
  }
  g.stroke();
  g.globalAlpha = 1;

  const cushion = g.createLinearGradient(0, 36, 0, 464);
  cushion.addColorStop(0, color('--cushion-top'));
  cushion.addColorStop(.5, color('--cushion-center'));
  cushion.addColorStop(1, color('--cushion-bottom'));
  g.fillStyle = cushion;
  tracePolygon(g, cushionPolygon);
  g.fill();

  const felt = g.createLinearGradient(0, T, 0, B);
  felt.addColorStop(0, color('--felt-top'));
  felt.addColorStop(.45, color('--felt-center'));
  felt.addColorStop(1, color('--felt-bottom'));
  g.fillStyle = felt;
  tracePolygon(g, feltPolygon);
  g.fill();

  const sheen = g.createRadialGradient(445, 205, 20, 450, 250, 520);
  sheen.addColorStop(0, 'rgba(124,219,154,.09)');
  sheen.addColorStop(1, 'rgba(0,0,0,.16)');
  g.fillStyle = sheen;
  tracePolygon(g, feltPolygon);
  g.fill();

  if (activeTableShape === 'classic') {
    g.strokeStyle = color('--accent-2');
    g.globalAlpha = document.documentElement.dataset.theme === 'light' ? .23 : .2;
    g.lineWidth = 1.5;
    g.beginPath();
    g.moveTo(HEAD_STRING, T);
    g.lineTo(HEAD_STRING, B);
    g.stroke();
    g.globalAlpha = 1;
  }

  g.fillStyle = color('--accent-3');
  g.globalAlpha = document.documentElement.dataset.theme === 'light' ? .82 : .62;
  if (activeTableShape === 'classic') {
    for (const x of [150, 250, 350, 550, 650, 750]) {
      for (const y of [42, 458]) {
        g.beginPath();
        g.arc(x, y, 2, 0, Math.PI * 2);
        g.fill();
      }
    }
    for (const y of [150, 250, 350]) {
      for (const x of [42, 858]) {
        g.beginPath();
        g.arc(x, y, 2, 0, Math.PI * 2);
        g.fill();
      }
    }
  }
  g.globalAlpha = 1;

  const localTurn = onlineMode ? (onlineRole === 'host' ? 0 : 1) : turn;
  const localAimActive = state === 'aim' && (!onlineMode || turn === localTurn);
  const pocketRay = localAimActive ? ray() : null;
  for (const p of POCKETS) {
    const pocketX = p[0] - cue.x;
    const pocketY = p[1] - cue.y;
    const alongAim = pocketRay ? pocketX * pocketRay.dx + pocketY * pocketRay.dy : -1;
    const acrossAim = pocketRay ? Math.abs(pocketX * pocketRay.dy - pocketY * pocketRay.dx) : Infinity;
    const pocketTarget = !!pocketRay && alongAim > 0
      && alongAim <= pocketRay.t + p[2] && acrossAim <= p[2] * 0.75;
    const glowPulse = 0.65 + (Math.sin(performance.now() / 170) + 1) * 0.18;
    const pocket = g.createRadialGradient(p[0] - 3, p[1] - 4, 1, p[0], p[1], p[2]);
    pocket.addColorStop(0, '#030605');
    pocket.addColorStop(.72, '#080d0a');
    pocket.addColorStop(1, '#18231b');
    g.save();
    g.shadowColor = pocketTarget ? 'rgba(0,255,150,.9)' : 'rgba(0,0,0,.5)';
    g.shadowBlur = pocketTarget ? 12 + 10 * glowPulse : 8;
    g.fillStyle = pocket;
    g.beginPath();
    g.arc(p[0], p[1], p[2] - 1, 0, Math.PI * 2);
    g.fill();
    g.restore();
    g.strokeStyle = pocketTarget ? '#38ff9a' : color('--accent-2');
    g.globalAlpha = pocketTarget ? glowPulse : .5;
    g.lineWidth = pocketTarget ? 2.4 : 1.5;
    g.beginPath();
    g.arc(p[0], p[1], p[2] - 2, 0, Math.PI * 2);
    g.stroke();
    g.globalAlpha = 1;
  }

  if (localAimActive) {
    const palette = cuePalettes[selectedCue] || cuePalettes.wood;
    const r = ray();
    const myGroup = groups[turn];
    const liveEightReady = !!myGroup && !balls.some((b) => b.on && b.n !== 8 && b.n > 0 && grp(b.n) === myGroup);
    const hitIsLegal = !r.hit || (
      myGroup
        ? grp(r.hit.n) === myGroup || (r.hit.n === 8 && liveEightReady)
        : r.hit.n !== 8
    );

    // ── Ghost line: cue ball travel path ──────────────────────────
    const ghostX = cue.x + r.dx * r.t;
    const ghostY = cue.y + r.dy * r.t;
    const legalColor   = 'rgba(255,255,255,0.55)';
    const illegalColor = 'rgba(255,90,70,0.60)';
    const lineColor = hitIsLegal ? legalColor : illegalColor;

    g.save();
    // dashed travel line from cue ball to ghost position
    g.setLineDash([5, 7]);
    g.strokeStyle = lineColor;
    g.lineWidth = 1.4;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(cue.x, cue.y);
    g.lineTo(ghostX, ghostY);
    g.stroke();
    g.setLineDash([]);

    // ghost cue ball circle at impact point
    g.strokeStyle = lineColor;
    g.lineWidth = 1.5;
    g.globalAlpha = 0.55;
    g.beginPath();
    g.arc(ghostX, ghostY, BR, 0, Math.PI * 2);
    g.stroke();
    // faint fill so ghost ball reads clearly
    g.fillStyle = hitIsLegal ? 'rgba(255,255,255,0.08)' : 'rgba(255,90,70,0.10)';
    g.fill();
    g.globalAlpha = 1;

    // ── Deflection line: where the object ball goes after impact ──
    if (r.hit) {
      const hx = r.hit.x - ghostX;
      const hy = r.hit.y - ghostY;
      const hl = Math.hypot(hx, hy) || 1;
      const deflectLen = 60;
      const deflectColor = hitIsLegal ? 'rgba(0,240,168,0.55)' : 'rgba(255,90,70,0.45)';
      g.setLineDash([4, 6]);
      g.strokeStyle = deflectColor;
      g.lineWidth = 1.3;
      g.beginPath();
      g.moveTo(r.hit.x, r.hit.y);
      g.lineTo(r.hit.x + hx / hl * deflectLen, r.hit.y + hy / hl * deflectLen);
      g.stroke();
      g.setLineDash([]);
      // small arrowhead at end of deflection line
      const ex = r.hit.x + hx / hl * deflectLen;
      const ey = r.hit.y + hy / hl * deflectLen;
      const ang = Math.atan2(hy, hx);
      g.fillStyle = deflectColor;
      g.beginPath();
      g.moveTo(ex, ey);
      g.lineTo(ex - Math.cos(ang - 0.4) * 7, ey - Math.sin(ang - 0.4) * 7);
      g.lineTo(ex - Math.cos(ang + 0.4) * 7, ey - Math.sin(ang + 0.4) * 7);
      g.closePath();
      g.fill();
    }
    g.restore();

    // ── Cue stick ─────────────────────────────────────────────────
    const pw = Number(document.getElementById('pw').value) / 100;
    const back = 16 + pw * 55;
    const sx = cue.x - Math.cos(aim) * back;
    const sy = cue.y - Math.sin(aim) * back;
    g.save();
    g.shadowColor = palette.glow;
    g.shadowBlur = 8;
    g.strokeStyle = palette.main;
    g.lineWidth = 5;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(sx, sy);
    g.lineTo(sx - Math.cos(aim) * 230, sy - Math.sin(aim) * 230);
    g.stroke();
    g.shadowBlur = 0;
    g.strokeStyle = palette.dark;
    g.lineWidth = 5;
    g.beginPath();
    g.moveTo(sx - Math.cos(aim) * 170, sy - Math.sin(aim) * 170);
    g.lineTo(sx - Math.cos(aim) * 230, sy - Math.sin(aim) * 230);
    g.stroke();
    g.restore();
  }

  const renderAlpha = state !== 'rolling' ? 1
    : onlineMode && onlineRole === 'guest' && remoteStateReceivedAt
      ? Math.min(1, (performance.now() - remoteStateReceivedAt) / remoteStateInterval)
      : Math.min(1, acc / PHYSICS_STEP);
  drawCueTrail();
  for (const b of balls) {
    if (!b.on) continue;
    const x = Number.isFinite(b.renderX) ? b.renderX + (b.x - b.renderX) * renderAlpha : b.x;
    const y = Number.isFinite(b.renderY) ? b.renderY + (b.y - b.renderY) * renderAlpha : b.y;
    drawBall(b, x, y);
  }

  if (state === 'aim' && cue.on && (!onlineMode || turn === (onlineRole === 'host' ? 0 : 1))) {
    g.save();
    g.fillStyle = '#fff';
    g.strokeStyle = 'rgba(0,0,0,.8)';
    g.lineWidth = 1.5;
    g.beginPath();
    g.arc(cue.x + strikePoint.x * BR * 0.58, cue.y + strikePoint.y * BR * 0.58, 2.4, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    g.restore();
  }

  if (state === 'place') {
    const ok = valid(cue.x, cue.y);
    g.strokeStyle = ok ? '#fff' : '#ff6b5e';
    g.lineWidth = 2;
    g.beginPath();
    g.arc(cue.x, cue.y, BR + 4, 0, 7);
    g.stroke();
    if (!cue.on) drawBall(cue, cue.x, cue.y);
    // placement instruction drawn on canvas — visible on all screen sizes
    const label = 'TAP OR DRAG TO PLACE CUE BALL';
    g.save();
    g.font = 'bold 13px system-ui,sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const tw = g.measureText(label).width;
    const px = W / 2, py = B + 22;
    g.fillStyle = 'rgba(0,0,0,0.55)';
    g.beginPath();
    g.roundRect(px - tw / 2 - 10, py - 11, tw + 20, 22, 6);
    g.fill();
    g.fillStyle = ok ? '#00f0a8' : '#ff6b5e';
    g.fillText(label, px, py);
    g.restore();
  }

  // Pocketed ball toasts
  const now = performance.now();
  for (let i = pocketedToasts.length - 1; i >= 0; i--) {
    const toast = pocketedToasts[i];
    const age = now - toast.born;
    if (age > 1400) { pocketedToasts.splice(i, 1); continue; }
    const progress = age / 1400;
    const alpha = progress < 0.15 ? progress / 0.15 : progress > 0.7 ? 1 - (progress - 0.7) / 0.3 : 1;
    const rise = progress * 38;
    g.save();
    g.globalAlpha = alpha;
    drawBall({ n: toast.n }, toast.x, toast.y - rise);
    g.restore();
  }
  g.restore();
}

function valid(x, y) {
  if (!tableContainsBall(x, y)) return false;
  return balls.every((b) => b === cue || !b.on || Math.hypot(b.x - x, b.y - y) >= 2 * BR);
}

function normalizeStrikePoint(x, y) {
  let strikeX = Number.isFinite(Number(x)) ? Number(x) : 0;
  let strikeY = Number.isFinite(Number(y)) ? Number(y) : 0;
  const distance = Math.hypot(strikeX, strikeY);
  if (distance > 1) {
    strikeX /= distance;
    strikeY /= distance;
  }
  return { x: strikeX, y: strikeY };
}

function setStrikePoint(x, y) {
  strikePoint = normalizeStrikePoint(x, y);
  const strikeX = strikePoint.x;
  const strikeY = strikePoint.y;
  const marker = document.getElementById('cue-ball-map-marker');
  const map = document.getElementById('cue-ball-map');
  if (marker) {
    marker.style.left = `${50 + strikeX * 40}%`;
    marker.style.top = `${50 + strikeY * 40}%`;
  }
  if (map) {
    const side = Math.abs(strikeX) < 0.05 ? 'center' : strikeX < 0 ? 'left' : 'right';
    const spin = strikeY < -0.05 ? 'follow' : strikeY > 0.05 ? 'draw' : 'center';
    map.setAttribute('aria-label', `Cue-ball contact: ${side}, ${spin} spin. Drag the marker or use arrow keys.`);
  }
}

function updateZoomToggle() {
  const button = document.getElementById('zoom-toggle');
  if (!button) return;
  const zoomed = gameZoom > 1;
  button.textContent = zoomed ? 'Zoom 1.6×' : 'Zoom 1×';
  button.setAttribute('aria-pressed', String(zoomed));
}

function pointOnTable(x, y) {
  if (gameZoom <= 1) return { x, y };
  const zoomCenter = cue && cue.on ? cue : { x: W / 2, y: H / 2 };
  return {
    x: (x - (W / 2 - zoomCenter.x * gameZoom)) / gameZoom,
    y: (y - (H / 2 - zoomCenter.y * gameZoom)) / gameZoom
  };
}

function pos(e) {
  const r = cv.getBoundingClientRect();
  if (isPortraitMobile()) {
    const rotatedX = (e.clientX - r.left) / r.width;
    const rotatedY = (e.clientY - r.top) / r.height;
    return pointOnTable(rotatedY * W, (1 - rotatedX) * H);
  }
  return pointOnTable(
    (e.clientX - r.left) * W / r.width,
    (e.clientY - r.top) * H / r.height
  );
}

function angularDifference(next, current) {
  return Math.atan2(Math.sin(next - current), Math.cos(next - current));
}

function pointerAimAngle(point) {
  return aimHandleActive
    ? Math.atan2(cue.y - point.y, cue.x - point.x)
    : Math.atan2(point.y - cue.y, point.x - cue.x);
}

function isPortraitMobile() {
  return window.matchMedia('(max-width: 680px) and (orientation: portrait)').matches;
}

function track(e) {
  if (!document.getElementById('game-screen').classList.contains('active')) return;
  if (state !== 'aim' && state !== 'place') return;
  if (!canActOnCurrentTurn()) return;
  if (state === 'aim') {
    if (e.pointerId !== aimPointerId) return;
    ptr = pos(e);
    if (aimPointerStartAngle === null && Math.hypot(ptr.x - cue.x, ptr.y - cue.y) >= 2 * BR) {
      aimPointerStartAngle = pointerAimAngle(ptr);
      aimPointerStartAim = aim;
    } else if (aimPointerStartAngle !== null) {
      const pointerAngle = pointerAimAngle(ptr);
      aim = aimPointerStartAim
        + angularDifference(pointerAngle, aimPointerStartAngle) * aimPointerSensitivity;
    }
    if (onlineMode) {
      window.FeltoraOnline.send({ type: 'aim', angle: aim });
    }
  } else if (state === 'place') {
    if (placePointerId !== null && e.pointerId !== placePointerId) return;
    ptr = pos(e);
    if (valid(ptr.x, ptr.y)) {
      cue.x = ptr.x;
      cue.y = ptr.y;
      cue.on = true;
    }
  }
}

cv.addEventListener('pointermove', track);
cv.addEventListener('pointerdown', (e) => {
  if (!document.getElementById('game-screen').classList.contains('active')) return;
  if (!canActOnCurrentTurn()) return;
  if (state === 'aim') {
    aimPointerId = e.pointerId;
    const point = pos(e);
    const directionX = Math.cos(aim);
    const directionY = Math.sin(aim);
    const behind = (point.x - cue.x) * directionX + (point.y - cue.y) * directionY;
    const across = Math.abs((point.x - cue.x) * directionY - (point.y - cue.y) * directionX);
    const pullback = 16 + Number(document.getElementById('pw').value) * 0.55;
    aimHandleActive = behind <= -10 && behind >= -(pullback + 240) && across <= 18;
    aimPointerStartAim = aim;
    aimPointerStartAngle = Math.hypot(point.x - cue.x, point.y - cue.y) >= 2 * BR
      ? pointerAimAngle(point)
      : null;
    aimPointerSensitivity = e.pointerType === 'touch' ? 0.4 : 0.55;
  }
  else if (state === 'place') placePointerId = e.pointerId;
  else return;
  cv.setPointerCapture(e.pointerId);
  track(e);
});
cv.addEventListener('pointerup', (e) => {
  if (e.pointerId === aimPointerId) {
    track(e);
    aimPointerId = null;
    aimHandleActive = false;
    aimPointerStartAngle = null;
  }
  if (e.pointerId === placePointerId) {
    track(e);
    placePointerId = null;
    if (valid(cue.x, cue.y)) {
      if (onlineMode && onlineRole === 'guest') {
        window.FeltoraOnline.send({ type: 'place', x: cue.x, y: cue.y });
      }
      state = 'aim';
      aim = Math.atan2(TABLE_CENTER_Y - cue.y, FOOT_SPOT - cue.x);
      msg = '';
      turnRemaining = TURN_DURATION;
    } else {
      msg = 'Choose an open spot on the table.';
    }
    ui();
  }
});
cv.addEventListener('pointercancel', (e) => {
  if (e.pointerId === aimPointerId) {
    aimPointerId = null;
    aimHandleActive = false;
    aimPointerStartAngle = null;
  }
  if (e.pointerId === placePointerId) placePointerId = null;
});

const zoomToggle = document.getElementById('zoom-toggle');
zoomToggle.addEventListener('click', () => {
  gameZoom = gameZoom > 1 ? 1 : 1.6;
  updateZoomToggle();
});

const spinToggle = document.getElementById('spin-toggle');
const spinPanel = document.getElementById('spin-panel');
const cueBallMap = document.getElementById('cue-ball-map');
spinToggle.addEventListener('click', () => {
  spinPanel.hidden = !spinPanel.hidden;
  spinToggle.setAttribute('aria-expanded', String(!spinPanel.hidden));
  if (!spinPanel.hidden) cueBallMap.focus();
});
document.getElementById('spin-close').addEventListener('click', () => {
  spinPanel.hidden = true;
  spinToggle.setAttribute('aria-expanded', 'false');
  spinToggle.focus();
});
document.getElementById('spin-reset').addEventListener('click', () => setStrikePoint(0, 0));

let spinPointerId = null;
function moveStrikePoint(event) {
  const bounds = cueBallMap.getBoundingClientRect();
  const x = ((event.clientX - bounds.left) / bounds.width) * 2 - 1;
  const y = ((event.clientY - bounds.top) / bounds.height) * 2 - 1;
  setStrikePoint(x, y);
}
cueBallMap.addEventListener('pointerdown', (event) => {
  spinPointerId = event.pointerId;
  cueBallMap.setPointerCapture(event.pointerId);
  moveStrikePoint(event);
});
cueBallMap.addEventListener('pointermove', (event) => {
  if (event.pointerId === spinPointerId) moveStrikePoint(event);
});
cueBallMap.addEventListener('pointerup', (event) => {
  if (event.pointerId === spinPointerId) spinPointerId = null;
});
cueBallMap.addEventListener('pointercancel', (event) => {
  if (event.pointerId === spinPointerId) spinPointerId = null;
});
cueBallMap.addEventListener('keydown', (event) => {
  const step = event.shiftKey ? 0.2 : 0.08;
  let x = strikePoint.x;
  let y = strikePoint.y;
  if (event.key === 'ArrowLeft') x -= step;
  else if (event.key === 'ArrowRight') x += step;
  else if (event.key === 'ArrowUp') y -= step;
  else if (event.key === 'ArrowDown') y += step;
  else if (event.key === 'Home') { x = 0; y = 0; }
  else return;
  event.preventDefault();
  setStrikePoint(x, y);
});

const powerBox = document.getElementById('power-box');
powerBox.addEventListener('pointerdown', (event) => {
  if (state !== 'aim' || !canActOnCurrentTurn()) return;
  event.preventDefault();
  powerPointerActive = true;
  powerPointerId = event.pointerId;
  powerPullStart = { x: event.clientX, y: event.clientY };
  powerStartingValue = Number(document.getElementById('pw').value);
  powerPullAxis = null;
  powerBox.classList.add('power-charging');
  powerBox.setPointerCapture(event.pointerId);
});
powerBox.addEventListener('pointermove', (event) => {
  if (powerPointerActive && event.pointerId === powerPointerId) {
    updatePulledPower(event.clientX, event.clientY);
  }
});
powerBox.addEventListener('pointerup', (event) => {
  if (!powerPointerActive || event.pointerId !== powerPointerId) return;
  updatePulledPower(event.clientX, event.clientY);
  powerPointerActive = false;
  powerPointerId = null;
  powerPullStart = null;
  powerPullAxis = null;
  powerBox.classList.remove('power-charging');
  if (state === 'aim' && canActOnCurrentTurn()) shoot();
});
powerBox.addEventListener('pointercancel', (event) => {
  if (event.pointerId !== powerPointerId) return;
  powerPointerActive = false;
  powerPointerId = null;
  powerPullStart = null;
  powerPullAxis = null;
  powerBox.classList.remove('power-charging');
});

document.getElementById('back-to-lobby').addEventListener('click', () => {
  if (onlineMode) {
    cancelOnlineTableVote();
    window.FeltoraOnline.destroy();
    onlineMode = false;
    restoreLocalOnlineIdentity();
    onlineRole = null;
    document.getElementById('voice-toggle-btn').hidden = true;
    updateLobbyForOnline(false);
  }
  showScreen('lobby');
});
document.getElementById('results-lobby').addEventListener('click', () => {
  if (onlineMode) {
    cancelOnlineTableVote();
    window.FeltoraOnline.destroy();
    onlineMode = false;
    restoreLocalOnlineIdentity();
    onlineRole = null;
    document.getElementById('voice-toggle-btn').hidden = true;
    updateLobbyForOnline(false);
  }
  showScreen('lobby');
});
document.getElementById('rank-up-continue').addEventListener('click', () => {
  document.getElementById('rank-up-overlay').hidden = true;
});
function showRematchModal(onConfirm) {
  const modal = document.getElementById('rematch-modal');
  if (!modal) { onConfirm(); return; }
  modal.hidden = false;
  const confirm = document.getElementById('rematch-confirm');
  const cancel  = document.getElementById('rematch-cancel');
  function cleanup() { modal.hidden = true; confirm.onclick = null; cancel.onclick = null; }
  confirm.onclick = () => { cleanup(); onConfirm(); };
  cancel.onclick  = () => { cleanup(); };
}

document.getElementById('rematch').addEventListener('click', () => {
  // Bot rematch: auto-start immediately, no prompt needed
  if (botMode) { newGame({ mode: gameMode, tableShape: botMatchTableShape }); return; }
  showRematchModal(() => {
    if (onlineMode) {
      if (onlineRole === 'host') {
        window.FeltoraOnline.send({ type: 'rematch', mode: gameMode, tableShape: onlineSelectedTableShape });
        newGame({ mode: gameMode, tableShape: onlineSelectedTableShape });
        sendOnlineState();
      } else {
        window.FeltoraOnline.send({ type: 'rematch-request', name: playerNames[onlineLocalPlayer] });
        document.getElementById('rematch').textContent = 'Waiting for host…';
        document.getElementById('rematch').disabled = true;
        setTimeout(() => {
          const btn = document.getElementById('rematch');
          if (btn.disabled && btn.textContent === 'Waiting for host…') {
            btn.textContent = 'Rematch'; btn.disabled = false;
          }
        }, 30000);
      }
    } else {
      newGame({ mode: gameMode });
    }
  });
});
function adjustAim(direction) {
  if (state !== 'aim' || !canActOnCurrentTurn()) return;
  aim += direction * Math.PI / 360;
  if (onlineMode) window.FeltoraOnline.send({ type: 'aim', angle: aim });
}

document.getElementById('aim-left').addEventListener('click', () => adjustAim(-1));
document.getElementById('aim-right').addEventListener('click', () => adjustAim(1));

function togglePushOut() {
  if (state !== 'aim' || !canActOnCurrentTurn() || !pushOutAvailable || gameMode !== GAME_MODES.nineBall) return;
  pushOutArmed = !pushOutArmed;
  if (onlineMode && onlineRole === 'guest') {
    window.FeltoraOnline.send({ type: 'push-out-toggle', armed: pushOutArmed });
  } else if (onlineMode && onlineRole === 'host') {
    sendOnlineState();
  }
  ui();
}

function choosePushOut(takeShot) {
  if (state !== 'pushout-choice' || !pushOutChoicePending) return;
  if (onlineMode && onlineRole === 'guest') {
    window.FeltoraOnline.send({ type: 'push-out-choice', takeShot });
    return;
  }
  pushOutChoicePending = false;
  pushOutAvailable = false;
  pushOutArmed = false;
  turn = takeShot ? turn : 1 - turn;
  state = 'aim';
  aim = Math.atan2(TABLE_CENTER_Y - cue.y, FOOT_SPOT - cue.x);
  turnRemaining = TURN_DURATION;
  msg = takeShot ? `${playerNames[turn]} takes the shot.` : `${playerNames[turn]} receives the shot back.`;
  ui();
  if (onlineMode && onlineRole === 'host') sendOnlineState();
  scheduleBotTurn();
}

function resolveThreeBallBreak(acceptTable) {
  if (state !== 'threeball-choice' || !threeBallChoicePending) return;
  if (onlineMode && onlineRole === 'guest') {
    window.FeltoraOnline.send({ type: 'three-ball-break-choice', acceptTable });
    return;
  }
  threeBallChoicePending = false;
  pushOutArmed = false;
  if (acceptTable) {
    pushOutAvailable = false;
    msg = `${playerNames[turn]} accepts the table.`;
  } else {
    turn = 1 - turn;
    pushOutAvailable = true;
    msg = `Break returned. ${playerNames[turn]} may play a push-out.`;
  }
  state = 'aim';
  aim = Math.atan2(TABLE_CENTER_Y - cue.y, FOOT_SPOT - cue.x);
  turnRemaining = TURN_DURATION;
  ui();
  if (onlineMode && onlineRole === 'host') sendOnlineState();
  scheduleBotTurn();
}

document.getElementById('push-out-toggle').addEventListener('click', togglePushOut);
document.getElementById('push-out-take').addEventListener('click', () => choosePushOut(true));
document.getElementById('push-out-return').addEventListener('click', () => choosePushOut(false));
document.getElementById('three-ball-accept').addEventListener('click', () => resolveThreeBallBreak(true));
document.getElementById('three-ball-return').addEventListener('click', () => resolveThreeBallBreak(false));

const gameTools = document.querySelector('.game-tools');
const focusViewButton = document.getElementById('focus-view-btn');
const gameFeedback = document.getElementById('game-feedback');
let gameFeedbackTimer = 0;

function announceGameAction(message, duration = 2400) {
  window.clearTimeout(gameFeedbackTimer);
  gameFeedback.textContent = message;
  gameFeedback.classList.add('visible');
  gameFeedbackTimer = window.setTimeout(() => {
    gameFeedback.classList.remove('visible');
    gameFeedback.textContent = '';
  }, duration);
}

focusViewButton.addEventListener('click', () => {
  const enabled = focusViewButton.getAttribute('aria-pressed') !== 'true';
  document.getElementById('game-screen').classList.toggle('focus-layout', enabled);
  focusViewButton.setAttribute('aria-pressed', String(enabled));
  gameTools.open = false;
});

document.getElementById('snapshot-btn').addEventListener('click', async () => {
  try {
    const blob = await new Promise((resolve, reject) => {
      cv.toBlob((image) => {
        if (image) resolve(image);
        else reject(new Error('The browser returned an empty image.'));
      }, 'image/png');
    });
    const fileName = `feltora-table-${Date.now()}.png`;
    const file = typeof File === 'function' ? new File([blob], fileName, { type: 'image/png' }) : null;
    if (file && typeof navigator.share === 'function' && navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title: 'FELTORA table' });
        announceGameAction('Table image ready to save or share.');
        gameTools.open = false;
        return;
      } catch (error) {
        if (error?.name === 'AbortError') {
          gameTools.open = false;
          return;
        }
        console.warn('Native image sharing failed; opening the image instead.', error);
      }
    }
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    link.target = '_blank';
    link.rel = 'noopener';
    document.body.append(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 60000);
    announceGameAction('Table image opened or downloaded.');
  } catch (error) {
    if (error?.name === 'AbortError') {
      gameTools.open = false;
      return;
    }
    console.warn('Table snapshot could not be saved or shared.', error);
    announceGameAction('Could not save the table image.');
  }
  gameTools.open = false;
});

function updateProfileName(value) {
  const cleanName = value.trim().replace(/\s+/g, ' ').slice(0, 18);
  if (!cleanName) return;
  playerNames[0] = cleanName;
  document.getElementById('profile-name').textContent = cleanName;
  document.getElementById('room-player-name').textContent = cleanName;
  document.querySelector('#player-card-0 .player-title').textContent = cleanName;
  try {
    localStorage.setItem('feltora-display-name', cleanName);
  } catch (error) {
    console.warn('Display name could not be saved.', error);
  }
  ui();
}

const displayNameInput = document.getElementById('display-name');
displayNameInput.addEventListener('input', () => {
  const cleaned = displayNameInput.value.trim().replace(/\s+/g, ' ').slice(0, 18);
  if (cleaned) updateProfileName(cleaned);
});
displayNameInput.addEventListener('change', () => {
  const username = window.FeltoraAuth && window.FeltoraAuth.currentUser();
  if (username) window.FeltoraAuth.update({ displayName: playerNames[0] });
});

const profileTabs = [...document.querySelectorAll('[data-profile-tab]')];
const activateProfileTab = (tab, focus = false) => {
  const selectedTab = tab.dataset.profileTab;
  profileTabs.forEach((item) => {
    const selected = item === tab;
    item.classList.toggle('active', selected);
    item.setAttribute('aria-selected', String(selected));
    item.tabIndex = selected ? 0 : -1;
  });
  document.querySelectorAll('[data-profile-pane]').forEach((pane) => {
    pane.hidden = pane.dataset.profilePane !== selectedTab;
  });
  if (focus) tab.focus();
};

profileTabs.forEach((tab, index) => {
  tab.addEventListener('click', () => activateProfileTab(tab));
  tab.addEventListener('keydown', (event) => {
    let nextIndex;
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') nextIndex = (index + 1) % profileTabs.length;
    else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') nextIndex = (index - 1 + profileTabs.length) % profileTabs.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = profileTabs.length - 1;
    else return;
    event.preventDefault();
    activateProfileTab(profileTabs[nextIndex], true);
  });
});

document.getElementById('theme-toggle').addEventListener('click', () => {
  const current = document.body.dataset.theme === 'dark' ? 'dark' : 'light';
  applyTheme(current === 'dark' ? 'light' : 'dark');
});
powerBox.addEventListener('keydown', (event) => {
  if (state !== 'aim' || !canActOnCurrentTurn()) return;
  if (['ArrowLeft', 'ArrowDown'].includes(event.key)) {
    event.preventDefault();
    setPower(Number(document.getElementById('pw').value) - 5);
  } else if (['ArrowRight', 'ArrowUp'].includes(event.key)) {
    event.preventDefault();
    setPower(Number(document.getElementById('pw').value) + 5);
  } else if (event.key === 'Home') {
    event.preventDefault();
    setPower(0);
  } else if (event.key === 'End') {
    event.preventDefault();
    setPower(100);
  } else if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault();
    shoot();
  }
});

document.querySelectorAll('[data-cue]').forEach((button) => {
  button.addEventListener('click', () => setCueStyle(button.dataset.cue, true));
});

document.querySelectorAll('[data-felt]').forEach((button) => {
  button.addEventListener('click', () => setFelt(button.dataset.felt, true));
});

document.getElementById('toggle-3d').addEventListener('click', toggle3D);

document.querySelectorAll('[data-avatar]').forEach((button) => {
  button.addEventListener('click', () => setProfileAvatar(button.dataset.avatar, true));
});

document.querySelectorAll('[data-bot]').forEach((button) => {
  button.addEventListener('click', () => {
    botMascot = window.FeltoraMascots.resolve(button.dataset.bot).id;
    updateAvatarDisplays();
  });
});

document.getElementById('play-bot').addEventListener('click', (event) => {
  const cfg    = document.getElementById('bot-config');
  const onCfg  = document.getElementById('online-config');
  onCfg.hidden = true;
  document.getElementById('play-online').setAttribute('aria-expanded', 'false');
  cfg.hidden = !cfg.hidden;
  document.querySelectorAll('[data-bot-table]').forEach((button) => {
    const selected = button.dataset.botTable === botMatchTableShape;
    button.setAttribute('aria-pressed', String(selected));
  });
  event.currentTarget.setAttribute('aria-expanded', String(!cfg.hidden));
});

document.querySelectorAll('[data-bot-table]').forEach((button) => {
  button.addEventListener('click', () => {
    const shape = button.dataset.botTable;
    if (!['classic', 'hexagon-table', 'pentagon-table'].includes(shape)) return;
    botMatchTableShape = shape;
    document.querySelectorAll('[data-bot-table]').forEach((option) => {
      option.setAttribute('aria-pressed', String(option === button));
    });
  });
});

document.getElementById('game-mode').addEventListener('change', (event) => {
  gameMode = normalizeGameMode(event.currentTarget.value);
  updateGameModeLabels();
});

function updateLobbyOpponent() {
  const secondSeat = document.querySelectorAll('.room-seat')[1];
  const name  = secondSeat.querySelector('.seat-copy strong');
  const note  = secondSeat.querySelector('.seat-copy small');
  const badge = secondSeat.querySelector('.seat-badge');
  const roomNote = document.querySelector('.room-note');
  document.getElementById('mode-label').textContent = onlineMode ? 'Online' : botMode ? 'Vs bot' : 'Online';
  if (botMode) {
    const mascot = window.FeltoraMascots.resolve(botMascot);
    name.textContent  = `${mascot.name} (Bot)`;
    note.textContent  = `${botDifficulty[0].toUpperCase()}${botDifficulty.slice(1)} AI · Ready`;
    badge.textContent = 'AI';
    badge.classList.remove('open');
    roomNote.textContent = `${mascot.name} plays against you at ${botDifficulty} difficulty.`;
  } else {
    name.textContent  = 'Waiting…';
    note.textContent  = 'No opponent yet';
    badge.textContent = 'OPEN';
    badge.classList.add('open');
    roomNote.textContent = 'Create or join a spot to play online.';
  }
}

document.getElementById('start-bot-match').addEventListener('click', () => {
  gameMode = normalizeGameMode(document.getElementById('game-mode').value);
  botDifficulty = document.getElementById('bot-difficulty').value;
  const mascot = window.FeltoraMascots.resolve(botMascot);
  if (onlineLocalPlayer === 1) restoreLocalOnlineIdentity();
  botMode = true;
  onlineMode = false;
  onlineRole = null;
  onlineLocalPlayer = 0;
  playerNames[1] = `${mascot.name} · ${botDifficulty[0].toUpperCase()}${botDifficulty.slice(1)} Bot`;
  playerAvatars[1] = mascot.id;
  document.getElementById('voice-toggle-btn').hidden = true;
  updateLobbyOpponent();
  updateAvatarDisplays();
  newGame({ tableShape: botMatchTableShape });
});

// ── Online lobby UI ──────────────────────────────────────────────
function updateLobbyForOnline(online, code) {
  const dot  = document.getElementById('presence-dot');
  const text = document.getElementById('room-state-text');
  const note = document.querySelector('.room-note');
  if (online) {
    dot.style.background = '#22cc66';
    text.textContent = 'ONLINE';
    note.textContent = code ? `Spot code: ${code}` : 'Connected online.';
  } else {
    dot.style.removeProperty('background');
    text.textContent = 'WAITING';
    note.textContent = 'Create or join a spot to play online.';
  }
}

function setOnlineSeat(name, avatar) {
  document.getElementById('seat-1-name').textContent = name;
  document.getElementById('seat-1-note').textContent = 'Online · Ready';
  document.getElementById('seat-1-badge').textContent = 'ONLINE';
  document.getElementById('seat-1-badge').classList.remove('open');
  const avatarEl = document.getElementById('seat-1-avatar');
  avatarEl.innerHTML = window.FeltoraMascots.render(avatar);
  avatarEl.classList.remove('guest');
}

// Online tab switching
let spotsPollingTimer = null;

function applySpotsList(spots) {
  const list = document.getElementById('live-spots-list');
  if (!list) return;
  const registryAvailable = window.FeltoraOnline?.isSpotRegistryAvailable?.() !== false;
  const header = document.createElement('div');
  header.className = 'spots-header';
  const dot = document.createElement('span');
  dot.className = `spots-live-dot${registryAvailable ? '' : ' unavailable'}`;
  dot.title = registryAvailable ? 'Live' : 'Spot discovery unavailable';
  const hint = document.createElement('span');
  hint.className = 'online-hint';
  hint.style.margin = '0';
  header.append(dot, hint);
  list.replaceChildren(header);
  if (!spots || !spots.length) {
    hint.textContent = registryAvailable
      ? 'No open spots yet — ask a friend to create one'
      : 'Live spot discovery is unavailable. Ask your friend for the six-character room code.';
    return;
  }

  hint.classList.add('mini-label');
  hint.textContent = registryAvailable
    ? `${spots.length} open spot${spots.length !== 1 ? 's' : ''}`
    : 'Saved spots on this device only · cross-device discovery unavailable';
  for (const spot of spots) {
    const button = document.createElement('button');
    button.className = 'spot-card';
    button.type = 'button';
    button.dataset.spotCode = String(spot.code || '');
    const avatar = document.createElement('span');
    avatar.className = 'spot-card-avatar';
    if (window.FeltoraMascots) avatar.innerHTML = window.FeltoraMascots.render(spot.avatar);
    const info = document.createElement('span');
    info.className = 'spot-card-info';
    const name = document.createElement('strong');
    name.textContent = String(spot.name || 'Player');
    const note = document.createElement('small');
    note.textContent = 'Waiting for opponent · tap to join';
    info.append(name, note);
    const join = document.createElement('span');
    join.className = 'spot-card-join';
    join.textContent = 'Join →';
    button.append(avatar, info, join);
    list.append(button);
  }
  list.querySelectorAll('[data-spot-code]').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.getElementById('join-code-input').value = btn.dataset.spotCode;
      document.getElementById('join-code-input').focus();
    });
  });
}

function startSpotsPolling() {
  stopSpotsPolling();
  const list = document.getElementById('live-spots-list');
  if (list) list.innerHTML = '<div class="spots-header"><span class="spots-live-dot"></span><span class="online-hint" style="margin:0">Scanning…</span></div>';
  // try real-time SSE first
  if (window.FeltoraOnline && window.FeltoraOnline.subscribeSpots) {
    window.FeltoraOnline.subscribeSpots(applySpotsList);
  }
  // also do an immediate fetch + poll every 4s as fallback
  renderOpenSpots();
  spotsPollingTimer = setInterval(renderOpenSpots, 4000);
}

function stopSpotsPolling() {
  if (spotsPollingTimer !== null) { clearInterval(spotsPollingTimer); spotsPollingTimer = null; }
  if (window.FeltoraOnline && window.FeltoraOnline.unsubscribeSpots) {
    window.FeltoraOnline.unsubscribeSpots();
  }
}

const ONLINE_VOTE_SHAPES = new Set(['classic', 'hexagon-table', 'pentagon-table']);
const ONLINE_TABLE_VOTE_DURATION = 20000;

function onlineTableName(shape) {
  return shape === 'hexagon-table' ? 'Hexagon'
    : shape === 'pentagon-table' ? 'Pentagon'
      : 'Classic';
}

function renderOnlineTableVote(remainingMs = Math.max(0, onlineTableVoteDeadline - Date.now())) {
  const panel = document.getElementById('online-table-vote');
  if (!panel) return;
  panel.hidden = !onlineTableVoteActive;
  if (!onlineTableVoteActive) return;
  const localVote = onlineRole === 'guest' ? onlineLocalTableVote : onlineTableVotes[0];
  panel.querySelectorAll('[data-vote-table]').forEach((button) => {
    button.setAttribute('aria-pressed', String(button.dataset.voteTable === localVote));
    button.disabled = !onlineTableVoteActive;
  });
  const status = document.getElementById('online-table-vote-status');
  const counts = document.getElementById('online-table-vote-counts');
  const seconds = Math.max(0, Math.ceil(remainingMs / 1000));
  if (status) status.textContent = `Match starts in ${seconds}s. Non-Classic tables need matching votes; otherwise it starts Classic.`;
  if (counts) {
    const voteText = (index) => onlineTableVotes[index] ? onlineTableName(onlineTableVotes[index]) : 'no vote';
    counts.textContent = `Host: ${voteText(0)} · Guest: ${voteText(1)}`;
  }
}

function sendOnlineTableVoteState() {
  if (!onlineMode || onlineRole !== 'host' || !onlineTableVoteActive) return;
  window.FeltoraOnline.send({
    type: 'table-vote-state',
    votes: [...onlineTableVotes],
    remainingMs: Math.max(0, onlineTableVoteDeadline - Date.now())
  });
}

function clearOnlineTableVote() {
  onlineTableVoteActive = false;
  if (onlineTableVoteTimer !== null) {
    clearInterval(onlineTableVoteTimer);
    onlineTableVoteTimer = null;
  }
  onlineTableVotes = [null, null];
  onlineLocalTableVote = null;
  renderOnlineTableVote();
}

function cancelOnlineTableVote(message) {
  clearOnlineTableVote();
  const note = document.querySelector('.room-note');
  if (message && note) note.textContent = message;
}

function finishOnlineTableVote() {
  if (!onlineTableVoteActive || onlineRole !== 'host') return;
  const agreedBeforeTimeout = Date.now() < onlineTableVoteDeadline
    && onlineTableVotes[0] !== null
    && onlineTableVotes[0] === onlineTableVotes[1];
  onlineSelectedTableShape = agreedBeforeTimeout ? onlineTableVotes[0] : 'classic';
  const votes = [...onlineTableVotes];
  const mode = gameMode;
  clearOnlineTableVote();
  window.FeltoraOnline.send({
    type: 'table-vote-result',
    mode,
    tableShape: onlineSelectedTableShape,
    votes
  });
  document.querySelector('.room-note').textContent =
    `${onlineTableName(onlineSelectedTableShape)} table selected. Starting match…`;
  startOnlineGame(mode);
}

function beginOnlineTableVote() {
  clearOnlineTableVote();
  onlineTableVotes = [null, null];
  onlineLocalTableVote = null;
  onlineTableVoteActive = true;
  onlineTableVoteDeadline = Date.now() + ONLINE_TABLE_VOTE_DURATION;
  renderOnlineTableVote();
  window.FeltoraOnline.send({
    type: 'table-vote-start',
    durationMs: ONLINE_TABLE_VOTE_DURATION
  });
  sendOnlineTableVoteState();
  onlineTableVoteTimer = setInterval(() => {
    const remaining = onlineTableVoteDeadline - Date.now();
    renderOnlineTableVote(remaining);
    if (remaining <= 0) {
      finishOnlineTableVote();
      return;
    }
    sendOnlineTableVoteState();
  }, 1000);
  window.FeltoraOnline.onConnectionLost(() => {
    if (onlineTableVoteActive) {
      window.FeltoraOnline.send({ type: 'table-vote-cancel' });
      cancelOnlineTableVote('Connection lost during table vote. Reconnect and create a new spot.');
    }
    showReconnectBanner(true);
  });
  window.FeltoraOnline.onConnectionRestored(() => {
    showReconnectBanner(false);
    if (onlineRole === 'host') {
      if (onlineTableVoteActive) sendOnlineTableVoteState();
      else if (document.getElementById('game-screen').classList.contains('active')) sendOnlineState();
    }
  });
}

function castOnlineTableVote(shape) {
  if (!onlineTableVoteActive || !ONLINE_VOTE_SHAPES.has(shape)) return;
  if (onlineRole === 'host') {
    if (Date.now() >= onlineTableVoteDeadline) {
      finishOnlineTableVote();
      return;
    }
    onlineTableVotes[0] = shape;
    renderOnlineTableVote();
    sendOnlineTableVoteState();
    if (onlineTableVotes[0] === onlineTableVotes[1]) finishOnlineTableVote();
  } else if (onlineRole === 'guest') {
    onlineLocalTableVote = shape;
    onlineTableVotes[1] = shape;
    renderOnlineTableVote();
    window.FeltoraOnline.send({ type: 'table-vote', shape });
  }
}

document.querySelectorAll('[data-vote-table]').forEach((button) => {
  button.addEventListener('click', () => castOnlineTableVote(button.dataset.voteTable));
});

document.getElementById('tab-host').addEventListener('click', () => {
  document.getElementById('tab-host').classList.add('active');
  document.getElementById('tab-join').classList.remove('active');
  document.getElementById('online-host-panel').hidden = false;
  document.getElementById('online-join-panel').hidden = true;
  stopSpotsPolling();
});

document.getElementById('tab-join').addEventListener('click', () => {
  document.getElementById('tab-join').classList.add('active');
  document.getElementById('tab-host').classList.remove('active');
  document.getElementById('online-join-panel').hidden = false;
  document.getElementById('online-host-panel').hidden = true;
  startSpotsPolling();
});

function renderOpenSpots() {
  const list = document.getElementById('live-spots-list');
  if (!list) return;
  const dot = '<span class="spots-live-dot" title="Live"></span>';
  // show scanning state immediately while fetch is in flight
  if (!list.querySelector('.spot-card')) {
    list.innerHTML = `<div class="spots-header">${dot}<span class="online-hint" style="margin:0">Scanning…</span></div>`;
  }
  const spotsPromise = window.FeltoraOnline ? window.FeltoraOnline.getOpenSpots() : Promise.resolve([]);
  Promise.resolve(spotsPromise).then((spots) => {
    if (!list.isConnected) return;
    applySpotsList(spots);
  }).catch(() => {
    list.innerHTML = `<div class="spots-header">${dot}<span class="online-hint" style="margin:0">Could not reach server — enter code manually below</span></div>`;
  });
}

document.getElementById('play-online').addEventListener('click', () => {
  const cfg = document.getElementById('online-config');
  const botCfg = document.getElementById('bot-config');
  botCfg.hidden = true;
  document.getElementById('play-bot').setAttribute('aria-expanded', 'false');
  cfg.hidden = !cfg.hidden;
  document.getElementById('play-online').setAttribute('aria-expanded', String(!cfg.hidden));
  // stop polling if panel is being closed
  if (cfg.hidden) stopSpotsPolling();
});

document.getElementById('btn-create-room').addEventListener('click', () => {
  gameMode = normalizeGameMode(document.getElementById('game-mode').value);
  updateGameModeLabels();
  const btn = document.getElementById('btn-create-room');
  btn.disabled = true;
  btn.querySelector('span').textContent = 'Creating…';

  window._feltoraLocalName   = playerNames[0];
  window._feltoraLocalAvatar = playerAvatars[0];

  window.FeltoraOnline.host(
    (code) => {
      btn.disabled = false;
      btn.querySelector('span').textContent = 'Create Spot';
      document.getElementById('room-code-value').textContent = code;
      document.getElementById('room-code-display').hidden = false;
      document.getElementById('host-status').textContent = 'Spot open — waiting for opponent…';
      // hide tabs so host can't accidentally switch to the join panel
      document.getElementById('online-tabs').hidden = true;
      // populate spot card with host identity
      document.getElementById('spot-host-name').textContent = playerNames[0];
      document.getElementById('spot-host-avatar').innerHTML = window.FeltoraMascots.render(playerAvatars[0]);
      updateLobbyForOnline(true, code);
    },
    (peerName, peerAvatar) => {
      document.getElementById('host-status').textContent = `${peerName} joined! Starting…`;
      setOnlineSeat(peerName, peerAvatar);
      onlineMode = true;
      onlineRole = 'host';
      onlineLocalPlayer = 0;
      botMode = false;
      playerNames[1] = peerName;
      playerAvatars[1] = peerAvatar;
      updateAvatarDisplays();
      document.getElementById('host-status').textContent = `${peerName} joined — vote for a table together.`;
      beginOnlineTableVote();
    },
    () => handlePeerLeft(),
    (m) => handleOnlineMsg(m)
  );
});

document.getElementById('btn-copy-code').addEventListener('click', () => {
  const code = document.getElementById('room-code-value').textContent;
  navigator.clipboard.writeText(code).catch(() => {});
  const btn = document.getElementById('btn-copy-code');
  btn.textContent = '✔';
  setTimeout(() => { btn.textContent = '⎘'; }, 1500);
});

document.getElementById('btn-cancel-spot').addEventListener('click', () => {
  cancelOnlineTableVote();
  window.FeltoraOnline.destroy();
  onlineMode = false;
  onlineRole = null;
  updateLobbyForOnline(false);
  // restore the host panel to initial state
  document.getElementById('room-code-display').hidden = true;
  document.getElementById('online-tabs').hidden = false;
  document.getElementById('host-status').textContent = 'Waiting for opponent to join…';
  const createBtn = document.getElementById('btn-create-room');
  createBtn.disabled = false;
  createBtn.querySelector('span').textContent = 'Create Spot';
});

document.getElementById('btn-join-room').addEventListener('click', () => {
  const code = document.getElementById('join-code-input').value.trim().toUpperCase();
  const errEl = document.getElementById('join-error');
  errEl.hidden = true;
  if (code.length !== 6) {
    errEl.textContent = 'Enter the full 6-character code.';
    errEl.hidden = false;
    return;
  }
  const btn = document.getElementById('btn-join-room');
  btn.disabled = true;
  const statusEl = document.getElementById('join-status');
  statusEl.textContent = 'Connecting…';
  statusEl.hidden = false;

  window._feltoraLocalName   = playerNames[0];
  window._feltoraLocalAvatar = playerAvatars[0];

  window.FeltoraOnline.join(
    code,
    (errMsg) => {
      if (errMsg && errMsg.startsWith('error:')) {
        btn.disabled = false;
        statusEl.hidden = true;
        const reason = errMsg.slice('error:'.length);
        errEl.textContent = reason === 'peer-unavailable'
          ? 'That spot is no longer reachable. Ask the host to create a fresh spot, then refresh this list.'
          : ['timeout', 'connection-closed', 'webrtc'].includes(reason)
            ? 'Connection timed out. The spot may be stale, or this network may block WebRTC. Keep both game pages open and try again on another network.'
            : 'Could not connect to that spot. Check the code and network, then try again.';
        errEl.hidden = false;
        return;
      }
      statusEl.textContent = 'Connected! Waiting for host…';
    },
    (peerName, peerAvatar) => {
      // host identity received — show who we're joining
      btn.disabled = false;
      statusEl.textContent = `Joining ${peerName}'s spot…`;
      setOnlineSeat(peerName, peerAvatar);
      updateLobbyForOnline(true, code);
      onlineMode = true;
      onlineRole = 'guest';
      onlineLocalPlayer = 1;
      botMode = false;
      const localName = playerNames[0];
      const localAvatar = playerAvatars[0];
      // Both screens use the host's authoritative player indexes.
      playerNames[0] = peerName;
      playerAvatars[0] = peerAvatar;
      playerNames[1] = localName;
      playerAvatars[1] = localAvatar;
      updateAvatarDisplays();
    },
    () => handlePeerLeft(),
    (m) => handleOnlineMsg(m)
  );
});

document.getElementById('join-code-input').addEventListener('keydown', (e) => {
  if (e.key === 'Enter') document.getElementById('btn-join-room').click();
});

function startOnlineGame(mode) {
  stopSpotsPolling();
  remoteStateReceivedAt = 0;
  remoteStateInterval = 1000 / 20;
  newGame({ mode, tableShape: onlineSelectedTableShape });
  document.getElementById('voice-toggle-btn').hidden = false;
  window.FeltoraOnline.updateVoiceUI();
  if (onlineRole === 'host') sendOnlineState();
  // graceful reconnect handling
  window.FeltoraOnline.onConnectionLost(() => {
    if (!onlineMode) return;
    showReconnectBanner(true);
  });
  window.FeltoraOnline.onConnectionRestored(() => {
    showReconnectBanner(false);
    // host re-syncs state so guest catches up
    if (onlineRole === 'host') sendOnlineState();
  });
}

function restoreLocalOnlineIdentity() {
  if (onlineLocalPlayer === 1) {
    [playerNames[0], playerNames[1]] = [playerNames[1], playerNames[0]];
    [playerAvatars[0], playerAvatars[1]] = [playerAvatars[1], playerAvatars[0]];
    updateAvatarDisplays();
  }
  onlineLocalPlayer = 0;
}

function showReconnectBanner(show) {
  let banner = document.getElementById('reconnect-banner');
  if (!banner) {
    banner = document.createElement('div');
    banner.id = 'reconnect-banner';
    banner.setAttribute('role', 'alert');
    banner.style.cssText = [
      'position:fixed', 'top:0', 'left:0', 'right:0', 'z-index:9999',
      'background:rgba(10,14,12,0.96)', 'color:#f5c842',
      'font:700 0.85rem/1 system-ui,sans-serif',
      'text-align:center', 'padding:14px 16px',
      'border-bottom:1px solid rgba(245,200,66,0.4)',
      'backdrop-filter:blur(8px)',
      'transition:transform 0.25s cubic-bezier(0.22,1,0.36,1)',
      'transform:translateY(-100%)',
    ].join(';');
    banner.textContent = '⚠ Connection interrupted — reconnecting…';
    document.body.prepend(banner);
  }
  requestAnimationFrame(() => {
    banner.style.transform = show ? 'translateY(0)' : 'translateY(-100%)';
  });
}

function handlePeerLeft() {
  cancelOnlineTableVote();
  window.FeltoraOnline.destroy();
  document.getElementById('voice-toggle-btn').hidden = true;
  if (document.getElementById('game-screen').classList.contains('active')) {
    // opponent left mid-game — local player wins by forfeit
    const localPlayer = onlineRole === 'host' ? 0 : 1;
    winner = localPlayer;
    msg = 'Opponent disconnected. You win by forfeit.';
    state = 'over';
    onlineMode = false;
    onlineRole = null;
    ui();
    showResults();
  } else {
    restoreLocalOnlineIdentity();
    onlineMode = false;
    onlineRole = null;
    updateLobbyForOnline(false);
    showScreen('lobby');
  }
}

// ── Online game sync ─────────────────────────────────────────────
// The host simulates play and sends 20 Hz rolling snapshots plus turn changes.
function sendOnlineState() {
  if (!onlineMode || onlineRole !== 'host') return;
  // compress: positions as integers (×10 precision), velocities as integers (×100)
  window.FeltoraOnline.send({
    type: 'state',
    mode: gameMode,
    tableShape: activeTableShape,
    balls: balls.map((b) => ({
      n: b.n,
      x: Math.round(b.x * 10),
      y: Math.round(b.y * 10),
      vx: Math.round(b.vx * 100),
      vy: Math.round(b.vy * 100),
      on: b.on ? 1 : 0
    })),
    state, turn, groups, groupBallNumbers, extraShots, foulCounts, msg, winner, turnRemaining,
    pushOutAvailable, pushOutArmed, pushOutChoicePending, threeBallChoicePending,
    aim:   aim,
    power: Number(document.getElementById('pw').value)
  });
}

function applyOnlineBallSnapshot(snapshot) {
  if (!Array.isArray(snapshot)) return false;
  const nextBalls = [];
  const seen = new Set();
  for (const ball of snapshot) {
    if (!ball || !Number.isInteger(ball.n) || seen.has(ball.n)) return false;
    seen.add(ball.n);
    // decompress: divide back from integer encoding
    const x  = typeof ball.x  === 'number' ? (ball.x  > 100 ? ball.x / 10  : ball.x)  : null;
    const y  = typeof ball.y  === 'number' ? (ball.y  > 100 ? ball.y / 10  : ball.y)  : null;
    const vx = typeof ball.vx === 'number' ? (Math.abs(ball.vx) > 10 ? ball.vx / 100 : ball.vx) : null;
    const vy = typeof ball.vy === 'number' ? (Math.abs(ball.vy) > 10 ? ball.vy / 100 : ball.vy) : null;
    if (x === null || y === null || vx === null || vy === null) return false;
    if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(vx) || !Number.isFinite(vy)) return false;
    const on = ball.on === true || ball.on === 1;
    nextBalls.push({ n: ball.n, x, y, vx, vy, on, renderX: x, renderY: y });
  }
  const nextCue = nextBalls.find((ball) => ball.n === 0);
  const expectedBallCount = gameMode === GAME_MODES.nineBall ? 10 : 16;
  if (!nextCue || nextBalls.length !== expectedBallCount) return false;
  balls = nextBalls;
  cue = nextCue;
  return true;
}

function handleOnlineMsg(msg_) {
  if (msg_.type === 'table-vote-cancel' && onlineRole === 'guest') {
    cancelOnlineTableVote('Table vote cancelled because the connection was interrupted.');
    return;
  }
  if (msg_.type === 'table-vote-start' && onlineRole === 'guest') {
    clearOnlineTableVote();
    onlineTableVotes = [null, null];
    onlineLocalTableVote = null;
    onlineTableVoteActive = true;
    onlineTableVoteDeadline = Date.now() + Math.max(1000, Number(msg_.durationMs) || ONLINE_TABLE_VOTE_DURATION);
    document.querySelector('.room-note').textContent = 'Vote with your opponent before the match starts.';
    renderOnlineTableVote();
    return;
  }
  if (msg_.type === 'table-vote-state' && onlineRole === 'guest' && onlineTableVoteActive) {
    if (Array.isArray(msg_.votes) && msg_.votes.length === 2) {
      onlineTableVotes = msg_.votes.map((vote) => ONLINE_VOTE_SHAPES.has(vote) ? vote : null);
    }
    if (Number.isFinite(msg_.remainingMs)) onlineTableVoteDeadline = Date.now() + Math.max(0, msg_.remainingMs);
    renderOnlineTableVote();
    return;
  }
  if (msg_.type === 'table-vote' && onlineRole === 'host') {
    if (!onlineTableVoteActive || !ONLINE_VOTE_SHAPES.has(msg_.shape)) return;
    if (Date.now() >= onlineTableVoteDeadline) {
      finishOnlineTableVote();
      return;
    }
    onlineTableVotes[1] = msg_.shape;
    renderOnlineTableVote();
    sendOnlineTableVoteState();
    if (onlineTableVotes[0] === onlineTableVotes[1]) finishOnlineTableVote();
    return;
  }
  if (msg_.type === 'table-vote-result' && onlineRole === 'guest') {
    const votes = Array.isArray(msg_.votes) && msg_.votes.length === 2 ? msg_.votes : [];
    const requestedShape = ONLINE_VOTE_SHAPES.has(msg_.tableShape) ? msg_.tableShape : 'classic';
    const guestAgreed = requestedShape === 'classic'
      || (onlineLocalTableVote === requestedShape && votes[0] === requestedShape && votes[1] === requestedShape);
    onlineSelectedTableShape = guestAgreed ? requestedShape : 'classic';
    gameMode = normalizeGameMode(msg_.mode);
    clearOnlineTableVote();
    document.querySelector('.room-note').textContent =
      `${onlineTableName(onlineSelectedTableShape)} table selected. Starting match…`;
    startOnlineGame(gameMode);
    return;
  }
  if (msg_.type === 'start-game') {
    onlineSelectedTableShape = 'classic';
    startOnlineGame(msg_.mode);
    return;
  }
  if (msg_.type === 'rematch') {
    // host started a rematch — guest resets and plays
    const rematchBtn = document.getElementById('rematch');
    rematchBtn.textContent = 'Rematch';
    rematchBtn.disabled = false;
    remoteStateReceivedAt = 0;
    remoteStateInterval = 1000 / 20;
    onlineSelectedTableShape = ONLINE_VOTE_SHAPES.has(msg_.tableShape) ? msg_.tableShape : 'classic';
    newGame({ mode: msg_.mode, tableShape: onlineSelectedTableShape });
    return;
  }
  if (msg_.type === 'rematch-request' && onlineRole === 'host') {
    // guest wants a rematch — show prompt to host with their name
    const rematchBtn = document.getElementById('rematch');
    const requesterName = msg_.name || playerNames[1];
    rematchBtn.textContent = `${requesterName} wants rematch — Accept`;
    rematchBtn.disabled = false;
    return;
  }
  if (msg_.type === 'state' && onlineRole === 'guest') {
    // apply authoritative state from host
    const wasOver = state === 'over';
    const previousState = state;
    const receivedAt = performance.now();
    if (remoteStateReceivedAt) {
      const interval = receivedAt - remoteStateReceivedAt;
      if (interval > 0) remoteStateInterval = remoteStateInterval * 0.75 + interval * 0.25;
    }
    remoteStateReceivedAt = receivedAt;
    if (msg_.mode) {
      gameMode = normalizeGameMode(msg_.mode);
      const modeSelector = document.getElementById('game-mode');
      if (modeSelector) modeSelector.value = gameMode;
      updateGameModeLabels();
    }
    if (msg_.tableShape && TABLE_SHAPE_IDS.has(msg_.tableShape)) {
      configureTableShape(msg_.tableShape);
    }
    if (msg_.balls) applyOnlineBallSnapshot(msg_.balls);
    state  = msg_.state;
    turn   = msg_.turn;
    groups = msg_.groups;
    groupBallNumbers = msg_.groupBallNumbers;
    extraShots = msg_.extraShots;
    pushOutAvailable = msg_.pushOutAvailable === true;
    pushOutArmed = msg_.pushOutArmed === true;
    pushOutChoicePending = msg_.pushOutChoicePending === true;
    threeBallChoicePending = msg_.threeBallChoicePending === true;
    if (Array.isArray(msg_.foulCounts) && msg_.foulCounts.length === 2) {
      foulCounts = msg_.foulCounts.map((count) => Math.max(0, Number(count) || 0));
      localFoulBonus = foulCounts[1 - onlineLocalPlayer] * 10;
    }
    msg    = msg_.msg;
    winner = msg_.winner;
    if (Number.isFinite(msg_.turnRemaining)) turnRemaining = msg_.turnRemaining;
    if (msg_.aim !== undefined) aim = msg_.aim;
    if (msg_.power !== undefined) setPower(msg_.power);
    if (state === 'place' && previousState !== 'place' && /foul|scratch/i.test(msg_.msg || '')) {
      triggerFoulFlash();
    }
    ui();
    if (state === 'over' && !wasOver) showResults();
    return;
  }
  if (msg_.type === 'aim') {
    if (onlineRole === 'host' && state === 'aim' && turn === 1) aim = msg_.angle;
    if (onlineRole === 'guest' && state === 'aim' && turn === 0) aim = msg_.angle;
    return;
  }
  if (msg_.type === 'shoot' && onlineRole === 'host') {
    // guest fires — apply their aim+power then shoot
    if (state === 'aim' && turn === 1
        && Number.isFinite(msg_.angle) && Number.isFinite(msg_.power)) {
      aim = msg_.angle;
      setPower(msg_.power);
      pushOutArmed = msg_.pushOut === true && pushOutAvailable;
      shoot(msg_.strikePoint || { x: 0, y: 0 });
    }
    return;
  }
  if (msg_.type === 'push-out-toggle' && onlineRole === 'host') {
    if (state === 'aim' && turn === 1 && pushOutAvailable) {
      pushOutArmed = msg_.armed === true;
      ui();
      sendOnlineState();
    }
    return;
  }
  if (msg_.type === 'push-out-choice' && onlineRole === 'host') {
    if (state === 'pushout-choice' && turn === 1 && pushOutChoicePending) {
      choosePushOut(msg_.takeShot === true);
    }
    return;
  }
  if (msg_.type === 'three-ball-break-choice' && onlineRole === 'host') {
    if (state === 'threeball-choice' && turn === 1 && threeBallChoicePending) {
      resolveThreeBallBreak(msg_.acceptTable === true);
    }
    return;
  }
  if (msg_.type === 'place' && onlineRole === 'host') {
    if (state === 'place' && turn === 1) {
      cue.x = msg_.x;
      cue.y = msg_.y;
      cue.on = true;
      if (valid(cue.x, cue.y)) {
        state = 'aim';
        aim = Math.atan2(TABLE_CENTER_Y - cue.y, FOOT_SPOT - cue.x);
        msg = '';
        turnRemaining = TURN_DURATION;
        ui();
        sendOnlineState();
      }
    }
    return;
  }
}

// Voice toggle button
document.getElementById('voice-toggle-btn').addEventListener('click', () => {
  if (!onlineMode || !onlineRole) return;
  window.FeltoraOnline.toggleMic();
});

function setProfileAvatar(avatar, syncProfile = false) {
  const resolvedAvatar = window.FeltoraMascots.resolve(avatar).id;
  if (syncProfile && window.FeltoraStore && !window.FeltoraStore.owns('mascots', resolvedAvatar)) {
    if (window.FeltoraPhone) {
      window.FeltoraPhone.openApp('store');
      window.FeltoraPhone.notify('That avatar is locked. Unlock it in Store, then equip it from the Mascots tab.');
    }
    if (window.FeltoraStore && window.FeltoraStore.openCategory) {
      window.FeltoraStore.openCategory('mascots');
    }
    return false;
  }
  playerAvatars[0] = resolvedAvatar;
  updateAvatarDisplays();
  try {
    localStorage.setItem('feltora-avatar', playerAvatars[0]);
    if (syncProfile && window.FeltoraAuth && window.FeltoraAuth.currentUser()) {
      window.FeltoraAuth.update({ avatar: playerAvatars[0] });
    }
  } catch (error) {
    console.warn('Avatar preference could not be saved.', error);
    return false;
  }
  return true;
}

window.addEventListener('keydown', (e) => {
  if (e.target === powerBox) return;
  if (e.code === 'Space' && document.getElementById('game-screen').classList.contains('active') && canActOnCurrentTurn()) {
    e.preventDefault();
    shoot();
  } else if (document.getElementById('game-screen').classList.contains('active') && state === 'aim' && canActOnCurrentTurn() && e.key === 'ArrowLeft') {
    e.preventDefault();
    aim -= e.shiftKey ? Math.PI / 180 : Math.PI / 720;
    if (onlineMode) window.FeltoraOnline.send({ type: 'aim', angle: aim });
  } else if (document.getElementById('game-screen').classList.contains('active') && state === 'aim' && canActOnCurrentTurn() && e.key === 'ArrowRight') {
    e.preventDefault();
    aim += e.shiftKey ? Math.PI / 180 : Math.PI / 720;
    if (onlineMode) window.FeltoraOnline.send({ type: 'aim', angle: aim });
  }
});

document.querySelectorAll('[data-music-toggle]').forEach((button) => button.addEventListener('click', () => {
  if (musicEnabled) stopLoungeMusic();
  else void startLoungeMusic().catch(reportAudioFailure);
}));

document.addEventListener('click', (event) => {
  const button = event.target.closest('button');
  if (!button || button.disabled) return;
  const now = performance.now();
  if (now - lastMenuSound < 85) return;
  lastMenuSound = now;
  requestSound('menu');
});

document.getElementById('music-volume').addEventListener('input', (event) => {
  audioSettings.music = Number(event.target.value) / 100;
  document.getElementById('music-volume-value').value = `${event.target.value}%`;
  updateAudioMix();
  if (!musicEnabled && musicBus) musicBus.gain.setTargetAtTime(0, audioContext.currentTime, 0.025);
  saveAudioSettings();
});

document.getElementById('effects-volume').addEventListener('input', (event) => {
  audioSettings.effects = Number(event.target.value) / 100;
  document.getElementById('effects-volume-value').value = `${event.target.value}%`;
  updateAudioMix();
  saveAudioSettings();
});

document.getElementById('master-mute').addEventListener('change', (event) => {
  updateAudioMix();
  saveAudioSettings();
  sfxEnabled = !event.target.checked;
});

function loadPreferences() {
  try {
    const savedAudio = JSON.parse(localStorage.getItem('feltora-audio') || '{}');
    for (const key of ['music', 'effects', 'master']) {
      if (Number.isFinite(savedAudio[key])) audioSettings[key] = Math.min(1, Math.max(0, savedAudio[key]));
    }
    document.getElementById('music-volume').value = String(Math.round(audioSettings.music * 100));
    document.getElementById('effects-volume').value = String(Math.round(audioSettings.effects * 100));
    document.getElementById('music-volume-value').value = document.getElementById('music-volume').value + '%';
    document.getElementById('effects-volume-value').value = document.getElementById('effects-volume').value + '%';
    document.getElementById('master-mute').checked = savedAudio.muted === true;
    sfxEnabled = !document.getElementById('master-mute').checked;
    const savedName = localStorage.getItem('feltora-display-name');
    if (savedName) {
      displayNameInput.value = savedName;
      updateProfileName(savedName);
    }
    const savedAvatar = localStorage.getItem('feltora-avatar') || 'marlow';
    setProfileAvatar(savedAvatar);
    const savedFelt = localStorage.getItem('feltora-felt') || 'green';
    setFelt(savedFelt);
    const savedCue = localStorage.getItem('feltora-cue') || 'wood';
    setCueStyle(savedCue);
    setBallSkin(localStorage.getItem('feltora-ball-skin') || 'classic');
    setTableShape(localStorage.getItem('feltora-table-shape') || 'classic');
  } catch (error) {
    console.warn('Saved preferences could not be loaded.', error);
  }
}

function frame(t) {
  const dt = last === null ? 0 : Math.min(MAX_FRAME_DELTA, (t - last) / 1000);
  last = t;
  if (document.getElementById('game-screen').classList.contains('active')
      && (state === 'aim' || state === 'place' || state === 'pushout-choice' || state === 'threeball-choice')
      && (!onlineMode || onlineRole === 'host')) {
    const priorSecond = Math.ceil(turnRemaining);
    turnRemaining = Math.max(0, turnRemaining - dt);
    if (turnRemaining === 0) {
      const expiredState = state;
      const decisionExpired = expiredState === 'pushout-choice' || expiredState === 'threeball-choice';
      if (!decisionExpired) turn = 1 - turn;
      turnRemaining = TURN_DURATION;
      aimPointerId = null;
      placePointerId = null;
      powerPointerId = null;
      powerPullStart = null;
      powerPullAxis = null;
      powerPointerActive = false;
      document.getElementById('power-box').classList.remove('power-charging');
      // clear warning state
      document.querySelectorAll('.player-card').forEach((c) => c.classList.remove('timer-warning'));
      setPower(50);
      if (expiredState === 'place') {
        cue.on = true;
        cue.vx = cue.vy = 0;
        cue.x = HEAD_STRING;
        cue.y = TABLE_CENTER_Y;
      }
      if (expiredState === 'pushout-choice') {
        pushOutChoicePending = false;
        pushOutAvailable = false;
        pushOutArmed = false;
        msg = 'Choice expired. The incoming player takes the shot.';
      } else if (expiredState === 'threeball-choice') {
        threeBallChoicePending = false;
        pushOutAvailable = false;
        pushOutArmed = false;
        msg = 'Choice expired. The table is accepted.';
      } else {
        pushOutAvailable = false;
        pushOutArmed = false;
      }
      state = 'aim';
      aim = Math.atan2(TABLE_CENTER_Y - cue.y, FOOT_SPOT - cue.x);
      if (!decisionExpired) msg = 'Turn expired. Your turn.';
      announceGameAction(expiredState === 'pushout-choice'
        ? '⏰ Choice expired — taking the shot.'
        : expiredState === 'threeball-choice'
          ? '⏰ Choice expired — table accepted.'
          : '⏰ Time\'s up! Turn passed.');
      if (expiredState === 'place') announceGameAction('🔴 Cue ball in hand — tap the table to place it', 5000);
      requestSound('menu');
      ui();
      if (onlineMode && onlineRole === 'host') sendOnlineState();
      scheduleBotTurn();
    } else if (Math.ceil(turnRemaining) !== priorSecond) {
      // warning pulse on active card when ≤10s
      const activeCard = document.getElementById('player-card-' + turn);
      if (activeCard) activeCard.classList.toggle('timer-warning', turnRemaining <= 10);
      // countdown beep for last 5 seconds
      if (turnRemaining <= 5 && Math.ceil(turnRemaining) !== Math.ceil(turnRemaining + dt)) {
        requestSound('menu', 0.4);
      }
      updatePlayerDisplay();
      updateStatusText();
    }
  }
  if (state === 'rolling' && (!onlineMode || onlineRole === 'host')) {
    acc += dt;
    while (acc >= PHYSICS_STEP - 1e-10) {
      acc = Math.max(0, acc - PHYSICS_STEP);
      for (const ball of balls) {
        ball.renderX = ball.x;
        ball.renderY = ball.y;
      }
      physics();
    }
    if (t - lastRollingSampleAt >= 170) {
      const speed = balls.reduce((max, ball) => (
        ball.on ? Math.max(max, Math.hypot(ball.vx, ball.vy)) : max
      ), 0);
      if (speed > 0.45) requestSound('rolling', Math.min(1, speed / 14));
      lastRollingSampleAt = t;
    }
    if (balls.every((b) => !b.on || (b.vx === 0 && b.vy === 0))) endShot();
  }
  if (onlineMode && onlineRole === 'guest'
      && document.getElementById('game-screen').classList.contains('active')
      && (state === 'aim' || state === 'place' || state === 'pushout-choice' || state === 'threeball-choice')) {
    turnRemaining = Math.max(0, turnRemaining - dt);
  }
  if (onlineMode && onlineRole === 'host' && (state === 'rolling' || state === 'aim' || state === 'place' || state === 'pushout-choice' || state === 'threeball-choice')) {
    const rollingSnapshotDue = state === 'rolling' && t - lastOnlineStateAt >= 1000 / 30;
    const timerSnapshotDue = state !== 'rolling' && Math.ceil(turnRemaining) !== lastOnlineTurnSecond;
    if (rollingSnapshotDue || timerSnapshotDue) {
      sendOnlineState();
      lastOnlineStateAt = t;
      lastOnlineTurnSecond = Math.ceil(turnRemaining);
    }
  }
  if (document.getElementById('game-screen').classList.contains('active')) {
    updateTurnTimerRing();
    draw();
  }
  requestAnimationFrame(frame);
}

document.addEventListener('visibilitychange', () => {
  last = null;
  acc = 0;
  // when tab comes back, nudge the connection with a ping
  if (!document.hidden && onlineMode && window.FeltoraOnline) {
    window.FeltoraOnline.send({ type: 'ping', ts: Date.now() });
  }
});

setCueStyle('wood');
setProfileAvatar('marlow');
newGame({ openGame: false });
loadPreferences();
let initialTheme = 'dark';
try {
  initialTheme = localStorage.getItem('pool-theme') || 'dark';
} catch (error) {
  console.warn('Theme preference could not be loaded.', error);
}
applyTheme(initialTheme);

// ── Auth boot ────────────────────────────────────────────────────
async function bootAuth() {
  let googleRestoreError = '';
  try {
    const result = await window.FeltoraAuth.initialize();
    if (result && result.needsUsername) {
      showGoogleUsernamePanel();
      showScreen('auth');
      return;
    }
    if (result && result.returningUser) {
      showReturningGoogleUser(result.username);
      showScreen('auth');
      return;
    }
  } catch (error) {
    console.error('Google sign-in restore failed:', error);
    googleRestoreError = error.message || 'Your saved Google sign-in could not be restored.';
  }

  const user = window.FeltoraAuth.currentUser();
  if (user) {
    applyAccountToLobby(user);
    if (googleRestoreError) {
      const linkStatus = document.getElementById('google-link-status');
      if (linkStatus) {
        linkStatus.textContent = googleRestoreError;
        linkStatus.hidden = false;
      }
    }
    showScreen('lobby');
    try {
      const account = await window.FeltoraAuth.refreshProfile();
      if (account) applyAccountToLobby(user);
    } catch (error) {
      console.error('Cloud profile refresh failed:', error);
    }
    return;
  }
  if (googleRestoreError) showAuthError('login-error', googleRestoreError);
  // check if a returning user exists — pre-fill and hide the create account tab
  try {
    const last = localStorage.getItem('feltora-last-user');
    if (last && window.FeltoraAuth.getAccount(last)) {
      // returning user — show only sign-in, pre-fill username, hide create tab
      document.getElementById('login-username').value = last;
      document.getElementById('login-pin').focus();
      document.getElementById('tab-register').style.display = 'none';
      // show a "New player? Create account" link instead
      let newLink = document.getElementById('auth-new-player-link');
      if (!newLink) {
        newLink = document.createElement('button');
        newLink.id = 'auth-new-player-link';
        newLink.type = 'button';
        newLink.textContent = 'Create or upgrade an account';
        newLink.style.cssText = 'background:none;border:none;color:var(--muted);font-size:0.78rem;cursor:pointer;padding:8px 0 0;text-decoration:underline;width:100%;text-align:center;';
        newLink.addEventListener('click', () => {
          document.getElementById('tab-register').style.display = '';
          document.getElementById('tab-register').click();
          newLink.remove();
        });
        document.getElementById('panel-login').appendChild(newLink);
      }
    } else if (last) {
      document.getElementById('login-username').value = last;
    }
  } catch {}
  showScreen('auth');
}

function updateProgressionDisplay(account) {
  const xp = Math.max(0, Number(account && account.xp) || 0);
  const rank = window.FeltoraAuth && window.FeltoraAuth.rankForXp
    ? window.FeltoraAuth.rankForXp(xp) : { name: 'Hustler', min: 0, max: 499, next: 500 };
  const rankEl = document.getElementById('lobby-rank');
  const labelEl = document.getElementById('lobby-xp-label');
  const fill = document.getElementById('lobby-xp-fill');
  const bar = document.getElementById('lobby-xp-bar');
  const streakEl = document.getElementById('lobby-streak');
  const pointsEl = document.getElementById('lobby-points');
  const supporterBadge = document.getElementById('lobby-supporter-badge');
  if (rankEl) rankEl.textContent = rank.name;
  const xpWithinRank = xp - rank.min;
  const rankSpan = Number.isFinite(rank.max) ? rank.max - rank.min + 1 : 1;
  const progress = rank.name === 'Ghost' ? 100 : Math.max(0, Math.min(100, xpWithinRank / rankSpan * 100));
  if (labelEl) labelEl.textContent = rank.name === 'Ghost'
    ? xp + ' XP · MAX'
    : xpWithinRank + ' / ' + rankSpan + ' XP';
  if (fill) fill.style.width = progress + '%';
  if (bar) bar.setAttribute('aria-valuenow', String(Math.round(progress)));
  if (streakEl) streakEl.textContent = 'Day ' + Math.max(0, Number(account && account.dailyStreak) || 0) + ' 🔥';
  const points = account && account.points || { today: 0, lastReset: '' };
  const today = new Date().toISOString().slice(0, 10);
  if (pointsEl) pointsEl.textContent = (points.lastReset === today ? Math.max(0, Number(points.today) || 0) : 0) + ' pts today';
  if (supporterBadge) {
    const supporter = account && account.supporter;
    const valid = supporter && Number(supporter.tier) > 0
      && (!supporter.expiresAt || supporter.expiresAt > Date.now());
    const badge = valid ? ['', '⭐', '🔥', '👻', '👑'][Math.min(4, Number(supporter.tier))] : '';
    supporterBadge.textContent = badge;
    supporterBadge.title = badge ? 'FELTORA supporter' : '';
    supporterBadge.hidden = !badge;
  }
}

function applyAccountToLobby(username) {
  const acc = window.FeltoraAuth.getAccount(username);
  if (!acc) return;
  document.getElementById('profile-account-tag').textContent = `@${acc.username}`;
  document.getElementById('profile-stats').hidden = false;
  document.getElementById('btn-signout').hidden = false;
  const linkButton = document.getElementById('btn-link-google');
  const linkStatus = document.getElementById('google-link-status');
  const googleLinked = window.FeltoraAuth.isGoogleLinked();
  linkButton.hidden = googleLinked;
  linkStatus.hidden = !googleLinked;
  if (googleLinked) linkStatus.textContent = 'Google is linked to this account.';
  document.getElementById('stat-wins').textContent   = acc.stats.wins;
  document.getElementById('stat-losses').textContent = acc.stats.losses;
  document.getElementById('stat-frames').textContent = acc.stats.frames;
  const savedName = acc.displayName || acc.username;
  document.getElementById('display-name').value = savedName;
  updateProfileName(savedName);
  setProfileAvatar(acc.avatar || 'marlow');
  setCueStyle(acc.cue || 'wood');
  setFelt(acc.felt || 'green');
  setBallSkin(acc.ballSkin || 'classic');
  setTableShape(acc.tableShape || (acc.equipped && acc.equipped.tables) || 'classic');
  updateProgressionDisplay(acc);
}

function applyGuestProfile() {
  document.getElementById('profile-account-tag').textContent = 'Guest';
  document.getElementById('profile-stats').hidden = true;
  document.getElementById('btn-signout').hidden = true;
  document.getElementById('btn-link-google').hidden = true;
  document.getElementById('google-link-status').hidden = true;
  document.getElementById('display-name').value = 'Guest Player';
  updateProfileName('Guest Player');
  setProfileAvatar('marlow');
  setCueStyle('wood');
  setFelt('green');
  setBallSkin('classic');
  setTableShape('classic');
  updateProgressionDisplay(null);
}

// Auth tab switching
document.getElementById('tab-login').addEventListener('click', () => {
  document.getElementById('tab-login').classList.add('active');
  document.getElementById('tab-register').classList.remove('active');
  document.getElementById('tab-login').setAttribute('aria-selected', 'true');
  document.getElementById('tab-register').setAttribute('aria-selected', 'false');
  document.getElementById('auth-tabs').hidden = false;
  document.getElementById('panel-login').hidden = false;
  document.getElementById('panel-register').hidden = true;
  document.getElementById('panel-google-username').hidden = true;
  document.getElementById('panel-returning-user').hidden = true;
  document.getElementById('auth-provider').hidden = false;
});
document.getElementById('tab-register').addEventListener('click', () => {
  document.getElementById('tab-register').classList.add('active');
  document.getElementById('tab-login').classList.remove('active');
  document.getElementById('tab-register').setAttribute('aria-selected', 'true');
  document.getElementById('tab-login').setAttribute('aria-selected', 'false');
  document.getElementById('auth-tabs').hidden = false;
  document.getElementById('panel-register').hidden = false;
  document.getElementById('panel-login').hidden = true;
  document.getElementById('panel-google-username').hidden = true;
  document.getElementById('panel-returning-user').hidden = true;
  document.getElementById('auth-provider').hidden = false;
});

function showGoogleUsernamePanel() {
  const username = document.getElementById('google-username');
  document.getElementById('auth-tabs').hidden = true;
  document.getElementById('panel-login').hidden = true;
  document.getElementById('panel-register').hidden = true;
  document.getElementById('panel-google-username').hidden = false;
  document.getElementById('panel-returning-user').hidden = true;
  document.getElementById('auth-provider').hidden = true;
  document.getElementById('google-setup-title').textContent = 'Choose your FELTORA username';
  document.getElementById('google-setup-copy').textContent = 'Choose a username and 4-digit PIN. Use either Google or your username and PIN to sign in on any device.';
  document.getElementById('google-finish-label').textContent = 'Create account';
  username.readOnly = false;
  username.value = '';
  document.getElementById('google-pin').value = '';
  document.getElementById('google-pin-confirm').value = '';
  document.getElementById('google-username').focus();
}

function showReturningGoogleUser(username) {
  document.getElementById('auth-tabs').hidden = true;
  document.getElementById('panel-login').hidden = true;
  document.getElementById('panel-register').hidden = true;
  document.getElementById('panel-google-username').hidden = true;
  document.getElementById('auth-provider').hidden = true;
  document.getElementById('returning-google-username').textContent = username;
  document.getElementById('returning-google-error').hidden = true;
  document.getElementById('panel-returning-user').hidden = false;
}

function showAuthenticatedLobby(username) {
  try { localStorage.setItem('feltora-last-user', username); } catch {}
  applyAccountToLobby(username);
  showScreen('lobby');
}

document.getElementById('btn-google-signin').addEventListener('click', async () => {
  clearAuthError('login-error');
  clearAuthError('google-error');
  const button = document.getElementById('btn-google-signin');
  button.disabled = true;
  try {
    const result = await window.FeltoraAuth.googleSignIn();
    if (result.redirecting) return;
    if (result.needsUsername) {
      showGoogleUsernamePanel();
      return;
    }
    if (!result.ok) {
      showAuthError('login-error', result.error || 'Google sign-in failed.');
      return;
    }
    showAuthenticatedLobby(result.username);
  } finally {
    button.disabled = false;
  }
});

document.getElementById('btn-google-finish').addEventListener('click', async () => {
  clearAuthError('google-error');
  const username = document.getElementById('google-username').value.trim().toLowerCase();
  const pin = document.getElementById('google-pin').value;
  const confirmPin = document.getElementById('google-pin-confirm').value;
  if (!/^\d{4}$/.test(pin)) {
    showAuthError('google-error', 'PIN must be exactly 4 digits.');
    return;
  }
  if (pin !== confirmPin) {
    showAuthError('google-error', 'PINs do not match.');
    return;
  }
  const button = document.getElementById('btn-google-finish');
  button.disabled = true;
  try {
    const result = await window.FeltoraAuth.completeGoogleRegistration(username, pin);
    if (!result.ok) {
      showAuthError('google-error', result.error || 'Could not finish account setup.');
      return;
    }
    showAuthenticatedLobby(result.username);
  } finally {
    button.disabled = false;
  }
});

document.getElementById('google-username').addEventListener('keydown', (event) => {
  if (event.key === 'Enter') document.getElementById('btn-google-finish').click();
});
['google-pin', 'google-pin-confirm'].forEach((id) => {
  document.getElementById(id).addEventListener('keydown', (event) => {
    if (event.key === 'Enter') document.getElementById('btn-google-finish').click();
  });
});

document.getElementById('btn-google-cancel').addEventListener('click', async () => {
  try {
    await window.FeltoraAuth.cancelGoogleSignIn();
    document.getElementById('auth-tabs').hidden = false;
    document.getElementById('tab-login').click();
  } catch (error) {
    showAuthError('google-error', error.message || 'Could not cancel Google sign-in.');
  }
});

document.getElementById('btn-returning-continue').addEventListener('click', () => {
  const username = window.FeltoraAuth.currentUser();
  if (!username) {
    showAuthError('returning-google-error', 'Your saved Google session expired. Sign in with Google again.');
    return;
  }
  showAuthenticatedLobby(username);
});

document.getElementById('btn-returning-switch').addEventListener('click', async () => {
  const button = document.getElementById('btn-returning-switch');
  button.disabled = true;
  try {
    await window.FeltoraAuth.logout();
    document.getElementById('panel-returning-user').hidden = true;
    document.getElementById('auth-tabs').hidden = false;
    document.getElementById('auth-provider').hidden = false;
    document.getElementById('tab-login').click();
  } catch (error) {
    showAuthError('returning-google-error', error.message || 'Could not switch accounts.');
  } finally {
    button.disabled = false;
  }
});

document.getElementById('btn-link-google').addEventListener('click', async () => {
  const button = document.getElementById('btn-link-google');
  const status = document.getElementById('google-link-status');
  button.disabled = true;
  status.hidden = false;
  status.textContent = 'Connecting Google…';
  const result = await window.FeltoraAuth.linkGoogle();
  if (result.redirecting) return;
  button.disabled = false;
  if (!result.ok) {
    status.textContent = result.error || 'Google could not be linked.';
    return;
  }
  button.hidden = true;
  status.textContent = 'Google is linked to this account.';
});

function showAuthError(id, msg) {
  const el = document.getElementById(id);
  el.textContent = msg;
  el.hidden = false;
}
function clearAuthError(id) { document.getElementById(id).hidden = true; }

document.getElementById('btn-login').addEventListener('click', async () => {
  clearAuthError('login-error');
  const u = document.getElementById('login-username').value;
  const p = document.getElementById('login-pin').value;
  const button = document.getElementById('btn-login');
  button.disabled = true;
  try {
    const result = await window.FeltoraAuth.login(u, p);
    if (!result.ok) { showAuthError('login-error', result.error); return; }
    try { localStorage.setItem('feltora-last-user', u.trim().toLowerCase()); } catch {}
    applyAccountToLobby(u.trim().toLowerCase());
    showScreen('lobby');
  } catch (error) {
    showAuthError('login-error', error.message || 'Sign-in failed. Try again.');
  } finally {
    button.disabled = false;
  }
});

// Enter key on login fields
['login-username', 'login-pin'].forEach((id) => {
  document.getElementById(id).addEventListener('keydown', (e) => {
    if (e.key === 'Enter') document.getElementById('btn-login').click();
  });
});

document.getElementById('btn-register').addEventListener('click', async () => {
  clearAuthError('reg-error');
  const u  = document.getElementById('reg-username').value;
  const p  = document.getElementById('reg-pin').value;
  const p2 = document.getElementById('reg-pin2').value;
  if (p !== p2) { showAuthError('reg-error', 'PINs do not match.'); return; }
  const button = document.getElementById('btn-register');
  const username = u.trim().toLowerCase();
  const existing = window.FeltoraAuth.getAccount(username);
  button.disabled = true;
  try {
    const result = await window.FeltoraAuth.register(u, p);
    if (!result.ok) { showAuthError('reg-error', result.error); return; }
    try { localStorage.setItem('feltora-last-user', username); } catch {}
    applyAccountToLobby(username);
    if (!existing && window.FeltoraOnboarding) window.FeltoraOnboarding.open(u.trim());
    else showScreen('lobby');
  } catch (error) {
    showAuthError('reg-error', error.message || 'Account creation failed. Try again.');
  } finally {
    button.disabled = false;
  }
});

// Enter key on register fields
['reg-username', 'reg-pin', 'reg-pin2'].forEach((id) => {
  document.getElementById(id).addEventListener('keydown', (e) => {
    if (e.key === 'Enter') document.getElementById('btn-register').click();
  });
});

// Real-time username availability check
document.getElementById('reg-username').addEventListener('input', () => {
  const val = document.getElementById('reg-username').value.trim().toLowerCase();
  const errEl = document.getElementById('reg-error');
  if (!val || val.length < 3 || !/^[a-z0-9_]+$/.test(val)) { errEl.hidden = true; return; }
  const existing = window.FeltoraAuth.getAccount(val);
  if (existing) {
    errEl.textContent = 'Saved on this device. Use its existing PIN to keep this profile when enabling online access.';
    errEl.hidden = false;
  } else {
    errEl.hidden = true;
  }
});

document.getElementById('btn-guest').addEventListener('click', () => {
  applyGuestProfile();
  showScreen('lobby');
});

document.getElementById('btn-signout').addEventListener('click', () => {
  void window.FeltoraAuth.logout().catch((error) => console.error('Sign-out failed:', error));
  applyGuestProfile();
  showScreen('auth');
});

window.addEventListener('DOMContentLoaded', () => { void bootAuth(); }, { once: true });
requestAnimationFrame(frame);

// ── Match-result card for community posts ────────────────────────
async function createResultCard(result) {
  const localWon = result === 'win' || result === 'loss'
    ? result === 'win'
    : winner === onlineLocalPlayer;
  const localName = playerNames[onlineLocalPlayer] || 'Player';
  const opponentName = playerNames[1 - onlineLocalPlayer] || 'Opponent';
  const modeName = gameMode === GAME_MODES.nineBall ? '9-BALL' : '8-BALL';
  const W2 = 640, H2 = 360;
  const oc = document.createElement('canvas');
  oc.width  = W2 * 2; // 2x for sharpness
  oc.height = H2 * 2;
  const ctx = oc.getContext('2d');
  ctx.scale(2, 2);

  // background
  const bg = ctx.createLinearGradient(0, 0, W2, H2);
  bg.addColorStop(0,   '#050a08');
  bg.addColorStop(0.5, '#0d1a12');
  bg.addColorStop(1,   '#050a08');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W2, H2);

  // felt texture strip
  const felt = ctx.createLinearGradient(0, H2 * 0.28, 0, H2 * 0.72);
  felt.addColorStop(0,   '#1e6038');
  felt.addColorStop(0.5, '#155e3a');
  felt.addColorStop(1,   '#0f4a2e');
  ctx.fillStyle = felt;
  ctx.fillRect(0, H2 * 0.28, W2, H2 * 0.44);

  // wood border lines
  ctx.strokeStyle = 'rgba(245,200,66,0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(0, H2 * 0.28); ctx.lineTo(W2, H2 * 0.28); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(0, H2 * 0.72); ctx.lineTo(W2, H2 * 0.72); ctx.stroke();

  // glow behind result
  const glow = ctx.createRadialGradient(W2 / 2, H2 / 2, 10, W2 / 2, H2 / 2, 200);
  glow.addColorStop(0, localWon ? 'rgba(0,240,168,0.18)' : 'rgba(245,200,66,0.16)');
  glow.addColorStop(1,   'rgba(0,240,168,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W2, H2);

  // 8-ball emoji
  ctx.font = '52px system-ui';
  ctx.textAlign = 'center';
  ctx.fillText('🎱', W2 / 2, H2 * 0.22);

  // local player and match outcome
  ctx.font = 'bold 36px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = localWon ? '#00f0a8' : '#f2c230';
  ctx.shadowColor = localWon ? 'rgba(0,240,168,0.6)' : 'rgba(245,200,66,0.45)';
  ctx.shadowBlur = 18;
  ctx.fillText(localWon ? 'FRAME WON' : 'FRAME LOST', W2 / 2, H2 * 0.45);
  ctx.shadowBlur = 0;

  // players and mode
  ctx.font = '500 15px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.45)';
  ctx.fillText(
    localWon ? `${localName} beat ${opponentName}` : `${opponentName} took the frame from ${localName}`,
    W2 / 2,
    H2 * 0.56
  );
  ctx.font = '800 12px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.68)';
  ctx.fillText(modeName, W2 / 2, H2 * 0.66);

  // FELTORA watermark
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  ctx.letterSpacing = '0.18em';
  ctx.fillText('FELTORA · pool-game-gamma.vercel.app', W2 / 2, H2 * 0.92);

  // result mark
  ctx.font = '28px system-ui';
  ctx.fillText(localWon ? '🏆' : '🎱', W2 / 2, H2 * 0.80);

  // export
  const blob = await new Promise((res) => oc.toBlob(res, 'image/png'));
  if (!blob) throw new Error('The match result card image could not be created.');
  return blob;
}

window.FeltoraGame = Object.assign(window.FeltoraGame || {}, {
  createResultCard: createResultCard,
  playMessageNotification: () => requestSound('notification')
});
window.setTableShape = setTableShape;

// ── Tutorial system ──────────────────────────────────────────
const TUTORIAL_STEPS = [
  {
    icon: '🎱',
    title: 'Welcome to FELTORA!',
    body: 'Classic 8-ball pool in your browser. Pocket all your balls (solids or stripes), then sink the 8-ball to win.',
    spotlight: null,
    screen: 'any',
  },
  {
    icon: '🎮',
    title: 'Play Online or vs Bot',
    body: 'Tap “Play Online” to challenge a friend with a 6-character room code, or “Play vs Bot” to practice against AI.',
    spotlight: 'mode-list',
    screen: 'lobby',
  },
  {
    icon: '🔮',
    title: 'Aim your shot',
    body: 'Drag anywhere on the table to rotate the cue. The dashed line shows where the ball travels. A red line means an illegal hit.',
    spotlight: 'canvas',
    screen: 'game',
  },
  {
    icon: '⚡',
    title: 'Set your power',
    body: 'Pull UP on the PWR bar to charge your shot, then release to fire. On portrait mobile, drag RIGHT instead.',
    spotlight: 'power-box',
    screen: 'game',
  },
  {
    icon: '🎯',
    title: 'Fine-tune your aim',
    body: 'Use the ◂ AIM ▸ buttons for precise adjustments. On desktop, arrow keys work too. Space bar fires.',
    spotlight: 'aim-controls',
    screen: 'game',
  },
  {
    icon: '🏆',
    title: 'You\'re ready!',
    body: 'First ball you pocket assigns your group — solids or stripes. Clear your group then legally pocket the 8-ball to win. Good luck!',
    spotlight: null,
    screen: 'any',
  },
];

let tutStep = 0;
let tutActive = false;
let tutorialProfileCheckedFor = null;
let tutorialProfileRefresh = null;

function tutorialSeenOnDevice(username) {
  const key = username ? 'feltora-tutorial-seen:' + username : 'feltora-tutorial-seen:guest';
  try { return localStorage.getItem(key) === '1'; } catch { return false; }
}

function rememberTutorialOnDevice(username) {
  const key = username ? 'feltora-tutorial-seen:' + username : 'feltora-tutorial-seen:guest';
  try { localStorage.setItem(key, '1'); } catch {}
}

function getTutSpotlightEl(key) {
  if (!key) return null;
  if (key === 'canvas')       return document.getElementById('c');
  if (key === 'power-box')    return document.getElementById('power-box');
  if (key === 'aim-controls') return document.querySelector('.aim-controls');
  if (key === 'mode-list')    return document.querySelector('.mode-list');
  return null;
}

function positionTutCard() {
  const card = document.getElementById('tutorial-card');
  const spotlight = document.getElementById('tutorial-spotlight');
  const arrow = document.getElementById('tutorial-arrow');
  const step = TUTORIAL_STEPS[tutStep];
  const el = getTutSpotlightEl(step.spotlight);
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const cardW = Math.min(360, vw - 24);
  const cardH = card.offsetHeight || 240;
  const pad = 16;

  // reset — always use pixel left + no transform to avoid iPhone conflict
  arrow.style.display = 'none';
  spotlight.style.display = 'none';
  card.style.transform = 'none';
  card.style.bottom = '';

  // horizontal centre — always pixel-based, safe on all devices
  const cardLeft = Math.max(pad, Math.min(vw - cardW - pad, (vw - cardW) / 2));
  card.style.left = `${cardLeft}px`;
  card.style.width = `${cardW}px`;

  if (!el) {
    card.style.top = `${Math.max(pad, (vh - cardH) / 2)}px`;
    return;
  }

  const r = el.getBoundingClientRect();
  spotlight.style.display = 'block';
  spotlight.style.top    = `${r.top - 6}px`;
  spotlight.style.left   = `${r.left - 6}px`;
  spotlight.style.width  = `${r.width + 12}px`;
  spotlight.style.height = `${r.height + 12}px`;

  // try below, then above, then safe centre
  const belowTop = r.bottom + pad;
  const aboveTop = r.top - cardH - pad;
  if (belowTop + cardH + pad <= vh) {
    card.style.top = `${belowTop}px`;
  } else if (aboveTop >= pad) {
    card.style.top = `${aboveTop}px`;
  } else {
    card.style.top = `${Math.max(pad, Math.min(vh - cardH - pad, (vh - cardH) / 2))}px`;
  }
}

function renderTutStep() {
  const step = TUTORIAL_STEPS[tutStep];
  document.getElementById('tutorial-icon').textContent  = step.icon;
  document.getElementById('tutorial-title').textContent = step.title;
  document.getElementById('tutorial-body').textContent  = step.body;
  document.getElementById('tutorial-next').textContent  =
    tutStep === TUTORIAL_STEPS.length - 1 ? '🎮 Let\'s play!' : 'Next →';

  const dots = document.getElementById('tutorial-step-indicator');
  dots.innerHTML = TUTORIAL_STEPS.map((_, i) => {
    const cls = i < tutStep ? 'done' : i === tutStep ? 'active done' : '';
    return `<span class="${cls}"></span>`;
  }).join('');

  // re-run positioning after a frame so card height is known
  requestAnimationFrame(() => positionTutCard());
}

function getActiveScreen() {
  if (document.getElementById('game-screen').classList.contains('active'))   return 'game';
  if (document.getElementById('lobby-screen').classList.contains('active'))  return 'lobby';
  if (document.getElementById('auth-screen').classList.contains('active'))   return 'auth';
  return 'other';
}

function getFirstRelevantStep() {
  const screen = getActiveScreen();
  return TUTORIAL_STEPS.findIndex((s) => s.screen === 'any' || s.screen === screen);
}

function startTutorial(force = false) {
  const auth = window.FeltoraAuth;
  const username = auth && auth.currentUser();
  if (!force && tutorialSeenOnDevice(username)) return;
  if (!force && username) {
    const account = auth.getAccount(username);
    if (account && account.tutorialCompleted) {
      rememberTutorialOnDevice(username);
      return;
    }
    if (tutorialProfileCheckedFor !== username) {
      if (tutorialProfileRefresh) return;
      tutorialProfileRefresh = auth.refreshProfile().then((profile) => {
        tutorialProfileCheckedFor = username;
        if (profile && profile.tutorialCompleted) {
          rememberTutorialOnDevice(username);
          return;
        }
        startTutorial(false);
      }).catch((error) => {
        tutorialProfileCheckedFor = username;
        console.error('Tutorial preference could not be loaded:', error);
        startTutorial(false);
      }).finally(() => {
        tutorialProfileRefresh = null;
      });
      return;
    }
  }
  tutStep = Math.max(0, getFirstRelevantStep());
  tutActive = true;
  const overlay = document.getElementById('tutorial-overlay');
  overlay.classList.add('active');
  renderTutStep();
}

function closeTutorial() {
  tutActive = false;
  document.getElementById('tutorial-overlay').classList.remove('active');
  const auth = window.FeltoraAuth;
  rememberTutorialOnDevice(auth && auth.currentUser());
  if (auth && auth.currentUser()) auth.update({ tutorialCompleted: true });
}

function tutNext() {
  // skip steps not relevant to current screen
  const screen = getActiveScreen();
  let next = tutStep + 1;
  while (next < TUTORIAL_STEPS.length) {
    const s = TUTORIAL_STEPS[next];
    if (s.screen === 'any' || s.screen === screen) break;
    next++;
  }
  if (next >= TUTORIAL_STEPS.length) {
    closeTutorial();
  } else {
    tutStep = next;
    renderTutStep();
  }
}

document.getElementById('tutorial-next').addEventListener('click', tutNext);
document.getElementById('tutorial-skip').addEventListener('click', closeTutorial);
document.getElementById('tutorial-backdrop').addEventListener('click', closeTutorial);
window.addEventListener('resize', () => { if (tutActive) positionTutCard(); });

const howToPlayBtn = document.getElementById('how-to-play-btn');
if (howToPlayBtn) howToPlayBtn.addEventListener('click', () => startTutorial(true));

// auto-show for first-time users after they enter the game screen
// patched directly into showScreen below

// ── Presence (online count) ──────────────────────────────────────
function updateOnlineCountBadge(n) {
  const el = document.getElementById('online-count-num');
  if (el) el.textContent = n > 0 ? String(n) : '—';
}

if (window.FeltoraOnline) {
  window.FeltoraOnline.joinPresence();
  window.FeltoraOnline.getOnlineCount().then(updateOnlineCountBadge);
  window.FeltoraOnline.subscribeOnlineCount(updateOnlineCountBadge);
  window.addEventListener('pagehide', () => {
    window.FeltoraOnline.destroy();
    window.FeltoraOnline.leavePresence();
  });
  window.addEventListener('beforeunload', () => window.FeltoraOnline.leavePresence());
}

// Bug fix 4: warn before refresh/close during an active online game
window.addEventListener('beforeunload', (e) => {
  if (onlineMode && state !== 'over') {
    e.preventDefault();
    e.returnValue = '';
  }
});

// ── Lobby bottom nav ─────────────────────────────────────────────
(function() {
  var lbnCommunity = document.getElementById('lbn-community');
  var lbnHome = document.getElementById('lbn-home');
  var lbnPhone = document.getElementById('lbn-phone');

  if (lbnCommunity) {
    lbnCommunity.addEventListener('click', function() {
      showScreen('community');
      if (typeof communityRenderFeed === 'function') communityRenderFeed();
    });
  }

  if (lbnHome) {
    lbnHome.addEventListener('click', function() {
      showScreen('lobby');
    });
  }

  if (lbnPhone) {
    lbnPhone.addEventListener('click', function() {
      if (window.FeltoraPhone && typeof window.FeltoraPhone.open === 'function') {
        window.FeltoraPhone.open();
        return;
      }
      var modal = document.getElementById('game-phone-modal');
      var inner = document.getElementById('game-phone-modal-inner');
      var frame = document.getElementById('phone-frame');
      if (!modal || !inner || !frame) return;
      if (!inner.contains(frame)) inner.appendChild(frame);
      modal.hidden = false;
    });
  }

  // Keep home tab highlighted when on lobby
  var origShow = window.showScreen;
  if (typeof showScreen === 'function') {
    var _orig = showScreen;
    showScreen = function(name) {
      _orig(name);
      if (lbnHome) lbnHome.classList.toggle('active', name === 'lobby');
      if (lbnCommunity) lbnCommunity.classList.toggle('active', name === 'community');
    };
  }
})();
