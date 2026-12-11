// FELTORA Phone System v4
(function() {
  var phoneOpen = false;
  var batteryLevel = 100;
  var batteryCharging = false;
  var weatherData = { temp: '--', desc: 'Loading weather', icon: 'cloud', condition: 'cloudy', place: 'Nairobi, Kenya' };
  var radioPlaying = false;
  var radioAudio = null;
  var currentStation = null;
  var phoneNotificationTimer = null;
  var phoneAppIconElements = {};
  var recentPhoneApps = [];
  var longPressTimer = null;
  var longPressTarget = null;
  var suppressAppClick = null;
  var walletActivityTimer = null;
  var walletActivityLoading = false;
  var communityNotificationLoading = false;
  var communityNotificationPromise = null;

  var KENYA_STATIONS = [
    { name: 'Kameme FM',     freq: '100.9', url: 'https://kamemefm-atunwadigital.streamguys1.com/kamemefm' },
    { name: 'Classic 105',   freq: '105.2', url: 'https://stream.zeno.fm/4d5ydtndnrhvv' },
    { name: 'Nation FM',     freq: '96.3',  url: 'https://stream.radiojar.com/3by7s8eg65quv' },
    { name: 'Radio 47',      freq: '47.0',  url: 'https://streaming.shoutcast.com/radio-47?ver=690109' },
    { name: 'Citizen Radio', freq: '98.4',  url: 'https://stream.zeno.fm/2mv0fmts0x8uv' },
    { name: 'Hot 96',        freq: '96.3',  url: 'https://stream.zeno.fm/f3ut8xqr8rhvv' },
    { name: 'Capital FM',    freq: '98.4',  url: 'https://stream.zeno.fm/tsxbqxqr8rhvv' },
    { name: 'Ghetto Radio',  freq: '89.5',  url: 'https://stream.zeno.fm/4d5ydtndnrhvv' },
    { name: 'Radio Maisha',  freq: '89.9',  url: 'https://stream.zeno.fm/yn65m6r6m18uv' },
    { name: 'Milele FM',     freq: '90.3',  url: 'https://stream.zeno.fm/yn65m6r6m18uv' }
  ];

  var ABUSIVE_PATTERNS = [
    /\b(fuck|shit|bitch|nigga|nigger|cunt|asshole|bastard|whore|slut|faggot|retard)\b/i,
    /\b(kill\s+your?self|kys|go\s+die)\b/i
  ];

  function isAbusive(text) {
    return ABUSIVE_PATTERNS.some(function(p) { return p.test(text); });
  }

  function renderPhoneIcon(name, size) {
    return window.FeltoraIcons ? window.FeltoraIcons.icon(name, { size: size || 18 }) : '';
  }

  function initPhoneIconButtons() {
    document.querySelectorAll('.phone-back-btn, #phone-chat-back').forEach(function(button) {
      button.innerHTML = renderPhoneIcon('back', 16);
      if (!button.hasAttribute('aria-label')) button.setAttribute('aria-label', 'Back');
    });
    document.querySelectorAll('.phone-voice-btn, #fchat-voice-btn').forEach(function(button) {
      button.innerHTML = renderPhoneIcon('mic', 16);
    });
    document.querySelectorAll('[data-chat-emoji-toggle]').forEach(function(button) {
      button.innerHTML = renderPhoneIcon('reaction', 17);
    });
    document.querySelectorAll('[data-chat-attach], #fchat-new-group').forEach(function(button) {
      button.innerHTML = renderPhoneIcon('plus', 17);
    });
    ['phone-chat-send', 'fchat-send'].forEach(function(id) {
      var button = document.getElementById(id);
      if (button) button.innerHTML = renderPhoneIcon('send', 17);
    });
    document.querySelectorAll('[data-wallet-refresh], #activity-refresh').forEach(function(button) {
      button.innerHTML = renderPhoneIcon('refresh', 15);
    });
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
    weatherData = { temp: '--', desc: 'Loading weather', icon: 'cloud', condition: 'cloudy', place: location };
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
        var condition = code === 0 || code === 1 ? 'clear'
          : code === 2 || code === 3 || code === 45 || code === 48 ? 'cloudy'
            : (code >= 71 && code <= 77) || (code >= 85 && code <= 86) ? 'snowy'
              : code >= 95 ? 'stormy'
                : ((code >= 51 && code <= 67) || (code >= 80 && code <= 82)) ? 'rainy' : 'cloudy';
        var icon = condition === 'clear' ? 'sun' : condition === 'stormy' ? 'thunder'
          : condition === 'rainy' ? 'rain' : condition === 'snowy' ? 'snow' : 'cloud';
        var description = condition === 'clear' ? 'Clear skies' : condition === 'stormy' ? 'Thunderstorms'
          : condition === 'rainy' ? 'Rain showers' : condition === 'snowy' ? 'Snow showers' : 'Cloudy skies';
        weatherData = { temp: temp + '°C', desc: description, icon: icon, condition: condition, place: location };
        if (status) status.textContent = 'Live weather via Open-Meteo.';
        updateWeatherWidget();
      }).catch(function(error) {
        weatherData = { temp: '--', desc: 'Weather unavailable', icon: 'cloud', condition: 'cloudy', place: location };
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
    if (el) {
      el.innerHTML = renderPhoneIcon(weatherData.icon, 54)
        + '<strong>' + weatherData.temp + '</strong><small>' + weatherData.desc + '</small>';
    }
    var sky = document.getElementById('phone-weather-sky');
    if (sky) sky.dataset.condition = weatherData.condition;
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
      battEl.textContent = batteryLevel + '%';
    }
    var battery = document.getElementById('phone-battery-level');
    if (battery) battery.setAttribute('width', String(Math.max(1, Math.round(15 * batteryLevel / 100))));
    var batteryWrap = document.getElementById('phone-battery-wrap');
    if (batteryWrap) {
      batteryWrap.classList.toggle('is-charging', batteryCharging);
      batteryWrap.classList.toggle('is-low', batteryLevel <= 20);
      batteryWrap.setAttribute('aria-label', 'Battery ' + batteryLevel + '%' + (batteryCharging ? ', charging' : ''));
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
    var nowPlaying = document.getElementById('radio-now-playing');
    if (nowPlaying) {
      if (currentStation) {
        nowPlaying.textContent = currentStation.freq + ' FM — ' + currentStation.name;
      } else {
        nowPlaying.textContent = 'Tune to a station';
      }
    }
    var playBtn = document.getElementById('radio-play-btn');
    if (playBtn) playBtn.innerHTML = renderPhoneIcon(radioPlaying ? 'stop' : 'play', 14)
      + (radioPlaying ? ' Stop' : ' Play');
    if (statusMessage) {
      var status = document.getElementById('radio-status');
      if (status) status.textContent = statusMessage;
    }
    document.querySelectorAll('.radio-station-btn').forEach(function(btn) {
      var active = !!(radioPlaying && currentStation && btn.dataset.name === currentStation.name);
      btn.classList.toggle('active', active);
    });
    document.querySelectorAll('.phone-radio-art').forEach(function(art) {
      art.classList.toggle('is-playing', radioPlaying);
    });
    document.querySelectorAll('.phone-waveform').forEach(function(wave) {
      wave.classList.toggle('is-animating', radioPlaying);
    });
  }

  function buildRadioList() {
    var list = document.getElementById('radio-stations-list');
    if (!list) return;
    list.innerHTML = KENYA_STATIONS.map(function(s) {
      return '<button class="radio-station-btn" data-name="'+escapePhoneHtml(s.name)+'" data-url="'+escapePhoneHtml(s.url)+'">'
        +'<span class="radio-freq">'+escapePhoneHtml(s.freq)+' FM</span>'
        +'<span class="radio-sname">'+escapePhoneHtml(s.name)+'</span>'
        +'<span class="radio-live-dot"></span>'
        +'</button>';
    }).join('');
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
  var pendingChatAttachment = null;
  var activeChatComposer = '';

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
      return normalizeFriends(profile.friends);
    }
    if (!username) return [];
    var legacy;
    try { legacy = JSON.parse(localStorage.getItem(FRIENDS_KEY) || '[]'); } catch(error) { legacy = []; }
    if (Array.isArray(legacy) && legacy.length) {
      saveFriends(legacy);
      try { localStorage.removeItem(FRIENDS_KEY); } catch(error) { console.error('Old contacts could not be migrated:', error); }
      return normalizeFriends(legacy);
    }
    try {
      var saved = JSON.parse(localStorage.getItem(FRIENDS_KEY + ':' + username) || '[]');
      return normalizeFriends(saved);
    } catch(error) {
      console.error('Saved contacts could not be read:', error);
      return [];
    }
  }
  function normalizeFriends(list) {
    if (!Array.isArray(list)) return [];
    return Array.from(new Set(list.filter(function(name) {
      return typeof name === 'string' && /^[a-z0-9_]{3,18}$/.test(name);
    })));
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
          && (existing.voice || '') === (msg.voice || '')
          && (existing.mediaUrl || '') === (msg.mediaUrl || '');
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
    var content = typeof message.voice === 'string' && message.voice
      ? 'voice:' + message.voice.length + ':' + message.voice.slice(-20)
      : message.mediaUrl ? 'media:' + message.mediaUrl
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
    var voice = typeof message.voice === 'string'
      && /^data:audio\/[a-z0-9.+-]+(?:;[a-z0-9.+_-]+(?:=[a-z0-9.+_-]+)?)*;base64,/i.test(message.voice)
      ? message.voice : '';
    var mediaUrl = typeof message.mediaUrl === 'string'
      && /^https:\/\/firebasestorage\.googleapis\.com\//i.test(message.mediaUrl) ? message.mediaUrl : '';
    var mediaType = mediaUrl && (message.mediaType === 'image' || message.mediaType === 'video')
      ? message.mediaType : '';
    var timestamp = Number(message.ts);
    if (!from || !Number.isFinite(timestamp) || timestamp <= 0 || (!text.trim() && !voice && !mediaType)) return null;
    return {
      from: from.slice(0, 40),
      text: text.slice(0, 500),
      voice: voice,
      mediaUrl: mediaType ? mediaUrl : '',
      mediaType: mediaType,
      mediaName: typeof message.mediaName === 'string' ? message.mediaName.slice(0, 120) : '',
      mediaDuration: Number.isFinite(Number(message.mediaDuration)) ? Number(message.mediaDuration) : 0,
      ts: timestamp
    };
  }

  function normalizeFChatMessages(messages) {
    return (Array.isArray(messages) ? messages : []).map(normalizeFChatMessage).filter(Boolean);
  }

  function escapePhoneHtml(value) {
    return String(value).replace(/[&<>"']/g, function(character) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[character];
    });
  }

  function messageContent(message, textClass) {
    var content = '';
    if (message.voice) {
      content = '<audio class="voice-note-player" src="' + escapePhoneHtml(message.voice)
        + '" controls preload="none"></audio>';
    } else if (message.mediaUrl && /^https:\/\/firebasestorage\.googleapis\.com\//i.test(message.mediaUrl)) {
      if (message.mediaType === 'image') {
        content = '<a class="chat-media-link" href="' + escapePhoneHtml(message.mediaUrl)
          + '" target="_blank" rel="noopener"><img class="chat-media-image" src="'
          + escapePhoneHtml(message.mediaUrl) + '" alt="Shared image" loading="lazy"></a>';
      } else if (message.mediaType === 'video') {
        content = '<video class="chat-media-video" src="' + escapePhoneHtml(message.mediaUrl)
          + '" controls playsinline preload="metadata"></video>';
      }
    }
    if (message.text) {
      content += '<span' + (textClass ? ' class="' + textClass + '"' : '') + '>'
        + escapePhoneHtml(message.text) + '</span>';
    }
    return content;
  }

  function clearPendingChatAttachment() {
    if (pendingChatAttachment && pendingChatAttachment.previewUrl) {
      URL.revokeObjectURL(pendingChatAttachment.previewUrl);
    }
    pendingChatAttachment = null;
    ['phone-chat-attachment-info', 'fchat-attachment-info'].forEach(function(id) {
      var info = document.getElementById(id);
      if (info) {
        info.hidden = true;
        info.replaceChildren();
      }
    });
    ['phone-chat-file', 'fchat-file'].forEach(function(id) {
      var input = document.getElementById(id);
      if (input) input.value = '';
    });
  }

  function setActiveChatComposer(target) {
    if (activeChatComposer !== target) {
      clearPendingChatAttachment();
      activeChatComposer = target;
    }
  }

  function showPendingChatAttachment(target) {
    var info = document.getElementById(target.indexOf('dm:') === 0
      ? 'phone-chat-attachment-info' : 'fchat-attachment-info');
    if (!info || !pendingChatAttachment || pendingChatAttachment.target !== target) return;
    info.replaceChildren();
    var preview;
    if (pendingChatAttachment.type === 'image') {
      preview = document.createElement('img');
      preview.src = pendingChatAttachment.previewUrl;
      preview.alt = 'Image ready to send';
    } else {
      preview = document.createElement('video');
      preview.src = pendingChatAttachment.previewUrl;
      preview.muted = true;
      preview.playsInline = true;
    }
    preview.className = 'chat-attachment-thumb';
    var label = document.createElement('span');
    label.textContent = pendingChatAttachment.file.name
      + (pendingChatAttachment.duration ? ' · ' + pendingChatAttachment.duration + ' sec' : '')
      + (pendingChatAttachment.uploading ? ' · Uploading…' : '');
    var remove = document.createElement('button');
    remove.type = 'button';
    remove.className = 'chat-attachment-remove';
    remove.dataset.chatRemoveAttachment = 'true';
    remove.setAttribute('aria-label', 'Remove attachment');
    remove.textContent = '×';
    info.append(preview, label, remove);
    info.hidden = false;
  }

  function inspectChatAttachment(file) {
    var image = file && /^image\/(jpeg|png|webp)$/.test(file.type);
    var video = file && /^video\/(mp4|webm|quicktime)$/.test(file.type);
    if (!image && !video) return Promise.reject(new Error('Choose a JPG, PNG, WebP, MP4, WebM, or MOV file.'));
    if (file.size > (image ? 5 : 15) * 1024 * 1024) {
      return Promise.reject(new Error(image ? 'Images must be 5 MB or smaller.' : 'Videos must be 15 MB or smaller.'));
    }
    var previewUrl = URL.createObjectURL(file);
    if (!video) {
      return Promise.resolve({ file: file, type: 'image', duration: 0, previewUrl: previewUrl });
    }
    return new Promise(function(resolve, reject) {
      var player = document.createElement('video');
      var metadataTimer = window.setTimeout(function() {
        player.onloadedmetadata = null;
        player.onerror = null;
        player.removeAttribute('src');
        player.load();
        URL.revokeObjectURL(previewUrl);
        reject(new Error('Video details could not be read. Try another clip.'));
      }, 10000);
      player.preload = 'metadata';
      player.onloadedmetadata = function() {
        window.clearTimeout(metadataTimer);
        var duration = player.duration;
        player.onloadedmetadata = null;
        player.onerror = null;
        player.removeAttribute('src');
        player.load();
        if (!Number.isFinite(duration) || duration > 15) {
          URL.revokeObjectURL(previewUrl);
          reject(new Error('Videos must be 15 seconds or shorter.'));
          return;
        }
        resolve({ file: file, type: 'video', duration: Math.ceil(duration), previewUrl: previewUrl });
      };
      player.onerror = function() {
        window.clearTimeout(metadataTimer);
        URL.revokeObjectURL(previewUrl);
        reject(new Error('This video could not be opened. Try another MP4, WebM, or MOV file.'));
      };
      player.src = previewUrl;
    });
  }

  function prepareChatAttachment(message, type, id) {
    var pending = pendingChatAttachment;
    if (!pending || pending.target !== type + ':' + id) return Promise.resolve(message);
    if (pending.uploaded) {
      return Promise.resolve(Object.assign(message, {
        mediaUrl: pending.uploaded.url,
        mediaPath: pending.uploaded.mediaPath,
        mediaType: pending.uploaded.type,
        mediaName: pending.uploaded.name,
        mediaDuration: pending.duration
      }));
    }
    return window.FeltoraFirebase.uploadChatMedia(pending.file, { type: type, id: id }).then(function(uploaded) {
      pending.uploaded = uploaded;
      return Object.assign(message, {
        mediaUrl: uploaded.url,
        mediaPath: uploaded.mediaPath,
        mediaType: uploaded.type,
        mediaName: uploaded.name,
        mediaDuration: pending.duration
      });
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
          && (existing.voice || '') === (msg.voice || '')
          && (existing.mediaUrl || '') === (msg.mediaUrl || '');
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
        { id: 'general', name: 'General', desc: 'Everyone welcome' },
        { id: 'wins',    name: 'Wins',    desc: 'Share your victories' },
        { id: 'trash',   name: 'Trash Talk', desc: 'Keep it fun' }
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
      var preview = last ? last.from + ': ' + (last.voice ? 'Voice note'
        : last.mediaType === 'image' ? 'Photo'
          : last.mediaType === 'video' ? 'Video' : (last.text || '').slice(0, 30))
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
    el.innerHTML = msgs.length ? msgs.map(function(m, index) {
      var mine = m.from === me;
      var sender = escapePhoneHtml(m.from);
      var previous = msgs[index - 1];
      var next = msgs[index + 1];
      var firstInCluster = !previous || previous.from !== m.from || Number(m.ts) - Number(previous.ts) > 300000;
      var lastInCluster = !next || next.from !== m.from || Number(next.ts) - Number(m.ts) > 300000;
      var reportBtn = !mine ? '<button class="fchat-report-btn" data-from="' + sender + '" data-text="' + encodeURIComponent(m.text || '') + '" title="Report" aria-label="Report message">' + renderPhoneIcon('report', 13) + '</button>' : '';
      var reactBtn = '<button class="msg-react-btn" data-ts="' + m.ts + '" data-conv="fchat-' + roomId + '" title="React" aria-label="React to message">' + renderPhoneIcon('reaction', 14) + '</button>';
      var content = messageContent(m, 'fchat-msg-text');
      return '<div class="fchat-msg ' + (mine ? 'mine' : 'theirs') + ' ' + (lastInCluster ? 'cluster-end' : 'cluster-middle') + '" data-ts="' + m.ts + '">'
        + (!mine ? '<div class="fchat-msg-author-row">' + (firstInCluster ? '<span class="fchat-msg-avatar">' + escapePhoneHtml(m.from.slice(0, 1).toUpperCase()) + '</span><span class="fchat-msg-from">' + sender + '</span>' : '') + '</div>' : '')
        + content
        + (lastInCluster ? '<time>' + new Date(m.ts).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'}) + '</time>' : '')
        + reactBtn + reportBtn + '</div>';
    }).join('') : '<div class="chat-first-suggestions"><p>Start the conversation</p>'
      + ['Hey! Want to play a game? 🎱', 'Good luck at the table! 👋', 'What is your favourite cue?'].map(function(text) {
        return '<button type="button" data-chat-suggestion="' + escapePhoneHtml(text) + '" data-chat-kind="fchat">'
          + escapePhoneHtml(text) + '</button>';
      }).join('') + '</div>';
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
    setActiveChatComposer('fchat:' + roomId);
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
    var friends = getFriends().filter(function(name) {
      return typeof name === 'string' && /^[a-z0-9_]{3,18}$/i.test(name);
    }).sort(function(a, b) { return a.localeCompare(b); });
    var index = document.getElementById('phone-contacts-index');
    if (!friends.length) {
      list.innerHTML = '<p style="text-align:center;color:rgba(255,255,255,0.3);font-size:0.68rem;padding:20px 12px;">No contacts yet.<br>Follow players from the community feed.</p>';
      if (index) index.replaceChildren();
      return;
    }
    var u = getUnread();
    var groups = {};
    friends.forEach(function(friend) {
      var letter = friend.charAt(0).toUpperCase();
      if (!/^[A-Z]$/.test(letter)) letter = '#';
      if (!groups[letter]) groups[letter] = [];
      groups[letter].push(friend);
    });
    var letters = Object.keys(groups).sort();
    list.innerHTML = letters.map(function(letter) {
      var rows = groups[letter].map(function(friend) {
        var online = isOnline(friend);
        var unread = u[friend] || 0;
        var safeFriend = escapePhoneHtml(friend);
        var statusDot = '<span class="contact-status-dot ' + (online ? 'online' : 'offline') + '"></span>';
        var unreadBadge = unread > 0 ? '<span class="contact-unread-dot">' + (unread > 9 ? '9+' : unread) + '</span>' : '';
        return '<div class="phone-contact-row" data-friend="' + safeFriend + '">'
          + '<div class="phone-contact-avatar" style="position:relative;">' + escapePhoneHtml(friend.slice(0, 1).toUpperCase()) + statusDot + '</div>'
          + '<div class="phone-contact-info"><strong>' + safeFriend + '</strong><small>' + (online ? 'Online now' : 'FELTORA player') + '</small></div>'
          + '<div class="phone-contact-actions">'
          + '<button class="phone-action-btn phone-call-btn" data-friend="' + safeFriend + '" title="Call" aria-label="Call ' + safeFriend + '">' + renderPhoneIcon('phone', 15) + '</button>'
          + '<button class="phone-action-btn phone-voice-btn" data-friend="' + safeFriend + '" title="Voice note" aria-label="Send a voice note to ' + safeFriend + '">' + renderPhoneIcon('mic', 15) + '</button>'
          + '<button class="phone-action-btn phone-msg-btn" data-friend="' + safeFriend + '" title="Message" aria-label="Message ' + safeFriend + '">' + renderPhoneIcon('message', 15) + '</button>'
          + '</div>' + unreadBadge + '</div>';
      }).join('');
      return '<section class="phone-contact-section" id="phone-contact-section-' + letter + '"><h3>' + letter + '</h3>' + rows + '</section>';
    }).join('');
    if (index) {
      index.innerHTML = letters.map(function(letter) {
        return '<button type="button" data-contact-letter="' + letter + '" aria-label="Jump to ' + letter + ' contacts">' + letter + '</button>';
      }).join('');
    }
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
          ? (thread.message.voice ? 'Voice message'
            : thread.message.mediaType === 'image' ? 'Photo'
              : thread.message.mediaType === 'video' ? 'Video' : thread.message.text || 'Message')
          : thread.indexEntry ? 'Open conversation' : 'Start a conversation';
        var time = document.createElement('small');
        var timestamp = thread.message && thread.message.ts || thread.indexEntry && thread.indexEntry.updatedAt;
        time.textContent = timestamp ? new Date(timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '';
        var avatar = document.createElement('span');
        avatar.className = 'phone-thread-avatar';
        avatar.textContent = thread.friend.slice(0, 1).toUpperCase();
        var copy = document.createElement('span');
        copy.className = 'phone-thread-copy';
        copy.appendChild(title);
        copy.appendChild(preview);
        button.appendChild(avatar);
        button.appendChild(copy);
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
  var activeDMReceiptListener = null;
  var activeDMReceiptState = {};
  var messageInboxRequestId = 0;

  function isLastMessageInCluster(messages, index) {
    var current = messages[index];
    var next = messages[index + 1];
    return !next || next.from !== current.from || Number(next.ts) - Number(current.ts) > 300000;
  }

  function renderChatMsgs(msgs, friendId) {
    var chatMessages = document.getElementById('phone-chat-messages');
    if (!chatMessages) return;
    var me = (window.FeltoraAuth && window.FeltoraAuth.currentUser()) || 'You';
    // deduplicate by messageId then by ts+from+text
    var seen = new Set();
    var deduped = msgs.filter(function(m) {
      var key = m.messageId || (m.ts + '\x1f' + (m.from || '') + '\x1f' + (m.text || '') + '\x1f' + (m.voice ? m.voice.slice(-12) : '') + '\x1f' + (m.mediaUrl || ''));
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
    chatMessages.innerHTML = deduped.length ? deduped.map(function(m, index) {
      var mine = m.from === me;
      var lastInCluster = isLastMessageInCluster(deduped, index);
      var reactBtn = '<button class="msg-react-btn" data-ts="' + m.ts + '" data-conv="dm-' + friendId + '" title="React" aria-label="React to message">' + renderPhoneIcon('reaction', 14) + '</button>';
      var content = messageContent(m, 'phone-msg-bubble');
      var receipt = '';
      if (mine && m.messageId) {
        var recipientReceipts = activeDMReceiptState[m.messageId] || {};
        var read = Object.keys(recipientReceipts).some(function(uid) {
          return uid !== (window.FeltoraAuth && window.FeltoraAuth.uid()) && recipientReceipts[uid] === true;
        });
        receipt = '<span class="phone-msg-receipt' + (read ? ' is-read' : '') + '" aria-label="' + (read ? 'Read' : 'Sent') + '">' + renderPhoneIcon('check2', 13) + '</span>';
      }
      return '<div class="phone-msg ' + (mine ? 'mine' : 'theirs') + ' ' + (lastInCluster ? 'cluster-end' : 'cluster-middle') + '" data-ts="' + m.ts + '">'
        + content
        + (lastInCluster ? '<time>' + new Date(m.ts).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'}) + '</time>' : '')
        + receipt
        + reactBtn + '</div>';
    }).join('') : '<div class="chat-first-suggestions"><p>Start the conversation</p>'
      + ['Hey! Want to play a game? 🎱', 'Good luck at the table! 👋', 'What is your favourite cue?'].map(function(text) {
        return '<button type="button" data-chat-suggestion="' + escapePhoneHtml(text) + '" data-chat-kind="dm">'
          + escapePhoneHtml(text) + '</button>';
      }).join('') + '</div>';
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
    setActiveChatComposer('dm:' + friendId);
    var contacts = document.getElementById('phone-contacts-list');
    var contactsLayout = document.getElementById('phone-contacts-layout');
    var contactsAdd = document.querySelector('#phone-contacts .phone-contacts-add');
    if (contacts) contacts.style.display = 'none';
    if (contactsLayout) contactsLayout.style.display = 'none';
    if (contactsAdd) contactsAdd.style.display = 'none';
    chatView.style.display = 'flex';

    // close previous listener
    if (activeDMListener) { try { activeDMListener.close(); } catch(e) {} activeDMListener = null; }
    if (activeDMReceiptListener) { try { activeDMReceiptListener.close(); } catch(e) {} activeDMReceiptListener = null; }
    activeDMReceiptState = {};

    if (window.FeltoraFirebase) {
      var alertState = { initialized: false, seen: new Set() };
      var receiptErrorShown = false;
      // show localStorage msgs instantly while Firebase loads
      var cached = getMessages(friendId);
      if (cached.length) renderChatMsgs(cached, friendId);
      // then subscribe to Firebase real-time
      activeDMListener = window.FeltoraFirebase.listenDMs(friendId, function(msgs) {
        setChatConnectionStatus('', false);
        announceIncomingMessages(msgs, alertState);
        window.FeltoraFirebase.markDMRead(friendId, msgs).catch(function(error) {
          console.error('Private message read receipts could not be updated:', error);
          if (!receiptErrorShown) {
            receiptErrorShown = true;
            showToast('Read receipts are unavailable until the latest Firebase chat rules are published.');
          }
        });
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
      activeDMReceiptListener = window.FeltoraFirebase.listenDMReceipts(friendId, function(receipts) {
        activeDMReceiptState = receipts || {};
        renderChatMsgs(getMessages(friendId), friendId);
      }, function(error) {
        console.error('Private message read receipts could not load:', error);
        if (!receiptErrorShown) {
          receiptErrorShown = true;
          showToast('Read receipts are unavailable until the latest Firebase chat rules are published.');
        }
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
    var modal = document.getElementById('game-phone-modal');
    var banner = document.getElementById('phone-notification-banner');
    var communityPhoneView = document.getElementById('community-phone-view');
    var phoneVisible = phoneOpen && ((modal && !modal.hidden) || (communityPhoneView && !communityPhoneView.hidden));
    if (phoneVisible && banner) {
      var activeView = document.querySelector('.phone-view.active');
      var appId = activeView ? activeView.id.replace(/^phone-/, '') : 'feltora';
      var appLabels = {
        activity: 'Activity', browser: 'Browser', camera: 'Camera', contacts: 'Contacts',
        feltora: 'FELTORA', feltorachat: 'FeltoraChat', gallery: 'Gallery', messages: 'Messages',
        mpesa: 'Wallet', music: 'Music', notes: 'Notes', orion: 'Orion AI', radio: 'Radio',
        settings: 'Settings', store: 'Store', weather: 'Weather'
      };
      var appIcons = {
        activity: 'bell', browser: 'browser', camera: 'camera', contacts: 'contacts',
        feltora: 'pool', feltorachat: 'chat', gallery: 'gallery', messages: 'message',
        mpesa: 'wallet', music: 'music', notes: 'notes', orion: 'ai', radio: 'radio',
        settings: 'settings', store: 'store', weather: 'weather'
      };
      var title = document.getElementById('phone-notification-title');
      var message = document.getElementById('phone-notification-message');
      var icon = document.getElementById('phone-notification-icon');
      if (title) title.textContent = appLabels[appId] || 'FELTORA';
      if (message) message.textContent = String(msg || '');
      if (icon) icon.innerHTML = renderPhoneIcon(appIcons[appId] || 'bell', 20);
      banner.classList.add('is-visible');
      banner.setAttribute('aria-hidden', 'false');
      window.clearTimeout(phoneNotificationTimer);
      phoneNotificationTimer = window.setTimeout(function() {
        banner.classList.remove('is-visible');
        banner.setAttribute('aria-hidden', 'true');
      }, 3500);
      return;
    }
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
    var sourceBounds = null;
    if (options.source && !options.closing) {
      var sourceArt = options.source.querySelector('.pai-art') || options.source;
      var sourceRect = sourceArt.getBoundingClientRect();
      sourceBounds = { x: sourceRect.left + sourceRect.width / 2, y: sourceRect.top + sourceRect.height / 2, width: sourceRect.width, height: sourceRect.height };
      phoneAppIconElements[id] = options.source;
    }
    if (activeView && activeView.id === 'phone-camera' && id !== 'camera') stopPhoneCamera();
    var activeId = activeView ? activeView.id.replace(/^phone-/, '') : '';
    if (!options.replace && activeId && activeId !== id) phoneViewHistory.push(activeId);
    document.querySelectorAll('.phone-view').forEach(function(v) {
      v.classList.toggle('active', v.id === 'phone-' + id);
    });
    var nextView = document.getElementById('phone-' + id);
    if (options.closing && options.source) {
      var targetArt = options.source.querySelector('.pai-art') || options.source;
      var targetRect = targetArt.getBoundingClientRect();
      sourceBounds = { x: targetRect.left + targetRect.width / 2, y: targetRect.top + targetRect.height / 2, width: targetRect.width, height: targetRect.height };
    }
    if (id !== 'home') {
      recentPhoneApps = [id].concat(recentPhoneApps.filter(function(app) { return app !== id; })).slice(0, 8);
    }
    if (nextView && activeView !== nextView) {
      nextView.classList.remove('phone-view-enter');
      var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (sourceBounds && nextView.animate && !reduceMotion) {
        var viewRect = nextView.getBoundingClientRect();
        var originX = sourceBounds.x - viewRect.left;
        var originY = sourceBounds.y - viewRect.top;
        nextView.animate([
          { opacity: 0.6, transform: 'scale(0.96)', transformOrigin: originX + 'px ' + originY + 'px' },
          { opacity: 1,   transform: 'scale(1)',    transformOrigin: originX + 'px ' + originY + 'px' }
        ], { duration: 220, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'none' });
      } else {
        void nextView.offsetWidth;
        nextView.classList.add('phone-view-enter');
        nextView.addEventListener('animationend', function onEnd() {
          nextView.classList.remove('phone-view-enter');
          nextView.removeEventListener('animationend', onEnd);
        }, { once: true });
        // fallback remove in case animationend doesn't fire
        setTimeout(function() { nextView.classList.remove('phone-view-enter'); }, 350);
      }
    }
    if (id === 'gallery') renderPhoneGallery();
    if (id === 'messages') renderMessageInbox();
    if (id === 'notes') loadPhoneNotes();
    if (id === 'store' && window.FeltoraStore) window.FeltoraStore.render();
    if (id === 'orion') updateOrionLimit();
    if (id === 'radio') buildRadioList();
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
    var activeView = document.querySelector('.phone-view.active');
    var activeId = activeView ? activeView.id.replace(/^phone-/, '') : '';
    var previous = phoneViewHistory.pop();
    if (previous && document.getElementById('phone-' + previous)) {
      phoneShowView(previous, {
        replace: true,
        source: previous === 'home' ? phoneAppIconElements[activeId] : null,
        closing: previous === 'home'
      });
      return true;
    }
    var destination = fallbackId || 'home';
    phoneShowView(destination, {
      replace: true,
      source: destination === 'home' ? phoneAppIconElements[activeId] : null,
      closing: destination === 'home'
    });
    return false;
  }

  function phoneGoHome() {
    var activeView = document.querySelector('.phone-view.active');
    var activeId = activeView ? activeView.id.replace(/^phone-/, '') : '';
    phoneViewHistory = [];
    phoneShowView('home', {
      replace: true,
      source: activeId !== 'home' ? phoneAppIconElements[activeId] : null,
      closing: activeId !== 'home'
    });
  }

  function phoneSwitchRecentApp(direction) {
    var activeView = document.querySelector('.phone-view.active');
    var activeId = activeView ? activeView.id.replace(/^phone-/, '') : '';
    var apps = recentPhoneApps.filter(function(app) {
      return app !== 'home' && document.getElementById('phone-' + app);
    });
    if (apps.length < 2) return;
    var currentIndex = apps.indexOf(activeId);
    if (currentIndex < 0) return;
    var nextIndex = (currentIndex + direction + apps.length) % apps.length;
    phoneShowView(apps[nextIndex], { replace: true });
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
    var refreshButtons = document.querySelectorAll('[data-wallet-refresh]');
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
    refreshButtons.forEach(function(refreshButton) {
      refreshButton.addEventListener('click', function() {
        if (new URLSearchParams(window.location.search).get('wallet') === 'return') {
          verifyWalletReturn();
          return;
        }
        refreshPhoneWallet().catch(function(error) {
          console.error('Wallet could not be refreshed:', error);
        });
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
    var waking = modal.hidden;
    modal.hidden = false;
    phoneOpen = true;
    if (waking) {
      frame.classList.remove('is-waking');
      void frame.offsetWidth;
      frame.classList.add('is-waking');
    }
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
    phoneOpen = false;
    if (frame) frame.classList.remove('is-waking');
    var banner = document.getElementById('phone-notification-banner');
    if (banner) {
      banner.classList.remove('is-visible');
      banner.setAttribute('aria-hidden', 'true');
    }
    window.clearTimeout(phoneNotificationTimer);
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

  function initPhoneGestures() {
    var app = document.getElementById('phone-app');
    var homeBar = document.querySelector('.phone-home-bar');
    var contactIndex = document.getElementById('phone-contacts-index');
    if (contactIndex) {
      var scrubbingContacts = false;
      function jumpToContactLetter(button, behavior) {
        if (!button) return;
        var section = document.getElementById('phone-contact-section-' + button.dataset.contactLetter);
        if (section) section.scrollIntoView({ behavior: behavior, block: 'start' });
      }
      contactIndex.addEventListener('pointerdown', function(event) {
        var button = event.target.closest('[data-contact-letter]');
        if (!button) return;
        scrubbingContacts = true;
        if (contactIndex.setPointerCapture) contactIndex.setPointerCapture(event.pointerId);
        jumpToContactLetter(button, 'auto');
        event.preventDefault();
      });
      contactIndex.addEventListener('pointermove', function(event) {
        if (!scrubbingContacts) return;
        var button = document.elementFromPoint(event.clientX, event.clientY);
        if (button && !contactIndex.contains(button)) return;
        jumpToContactLetter(button && button.closest('[data-contact-letter]'), 'auto');
      });
      ['pointerup', 'pointercancel'].forEach(function(name) {
        contactIndex.addEventListener(name, function() { scrubbingContacts = false; });
      });
    }
    if (app) {
      var dragIcon = null, dragGhost = null, dragOrigin = null, dragEditMode = false;
      var APP_ORDER_KEY = 'feltora-app-order';

      function getActiveGrid() {
        // return the grid on the currently visible page, or first grid as fallback
        var activePage = app.querySelector('.phone-app-page.page-active') ||
                         app.querySelector('.phone-app-page[data-page="0"]');
        return activePage ? activePage.querySelector('.phone-app-grid') : app.querySelector('.phone-app-grid');
      }

      function saveAppOrder() {
        // save per-page orders
        var pages = app.querySelectorAll('.phone-app-page');
        var allOrders = {};
        pages.forEach(function(page) {
          var idx = page.dataset.page;
          allOrders[idx] = Array.from(page.querySelectorAll('.phone-app-icon[data-open]')).map(function(b) { return b.dataset.open; });
        });
        try { localStorage.setItem(APP_ORDER_KEY, JSON.stringify(allOrders)); } catch(e) {}
      }

      function loadAppOrder() {
        var saved;
        try { saved = JSON.parse(localStorage.getItem(APP_ORDER_KEY) || 'null'); } catch(e) { return; }
        // support old flat array format — wipe it so pages render correctly
        if (Array.isArray(saved)) { try { localStorage.removeItem(APP_ORDER_KEY); } catch(e) {} return; }
        if (!saved || typeof saved !== 'object') return;
        var pages = app.querySelectorAll('.phone-app-page');
        pages.forEach(function(page) {
          var idx = page.dataset.page;
          var order = saved[idx];
          if (!Array.isArray(order) || !order.length) return;
          var grid = page.querySelector('.phone-app-grid');
          if (!grid) return;
          var map = {};
          Array.from(grid.querySelectorAll('.phone-app-icon[data-open]')).forEach(function(b) { map[b.dataset.open] = b; });
          var seen = new Set();
          order.forEach(function(id) {
            if (!seen.has(id) && map[id]) { seen.add(id); grid.appendChild(map[id]); }
          });
        });
      }

      function enterEditMode() {
        dragEditMode = true;
        app.querySelectorAll('.phone-app-page .phone-app-icon').forEach(function(b) {
          b.classList.add('is-wiggling');
        });
      }
      function exitEditMode() {
        dragEditMode = false;
        app.querySelectorAll('.phone-app-page .phone-app-icon').forEach(function(b) {
          b.classList.remove('is-wiggling');
        });
        saveAppOrder();
      }

      loadAppOrder();

      app.addEventListener('pointerdown', function(event) {
        var target = event.target.closest('.phone-app-icon');
        if (!target || !event.isPrimary) return;
        var grid = target.closest('.phone-app-grid');
        if (!grid) return; // dock icons not draggable
        window.clearTimeout(longPressTimer);
        longPressTarget = target;
        var _pdX = event.clientX, _pdY = event.clientY;
        app.addEventListener('pointermove', function _cancelOnSwipe(e) {
          if (Math.abs(e.clientX - _pdX) > 8 || Math.abs(e.clientY - _pdY) > 8) {
            window.clearTimeout(longPressTimer);
            longPressTarget = null;
            app.removeEventListener('pointermove', _cancelOnSwipe);
          }
        });
        longPressTimer = window.setTimeout(function() {
          if (!longPressTarget) return;
          enterEditMode();
          dragIcon = longPressTarget;
          dragOrigin = { x: event.clientX, y: event.clientY };
          var rect = dragIcon.getBoundingClientRect();
          dragGhost = dragIcon.cloneNode(true);
          dragGhost.style.cssText = 'position:fixed;left:' + rect.left + 'px;top:' + rect.top + 'px;width:' + rect.width + 'px;height:' + rect.height + 'px;opacity:.75;pointer-events:none;z-index:9999;transition:none;';
          document.body.appendChild(dragGhost);
          dragIcon.style.opacity = '0.3';
          suppressAppClick = { target: dragIcon, expires: Date.now() + 800 };
          app.classList.add('is-dragging');
          if (app.setPointerCapture) app.setPointerCapture(event.pointerId);
        }, 520);
      });

      app.addEventListener('pointermove', function(event) {
        if (!dragIcon || !dragGhost) return;
        event.preventDefault();
        var dx = event.clientX - dragOrigin.x;
        var dy = event.clientY - dragOrigin.y;
        var rect = dragIcon.getBoundingClientRect();
        dragGhost.style.left = (rect.left + dx) + 'px';
        dragGhost.style.top  = (rect.top  + dy) + 'px';
        // find drop target within same page grid only
        dragGhost.style.display = 'none';
        var el = document.elementFromPoint(event.clientX, event.clientY);
        dragGhost.style.display = '';
        var over = el && el.closest('.phone-app-icon[data-open]');
        var grid = dragIcon.closest('.phone-app-grid');
        if (over && over !== dragIcon && grid && grid.contains(over)) {
          var icons = Array.from(grid.querySelectorAll('.phone-app-icon[data-open]'));
          var fromIdx = icons.indexOf(dragIcon);
          var toIdx   = icons.indexOf(over);
          if (fromIdx !== -1 && toIdx !== -1) {
            if (fromIdx < toIdx) grid.insertBefore(dragIcon, over.nextSibling);
            else grid.insertBefore(dragIcon, over);
          }
        }
      }, {passive: false});

      function endDrag() {
        window.clearTimeout(longPressTimer);
        longPressTarget = null;
        if (dragGhost) { dragGhost.remove(); dragGhost = null; }
        if (dragIcon) { dragIcon.style.opacity = ''; dragIcon = null; }
        dragOrigin = null;
        app.classList.remove('is-dragging');
        if (dragEditMode) exitEditMode();
      }

      ['pointerup', 'pointercancel'].forEach(function(name) {
        app.addEventListener(name, function(event) {
          if (!dragIcon) {
            window.clearTimeout(longPressTimer);
            if (longPressTarget) longPressTarget.classList.remove('is-wiggling');
            longPressTarget = null;
            return;
          }
          endDrag();
        });
      });

      // tap anywhere outside icons exits edit mode
      app.addEventListener('click', function(event) {
        if (!dragEditMode) return;
        if (!event.target.closest('.phone-app-icon')) exitEditMode();
      });
    }
    if (!homeBar) return;
    var gestureStart = null;
    var suppressHomeClick = false;
    homeBar.addEventListener('pointerdown', function(event) {
      if (!event.isPrimary) return;
      gestureStart = { x: event.clientX, y: event.clientY, id: event.pointerId };
      if (homeBar.setPointerCapture) homeBar.setPointerCapture(event.pointerId);
    });
    homeBar.addEventListener('pointerup', function(event) {
      if (!gestureStart || gestureStart.id !== event.pointerId) return;
      var deltaX = event.clientX - gestureStart.x;
      var deltaY = event.clientY - gestureStart.y;
      gestureStart = null;
      if (deltaY < -34) {
        phoneGoHome();
      } else if (Math.abs(deltaX) > 42) {
        phoneSwitchRecentApp(deltaX < 0 ? 1 : -1);
      } else {
        return;
      }
      suppressHomeClick = true;
      window.setTimeout(function() { suppressHomeClick = false; }, 500);
      event.preventDefault();
    });
    homeBar.addEventListener('pointercancel', function() { gestureStart = null; });
    homeBar.addEventListener('click', function(event) {
      if (suppressHomeClick) {
        suppressHomeClick = false;
        event.preventDefault();
        return;
      }
      phoneGoHome();
    });
    homeBar.addEventListener('keydown', function(event) {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        phoneGoHome();
      }
    });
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
        var frame = document.getElementById('phone-frame');
        if (frame) {
          frame.classList.remove('is-waking');
          void frame.offsetWidth;
          frame.classList.add('is-waking');
        }
        updateStatusBar(); phoneUpdateProfile(); phoneRenderFeed();
        phoneViewHistory = [];
        updateWeatherWidget(); phoneShowView('home', { replace: true }); buildRadioList();
        renderFChatRooms();
      } else {
        var banner = document.getElementById('phone-notification-banner');
        if (banner) {
          banner.classList.remove('is-visible');
          banner.setAttribute('aria-hidden', 'true');
        }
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
  function startVoiceNote(target) {
    if (!window.FeltoraAuth || !window.FeltoraAuth.uid()) {
      showToast('Sign in to send a voice note.');
      return;
    }
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || typeof MediaRecorder !== 'function') {
      showToast('Voice notes not supported on this browser.'); return;
    }
    var microphoneRequest = navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false }
    }).catch(function(error) {
      if (error && ['OverconstrainedError', 'NotSupportedError', 'TypeError'].indexOf(error.name) !== -1) {
        return navigator.mediaDevices.getUserMedia({ audio: true });
      }
      throw error;
    });
    microphoneRequest.then(function(stream) {
      var chunks = [];
      var mimeType = 'audio/webm';
      if (typeof MediaRecorder.isTypeSupported === 'function') {
        if (MediaRecorder.isTypeSupported('audio/webm;codecs=opus')) mimeType = 'audio/webm;codecs=opus';
        else if (MediaRecorder.isTypeSupported('audio/mp4')) mimeType = 'audio/mp4';
        else if (MediaRecorder.isTypeSupported('audio/ogg;codecs=opus')) mimeType = 'audio/ogg;codecs=opus';
      }
      var recorderOptions = { audioBitsPerSecond: 96000 };
      if (typeof MediaRecorder.isTypeSupported !== 'function' || MediaRecorder.isTypeSupported(mimeType)) {
        recorderOptions.mimeType = mimeType;
      }
      var recorder;
      try {
        recorder = new MediaRecorder(stream, recorderOptions);
      } catch (error) {
        try {
          recorder = new MediaRecorder(stream);
        } catch (fallbackError) {
          stream.getTracks().forEach(function(track) { track.stop(); });
          console.error('Voice recording could not start:', fallbackError);
          showToast('This browser could not start voice recording.');
          return;
        }
      }
      mediaRecorder = recorder;
      recorder.ondataavailable = function(e) { if (e.data.size > 0) chunks.push(e.data); };
      recorder.onstop = function() {
        stream.getTracks().forEach(function(t) { t.stop(); });
        if (mediaRecorder === recorder) mediaRecorder = null;
        var blobType = recorder.mimeType || 'audio/webm';
        var blob = new Blob(chunks, { type: blobType });
        if (blob.size > 512000) { showToast('Voice note is too large to send. Please record a shorter note.'); return; }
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
      recorder.start();
      showToast('Recording directly from your microphone. Tap the mic again to send.');
      setTimeout(function() {
        if (recorder.state === 'recording') recorder.stop();
      }, 30000);
    }).catch(function(error) {
      console.error('Voice note recording could not access the microphone:', error);
      showToast(error && error.name === 'NotAllowedError'
        ? 'Microphone access was denied. Allow microphone access to record.'
        : 'Microphone access is unavailable on this device.');
    });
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
    var syncBtn = document.getElementById('ps-sync-profile');
    if (syncBtn) syncBtn.addEventListener('click', function() {
      var statusEl = document.getElementById('ps-sync-status');
      var auth = window.FeltoraAuth;
      if (!auth || !auth.currentUser()) {
        showToast('Sign in to sync your profile.');
        return;
      }
      if (statusEl) statusEl.textContent = 'Syncing…';
      syncBtn.disabled = true;
      auth.refreshProfile().then(function() {
        phoneUpdateProfile();
        if (statusEl) statusEl.textContent = '✓ Synced';
        showToast('Profile synced from cloud.');
        setTimeout(function() { if (statusEl) statusEl.textContent = '↻ Sync'; }, 3000);
      }).catch(function(err) {
        if (statusEl) statusEl.textContent = '↻ Sync';
        showToast(err.message || 'Sync failed. Check your connection.');
      }).finally(function() {
        syncBtn.disabled = false;
      });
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
  function initStopwatch() {
    var display = document.getElementById('sw-display');
    var startBtn = document.getElementById('sw-start');
    var lapBtn   = document.getElementById('sw-lap');
    var resetBtn = document.getElementById('sw-reset');
    var lapsList = document.getElementById('sw-laps');
    if (!display || !startBtn) return;
    var running = false, startTime = 0, elapsed = 0, rafId = null, lapCount = 0, lastLapElapsed = 0;
    function fmt(ms) {
      var m = Math.floor(ms / 60000);
      var s = Math.floor((ms % 60000) / 1000);
      var cs = Math.floor((ms % 1000) / 10);
      return (m < 10 ? '0' : '') + m + ':' + (s < 10 ? '0' : '') + s + '.' + (cs < 10 ? '0' : '') + cs;
    }
    function tick() {
      elapsed = Date.now() - startTime;
      display.textContent = fmt(elapsed);
      rafId = requestAnimationFrame(tick);
    }
    startBtn.addEventListener('click', function() {
      if (running) {
        running = false;
        cancelAnimationFrame(rafId);
        startBtn.textContent = 'Resume';
        lapBtn.disabled = true;
        resetBtn.disabled = false;
      } else {
        running = true;
        startTime = Date.now() - elapsed;
        tick();
        startBtn.textContent = 'Stop';
        lapBtn.disabled = false;
        resetBtn.disabled = true;
      }
    });
    lapBtn.addEventListener('click', function() {
      if (!running) return;
      lapCount++;
      var lapTime = elapsed - lastLapElapsed;
      lastLapElapsed = elapsed;
      var li = document.createElement('li');
      li.className = 'sw-lap-row';
      li.innerHTML = '<span>Lap ' + lapCount + '</span><span>' + fmt(lapTime) + '</span><span>' + fmt(elapsed) + '</span>';
      lapsList.insertBefore(li, lapsList.firstChild);
    });
    resetBtn.addEventListener('click', function() {
      running = false;
      cancelAnimationFrame(rafId);
      elapsed = 0; lapCount = 0; lastLapElapsed = 0;
      display.textContent = '00:00.00';
      startBtn.textContent = 'Start';
      lapBtn.disabled = true;
      resetBtn.disabled = true;
      lapsList.innerHTML = '';
    });
  }

  function initSnake() {
    var canvas = document.getElementById('snake-canvas');
    var startBtn = document.getElementById('snake-start');
    var stateEl  = document.getElementById('snake-state');
    var scoreLabel = document.getElementById('snake-score-label');
    if (!canvas || !startBtn) return;
    var ctx = canvas.getContext('2d');
    var CELL = 20, COLS = 14, ROWS = 14;
    canvas.width = COLS * CELL; canvas.height = ROWS * CELL;
    var snake, dir, nextDir, food, score, gameLoop, alive;
    function rand(n) { return Math.floor(Math.random() * n); }
    function placeFood() {
      var occupied = new Set(snake.map(function(s) { return s.x + ',' + s.y; }));
      var tries = 0;
      do { food = { x: rand(COLS), y: rand(ROWS) }; tries++; }
      while (occupied.has(food.x + ',' + food.y) && tries < 200);
    }
    function draw() {
      ctx.fillStyle = '#0a1a0a';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      // grid
      ctx.strokeStyle = 'rgba(0,240,100,0.06)';
      ctx.lineWidth = 0.5;
      for (var x = 0; x <= COLS; x++) { ctx.beginPath(); ctx.moveTo(x*CELL,0); ctx.lineTo(x*CELL,canvas.height); ctx.stroke(); }
      for (var y = 0; y <= ROWS; y++) { ctx.beginPath(); ctx.moveTo(0,y*CELL); ctx.lineTo(canvas.width,y*CELL); ctx.stroke(); }
      // food
      ctx.fillStyle = '#ff4444';
      ctx.beginPath();
      ctx.arc(food.x*CELL+CELL/2, food.y*CELL+CELL/2, CELL/2-2, 0, Math.PI*2);
      ctx.fill();
      // snake
      snake.forEach(function(seg, i) {
        var alpha = 0.55 + 0.45 * (i / snake.length);
        ctx.fillStyle = i === snake.length-1 ? '#00f0a8' : 'rgba(0,200,120,' + alpha + ')';
        ctx.beginPath();
        ctx.roundRect(seg.x*CELL+1, seg.y*CELL+1, CELL-2, CELL-2, 4);
        ctx.fill();
      });
    }
    function step() {
      dir = nextDir;
      var head = snake[snake.length - 1];
      var nx = (head.x + dir.x + COLS) % COLS;
      var ny = (head.y + dir.y + ROWS) % ROWS;
      if (snake.some(function(s) { return s.x === nx && s.y === ny; })) {
        alive = false;
        clearInterval(gameLoop);
        stateEl.textContent = 'Game over — Score: ' + score;
        startBtn.textContent = 'Play again';
        startBtn.disabled = false;
        return;
      }
      snake.push({ x: nx, y: ny });
      if (nx === food.x && ny === food.y) {
        score++;
        if (scoreLabel) scoreLabel.textContent = 'Score: ' + score;
        placeFood();
      } else {
        snake.shift();
      }
      draw();
    }
    function startGame() {
      clearInterval(gameLoop);
      snake = [{ x: 6, y: 7 }, { x: 7, y: 7 }];
      dir = { x: 1, y: 0 }; nextDir = { x: 1, y: 0 };
      score = 0; alive = true;
      if (scoreLabel) scoreLabel.textContent = 'Score: 0';
      stateEl.textContent = '';
      startBtn.disabled = true;
      placeFood();
      draw();
      var speed = 160;
      gameLoop = setInterval(step, speed);
    }
    startBtn.addEventListener('click', startGame);
    document.querySelectorAll('.snake-dpad-btn').forEach(function(btn) {
      btn.addEventListener('click', function() {
        var d = btn.dataset.dir;
        if (d === 'up'    && dir.y !== 1)  nextDir = { x: 0, y: -1 };
        if (d === 'down'  && dir.y !== -1) nextDir = { x: 0, y:  1 };
        if (d === 'left'  && dir.x !== 1)  nextDir = { x: -1, y: 0 };
        if (d === 'right' && dir.x !== -1) nextDir = { x:  1, y: 0 };
      });
    });
    // keyboard support
    document.addEventListener('keydown', function(e) {
      var view = document.getElementById('phone-snake');
      if (!view || !view.classList.contains('active')) return;
      if (e.key === 'ArrowUp'    && dir.y !== 1)  nextDir = { x: 0, y: -1 };
      if (e.key === 'ArrowDown'  && dir.y !== -1) nextDir = { x: 0, y:  1 };
      if (e.key === 'ArrowLeft'  && dir.x !== 1)  nextDir = { x: -1, y: 0 };
      if (e.key === 'ArrowRight' && dir.x !== -1) nextDir = { x:  1, y: 0 };
    });
    // swipe support on canvas
    var swipeStart = null;
    canvas.addEventListener('touchstart', function(e) { swipeStart = { x: e.touches[0].clientX, y: e.touches[0].clientY }; }, { passive: true });
    canvas.addEventListener('touchend', function(e) {
      if (!swipeStart) return;
      var dx = e.changedTouches[0].clientX - swipeStart.x;
      var dy = e.changedTouches[0].clientY - swipeStart.y;
      swipeStart = null;
      if (Math.abs(dx) < 10 && Math.abs(dy) < 10) return;
      if (Math.abs(dx) > Math.abs(dy)) {
        if (dx > 0 && dir.x !== -1) nextDir = { x: 1, y: 0 };
        else if (dx < 0 && dir.x !== 1) nextDir = { x: -1, y: 0 };
      } else {
        if (dy > 0 && dir.y !== -1) nextDir = { x: 0, y: 1 };
        else if (dy < 0 && dir.y !== 1) nextDir = { x: 0, y: -1 };
      }
    }, { passive: true });
    // draw idle state
    ctx.fillStyle = '#0a1a0a'; ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = 'rgba(0,240,168,0.18)'; ctx.font = '13px monospace'; ctx.textAlign = 'center';
    ctx.fillText('Tap Start to play', canvas.width/2, canvas.height/2);
  }

  function initMusicApp() {
    var searchInput  = document.getElementById('music-search-input');
    var searchBtn    = document.getElementById('music-search-btn');
    var statusMsg    = document.getElementById('music-status');
    var resultsEl    = document.getElementById('music-results');
    var playerCard   = document.getElementById('music-player-card');
    var albumArt     = document.getElementById('music-album-art');
    var trackName    = document.getElementById('music-track-name');
    var artistName   = document.getElementById('music-artist-name');
    var playPauseBtn = document.getElementById('music-play-pause');
    var prevBtn      = document.getElementById('music-prev');
    var nextBtn      = document.getElementById('music-next');
    var seekBar      = document.getElementById('music-seek');
    var currentTimeEl= document.getElementById('music-current-time');
    if (!searchInput || !searchBtn) return;

    var tracks = [], currentIdx = 0, audio = null, rafSeek = null, initialized = false;

    function fmtTime(s) { var m=Math.floor(s/60); return m+':'+(Math.floor(s%60)<10?'0':'')+Math.floor(s%60); }
    function setStatus(msg) { if (statusMsg) { statusMsg.textContent = msg; statusMsg.hidden = false; } }
    function clearStatus() { if (statusMsg) { statusMsg.textContent = ''; statusMsg.hidden = true; } }
    function stopAudio() { if (audio) { audio.pause(); audio.src=''; audio=null; } cancelAnimationFrame(rafSeek); }

    function updateSeek() {
      if (!audio) return;
      if (seekBar) seekBar.value = audio.currentTime;
      if (currentTimeEl) currentTimeEl.textContent = fmtTime(audio.currentTime);
      rafSeek = requestAnimationFrame(updateSeek);
    }

    function loadTrack(idx) {
      stopAudio();
      var t = tracks[idx]; if (!t) return;
      currentIdx = idx;
      if (albumArt) albumArt.src = t.artworkUrl100.replace('100x100bb','300x300bb');
      if (trackName) trackName.textContent = t.trackName;
      if (artistName) artistName.textContent = t.artistName;
      if (seekBar) { seekBar.value=0; seekBar.max=30; }
      if (currentTimeEl) currentTimeEl.textContent = '0:00';
      var durEl = document.getElementById('music-duration');
      if (durEl) durEl.textContent = '0:30';
      if (playerCard) playerCard.hidden = false;
      if (resultsEl) resultsEl.querySelectorAll('.music-result-row').forEach(function(r,i){ r.classList.toggle('active', i===idx); });
      audio = new Audio(t.previewUrl);
      audio.crossOrigin = 'anonymous';
      audio.addEventListener('ended', function() {
        if (playPauseBtn) playPauseBtn.textContent = '\u25b6';
        cancelAnimationFrame(rafSeek);
        if (currentIdx < tracks.length - 1) loadTrack(currentIdx + 1);
      });
      audio.addEventListener('error', function() {
        setStatus('Preview unavailable. Try another track.');
        if (playPauseBtn) playPauseBtn.textContent = '\u25b6';
      });
      audio.play().then(function() {
        clearStatus();
        if (playPauseBtn) playPauseBtn.textContent = '\u23f8';
        updateSeek();
      }).catch(function() {
        setStatus('Tap \u25b6 to play.');
        if (playPauseBtn) playPauseBtn.textContent = '\u25b6';
      });
    }

    function renderTrackList() {
      if (!resultsEl) return;
      if (!tracks.length) { setStatus('No previews found. Try another search.'); return; }
      clearStatus();
      resultsEl.innerHTML = tracks.map(function(t, i) {
        var dur = '0:30';
        return '<button class="music-result-row" data-idx="'+i+'">'
          +'<img class="music-result-art" src="'+escapePhoneHtml(t.artworkUrl60||t.artworkUrl100)+'" alt="" loading="lazy">'
          +'<div class="music-result-info"><strong>'+escapePhoneHtml(t.trackName)+'</strong>'
          +'<span>'+escapePhoneHtml(t.artistName)+'</span></div>'
          +'<span class="music-result-dur">'+dur+'</span></button>';
      }).join('');
    }

    function fetchTracks(term) {
      var q = (term || 'afrobeats').trim();
      setStatus('Searching\u2026');
      if (resultsEl) resultsEl.innerHTML = '';
      if (playerCard) playerCard.hidden = true;
      stopAudio();
      // JioSaavn public API — full songs 320kbps, free, no key, CORS OK
      // GitHub: sumitkolhe/jiosaavn-api
      fetch('https://jiosaavn-api-privatecvc2.vercel.app/search/songs?query=' + encodeURIComponent(q) + '&page=1&limit=50')
        .then(function(r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
        .then(function(data) {
          var results = (data.data && data.data.results) || [];
          tracks = results.filter(function(t) {
            var urls = t.downloadUrl || [];
            return urls.length > 0;
          }).map(function(t) {
            var urls = t.downloadUrl || [];
            // prefer 320kbps, fallback to highest available
            var best = urls[urls.length - 1] || urls[0];
            var imgs = t.image || [];
            var artSm = imgs[0] && imgs[0].link || '';
            var artLg = imgs[imgs.length - 1] && imgs[imgs.length - 1].link || artSm;
            return {
              trackName: t.name || 'Unknown',
              artistName: t.primaryArtists || '',
              artworkUrl60: artSm,
              artworkUrl100: artLg,
              previewUrl: best.link || '',
              trackTimeMillis: (t.duration || 30) * 1000
            };
          }).filter(function(t) { return t.previewUrl; });
          renderTrackList();
          if (!tracks.length) setStatus('No results found. Try another search.');
        })
        .catch(function(err) {
          // fallback to Deezer if JioSaavn fails
          fetch('https://api.deezer.com/search?q=' + encodeURIComponent(q) + '&limit=50&output=json')
            .then(function(r) { return r.json(); })
            .then(function(data) {
              tracks = (data.data || []).filter(function(t) { return t.preview; }).map(function(t) {
                return {
                  trackName: t.title,
                  artistName: t.artist && t.artist.name || '',
                  artworkUrl60: t.album && t.album.cover_small || '',
                  artworkUrl100: t.album && t.album.cover_medium || '',
                  previewUrl: t.preview,
                  trackTimeMillis: t.duration ? t.duration * 1000 : 30000
                };
              });
              renderTrackList();
            })
            .catch(function() { setStatus('Could not load music. Check your connection.'); });
        });
    }

    function doSearch() { var q=searchInput.value.trim()||'afrobeats'; traceLog('music','Searched: '+q); fetchTracks(q); }

    // trigger fetch every time the view becomes active (not just first time)
    var musicView = document.getElementById('phone-music');
    if (musicView) {
      new MutationObserver(function() {
        if (musicView.classList.contains('active')) {
          if (!initialized) { initialized = true; fetchTracks('afrobeats'); }
        }
      }).observe(musicView, { attributes: true, attributeFilter: ['class'] });
    }

    searchBtn.addEventListener('click', doSearch);
    searchInput.addEventListener('keydown', function(e){ if(e.key==='Enter') doSearch(); });
    if (resultsEl) resultsEl.addEventListener('click', function(e) {
      var row = e.target.closest('.music-result-row');
      if (row) loadTrack(Number(row.dataset.idx));
    });
    if (playPauseBtn) playPauseBtn.addEventListener('click', function() {
      if (!audio) return;
      if (audio.paused) { audio.play(); playPauseBtn.textContent='\u23f8'; updateSeek(); }
      else { audio.pause(); playPauseBtn.textContent='\u25b6'; cancelAnimationFrame(rafSeek); }
    });
    if (prevBtn) prevBtn.addEventListener('click', function(){ if(currentIdx>0) loadTrack(currentIdx-1); });
    if (nextBtn) nextBtn.addEventListener('click', function(){ if(currentIdx<tracks.length-1) loadTrack(currentIdx+1); });
    if (seekBar) seekBar.addEventListener('input', function() {
      if (audio) { audio.currentTime=Number(seekBar.value); if(currentTimeEl) currentTimeEl.textContent=fmtTime(audio.currentTime); }
    });
  }

  function initTrivia() {
    var questionEl  = document.getElementById('trivia-question');
    var answersEl   = document.getElementById('trivia-answers');
    var feedbackEl  = document.getElementById('trivia-feedback');
    var nextBtn     = document.getElementById('trivia-next');
    var scoreHeader = document.getElementById('trivia-score-header');
    var catBtns     = document.querySelectorAll('.trivia-cat-btn');
    if (!questionEl || !nextBtn) return;
    var correct=0, total=0, currentCat='9', loading=false;
    function htmlDecode(str) { var t=document.createElement('textarea'); t.innerHTML=str; return t.value; }
    function shuffle(arr) { for(var i=arr.length-1;i>0;i--){var j=Math.floor(Math.random()*(i+1));var tmp=arr[i];arr[i]=arr[j];arr[j]=tmp;} return arr; }
    function updateScore() { if(scoreHeader) scoreHeader.textContent=correct+' / '+total; }
    function loadQuestion() {
      if (loading) return;
      loading=true; nextBtn.disabled=true; nextBtn.textContent='Loading\u2026';
      if (feedbackEl) feedbackEl.hidden=true;
      answersEl.innerHTML=''; questionEl.textContent='Loading question\u2026';
      fetch('https://opentdb.com/api.php?amount=1&type=multiple&category=' + currentCat)
        .then(function(r) {
          if (!r.ok) throw new Error('HTTP ' + r.status);
          return r.json();
        })
        .then(function(data) {
          loading = false; nextBtn.disabled = false; nextBtn.textContent = 'Next Question';
          // response_code 5 = rate limited, 1 = no results
          if (data.response_code === 5) {
            questionEl.textContent = 'Too many requests \u2014 wait a few seconds and try again.';
            return;
          }
          var q = data.results && data.results[0];
          if (!q) { questionEl.textContent = 'No question returned. Try a different category.'; return; }
          questionEl.textContent = htmlDecode(q.question);
          var answers = shuffle([q.correct_answer].concat(q.incorrect_answers));
          answersEl.innerHTML = answers.map(function(a) {
            return '<button class="trivia-answer-btn" data-correct="' + (a === q.correct_answer ? '1' : '0') + '">' + escapePhoneHtml(htmlDecode(a)) + '</button>';
          }).join('');
          answersEl.querySelectorAll('.trivia-answer-btn').forEach(function(btn) {
            btn.addEventListener('click', function() {
              var ok = btn.dataset.correct === '1';
              total++; if (ok) correct++; updateScore();
              answersEl.querySelectorAll('.trivia-answer-btn').forEach(function(b) {
                b.disabled = true;
                if (b.dataset.correct === '1') b.classList.add('trivia-correct');
                else if (b === btn) b.classList.add('trivia-wrong');
              });
              if (feedbackEl) {
                feedbackEl.textContent = ok ? '\u2705 Correct!' : '\u274c Wrong \u2014 correct answer highlighted.';
                feedbackEl.className = 'trivia-feedback ' + (ok ? 'correct' : 'wrong');
                feedbackEl.hidden = false;
              }
            });
          });
        })
        .catch(function(){ loading=false; nextBtn.disabled=false; nextBtn.textContent='Try Again'; questionEl.textContent='Could not load. Check connection.'; });
    }
    catBtns.forEach(function(btn) {
      btn.addEventListener('click', function() {
        catBtns.forEach(function(b){ b.classList.remove('active'); });
        btn.classList.add('active'); currentCat=btn.dataset.cat;
        correct=0; total=0; updateScore(); loadQuestion();
      });
    });
    nextBtn.addEventListener('click', loadQuestion);
  }

  function initCalculator() {
    var exprEl   = document.getElementById('calc-expr');
    var resultEl = document.getElementById('calc-result');
    if (!resultEl) return;
    var expr='', result='0', justEvaled=false;
    function display() { if(exprEl) exprEl.textContent=expr+result; resultEl.textContent=result; }
    // Safe math parser — no eval/Function needed
    function calcEval(s) {
      s = s.replace(/\u00d7/g,'*').replace(/\u00f7/g,'/').replace(/\s+/g,'');
      function parseExpr(i) {
        var r=parseTerm(i); var v=r[0]; i=r[1];
        while(i<s.length&&(s[i]==='+'||s[i]==='-')){
          var op=s[i++]; r=parseTerm(i); i=r[1];
          v=op==='+'?v+r[0]:v-r[0];
        } return [v,i];
      }
      function parseTerm(i) {
        var r=parseUnary(i); var v=r[0]; i=r[1];
        while(i<s.length&&(s[i]==='*'||s[i]==='/')){ 
          var op=s[i++]; r=parseUnary(i); i=r[1];
          if(op==='/'&&r[0]===0) throw new Error('div0');
          v=op==='*'?v*r[0]:v/r[0];
        } return [v,i];
      }
      function parseUnary(i) {
        if(s[i]==='-'){var r=parseUnary(i+1);return[-r[0],r[1]];}
        if(s[i]==='('){var r2=parseExpr(i+1);if(s[r2[1]]!==')')throw new Error('paren');return[r2[0],r2[1]+1];}
        var j=i; if(s[j]==='+')j++;
        while(j<s.length&&(s[j]==='.'||(s[j]>='0'&&s[j]<='9')))j++;
        if(j===i)throw new Error('token');
        return[parseFloat(s.slice(i,j)),j];
      }
      var res=parseExpr(0);
      if(res[1]!==s.length)throw new Error('syntax');
      return res[0];
    }
    document.querySelectorAll('.calc-btn').forEach(function(btn) {
      btn.addEventListener('click', function() {
        var v=btn.dataset.calc;
        if (v==='AC') { expr=''; result='0'; justEvaled=false; display(); return; }
        if (v==='+/-') { result=result.startsWith('-')?result.slice(1):result==='0'?'0':'-'+result; display(); return; }
        if (v==='%') { var n=parseFloat(result); result=isNaN(n)?'0':String(Math.round(n/100*1e10)/1e10); display(); return; }
        if (v==='=') {
          try {
            var val=calcEval(expr+result);
            result=isFinite(val)?String(Math.round(val*1e10)/1e10):'Error';
          } catch(e){ result='Error'; }
          expr=''; justEvaled=true; display(); return;
        }
        var isOp=['+','-','\u00d7','\u00f7'].includes(v);
        if (justEvaled&&!isOp){ expr=''; result='0'; } justEvaled=false;
        if (isOp){ expr=(expr||result)+v; result='0'; }
        else { result=result==='0'&&v!=='.'?v:result+v; }
        display();
      });
    });
  }

  // ── Crypto Vault (AES-256-GCM, Web Crypto API) ──────────────────
  function initVault() {
    var VAULT_KEY = 'feltora-vault-v2';
    var VAULT_SALT_KEY = 'feltora-vault-salt-v2';
    var sessionKey = null;
    var pinBuffer = '';
    var CAT_ICONS = { note:'note', password:'key', card:'card', id:'id', seed:'seed' };

    function getEl(id) { return document.getElementById(id); }
    function buf2hex(buf) { return Array.from(new Uint8Array(buf)).map(function(b){return b.toString(16).padStart(2,'0');}).join(''); }
    function hex2buf(hex) { var a=new Uint8Array(hex.length/2); for(var i=0;i<a.length;i++) a[i]=parseInt(hex.slice(i*2,i*2+2),16); return a.buffer; }
    function b64(buf) { return btoa(String.fromCharCode.apply(null,new Uint8Array(buf))); }
    function unb64(s) { var b=atob(s),u=new Uint8Array(b.length); for(var i=0;i<b.length;i++) u[i]=b.charCodeAt(i); return u.buffer; }

    async function deriveKey(pin, salt) {
      var enc = new TextEncoder();
      var raw = await crypto.subtle.importKey('raw', enc.encode(pin), 'PBKDF2', false, ['deriveKey']);
      return crypto.subtle.deriveKey(
        { name:'PBKDF2', salt:salt, iterations:310000, hash:'SHA-256' },
        raw, { name:'AES-GCM', length:256 }, false, ['encrypt','decrypt']
      );
    }
    async function encryptNote(plaintext) {
      var iv = crypto.getRandomValues(new Uint8Array(12));
      var ct = await crypto.subtle.encrypt({name:'AES-GCM',iv:iv}, sessionKey, new TextEncoder().encode(plaintext));
      return b64(iv.buffer)+'.'+b64(ct);
    }
    async function decryptNote(ciphertext) {
      var p = ciphertext.split('.'); if(p.length!==2) throw new Error('Bad format');
      return new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:new Uint8Array(unb64(p[0]))}, sessionKey, unb64(p[1])));
    }
    function loadRaw() { try { return JSON.parse(localStorage.getItem(VAULT_KEY)||'[]'); } catch(e) { return []; } }
    function saveRaw(n) { try { localStorage.setItem(VAULT_KEY, JSON.stringify(n)); } catch(e) {} }

    function updatePinDots() {
      var dots = document.querySelectorAll('#vault-pin-dots span');
      dots.forEach(function(d,i){ d.classList.toggle('filled', i < pinBuffer.length); });
    }
    function setLockIndicator(locked) {
      var ind = getEl('vault-lock-indicator');
      if (ind) { ind.textContent = locked ? 'Locked' : 'Unlocked'; ind.classList.toggle('unlocked', !locked); }
    }
    function showError(msg) {
      var e = getEl('vault-lock-error'); if(!e) return;
      e.textContent = msg; e.hidden = false;
      setTimeout(function(){ e.hidden=true; }, 2500);
    }
    function shakeDots() {
      var d = getEl('vault-pin-dots'); if(!d) return;
      d.classList.add('shake');
      setTimeout(function(){ d.classList.remove('shake'); }, 400);
    }
    function showLockScreen() {
      sessionKey = null; pinBuffer = '';
      updatePinDots();
      setLockIndicator(true);
      var label = getEl('vault-pin-label'); if(label) label.textContent = 'Enter PIN';
      var ls=getEl('vault-lock-screen'), ul=getEl('vault-unlocked');
      if(ls) ls.hidden=false; if(ul) ul.hidden=true;
      var ed=getEl('vault-editor'); if(ed) ed.hidden=true;
    }

    async function tryUnlock() {
      if (pinBuffer.length < 4) return;
      var pin = pinBuffer; pinBuffer = ''; updatePinDots();
      try {
        var saltHex = localStorage.getItem(VAULT_SALT_KEY);
        var salt;
        if (!saltHex) {
          salt = crypto.getRandomValues(new Uint8Array(16));
          localStorage.setItem(VAULT_SALT_KEY, buf2hex(salt.buffer));
        } else {
          salt = new Uint8Array(hex2buf(saltHex));
        }
        sessionKey = await deriveKey(pin, salt);
        var raw = loadRaw();
        if (raw.length && raw[0].body) await decryptNote(raw[0].body);
        var ls=getEl('vault-lock-screen'), ul=getEl('vault-unlocked');
        if(ls) ls.hidden=true; if(ul) ul.hidden=false;
        setLockIndicator(false);
        traceLog('vault','Vault unlocked');
        renderNotesList();
      } catch(e) {
        sessionKey = null;
        shakeDots();
        showError('Wrong PIN');
        var label = getEl('vault-pin-label'); if(label) label.textContent = 'Wrong PIN — try again';
      }
    }

    // PIN pad input
    var pinGrid = document.querySelector('.vault-pin-grid');
    if (pinGrid) pinGrid.addEventListener('click', function(e) {
      var key = e.target.closest('.vault-pin-key');
      if (!key) return;
      var k = key.dataset.k;
      if (k === 'del') { pinBuffer = pinBuffer.slice(0,-1); updatePinDots(); return; }
      if (k === '' || k === undefined) return;
      if (pinBuffer.length >= 6) return;
      pinBuffer += k;
      updatePinDots();
      if (pinBuffer.length >= 4) setTimeout(tryUnlock, 120);
    });

    async function renderNotesList() {
      var list = getEl('vault-notes-list'); if(!list) return;
      var raw = loadRaw();
      if (!raw.length) { list.innerHTML='<p class="vault-empty">No secrets yet. Tap + New.</p>'; return; }
      list.innerHTML = '';
      for (var i=0;i<raw.length;i++) {
        var n=raw[i];
        var icon = CAT_ICONS[n.cat||'note']||'note';
        var preview = '';
        if (n.body && sessionKey) {
          try { var plain = await decryptNote(n.body); preview = plain.slice(0,40).replace(/\n/g,' '); } catch(e) {}
        }
        var btn = document.createElement('button');
        btn.className = 'vault-note-row';
        btn.dataset.idx = i;
        btn.innerHTML = '<span class="vault-note-icon vault-cat-'+escapePhoneHtml(icon)+'"></span>'
          +'<span class="vault-note-info"><strong>'+escapePhoneHtml(n.title||'Untitled')+'</strong>'
          +(preview?'<span>'+escapePhoneHtml(preview)+'</span>':'')+'</span>'
          +'<span class="vault-note-date">'+( n.ts ? new Date(n.ts).toLocaleDateString([],{month:'short',day:'numeric'}) : '')+'</span>';
        list.appendChild(btn);
      }
    }

    function openEditor(idx) {
      var ed=getEl('vault-editor'), nl=getEl('vault-notes-list'); if(!ed) return;
      var raw=loadRaw();
      var note = idx>=0 ? raw[idx] : {title:'',body:'',cat:'note',ts:Date.now()};
      ed.dataset.idx = idx;
      var titleEl=getEl('vault-note-title'), bodyEl=getEl('vault-note-body'), catEl=getEl('vault-note-cat');
      var statusEl=getEl('vault-editor-status'); if(statusEl) statusEl.hidden=true;
      if(nl) nl.hidden=true; ed.hidden=false;
      if(catEl) catEl.value = note.cat||'note';
      if(titleEl) titleEl.value = note.title||'';
      if(bodyEl) bodyEl.value = '';
      if(note.body && sessionKey) {
        decryptNote(note.body).then(function(p){ if(bodyEl) bodyEl.value=p; }).catch(function(){
          if(statusEl){statusEl.textContent='Could not decrypt.';statusEl.hidden=false;}
        });
      }
    }
    function closeEditor() {
      var ed=getEl('vault-editor'),nl=getEl('vault-notes-list');
      if(ed) ed.hidden=true; if(nl) nl.hidden=false;
    }

    var lockNowBtn=getEl('vault-lock-now'); if(lockNowBtn) lockNowBtn.addEventListener('click', showLockScreen);
    var newBtn=getEl('vault-new-btn'); if(newBtn) newBtn.addEventListener('click', function(){ openEditor(-1); });
    var notesList=getEl('vault-notes-list');
    if(notesList) notesList.addEventListener('click', function(e){
      var row=e.target.closest('.vault-note-row'); if(row) openEditor(Number(row.dataset.idx));
    });
    var saveBtn=getEl('vault-save-btn');
    if(saveBtn) saveBtn.addEventListener('click', async function(){
      if(!sessionKey) return;
      var ed=getEl('vault-editor');
      var title=(getEl('vault-note-title')||{}).value||'Untitled';
      var body=(getEl('vault-note-body')||{}).value||'';
      var cat=(getEl('vault-note-cat')||{}).value||'note';
      var statusEl=getEl('vault-editor-status');
      try {
        var enc=await encryptNote(body);
        var raw=loadRaw(); var idx=ed?Number(ed.dataset.idx):-1;
        var note={title:title.trim()||'Untitled',body:enc,cat:cat,ts:Date.now()};
        if(idx>=0&&idx<raw.length) raw[idx]=note; else raw.push(note);
        saveRaw(raw); closeEditor(); renderNotesList();
      } catch(e) {
        if(statusEl){statusEl.textContent='Save failed.';statusEl.hidden=false;}
      }
    });
    var deleteBtn=getEl('vault-delete-btn');
    if(deleteBtn) deleteBtn.addEventListener('click', function(){
      var ed=getEl('vault-editor'); var idx=ed?Number(ed.dataset.idx):-1;
      if(idx<0){closeEditor();return;}
      if(!window.confirm('Delete this secret?')) return;
      var raw=loadRaw(); raw.splice(idx,1); saveRaw(raw); closeEditor(); renderNotesList();
    });
    var cancelBtn=getEl('vault-cancel-btn'); if(cancelBtn) cancelBtn.addEventListener('click', closeEditor);

    // Auto-lock 5 min
    var autoLockTimer=null;
    function resetAutoLock(){ clearTimeout(autoLockTimer); if(sessionKey) autoLockTimer=setTimeout(showLockScreen, 300000); }
    var vaultView=document.getElementById('phone-vault');
    if(vaultView) vaultView.addEventListener('pointerdown', resetAutoLock);
  }


  // ── Internet Calls (WebRTC via PeerJS + Firebase signaling) ──────
  var activeCall = null, callPeer = null, callStream = null, callTimer = null, callSeconds = 0;
  var _callPeerUsername = null;
  var incomingCallListener = null;
  var CALLS_PATH_PREFIX = '/calls/';
  var dialToneCtx = null, dialToneInterval = null;
  var remoteAudioEl = null, speakerGain = null, speakerLoud = false;
  var ringCtx = null, ringInterval = null;

  function startDialTone() {
    stopDialTone();
    try {
      dialToneCtx = new (window.AudioContext || window.webkitAudioContext)();
      function ring() {
        if (!dialToneCtx) return;
        var t = dialToneCtx.currentTime;
        [0, 0.6].forEach(function(off) {
          var osc = dialToneCtx.createOscillator();
          var gain = dialToneCtx.createGain();
          osc.frequency.value = 425; osc.type = 'sine';
          gain.gain.setValueAtTime(0, t+off);
          gain.gain.linearRampToValueAtTime(0.2, t+off+0.02);
          gain.gain.setValueAtTime(0.2, t+off+0.38);
          gain.gain.linearRampToValueAtTime(0, t+off+0.4);
          osc.connect(gain); gain.connect(dialToneCtx.destination);
          osc.start(t+off); osc.stop(t+off+0.4);
        });
      }
      ring();
      dialToneInterval = setInterval(ring, 3000);
    } catch(e) {}
  }
  function stopDialTone() {
    clearInterval(dialToneInterval); dialToneInterval = null;
    if (dialToneCtx) { try { dialToneCtx.close(); } catch(e) {} dialToneCtx = null; }
  }

  // Incoming ring tone (higher pitched, faster cadence)
  function startRingTone() {
    stopRingTone();
    try {
      ringCtx = new (window.AudioContext || window.webkitAudioContext)();
      function ring() {
        if (!ringCtx) return;
        var t = ringCtx.currentTime;
        [[0,480],[0.2,620],[0.4,480],[0.6,620]].forEach(function(pair) {
          var osc = ringCtx.createOscillator();
          var gain = ringCtx.createGain();
          osc.frequency.value = pair[1]; osc.type = 'sine';
          gain.gain.setValueAtTime(0, t+pair[0]);
          gain.gain.linearRampToValueAtTime(0.25, t+pair[0]+0.02);
          gain.gain.setValueAtTime(0.25, t+pair[0]+0.14);
          gain.gain.linearRampToValueAtTime(0, t+pair[0]+0.16);
          osc.connect(gain); gain.connect(ringCtx.destination);
          osc.start(t+pair[0]); osc.stop(t+pair[0]+0.16);
        });
      }
      ring();
      ringInterval = setInterval(ring, 2000);
    } catch(e) {}
  }
  function stopRingTone() {
    clearInterval(ringInterval); ringInterval = null;
    if (ringCtx) { try { ringCtx.close(); } catch(e) {} ringCtx = null; }
  }

  var USSD_CODES = {"*100#": "💰 Airtime Balance: KSh 0.00\nExpiry: N/A\n\nDial *544# to check data.", "*544#": "📶 Data Balance: 0 MB\nExpiry: N/A\n\nDial *100# to check airtime.", "*#06#": "📱 IMEI: 359999999999999\n\nThis is your device identifier.", "*#0000#": "⚙️ FELTORA OS v4.0\nBuild: 6443d2a\nKernel: WebKit/537.36", "*#*#4636#*#*": "📊 Phone Info\nSignal: -73 dBm\nNetwork: LTE\nBattery: 100%", "*234#": "📋 My Number: +254 7XX XXX XXX\n\nContact your carrier to confirm.", "*#62#": "📵 Call Forwarding: Not active", "*21#": "📞 Unconditional Forward: Off", "##002#": "✅ All call forwarding cancelled.", "*#21#": "📞 Call Forwarding Status: Inactive", "*3370#": "📶 Enhanced Full Rate: Enabled\nBetter call quality activated.", "*#9090#": "🔧 Diagnostic Mode\nAll systems nominal."};

  function initCalls() {
    function getCallsContactsList() { return document.getElementById('calls-contacts-list'); }
    var contactsList = getCallsContactsList();
    if (!contactsList) return;

    function fmtCallTime(s) { var m=Math.floor(s/60); return m+':'+(s%60<10?'0':'')+s%60; }
    function startCallTimer() {
      callSeconds = 0;
      var timerEl = document.getElementById('calls-timer');
      callTimer = setInterval(function() { callSeconds++; if (timerEl) timerEl.textContent = fmtCallTime(callSeconds); }, 1000);
    }
    function stopCallTimer() { clearInterval(callTimer); callTimer = null; }
    function setCallStatus(msg) { var el = document.getElementById('calls-status'); if (el) el.textContent = msg; }

    function showActiveCall(peerName) {
      var active = document.getElementById('calls-active');
      var nameEl = document.getElementById('calls-peer-name');
      var avatarEl = document.getElementById('calls-peer-avatar');
      if (nameEl) nameEl.textContent = peerName;
      if (avatarEl) avatarEl.textContent = peerName.slice(0,1).toUpperCase();
      if (active) active.hidden = false;
      contactsList.style.display = 'none';
    }

    function hideKeypad() {
      var kp = document.getElementById('calls-keypad');
      if (kp) kp.hidden = true;
      var tog = document.getElementById('calls-keypad-toggle');
      if (tog) tog.classList.remove('active');
    }

    function endCall(reason) {
      stopCallTimer();
      stopDialTone();
      stopRingTone();
      hideKeypad();
      if (activeCall) { try { activeCall.close(); } catch(e){} activeCall = null; }
      if (callStream) { callStream.getTracks().forEach(function(t){t.stop();}); callStream = null; }
      if (callPeer) { try { callPeer.destroy(); } catch(e){} callPeer = null; }
      if (remoteAudioEl) { remoteAudioEl.srcObject = null; remoteAudioEl = null; }
      speakerGain = null; speakerLoud = false; _callPeerUsername = null;
      var muteBtn = document.getElementById('calls-mute');
      var spkBtn  = document.getElementById('calls-speaker');
      if (muteBtn) muteBtn.classList.remove('active');
      if (spkBtn)  spkBtn.classList.remove('active');
      var active = document.getElementById('calls-active');
      if (active) active.hidden = true;
      contactsList.style.display = '';
      if (reason) setCallStatus(reason);
      var me = window.FeltoraAuth && window.FeltoraAuth.currentUser();
      if (me && window.FeltoraFirebase) {
        window.FeltoraFirebase.clearCallSignal(me).catch(function(){});
        // notify the other side so their overlay clears
        if (_callPeerUsername) window.FeltoraFirebase.sendCallSignal(_callPeerUsername, { type:'hangup', from:me, ts:Date.now() }).catch(function(){});
      }
    }

    function hideIncoming() {
      stopRingTone();
      var ov = document.getElementById('incoming-call-overlay');
      if (ov) ov.hidden = true;
    }

    function showIncoming(callerName) {
      var ov = document.getElementById('incoming-call-overlay');
      var nameEl = document.getElementById('incoming-call-name');
      var avatarEl = document.getElementById('incoming-call-avatar');
      if (nameEl) nameEl.textContent = '@' + callerName;
      if (avatarEl) avatarEl.textContent = callerName.slice(0,1).toUpperCase();
      if (ov) ov.hidden = false;
      startRingTone();
    }

    function attachRemoteAudio(stream) {
      try {
        var actx = new (window.AudioContext || window.webkitAudioContext)();
        var src  = actx.createMediaStreamSource(stream);
        var gain = actx.createGain();
        gain.gain.value = speakerLoud ? 2.5 : 1.0;
        src.connect(gain);
        gain.connect(actx.destination);
        speakerGain = gain;
        remoteAudioEl = new Audio();
        remoteAudioEl.srcObject = stream;
        remoteAudioEl.play().catch(function(){});
      } catch(e) {
        remoteAudioEl = new Audio();
        remoteAudioEl.srcObject = stream;
        remoteAudioEl.play().catch(function(){});
      }
    }

    async function getPeerJS() {
      if (window.Peer) return window.Peer;
      return new Promise(function(resolve, reject) {
        var s = document.createElement('script');
        s.src = 'https://unpkg.com/peerjs@1.5.4/dist/peerjs.min.js';
        s.onload = function() { resolve(window.Peer); };
        s.onerror = function() { reject(new Error('PeerJS could not load.')); };
        document.head.appendChild(s);
      });
    }

    async function startCall(friendUsername) {
      var me = window.FeltoraAuth && window.FeltoraAuth.currentUser();
      if (!me) { showToast('Sign in to make calls.'); return; }
      if (!window.FeltoraFirebase) { showToast('Calls are unavailable right now.'); return; }
      try {
        callStream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
      } catch(e) { showToast('Microphone access is required to make calls.'); return; }
      try {
        var Peer = await getPeerJS();
        var peerId = 'feltora-' + me + '-' + Date.now();
        callPeer = new Peer(peerId, { host: '0.peerjs.com', port: 443, path: '/', secure: true, debug: 0 });
        callPeer.on('open', function() {
          _callPeerUsername = friendUsername;
          traceLog('call', 'Called @'+friendUsername);
          window.FeltoraFirebase.sendCallSignal(friendUsername, {
            type: 'incoming', from: me, peerId: peerId, ts: Date.now()
          }).catch(function(){});
          showActiveCall('@' + friendUsername);
          setCallStatus('Ringing\u2026');
          startDialTone();
          // 25s ring then voicemail message
          var ringTimeout = setTimeout(function() {
            if (activeCall) return;
            stopDialTone();
            setCallStatus('Forwarding to voicemail\u2026');
            setTimeout(function() { endCall(''); setCallStatus('Call ended'); }, 3000);
          }, 25000);
          callPeer.on('call', function(call) {
            clearTimeout(ringTimeout);
            activeCall = call;
            call.answer(callStream);
            call.on('stream', function(remoteStream) {
              stopDialTone();
              setCallStatus('Connected');
              startCallTimer();
              attachRemoteAudio(remoteStream);
            });
            call.on('close', function() { endCall('Call ended'); });
            call.on('error', function(e) { endCall(e.message); });
          });
        });
        callPeer.on('error', function(e) { endCall(e.message); showToast('Call failed: ' + (e.message || 'unknown error')); });
      } catch(e) { endCall(e.message); showToast('Call failed: ' + (e.message || 'unknown error')); }
    }

    async function acceptCall(signal) {
      var me = window.FeltoraAuth && window.FeltoraAuth.currentUser();
      if (!me) return;
      hideIncoming();
      try {
        callStream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
      } catch(e) { showToast('Microphone access is required to answer calls.'); return; }
      try {
        var Peer = await getPeerJS();
        var myPeerId = 'feltora-' + me + '-ans-' + Date.now();
        callPeer = new Peer(myPeerId, { host: '0.peerjs.com', port: 443, path: '/', secure: true, debug: 0 });
        callPeer.on('open', function() {
          var call = callPeer.call(signal.peerId, callStream);
          activeCall = call;
          showActiveCall('@' + signal.from);
          setCallStatus('Connecting\u2026');
          call.on('stream', function(remoteStream) {
            setCallStatus('Connected');
            startCallTimer();
            attachRemoteAudio(remoteStream);
          });
          call.on('close', function() { endCall('Call ended'); });
          call.on('error', function(e) { endCall(e.message); });
          window.FeltoraFirebase.clearCallSignal(me).catch(function(){});
        });
        callPeer.on('error', function(e) { endCall(e.message); });
      } catch(e) { endCall(e.message); }
    }

    function renderCallContacts() {
      var list = document.getElementById('calls-contacts-list'); if (!list) return;
      var auth = window.FeltoraAuth;
      if (!auth || !auth.currentUser()) { list.innerHTML='<p class="calls-hint">Sign in to make calls.</p>'; return; }
      var friends = typeof getFriends === 'function' ? getFriends() : [];
      if (!friends.length) { list.innerHTML='<p class="calls-hint">Add contacts first to call them.</p>'; return; }
      list.innerHTML = friends.map(function(f) {
        return '<button class="calls-contact-row" data-call="'+escapePhoneHtml(f)+'">'
          +'<span class="calls-contact-avatar">'+escapePhoneHtml(f.slice(0,1).toUpperCase())+'</span>'
          +'<span class="calls-contact-name">@'+escapePhoneHtml(f)+'</span>'
          +'<span class="calls-call-icon"><svg viewBox="0 0 24 24" fill="currentColor" width="18" height="18"><path d="M6.6 10.8c1.4 2.8 3.8 5.1 6.6 6.6l2.2-2.2c.3-.3.7-.4 1-.2 1.1.4 2.3.6 3.6.6.6 0 1 .4 1 1V20c0 .6-.4 1-1 1-9.4 0-17-7.6-17-17 0-.6.4-1 1-1h3.5c.6 0 1 .4 1 1 0 1.3.2 2.5.6 3.6.1.3 0 .7-.2 1L6.6 10.8z"/></svg></span>'
          +'</button>';
      }).join('');
    }

    contactsList.addEventListener('click', function(e) {
      var row = e.target.closest('.calls-contact-row');
      if (row) startCall(row.dataset.call);
    });

    var endBtn = document.getElementById('calls-end');
    if (endBtn) endBtn.addEventListener('click', function() { endCall('Call ended'); });

    var muteBtn = document.getElementById('calls-mute');
    var muted = false;
    if (muteBtn) muteBtn.addEventListener('click', function() {
      muted = !muted;
      if (callStream) callStream.getAudioTracks().forEach(function(t){ t.enabled = !muted; });
      muteBtn.classList.toggle('active', muted);
    });

    var spkBtn = document.getElementById('calls-speaker');
    if (spkBtn) spkBtn.addEventListener('click', function() {
      speakerLoud = !speakerLoud;
      if (speakerGain) speakerGain.gain.value = speakerLoud ? 2.5 : 1.0;
      spkBtn.classList.toggle('active', speakerLoud);
    });

    var kpToggle = document.getElementById('calls-keypad-toggle');
    if (kpToggle) kpToggle.addEventListener('click', function() {
      var kp = document.getElementById('calls-keypad');
      if (!kp) return;
      var open = kp.hidden;
      kp.hidden = !open;
      kpToggle.classList.toggle('active', open);
    });

    var keypadEl = document.getElementById('calls-keypad');
    if (keypadEl) keypadEl.addEventListener('click', function(e) {
      var key = e.target.closest('.calls-key');
      if (!key) return;
      var k = key.dataset.key;
      var d = document.getElementById('calls-keypad-display');
      if (k === 'del') {
        if (d) d.textContent = (d.textContent || '').slice(0, -1);
        return;
      }
      if (k === 'call') {
        var code = d ? d.textContent.trim() : '';
        if (USSD_CODES[code]) {
          showToast(USSD_CODES[code]);
          if (d) d.textContent = '';
        } else if (code) {
          showToast('Code not recognised: ' + code);
          if (d) d.textContent = '';
        }
        return;
      }
      if (d) d.textContent = (d.textContent || '') + k;
      // auto-trigger USSD on # terminator
      var cur = d ? d.textContent : '';
      if (cur.endsWith('#') && USSD_CODES[cur]) {
        setTimeout(function() {
          showToast(USSD_CODES[cur]);
          if (d) d.textContent = '';
        }, 200);
        return;
      }
      if (activeCall && activeCall.peerConnection) {
        try {
          var sender = activeCall.peerConnection.getSenders().find(function(s){ return s.track && s.track.kind === 'audio'; });
          if (sender && sender.dtmf) sender.dtmf.insertDTMF(k);
        } catch(e) {}
      }
    });

    var acceptBtn = document.getElementById('incoming-accept');
    var rejectBtn = document.getElementById('incoming-reject');
    var pendingSignal = null;
    if (acceptBtn) acceptBtn.addEventListener('click', function() { if (pendingSignal) acceptCall(pendingSignal); pendingSignal = null; });
    if (rejectBtn) rejectBtn.addEventListener('click', function() { hideIncoming(); pendingSignal = null; });

    function startCallListener() {
      var me = window.FeltoraAuth && window.FeltoraAuth.currentUser();
      if (!me || !window.FeltoraFirebase) return;
      if (incomingCallListener) { try { incomingCallListener.close(); } catch(e){} }
      incomingCallListener = window.FeltoraFirebase.listenCallSignal(me, function(data) {
        if (!data) return;
        if (data.type === 'hangup') { hideIncoming(); pendingSignal = null; endCall('Call ended'); return; }
        if (data.type !== 'incoming') return;
        if (Date.now() - data.ts > 60000) return;
        if (activeCall) return;
        pendingSignal = data;
        showIncoming(data.from);
        if (window.FeltoraPhone && window.FeltoraPhone.notify) {
          window.FeltoraPhone.notify('@' + data.from + ' is calling you');
        }
      });
    }

    window._feltoraCallsRender = renderCallContacts;
    window._feltoraCallsListen = startCallListener;
    window._feltoraStartCall = startCall;
  }

  // ── Trace — private activity log ────────────────────────────────
  var TRACE_KEY = 'feltora-trace-v1';
  var TRACE_CAP = 200;
  var TRACE_ICONS = {
    call:'call', message:'message', vault:'vault', game:'game',
    music:'music', radio:'radio', login:'login', search:'search',
    app:'app', wallet:'wallet'
  };

  function traceLog(type, detail) {
    try {
      var entries = JSON.parse(localStorage.getItem(TRACE_KEY) || '[]');
      entries.unshift({ type: type, detail: String(detail||''), ts: Date.now() });
      if (entries.length > TRACE_CAP) entries = entries.slice(0, TRACE_CAP);
      localStorage.setItem(TRACE_KEY, JSON.stringify(entries));
    } catch(e) {}
  }

  function initTrace() {
    var list = document.getElementById('trace-list');
    var summary = document.getElementById('trace-summary');
    var clearBtn = document.getElementById('trace-clear-btn');
    if (!list) return;

    function render() {
      var entries = [];
      try { entries = JSON.parse(localStorage.getItem(TRACE_KEY) || '[]'); } catch(e) {}
      // summary counts
      var counts = {};
      entries.forEach(function(e) { counts[e.type] = (counts[e.type]||0)+1; });
      if (summary) {
        summary.innerHTML = Object.keys(counts).map(function(k) {
          return '<span class="trace-chip"><span class="trace-chip-type">'+escapePhoneHtml(k)+'</span><span class="trace-chip-count">'+counts[k]+'</span></span>';
        }).join('');
      }
      if (!entries.length) {
        list.innerHTML = '<p class="trace-empty">No activity recorded yet.<br>Your actions appear here as you use the app.</p>';
        return;
      }
      var today = new Date().toDateString();
      var yesterday = new Date(Date.now()-86400000).toDateString();
      var lastDate = null;
      list.innerHTML = entries.map(function(e) {
        var d = new Date(e.ts);
        var dateStr = d.toDateString();
        var label = dateStr === today ? 'Today' : dateStr === yesterday ? 'Yesterday' : d.toLocaleDateString([],{month:'short',day:'numeric'});
        var header = '';
        if (label !== lastDate) { lastDate = label; header = '<div class="trace-date-header">'+escapePhoneHtml(label)+'</div>'; }
        var time = d.toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'});
        return header + '<div class="trace-row">'
          +'<span class="trace-dot trace-dot-'+escapePhoneHtml(e.type)+'"></span>'
          +'<span class="trace-row-body"><strong>'+escapePhoneHtml(e.type)+'</strong>'
          +(e.detail ? ' <span>'+escapePhoneHtml(e.detail)+'</span>' : '')+'</span>'
          +'<span class="trace-time">'+time+'</span>'
          +'</div>';
      }).join('');
    }

    if (clearBtn) clearBtn.addEventListener('click', function() {
      if (!window.confirm('Clear your entire activity log?')) return;
      localStorage.removeItem(TRACE_KEY);
      render();
    });

    // render when view opens
    var traceView = document.getElementById('phone-trace');
    if (traceView) {
      new MutationObserver(function() {
        if (traceView.classList.contains('active')) render();
      }).observe(traceView, { attributes: true, attributeFilter: ['class'] });
    }
  }


  function initHomePages() {
    var wrap = document.getElementById('phone-pages-wrap');
    var dots = document.getElementById('phone-page-dots');
    if (!wrap) return;
    var pages = wrap.querySelectorAll('.phone-app-page');
    var total = pages.length;
    var cur = 0;

    function goTo(idx, smooth) {
      idx = Math.max(0, Math.min(total - 1, idx));
      cur = idx;
      wrap.scrollTo({ left: idx * wrap.offsetWidth, behavior: smooth === false ? 'auto' : 'smooth' });
      updateDots(idx);
    }

    function updateDots(idx) {
      pages.forEach(function(p, i) { p.classList.toggle('page-active', i === idx); });
      if (dots) dots.querySelectorAll('.phone-page-dot').forEach(function(d, i) {
        d.classList.toggle('active', i === idx);
      });
    }

    // update dots on scroll (native scroll-snap handles the actual swiping)
    var scrollTimer;
    wrap.addEventListener('scroll', function() {
      clearTimeout(scrollTimer);
      scrollTimer = setTimeout(function() {
        var idx = Math.round(wrap.scrollLeft / Math.max(1, wrap.offsetWidth));
        if (idx !== cur) { cur = idx; updateDots(cur); }
      }, 50);
    }, { passive: true });

    // dot tap
    if (dots) dots.addEventListener('click', function(e) {
      var dot = e.target.closest('.phone-page-dot');
      if (dot) goTo(parseInt(dot.dataset.dot, 10));
    });

    goTo(0, false);
  }

  function initPhoneApp() {
    var phoneApp = document.getElementById('phone-app');
    if (!phoneApp) return;
    function safeInit(fn) { try { fn(); } catch(e) { console.error('Phone init error in '+fn.name+':', e); } }
    safeInit(initWalletApp);
    safeInit(initPhoneNotes);
    safeInit(initPhoneGestures);
    safeInit(initPhoneIconButtons);
    safeInit(initHomePages);
    safeInit(initStopwatch);
    safeInit(initSnake);
    safeInit(initMusicApp);
    safeInit(initTrivia);
    safeInit(initCalculator);
    safeInit(initVault);
    safeInit(initCalls);
    safeInit(initTrace);
    safeInit(initRadar);
    safeInit(initTerminal);
    safeInit(verifyWalletReturn);
    window.addEventListener('feltora:wallet-updated', function(event) {
      handleWalletUpdate(event.detail);
      renderWallet(event.detail);
    });
    window.addEventListener('feltora:auth-changed', function(event) {
      if (event.detail && event.detail.signedIn) {
        pollWalletActivity();
        if (window._feltoraCallsListen) window._feltoraCallsListen();
        return;
      }
      if (activeDMListener) {
        activeDMListener.close();
        activeDMListener = null;
      }
      if (activeDMReceiptListener) {
        activeDMReceiptListener.close();
        activeDMReceiptListener = null;
      }
      activeDMReceiptState = {};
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
    if (window._feltoraCallsListen) window._feltoraCallsListen();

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
      var chatEmojiToggle = e.target.closest('[data-chat-emoji-toggle]');
      var chatEmojiChoice = e.target.closest('.chat-emoji-choice');
      var chatAttach = e.target.closest('[data-chat-attach]');
      var chatRemoveAttachment = e.target.closest('[data-chat-remove-attachment]');
      var chatSuggestion = e.target.closest('[data-chat-suggestion]');
      var contactLetter = e.target.closest('[data-contact-letter]');

      if (icon) {
        if (suppressAppClick && suppressAppClick.target === icon && Date.now() < suppressAppClick.expires) {
          suppressAppClick = null;
          e.preventDefault();
          return;
        }
        var app = icon.dataset.open;
        if (app === 'feltora') { phoneRenderFeed(); phoneUpdateProfile(); }
        if (app === 'contacts') renderContacts();
        if (app === 'feltorachat') renderFChatRooms();
        if (app === 'orion') initOrion();
        if (app === 'settings') { phoneUpdateProfile(); initPhoneSettings(); }
        if (app === 'trivia') {} // initialized at startup
        if (app === 'calculator') {} // initialized at startup
        if (app === 'stopwatch') {} // initialized at startup
        if (app === 'vault') {} // initialized at startup
        if (app === 'calls') { if (window._feltoraCallsRender) window._feltoraCallsRender(); }
        if (app === 'snake') {} // initialized at startup
        if (app === 'radar') {} // initialized at startup
        if (app === 'terminal') {} // initialized at startup
        phoneShowView(app, { source: icon });
        if (app === 'camera') void startPhoneCamera();
      }
      if (phoneNav) phoneShowView(phoneNav.dataset.phoneNav);
      if (back) phoneNavigateBack(back.dataset.back || 'home');
      if (messageThread) {
        phoneShowView('contacts');
        renderContacts();
        renderChat(messageThread.dataset.friend);
      }
      if (cameraStart) void startPhoneCamera();
      if (cameraCapture) capturePhonePhoto();
      if (weatherLocate) fetchLocalWeather();
      if (contactLetter) {
        var targetSection = document.getElementById('phone-contact-section-' + contactLetter.dataset.contactLetter);
        if (targetSection) targetSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
      if (chatAttach) {
        var fileInput = document.getElementById(chatAttach.dataset.chatAttach === 'dm' ? 'phone-chat-file' : 'fchat-file');
        if (fileInput) fileInput.click();
      }
      if (chatRemoveAttachment) clearPendingChatAttachment();
      if (chatEmojiToggle) {
        var pickerId = chatEmojiToggle.dataset.chatEmojiToggle === 'dm' ? 'phone-chat-emoji-picker' : 'fchat-emoji-picker';
        var picker = document.getElementById(pickerId);
        if (picker) picker.hidden = !picker.hidden;
      }
      if (chatEmojiChoice) {
        var emojiPicker = chatEmojiChoice.closest('.chat-emoji-picker');
        var emojiKind = emojiPicker && emojiPicker.dataset.chatKind;
        var emojiInput = document.getElementById(emojiKind === 'dm' ? 'phone-chat-input' : 'fchat-input');
        if (emojiInput) {
          var selectionStart = emojiInput.selectionStart === null ? emojiInput.value.length : emojiInput.selectionStart;
          var selectionEnd = emojiInput.selectionEnd === null ? selectionStart : emojiInput.selectionEnd;
          emojiInput.setRangeText(chatEmojiChoice.textContent, selectionStart, selectionEnd, 'end');
          emojiInput.dispatchEvent(new Event('input', { bubbles: true }));
          emojiInput.focus();
        }
        if (emojiPicker) emojiPicker.hidden = true;
      }
      if (chatSuggestion) {
        var suggestionInput = document.getElementById(chatSuggestion.dataset.chatKind === 'dm' ? 'phone-chat-input' : 'fchat-input');
        if (suggestionInput) {
          suggestionInput.value = chatSuggestion.dataset.chatSuggestion || '';
          suggestionInput.focus();
          suggestionInput.setSelectionRange(suggestionInput.value.length, suggestionInput.value.length);
        }
      }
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
      if (callBtn) {
        var callTarget = callBtn.dataset.friend;
        if (callTarget && window._feltoraStartCall) {
          window._feltoraStartCall(callTarget);
        } else {
          if (window._feltoraCallsRender) window._feltoraCallsRender();
          phoneShowView('calls');
        }
      }
      if (msgBtn) {
        phoneShowView('contacts');
        renderContacts();
        renderChat(msgBtn.dataset.friend);
      }
      if (chatRetry) {
        var retryChat = document.getElementById('phone-chat-view');
        if (retryChat && retryChat.dataset.friend) renderChat(retryChat.dataset.friend, true);
      }
      if (voiceBtn) {
        var activeChat = document.getElementById('phone-chat-view');
        var fid = voiceBtn.dataset.friend || (activeChat && activeChat.dataset.friend);
        if (mediaRecorder && mediaRecorder.state === 'recording') {
          stopVoiceNote();
        } else {
          if (fid) startVoiceNote({ type: 'dm', id: fid });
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
        var cLayout = document.getElementById('phone-contacts-layout');
        var cAdd = document.querySelector('#phone-contacts .phone-contacts-add');
        if (cv) cv.style.display = 'none';
        if (cl) cl.style.display = 'flex';
        if (cLayout) cLayout.style.display = 'flex';
        if (cAdd) cAdd.style.display = '';
        renderContacts();
        phoneNavigateBack('contacts');
      }
      if (sendBtn) {
        var input = document.getElementById('phone-chat-input');
        var chatView = document.getElementById('phone-chat-view');
        if (!input || !chatView) return;
        var friendId = chatView.dataset.friend;
        var txt = input.value.trim();
        var pendingDmAttachment = pendingChatAttachment && pendingChatAttachment.target === 'dm:' + friendId;
        if (!txt && !pendingDmAttachment) return;
        if (txt && isAbusive(txt)) {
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
        if (pendingDmAttachment) {
          pendingDmAttachment.uploading = true;
          showPendingChatAttachment('dm:' + friendId);
        }
        prepareChatAttachment(msg, 'dm', friendId).then(function() {
          return window.FeltoraFirebase.sendDM(friendId, msg);
        }).then(function() {
          if (pendingChatAttachment === pendingDmAttachment) clearPendingChatAttachment();
          saveMessage(friendId, msg);
          renderChatMsgs(getMessages(friendId), friendId);
          renderMessageInbox();
        }).catch(function(error) {
          input.value = txt;
          if (pendingChatAttachment === pendingDmAttachment && pendingDmAttachment) {
            pendingDmAttachment.uploading = false;
            showPendingChatAttachment('dm:' + friendId);
          }
          console.error('Private message could not be sent:', error);
          showToast(error.message || 'Message could not be sent. Check your connection and try again.');
        }).finally(function() {
          if (pendingChatAttachment === pendingDmAttachment && pendingDmAttachment) {
            pendingDmAttachment.uploading = false;
            showPendingChatAttachment('dm:' + friendId);
          }
          sendBtn.disabled = false;
        });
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
        if (!inp || !rv) return;
        var roomId = rv.dataset.room;
        var txt2 = inp.value.trim();
        var pendingFchatAttachment = pendingChatAttachment && pendingChatAttachment.target === 'fchat:' + roomId;
        if (!txt2 && !pendingFchatAttachment) return;
        if (txt2 && isAbusive(txt2)) {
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
        if (pendingFchatAttachment) {
          pendingFchatAttachment.uploading = true;
          showPendingChatAttachment('fchat:' + roomId);
        }
        prepareChatAttachment(msg2, 'fchat', roomId).then(function() {
          return window.FeltoraFirebase.sendFChat(roomId, msg2);
        }).then(function() {
          inp.value = '';
          if (pendingChatAttachment === pendingFchatAttachment) clearPendingChatAttachment();
          saveFChatMessage(roomId, msg2);
          renderFChatMsgList(getFChatMessages(roomId), roomId);
          renderFChatRooms();
        }).catch(function(error) {
          console.error('FeltoraChat message could not be sent:', error);
          showToast(error.message || 'Message could not be sent. Check your connection and try again.');
        }).finally(function() {
          if (pendingChatAttachment === pendingFchatAttachment && pendingFchatAttachment) {
            pendingFchatAttachment.uploading = false;
            showPendingChatAttachment('fchat:' + roomId);
          }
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

    phoneApp.addEventListener('change', function(event) {
      var fileInput = event.target;
      if (!fileInput || (fileInput.id !== 'phone-chat-file' && fileInput.id !== 'fchat-file')) return;
      var file = fileInput.files && fileInput.files[0];
      if (!file) return;
      var kind = fileInput.id === 'phone-chat-file' ? 'dm' : 'fchat';
      var chatView = document.getElementById(kind === 'dm' ? 'phone-chat-view' : 'fchat-room-view');
      var conversationId = kind === 'dm' ? chatView && chatView.dataset.friend : chatView && chatView.dataset.room;
      if (!conversationId || !window.FeltoraAuth || !window.FeltoraAuth.uid()) {
        fileInput.value = '';
        showToast('Sign in and open a chat before attaching media.');
        return;
      }
      var target = kind + ':' + conversationId;
      setActiveChatComposer(target);
      inspectChatAttachment(file).then(function(attachment) {
        clearPendingChatAttachment();
        pendingChatAttachment = Object.assign(attachment, { target: target, uploaded: null, uploading: false });
        showPendingChatAttachment(target);
      }).catch(function(error) {
        fileInput.value = '';
        showToast(error.message || 'This attachment could not be prepared.');
      });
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
    // global hack notification listener — fires even when terminal is closed
    (function listenHackNotifications() {
      var myName = window.FeltoraAuth && window.FeltoraAuth.currentUser();
      if (!myName || !window.FeltoraFirebase || !window.FeltoraFirebase.listen) return;
      var lastSeen = Date.now();
      window.FeltoraFirebase.listen('/notifications/'+myName, function(data) {
        if (!data || !data.ts || data.ts <= lastSeen) return;
        lastSeen = data.ts;
        showToast('🚨 @'+data.from+' hacked you with '+data.tool+'! -'+(data.dmg||0)+' DEF');
      });
    })();
  });

  function initRadar() {
    var fbGet = window.FeltoraFirebase ? function(p) { return window.FeltoraFirebase.get(p); } : null;
    var fbSet = window.FeltoraFirebase ? function(p, d) { return window.FeltoraFirebase.set ? window.FeltoraFirebase.set(p, d) : window.FeltoraFirebase.push(p, d); } : null;
    const view       = document.getElementById('phone-radar');
    const canvas     = document.getElementById('radar-canvas');
    const statusEl   = document.getElementById('radar-status');
    const blipsEl    = document.getElementById('radar-blips');
    const locateBtn  = document.getElementById('radar-locate-btn');
    const sheet      = document.getElementById('radar-action-sheet');
    const sheetName  = document.getElementById('radar-sheet-name');
    const sheetDist  = document.getElementById('radar-sheet-dist');
    const sheetAvatar= document.getElementById('radar-sheet-avatar');
    const closeBtn   = document.getElementById('radar-sheet-close');
    const callBtn    = document.getElementById('radar-action-call');
    const msgBtn     = document.getElementById('radar-action-msg');
    const rideBtn    = document.getElementById('radar-action-ride');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const W = canvas.width, H = canvas.height, CX = W/2, CY = H/2, R = W/2 - 10;
    let angle = 0, animId = null, myPos = null, nearbyUsers = [], selectedUser = null;

    function drawGlobe() {
      ctx.clearRect(0, 0, W, H);
      const bg = ctx.createRadialGradient(CX, CY, 0, CX, CY, R);
      bg.addColorStop(0, '#0a2a1a'); bg.addColorStop(1, '#000');
      ctx.beginPath(); ctx.arc(CX, CY, R, 0, Math.PI*2);
      ctx.fillStyle = bg; ctx.fill();
      ctx.strokeStyle = 'rgba(0,240,100,0.15)'; ctx.lineWidth = 1;
      [R*0.33, R*0.66, R].forEach(r => { ctx.beginPath(); ctx.arc(CX, CY, r, 0, Math.PI*2); ctx.stroke(); });
      ctx.beginPath(); ctx.moveTo(CX-R, CY); ctx.lineTo(CX+R, CY);
      ctx.moveTo(CX, CY-R); ctx.lineTo(CX, CY+R); ctx.stroke();
      ctx.save(); ctx.translate(CX, CY); ctx.rotate(angle);
      const sweep = ctx.createLinearGradient(0, 0, R, 0);
      sweep.addColorStop(0, 'rgba(0,240,100,0.5)'); sweep.addColorStop(1, 'rgba(0,240,100,0)');
      ctx.beginPath(); ctx.moveTo(0,0); ctx.arc(0,0,R,-0.4,0); ctx.closePath();
      ctx.fillStyle = sweep; ctx.fill(); ctx.restore();
      nearbyUsers.forEach(u => {
        if (!u._x) return;
        ctx.beginPath(); ctx.arc(u._x, u._y, 5, 0, Math.PI*2);
        ctx.fillStyle = '#00f064'; ctx.fill();
        ctx.fillStyle = '#fff'; ctx.font = '9px monospace';
        ctx.fillText(u.username.slice(0,8), u._x+7, u._y+4);
      });
      ctx.beginPath(); ctx.arc(CX, CY, 5, 0, Math.PI*2);
      ctx.fillStyle = '#fff'; ctx.fill();
    }

    function animate() { angle += 0.03; drawGlobe(); animId = requestAnimationFrame(animate); }

    function latLngToXY(lat, lng, myLat, myLng) {
      const scale = R / 0.05;
      const dx = (lng - myLng) * scale * Math.cos(myLat * Math.PI/180);
      const dy = -(lat - myLat) * scale;
      const dist = Math.sqrt(dx*dx + dy*dy);
      if (dist > R - 10) { const f=(R-10)/dist; return {x:CX+dx*f, y:CY+dy*f}; }
      return {x: CX+dx, y: CY+dy};
    }

    function haversine(lat1,lng1,lat2,lng2) {
      const Rk=6371, dLat=(lat2-lat1)*Math.PI/180, dLng=(lng2-lng1)*Math.PI/180;
      const a=Math.sin(dLat/2)**2+Math.cos(lat1*Math.PI/180)*Math.cos(lat2*Math.PI/180)*Math.sin(dLng/2)**2;
      return Rk*2*Math.atan2(Math.sqrt(a),Math.sqrt(1-a));
    }

    function renderBlipList() {
      blipsEl.innerHTML = '';
      nearbyUsers.forEach(u => {
        const d = document.createElement('div');
        d.className = 'radar-blip-item';
        d.innerHTML = '<span class="radar-blip-dot"></span><span class="radar-blip-name">'+u.username+'</span><span class="radar-blip-dist">'+(u._km ? u._km.toFixed(1)+'km' : '')+'</span>';
        d.addEventListener('click', () => openSheet(u));
        blipsEl.appendChild(d);
      });
    }

    function openSheet(u) {
      selectedUser = u;
      sheetName.textContent = u.username;
      sheetDist.textContent = u._km ? u._km.toFixed(2)+' km away' : '';
      sheetAvatar.textContent = u.username.slice(0,2).toUpperCase();
      sheet.hidden = false;
    }

    closeBtn.addEventListener('click', () => { sheet.hidden = true; });
    callBtn.addEventListener('click', () => {
      sheet.hidden = true;
      if (selectedUser && window._feltoraStartCall) window._feltoraStartCall(selectedUser.username);
      else if (selectedUser) phoneShowView('phone-calls');
    });
    msgBtn.addEventListener('click', () => {
      sheet.hidden = true;
      if (selectedUser && window.FeltoraPhone) window.FeltoraPhone.openChat(selectedUser.username);
    });
    rideBtn.addEventListener('click', () => {
      if (!selectedUser) return;
      localStorage.setItem('feltora-ride-dest', JSON.stringify({lat:selectedUser.lat,lng:selectedUser.lng,name:selectedUser.username}));
      window.open('uber://?action=setPickup&pickup=my_location&dropoff[latitude]='+selectedUser.lat+'&dropoff[longitude]='+selectedUser.lng+'&dropoff[nickname]='+encodeURIComponent(selectedUser.username), '_blank');
      sheet.hidden = true;
    });

    locateBtn.addEventListener('click', () => {
      if (!navigator.geolocation) { statusEl.textContent = 'Geolocation not supported'; return; }
      statusEl.textContent = 'Locating…';
      navigator.geolocation.getCurrentPosition(function(pos) {
        myPos = {lat: pos.coords.latitude, lng: pos.coords.longitude};
        statusEl.textContent = 'Scanning…';
        var myName = window.FeltoraAuth && window.FeltoraAuth.currentUser ? window.FeltoraAuth.currentUser() : null;
        // write my location to Firebase so others can see me
        if (myName && typeof fbSet === 'function') fbSet('/radar/'+myName, {lat:myPos.lat,lng:myPos.lng,ts:Date.now(),username:myName});
        if (typeof fbGet !== 'function') { statusEl.textContent = 'Firebase unavailable'; return; }
        // scan both /radar (users who located) and /online (all online users with location)
        Promise.all([fbGet('/radar'), fbGet('/shields')]).then(function(results) {
          var data = results[0], shields = results[1];
          nearbyUsers = [];
          if (data) Object.entries(data).forEach(function(entry) {
            var uname = entry[0], udata = entry[1];
            if (uname === myName || !udata || !udata.lat) return;
            if (shields && shields[uname] && shields[uname].ghost) return;
            // stale check — only show users who located in last 10 minutes
            if (udata.ts && (Date.now() - udata.ts) > 600000) return;
            var km = haversine(myPos.lat,myPos.lng,udata.lat,udata.lng);
            if (km > 50) return; // 50km max radius
            var pos2 = latLngToXY(udata.lat,udata.lng,myPos.lat,myPos.lng);
            nearbyUsers.push({username:uname,lat:udata.lat,lng:udata.lng,_km:km,_x:pos2.x,_y:pos2.y});
          });
          nearbyUsers.sort(function(a,b){return a._km-b._km;});
          statusEl.textContent = nearbyUsers.length ? nearbyUsers.length+' player(s) nearby' : 'No players nearby — ask them to hit Locate Me too';
          renderBlipList();
          if (!animId) animate();
        }).catch(function() { statusEl.textContent = 'Scan failed — check connection'; });
      }, function(err) {
        statusEl.textContent = err.code === 1 ? 'Location permission denied — allow in browser settings' : 'Could not get location';
      }, {enableHighAccuracy:true, timeout:10000});
    });

    const obs = new MutationObserver(function() {
      if (!view.hidden && !animId) animate();
      if (view.hidden && animId) { cancelAnimationFrame(animId); animId = null; }
    });
    obs.observe(view, {attributes:true, attributeFilter:['hidden']});
    if (!view.hidden) animate();
  }

  function initTerminal() {
    var fbGet    = window.FeltoraFirebase ? function(p) { return window.FeltoraFirebase.get(p); } : null;
    var fbPush   = window.FeltoraFirebase ? function(p, d) { return window.FeltoraFirebase.push(p, d); } : null;
    var fbListen = window.FeltoraFirebase ? function(p, cb) { return window.FeltoraFirebase.listen(p, cb); } : null;
    var fbSet    = window.FeltoraFirebase && window.FeltoraFirebase.set ? function(p, d) { return window.FeltoraFirebase.set(p, d); } : null;
    function me() { return (window.FeltoraAuth && window.FeltoraAuth.currentUser()) || null; }
    const ATTACKS = {
      ping:       {name:'Ping Flood',  defDmg:5,  xpDrain:0,  xpCost:0,   creditReward:2,  msg:'Flooding target with ICMP packets…'},
      inject:     {name:'SQL Inject',  defDmg:0,  xpDrain:10, xpCost:0,   creditReward:5,  msg:'Injecting malicious queries…'},
      bruteforce: {name:'Brute Force', defDmg:15, xpDrain:0,  xpCost:0,   creditReward:8,  msg:'Cycling through 10M password combos…'},
      ransomware: {name:'Ransomware',  defDmg:0,  xpDrain:0,  xpCost:0,   creditReward:20, cosmetic:true, msg:'Encrypting target cosmetics…'},
      rootkit:    {name:'Rootkit',     defDmg:0,  xpDrain:0,  xpCost:0,   creditReward:6,  spy:true, msg:'Installing persistent rootkit…'},
      ddos:       {name:'DDoS',        defDmg:20, xpDrain:0,  xpCost:0,   creditReward:12, msg:'Launching distributed flood…'}
    };
    const DEFENSES = {
      firewall: {name:'Firewall',    defBonus:5,  xpCost:0},
      proxy:    {name:'Proxy Chain', deflect:0.3, xpCost:0},
      honeypot: {name:'Honeypot',    trap:true,   xpCost:0},
      encrypt:  {name:'Encrypt All', defBonus:10, xpCost:0}
    };
    const FIRMWARE = {
      proxyx:    {name:'ProxyX',      deflect:0.5, creditCost:0,   desc:'Deflects 50% of attacks'},
      vpnshield: {name:'VPN Shield',  defBonus:20, creditCost:0,   desc:'+20 DEF permanently'},
      ghostmode: {name:'Ghost Mode',  ghost:true,  creditCost:0,   desc:'Hides you from Radar'},
      trapwire:  {name:'Trap Wire',   autowire:true,creditCost:0,  desc:'Auto counter-hack on any hit'}
    };

    function loadStats() {
      const u = me() || 'guest';
      const raw = localStorage.getItem('feltora-terminal-v2_'+u);
      return raw ? JSON.parse(raw) : {atk:10,def:10,xp:0,level:1,credits:0,tools:[],upgrades:[],firmware:[],log:[],txLog:[],attackedBy:{}};
    }
    function saveStats(s) {
      const u = me() || 'guest';
      if (!s.txLog) s.txLog = [];
      if (!s.attackedBy) s.attackedBy = {};
      localStorage.setItem('feltora-terminal-v2_'+u, JSON.stringify(s));
      if (u !== 'guest' && typeof fbSet === 'function') {
        fbSet('/player-stats/'+u, {atk:s.atk, def:s.def, xp:s.xp, level:s.level, credits:s.credits, upgrades:s.upgrades, firmware:s.firmware, attackedBy:s.attackedBy});
      }
    }
    // record every XP/credit movement with source
    function addTx(type, amount, source) {
      if (!stats.txLog) stats.txLog = [];
      stats.txLog.unshift({ts:Date.now(), type:type, amount:amount, source:source});
      if (stats.txLog.length > 100) stats.txLog.pop();
    }

    const screen    = document.getElementById('terminal-screen');
    const atkEl     = document.getElementById('term-atk');
    const defEl     = document.getElementById('term-def');
    const xpEl      = document.getElementById('term-xp');
    const credEl    = document.getElementById('term-credits');
    const lvlBadge  = document.getElementById('terminal-level-badge');
    const logList   = document.getElementById('term-log-list');
    const targetsEl = document.getElementById('term-targets');
    if (!screen) return;

    let stats = loadStats();
    // migrate old saves missing firmware/credits
    if (!stats.firmware) stats.firmware = [];
    if (!stats.credits) stats.credits = 0;
    let selectedTool = 'ping';

    function refreshUI() {
      atkEl.textContent  = stats.atk;
      defEl.textContent  = stats.def;
      xpEl.textContent   = stats.xp;
      credEl.textContent = stats.credits;
      lvlBadge.textContent = 'LVL '+stats.level;
    }

    function print(msg, cls) {
      const line = document.createElement('div');
      line.className = 'term-line'+(cls ? ' '+cls : '');
      line.textContent = '> '+msg;
      screen.appendChild(line);
      screen.scrollTop = screen.scrollHeight;
    }

    function addLog(entry) {
      stats.log.unshift({ts:Date.now(), msg:entry});
      if (stats.log.length > 50) stats.log.pop();
      saveStats(stats);
      renderLog();
    }

    function renderLog() {
      if (!logList) return;
      logList.innerHTML = '';
      // merge hack log + tx log sorted by time
      var all = (stats.log || []).map(function(e) { return {ts:e.ts, text:e.msg, kind:'hack'}; })
        .concat((stats.txLog || []).map(function(e) {
          var sign = e.amount > 0 ? '+' : '';
          var label = e.type === 'xp' ? 'XP' : 'Credits';
          return {ts:e.ts, text:sign+e.amount+' '+label+' ← '+e.source, kind: e.amount < 0 ? 'loss' : 'gain'};
        }))
        .sort(function(a,b) { return b.ts - a.ts; })
        .slice(0, 80);
      all.forEach(function(e) {
        const d = document.createElement('div');
        d.className = 'term-log-entry term-log-'+e.kind;
        d.textContent = new Date(e.ts).toLocaleTimeString()+' — '+e.text;
        logList.appendChild(d);
      });
    }

    // DEF-based block chance: 0 DEF = 0%, 100 DEF = 60% cap
    function blockChance() {
      let def = stats.def;
      if (stats.upgrades.includes('firewall')) def += 5;
      if (stats.upgrades.includes('encrypt'))  def += 10;
      if (stats.firmware.includes('vpnshield')) def += 20;
      return Math.min(0.6, def / 200);
    }

    function deflectChance() {
      let d = 0;
      if (stats.upgrades.includes('proxy'))    d += 0.3;
      if (stats.firmware.includes('proxyx'))   d += 0.5;
      return Math.min(0.85, d);
    }

    function loadTargets() {
      const myName = me();
      targetsEl.innerHTML = '<span class="term-hint">Scanning…</span>';
      if (!window.FeltoraFirebase) { targetsEl.innerHTML = '<span class="term-hint">Firebase unavailable</span>'; return Promise.resolve(); }
      return window.FeltoraFirebase.get('/online').then(function(data) {
        targetsEl.innerHTML = '';
        if (!data) { targetsEl.innerHTML = '<span class="term-hint">No other targets online</span>'; return; }
        var now = Date.now();
        var online = Object.keys(data).filter(function(u) {
          if (u === myName) return false;
          var d = data[u];
          if (typeof d === 'object') return d.online !== false && (now - (d.ts||0)) < 300000;
          return !!d;
        });
        if (!online.length) { targetsEl.innerHTML = '<span class="term-hint">No other targets online</span>'; return; }
        online.forEach(function(uname) {
          var btn = document.createElement('button');
          btn.className = 'term-target-btn';
          btn.innerHTML = '<span class="term-target-name">'+uname+'</span><span class="term-target-launch">Launch</span>';
          btn.addEventListener('click', function() { launchAttack(uname); });
          targetsEl.appendChild(btn);
        });
      }).catch(function() { targetsEl.innerHTML = '<span class="term-hint">Could not load targets</span>'; });
    }

    // track pending attack timeouts so live result can cancel them
    var _pendingAttacks = {};

    function launchAttack(target) {
      const atk = ATTACKS[selectedTool];
      if (!atk) return;
      const myName = me();
      if (!myName) { print('Sign in to attack.', 'term-err'); return; }
      const attackId = Date.now();
      print(atk.msg, 'term-info');
      print('Attack packet sent to '+target+'. Waiting for result…', 'term-info');
      addLog('Attacked '+target+' with '+atk.name);
      if (typeof fbPush === 'function') fbPush('/hacks/'+target, {from:myName, tool:selectedTool, ts:attackId, id:attackId});
      // real Firebase effects
      if (selectedTool === 'ddos' && typeof fbSet === 'function') {
        // write a ddos debuff that expires in 60s, don't corrupt their online status permanently
        fbSet('/debuffs/'+target, {ddos:true, until:Date.now()+60000, from:myName});
        print('DDoS: '+target+' flooded — disrupted for 60s.', 'term-ok');
      }
      if (selectedTool === 'ransomware' && typeof fbSet === 'function') {
        fbSet('/debuffs/'+target, {ransomware:true, until:Date.now()+60000, from:myName});
        print('Ransomware deployed — '+target+'\'s phone locked for 60s.', 'term-ok');
      }
      if (selectedTool === 'rootkit' && typeof fbGet === 'function') {
        fbGet('/player-stats/'+target).then(function(d) {
          if (d) print('Rootkit: '+target+' — LVL '+d.level+' | DEF '+d.def+' | Credits '+d.credits, 'term-ok');
        });
      }
      // auto-resolve after 5s only if live result hasn't come back
      _pendingAttacks[attackId] = setTimeout(function() {
        delete _pendingAttacks[attackId];
        applyHitReward(target, atk);
        if (selectedTool === 'inject' && typeof fbGet === 'function') {
          fbGet('/player-stats/'+target).then(function(d) {
            if (!d) return;
            const steal = Math.min(5, d.credits||0);
            if (steal > 0 && typeof fbSet === 'function') {
              fbSet('/player-stats/'+target+'/credits', (d.credits||0) - steal);
              stats.credits += steal;
              addTx('credits', steal, 'SQL Inject on @'+target);
              saveStats(stats); refreshUI();
              print('SQL Inject: stole '+steal+' credits from '+target+'!', 'term-ok');
            }
          });
        }
      }, 5000);
    }

    function applyHitReward(target, atk) {
      const prevLevel = stats.level;
      const xpEarned = Math.max(10, (atk.defDmg||0) + (atk.xpDrain||0));
      stats.xp += xpEarned;
      stats.credits += atk.creditReward || 2;
      stats.level = Math.floor(stats.xp / 100) + 1;
      addTx('xp', xpEarned, 'hacked @'+target);
      addTx('credits', atk.creditReward||2, 'hacked @'+target);
      saveStats(stats); refreshUI();
      print('HIT CONFIRMED on '+target+'! +'+xpEarned+' XP, +'+(atk.creditReward||2)+' Credits', 'term-ok');
      if (stats.level > prevLevel) {
        print('⚡ LEVEL UP! You are now LVL '+stats.level, 'term-ok');
        showToast('⚡ Level up! You reached LVL '+stats.level);
      }
      showBragBtn(target, atk.name, xpEarned, atk.creditReward||2);
    }

    function showBragBtn(target, toolName, xpEarned, creditsEarned) {
      const existing = document.getElementById('term-brag-btn');
      if (existing) existing.remove();
      const btn = document.createElement('button');
      btn.id = 'term-brag-btn';
      btn.className = 'term-brag-btn';
      btn.textContent = '📢 Post Hack';
      btn.addEventListener('click', function() {
        btn.disabled = true;
        btn.textContent = 'Posting…';
        const body = '🔓 Just hacked @'+target+' with '+toolName+'! +'+xpEarned+' XP, +'+creditsEarned+' Credits earned. Try me. #FELTORA #hacked';
        if (window.FeltoraCommunity && window.FeltoraCommunity.post) {
          window.FeltoraCommunity.post(body, 'win').then(function() {
            btn.textContent = '✅ Posted!';
            print('Hack posted to the feed — everyone can see it.', 'term-ok');
            setTimeout(function() { btn.remove(); }, 3000);
          }).catch(function(e) {
            btn.disabled = false;
            btn.textContent = '📢 Post Hack';
            print('Post failed: '+(e && e.message || e), 'term-err');
          });
        } else {
          btn.textContent = '❌ Feed unavailable';
        }
      });
      screen.appendChild(btn);
      screen.scrollTop = screen.scrollHeight;
    }

    function showExposeBtn(attacker, toolName, timesHit, dmg, xpDrain) {
      const existing = document.getElementById('term-expose-btn');
      if (existing) existing.remove();
      const btn = document.createElement('button');
      btn.id = 'term-expose-btn';
      btn.className = 'term-brag-btn term-expose-btn';
      if (timesHit > 1) {
        // same tool used again — dump move, expose them
        btn.textContent = '💩 Expose Dump Move';
        btn.addEventListener('click', function() {
          btn.disabled = true;
          btn.textContent = 'Posting…';
          const body = '💩 @'+attacker+' tried '+toolName+' on me AGAIN (x'+timesHit+'). My system already adapted. Rookie move. #FELTORA #exposed #dumpHacker';
          if (window.FeltoraCommunity && window.FeltoraCommunity.post) {
            window.FeltoraCommunity.post(body, 'chat').then(function() {
              btn.textContent = '✅ Exposed!';
              print('Dump move exposed on the feed. Everyone knows.', 'term-ok');
              setTimeout(function() { btn.remove(); }, 3000);
            }).catch(function(e) {
              btn.disabled = false; btn.textContent = '💩 Expose Dump Move';
              print('Post failed: '+(e && e.message || e), 'term-err');
            });
          } else { btn.textContent = '❌ Feed unavailable'; }
        });
      } else {
        // first hit — post recovery challenge
        btn.textContent = '🛡️ Post Recovery';
        btn.addEventListener('click', function() {
          btn.disabled = true;
          btn.textContent = 'Posting…';
          var lossText = (dmg > 0 ? '-'+dmg+' DEF' : '') + (xpDrain > 0 ? (dmg > 0 ? ', ' : '')+'-'+xpDrain+' XP stolen' : '');
          const body = '🛡️ Just got hit by @'+attacker+' using '+toolName+(lossText?' ('+lossText+')':'')+'. Patching up and coming back stronger. Watch your back. #FELTORA #recovery';
          if (window.FeltoraCommunity && window.FeltoraCommunity.post) {
            window.FeltoraCommunity.post(body, 'chat').then(function() {
              btn.textContent = '✅ Posted!';
              print('Recovery post up. Community sees your grind.', 'term-ok');
              setTimeout(function() { btn.remove(); }, 3000);
            }).catch(function(e) {
              btn.disabled = false; btn.textContent = '🛡️ Post Recovery';
              print('Post failed: '+(e && e.message || e), 'term-err');
            });
          } else { btn.textContent = '❌ Feed unavailable'; }
        });
      }
      screen.appendChild(btn);
      screen.scrollTop = screen.scrollHeight;
    }
    function listenIncoming() {
      const myName = me();
      if (!myName || typeof fbListen !== 'function') return;
      // close any existing listeners before opening new ones — prevents duplicate firing
      _hackListeners.forEach(function(es) { try { es.close(); } catch(e) {} });
      _hackListeners = [];

      var _seenHackKeys = new Set();
      var es1 = fbListen('/hacks/'+myName, function(snap) {
        if (!snap) return;
        const entries = Object.entries(snap);
        // only process keys we haven't seen before
        const newEntries = entries.filter(function(e) { return !_seenHackKeys.has(e[0]); });
        newEntries.forEach(function(e) { _seenHackKeys.add(e[0]); });
        if (!newEntries.length) return;
        const latest = newEntries[newEntries.length-1][1];
        if (!latest || Date.now()-latest.ts > 10000) return;
        const atk = ATTACKS[latest.tool] || {name:latest.tool, defDmg:5, creditReward:2};

        // track how many times this tool was used on us
        if (!stats.attackedBy) stats.attackedBy = {};
        var toolKey = latest.from+'_'+latest.tool;
        var timesHit = (stats.attackedBy[toolKey] || 0) + 1;
        stats.attackedBy[toolKey] = timesHit;

        // if same tool used before, auto-boost DEF against it (account learns)
        var adaptBonus = 0;
        if (timesHit > 1) {
          adaptBonus = Math.min(10, timesHit * 3);
          stats.def += adaptBonus;
          print('ADAPTIVE DEFENSE: your system learned '+atk.name+' pattern. +'+adaptBonus+' DEF auto-applied.', 'term-ok');
        }

        traceLog('hack', latest.from+' tried '+atk.name+' on you');
        const blocked  = Math.random() < blockChance();
        const deflected = !blocked && Math.random() < deflectChance();

        if (blocked) {
          print('BLOCKED: '+latest.from+' tried '+atk.name+' — your defenses held!', 'term-ok');
          addLog('Blocked '+latest.from+'\'s '+atk.name);
          showToast('@'+latest.from+' tried to hack you — BLOCKED');
          // tell attacker they were blocked
          if (typeof fbPush === 'function') fbPush('/hack-results/'+latest.from, {from:myName, result:'blocked', tool:latest.tool, ts:Date.now()});
        } else if (deflected) {
          print('DEFLECTED: '+latest.from+'\'s '+atk.name+' bounced off your proxy!', 'term-ok');
          addLog('Deflected '+latest.from+'\'s '+atk.name);
          showToast('@'+latest.from+' tried to hack you — DEFLECTED');
          if (typeof fbPush === 'function') fbPush('/hack-results/'+latest.from, {from:myName, result:'deflected', tool:latest.tool, ts:Date.now()});
        } else {
          let dmg = atk.defDmg || 0;
          stats.def = Math.max(0, stats.def - dmg);
          if (atk.xpDrain) {
            stats.xp = Math.max(0, stats.xp - atk.xpDrain);
            addTx('xp', -atk.xpDrain, '@'+latest.from+' used '+atk.name);
          }
          saveStats(stats); refreshUI();
          print('HIT: '+latest.from+' used '+atk.name+' on you! -'+dmg+' DEF'+(atk.xpDrain?' -'+atk.xpDrain+' XP stolen':''), 'term-err');
          addLog('Hit by '+latest.from+' with '+atk.name+' (-'+dmg+' DEF)');
          showToast('🚨 @'+latest.from+' hacked you with '+atk.name+'! -'+dmg+' DEF');
          if (typeof fbSet === 'function') fbSet('/notifications/'+myName, {from:latest.from, tool:atk.name, dmg:dmg, ts:Date.now()});
          if (typeof fbPush === 'function') fbPush('/hack-results/'+latest.from, {from:myName, result:'hit', tool:latest.tool, earned:(atk.creditReward||2), ts:Date.now()});
          // show expose button — victim can post the dump move
          showExposeBtn(latest.from, atk.name, timesHit, dmg, atk.xpDrain||0);
          // Trap Wire auto counter
          if (stats.firmware.includes('trapwire') && typeof fbPush === 'function') {
            const counterTool = latest.tool || 'ping';
            fbPush('/hacks/'+latest.from, {from:myName, tool:counterTool, ts:Date.now(), trapwire:true});
            print('Trap Wire fired — mirrored '+atk.name+' back at '+latest.from+'!', 'term-ok');
            addLog('Trap Wire countered '+latest.from+' with '+atk.name);
          } else if (stats.upgrades.includes('honeypot') && typeof fbPush === 'function') {
            fbPush('/hacks/'+latest.from, {from:myName, tool:'honeypot', ts:Date.now()});
            print('Honeypot triggered — counter-attack sent!', 'term-ok');
          }
        }
      });

      // listen for results of YOUR attacks
      var _seenResultKeys = new Set();
      var es2 = fbListen('/hack-results/'+myName, function(snap) {
        if (!snap) return;
        const entries = Object.entries(snap);
        const newEntries = entries.filter(function(e) { return !_seenResultKeys.has(e[0]); });
        newEntries.forEach(function(e) { _seenResultKeys.add(e[0]); });
        if (!newEntries.length) return;
        const latest = newEntries[newEntries.length-1][1];
        if (!latest || Date.now()-latest.ts > 15000) return;
        const atk = ATTACKS[latest.tool] || {name:latest.tool, creditReward:2};
        if (latest.result === 'blocked') {
          print('Your '+atk.name+' on '+latest.from+' was BLOCKED by their defenses.', 'term-err');
          // cancel auto-resolve — target responded
          Object.keys(_pendingAttacks).forEach(function(id) { clearTimeout(_pendingAttacks[id]); delete _pendingAttacks[id]; });
        } else if (latest.result === 'deflected') {
          print('Your '+atk.name+' on '+latest.from+' was DEFLECTED by their proxy.', 'term-err');
          Object.keys(_pendingAttacks).forEach(function(id) { clearTimeout(_pendingAttacks[id]); delete _pendingAttacks[id]; });
        } else if (latest.result === 'hit') {
          Object.keys(_pendingAttacks).forEach(function(id) { clearTimeout(_pendingAttacks[id]); delete _pendingAttacks[id]; });
          const earned = latest.earned || atk.creditReward || 2;
          applyHitReward(latest.from, Object.assign({}, atk, {creditReward: earned}));
          addLog('Hit '+latest.from+' with '+atk.name+' (+'+earned+' Credits)');
        }
      });
      _hackListeners = [es1, es2];
    }

    function renderShop() {
      Object.keys(FIRMWARE).forEach(function(key) {
        const el = document.getElementById('fw-status-'+key);
        if (!el) return;
        const btn = el.closest('.term-shop-btn');
        if (stats.firmware.includes(key)) {
          el.textContent = 'Installed';
          el.className = 'term-shop-status installed';
          if (btn) btn.disabled = true;
        } else {
          el.textContent = 'Free';
          el.className = 'term-shop-status';
        }
      });
    }

    document.querySelectorAll('.term-tab').forEach(function(btn) {
      btn.addEventListener('click', function() {
        document.querySelectorAll('.term-tab').forEach(function(b) { b.classList.remove('active'); });
        btn.classList.add('active');
        const tab = btn.dataset.termTab;
        document.querySelectorAll('.term-panel').forEach(function(p) { p.hidden = true; });
        const panel = document.getElementById('term-panel-'+tab);
        if (panel) panel.hidden = false;
        if (tab === 'attack') loadTargets();
        if (tab === 'log') renderLog();
        if (tab === 'shop') renderShop();
      });
    });

    // refresh button
    var refreshBtn = document.getElementById('term-refresh-targets');
    if (refreshBtn) refreshBtn.addEventListener('click', function() {
      refreshBtn.textContent = '⟳ Scanning…';
      refreshBtn.disabled = true;
      loadTargets().finally(function() {
        refreshBtn.textContent = '⟳ Refresh';
        refreshBtn.disabled = false;
      });
    });

    // auto-refresh targets every 15s while terminal is open
    var _targetRefreshTimer = setInterval(function() {
      var attackPanel = document.getElementById('term-panel-attack');
      if (attackPanel && !attackPanel.hidden) loadTargets();
    }, 15000);

    document.querySelectorAll('.term-tool-btn').forEach(function(btn) {
      btn.addEventListener('click', function() {
        document.querySelectorAll('.term-tool-btn').forEach(function(b) { b.classList.remove('selected'); });
        btn.classList.add('selected');
        selectedTool = btn.dataset.tool;
        print('Tool selected: '+(ATTACKS[selectedTool] ? ATTACKS[selectedTool].name : selectedTool));
      });
    });

    document.querySelectorAll('.term-upgrade-btn').forEach(function(btn) {
      btn.addEventListener('click', function() {
        const key = btn.dataset.upgrade;
        const def = DEFENSES[key];
        if (!def) return;
        if (stats.upgrades.includes(key)) { print(def.name+' already installed.', 'term-info'); return; }
        stats.upgrades.push(key);
        if (def.defBonus) stats.def += def.defBonus;
        saveStats(stats); refreshUI();
        print(def.name+' installed!', 'term-ok');
        btn.classList.add('installed');
        addLog('Installed '+def.name);
      });
    });

    document.querySelectorAll('.term-shop-btn').forEach(function(btn) {
      btn.addEventListener('click', function() {
        const key = btn.dataset.fw;
        const fw = FIRMWARE[key];
        if (!fw) return;
        if (stats.firmware.includes(key)) { print(fw.name+' already installed.', 'term-info'); return; }
        stats.firmware.push(key);
        if (fw.defBonus) stats.def += fw.defBonus;
        saveStats(stats); refreshUI();
        renderShop();
        print(fw.name+' firmware installed! '+fw.desc, 'term-ok');
        addLog('Bought firmware: '+fw.name);
        // write active shields/flags to Firebase
        if (key === 'ghostmode' && typeof fbSet === 'function') {
          fbSet('/shields/'+me(), {ghost:true, ts:Date.now()});
          print('Ghost Mode active — you are now hidden from Radar scans.', 'term-ok');
        }
        if (key === 'vpnshield' && typeof fbSet === 'function') {
          fbSet('/shields/'+me(), Object.assign({vpn:true, ts:Date.now()}, stats.firmware.includes('ghostmode') ? {ghost:true} : {}));
          print('VPN Shield active — attackers see increased resistance.', 'term-ok');
        }
        if (key === 'proxyx') {
          print('ProxyX active — deflecting 50% of incoming attacks.', 'term-ok');
        }
      });
    });

    refreshUI();
    renderShop();
    print('FELTORA TERMINAL v2.0 — real-time hacking active');
    print('Select a tool, pick a target, launch.');
    // pull Firebase stats if available, merge with local
    var myName = me();
    if (myName && typeof fbGet === 'function') {
      fbGet('/player-stats/'+myName).then(function(d) {
        if (d) {
          stats.atk = d.atk || stats.atk;
          stats.def = d.def || stats.def;
          stats.xp = d.xp || stats.xp;
          stats.level = d.level || stats.level;
          stats.credits = d.credits || stats.credits;
          stats.upgrades = d.upgrades || stats.upgrades;
          stats.firmware = d.firmware || stats.firmware;
          saveStats(stats); refreshUI(); renderShop();
        }
      });
    }
    loadTargets();
    listenIncoming();
  }
  window.FeltoraPhone = {
    open: openGamePhone,
    openApp: openPhoneApp,
    close: closeGamePhone,
    addFriend: addFriend,
    getFriends: getFriends,
    renderContacts: renderContacts,
    openChat: openPrivateChat,
    updateProfile: phoneUpdateProfile,
    showToast: showToast,
    notify: showToast,
    startVoiceNote: startVoiceNote,
    stopVoiceNote: stopVoiceNote
  };
})();
