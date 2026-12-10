// FELTORA collection and cosmetic unlocks.
(function() {
  var FREE = {
    cues: ['wood', 'carbon', 'ivory', 'black', 'gold', 'chrome', 'crimson'],
    felts: ['green', 'blue', 'burgundy', 'slate', 'sand'],
    balls: [],
    mascots: ['marlow', 'ivy', 'rook', 'pip'],
    titles: [],
    tipTier: 0
  };
  var CATEGORIES = ['cues', 'felts', 'balls', 'mascots', 'titles'];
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
    auth.update(fields);
    return true;
  }

  function isSupporter(profile) {
    var supporter = profile && profile.supporter;
    if (!supporter || !Number(supporter.tier)) return false;
    return !supporter.expiresAt || supporter.expiresAt > Date.now();
  }

  function hasTipTier(profile) {
    return !!(profile && profile.unlocks && Number(profile.unlocks.tipTier) > 0) || isSupporter(profile);
  }

  function syncWallet(response) {
    if (!response || !Number.isSafeInteger(response.balance) || response.balance < 0) {
      throw new Error('The wallet returned an invalid balance. Refresh and try again.');
    }
    var inventory = response.inventory && typeof response.inventory === 'object' ? response.inventory : {};
    walletState = {
      balance: response.balance,
      inventory: inventory,
      transactions: Array.isArray(response.transactions) ? response.transactions : [],
      loaded: true,
      uid: window.FeltoraAuth && window.FeltoraAuth.uid()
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
    var idToken = await auth.getIdToken();
    var response = await fetch('/api/wallet', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer ' + idToken
      },
      body: JSON.stringify(Object.assign({ action: action }, fields || {}))
    });
    var result = await response.json().catch(function() { return {}; });
    if (!response.ok) {
      var error = new Error(result.error || 'The wallet request could not be completed.');
      error.status = response.status;
      throw error;
    }
    if (Number.isSafeInteger(result.balance)) syncWallet(result);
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
    return '<svg viewBox="0 0 100 100" focusable="false">'
      + '<path d="M50 9 59 20l15-3 3 15 13 8-7 13 3 15-15 3-8 13-13-7-15 3-3-15-13-8 7-13-3-15 15-3z" fill="#a97a2e" stroke="#f0ce7a" stroke-width="2"/>'
      + '<circle cx="50" cy="50" r="25" fill="#17211c" stroke="#f0ce7a" stroke-width="2"/>'
      + '<text x="50" y="54" text-anchor="middle" fill="#f8e6b1" font-size="12" font-weight="800">' + title + '</text>'
      + '<text x="50" y="67" text-anchor="middle" fill="#c6a960" font-size="5" letter-spacing="1.2">FELTORA</text></svg>';
  }

  function renderMascotArt(item) {
    var tones = {
      marlow: '#1e7650', ivy: '#237b59', rook: '#176947', pip: '#27805a',
      zara: '#8b3a6e', knox: '#2a4a8c', lena: '#c47a2a', dex: '#4f647d'
    };
    var tone = tones[item.id] || '#1e7650';
    var initial = item.name.charAt(0).toUpperCase();
    return '<svg viewBox="0 0 100 100" focusable="false">'
      + '<circle cx="50" cy="50" r="47" fill="#101914" stroke="' + tone + '" stroke-width="4"/>'
      + '<path d="M22 44 17 15l25 18m36 11 5-29-25 18" fill="' + tone + '" stroke="#d6dfc9" stroke-width="2" stroke-linejoin="round"/>'
      + '<path d="M26 48q0-24 24-24t24 24l-4 25-20 12-20-12z" fill="' + tone + '" stroke="#d6dfc9" stroke-width="2"/>'
      + '<path d="M35 61q15-13 30 0l-4 12-11 5-11-5z" fill="#e7dfc9"/>'
      + '<circle cx="39" cy="49" r="3" fill="#f3e7c9"/><circle cx="61" cy="49" r="3" fill="#f3e7c9"/>'
      + '<circle cx="40" cy="49" r="1.3" fill="#142019"/><circle cx="60" cy="49" r="1.3" fill="#142019"/>'
      + '<circle cx="50" cy="63" r="2.5" fill="#142019"/>'
      + '<circle cx="78" cy="78" r="13" fill="#d2ac61" stroke="#101914" stroke-width="2"/>'
      + '<text x="78" y="83" text-anchor="middle" fill="#101914" font-size="14" font-weight="800">' + initial + '</text></svg>';
  }

  function renderItemArt(item) {
    if (item.category === 'cues') return renderCueArt(item);
    if (item.category === 'felts') return renderFeltArt(item);
    if (item.category === 'balls') return renderBallArt(item);
    if (item.category === 'mascots') return renderMascotArt(item);
    return renderTitleArt(item);
  }

  function itemDescription(item) {
    if (item.id === 'unmarked-balls') {
      return 'Clean color-only look in 8-ball; 9-ball keeps numbers for clear targets.';
    }
    var descriptions = {
      cues: 'A new cue finish. Visual only; shot power stays fair.',
      felts: 'Change the table cloth color. Physics stay the same.',
      balls: 'A distinct ball finish with the same rules and physics.',
      mascots: 'Profile artwork for seats, messages, and results.',
      titles: 'A clubhouse title displayed on your profile.'
    };
    return descriptions[item.category] || '';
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
      return '<article class="store-card' + (equippedNow ? ' is-equipped' : '') + '">'
        + '<div class="store-card-art" aria-hidden="true">' + renderItemArt(item) + (owned ? '' : '<span class="store-lock">◆</span>') + '</div>'
        + '<strong>' + item.name + '</strong>'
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
    if (!currentWallet().loaded) await refreshWallet();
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
    if (item.category === 'titles') fields.title = item.title || item.name;
    save(fields);
    if (item.category === 'cues' && typeof window.setCueStyle === 'function') window.setCueStyle(item.id, true);
    if (item.category === 'felts' && typeof window.setFelt === 'function') window.setFelt(item.id, true);
    if (item.category === 'balls' && typeof window.setBallSkin === 'function') window.setBallSkin(item.id, true);
    if (item.category === 'mascots' && typeof window.setProfileAvatar === 'function') window.setProfileAvatar(item.id, true);
    if (item.category === 'titles') {
      var title = document.getElementById('profile-mascot-title');
      if (title) title.textContent = fields.title;
    }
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
      var profile = account();
      if (!input || !profile) return;
      var title = input.value.trim().slice(0, 20);
      if (!title) return;
      save({ customTitle: title, title: title });
      var visible = document.getElementById('profile-mascot-title');
      if (visible) visible.textContent = title;
      render();
    });
    render();
  });

  window.FeltoraStore = Object.freeze({
    catalog: CATALOG,
    free: FREE,
    render: render,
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
