// FELTORA Phone System v4
(function() {
  var phoneOpen = false;
  var batteryLevel = 100;
  var batteryCharging = false;
  var weatherData = { temp: '--', desc: 'Loading weather', icon: '🌤', place: 'Nairobi, Kenya' };
  var radioPlaying = false;
  var radioAudio = null;
  var currentStation = null;
  var walletActivityTimer = null;
  var walletActivityLoading = false;
  var communityNotificationLoading = false;
  var communityNotificationPromise = null;

  var KENYA_STATIONS = [
    { name: 'Kameme FM', url: 'https://kamemefm-atunwadigital.streamguys1.com/kamemefm', emoji: '🎵' },
    { name: 'Radio47', url: 'https://streaming.shoutcast.com/radio-47?ver=690109', emoji: '🎶' },
    { name: 'JESUS IS LORD Radio', url: 'https://s3.radio.co/s97f38db97/listen', emoji: '🎸' },
    { name: 'NATION FM', url: 'https://stream.radiojar.com/3by7s8eg65quv', emoji: '📻' }
  ];

  var ABUSIVE_PATTERNS = [
    /\b(fuck|shit|bitch|nigga|nigger|cunt|asshole|bastard|whore|slut|faggot|retard)\b/i,
    /\b(kill\s+your?self|kys|go\s+die)\b/i
  ];

  function isAbusive(text) {
    return ABUSIVE_PATTERNS.some(function(p) { return p.test(text); });
  }

  // ── Battery ──────────────────────────────────────────────────────
  function initBattery() {
    if (!navigator.getBattery) return;
    navigator.getBattery().then(function(bat) {
      batteryLevel = Math.round(bat.level * 100);
      batteryCharging = bat.charging;
      updateStatusBar();
      bat.addEventListener('levelchange', function() { batteryLevel = Math.round(bat.level * 100); updateStatusBar(); });
      bat.addEventListener('chargingchange', function() { batteryCharging = bat.charging; updateStatusBar(); });
    }).catch(function() {});
  }

  // ── Weather ──────────────────────────────────────────────────────
  function fetchWeather(latitude, longitude, place) {
    var lat = typeof latitude === 'number' ? latitude : -1.2921;
    var lon = typeof longitude === 'number' ? longitude : 36.8219;
    var location = place || 'Nairobi, Kenya';
    var status = document.getElementById('phone-weather-status');
    weatherData = { temp: '--', desc: 'Loading weather', icon: '🌤', place: location };
    if (status) status.textContent = 'Loading current conditions…';
    updateWeatherWidget();
    fetch('https://api.open-meteo.com/v1/forecast?latitude=' + encodeURIComponent(lat) + '&longitude=' + encodeURIComponent(lon) + '&current_weather=true&temperature_unit=celsius')
      .then(function(r) {
        if (!r.ok) throw new Error('Weather service returned HTTP ' + r.status);
        return r.json();
      })
      .then(function(d) {
        if (!d.current_weather || typeof d.current_weather.temperature !== 'number') {
          throw new Error('Weather service response did not include current conditions');
        }
        var temp = Math.round(d.current_weather.temperature);
        var code = d.current_weather.weathercode;
        var icon = code <= 1 ? '☀️' : code <= 3 ? '⛅' : code <= 67 ? '🌧' : '🌩';
        weatherData = { temp: temp + '°C', desc: 'Current conditions', icon: icon, place: location };
        if (status) status.textContent = 'Live weather via Open-Meteo.';
        updateWeatherWidget();
      }).catch(function(error) {
        weatherData = { temp: '--', desc: 'Weather unavailable', icon: '—', place: location };
        if (status) status.textContent = 'Could not load weather. Check your connection and try again.';
        updateWeatherWidget();
        console.warn('Weather load failed:', error);
      });
  }

  function fetchLocalWeather() {
    var status = document.getElementById('phone-weather-status');
    if (!navigator.geolocation) {
      if (status) status.textContent = 'Location is not supported by this browser.';
      return;
    }
    if (status) status.textContent = 'Waiting for location permission…';
    navigator.geolocation.getCurrentPosition(function(position) {
      fetchWeather(position.coords.latitude, position.coords.longitude, 'Your location');
    }, function(error) {
      if (status) {
        status.textContent = error.code === error.PERMISSION_DENIED
          ? 'Location permission was denied. Weather is still available for Nairobi.'
          : 'Could not get your location. Weather is still available for Nairobi.';
      }
    }, { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 });
  }

  function updateWeatherWidget() {
    var el = document.getElementById('phone-weather-widget');
    if (el) el.innerHTML = weatherData.icon + ' <strong>' + weatherData.temp + '</strong> ' + weatherData.desc;
    var place = document.getElementById('phone-weather-location');
    if (place) place.textContent = weatherData.place;
  }

  function updateStatusBar() {
    var timeEl = document.getElementById('phone-time');
    var battEl = document.getElementById('phone-battery');
    if (timeEl) {
      var now = new Date();
      var h = now.getHours(), m = now.getMinutes();
      timeEl.textContent = h + ':' + (m < 10 ? '0' + m : m);
    }
    if (battEl) {
      var icon = batteryCharging ? '⚡' : batteryLevel > 20 ? '🔋' : '🪫';
      battEl.textContent = icon + ' ' + batteryLevel + '%';
    }
    var psUser = document.getElementById('ps-username-val');
    if (psUser) {
      var me = window.FeltoraAuth && window.FeltoraAuth.currentUser();
      psUser.textContent = me || 'Guest';
    }
  }

  // ── Radio ────────────────────────────────────────────────────────
  function playStation(station) {
    if (radioAudio) { radioAudio.pause(); radioAudio = null; }
    radioPlaying = false;
    currentStation = station;
    radioAudio = new Audio(station.url);
    radioAudio.volume = 0.6;
    updateRadioUI('Connecting to ' + station.name + '…');
    radioAudio.addEventListener('error', function() {
      radioPlaying = false;
      updateRadioUI('Could not load this stream. Try another station.');
    }, { once: true });
    radioAudio.play().then(function() {
      radioPlaying = true;
      updateRadioUI('Streaming live from ' + station.name + '.');
    }).catch(function(error) {
      radioPlaying = false;
      console.error('Radio stream could not start:', station.name, error);
      updateRadioUI('Stream unavailable. Check your connection or try another station.');
    });
  }

  function stopRadio() {
    if (radioAudio) { radioAudio.pause(); radioAudio = null; }
    radioPlaying = false; updateRadioUI('Radio stopped. Press play to resume.');
  }

  function updateRadioUI(statusMessage) {
    ['radio-now-playing', 'music-now-playing'].forEach(function(id) {
      var nowPlaying = document.getElementById(id);
      if (nowPlaying) nowPlaying.textContent = currentStation ? currentStation.name : 'Choose a station';
    });
    ['radio-play-btn', 'music-play-btn'].forEach(function(id) {
      var button = document.getElementById(id);
      if (button) button.textContent = radioPlaying ? '⏹ Stop' : '▶ Play station';
    });
    if (statusMessage) {
      ['radio-status', 'music-status'].forEach(function(id) {
        var status = document.getElementById(id);
        if (status) status.textContent = statusMessage;
      });
    }
    document.querySelectorAll('.radio-station-btn').forEach(function(btn) {
      btn.classList.toggle('active', !!(radioPlaying && currentStation && btn.dataset.name === currentStation.name));
    });
  }

  function buildRadioList() {
    ['radio-stations-list', 'music-stations-list'].forEach(function(id) {
      var list = document.getElementById(id);
      if (!list) return;
      list.innerHTML = KENYA_STATIONS.map(function(station) {
        return '<button class="radio-station-btn" data-name="' + station.name + '" data-url="' + station.url + '">'
          + station.emoji + ' ' + station.name + '</button>';
      }).join('');
    });
    updateRadioUI();
  }

  function radioStationFor(name) {
    return KENYA_STATIONS.find(function(station) { return station.name === name; }) || null;
  }

  function currentPhoneProfile() {
    var auth = window.FeltoraAuth;
    var username = auth && auth.currentUser();
    return username && auth.getAccount(username);
  }


  // ── Storage helpers ──────────────────────────────────────────────
  var FRIENDS_KEY  = 'feltora-friends';
  var MESSAGES_KEY = 'feltora-messages';
  var FCHAT_KEY    = 'feltora-fchat';
  var REPORTS_KEY  = 'feltora-reports';
  var ORION_KEY    = 'feltora-orion-history';
  var UNREAD_KEY   = 'feltora-unread';
  var REACTIONS_KEY= 'feltora-reactions';
  var ONLINE_KEY   = 'feltora-online';
  var MSG_CAP      = 100; // max DMs per conversation
  var ORION_USAGE_KEY = 'feltora-orion-daily-usage';

  // localStorage safe write — warns user if storage is full
  function lsSet(key, val) {
    try {
      localStorage.setItem(key, JSON.stringify(val));
      return true;
    } catch(e) {
      showToast('Storage full! Delete old messages to free space.');
      return false;
    }
  }

  function getFriends() {
    var auth = window.FeltoraAuth;
    var username = auth && auth.currentUser();
    var profile = username && auth.getAccount(username);
    if (profile && Array.isArray(profile.friends)) {
      return profile.friends.filter(function(name) { return typeof name === 'string' && /^[a-z0-9_]{3,18}$/.test(name); });
    }
    if (!username) return [];
    var legacy;
    try { legacy = JSON.parse(localStorage.getItem(FRIENDS_KEY) || '[]'); } catch(error) { legacy = []; }
    if (Array.isArray(legacy) && legacy.length) {
      saveFriends(legacy);
      try { localStorage.removeItem(FRIENDS_KEY); } catch(error) { console.error('Old contacts could not be migrated:', error); }
      return legacy.filter(function(name) { return typeof name === 'string' && /^[a-z0-9_]{3,18}$/.test(name); });
    }
    try {
      var saved = JSON.parse(localStorage.getItem(FRIENDS_KEY + ':' + username) || '[]');
      return Array.isArray(saved) ? saved.filter(function(name) { return typeof name === 'string' && /^[a-z0-9_]{3,18}$/.test(name); }) : [];
    } catch(error) {
      console.error('Saved contacts could not be read:', error);
      return [];
    }
  }
  function saveFriends(list) {
    var auth = window.FeltoraAuth;
    var username = auth && auth.currentUser();
    if (!username) return false;
    var friends = Array.from(new Set(list.filter(function(name) {
      return typeof name === 'string' && /^[a-z0-9_]{3,18}$/.test(name);
    })));
    var saved = lsSet(FRIENDS_KEY + ':' + username, friends);
    if (auth.update) auth.update({ friends: friends });
    return saved;
  }

  function getMessages(fid) {
    try { var a = JSON.parse(localStorage.getItem(MESSAGES_KEY + ':' + messageAccountKey()) || '{}'); return a[fid] || []; } catch(e) { return []; }
  }
  function messageAccountKey() {
    var auth = window.FeltoraAuth;
    return auth && (auth.uid() || auth.currentUser()) || 'guest';
  }
  function saveMessage(fid, msg) {
    try {
      var key = MESSAGES_KEY + ':' + messageAccountKey();
      var a = JSON.parse(localStorage.getItem(key) || '{}');
      if (!a[fid]) a[fid] = [];
      var duplicate = a[fid].some(function(existing) {
        return Number(existing.ts) === Number(msg.ts)
          && (existing.text || '') === (msg.text || '')
          && (existing.voice || '') === (msg.voice || '');
      });
      if (!duplicate) a[fid].push(msg);
      // cap at MSG_CAP per conversation
      if (a[fid].length > MSG_CAP) a[fid] = a[fid].slice(-MSG_CAP);
      lsSet(key, a);
    } catch(e) {}
  }

  // ── Unread badge counts ──────────────────────────────────────────
  function getUnread() { try { return JSON.parse(localStorage.getItem(UNREAD_KEY) || '{}'); } catch(e) { return {}; } }
  function markUnread(fid) {
    var u = getUnread(); u[fid] = (u[fid] || 0) + 1; lsSet(UNREAD_KEY, u);
    updateUnreadBadges();
  }
  function clearUnread(fid) {
    var u = getUnread(); delete u[fid]; lsSet(UNREAD_KEY, u);
    updateUnreadBadges();
  }

  function messageAlertKey(message) {
    var content = typeof message.voice === 'string'
      ? 'voice:' + message.voice.length + ':' + message.voice.slice(-20)
      : 'text:' + (message.text || '');
    return [Number(message.ts) || 0, message.from || '', content].join('\u001f');
  }

  function announceIncomingMessages(messages, alertState) {
    var me = window.FeltoraAuth && window.FeltoraAuth.currentUser();
    var fresh = [];
    messages.forEach(function(message) {
      var key = messageAlertKey(message);
      if (alertState.seen.has(key)) return;
      alertState.seen.add(key);
      if (message.from !== me) fresh.push(message);
    });
    if (!alertState.initialized) {
      alertState.initialized = true;
      return;
    }
    if (!fresh.length) return;
    if (window.FeltoraGame && typeof window.FeltoraGame.playMessageNotification === 'function') {
      window.FeltoraGame.playMessageNotification();
    }
    var latest = fresh[fresh.length - 1];
    showToast(fresh.length > 1
      ? fresh.length + ' new messages received.'
      : 'New message from @' + latest.from + '.');
  }
  function updateUnreadBadges() {
    var u = getUnread();
    var total = Object.values(u).reduce(function(s,v){ return s+v; }, 0);
    // badge on contacts app icon
    document.querySelectorAll('[data-open="contacts"]').forEach(function(el) {
      var badge = el.querySelector('.app-badge');
      if (total > 0) {
        if (!badge) { badge = document.createElement('span'); badge.className = 'app-badge'; el.style.position='relative'; el.appendChild(badge); }
        badge.textContent = total > 9 ? '9+' : total;
      } else if (badge) badge.remove();
    });
    // per-contact unread dot in contact list
    document.querySelectorAll('.phone-contact-row').forEach(function(row) {
      var fid = row.dataset.friend;
      var dot = row.querySelector('.contact-unread-dot');
      if (u[fid] > 0) {
        if (!dot) { dot = document.createElement('span'); dot.className = 'contact-unread-dot'; row.appendChild(dot); }
        dot.textContent = u[fid];
      } else if (dot) dot.remove();
    });
  }

  // ── Online status (localStorage heartbeat) ───────────────────────
  function setOnline() {
    var me = window.FeltoraAuth && window.FeltoraAuth.currentUser();
    if (!me) return;
    try {
      var o = JSON.parse(localStorage.getItem(ONLINE_KEY) || '{}');
      o[me] = Date.now();
      localStorage.setItem(ONLINE_KEY, JSON.stringify(o));
    } catch(e) {}
    // also write to Firebase so other devices can see
    if (window.FeltoraFirebase) window.FeltoraFirebase.setOnline(me).catch(function() {});
  }
  function isOnline(username) {
    try {
      var o = JSON.parse(localStorage.getItem(ONLINE_KEY) || '{}');
      return o[username] && (Date.now() - o[username]) < 120000; // 2 min window
    } catch(e) { return false; }
  }

  // ── Message reactions ────────────────────────────────────────────
  var REACTION_EMOJIS = ['👍','❤️','😂','😮','🔥','🎱'];
  function getReactions(convId) {
    try { var r = JSON.parse(localStorage.getItem(REACTIONS_KEY) || '{}'); return r[convId] || {}; } catch(e) { return {}; }
  }
  function addReaction(convId, msgTs, emoji) {
    try {
      var r = JSON.parse(localStorage.getItem(REACTIONS_KEY) || '{}');
      if (!r[convId]) r[convId] = {};
      var key = String(msgTs);
      if (!r[convId][key]) r[convId][key] = {};
      var auth = window.FeltoraAuth;
      var me = auth && (auth.uid() || auth.currentUser()) || 'Guest';
      r[convId][key][me] = emoji;
      lsSet(REACTIONS_KEY, r);
      if (auth && auth.uid() && window.FeltoraFirebase) {
        window.FeltoraFirebase.addReaction(convId, msgTs, emoji).catch(function(error) {
          console.error('Message reaction could not be synced:', error);
          showToast(error.message || 'Your reaction could not be synced.');
        });
      } else {
        showToast('Sign in to sync message reactions.');
      }
    } catch(error) {
      console.error('Message reaction could not be saved:', error);
      showToast('Your reaction could not be saved.');
    }
  }

  // ── Orion history persistence ────────────────────────────────────
  function loadOrionHistory() {
    try { return JSON.parse(localStorage.getItem(ORION_KEY) || '[]'); } catch(e) { return []; }
  }
  function saveOrionHistory(h) { lsSet(ORION_KEY, h.slice(-20)); }

  function addFriend(username) {
    var me = window.FeltoraAuth && window.FeltoraAuth.currentUser();
    username = typeof username === 'string' ? username.trim().toLowerCase() : '';
    if (!me || !/^[a-z0-9_]{3,18}$/.test(username) || username === me) return false;
    var friends = getFriends();
    if (friends.indexOf(username) !== -1) return false;
    friends.push(username);
    return saveFriends(friends);
  }

  // ── FeltoraChat rooms ────────────────────────────────────────────
  function getFChatRooms() { try { return JSON.parse(localStorage.getItem(FCHAT_KEY) || '[]'); } catch(e) { return []; } }
  function saveFChatRooms(r) { try { localStorage.setItem(FCHAT_KEY, JSON.stringify(r)); } catch(e) {} }

  function normalizeFChatMessage(message) {
    if (!message || typeof message !== 'object') return null;
    var from = typeof message.from === 'string' ? message.from.trim() : '';
    var text = typeof message.text === 'string' ? message.text : '';
    var voice = typeof message.voice === 'string' && /^data:audio\/[a-z0-9.+-]+;base64,/i.test(message.voice)
      ? message.voice : '';
    var timestamp = Number(message.ts);
    if (!from || !Number.isFinite(timestamp) || timestamp <= 0 || (!text.trim() && !voice)) return null;
    return { from: from.slice(0, 40), text: text.slice(0, 500), voice: voice, ts: timestamp };
  }

  function normalizeFChatMessages(messages) {
    return (Array.isArray(messages) ? messages : []).map(normalizeFChatMessage).filter(Boolean);
  }

  function escapePhoneHtml(value) {
    return String(value).replace(/[&<>"']/g, function(character) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[character];
    });
  }

  function getFChatMessages(roomId) {
    try {
      var a = JSON.parse(localStorage.getItem(FCHAT_KEY + '-msgs') || '{}');
      var messages = normalizeFChatMessages(a[roomId]);
      if (Array.isArray(a[roomId]) && messages.length !== a[roomId].length) {
        a[roomId] = messages;
        localStorage.setItem(FCHAT_KEY + '-msgs', JSON.stringify(a));
      }
      return messages;
    } catch(e) { return []; }
  }
  function saveFChatMessage(roomId, msg) {
    try {
      var a = JSON.parse(localStorage.getItem(FCHAT_KEY + '-msgs') || '{}');
      if (!a[roomId]) a[roomId] = [];
      var duplicate = a[roomId].some(function(existing) {
        return Number(existing.ts) === Number(msg.ts)
          && (existing.text || '') === (msg.text || '')
          && (existing.voice || '') === (msg.voice || '');
      });
      if (!duplicate) a[roomId].push(msg);
      if (a[roomId].length > 200) a[roomId] = a[roomId].slice(-200);
      localStorage.setItem(FCHAT_KEY + '-msgs', JSON.stringify(a));
    } catch(e) {}
  }

  function renderFChatRooms() {
    var el = document.getElementById('fchat-rooms');
    if (!el) return;
    var rooms = getFChatRooms();
    if (!rooms.length) {
      rooms = [
        { id: 'general', name: '\uD83C\uDFB1 General', desc: 'Everyone welcome' },
        { id: 'wins',    name: '\uD83C\uDFC6 Wins',    desc: 'Share your victories' },
        { id: 'trash',   name: '\uD83D\uDD25 Trash Talk', desc: 'Keep it fun' }
      ];
      saveFChatRooms(rooms);
    }
    var u = getUnread();
    el.innerHTML = rooms.map(function(r) {
      var msgs = getFChatMessages(r.id);
      var last = msgs.length ? msgs[msgs.length-1] : null;
      var unreadCount = u['fchat-' + r.id] || 0;
      var badge = unreadCount > 0 ? '<span class="fchat-unread-badge">' + (unreadCount > 9 ? '9+' : unreadCount) + '</span>' : '';
      var roomName = typeof r.name === 'string' ? r.name : 'Chat';
      var preview = last ? last.from + ': ' + (last.voice ? '\uD83C\uDFA4 Voice note' : last.text.slice(0, 30))
        : (typeof r.desc === 'string' ? r.desc : 'No messages yet');
      return '<div class="fchat-room-row" data-room-id="' + escapePhoneHtml(r.id) + '" data-room-name="' + escapePhoneHtml(roomName) + '">'
        + '<div class="fchat-room-icon">' + escapePhoneHtml(roomName.slice(0,2)) + '</div>'
        + '<div class="fchat-room-info"><strong>' + escapePhoneHtml(roomName) + '</strong>'
        + '<small>' + escapePhoneHtml(preview) + '</small></div>'
        + badge + '</div>';
    }).join('');
  }

  var activeFChatListener = null;

  function renderFChatMsgList(msgs, roomId) {
    var el = document.getElementById('fchat-messages');
    if (!el) return;
    msgs = normalizeFChatMessages(msgs);
    var me = (window.FeltoraAuth && window.FeltoraAuth.currentUser()) || 'Guest';
    var u = getUnread(); delete u['fchat-' + roomId]; lsSet(UNREAD_KEY, u);
    el.innerHTML = msgs.length ? msgs.map(function(m) {
      var mine = m.from === me;
      var sender = escapePhoneHtml(m.from);
      var reportBtn = !mine ? '<button class="fchat-report-btn" data-from="' + sender + '" data-text="' + encodeURIComponent(m.text || '') + '" title="Report">\u2691</button>' : '';
      var reactBtn = '<button class="msg-react-btn" data-ts="' + m.ts + '" data-conv="fchat-' + roomId + '" title="React">\uD83D\uDE42</button>';
      var content = m.voice
        ? '<audio class="voice-note-player" src="' + escapePhoneHtml(m.voice) + '" controls preload="none"></audio>'
        : '<span class="fchat-msg-text">' + escapePhoneHtml(m.text) + '</span>';
      return '<div class="fchat-msg ' + (mine ? 'mine' : 'theirs') + '" data-ts="' + m.ts + '">'
        + (!mine ? '<span class="fchat-msg-from">' + sender + '</span>' : '')
        + content
        + '<time>' + new Date(m.ts).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'}) + '</time>'
        + reactBtn + reportBtn + '</div>';
    }).join('') : '<p style="text-align:center;color:rgba(255,255,255,0.3);font-size:0.65rem;padding:20px;">No messages yet. Say hi! \uD83D\uDC4B</p>';
    el.scrollTop = el.scrollHeight;
  }

  function openFChatRoom(roomId, roomName) {
    var roomsEl = document.getElementById('fchat-rooms');
    var roomView = document.getElementById('fchat-room-view');
    var nameEl = document.getElementById('fchat-room-name');
    if (!roomView) return;
    if (roomsEl) roomsEl.style.display = 'none';
    roomView.style.display = 'flex';
    roomView.dataset.room = roomId;
    if (nameEl) nameEl.textContent = roomName;
    renderFChatMessages(roomId);
  }

  function renderFChatMessages(roomId) {
    // close previous listener
    if (activeFChatListener) { try { activeFChatListener.close(); } catch(e) {} activeFChatListener = null; }

    if (window.FeltoraFirebase) {
      var alertState = { initialized: false, seen: new Set() };
      // show cached msgs instantly
      var cached = getFChatMessages(roomId);
      if (cached.length) renderFChatMsgList(cached, roomId);
      // subscribe real-time
      activeFChatListener = window.FeltoraFirebase.listenFChat(roomId, function(msgs) {
        msgs = normalizeFChatMessages(msgs);
        announceIncomingMessages(msgs, alertState);
        renderFChatMsgList(msgs, roomId);
        // cache locally (cap 200)
        try {
          var a = JSON.parse(localStorage.getItem(FCHAT_KEY + '-msgs') || '{}');
          a[roomId] = msgs.slice(-200);
          localStorage.setItem(FCHAT_KEY + '-msgs', JSON.stringify(a));
        } catch(e) {}
      });
    } else {
      renderFChatMsgList(getFChatMessages(roomId), roomId);
    }
  }


  // ── Orion AI ─────────────────────────────────────────────────────
  var orionHistory = loadOrionHistory();

  function orionAddMessage(role, text) {
    var el = document.getElementById('orion-messages');
    if (!el) return;
    var div = document.createElement('div');
    div.className = 'orion-msg ' + role;
    var label = role === 'user' ? 'You' : role === 'system' ? 'Notice' : '✨ Orion';
    div.innerHTML = '<span class="orion-msg-label">' + label + '</span>'
      + '<p>' + text.replace(/</g,'&lt;') + '</p>';
    el.appendChild(div);
    el.scrollTop = el.scrollHeight;
  }

  function orionSend() {
    var input = document.getElementById('orion-input');
    if (!input || !input.value.trim()) return;
    var profile = currentPhoneProfile();
    var unlimited = window.FeltoraStore && window.FeltoraStore.hasTipTier
      ? window.FeltoraStore.hasTipTier(profile) : false;
    var usage = readOrionUsage();
    if (!unlimited && usage.count >= 10) {
      showOrionLimit();
      return;
    }
    var text = input.value.trim();
    input.value = '';
    if (isAbusive(text)) { orionAddMessage('system', '⚠️ Please keep it respectful.'); return; }
    text = text.replace(/^(system|assistant|user)\s*:/gim, '').trim();
    if (!unlimited) {
      usage.count++;
      writeOrionUsage(usage);
      updateOrionLimit();
    }
    orionAddMessage('user', text);
    orionHistory.push({ role: 'user', content: text });
    saveOrionHistory(orionHistory);
    var el = document.getElementById('orion-messages');
    var typing = document.createElement('div');
    typing.className = 'orion-msg assistant orion-typing';
    typing.innerHTML = '<span class="orion-msg-label">✨ Orion</span><p>Thinking<span class="orion-dots">...</span></p>';
    if (el) { el.appendChild(typing); el.scrollTop = el.scrollHeight; }
    var messages = [{ role: 'system', content: 'You are Orion, a friendly AI assistant built into FELTORA, a browser-based 8-ball pool game. Be helpful, concise, and fun. Keep responses short (under 120 words).' }]
      .concat(orionHistory.slice(-8));
    var prompt = messages.map(function(m) { return m.role + ': ' + m.content; }).join('\n');
    var apiUrl = 'https://text.pollinations.ai/' + encodeURIComponent(prompt) + '?model=openai&seed=' + Math.floor(Math.random()*9999);
    fetch(apiUrl).then(function(response) {
      if (!response.ok) throw new Error('Orion AI request failed (' + response.status + ').');
      return response.text();
    }).then(function(reply) {
      if (typing.parentNode) typing.parentNode.removeChild(typing);
      reply = reply.trim().slice(0, 300);
      if (!reply) throw new Error('empty');
      orionHistory.push({ role: 'assistant', content: reply });
      saveOrionHistory(orionHistory);
      orionAddMessage('assistant', reply);
    }).catch(function(error) {
      if (typing.parentNode) typing.parentNode.removeChild(typing);
      console.error('Orion could not complete the AI request:', error);
      if (!unlimited) {
        var failedUsage = readOrionUsage();
        failedUsage.count = Math.max(0, failedUsage.count - 1);
        writeOrionUsage(failedUsage);
        updateOrionLimit();
      }
      orionAddMessage('system', 'Orion could not reach its AI service. Please try again shortly.');
    });
  }

  function readOrionUsage() {
    var today = new Date().toISOString().slice(0, 10);
    try {
      var data = JSON.parse(localStorage.getItem(ORION_USAGE_KEY) || 'null');
      return data && data.date === today
        ? { date: today, count: Math.max(0, Number(data.count) || 0) }
        : { date: today, count: 0 };
    } catch (error) {
      return { date: today, count: 0 };
    }
  }

  function writeOrionUsage(usage) {
    try {
      localStorage.setItem(ORION_USAGE_KEY, JSON.stringify(usage));
    } catch (error) {
      console.error('Orion daily usage could not be saved.', error);
    }
  }

  function showOrionLimit() {
    var limit = document.getElementById('orion-limit');
    if (limit) limit.hidden = false;
  }

  function updateOrionLimit() {
    var profile = currentPhoneProfile();
    var entitled = window.FeltoraStore && window.FeltoraStore.hasTipTier
      ? window.FeltoraStore.hasTipTier(profile) : false;
    var limit = document.getElementById('orion-limit');
    if (limit) limit.hidden = entitled || readOrionUsage().count < 10;
    var count = document.getElementById('orion-usage-count');
    if (count) count.textContent = String(readOrionUsage().count);
  }

  // ── Contacts & Chat ──────────────────────────────────────────────
  function renderContacts() {
    var list = document.getElementById('phone-contacts-list');
    if (!list) return;
    var friends = getFriends();
    if (!friends.length) {
      list.innerHTML = '<p style="text-align:center;color:rgba(255,255,255,0.3);font-size:0.68rem;padding:20px 12px;">No contacts yet.<br>Follow players from the community feed.</p>';
      return;
    }
    var u = getUnread();
    list.innerHTML = friends.map(function(f) {
      var online = isOnline(f);
      var unread = u[f] || 0;
      var statusDot = '<span class="contact-status-dot ' + (online ? 'online' : 'offline') + '"></span>';
      var unreadBadge = unread > 0 ? '<span class="contact-unread-dot">' + (unread > 9 ? '9+' : unread) + '</span>' : '';
      return '<div class="phone-contact-row" data-friend="' + f + '">'
        + '<div class="phone-contact-avatar" style="position:relative;">' + f.slice(0,1).toUpperCase() + statusDot + '</div>'
        + '<div class="phone-contact-info"><strong>' + f + '</strong><small>' + (online ? 'Online now' : 'FELTORA player') + '</small></div>'
        + '<div class="phone-contact-actions">'
        + '<button class="phone-action-btn phone-call-btn" data-friend="' + f + '" title="Call">&#x260E;</button>'
        + '<button class="phone-action-btn phone-voice-btn" data-friend="' + f + '" title="Voice note">&#x1F3A4;</button>'
        + '<button class="phone-action-btn phone-msg-btn" data-friend="' + f + '" title="Message">&#x1F4AC;</button>'
        + '</div>' + unreadBadge + '</div>';
    }).join('');
  }

  function setContactStatus(message, isError) {
    var status = document.getElementById('phone-contact-status');
    if (!status) return;
    status.textContent = message || '';
    status.classList.toggle('is-error', !!isError);
  }

  function findAndAddContact() {
    var input = document.getElementById('phone-contact-search');
    var button = document.getElementById('phone-contact-add');
    var username = input ? input.value.trim().toLowerCase() : '';
    if (!window.FeltoraAuth || !window.FeltoraAuth.currentUser()) {
      setContactStatus('Sign in to find and save player contacts.', true);
      return;
    }
    if (!/^[a-z0-9_]{3,18}$/.test(username)) {
      setContactStatus('Enter a username with 3–18 letters, numbers, or underscores.', true);
      if (input) input.focus();
      return;
    }
    if (!window.FeltoraStore || !window.FeltoraStore.lookupPlayer) {
      setContactStatus('Player search is unavailable. Please reload and try again.', true);
      return;
    }
    if (button) button.disabled = true;
    setContactStatus('Searching FELTORA players…');
    window.FeltoraStore.lookupPlayer(username).then(function(foundUsername) {
      if (!addFriend(foundUsername)) {
        setContactStatus('That player is already in your contacts.');
        return;
      }
      if (input) input.value = '';
      setContactStatus('@' + foundUsername + ' added to your contacts.');
      renderContacts();
    }).catch(function(error) {
      setContactStatus(error.message || 'Player could not be found. Try again.', true);
    }).finally(function() {
      if (button) button.disabled = false;
    });
  }

  function renderMessageInbox() {
    var list = document.getElementById('phone-message-inbox');
    if (!list) return;
    var auth = window.FeltoraAuth;
    if (!auth || !auth.currentUser()) {
      list.textContent = 'Sign in to read private messages.';
      return;
    }
    var friends = getFriends();
    var threadNames = friends.slice();
    var requestId = ++messageInboxRequestId;
    var accountKey = messageAccountKey();
    function renderThreads(index) {
      var indexEntries = {};
      if (index && typeof index === 'object') {
        Object.keys(index).forEach(function(peerUid) {
          var entry = index[peerUid];
          var username = entry && typeof entry.peerUsername === 'string' ? entry.peerUsername : '';
          if (/^[a-z0-9_]{3,18}$/.test(username)) {
            indexEntries[username] = entry;
            if (threadNames.indexOf(username) === -1) threadNames.push(username);
          }
        });
      }
      var threads = threadNames.map(function(friend) {
        var messages = getMessages(friend);
        return { friend: friend, message: messages.length ? messages[messages.length - 1] : null, indexEntry: indexEntries[friend] };
      }).sort(function(a, b) {
        return Number((b.message && b.message.ts) || (b.indexEntry && b.indexEntry.updatedAt) || 0)
          - Number((a.message && a.message.ts) || (a.indexEntry && a.indexEntry.updatedAt) || 0);
      });
      list.replaceChildren();
      if (!threads.length) {
        var empty = document.createElement('div');
        empty.className = 'phone-inbox-empty';
        var text = document.createElement('p');
        text.textContent = 'Your conversations with FELTORA players will appear here.';
        var add = document.createElement('button');
        add.type = 'button';
        add.dataset.phoneNav = 'contacts';
        add.className = 'wallet-action-btn secondary';
        add.textContent = 'Find a player';
        empty.appendChild(text);
        empty.appendChild(add);
        list.appendChild(empty);
        return;
      }
      threads.forEach(function(thread) {
        var button = document.createElement('button');
        button.type = 'button';
        button.className = 'phone-message-thread';
        button.dataset.friend = thread.friend;
        var title = document.createElement('strong');
        title.textContent = '@' + thread.friend;
        var preview = document.createElement('span');
        preview.textContent = thread.message
          ? (thread.message.voice ? 'Voice message' : thread.message.text || 'Message')
          : thread.indexEntry ? 'Open conversation' : 'Start a conversation';
        var time = document.createElement('small');
        var timestamp = thread.message && thread.message.ts || thread.indexEntry && thread.indexEntry.updatedAt;
        time.textContent = timestamp ? new Date(timestamp).toLocaleString() : 'FELTORA contact';
        button.appendChild(title);
        button.appendChild(preview);
        button.appendChild(time);
        list.appendChild(button);
      });
    }

    renderThreads(null);
    if (window.FeltoraFirebase && typeof window.FeltoraFirebase.getDMIndex === 'function') {
      window.FeltoraFirebase.getDMIndex().then(function(index) {
        if (requestId !== messageInboxRequestId || !auth.currentUser()
            || messageAccountKey() !== accountKey) return;
        renderThreads(index);
      }).catch(function(error) {
        if (requestId !== messageInboxRequestId || !auth.currentUser()
            || messageAccountKey() !== accountKey) return;
        console.error('Private message inbox could not load:', error);
        showToast(error.message || 'Private message inbox could not load. Try again.');
      });
    }
  }

  // typing indicator state per friend
  var typingTimers = {};

  // active DM listener — close when leaving chat
  var activeDMListener = null;
  var messageInboxRequestId = 0;

  function renderChatMsgs(msgs, friendId) {
    var chatMessages = document.getElementById('phone-chat-messages');
    if (!chatMessages) return;
    var me = (window.FeltoraAuth && window.FeltoraAuth.currentUser()) || 'You';
    chatMessages.innerHTML = msgs.length ? msgs.map(function(m) {
      var mine = m.from === me;
      var reactBtn = '<button class="msg-react-btn" data-ts="' + m.ts + '" data-conv="dm-' + friendId + '" title="React">&#x1F642;</button>';
      var content = m.voice
        ? '<audio class="voice-note-player" src="' + escapePhoneHtml(m.voice) + '" controls preload="none"></audio>'
        : '<span>' + escapePhoneHtml(m.text || '') + '</span>';
      return '<div class="phone-msg ' + (mine ? 'mine' : 'theirs') + '" data-ts="' + m.ts + '">'
        + content
        + '<time>' + new Date(m.ts).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'}) + '</time>'
        + reactBtn + '</div>';
    }).join('') : '<p style="text-align:center;color:rgba(255,255,255,0.3);font-size:0.65rem;padding:16px;">Say hi! \uD83D\uDC4B</p>';
    chatMessages.scrollTop = chatMessages.scrollHeight;
  }

  function setChatConnectionStatus(message, connecting) {
    var status = document.getElementById('phone-chat-status');
    var text = document.getElementById('phone-chat-status-text');
    var retry = document.getElementById('phone-chat-retry');
    if (!status || !text || !retry) return;
    text.textContent = message || '';
    status.hidden = !message;
    retry.disabled = !!connecting;
    retry.textContent = connecting ? 'Connecting…' : 'Retry';
  }

  function renderChat(friendId, showConnecting) {
    var chatView = document.getElementById('phone-chat-view');
    var chatName = document.getElementById('phone-chat-name');
    var chatMessages = document.getElementById('phone-chat-messages');
    if (!chatView || !chatMessages) return;
    setChatConnectionStatus(showConnecting ? 'Reconnecting to private messages…' : '', !!showConnecting);
    if (chatName) chatName.textContent = friendId;
    clearUnread(friendId);
    chatView.dataset.friend = friendId;
    var contacts = document.getElementById('phone-contacts-list');
    if (contacts) contacts.style.display = 'none';
    chatView.style.display = 'flex';

    // close previous listener
    if (activeDMListener) { try { activeDMListener.close(); } catch(e) {} activeDMListener = null; }

    if (window.FeltoraFirebase) {
      var alertState = { initialized: false, seen: new Set() };
      // show localStorage msgs instantly while Firebase loads
      var cached = getMessages(friendId);
      if (cached.length) renderChatMsgs(cached, friendId);
      // then subscribe to Firebase real-time
      activeDMListener = window.FeltoraFirebase.listenDMs(friendId, function(msgs) {
        setChatConnectionStatus('', false);
        announceIncomingMessages(msgs, alertState);
        renderChatMsgs(msgs, friendId);
        // also cache locally
        try {
          var key = MESSAGES_KEY + ':' + messageAccountKey();
          var a = JSON.parse(localStorage.getItem(key) || '{}');
          a[friendId] = msgs.slice(-MSG_CAP);
          localStorage.setItem(key, JSON.stringify(a));
        } catch(e) {}
      }, function(error) {
        console.error('Private messages could not load:', error);
        setChatConnectionStatus(error && error.message || 'Private messages could not connect. Check your sign-in and connection.', false);
      }, function() {
        setChatConnectionStatus('', false);
      });
    } else {
      renderChatMsgs(getMessages(friendId), friendId);
      setChatConnectionStatus('Private messages are unavailable. Check your connection and try again.', false);
    }
  }

  // Show typing indicator in DM chat
  function showTypingIndicator(chatMessagesEl) {
    var existing = chatMessagesEl.querySelector('.typing-indicator');
    if (existing) return;
    var div = document.createElement('div');
    div.className = 'phone-msg theirs typing-indicator';
    div.innerHTML = '<span class="typing-dots"><span></span><span></span><span></span></span>';
    chatMessagesEl.appendChild(div);
    chatMessagesEl.scrollTop = chatMessagesEl.scrollHeight;
  }
  function hideTypingIndicator(chatMessagesEl) {
    var existing = chatMessagesEl.querySelector('.typing-indicator');
    if (existing) existing.remove();
  }

  // Show reaction picker popup
  function showReactionPicker(msgEl, ts, convId) {
    var existing = document.querySelector('.reaction-picker');
    if (existing) existing.remove();
    var picker = document.createElement('div');
    picker.className = 'reaction-picker';
    picker.innerHTML = REACTION_EMOJIS.map(function(e) {
      return '<button class="reaction-pick-btn" data-emoji="' + e + '">' + e + '</button>';
    }).join('');
    msgEl.appendChild(picker);
    picker.addEventListener('click', function(ev) {
      var btn = ev.target.closest('.reaction-pick-btn');
      if (!btn) return;
      addReaction(convId, ts, btn.dataset.emoji);
      picker.remove();
      // re-render the right view
      if (convId.startsWith('fchat-')) {
        var roomId = convId.replace('fchat-', '');
        renderFChatMessages(roomId);
      } else {
        var fid = convId.replace('dm-', '');
        renderChat(fid);
      }
    });
    // close on outside click
    setTimeout(function() {
      document.addEventListener('click', function close(e) {
        if (!picker.contains(e.target)) { picker.remove(); document.removeEventListener('click', close); }
      });
    }, 50);
  }


  // ── Call availability ────────────────────────────────────────────
  function mockCall(friendName) {
    var overlay = document.getElementById('call-overlay');
    if (!overlay) return;
    var nameEl = document.getElementById('call-name');
    var statusEl = document.getElementById('call-status');
    if (nameEl) nameEl.textContent = friendName;
    if (statusEl) statusEl.textContent = 'Voice calling is not connected yet. Send a message instead.';
    overlay.hidden = false;
    var endBtn = document.getElementById('call-end-btn');
    if (endBtn) endBtn.onclick = function() { overlay.hidden = true; };
  }

  // ── Report system ────────────────────────────────────────────────
  function reportUser(fromUser, text) {
    var auth = window.FeltoraAuth;
    if (!auth || !auth.uid() || !window.FeltoraFirebase) {
      showToast('Sign in to submit a private safety report.');
      return;
    }
    var report = {
      from: String(fromUser || 'Player').slice(0, 40),
      text: String(text || '').slice(0, 500),
      ts: Date.now(),
      reporter: auth.currentUser(),
      reporterUid: auth.uid()
    };
    window.FeltoraFirebase.push('/reports', report).then(function() {
      try {
        var reports = JSON.parse(localStorage.getItem(REPORTS_KEY) || '[]');
        reports.push(report);
        localStorage.setItem(REPORTS_KEY, JSON.stringify(reports.slice(-50)));
      } catch(error) {
        console.error('Safety report was sent but could not be cached locally:', error);
      }
      showToast('Private report submitted. Thank you for helping keep FELTORA safe.');
    }).catch(function(error) {
      console.error('Safety report could not be submitted:', error);
      showToast(error.message || 'Report could not be submitted. Please try again.');
    });
  }

  function showToast(msg) {
    var t = document.createElement('div');
    t.style.cssText = 'position:fixed;bottom:90px;left:50%;transform:translateX(-50%);z-index:10500;background:#1a2e24;border:1px solid rgba(0,240,168,0.3);border-radius:12px;padding:10px 16px;font:600 0.78rem/1.4 system-ui,sans-serif;color:#e6f2eb;max-width:300px;text-align:center;box-shadow:0 4px 20px rgba(0,0,0,0.5);';
    t.textContent = msg;
    document.body.appendChild(t);
    setTimeout(function() { if (t.parentNode) t.parentNode.removeChild(t); }, 3500);
  }
  // ── Profile & Feed ───────────────────────────────────────────────
  function phoneUpdateProfile() {
    var me = window.FeltoraAuth && window.FeltoraAuth.currentUser();
    var account = me && window.FeltoraAuth && window.FeltoraAuth.getAccount
      ? window.FeltoraAuth.getAccount(me) : null;
    var nameEl = document.getElementById('phone-profile-name');
    var tagEl  = document.getElementById('phone-profile-tag');
    var avatarEl = document.getElementById('phone-profile-avatar');
    var playArt  = document.getElementById('phone-play-art');
    if (nameEl) nameEl.textContent = (account && account.displayName) || me || 'Guest';
    if (tagEl)  tagEl.textContent  = me ? '@' + me : '@guest';
    if (avatarEl && window.FeltoraMascots) {
      var av = account ? (account.avatar || 'marlow') : 'marlow';
      avatarEl.innerHTML = window.FeltoraMascots.render(av);
    }
    if (playArt && window.FeltoraMascots) playArt.innerHTML = window.FeltoraMascots.render('marlow');
    if (account && account.stats) {
      var w = document.getElementById('pps-wins');
      var l = document.getElementById('pps-losses');
      var fr = document.getElementById('pps-frames');
      if (w) w.textContent = account.stats.wins;
      if (l) l.textContent = account.stats.losses;
      if (fr) fr.textContent = account.stats.frames;
    }
    var psUser = document.getElementById('ps-username-val');
    if (psUser) psUser.textContent = me || 'Guest';
  }

  function phoneEscapeHtml(value) {
    return String(value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  async function phoneRenderFeed() {
    var feed = document.getElementById('phone-feed');
    if (!feed) return;
    var posts = [];
    try {
      if (window.FeltoraCommunity) {
        await window.FeltoraCommunity.refresh();
        posts = window.FeltoraCommunity.getPosts();
      }
    } catch (error) {
      console.error('Phone community feed failed to load:', error);
      var errorText = String(error && error.message || error);
      var message = /401.*permission denied|permission denied.*401|PERMISSION_DENIED/i.test(errorText)
        ? 'Community database rules are blocking public reads. Publish firebase-rules.json to the configured Realtime Database.'
        : 'Community feed is unavailable right now. Check your connection and try again.';
      feed.textContent = '';
      var notice = document.createElement('p');
      notice.className = 'phone-feed-empty';
      notice.textContent = message;
      feed.appendChild(notice);
      return;
    }
    if (!posts.length) {
      feed.innerHTML = '<p class="phone-feed-empty">No posts yet. Be the first!</p>';
      return;
    }
    feed.innerHTML = posts.slice(0, 15).map(function(p) {
      var badge = (p.author && p.author !== 'Guest') ? ' <span style="color:#00f0a8;font-size:0.6rem;">&#x2714;</span>' : '';
      return '<div class="phone-feed-card">'
        + '<div class="phone-feed-top">'
        + '<div class="phone-feed-avatar">' + phoneEscapeHtml((p.author || 'G').slice(0,1).toUpperCase()) + '</div>'
        + '<span class="phone-feed-author">' + phoneEscapeHtml(p.author || 'Player') + badge + '</span>'
        + '</div>'
        + '<p class="phone-feed-body">' + phoneEscapeHtml(String(p.body || '').slice(0, 90)) + '</p>'
        + '</div>';
    }).join('');
  }


  // -- Phone view navigation
  var phoneCameraStream = null;
  var phoneCameraRequestId = 0;
  var PHONE_GALLERY_KEY = 'feltora_phone_gallery';

  function setCameraStatus(message) {
    var status = document.getElementById('phone-camera-status');
    if (status) status.textContent = message;
  }

  function stopPhoneCamera() {
    phoneCameraRequestId++;
    var cameraWasOn = phoneCameraStream !== null;
    if (phoneCameraStream) {
      phoneCameraStream.getTracks().forEach(function(track) { track.stop(); });
      phoneCameraStream = null;
    }
    var video = document.getElementById('phone-camera-video');
    var capture = document.getElementById('phone-camera-capture');
    var placeholder = document.getElementById('phone-camera-placeholder');
    if (video) video.srcObject = null;
    if (capture) capture.disabled = true;
    if (placeholder) placeholder.hidden = false;
    if (cameraWasOn) setCameraStatus('Camera is off.');
  }

  async function startPhoneCamera() {
    var video = document.getElementById('phone-camera-video');
    var capture = document.getElementById('phone-camera-capture');
    var placeholder = document.getElementById('phone-camera-placeholder');
    if (!video || !capture) return;
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraStatus('Camera access requires a supported browser and a secure connection (HTTPS or localhost).');
      return;
    }
    stopPhoneCamera();
    var requestId = phoneCameraRequestId;
    setCameraStatus('Waiting for camera permission…');
    try {
      var stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' } },
        audio: false
      });
      if (requestId !== phoneCameraRequestId) {
        stream.getTracks().forEach(function(track) { track.stop(); });
        return;
      }
      phoneCameraStream = stream;
      video.srcObject = phoneCameraStream;
      await video.play();
      capture.disabled = false;
      if (placeholder) placeholder.hidden = true;
      setCameraStatus('Camera is on. Photos stay in this browser on this device.');
    } catch (error) {
      stopPhoneCamera();
      if (error && (error.name === 'NotAllowedError' || error.name === 'PermissionDeniedError')) {
        setCameraStatus('Camera permission was denied. Allow camera access in your browser settings to continue.');
      } else if (error && error.name === 'NotFoundError') {
        setCameraStatus('No camera was found on this device.');
      } else {
        setCameraStatus('Could not start the camera. Check browser permission and try again.');
      }
    }
  }

  function readPhoneGallery() {
    try {
      var photos = JSON.parse(localStorage.getItem(PHONE_GALLERY_KEY) || '[]');
      return Array.isArray(photos) ? photos : null;
    } catch (error) {
      return null;
    }
  }

  function renderPhoneGallery() {
    var grid = document.getElementById('phone-gallery-grid');
    if (!grid) return;
    var photos = readPhoneGallery();
    grid.replaceChildren();
    if (photos === null) {
      grid.textContent = 'Could not read photos from this browser’s local storage.';
      return;
    }
    if (!photos.length) {
      var empty = document.createElement('p');
      empty.className = 'phone-gallery-empty';
      empty.textContent = 'Photos you take with this device appear here.';
      grid.appendChild(empty);
      return;
    }
    photos.forEach(function(photo, index) {
      if (!photo || typeof photo.data !== 'string' || !photo.data.startsWith('data:image/jpeg;base64,')) return;
      var link = document.createElement('a');
      link.href = photo.data;
      link.download = 'feltora-photo-' + (index + 1) + '.jpg';
      link.className = 'phone-gallery-photo';
      var image = document.createElement('img');
      image.src = photo.data;
      image.alt = 'Photo ' + (index + 1);
      link.appendChild(image);
      grid.appendChild(link);
    });
  }

  function capturePhonePhoto() {
    var video = document.getElementById('phone-camera-video');
    if (!video || !phoneCameraStream || !video.videoWidth || !video.videoHeight) {
      setCameraStatus('The camera is not ready yet. Wait for the preview and try again.');
      return;
    }
    var canvas = document.createElement('canvas');
    var scale = Math.min(1, 960 / video.videoWidth);
    canvas.width = Math.round(video.videoWidth * scale);
    canvas.height = Math.round(video.videoHeight * scale);
    var context = canvas.getContext('2d');
    if (!context) {
      setCameraStatus('Could not capture this photo. Please try again.');
      return;
    }
    context.drawImage(video, 0, 0, canvas.width, canvas.height);
    var photos = readPhoneGallery();
    if (photos === null) {
      setCameraStatus('Could not access the photo gallery in this browser.');
      return;
    }
    photos.unshift({ data: canvas.toDataURL('image/jpeg', 0.8), capturedAt: Date.now() });
    try {
      localStorage.setItem(PHONE_GALLERY_KEY, JSON.stringify(photos.slice(0, 6)));
      setCameraStatus('Photo saved to this device’s Feltora gallery.');
    } catch (error) {
      setCameraStatus('Could not save the photo. Device storage may be full.');
    }
  }

  var phoneViewHistory = [];

  function phoneShowView(id, options) {
    options = options || {};
    var activeView = document.querySelector('.phone-view.active');
    if (activeView && activeView.id === 'phone-camera' && id !== 'camera') stopPhoneCamera();
    var activeId = activeView ? activeView.id.replace(/^phone-/, '') : '';
    if (!options.replace && activeId && activeId !== id) phoneViewHistory.push(activeId);
    document.querySelectorAll('.phone-view').forEach(function(v) {
      v.classList.toggle('active', v.id === 'phone-' + id);
    });
    if (id === 'gallery') renderPhoneGallery();
    if (id === 'messages') renderMessageInbox();
    if (id === 'notes') loadPhoneNotes();
    if (id === 'store' && window.FeltoraStore) window.FeltoraStore.render();
    if (id === 'orion') updateOrionLimit();
    if (id === 'radio' || id === 'music') buildRadioList();
    if (id === 'store' && window.FeltoraStore && window.FeltoraAuth && window.FeltoraAuth.currentUser()) {
      window.FeltoraStore.refreshWallet().catch(function(error) {
        if (window.FeltoraPhone && window.FeltoraPhone.notify) window.FeltoraPhone.notify(error.message);
      });
    }
    if (id === 'mpesa') {
      refreshPhoneWallet().catch(function(error) {
        console.error('Wallet could not be refreshed:', error);
      });
      verifyWalletReturn();
    }
    if (id === 'activity') {
      markWalletActivityRead();
      markCommunityNotificationsRead();
      var store = window.FeltoraStore;
      if (store && window.FeltoraAuth && window.FeltoraAuth.currentUser()) {
        store.refreshWallet().catch(function(error) {
          console.error('Wallet activity could not be refreshed:', error);
        });
        refreshCommunityLikeNotifications().then(markCommunityNotificationsRead).catch(function(error) {
          console.error('Community notifications could not be refreshed:', error);
        });
      } else {
        renderWalletActivity(null);
        renderCommunityLikeNotifications();
      }
    }

  }

  function phoneNavigateBack(fallbackId) {
    var previous = phoneViewHistory.pop();
    if (previous && document.getElementById('phone-' + previous)) {
      phoneShowView(previous, { replace: true });
      return true;
    }
    phoneShowView(fallbackId || 'home', { replace: true });
    return false;
  }

  var walletBusy = false;
  var walletTransferRequest = null;
  var walletReturnPromise = null;
  var WALLET_TRANSFER_STORAGE_KEY = 'feltora-wallet-transfer';

  function saveWalletTransferRequest(request) {
    try {
      localStorage.setItem(WALLET_TRANSFER_STORAGE_KEY, JSON.stringify(request));
      walletTransferRequest = request;
    } catch (error) {
      throw new Error('This transfer could not be saved for safe retry. Check device storage and try again.');
    }
  }

  function clearWalletTransferRequest() {
    walletTransferRequest = null;
    try {
      localStorage.removeItem(WALLET_TRANSFER_STORAGE_KEY);
    } catch (error) {
      console.error('The completed wallet transfer retry record could not be cleared:', error);
    }
  }

  function restoreWalletTransferRequest() {
    try {
      var saved = JSON.parse(localStorage.getItem(WALLET_TRANSFER_STORAGE_KEY) || 'null');
      var uid = window.FeltoraAuth && window.FeltoraAuth.uid();
      if (!saved || saved.uid !== uid || !saved.requestId || !saved.toUsername || !saved.amount) return;
      walletTransferRequest = saved;
      var recipient = document.getElementById('wallet-recipient');
      var amount = document.getElementById('wallet-transfer-amount');
      if (recipient) recipient.value = saved.toUsername;
      if (amount) amount.value = saved.amount;
      setWalletStatus('A previous transfer is awaiting confirmation. Retry with the same username and amount, or refresh your wallet.');
    } catch (error) {
      console.error('The pending wallet transfer could not be restored:', error);
    }
  }

  function setWalletStatus(message, isError) {
    var status = document.getElementById('wallet-status');
    if (!status) return;
    status.textContent = message || '';
    status.classList.toggle('is-error', !!isError);
  }

  var WALLET_ALERTS_KEY = 'feltora-wallet-alerts';
  var COMMUNITY_LIKE_ALERTS_KEY = 'feltora-community-like-alerts';

  function walletAlertsKey() {
    var auth = window.FeltoraAuth;
    return WALLET_ALERTS_KEY + ':' + (auth && (auth.uid() || auth.currentUser()) || 'guest');
  }

  function readWalletAlertState() {
    try {
      var state = JSON.parse(localStorage.getItem(walletAlertsKey()) || 'null');
      return state && Array.isArray(state.seenRefs) && Array.isArray(state.unreadRefs)
        ? state : { initialized: false, seenRefs: [], unreadRefs: [] };
    } catch (error) {
      console.error('Wallet notification state could not be read:', error);
      return { initialized: false, seenRefs: [], unreadRefs: [] };
    }
  }

  function saveWalletAlertState(state) {
    try {
      localStorage.setItem(walletAlertsKey(), JSON.stringify(state));
    } catch (error) {
      console.error('Wallet notifications could not be saved on this device:', error);
    }
  }

  function communityLikeAlertsKey() {
    var auth = window.FeltoraAuth;
    return COMMUNITY_LIKE_ALERTS_KEY + ':' + (auth && (auth.uid() || auth.currentUser()) || 'guest');
  }

  function readCommunityLikeAlertState() {
    try {
      var state = JSON.parse(localStorage.getItem(communityLikeAlertsKey()) || 'null');
      return state && Array.isArray(state.seenRefs) && Array.isArray(state.unreadRefs)
        && Array.isArray(state.notifications)
        ? state : { initialized: false, seenRefs: [], unreadRefs: [], notifications: [] };
    } catch (error) {
      console.error('Community notification state could not be read:', error);
      return { initialized: false, seenRefs: [], unreadRefs: [], notifications: [] };
    }
  }

  function saveCommunityLikeAlertState(state) {
    try {
      localStorage.setItem(communityLikeAlertsKey(), JSON.stringify(state));
    } catch (error) {
      console.error('Community notifications could not be saved on this device:', error);
    }
  }

  function walletTransactionMessage(transaction) {
    if (transaction.type === 'transfer_in') {
      return 'You received ' + Number(transaction.amount || 0).toLocaleString()
        + ' credits from @' + String(transaction.fromUsername || 'player') + '.';
    }
    if (transaction.type === 'transfer_out') {
      return 'You sent ' + Number(transaction.amount || 0).toLocaleString()
        + ' credits to @' + String(transaction.toUsername || 'player') + '.';
    }
    if (transaction.type === 'store_purchase') {
      return 'You purchased ' + String(transaction.itemName || transaction.itemId || 'a store item') + ' with wallet credits.';
    }
    if (transaction.type === 'top_up') {
      return 'Your KSh ' + Number(transaction.amountKes || 0).toLocaleString() + ' wallet top-up was credited.';
    }
    return 'Your FELTORA wallet has new activity.';
  }

  function updateWalletActivityBadge(count) {
    var total = Number(count) + readCommunityLikeAlertState().unreadRefs.length;
    document.querySelectorAll('[data-open="activity"]').forEach(function(icon) {
      var badge = icon.querySelector('.app-badge');
      if (total > 0) {
        if (!badge) {
          badge = document.createElement('span');
          badge.className = 'app-badge';
          icon.appendChild(badge);
        }
        badge.textContent = total > 9 ? '9+' : String(total);
      } else if (badge) {
        badge.remove();
      }
    });
  }

  function renderCommunityLikeNotifications() {
    var list = document.getElementById('community-notifications');
    if (!list) return;
    var auth = window.FeltoraAuth;
    if (!auth || !auth.currentUser()) {
      list.textContent = 'Sign in to see notifications for your community posts.';
      return;
    }
    var state = readCommunityLikeAlertState();
    list.replaceChildren();
    if (!state.notifications.length) {
      var empty = document.createElement('p');
      empty.textContent = 'Likes on your community posts will appear here.';
      list.appendChild(empty);
      return;
    }
    var unread = new Set(state.unreadRefs);
    state.notifications.slice().sort(function(a, b) { return Number(b.ts) - Number(a.ts); })
      .slice(0, 100).forEach(function(notification) {
        var row = document.createElement('div');
        row.className = 'wallet-transaction community-notification';
        if (unread.has(notification.id)) row.classList.add('is-unread');
        var description = document.createElement('strong');
        description.textContent = '@' + notification.actorUsername + ' liked your community post.';
        var date = document.createElement('span');
        date.textContent = new Date(notification.ts).toLocaleString();
        row.appendChild(description);
        row.appendChild(date);
        list.appendChild(row);
      });
  }

  function handleCommunityLikeNotifications(data) {
    var state = readCommunityLikeAlertState();
    var shouldNotify = state.initialized;
    var notifications = data && typeof data === 'object' ? Object.keys(data).map(function(id) {
      var entry = data[id];
      var timestamp = Number(entry && entry.ts);
      if (!entry || entry.type !== 'community_like' || typeof entry.actorUsername !== 'string'
          || !/^[a-z0-9_]{3,18}$/.test(entry.actorUsername)
          || typeof entry.postId !== 'string' || !Number.isFinite(timestamp) || timestamp <= 0) return null;
      return {
        id: id,
        type: 'community_like',
        actorUsername: entry.actorUsername,
        postId: entry.postId,
        ts: timestamp
      };
    }).filter(Boolean) : [];
    var seen = new Set(state.seenRefs);
    var fresh = notifications.filter(function(notification) { return !seen.has(notification.id); });
    fresh.forEach(function(notification) {
      seen.add(notification.id);
      state.unreadRefs.push(notification.id);
    });
    state.seenRefs = Array.from(seen).slice(-200);
    state.unreadRefs = Array.from(new Set(state.unreadRefs)).slice(-100);
    var byId = new Map(state.notifications.map(function(notification) { return [notification.id, notification]; }));
    notifications.forEach(function(notification) { byId.set(notification.id, notification); });
    state.notifications = Array.from(byId.values()).sort(function(a, b) { return Number(b.ts) - Number(a.ts); }).slice(0, 100);
    state.initialized = true;
    saveCommunityLikeAlertState(state);
    updateWalletActivityBadge(readWalletAlertState().unreadRefs.length);
    renderCommunityLikeNotifications();
    if (shouldNotify) {
      fresh.forEach(function(notification) {
        showToast('@' + notification.actorUsername + ' liked your community post.');
      });
    }
  }

  function refreshCommunityLikeNotifications() {
    var auth = window.FeltoraAuth;
    var firebase = window.FeltoraFirebase;
    if (!auth || !auth.currentUser() || !auth.uid() || !firebase) {
      return Promise.resolve();
    }
    if (communityNotificationLoading) return communityNotificationPromise || Promise.resolve();
    communityNotificationLoading = true;
    var uid = auth.uid();
    communityNotificationPromise = firebase.get('/notifications/' + encodeURIComponent(uid)).then(function(data) {
      if (!window.FeltoraAuth || window.FeltoraAuth.uid() !== uid) return;
      handleCommunityLikeNotifications(data);
    }).finally(function() {
      communityNotificationLoading = false;
      communityNotificationPromise = null;
    });
    return communityNotificationPromise;
  }

  function markCommunityNotificationsRead() {
    var state = readCommunityLikeAlertState();
    state.unreadRefs = [];
    saveCommunityLikeAlertState(state);
    updateWalletActivityBadge(readWalletAlertState().unreadRefs.length);
    renderCommunityLikeNotifications();
  }

  function renderWalletActivity(data) {
    var state = readWalletAlertState();
    var entries = data && Array.isArray(data.transactions) ? data.transactions : [];
    var list = document.getElementById('wallet-activity-list');
    updateWalletActivityBadge(state.unreadRefs.length);
    if (!list) return;
    list.textContent = '';
    if (!entries.length) {
      var empty = document.createElement('p');
      empty.textContent = window.FeltoraAuth && window.FeltoraAuth.currentUser()
        ? 'No wallet activity yet. Top-ups, purchases, and transfers will appear here.'
        : 'Sign in to see wallet activity and transfer notifications.';
      list.appendChild(empty);
      return;
    }
    entries.forEach(function(transaction) {
      var row = document.createElement('div');
      row.className = 'wallet-transaction';
      if (state.unreadRefs.indexOf(transaction.reference) !== -1) row.classList.add('is-unread');
      var description = document.createElement('strong');
      var amount = document.createElement('strong');
      var date = document.createElement('span');
      var type = transaction.type;
      if (type === 'top_up') description.textContent = 'Wallet top-up · KSh ' + Number(transaction.amountKes || 0).toLocaleString();
      else if (type === 'store_purchase') description.textContent = 'Store purchase · ' + String(transaction.itemName || transaction.itemId || 'Item');
      else if (type === 'transfer_out') description.textContent = 'Sent to @' + String(transaction.toUsername || 'player');
      else if (type === 'transfer_in') description.textContent = 'Received from @' + String(transaction.fromUsername || 'player');
      else description.textContent = 'Wallet activity';
      amount.className = transaction.direction === 'in' ? 'credit-in' : 'credit-out';
      amount.textContent = (transaction.direction === 'in' ? '+' : '−')
        + Number(transaction.amount || 0).toLocaleString() + ' credits';
      date.textContent = transaction.status === 'pending'
        ? 'Processing transfer…'
        : new Date(Number(transaction.createdAt) || Date.now()).toLocaleString();
      row.appendChild(description);
      row.appendChild(amount);
      row.appendChild(date);
      list.appendChild(row);
    });
  }

  function handleWalletUpdate(data) {
    var entries = data && Array.isArray(data.transactions) ? data.transactions : [];
    var state = readWalletAlertState();
    var currentRefs = entries.map(function(transaction) { return transaction.reference; })
      .filter(function(reference) { return typeof reference === 'string' && reference; });
    if (!state.initialized) {
      state.initialized = true;
      state.seenRefs = currentRefs;
      state.unreadRefs = [];
      saveWalletAlertState(state);
      updateWalletActivityBadge(0);
      renderWalletActivity(data);
      return;
    }
    var seen = new Set(state.seenRefs);
    var fresh = entries.filter(function(transaction) {
      return typeof transaction.reference === 'string' && transaction.reference && !seen.has(transaction.reference);
    });
    fresh.forEach(function(transaction) {
      seen.add(transaction.reference);
      state.unreadRefs.push(transaction.reference);
    });
    state.seenRefs = Array.from(seen).slice(-200);
    state.unreadRefs = Array.from(new Set(state.unreadRefs)).slice(-100);
    saveWalletAlertState(state);
    updateWalletActivityBadge(state.unreadRefs.length);
    renderWalletActivity(data);
    fresh.forEach(function(transaction) { showToast(walletTransactionMessage(transaction)); });
  }

  function markWalletActivityRead() {
    var state = readWalletAlertState();
    state.unreadRefs = [];
    saveWalletAlertState(state);
    updateWalletActivityBadge(0);
  }

  function renderWallet(data) {
    var balance = document.getElementById('wallet-balance');
    var list = document.getElementById('wallet-transactions');
    if (balance) balance.textContent = Number(data.balance || 0).toLocaleString();
    if (list) renderWalletTransactionList(data, list);
    renderWalletActivity(data);
  }

  function renderWalletTransactionList(data, list) {
    list.textContent = '';
    var entries = Array.isArray(data.transactions) ? data.transactions : [];
    if (!entries.length) {
      var empty = document.createElement('p');
      empty.textContent = 'No wallet activity yet.';
      list.appendChild(empty);
      return;
    }
    entries.forEach(function(transaction) {
      var row = document.createElement('div');
      row.className = 'wallet-transaction';
      var description = document.createElement('strong');
      var amount = document.createElement('strong');
      var date = document.createElement('span');
      var type = transaction.type;
      if (type === 'top_up') description.textContent = 'Credits added · KSh ' + Number(transaction.amountKes || 0).toLocaleString();
      else if (type === 'store_purchase') description.textContent = 'Store purchase · ' + String(transaction.itemName || transaction.itemId || 'Item');
      else if (type === 'transfer_out') description.textContent = 'Sent to @' + String(transaction.toUsername || 'player');
      else if (type === 'transfer_in') description.textContent = 'Received from @' + String(transaction.fromUsername || 'player');
      else description.textContent = 'Wallet activity';
      amount.className = transaction.direction === 'in' ? 'credit-in' : 'credit-out';
      amount.textContent = (transaction.direction === 'in' ? '+' : '−')
        + Number(transaction.amount || 0).toLocaleString() + ' credits';
      date.textContent = transaction.status === 'pending'
        ? 'Processing transfer…'
        : new Date(Number(transaction.createdAt) || Date.now()).toLocaleString();
      row.appendChild(description);
      row.appendChild(amount);
      row.appendChild(date);
      list.appendChild(row);
    });
  }

  function updateWalletButtons() {
    var username = window.FeltoraAuth && window.FeltoraAuth.currentUser();
    var signedIn = !!username;
    var signIn = document.getElementById('wallet-signin');
    var topUp = document.getElementById('wallet-topup');
    var send = document.getElementById('wallet-send');
    var copyHandle = document.getElementById('wallet-copy-handle');
    var handle = document.getElementById('wallet-handle');
    if (signIn) signIn.hidden = signedIn;
    if (topUp) topUp.disabled = walletBusy || !signedIn;
    if (send) send.disabled = walletBusy || !signedIn;
    ['wallet-open-topup', 'wallet-open-send', 'wallet-open-receive'].forEach(function(id) {
      var button = document.getElementById(id);
      if (button) button.disabled = !signedIn;
    });
    if (copyHandle) copyHandle.disabled = !signedIn;
    if (handle) handle.textContent = username ? '@' + username : 'Sign in to get your username';
    if (!signedIn) {
      ['wallet-topup-panel', 'wallet-send-panel', 'wallet-receive-panel'].forEach(function(id) {
        var panel = document.getElementById(id);
        if (panel) panel.hidden = true;
      });
    }
  }

  function showWalletPanel(panelName) {
    ['topup', 'send', 'receive'].forEach(function(name) {
      var panel = document.getElementById('wallet-' + name + '-panel');
      if (panel) panel.hidden = name !== panelName;
    });
    var panel = document.getElementById('wallet-' + panelName + '-panel');
    if (panel) {
      panel.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      var input = panel.querySelector('input');
      if (input) input.focus({ preventScroll: true });
    }
  }

  function copyWalletHandle() {
    var username = window.FeltoraAuth && window.FeltoraAuth.currentUser();
    if (!username) return;
    var text = '@' + username;
    var copy;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      copy = navigator.clipboard.writeText(username);
    } else {
      var input = document.createElement('textarea');
      input.value = username;
      input.setAttribute('readonly', '');
      input.style.position = 'fixed';
      input.style.opacity = '0';
      try {
        document.body.appendChild(input);
        input.select();
        if (!document.execCommand('copy')) throw new Error('Clipboard access is unavailable.');
        copy = Promise.resolve();
      } catch (error) {
        copy = Promise.reject(error);
      } finally {
        input.remove();
      }
    }
    copy.then(function() {
      showToast('Wallet username copied: ' + text);
    }).catch(function(error) {
      console.error('Wallet username could not be copied:', error);
      showToast('Could not copy automatically. Share your username: ' + text);
    });
  }

  function refreshPhoneWallet() {
    var store = window.FeltoraStore;
    if (!store || !store.refreshWallet) {
      setWalletStatus('Wallet service is unavailable. Please reload and try again.', true);
      return Promise.reject(new Error('Wallet service is unavailable.'));
    }
    if (!window.FeltoraAuth || !window.FeltoraAuth.currentUser()) {
      var balance = document.getElementById('wallet-balance');
      var list = document.getElementById('wallet-transactions');
      if (balance) balance.textContent = '—';
      if (list) list.textContent = 'Sign in to load wallet activity.';
      setWalletStatus('Sign in to add, spend, send, or view game credits.');
      updateWalletButtons();
      return Promise.resolve(null);
    }
    updateWalletButtons();
    setWalletStatus('Loading wallet…');
    return store.refreshWallet().then(function(data) {
      renderWallet(data);
      if (walletTransferRequest && data.transactions.some(function(transaction) {
        return transaction.clientRequestId === walletTransferRequest.requestId
          && transaction.status === 'completed';
      })) clearWalletTransferRequest();
      setWalletStatus('');
      updateWalletButtons();
      return data;
    }).catch(function(error) {
      setWalletStatus(error.message || 'Wallet could not be loaded. Try refreshing.', true);
      updateWalletButtons();
      throw error;
    });
  }

  function handleWalletError(error) {
    setWalletStatus(error.message || 'Wallet action could not be completed.', true);
    updateWalletButtons();
  }

  function walletTopUp() {
    if (walletBusy) return;
    var amountInput = document.getElementById('wallet-topup-amount');
    var emailInput = document.getElementById('wallet-email');
    var amountKes = amountInput ? Number(amountInput.value) : 0;
    var email = emailInput ? emailInput.value.trim() : '';
    if (!Number.isSafeInteger(amountKes) || amountKes < 100) {
      setWalletStatus('The minimum top-up is KSh 100.', true);
      return;
    }
    if (!email || email.indexOf('@') < 1) {
      setWalletStatus('Enter a valid email address for your receipt.', true);
      if (emailInput) emailInput.focus();
      return;
    }
    walletBusy = true;
    updateWalletButtons();
    setWalletStatus('Preparing secure Paystack checkout…');
    window.FeltoraStore.walletAction('initialize-top-up', {
      amountKes: amountKes,
      email: email,
      callbackUrl: window.location.origin + window.location.pathname
    }).then(function(result) {
      if (!result.authorizationUrl) throw new Error('Paystack did not return a checkout link.');
      setWalletStatus('Opening secure checkout…');
      window.location.assign(result.authorizationUrl);
    }).catch(function(error) {
      walletBusy = false;
      handleWalletError(error);
    });
  }

  function sendWalletCredits() {
    if (walletBusy) return;
    var recipientInput = document.getElementById('wallet-recipient');
    var amountInput = document.getElementById('wallet-transfer-amount');
    var username = recipientInput ? recipientInput.value.trim().toLowerCase() : '';
    var amount = amountInput ? Number(amountInput.value) : 0;
    if (!/^[a-z0-9_]{3,18}$/.test(username)) {
      setWalletStatus('Enter a valid FELTORA username.', true);
      if (recipientInput) recipientInput.focus();
      return;
    }
    if (!Number.isSafeInteger(amount) || amount < 1) {
      setWalletStatus('Enter a whole number of credits to send.', true);
      if (amountInput) amountInput.focus();
      return;
    }
    if (!window.confirm('Send ' + amount.toLocaleString() + ' credits to @' + username + '? This transfer cannot be undone.')) return;
    var uid = window.FeltoraAuth && window.FeltoraAuth.uid();
    if (walletTransferRequest && walletTransferRequest.uid !== uid) clearWalletTransferRequest();
    if (walletTransferRequest
        && (walletTransferRequest.toUsername !== username || Number(walletTransferRequest.amount) !== amount)) {
      setWalletStatus('A transfer to @' + walletTransferRequest.toUsername + ' for '
        + Number(walletTransferRequest.amount).toLocaleString()
        + ' credits still needs confirmation. Retry it with the same details or refresh your wallet.', true);
      return;
    }
    if (!walletTransferRequest) {
      var requestId = window.crypto && typeof window.crypto.randomUUID === 'function'
        ? window.crypto.randomUUID()
        : Date.now().toString(36) + '-' + Math.random().toString(36).slice(2);
      try {
        saveWalletTransferRequest({ uid: uid, requestId: requestId, toUsername: username, amount: amount });
      } catch (error) {
        setWalletStatus(error.message, true);
        return;
      }
    }
    walletBusy = true;
    updateWalletButtons();
    setWalletStatus('Sending credits securely…');
    window.FeltoraStore.walletAction('transfer', {
      toUsername: walletTransferRequest.toUsername,
      amount: walletTransferRequest.amount,
      requestId: walletTransferRequest.requestId
    }).then(function(data) {
      clearWalletTransferRequest();
      renderWallet(data);
      if (amountInput) amountInput.value = '';
      setWalletStatus('Credits sent to @' + username + '.');
      if (window.FeltoraPhone && window.FeltoraPhone.notify) {
        window.FeltoraPhone.notify('Sent ' + amount.toLocaleString() + ' credits to @' + username + '.');
      }
    }).catch(function(error) {
      if (error.status && error.status < 500) clearWalletTransferRequest();
      handleWalletError(error);
    }).finally(function() {
      walletBusy = false;
      updateWalletButtons();
    });
  }

  function verifyWalletReturn() {
    var params = new URLSearchParams(window.location.search);
    var reference = params.get('reference') || params.get('trxref');

    if (params.get('wallet') !== 'return') return;
    if (!reference || walletReturnPromise || !window.FeltoraStore) return;
    walletReturnPromise = Promise.resolve();
    openGamePhone('mpesa');
    setWalletStatus('Verifying your Paystack payment…');
    walletReturnPromise = window.FeltoraStore.walletAction('verify-top-up', { reference: reference })
      .then(function(data) {
        renderWallet(data);
        setWalletStatus('Payment verified. Your game credits are ready.');
        var cleanUrl = window.location.pathname + window.location.hash;
        window.history.replaceState({}, document.title, cleanUrl);
      })
      .catch(function(error) {
        walletReturnPromise = null;
        handleWalletError(error);
      });
  }

  function initWalletApp() {
    var topUp = document.getElementById('wallet-topup');
    var send = document.getElementById('wallet-send');
    var refresh = document.getElementById('wallet-refresh');
    var signIn = document.getElementById('wallet-signin');
    var openTopUp = document.getElementById('wallet-open-topup');
    var openSend = document.getElementById('wallet-open-send');
    var openReceive = document.getElementById('wallet-open-receive');
    var copyHandle = document.getElementById('wallet-copy-handle');
    var activityRefresh = document.getElementById('activity-refresh');
    if (topUp) topUp.addEventListener('click', walletTopUp);
    if (send) send.addEventListener('click', sendWalletCredits);
    if (openTopUp) openTopUp.addEventListener('click', function() { showWalletPanel('topup'); });
    if (openSend) openSend.addEventListener('click', function() { showWalletPanel('send'); });
    if (openReceive) openReceive.addEventListener('click', function() { showWalletPanel('receive'); });
    if (copyHandle) copyHandle.addEventListener('click', copyWalletHandle);
    if (activityRefresh) activityRefresh.addEventListener('click', function() {
      var store = window.FeltoraStore;
      if (store) store.refreshWallet().catch(function(error) {
          console.error('Wallet activity could not be refreshed:', error);
        });
      refreshCommunityLikeNotifications().catch(function(error) {
        console.error('Community notifications could not be refreshed:', error);
      });
    });
    if (refresh) refresh.addEventListener('click', function() {
      if (new URLSearchParams(window.location.search).get('wallet') === 'return') {
        verifyWalletReturn();
        return;
      }
      refreshPhoneWallet().catch(function(error) {
        console.error('Wallet could not be refreshed:', error);
      });
    });
    if (signIn) signIn.addEventListener('click', function() {
      closeGamePhone();
      if (typeof window.showScreen === 'function') window.showScreen('auth');
    });
    restoreWalletTransferRequest();
    updateWalletButtons();
  }

  function pollWalletActivity() {
    var auth = window.FeltoraAuth;
    var store = window.FeltoraStore;
    if (document.hidden || !auth || !auth.currentUser()) return;
    if (store && store.refreshWallet && !walletActivityLoading) {
      walletActivityLoading = true;
      store.refreshWallet().catch(function(error) {
        if (error.status !== 401) console.error('Wallet notifications could not be refreshed:', error);
      }).finally(function() {
        walletActivityLoading = false;
      });
    }
    refreshCommunityLikeNotifications().catch(function(error) {
      if (error.status !== 401) console.error('Community notifications could not be refreshed:', error);
    });
  }

  function startWalletActivityMonitor() {
    if (walletActivityTimer) window.clearInterval(walletActivityTimer);
    walletActivityTimer = window.setInterval(pollWalletActivity, 30000);
    window.addEventListener('focus', pollWalletActivity);
    document.addEventListener('visibilitychange', function() {
      if (!document.hidden) pollWalletActivity();
    });
    pollWalletActivity();
  }

  // -- Floating FAB
  function openGamePhone(initialApp) {
    var modal = document.getElementById('game-phone-modal');
    var inner = document.getElementById('game-phone-modal-inner');
    var frame = document.getElementById('phone-frame');
    if (!modal || !inner || !frame) return;
    if (!inner.contains(frame)) inner.appendChild(frame);
    modal.hidden = false;
    phoneViewHistory = [];
    var navButton = document.getElementById('lbn-phone');
    if (navButton) {
      navButton.classList.add('active');
      navButton.setAttribute('aria-pressed', 'true');
    }
    updateStatusBar();
    phoneUpdateProfile();
    phoneRenderFeed();
    updateWeatherWidget();
    buildRadioList();
    renderFChatRooms();
    buildRadioList();
    if (initialApp) phoneShowView(initialApp, { replace: true });
  }

  function openPhoneApp(app) {
    openGamePhone(app);
  }

  function openPrivateChat(username) {
    var auth = window.FeltoraAuth;
    username = typeof username === 'string' ? username.trim().toLowerCase() : '';
    if (!auth || !auth.currentUser() || !/^[a-z0-9_]{3,18}$/.test(username)
        || username === auth.currentUser()) return false;
    if (getFriends().indexOf(username) === -1 && !addFriend(username)) return false;
    openGamePhone('contacts');
    renderContacts();
    renderChat(username);
    return true;
  }

  function closeGamePhone() {
    var modal = document.getElementById('game-phone-modal');
    var frame = document.getElementById('phone-frame');
    if (modal) modal.hidden = true;
    phoneViewHistory = [];
    stopPhoneCamera();
    var navButton = document.getElementById('lbn-phone');
    if (navButton) {
      navButton.classList.remove('active');
      navButton.setAttribute('aria-pressed', 'false');
    }
    var communityPhoneView = document.getElementById('community-phone-view');
    if (communityPhoneView && frame && !communityPhoneView.contains(frame)) {
      communityPhoneView.appendChild(frame);
    }
  }

  function initGameFAB() {
    var fab = document.getElementById('game-phone-fab');
    var modal = document.getElementById('game-phone-modal');
    var backdrop = document.getElementById('game-phone-modal-backdrop');
    var closeBtn = document.getElementById('game-phone-modal-close');
    if (!fab || !modal || !document.getElementById('phone-frame')) return;
    fab.addEventListener('click', openGamePhone);
    if (closeBtn) closeBtn.addEventListener('click', closeGamePhone);
    if (backdrop) backdrop.addEventListener('click', closeGamePhone);
  }

  // -- Community toggle
  function initCommunityToggle() {
    var toggleBtn = document.getElementById('community-phone-toggle');
    var phoneView = document.getElementById('community-phone-view');
    if (!toggleBtn || !phoneView) return;
    toggleBtn.addEventListener('click', function() {
      phoneOpen = !phoneOpen;
      phoneView.hidden = !phoneOpen;
      toggleBtn.setAttribute('aria-pressed', String(phoneOpen));
      toggleBtn.textContent = phoneOpen ? 'Feed' : 'Phone';
      if (phoneOpen) {
        updateStatusBar(); phoneUpdateProfile(); phoneRenderFeed();
        phoneViewHistory = [];
        updateWeatherWidget(); phoneShowView('home', { replace: true }); buildRadioList();
        renderFChatRooms();
      }
    });
  }

  // -- Browser
  function initBrowser() {
    var goBtn = document.getElementById('phone-browser-go');
    var urlInput = document.getElementById('phone-browser-url');
    var frame = document.getElementById('phone-browser-frame');
    var openLink = document.getElementById('phone-browser-open');
    if (!goBtn || !urlInput || !frame || !openLink) return;
    function resolveBrowserInput() {
      var value = urlInput.value.trim();
      if (!value) return null;
      if (!/^https?:\/\//i.test(value)) {
        return 'https://html.duckduckgo.com/html/?q=' + encodeURIComponent(value);
      }
      var url;
      try {
        url = new URL(value);
      } catch {
        showToast('Enter a valid web address or search term.');
        return null;
      }
      if (url.hostname === 'duckduckgo.com' || url.hostname === 'www.duckduckgo.com') {
        url.hostname = 'html.duckduckgo.com';
        url.pathname = '/html/';
      }
      return url.href;
    }
    goBtn.addEventListener('click', function() {
      var url = resolveBrowserInput();
      if (!url) return;
      urlInput.value = url;
      openLink.href = url;
      frame.textContent = 'Opening this site in a new tab. If it did not open, use the link below.';
      openLink.click();
    });
    urlInput.addEventListener('keydown', function(e) { if (e.key === 'Enter') goBtn.click(); });
  }

  // -- Orion AI
  function initOrion() {
    var sendBtn = document.getElementById('orion-send');
    var input = document.getElementById('orion-input');
    if (!sendBtn || !input) return;
    sendBtn.addEventListener('click', orionSend);
    input.addEventListener('keydown', function(e) { if (e.key === 'Enter') orionSend(); });
    var el = document.getElementById('orion-messages');
    if (el && !el.children.length) {
      orionAddMessage('assistant', 'Hey! I am Orion, your FELTORA AI. Ask me pool tips, rules, or anything!');
    }
  }

  // -- FeltoraChat new group (inline modal, no prompt())
  function initFChatNewGroup() {
    var btn = document.getElementById('fchat-new-group');
    var modal = document.getElementById('fchat-new-group-modal');
    var cancelBtn = document.getElementById('fchat-modal-cancel');
    var createBtn = document.getElementById('fchat-modal-create');
    var nameInput = document.getElementById('fchat-group-name-input');
    var emojiRow = document.getElementById('fchat-emoji-row');
    if (!btn || !modal) return;
    var selectedEmoji = '&#x1F3B1;';

    btn.addEventListener('click', function() {
      modal.hidden = false;
      if (nameInput) { nameInput.value = ''; nameInput.focus(); }
    });
    if (cancelBtn) cancelBtn.addEventListener('click', function() { modal.hidden = true; });
    if (emojiRow) emojiRow.addEventListener('click', function(e) {
      var eb = e.target.closest('.fchat-emoji-btn');
      if (!eb) return;
      emojiRow.querySelectorAll('.fchat-emoji-btn').forEach(function(b) { b.classList.remove('active'); });
      eb.classList.add('active');
      selectedEmoji = eb.dataset.emoji;
    });
    if (createBtn) createBtn.addEventListener('click', function() {
      var name = nameInput ? nameInput.value.trim() : '';
      if (!name) { if (nameInput) nameInput.focus(); return; }
      var rooms = getFChatRooms();
      rooms.push({ id: 'grp-' + Date.now(), name: selectedEmoji + ' ' + name, desc: 'Created by ' + ((window.FeltoraAuth && window.FeltoraAuth.currentUser()) || 'you') });
      saveFChatRooms(rooms);
      renderFChatRooms();
      modal.hidden = true;
    });
    if (modal) modal.addEventListener('click', function(e) { if (e.target === modal) modal.hidden = true; });
  }

  // -- Settings toggles
  // ── Wallpapers ───────────────────────────────────────────────────
  var WALLPAPERS = [
    { id: 'default',  label: 'Dark',      style: 'background:#050a08;' },
    { id: 'midnight', label: 'Midnight',  style: 'background:linear-gradient(160deg,#0d1f33,#050a08);' },
    { id: 'forest',   label: 'Forest',    style: 'background:linear-gradient(160deg,#0a2e1a,#050a08);' },
    { id: 'aurora',   label: 'Aurora',    style: 'background:linear-gradient(160deg,#0d2233,#1a0d33,#050a08);' },
    { id: 'sunset',   label: 'Sunset',    style: 'background:linear-gradient(160deg,#2e1a0a,#1a0a0a,#050a08);' },
    { id: 'ocean',    label: 'Ocean',     style: 'background:linear-gradient(160deg,#0a1a2e,#0a2e2e,#050a08);' },
    { id: 'neon',     label: 'Neon',      style: 'background:linear-gradient(160deg,#0a0a1a,#1a0a2e,#050a08);' },
    { id: 'gold',     label: 'Gold',      style: 'background:linear-gradient(160deg,#1a1400,#2e2000,#050a08);' }
  ];

  function applyWallpaper(id) {
    var wp = WALLPAPERS.find(function(w) { return w.id === id; }) || WALLPAPERS[0];
    var wallEl = document.querySelector('.phone-wallpaper');
    if (wallEl) wallEl.setAttribute('style', wp.style + 'position:absolute;inset:0;z-index:0;');
    var phoneScreen = document.querySelector('.phone-screen');
    if (phoneScreen) phoneScreen.style.background = wp.style.replace('background:', '').replace(';','');
    try { localStorage.setItem('feltora-wallpaper', id); } catch(e) {}
  }

  function loadWallpaper() {
    try { return localStorage.getItem('feltora-wallpaper') || 'default'; } catch(e) { return 'default'; }
  }

  function buildWallpaperPicker() {
    var existing = document.getElementById('ps-wallpaper-section');
    if (existing) return;
    var settingsList = document.getElementById('phone-settings-list');
    if (!settingsList) return;
    var section = document.createElement('div');
    section.id = 'ps-wallpaper-section';
    var current = loadWallpaper();
    section.innerHTML = '<div class="phone-settings-section">Wallpaper</div>'
      + '<div class="wallpaper-grid">'
      + WALLPAPERS.map(function(w) {
          return '<button class="wallpaper-btn' + (w.id === current ? ' active' : '') + '" data-wp="' + w.id + '" style="' + w.style + '">'
            + '<span>' + w.label + '</span></button>';
        }).join('')
      + '</div>'
      + '<div class="phone-settings-section">Account</div>'
      + '<div class="phone-setting-row phone-setting-info" id="ps-username-row"><span>Username</span><span id="ps-username-val" style="color:var(--accent);font-size:0.68rem;"></span></div>'
      + '<div class="phone-setting-row phone-setting-info"><span>Version</span><span style="color:rgba(255,255,255,0.3);font-size:0.68rem;">FELTORA v4.0</span></div>'
      + '<button class="phone-setting-danger-btn" id="ps-delete-account">Delete Account</button>';
    settingsList.appendChild(section);
    section.querySelectorAll('.wallpaper-btn').forEach(function(btn) {
      btn.addEventListener('click', function() {
        section.querySelectorAll('.wallpaper-btn').forEach(function(b) { b.classList.remove('active'); });
        btn.classList.add('active');
        applyWallpaper(btn.dataset.wp);
        if (window.FeltoraAuth && window.FeltoraAuth.update) window.FeltoraAuth.update({ wallpaper: btn.dataset.wp });
      });
    });
    var delBtn = document.getElementById('ps-delete-account');
    if (delBtn) delBtn.addEventListener('click', function() {
      if (!confirm('Delete your account? This cannot be undone.')) return;
      var me = window.FeltoraAuth && window.FeltoraAuth.currentUser();
      if (!me) return;
      // wipe account from feltora-accounts
      try {
        var accounts = JSON.parse(localStorage.getItem('feltora-accounts') || '{}');
        delete accounts[me];
        localStorage.setItem('feltora-accounts', JSON.stringify(accounts));
      } catch(e) {}
      window.FeltoraAuth.logout();
      showToast('Account deleted.');
      setTimeout(function() { window.location.reload(); }, 1500);
    });
  }

  // ── Voice notes (MediaRecorder → base64) ────────────────────────
  var mediaRecorder = null;
  var voiceChunks = [];
  function startVoiceNote(target) {
    if (!window.FeltoraAuth || !window.FeltoraAuth.uid()) {
      showToast('Sign in to send a voice note.');
      return;
    }
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || typeof MediaRecorder !== 'function') {
      showToast('Voice notes not supported on this browser.'); return;
    }
    navigator.mediaDevices.getUserMedia({ audio: true }).then(function(stream) {
      voiceChunks = [];
      var mimeType = 'audio/webm';
      if (typeof MediaRecorder.isTypeSupported === 'function') {
        if (MediaRecorder.isTypeSupported('audio/webm;codecs=opus')) mimeType = 'audio/webm;codecs=opus';
        else if (MediaRecorder.isTypeSupported('audio/mp4')) mimeType = 'audio/mp4';
        else if (MediaRecorder.isTypeSupported('audio/ogg;codecs=opus')) mimeType = 'audio/ogg;codecs=opus';
      }
      try {
        mediaRecorder = new MediaRecorder(stream, { mimeType: mimeType });
      } catch (error) {
        try {
          mediaRecorder = new MediaRecorder(stream);
        } catch (fallbackError) {
          stream.getTracks().forEach(function(track) { track.stop(); });
          console.error('Voice recording could not start:', fallbackError);
          showToast('This browser could not start voice recording.');
          return;
        }
      }
      mediaRecorder.ondataavailable = function(e) { if (e.data.size > 0) voiceChunks.push(e.data); };
      mediaRecorder.onstop = function() {
        stream.getTracks().forEach(function(t) { t.stop(); });
        var blobType = mediaRecorder && mediaRecorder.mimeType ? mediaRecorder.mimeType : 'audio/webm';
        var blob = new Blob(voiceChunks, { type: blobType });
        // cap at ~500KB (about 30s)
        if (blob.size > 512000) { showToast('Voice note too long. Max ~30 seconds.'); return; }
        var reader = new FileReader();
        reader.onload = function() {
          var base64 = reader.result;
          var me = (window.FeltoraAuth && window.FeltoraAuth.currentUser()) || 'You';
          var msg = { from: me, voice: base64, text: '', ts: Date.now() };
          var convId = (target.type === 'dm' ? 'dm-' : 'fchat-') + target.id;
          if (!window.FeltoraFirebase || !window.FeltoraAuth || !window.FeltoraAuth.uid()) {
            showToast('Sign in to send a voice note.');
            return;
          }
          window.FeltoraFirebase.saveVoiceNote(convId, base64, me, msg.ts).then(function() {
            if (target.type === 'dm') {
              saveMessage(target.id, msg);
              renderChat(target.id);
            } else {
              saveFChatMessage(target.id, msg);
              renderFChatMsgList(getFChatMessages(target.id), target.id);
            }
            showToast('Voice note sent!');
          }).catch(function(error) {
            console.error('Voice message could not be sent:', error);
            showToast(error.message || 'Voice message could not be sent.');
          });
        };
        reader.readAsDataURL(blob);
      };
      mediaRecorder.start();
      showToast('Recording... tap mic again to send.');
      // auto-stop after 30s
      setTimeout(function() { if (mediaRecorder && mediaRecorder.state === 'recording') mediaRecorder.stop(); }, 30000);
    }).catch(function() { showToast('Microphone access denied.'); });
  }

  function stopVoiceNote() {
    if (mediaRecorder && mediaRecorder.state === 'recording') mediaRecorder.stop();
  }

  // ── Settings ─────────────────────────────────────────────────────
  function initPhoneSettings() {
    var dark = document.getElementById('ps-dark');
    var motion = document.getElementById('ps-motion');
    var sounds = document.getElementById('ps-sounds');
    var music = document.getElementById('ps-music');
    if (dark) dark.addEventListener('change', function() {
      document.body.setAttribute('data-theme', dark.checked ? 'dark' : 'light');
    });
    if (motion) motion.addEventListener('change', function() {
      document.body.classList.toggle('reduce-motion', motion.checked);
    });
    if (sounds) sounds.addEventListener('change', function() {
      try { localStorage.setItem('feltora-sounds', sounds.checked ? '1' : '0'); } catch(e) {}
    });
    if (music) music.addEventListener('change', function() {
      var btn = document.getElementById('music-toggle');
      if (btn) btn.click();
    });
    buildWallpaperPicker();
  }

  var PHONE_NOTES_KEY = 'feltora-phone-notes';

  function phoneNotesKey() {
    var auth = window.FeltoraAuth;
    return PHONE_NOTES_KEY + ':' + (auth && (auth.uid() || auth.currentUser()) || 'guest');
  }

  function updatePhoneNotesCount(value) {
    var counter = document.getElementById('phone-notes-count');
    if (counter) counter.textContent = value.length + ' / 5000';
  }

  function savePhoneNotes() {
    var input = document.getElementById('phone-notes-input');
    var status = document.getElementById('phone-notes-status');
    if (!input) return;
    try {
      localStorage.setItem(phoneNotesKey(), input.value);
      if (status) status.textContent = 'Saved on this device';
    } catch (error) {
      console.error('Phone notes could not be saved:', error);
      if (status) status.textContent = 'Could not save. Device storage may be full.';
    }
    updatePhoneNotesCount(input.value);
  }

  function loadPhoneNotes() {
    var input = document.getElementById('phone-notes-input');
    if (!input) return;
    try {
      input.value = localStorage.getItem(phoneNotesKey()) || '';
    } catch (error) {
      console.error('Phone notes could not be loaded:', error);
      input.value = '';
      var status = document.getElementById('phone-notes-status');
      if (status) status.textContent = 'Could not load notes from this device.';
    }
    updatePhoneNotesCount(input.value);
  }

  function initPhoneNotes() {
    var input = document.getElementById('phone-notes-input');
    var clear = document.getElementById('phone-notes-clear');
    if (input) input.addEventListener('input', savePhoneNotes);
    if (clear) clear.addEventListener('click', function() {
      if (!window.confirm('Clear your saved notes on this device?')) return;
      if (input) input.value = '';
      savePhoneNotes();
    });
    loadPhoneNotes();
  }

  // -- Play button inside phone
  function initPhonePlayBtn() {
    var playBtn = document.getElementById('phone-play-btn');
    if (!playBtn) return;
    playBtn.addEventListener('click', function() {
      closeGamePhone();
      var phoneView = document.getElementById('community-phone-view');
      if (phoneView) phoneView.hidden = true;
      phoneOpen = false;
      if (typeof showScreen === 'function') showScreen('lobby');
    });
  }

  // -- Main event delegation on phone-app
  function initPhoneApp() {
    var phoneApp = document.getElementById('phone-app');
    if (!phoneApp) return;
    initWalletApp();
    initPhoneNotes();
    verifyWalletReturn();
    window.addEventListener('feltora:wallet-updated', function(event) {
      handleWalletUpdate(event.detail);
      renderWallet(event.detail);
    });
    window.addEventListener('feltora:auth-changed', function(event) {
      if (event.detail && event.detail.signedIn) {
        pollWalletActivity();
        return;
      }
      if (activeDMListener) {
        activeDMListener.close();
        activeDMListener = null;
      }
      var chatMessages = document.getElementById('phone-chat-messages');
      var messageInbox = document.getElementById('phone-message-inbox');
      var chatView = document.getElementById('phone-chat-view');
      setChatConnectionStatus('', false);
      if (chatMessages) chatMessages.replaceChildren();
      if (messageInbox) messageInbox.replaceChildren();
      var notificationList = document.getElementById('community-notifications');
      if (notificationList) notificationList.textContent = 'Sign in to see notifications for your community posts.';
      updateWalletActivityBadge(0);
      if (chatView) {
        chatView.style.display = 'none';
        delete chatView.dataset.friend;
      }
    });
    startWalletActivityMonitor();

    var contactAdd = document.getElementById('phone-contact-add');
    var contactSearch = document.getElementById('phone-contact-search');
    if (contactAdd) contactAdd.addEventListener('click', findAndAddContact);
    if (contactSearch) contactSearch.addEventListener('keydown', function(event) {
      if (event.key === 'Enter') {
        event.preventDefault();
        findAndAddContact();
      }
    });

    // typing indicator on DM input
    var chatInput = document.getElementById('phone-chat-input');
    if (chatInput) {
      chatInput.addEventListener('input', function() {
        var chatView = document.getElementById('phone-chat-view');
        var chatMessages = document.getElementById('phone-chat-messages');
        if (!chatView || !chatMessages) return;
        showTypingIndicator(chatMessages);
        clearTimeout(typingTimers[chatView.dataset.friend]);
        typingTimers[chatView.dataset.friend] = setTimeout(function() {
          hideTypingIndicator(chatMessages);
        }, 1500);
      });
    }

    phoneApp.addEventListener('click', function(e) {
      var icon = e.target.closest('[data-open]');
      var phoneNav = e.target.closest('[data-phone-nav]');
      var back = e.target.closest('[data-back]');
      var tab  = e.target.closest('.pft-tab');
      var callBtn     = e.target.closest('.phone-call-btn');
      var msgBtn      = e.target.closest('.phone-msg-btn');
      var voiceBtn    = e.target.closest('.phone-voice-btn');
      var stationBtn  = e.target.closest('.radio-station-btn');
      var radioBtn    = e.target.closest('#radio-play-btn, #music-play-btn');
      var sendBtn     = e.target.closest('#phone-chat-send');
      var messageThread = e.target.closest('.phone-message-thread');
      var chatBack    = e.target.closest('#phone-chat-back');
      var chatRetry   = e.target.closest('#phone-chat-retry');
      var fchatRoomRow= e.target.closest('.fchat-room-row');
      var fchatBack   = e.target.closest('#fchat-room-back');
      var fchatSend   = e.target.closest('#fchat-send');
      var fchatVoice  = e.target.closest('#fchat-voice-btn');
      var reportBtn   = e.target.closest('.fchat-report-btn');
      var reactBtn    = e.target.closest('.msg-react-btn');
      var cameraStart = e.target.closest('#phone-camera-start');
      var cameraCapture = e.target.closest('#phone-camera-capture');
      var weatherLocate = e.target.closest('#phone-weather-locate');

      if (icon) {
        var app = icon.dataset.open;
        if (app === 'feltora') { phoneRenderFeed(); phoneUpdateProfile(); }
        if (app === 'contacts') renderContacts();
        if (app === 'messages') renderMessageInbox();
        if (app === 'feltorachat') renderFChatRooms();
        if (app === 'orion') initOrion();
        if (app === 'settings') { phoneUpdateProfile(); initPhoneSettings(); }
        phoneShowView(app);
        if (app === 'camera') void startPhoneCamera();
      }
      if (phoneNav) phoneShowView(phoneNav.dataset.phoneNav);
      if (back) phoneNavigateBack(back.dataset.back || 'home');
      if (messageThread) {
        phoneShowView('contacts');
        renderChat(messageThread.dataset.friend);
      }
      if (cameraStart) void startPhoneCamera();
      if (cameraCapture) capturePhonePhoto();
      if (weatherLocate) fetchLocalWeather();
      if (tab) {
        var tabId = tab.dataset.tab;
        document.querySelectorAll('.pft-tab').forEach(function(t) { t.classList.remove('active'); });
        tab.classList.add('active');
        document.querySelectorAll('.pft-panel').forEach(function(p) { p.hidden = true; });
        var panel = document.getElementById('pft-' + tabId);
        if (panel) panel.hidden = false;
        if (tabId === 'feed') phoneRenderFeed();
        if (tabId === 'profile') phoneUpdateProfile();
      }
      if (callBtn) mockCall(callBtn.dataset.friend);
      if (msgBtn)  renderChat(msgBtn.dataset.friend);
      if (chatRetry) {
        var retryChat = document.getElementById('phone-chat-view');
        if (retryChat && retryChat.dataset.friend) renderChat(retryChat.dataset.friend, true);
      }
      if (voiceBtn) {
        var fid = voiceBtn.dataset.friend;
        if (mediaRecorder && mediaRecorder.state === 'recording') {
          stopVoiceNote();
        } else {
          renderChat(fid);
          startVoiceNote({ type: 'dm', id: fid });
        }
      }
      if (stationBtn) {
        playStation(radioStationFor(stationBtn.dataset.name) || {
          name: stationBtn.dataset.name, url: stationBtn.dataset.url
        });
      }
      if (radioBtn) { if (radioPlaying) stopRadio(); else if (currentStation) playStation(currentStation); }
      if (chatBack) {
        var cv = document.getElementById('phone-chat-view');
        var cl = document.getElementById('phone-contacts-list');
        if (cv) cv.style.display = 'none';
        if (cl) cl.style.display = 'flex';
        phoneNavigateBack('contacts');
      }
      if (sendBtn) {
        var input = document.getElementById('phone-chat-input');
        var chatView = document.getElementById('phone-chat-view');
        if (!input || !input.value.trim() || !chatView) return;
        var txt = input.value.trim();
        if (isAbusive(txt)) {
          showToast('Message blocked: this wording was recently blocked under our respectful-chat guidelines. Please edit it before sending.');
          input.focus();
          return;
        }
        var me = (window.FeltoraAuth && window.FeltoraAuth.currentUser()) || 'You';
        var chatMessages = document.getElementById('phone-chat-messages');
        if (chatMessages) hideTypingIndicator(chatMessages);
        var msg = { from: me, text: txt, ts: Date.now() };
        if (!window.FeltoraAuth || !window.FeltoraAuth.currentUser()) {
          showToast('Sign in to send private messages.');
          return;
        }
        if (!window.FeltoraFirebase) {
          showToast('Private messages are unavailable. Check your connection and try again.');
          return;
        }
        input.value = '';
        sendBtn.disabled = true;
        window.FeltoraFirebase.sendDM(chatView.dataset.friend, msg).then(function() {
          saveMessage(chatView.dataset.friend, msg);
          renderChatMsgs(getMessages(chatView.dataset.friend), chatView.dataset.friend);
          renderMessageInbox();
        }).catch(function(error) {
          input.value = txt;
          console.error('Private message could not be sent:', error);
          showToast(error.message || 'Message could not be sent. Check your connection and try again.');
        }).finally(function() { sendBtn.disabled = false; });
      }
      if (fchatRoomRow) openFChatRoom(fchatRoomRow.dataset.roomId, fchatRoomRow.dataset.roomName);
      if (fchatBack) {
        var rv = document.getElementById('fchat-room-view');
        var rl = document.getElementById('fchat-rooms');
        if (rv) rv.style.display = 'none';
        if (rl) rl.style.display = 'flex';
      }
      if (fchatSend) {
        var inp = document.getElementById('fchat-input');
        var rv = document.getElementById('fchat-room-view');
        if (!inp || !inp.value.trim() || !rv) return;
        var txt2 = inp.value.trim();
        if (isAbusive(txt2)) {
          showToast('That message was blocked because it does not meet our respectful-chat guidelines. Please edit it and try again.');
          inp.focus();
          return;
        }
        var me2 = (window.FeltoraAuth && window.FeltoraAuth.currentUser()) || '';
        if (!me2 || !window.FeltoraAuth.uid()) {
          showToast('Sign in to send messages in FeltoraChat.');
          return;
        }
        if (!window.FeltoraFirebase) {
          showToast('FeltoraChat is unavailable right now. Check your connection and try again.');
          return;
        }
        var msg2 = { from: me2, text: txt2, ts: Date.now() };
        fchatSend.disabled = true;
        window.FeltoraFirebase.sendFChat(rv.dataset.room, msg2).then(function() {
          inp.value = '';
          saveFChatMessage(rv.dataset.room, msg2);
          renderFChatMsgList(getFChatMessages(rv.dataset.room), rv.dataset.room);
          renderFChatRooms();
        }).catch(function(error) {
          console.error('FeltoraChat message could not be sent:', error);
          showToast(error.message || 'Message could not be sent. Check your connection and try again.');
        }).finally(function() {
          fchatSend.disabled = false;
        });
      }
      if (fchatVoice) {
        var rv2 = document.getElementById('fchat-room-view');
        if (!rv2) return;
        if (mediaRecorder && mediaRecorder.state === 'recording') {
          stopVoiceNote();
        } else {
          startVoiceNote({ type: 'fchat', id: rv2.dataset.room });
        }
      }
      if (reportBtn) reportUser(reportBtn.dataset.from, decodeURIComponent(reportBtn.dataset.text));
      if (reactBtn) {
        var msgEl = reactBtn.closest('.fchat-msg, .phone-msg');
        if (msgEl) showReactionPicker(msgEl, reactBtn.dataset.ts, reactBtn.dataset.conv);
      }
    });

    phoneApp.addEventListener('keydown', function(e) {
      if (e.key === 'Escape') {
        e.preventDefault();
        var chatView = document.getElementById('phone-chat-view');
        var fchatRoomView = document.getElementById('fchat-room-view');
        if (chatView && chatView.style.display === 'flex') {
          var chatBack = document.getElementById('phone-chat-back');
          if (chatBack) chatBack.click();
        } else if (fchatRoomView && fchatRoomView.style.display === 'flex') {
          var fchatBack = document.getElementById('fchat-room-back');
          if (fchatBack) fchatBack.click();
        } else {
          var activeView = document.querySelector('.phone-view.active');
          var activeId = activeView ? activeView.id.replace(/^phone-/, '') : 'home';
          if (activeId === 'home') closeGamePhone();
          else phoneNavigateBack('home');
        }
        return;
      }
      if (e.key !== 'Enter') return;
      var ci = document.getElementById('phone-chat-input');
      var fi = document.getElementById('fchat-input');
      var oi = document.getElementById('orion-input');
      if (document.activeElement === ci) { var s = document.getElementById('phone-chat-send'); if (s) s.click(); }
      if (document.activeElement === fi) { var fs = document.getElementById('fchat-send'); if (fs) fs.click(); }
      if (document.activeElement === oi) orionSend();
    });
  }

  // -- Init
  document.addEventListener('DOMContentLoaded', function() {
    initBattery();
    fetchWeather();
    updateStatusBar();
    initGameFAB();
    initCommunityToggle();
    initBrowser();
    initFChatNewGroup();
    initPhonePlayBtn();
    initPhoneApp();
    applyWallpaper(loadWallpaper());
    setOnline();
    setInterval(updateStatusBar, 30000);
    setInterval(fetchWeather, 600000);
    setInterval(setOnline, 60000);
    setInterval(updateUnreadBadges, 10000);
  });

  window.FeltoraPhone = {
    open: openGamePhone,
    openApp: openPhoneApp,
    close: closeGamePhone,
    addFriend: addFriend,
    getFriends: getFriends,
    renderContacts: renderContacts,
    openChat: openPrivateChat,
    showToast: showToast,
    notify: showToast,
    startVoiceNote: startVoiceNote,
    stopVoiceNote: stopVoiceNote
  };
})();
