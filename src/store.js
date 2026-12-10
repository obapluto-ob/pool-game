// FELTORA collection and cosmetic unlocks.
(function() {
  var FREE = {
    cues: ['wood', 'carbon', 'ivory', 'black', 'gold', 'chrome', 'crimson'],
    felts: ['green', 'blue', 'burgundy', 'slate', 'sand'],
    balls: [],
    mascots: ['marlow', 'ivy', 'rook', 'pip'],
    tables: ['classic', 'hexagon-table', 'pentagon-table'],
    titles: [],
    tipTier: 0
  };
  var CATEGORIES = ['cues', 'felts', 'balls', 'mascots', 'tables', 'titles'];
  var CATALOG = [
    { id: 'wood', name: 'Wood', category: 'cues', icon: '🪵', price: 0 },
    { id: 'carbon', name: 'Carbon', category: 'cues', icon: '◈', price: 0 },
    { id: 'ivory', name: 'Ivory', category: 'cues', icon: '◇', price: 0 },
    { id: 'black', name: 'Black', category: 'cues', icon: '◼', price: 0 },
    { id: 'gold', name: 'Gold', category: 'cues', icon: '✧', price: 0 },
    { id: 'chrome', name: 'Chrome', category: 'cues', icon: '◉', price: 0 },
    { id: 'crimson', name: 'Crimson', category: 'cues', icon: '◆', price: 0 },
    { id: 'neon', name: 'Neon', category: 'cues', icon: '✦', price: 800 },
    { id: 'obsidian', name: 'Obsidian', category: 'cues', icon: '◆', price: 1200 },
    { id: 'bamboo', name: 'Bamboo', category: 'cues', icon: '❖', price: 600 },
    { id: 'phantom', name: 'Phantom', category: 'cues', price: 500, legacyTier: 1, icon: '◌' },
    { id: 'inferno', name: 'Inferno', category: 'cues', price: 1500, legacyTier: 2, icon: '✹' },
    { id: 'ghost', name: 'Ghost', category: 'cues', price: 3000, legacyTier: 3, icon: '☄' },
    { id: 'legend-cue', name: 'Legend', category: 'cues', price: 5000, legacyTier: 4, icon: '✧' },
    { id: 'green', name: 'Green', category: 'felts', icon: '🟢', price: 0 },
    { id: 'blue', name: 'Blue', category: 'felts', icon: '🔵', price: 0 },
    { id: 'burgundy', name: 'Burgundy', category: 'felts', icon: '🟣', price: 0 },
    { id: 'slate', name: 'Slate', category: 'felts', icon: '⬜', price: 0 },
    { id: 'sand', name: 'Sand', category: 'felts', icon: '🟤', price: 0 },
    { id: 'midnight', name: 'Midnight', category: 'felts', icon: '🌑', price: 700 },
    { id: 'crimson', name: 'Crimson', category: 'felts', icon: '🔴', price: 900 },
    { id: 'obsidian-felt', name: 'Obsidian', category: 'felts', price: 500, legacyTier: 1, icon: '⬛' },
    { id: 'galaxy', name: 'Galaxy', category: 'felts', price: 3000, legacyTier: 3, icon: '🌌' },
    { id: 'gold-balls', name: 'Gold balls', category: 'balls', icon: '🟡', price: 1000 },
    { id: 'marble-balls', name: 'Marble balls', category: 'balls', icon: '⚪', price: 1500 },
    { id: 'chrome-balls', name: 'Chrome balls', category: 'balls', icon: '🔘', price: 1500, legacyTier: 2 },
    { id: 'unmarked-balls', name: 'Unnumbered set', category: 'balls', icon: '○', price: 1200 },
    { id: 'marlow', name: 'Marlow', category: 'mascots', icon: '🐺', price: 0 },
    { id: 'ivy', name: 'Ivy', category: 'mascots', icon: '🦊', price: 0 },
    { id: 'rook', name: 'Rook', category: 'mascots', icon: '🐻', price: 0 },
    { id: 'pip', name: 'Pip', category: 'mascots', icon: '🐰', price: 0 },
    { id: 'zara', name: 'Zara', category: 'mascots', icon: '🦊', price: 500 },
    { id: 'knox', name: 'Knox', category: 'mascots', icon: '🐻', price: 500 },
    { id: 'lena', name: 'Lena', category: 'mascots', price: 1500, legacyTier: 2, icon: '🦉' },
    { id: 'dex', name: 'Dex', category: 'mascots', price: 3000, legacyTier: 3, icon: '🦝' },
    { id: 'classic', name: 'Classic table', category: 'tables', icon: '▰', price: 0 },
    { id: 'octagon-table', name: 'Octagon', category: 'tables', icon: '⬡', price: 2400 },
    { id: 'hexagon-table', name: 'Hexagon', category: 'tables', icon: '⬢', price: 0 },
    { id: 'pentagon-table', name: 'Pentagon', category: 'tables', icon: '⬟', price: 0 },
    { id: 'v-table', name: 'Vanguard', category: 'tables', icon: '▽', price: 2800 },
    { id: 'l-table', name: 'Corner Run', category: 'tables', icon: '⌞', price: 3000 },
    { id: 'grinder', name: 'The Grinder', category: 'titles', icon: '♧', price: 300, title: 'The Grinder' },
    { id: 'night-owl', name: 'Night Owl', category: 'titles', icon: '☾', price: 400, title: 'Night Owl' },
    { id: 'supporter', name: 'FELTORA Star', category: 'titles', icon: '⭐', price: 500, legacyTier: 1, title: 'FELTORA Star' },
    { id: 'flame-title', name: 'Flame', category: 'titles', icon: '🔥', price: 1500, legacyTier: 2, title: 'Flame' },
    { id: 'ghost-title', name: 'Ghost Tier', category: 'titles', icon: '👻', price: 3000, legacyTier: 3, title: 'Ghost Tier' },
    { id: 'feltora-legend', name: 'FELTORA Legend', category: 'titles', icon: '👑', price: 5000, legacyTier: 4, title: 'FELTORA Legend' }
  ];
  var TABS = [
    { id: 'all', label: 'All' },
    { id: 'cues', label: 'Cues' },
    { id: 'felts', label: 'Felts' },
    { id: 'balls', label: 'Balls' },
    { id: 'mascots', label: 'Mascots' },
    { id: 'tables', label: 'Tables' },
    { id: 'titles', label: 'Titles' }
  ];
  var currentTab = 'all';
  var walletState = { balance: 0, inventory: {}, transactions: [], loaded: false, uid: null };
  var fallbackSessionId = 'tab-' + Date.now().toString(36) + Math.random().toString(36).slice(2);

  function account() {
    var auth = window.FeltoraAuth;
    var username = auth && auth.currentUser();
    return username && auth.getAccount(username);
  }

  function currentWallet() {
    var auth = window.FeltoraAuth;
    return auth && walletState.uid === auth.uid()
      ? walletState
      : { balance: 0, inventory: {}, transactions: [], loaded: false, uid: auth && auth.uid() };
  }

  function normalizeUnlocks(value) {
    var result = Object.assign({}, FREE, value && typeof value === 'object' ? value : {});
    CATEGORIES.forEach(function(category) {
      var owned = Array.isArray(result[category]) ? result[category].filter(function(id) {
        return typeof id === 'string';
      }) : [];
      result[category] = Array.from(new Set(FREE[category].concat(owned)));
    });
    result.tipTier = Math.max(0, Math.min(4, Number(result.tipTier) || 0));
    return result;
  }

  function normalizePoints(value) {
    var date = new Date().toISOString().slice(0, 10);
    var points = value && typeof value === 'object' ? value : {};
    return {
      today: points.lastReset === date ? Math.max(0, Number(points.today) || 0) : 0,
      total: Math.max(0, Number(points.total) || 0),
      lastReset: date
    };
  }

  function save(fields) {
    var auth = window.FeltoraAuth;
    if (!auth || !auth.currentUser()) return false;
    return auth.update(fields) || false;
  }

  function isSupporter(profile) {
    var supporter = profile && profile.supporter;
    if (!supporter || !Number(supporter.tier)) return false;
    return !supporter.expiresAt || supporter.expiresAt > Date.now();
  }

  function hasTipTier(profile) {
    return !!(profile && profile.unlocks && Number(profile.unlocks.tipTier) > 0) || isSupporter(profile);
  }

  function syncWallet(response, expectedUid) {
    if (!response || !Number.isSafeInteger(response.balance) || response.balance < 0) {
      throw new Error('The wallet returned an invalid balance. Refresh and try again.');
    }
    var auth = window.FeltoraAuth;
    if (!auth || auth.uid() !== expectedUid) {
      throw new Error('Your account changed while the wallet was loading. Refresh and try again.');
    }
    var inventory = response.inventory && typeof response.inventory === 'object' ? response.inventory : {};
    walletState = {
      balance: response.balance,
      inventory: inventory,
      transactions: Array.isArray(response.transactions) ? response.transactions : [],
      loaded: true,
      uid: expectedUid
    };
    render();
    window.dispatchEvent(new CustomEvent('feltora:wallet-updated', { detail: walletState }));
    return walletState;
  }

  async function walletAction(action, fields) {
    var auth = window.FeltoraAuth;
    if (!auth || !auth.currentUser()) throw new Error('Sign in to use wallet credits.');
    var uid = auth.uid();
    if (walletState.uid && walletState.uid !== uid) {
      walletState = { balance: 0, inventory: {}, transactions: [], loaded: false, uid: uid };
    }
    if (action === 'purchase' || action === 'transfer') {
      await refreshWallet();
      if (auth.uid() !== uid) {
        throw new Error('Your account changed while the wallet was refreshing. Try again.');
      }
    }
    var idToken = await auth.getIdToken();
    if (!idToken) {
      throw new Error('Your sign-in expired. Sign in again to use wallet credits.');
    }
    if (auth.uid() !== uid) {
      throw new Error('Your account changed while the wallet request was starting. Try again.');
    }
    var response = await fetch('/api/wallet', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer ' + idToken
      },
      body: JSON.stringify(Object.assign({ action: action }, fields || {}))
    });
    var result = await response.json().catch(function() { return {}; });
    if (auth.uid() !== uid) {
      throw new Error('Your account changed while the wallet request was processing. Refresh and try again.');
    }
    if (!response.ok) {
      var error = new Error(result.error || 'The wallet request could not be completed.');
      error.status = response.status;
      if (response.status === 409 && (action === 'purchase' || action === 'transfer')
          && auth.uid() === uid) {
        await refreshWallet().catch(function(refreshError) {
          console.error('Wallet balance could not be refreshed after a rejected action:', refreshError);
        });
      }
      throw error;
    }
    if (Number.isSafeInteger(result.balance)) syncWallet(result, uid);
    return result;
  }

  async function refreshWallet() {
    var auth = window.FeltoraAuth;
    if (!auth || !auth.currentUser()) {
      walletState = { balance: 0, inventory: {}, transactions: [], loaded: false, uid: null };
      render();
      throw new Error('Sign in to see your FELTORA wallet.');
    }
    return walletAction('get');
  }

  async function lookupPlayer(username) {
    return (await lookupPlayerIdentity(username)).username;
  }

  async function lookupPlayerIdentity(username) {
    var result = await walletAction('lookup-player', { username: username });
    if (!result || typeof result.username !== 'string' || typeof result.uid !== 'string') {
      throw new Error('The player lookup returned an invalid response.');
    }
    return { username: result.username, uid: result.uid };
  }

  function newRequestId() {
    if (window.crypto && typeof window.crypto.randomUUID === 'function') return window.crypto.randomUUID();
    return Date.now().toString(36) + '-' + Math.random().toString(36).slice(2);
  }

  function owns(item, profile) {
    var unlocks = normalizeUnlocks(profile && profile.unlocks);
    var wallet = currentWallet();
    var legacyTier = Math.max(
      unlocks.tipTier,
      isSupporter(profile) ? Number(profile.supporter.tier) || 0 : 0
    );
    return unlocks[item.category].indexOf(item.id) !== -1
      || (wallet.inventory[item.category] || []).indexOf(item.id) !== -1
      || (item.legacyTier && legacyTier >= item.legacyTier);
  }

  function equipped(item, profile) {
    if (!profile) return false;
    var current = profile.equipped && profile.equipped[item.category];
    if (item.category === 'cues') current = profile.cue || current;
    if (item.category === 'felts') current = profile.felt || current;
    if (item.category === 'balls') current = profile.ballSkin || current;
    if (item.category === 'mascots') current = profile.avatar || current;
    if (item.category === 'tables') current = profile.tableShape || current || 'classic';
    if (item.category === 'titles') current = profile.title || current;
    return current === item.id;
  }

  function itemPrice(item) {
    if (item.price) return item.price.toLocaleString() + ' pts · ' + item.price.toLocaleString() + ' credits';
    return 'Free';
  }

  function renderCueArt(item) {
    var colors = {
      wood: ['#d9b27a', '#5b3a1e'], carbon: ['#c4d2d6', '#25343a'], ivory: ['#fff2d6', '#88795e'],
      black: ['#f3f6ff', '#23262b'], gold: ['#f3d27b', '#795f18'], chrome: ['#e8edf5', '#6a7080'],
      crimson: ['#e84040', '#6b0f0f'], neon: ['#16d69a', '#0d7b60'], obsidian: ['#9fa9c1', '#171a25'],
      bamboo: ['#c7dc8e', '#40552b'], phantom: ['#d8e6ff', '#6b7896'], inferno: ['#ff9b59', '#742716'],
      ghost: ['#b5fff0', '#366c68'], 'legend-cue': ['#ffe69a', '#7c5c20']
    };
    var pair = colors[item.id] || ['#d9b27a', '#5b3a1e'];
    var id = 'cue-art-' + item.id;
    return '<svg viewBox="0 0 100 100" focusable="false">'
      + '<defs><linearGradient id="' + id + '" x1="0" x2="1" y1="0" y2="1"><stop stop-color="' + pair[0] + '"/><stop offset="1" stop-color="' + pair[1] + '"/></linearGradient></defs>'
      + '<path d="M17 81 74 24l7 7-57 57z" fill="url(#' + id + ')" stroke="rgba(255,255,255,.55)" stroke-width="1.5"/>'
      + '<path d="m67 31 7-7 7 7-7 7zM14 84l5-5 5 5-5 5z" fill="#d5b875"/>'
      + '<path d="m27 70 4 4m4-11 4 4m4-11 4 4m4-11 4 4" stroke="rgba(255,255,255,.68)" stroke-width="2"/>'
      + '<path d="m21 79 57-57" stroke="rgba(255,255,255,.35)" stroke-width="1"/></svg>';
  }

  function renderFeltArt(item) {
    var colors = {
      green: '#1e6038', blue: '#133670', burgundy: '#5e1222', slate: '#2c3a48',
      sand: '#6e5830', midnight: '#182139', crimson: '#70172e',
      'obsidian-felt': '#242731', galaxy: '#2b2050'
    };
    var felt = colors[item.id] || '#1e6038';
    return '<svg viewBox="0 0 100 100" focusable="false">'
      + '<rect x="7" y="22" width="86" height="57" rx="13" fill="#6a4528"/>'
      + '<rect x="13" y="27" width="74" height="47" rx="8" fill="' + felt + '" stroke="#c99b54" stroke-width="2"/>'
      + '<path d="M20 34h60M20 67h60" stroke="rgba(255,255,255,.12)" stroke-width="1"/>'
      + '<circle cx="17" cy="31" r="4" fill="#111713"/><circle cx="50" cy="29" r="3.5" fill="#111713"/>'
      + '<circle cx="83" cy="31" r="4" fill="#111713"/><circle cx="17" cy="70" r="4" fill="#111713"/>'
      + '<circle cx="50" cy="72" r="3.5" fill="#111713"/><circle cx="83" cy="70" r="4" fill="#111713"/>'
      + '<path d="M20 82h60" stroke="#d4b16f" stroke-width="3" stroke-linecap="round"/></svg>';
  }

  function renderBallArt(item) {
    var chrome = item.id === 'chrome-balls';
    var marble = item.id === 'marble-balls';
    var unnumbered = item.id === 'unmarked-balls';
    var main = chrome ? '#cbd3df' : marble ? '#e5e9ec' : '#e3b52f';
    var dark = chrome ? '#4d5a6c' : marble ? '#8a959d' : '#815f18';
    var gradient = 'ball-art-' + item.id;
    return '<svg viewBox="0 0 100 100" focusable="false">'
      + '<defs><radialGradient id="' + gradient + '" cx=".32" cy=".24" r=".8"><stop stop-color="#fff"/><stop offset=".35" stop-color="' + main + '"/><stop offset="1" stop-color="' + dark + '"/></radialGradient></defs>'
      + '<circle cx="35" cy="59" r="20" fill="url(#' + gradient + ')"/>'
      + '<circle cx="67" cy="62" r="18" fill="url(#' + gradient + ')"/>'
      + '<circle cx="55" cy="34" r="17" fill="url(#' + gradient + ')"/>'
      + (marble
        ? '<path d="M23 51q12 4 22 17m3-42q9 8 10 17m-1 16q9-4 18 2" fill="none" stroke="rgba(80,90,100,.42)" stroke-width="2"/>'
        : unnumbered
          ? ''
          : '<circle cx="35" cy="59" r="8" fill="#f8f6ef"/><circle cx="55" cy="34" r="7" fill="#f8f6ef"/><circle cx="67" cy="62" r="7" fill="#f8f6ef"/>'
          + '<text x="35" y="62" text-anchor="middle" fill="#20201d" font-size="8" font-weight="800">8</text>'
          + '<text x="55" y="37" text-anchor="middle" fill="#20201d" font-size="7" font-weight="800">9</text>'
          + '<text x="67" y="65" text-anchor="middle" fill="#20201d" font-size="7" font-weight="800">3</text>')
      + '</svg>';
  }

  function renderTitleArt(item) {
    var title = item.name.replace(/[^A-Za-z0-9 ]/g, '').slice(0, 3).toUpperCase();
    var marks = {
      grinder: '<path d="M50 23 56 34 68 29 66 42 79 46 69 55 77 66 63 67 60 81 50 72 40 81 37 67 23 66 31 55 21 46 34 42 32 29 44 34z" fill="#d2a84c" stroke="#f8dfa0" stroke-width="2"/><circle cx="50" cy="53" r="13" fill="#17211c" stroke="#f5d477" stroke-width="2"/><path d="M42 57 56 43m-9 17 10-10" stroke="#f4e3b2" stroke-width="3" stroke-linecap="round"/>',
      'night-owl': '<path d="M68 28a25 25 0 1 0 4 41A21 21 0 0 1 68 28z" fill="#8ec9e8" stroke="#d7f0ff" stroke-width="2"/><circle cx="39" cy="53" r="9" fill="#d9e7f0"/><circle cx="40" cy="53" r="4" fill="#293249"/><path d="m48 52 8 4-8 4z" fill="#e1ae55"/><path d="M31 39 34 29 42 38m12 0 8-9 3 12" fill="#657eb2"/>',
      supporter: '<path d="m50 25 8 17 19 3-14 13 3 19-16-9-17 9 4-19-14-13 19-3z" fill="#f3cf67" stroke="#fff1ba" stroke-width="2"/><circle cx="50" cy="53" r="10" fill="#785229"/><path d="m45 54 4 4 7-9" fill="none" stroke="#fff3c9" stroke-width="2.5"/>',
      'flame-title': '<path d="M51 25q9 15 0 23 2-10-8-15 2 14-7 21-7 6-5 15 3 14 19 14 19 0 20-17 1-13-10-24 2 11-4 15 2-18-5-32z" fill="#fa7544" stroke="#ffc179" stroke-width="2"/><path d="M50 52q8 11 2 16 1-7-5-9 1 9-4 13-2 7 6 9 11 0 11-9 1-9-10-20z" fill="#ffe38b"/>',
      'ghost-title': '<path d="M30 69V50q0-22 20-22t20 22v20l-8-5-7 8-6-8-7 8-5-8z" fill="#9bdbdc" stroke="#d9ffff" stroke-width="2"/><ellipse cx="42" cy="51" rx="4" ry="7" fill="#17272e"/><ellipse cx="58" cy="51" rx="4" ry="7" fill="#17272e"/><path d="M42 65q8 5 16 0" fill="none" stroke="#4b777f" stroke-width="2"/>',
      'feltora-legend': '<path d="m27 43 12 7 5-18 7 14 8-14 4 18 11-7-3 27H30z" fill="#edc85b" stroke="#fff0b0" stroke-width="2"/><circle cx="50" cy="57" r="12" fill="#422c69" stroke="#f7db83" stroke-width="2"/><path d="m50 47 3 7 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z" fill="#fff0b0"/>'
    };
    var mark = marks[item.id] || '<path d="m50 28 8 16 18 3-13 12 3 18-16-9-16 9 3-18-13-12 18-3z" fill="#d2a84c"/>';
    return '<svg viewBox="0 0 100 100" focusable="false">'
      + '<defs><radialGradient id="title-art-' + item.id + '" cx=".35" cy=".2" r=".9"><stop stop-color="#f8e7ae"/><stop offset=".35" stop-color="#ad7930"/><stop offset="1" stop-color="#302144"/></radialGradient></defs>'
      + '<path d="M50 5 60 16 75 13 79 28 93 37 85 51 89 67 74 73 66 89 51 83 36 91 28 76 12 73 15 57 5 45 16 32 14 17 31 15z" fill="url(#title-art-' + item.id + ')" stroke="#f7da80" stroke-width="2"/>'
      + '<circle cx="50" cy="52" r="38" fill="rgba(13,20,24,.82)" stroke="rgba(255,244,198,.65)" stroke-width="1.5"/>'
      + mark
      + '<text x="50" y="91" text-anchor="middle" fill="#fff0b0" font-size="7" font-weight="900" letter-spacing="1.2">' + title + '</text></svg>';
  }

  function renderMascotArt(item) {
    var art = {
      marlow: '<path d="M25 42 21 17l23 16m31 9 4-25-23 16" fill="#287c56" stroke="#c3e6ba" stroke-width="3" stroke-linejoin="round"/><path d="M27 48q0-24 23-24t23 24l-5 25-18 12-18-12z" fill="#287c56" stroke="#c3e6ba" stroke-width="2"/><path d="m34 59 16-8 16 8-5 14-11 5-11-5z" fill="#d9c9a8"/><path d="m42 48 4 2m12-2-4 2" stroke="#f5f0d7" stroke-width="4" stroke-linecap="round"/><path d="m46 65 4-3 4 3-4 3z" fill="#17231c"/>',
      ivy: '<path d="m25 45-5-27 24 16m31 11 5-27-24 16" fill="#b85b32" stroke="#ffd394" stroke-width="3" stroke-linejoin="round"/><path d="M28 49q0-23 22-23t22 23l-5 22-17 13-17-13z" fill="#d87942" stroke="#ffd394" stroke-width="2"/><path d="m34 61 16-9 16 9-7 12H41z" fill="#f3dfc5"/><path d="M40 48h7m7 0h7" stroke="#fff1d2" stroke-width="4" stroke-linecap="round"/><path d="M67 28q8-11 17-6-4 10-14 11" fill="#9fce72" stroke="#e9f4b4" stroke-width="2"/>',
      rook: '<circle cx="32" cy="37" r="13" fill="#9b653a" stroke="#e5c28d" stroke-width="3"/><circle cx="68" cy="37" r="13" fill="#9b653a" stroke="#e5c28d" stroke-width="3"/><path d="M24 53q0-25 26-25t26 25l-5 21-21 11-21-11z" fill="#9b653a" stroke="#e5c28d" stroke-width="2"/><ellipse cx="50" cy="63" rx="18" ry="13" fill="#e1c49b"/><circle cx="41" cy="50" r="3" fill="#fff1ce"/><circle cx="59" cy="50" r="3" fill="#fff1ce"/><path d="m46 62 4-3 4 3-4 4z" fill="#302218"/><path d="m37 77 13-7 13 7-13 9z" fill="#485944" stroke="#d6c48c" stroke-width="2"/>',
      pip: '<path d="M34 43 31 8q-1-8 7-3l14 28m13 10 5-34q1-8 8-2l8 35" fill="#dfd5ba" stroke="#f8c5c6" stroke-width="3" stroke-linejoin="round"/><path d="m38 20 9 17m19-8 10-17" stroke="#ec9da8" stroke-width="5" stroke-linecap="round"/><ellipse cx="51" cy="57" rx="27" ry="28" fill="#e8dcc5" stroke="#fff3dc" stroke-width="2"/><circle cx="42" cy="53" r="3" fill="#29302d"/><circle cx="60" cy="53" r="3" fill="#29302d"/><ellipse cx="51" cy="62" rx="5" ry="4" fill="#ed8a9b"/><path d="m43 70 8 5 8-5" fill="none" stroke="#785c58" stroke-width="2" stroke-linecap="round"/><path d="m76 70 5 5-5 5-5-5z" fill="#f4d36f"/>',
      zara: '<path d="m25 48-8-30 28 16m30 14 8-30-28 16" fill="#9c3d74" stroke="#f1b6df" stroke-width="3" stroke-linejoin="round"/><path d="M28 50q0-23 22-23t22 23l-5 22-17 13-17-13z" fill="#b64c87" stroke="#f1b6df" stroke-width="2"/><path d="m34 61 16-8 16 8-7 12H41z" fill="#f5d9ec"/><path d="m39 49 6 2m16-2-6 2" stroke="#fff0fa" stroke-width="4" stroke-linecap="round"/><path d="m35 30 4-12 8 8 7-15 7 15 9-8 3 12" fill="#e8bf68" stroke="#fff0b7" stroke-width="2" stroke-linejoin="round"/><circle cx="50" cy="16" r="3" fill="#f8f2d5"/>',
      knox: '<path d="M29 42 25 22l20 12m26 8 4-20-20 12" fill="#385a99" stroke="#c8d7f0" stroke-width="3"/><path d="M25 47q0-23 25-23t25 23l-5 27-20 12-20-12z" fill="#385a99" stroke="#c8d7f0" stroke-width="2"/><path d="m30 43 20-20 20 20-4 23H34z" fill="#283858" stroke="#a9c5e8" stroke-width="2"/><path d="M35 51h11m8 0h11" stroke="#8fe7ef" stroke-width="4" stroke-linecap="round"/><path d="m43 67 7-5 7 5-7 9z" fill="#d4b460" stroke="#fff0b7" stroke-width="2"/><path d="M50 23V13l8 7" fill="#f0c967" stroke="#fff0b7" stroke-width="2"/>',
      lena: '<path d="m22 48 3-22 12 10m41 12-3-22-12 10" fill="#75549a" stroke="#dfcdf7" stroke-width="3" stroke-linejoin="round"/><path d="M25 49q0-23 25-23t25 23l-4 23-21 13-21-13z" fill="#75549a" stroke="#dfcdf7" stroke-width="2"/><circle cx="40" cy="52" r="12" fill="#f0dfb6"/><circle cx="60" cy="52" r="12" fill="#f0dfb6"/><circle cx="40" cy="52" r="5" fill="#342b48"/><circle cx="60" cy="52" r="5" fill="#342b48"/><path d="m47 59 3 5 3-5" fill="#e6ad58"/><path d="m26 68 13 5 11 12 11-12 13-5-6 17-18 6-18-6z" fill="#b98be0"/>',
      dex: '<path d="M28 42 23 19l21 14m28 9 5-23-21 14" fill="#647b91" stroke="#c2d4df" stroke-width="3"/><path d="M26 48q0-24 24-24t24 24l-5 26-19 12-19-12z" fill="#647b91" stroke="#c2d4df" stroke-width="2"/><path d="M28 48q10-8 22-3 12-5 22 3l-5 13q-9-5-17 0-8-5-17 0z" fill="#26343d" stroke="#b6c8ce" stroke-width="2"/><circle cx="40" cy="51" r="3" fill="#f2d581"/><circle cx="60" cy="51" r="3" fill="#f2d581"/><ellipse cx="50" cy="66" rx="12" ry="8" fill="#d2c8b3"/><path d="m45 63 5 4 5-4m-12 10 7-2 7 2" fill="none" stroke="#303b40" stroke-width="2"/><path d="m70 77 8 4-7 6-7-4z" fill="#e3b969"/>'
    }[item.id] || '<circle cx="50" cy="52" r="25" fill="#287c56"/>';
    var id = 'mascot-glow-' + item.id;
    return '<svg viewBox="0 0 100 100" focusable="false">'
      + '<defs><radialGradient id="' + id + '" cx="50%" cy="35%" r="65%"><stop stop-color="#293b38"/><stop offset="1" stop-color="#0b1114"/></radialGradient></defs>'
      + '<circle cx="50" cy="50" r="47" fill="url(#' + id + ')" stroke="#d7b75d" stroke-width="2"/>'
      + '<circle cx="50" cy="50" r="42" fill="none" stroke="rgba(255,255,255,.16)" stroke-width="1" stroke-dasharray="2 5"/>'
      + art + '<path d="m17 26 2 4 4 1-4 2-2 4-1-4-4-2 4-1zM80 66l2 4 4 1-4 2-2 4-1-4-4-2 4-1z" fill="#f0d37a"/></svg>';
  }

  function renderTableArt(item) {
    var shapes = {
      classic: 'M15 25h70v50H15z',
      'octagon-table': 'M31 13h38l18 18v38L69 87H31L13 69V31z',
      'hexagon-table': 'M30 14h40l22 36-22 36H30L8 50z',
      'pentagon-table': 'M50 10 92 40 76 90H24L8 40z',
      'v-table': 'M14 18h72l10 20-46 48L4 38z',
      'l-table': 'M14 14h72v24H38v48H14z'
    };
    var path = shapes[item.id] || shapes.classic;
    return '<svg viewBox="0 0 100 100" focusable="false">'
      + '<path d="' + path + '" fill="#70492a" stroke="#e1bd75" stroke-width="4" stroke-linejoin="round"/>'
      + '<path d="' + path + '" transform="translate(5 5) scale(.9)" fill="#1e6038" stroke="#7ea56d" stroke-width="2" stroke-linejoin="round"/>'
      + '<circle cx="50" cy="50" r="5" fill="#e2bb67"/><circle cx="17" cy="20" r="4" fill="#101713"/>'
      + '<circle cx="83" cy="20" r="4" fill="#101713"/><circle cx="17" cy="80" r="4" fill="#101713"/>'
      + '<circle cx="83" cy="80" r="4" fill="#101713"/></svg>';
  }

  function renderItemArt(item) {
    if (item.category === 'cues') return renderCueArt(item);
    if (item.category === 'felts') return renderFeltArt(item);
    if (item.category === 'balls') return renderBallArt(item);
    if (item.category === 'mascots') return renderMascotArt(item);
    if (item.category === 'tables') return renderTableArt(item);
    return renderTitleArt(item);
  }

  function itemDescription(item) {
    if (item.id === 'unmarked-balls') {
      return 'Clean color-only look. In 9-Ball, a glowing ring marks the legal target.';
    }
    var descriptions = {
      cues: 'A new cue finish. Visual only; shot power stays fair.',
      felts: 'Change the table cloth color. Physics stay the same.',
      balls: 'A distinct ball finish with the same rules and physics.',
      mascots: 'Profile artwork for seats, messages, and results.',
      tables: 'Arcade tables work in bot matches. Online matches use them only when both players vote for the same shape.',
      titles: 'A clubhouse title displayed on your profile.'
    };
    return descriptions[item.category] || '';
  }

  function itemRarity(item) {
    var price = Number(item.price) || 0;
    if (item.legacyTier >= 3 || price >= 3000) return 'mythic';
    if (item.legacyTier >= 2 || price >= 1200) return 'epic';
    if (item.legacyTier >= 1 || price >= 500) return 'rare';
    return 'common';
  }

  function render() {
    var grid = document.getElementById('store-grid');
    var tabs = document.getElementById('store-tabs');
    var balance = document.getElementById('store-points');
    var walletBalance = document.getElementById('store-wallet-balance');
    var wallet = currentWallet();
    var profile = account();
    if (!grid || !tabs || !balance) return;
    tabs.innerHTML = TABS.map(function(tab) {
      return '<button class="store-tab' + (currentTab === tab.id ? ' active' : '') + '" type="button" data-store-tab="' + tab.id + '" aria-pressed="' + (currentTab === tab.id) + '">' + tab.label + '</button>';
    }).join('');
    var points = normalizePoints(profile && profile.points);
    balance.textContent = points.today.toLocaleString();
    if (walletBalance) walletBalance.textContent = wallet.loaded ? wallet.balance.toLocaleString() : '—';
    var items = CATALOG.filter(function(item) { return currentTab === 'all' || item.category === currentTab; });
    grid.innerHTML = items.map(function(item) {
      var owned = owns(item, profile);
      var equippedNow = owned && equipped(item, profile);
      var rarity = itemRarity(item);
      var action;
      if (!profile) action = '<button type="button" class="store-action" data-store-action="signin">Sign in to save</button>';
      else if (equippedNow) action = '<button type="button" class="store-action equipped" disabled>Equipped</button>';
      else if (owned) action = '<button type="button" class="store-action" data-store-action="equip" data-item="' + item.id + '">Equip</button>';
      else if (item.price !== undefined) action = '<div class="store-actions">'
        + '<button type="button" class="store-action" data-store-action="unlock" data-item="' + item.id + '"' + (points.today < item.price ? ' disabled' : '') + '>Unlock with points</button>'
        + (wallet.loaded && wallet.balance >= item.price
          ? '<button type="button" class="store-action wallet-store-action" data-store-action="buy-wallet" data-item="' + item.id + '">Buy with ' + item.price.toLocaleString() + ' credits</button>'
          : '<button type="button" class="store-action wallet-store-action" data-store-action="topup-for-item" data-item="' + item.id + '" data-price="' + item.price + '">Top up to buy (' + item.price.toLocaleString() + ' credits)</button>'
        )
        + '</div>';
      else action = '<button type="button" class="store-action" data-store-action="signin">Sign in to buy</button>';
      return '<article class="store-card store-rarity-' + rarity + (equippedNow ? ' is-equipped' : '') + '">'
        + '<div class="store-card-art" aria-hidden="true">' + renderItemArt(item) + (owned ? '' : '<span class="store-lock">◆</span>') + '</div>'
        + '<strong>' + item.name + '</strong>'
        + '<span class="store-rarity-badge">' + rarity + '</span>'
        + '<span class="store-card-description">' + itemDescription(item) + '</span>'
        + '<span class="store-card-price">' + itemPrice(item) + '</span>'
        + action + '</article>';
    }).join('');
    var customTitle = document.getElementById('store-custom-title');
    if (customTitle) customTitle.hidden = !profile;
    var titleInput = document.getElementById('store-custom-title-input');
    if (titleInput && profile) titleInput.value = profile.customTitle || '';
  }

  function unlock(item) {
    var profile = account();
    if (!profile) return false;
    var points = normalizePoints(profile.points);
    if (!item.price || points.today < item.price || owns(item, profile)) return false;
    var unlocks = normalizeUnlocks(profile.unlocks);
    if (unlocks[item.category].indexOf(item.id) === -1) unlocks[item.category].push(item.id);
    points.today -= item.price;
    save({ points: points, unlocks: unlocks });
    render();
    return true;
  }

  async function buyWithWallet(item) {
    var profile = account();
    if (!profile) throw new Error('Sign in to purchase store items.');
    if (!item || !item.price || owns(item, profile)) return false;
    var result = await walletAction('purchase', {
      category: item.category,
      itemId: item.id,
      requestId: newRequestId()
    });
    if (window.FeltoraPhone && window.FeltoraPhone.notify) {
      window.FeltoraPhone.notify(result.alreadyOwned ? 'You already own this item.' : item.name + ' unlocked with wallet credits.');
    }
    render();
    return true;
  }

  function equip(item) {
    var profile = account();
    if (!profile || !owns(item, profile)) return false;
    var fields = { equipped: Object.assign({}, profile.equipped || {}) };
    fields.equipped[item.category] = item.id;
    if (item.category === 'cues') fields.cue = item.id;
    if (item.category === 'felts') fields.felt = item.id;
    if (item.category === 'balls') fields.ballSkin = item.id;
    if (item.category === 'mascots') fields.avatar = item.id;
    if (item.category === 'tables') fields.tableShape = item.id;
    if (item.category === 'titles') fields.title = item.title || item.name;
    if (!save(fields)) {
      if (window.FeltoraPhone && window.FeltoraPhone.notify) {
        window.FeltoraPhone.notify('Could not save this item. Check your sign-in and try again.');
      }
      return false;
    }
    if (item.category === 'cues' && typeof window.setCueStyle === 'function') window.setCueStyle(item.id, true);
    if (item.category === 'felts' && typeof window.setFelt === 'function') window.setFelt(item.id, true);
    if (item.category === 'balls' && typeof window.setBallSkin === 'function') window.setBallSkin(item.id, true);
    if (item.category === 'mascots') {
      if (typeof window.setProfileAvatar === 'function' && !window.setProfileAvatar(item.id, true)) return false;
      if (window.FeltoraPhone && typeof window.FeltoraPhone.updateProfile === 'function') {
        window.FeltoraPhone.updateProfile();
      }
    }
    if (item.category === 'tables' && typeof window.setTableShape === 'function') window.setTableShape(item.id, true);
    if (item.category === 'titles') {
      var title = document.getElementById('profile-mascot-title');
      if (title) title.textContent = fields.title;
    }
    if (window.FeltoraPhone && window.FeltoraPhone.notify) {
      window.FeltoraPhone.notify(item.name + ' equipped.');
    }
    render();
    return true;
  }

  function openCategory(category) {
    if (['all', 'cues', 'felts', 'balls', 'mascots', 'tables', 'titles'].indexOf(category) === -1) return false;
    currentTab = category;
    render();
    return true;
  }

  function addPoints(amount, extra) {
    var profile = account();
    if (!profile) return false;
    var points = normalizePoints(profile.points);
    var earned = Math.max(0, Number(amount) || 0);
    points.today += earned;
    points.total += earned;
    save(Object.assign({ points: points }, extra || {}));
    return true;
  }

  function recordGame(result) {
    var profile = account();
    if (!profile || !result) return null;
    var today = new Date().toISOString().slice(0, 10);
    var yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
    var previousDate = profile.lastPlayedDate || '';
    var firstToday = previousDate !== today;
    var dailyStreak = profile.dailyStreak || 0;
    if (firstToday) dailyStreak = previousDate === yesterday ? dailyStreak + 1 : 1;
    var sessionId;
    try {
      sessionId = sessionStorage.getItem('feltora-game-session');
      if (!sessionId) {
        sessionId = Date.now().toString(36) + Math.random().toString(36).slice(2);
        sessionStorage.setItem('feltora-game-session', sessionId);
      }
    } catch (error) {
      sessionId = fallbackSessionId;
    }
    var previousSessionStreak = profile.sessionId === sessionId ? Number(profile.winStreak) || 0 : 0;
    var winStreak = result.won ? previousSessionStreak + 1 : 0;
    var xpGained = (result.won ? 100 : 40) + Math.max(0, Number(result.foulBonus) || 0);
    var oldXp = Math.max(0, Number(profile.xp) || 0);
    var newXp = oldXp + xpGained;
    var award = (firstToday ? 20 : 0) + (result.won ? 10 : 5) + (winStreak === 3 ? 15 : 0);
    var points = normalizePoints(profile.points);
    points.today += award;
    points.total += award;
    var fields = {
      xp: newXp,
      rank: rankForXp(newXp).name,
      lastPlayedDate: today,
      dailyStreak: dailyStreak,
      winStreak: winStreak,
      sessionId: sessionId,
      points: points
    };
    save(fields);
    return {
      xpGained: xpGained,
      xp: newXp,
      rank: rankForXp(newXp),
      previousRank: rankForXp(oldXp),
      points: points,
      pointsGained: award,
      dailyStreak: dailyStreak,
      winStreak: winStreak,
      firstToday: firstToday
    };
  }

  function rankForXp(xp) {
    var total = Math.max(0, Number(xp) || 0);
    var ranks = [
      { name: 'Hustler', min: 0, max: 499 },
      { name: 'Shark', min: 500, max: 1499 },
      { name: 'Assassin', min: 1500, max: 3999 },
      { name: 'Legend', min: 4000, max: 7999 },
      { name: 'Ghost', min: 8000, max: Infinity }
    ];
    var rank = ranks.find(function(entry) { return total <= entry.max; }) || ranks[ranks.length - 1];
    var next = ranks[ranks.indexOf(rank) + 1];
    return { name: rank.name, min: rank.min, max: rank.max, next: next ? next.min : null };
  }

  document.addEventListener('DOMContentLoaded', function() {
    var tabs = document.getElementById('store-tabs');
    var grid = document.getElementById('store-grid');
    if (!tabs || !grid) return;
    tabs.addEventListener('click', function(event) {
      var button = event.target.closest('[data-store-tab]');
      if (!button) return;
      currentTab = button.dataset.storeTab;
      render();
    });
    grid.addEventListener('click', function(event) {
      var button = event.target.closest('[data-store-action]');
      if (!button) return;
      var item = CATALOG.find(function(entry) { return entry.id === button.dataset.item; });
      if (button.dataset.storeAction === 'signin') {
        if (typeof window.showScreen === 'function') window.showScreen('auth');
      } else if (button.dataset.storeAction === 'unlock' && item) unlock(item);
      else if (button.dataset.storeAction === 'buy-wallet' && item) {
        button.disabled = true;
        buyWithWallet(item).catch(function(error) {
          if (window.FeltoraPhone && window.FeltoraPhone.notify) window.FeltoraPhone.notify(error.message);
          render();
        });
      }
      else if (button.dataset.storeAction === 'topup-for-item' && item) {
        // not enough credits — open wallet top-up with suggested amount
        var price = Number(button.dataset.price) || item.price;
        var wallet = currentWallet();
        var needed = Math.max(0, price - wallet.balance);
        // 10 credits = KSh 1, round up to nearest 100
        var suggestedKes = Math.max(100, Math.ceil(needed / 10 / 100) * 100);
        if (window.FeltoraPhone) {
          window.FeltoraPhone.openApp('mpesa');
          // pre-fill the top-up amount after a short delay for the view to render
          setTimeout(function() {
            var amountInput = document.getElementById('wallet-topup-amount');
            if (amountInput) amountInput.value = suggestedKes;
            var topupPanel = document.getElementById('wallet-topup-panel');
            if (topupPanel) topupPanel.hidden = false;
            if (window.FeltoraPhone.notify) window.FeltoraPhone.notify('You need ' + price.toLocaleString() + ' credits to buy ' + item.name + '. Top up KSh ' + suggestedKes + ' to continue.');
          }, 300);
        }
      }
      else if (button.dataset.storeAction === 'equip' && item) equip(item);
    });
    var topUp = document.getElementById('store-wallet-topup');
    if (topUp) topUp.addEventListener('click', function() {
      if (window.FeltoraPhone) window.FeltoraPhone.openApp('mpesa');
    });
    var saveTitle = document.getElementById('store-custom-title-save');
    if (saveTitle) saveTitle.addEventListener('click', function() {
      var input = document.getElementById('store-custom-title-input');
      var status = document.getElementById('store-custom-title-status');
      var profile = account();
      if (!input || !profile) return;
      var title = input.value.trim().slice(0, 20);
      if (!title) {
        if (status) status.textContent = 'Enter a title before saving.';
        return;
      }
      if (!save({ customTitle: title, title: title })) {
        if (status) status.textContent = 'Title was not saved. Check your sign-in and browser storage.';
        return;
      }
      if (typeof updateAvatarDisplays === 'function') updateAvatarDisplays();
      else {
        var visible = document.getElementById('profile-mascot-title');
        if (visible) visible.textContent = title;
      }
      if (status) status.textContent = 'Title saved and equipped.';
      render();
    });
    render();
  });

  window.FeltoraStore = Object.freeze({
    catalog: CATALOG,
    free: FREE,
    render: render,
    openCategory: openCategory,
    recordGame: recordGame,
    addPoints: addPoints,
    rankForXp: rankForXp,
    hasTipTier: hasTipTier,
    walletAction: walletAction,
    refreshWallet: refreshWallet,
    lookupPlayer: lookupPlayer,
    lookupPlayerIdentity: lookupPlayerIdentity,
    getWallet: currentWallet,
    buyWithWallet: buyWithWallet,
    getPoints: function() {
      var profile = account();
      return normalizePoints(profile && profile.points);
    },
    owns: function(category, id) {
      var item = CATALOG.find(function(entry) { return entry.category === category && entry.id === id; });
      return !!item && owns(item, account());
    }
  });
})();
