// FELTORA Firebase — Realtime Database for messages, FeltoraChat, voice notes
// Uses REST API (no SDK import needed — works in plain browser JS)
// apiKey is safe to expose in frontend — Firebase security is handled by Rules

(function() {
  var FB_BASE = 'https://feltora-spots-default-rtdb.firebaseio.com';
  var FB_API_KEY = 'AIzaSyCck0pFu7FuXku8EOUvzX7hRRzpURMebjE';

  function fbUrl(path, token) {
    var url = FB_BASE + path + '.json?key=' + encodeURIComponent(FB_API_KEY);
    if (token) url += '&auth=' + encodeURIComponent(token);
    return url;
  }

  async function fbRequest(path, options) {
    var token = window.FeltoraAuth && window.FeltoraAuth.getIdToken
      ? await window.FeltoraAuth.getIdToken()
      : null;
    var response = await fetch(fbUrl(path, token), options);
    var result = response.status === 204 ? null : await response.json();
    if (!response.ok) {
      var detail = result && result.error ? ': ' + result.error : '';
      throw new Error('Firebase request failed (' + response.status + ')' + detail);
    }
    return result;
  }

  function fbGet(path) {
    return fbRequest(path, { cache: 'no-store' });
  }

  function fbSet(path, data) {
    return fbRequest(path, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    });
  }

  function fbPush(path, data) {
    return fbRequest(path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    });
  }

  function fbUpdate(path, data) {
    return fbRequest(path, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    });
  }

  function fbDelete(path) {
    return fbRequest(path, { method: 'DELETE' });
  }

  var chatStorageConfigPromise = null;
  function getChatStorageConfig() {
    if (!chatStorageConfigPromise) {
      chatStorageConfigPromise = fetch('/api/firebase-config', { cache: 'no-store' })
        .then(function(response) {
          return response.json().catch(function() { return {}; }).then(function(config) {
            if (!response.ok) throw new Error(config.error || 'Firebase Storage configuration could not be loaded.');
            if (typeof config.storageBucket !== 'string' || !config.storageBucket) {
              throw new Error('Chat media is not configured. Add storageBucket to FIREBASE_WEB_CONFIG and enable Firebase Storage.');
            }
            return config;
          });
        })
        .catch(function(error) {
          chatStorageConfigPromise = null;
          throw error;
        });
    }
    return chatStorageConfigPromise;
  }

  function uploadChatMedia(file, conversation) {
    var auth = window.FeltoraAuth;
    if (!auth || !auth.uid()) return Promise.reject(new Error('Sign in to share chat media.'));
    if (!file || typeof file.type !== 'string') return Promise.reject(new Error('Choose a supported image or video.'));
    var isImage = /^image\/(jpeg|png|webp)$/.test(file.type);
    var isVideo = /^video\/(mp4|webm|quicktime)$/.test(file.type);
    if (!isImage && !isVideo) return Promise.reject(new Error('Use a JPG, PNG, WebP, MP4, WebM, or MOV file.'));
    if (file.size > (isImage ? 5 : 15) * 1024 * 1024) {
      return Promise.reject(new Error(isImage ? 'Images must be 5 MB or smaller.' : 'Videos must be 15 MB or smaller.'));
    }

    return Promise.all([getChatStorageConfig(), auth.getIdToken()]).then(function(values) {
      var config = values[0];
      var token = values[1];
      if (!token) throw new Error('Your sign-in expired. Sign in again to share media.');
      var uid = auth.uid();
      var participants;
      var directory;
      if (conversation && conversation.type === 'dm') {
        return dmTargetIdentity(conversation.id).then(function(target) {
          participants = [uid, target.uid].sort();
          directory = 'chat-media/dm/' + participants[0] + '/' + participants[1];
          return upload();
        });
      }
      if (!conversation || conversation.type !== 'fchat'
          || typeof conversation.id !== 'string' || !/^[A-Za-z0-9_-]{1,80}$/.test(conversation.id)) {
        throw new Error('Choose a valid chat before sharing media.');
      }
      directory = 'chat-media/fchat/' + conversation.id + '/' + uid;
      return upload();

      function upload() {
        var extension = file.type === 'image/jpeg' ? 'jpg' : file.type.split('/')[1].replace('quicktime', 'mov');
        var objectPath = directory + '/' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10) + '.' + extension;
        var downloadToken = window.crypto && typeof window.crypto.randomUUID === 'function'
          ? window.crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2);
        var boundary = 'feltora_' + Math.random().toString(36).slice(2);
        var metadata = {
          name: objectPath,
          contentType: file.type,
          metadata: { firebaseStorageDownloadTokens: downloadToken }
        };
        var body = new Blob([
          '--' + boundary + '\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n'
            + JSON.stringify(metadata) + '\r\n--' + boundary + '\r\nContent-Type: '
            + file.type + '\r\n\r\n',
          file,
          '\r\n--' + boundary + '--'
        ]);
        var endpoint = 'https://firebasestorage.googleapis.com/v0/b/'
          + encodeURIComponent(config.storageBucket) + '/o?uploadType=multipart&name='
          + encodeURIComponent(objectPath) + '&key=' + encodeURIComponent(config.apiKey || FB_API_KEY);
        return fetch(endpoint, {
          method: 'POST',
          headers: {
            Authorization: 'Bearer ' + token,
            'Content-Type': 'multipart/related; boundary=' + boundary
          },
          body: body
        }).then(function(response) {
          return response.json().catch(function() { return {}; }).then(function(result) {
            if (!response.ok) {
              var detail = result.error && result.error.message;
              throw new Error(detail || 'Firebase Storage could not save this attachment.');
            }
            return {
              url: 'https://firebasestorage.googleapis.com/v0/b/'
                + encodeURIComponent(config.storageBucket) + '/o/' + encodeURIComponent(objectPath)
                + '?alt=media&token=' + encodeURIComponent(downloadToken),
              mediaPath: objectPath,
              type: isImage ? 'image' : 'video',
              name: file.name.slice(0, 120)
            };
          });
        });
      }
    });
  }

  // ── SSE listener (real-time updates) ────────────────────────────
  // Returns an EventSource — call .close() to stop listening
  function fbListen(path, onData) {
    var url = fbUrl(path);
    var es = new EventSource(url);
    es.addEventListener('put', function(e) {
      try {
        var payload = JSON.parse(e.data);
        onData(payload.data, payload.path, 'put');
      } catch(err) {}
    });
    es.addEventListener('patch', function(e) {
      try {
        var payload = JSON.parse(e.data);
        onData(payload.data, payload.path, 'patch');
      } catch(err) {}
    });
    es.onerror = function() {
      // silently reconnect — EventSource does this automatically
    };
    return es;
  }

  // ── Private DM Messages ──────────────────────────────────────────
  function dmRoomId(uidA, uidB) {
    return [uidA, uidB].sort().join('_');
  }

  async function dmTargetIdentity(username) {
    var auth = window.FeltoraAuth;
    var store = window.FeltoraStore;
    if (!auth || !auth.currentUser() || !auth.uid()) throw new Error('Sign in to use private messages.');
    if (!store || !store.lookupPlayerIdentity) throw new Error('Player lookup is unavailable. Reload and try again.');
    var target = await store.lookupPlayerIdentity(username);
    if (!target || !target.uid || target.uid === auth.uid()) throw new Error('Choose another FELTORA player.');
    return target;
  }

  function sortedMessages(data) {
    return data ? Object.keys(data).map(function(messageId) {
      return Object.assign({}, data[messageId], { messageId: messageId });
    }).sort(function(a, b) { return Number(a.ts) - Number(b.ts); }) : [];
  }

  function fbSendDM(toUser, msg) {
    var auth = window.FeltoraAuth;
    return dmTargetIdentity(toUser).then(function(target) {
      var timestamp = Number(msg && msg.ts) || Date.now();
      var payload = Object.assign({}, msg, {
        from: auth.currentUser(),
        fromUid: auth.uid(),
        ts: timestamp
      });
      var roomId = dmRoomId(auth.uid(), target.uid);
      var messageId = timestamp.toString(36) + '-' + Math.random().toString(36).slice(2, 12);
      payload.messageId = messageId;
      msg.messageId = messageId;
      var updates = {};
      updates['messages/' + roomId + '/' + messageId] = payload;
      updates['messageIndex/' + auth.uid() + '/' + target.uid] = {
        peerUid: target.uid,
        peerUsername: target.username,
        updatedAt: timestamp
      };
      updates['messageIndex/' + target.uid + '/' + auth.uid()] = {
        peerUid: auth.uid(),
        peerUsername: auth.currentUser(),
        updatedAt: timestamp
      };
      return fbUpdate('/', updates);
    });
  }

  function fbGetDMIndex() {
    var auth = window.FeltoraAuth;
    if (!auth || !auth.currentUser() || !auth.uid()) return Promise.reject(new Error('Sign in to open private messages.'));
    return fbGet('/messageIndex/' + auth.uid());
  }

  function fbGetDMs(toUser) {
    var auth = window.FeltoraAuth;
    return dmTargetIdentity(toUser).then(function(target) {
      return fbGet('/messages/' + dmRoomId(auth.uid(), target.uid)).then(sortedMessages);
    });
  }

  function fbListenAuthenticated(path, onData, onError, onOpen) {
    var closed = false;
    var source = null;
    var errorReported = false;
    var auth = window.FeltoraAuth;
    Promise.resolve().then(function() {
      if (!auth || !auth.currentUser()) throw new Error('Sign in to read private messages.');
      return auth.getIdToken();
    }).then(function(token) {
      if (closed) return;
      source = new EventSource(fbUrl(path, token));
      source.onopen = function() {
        errorReported = false;
        if (onOpen) onOpen();
      };
      ['put', 'patch'].forEach(function(eventName) {
        source.addEventListener(eventName, function(event) {
          try {
            var payload = JSON.parse(event.data);
            errorReported = false;
            onData(payload.data, payload.path, eventName);
          } catch (error) {
            console.error('Private message update could not be read:', error);
          }
        });
      });
      source.onerror = function() {
        if (closed || !onError || errorReported) return;
        errorReported = true;
        onError(new Error('Private messages could not connect. Check your sign-in and connection.'));
      };
    }).catch(function(error) {
      if (!closed && onError) onError(error);
    });
    return {
      close: function() {
        closed = true;
        if (source) source.close();
      }
    };
  }

  function fbListenDMs(toUser, onMessages, onError, onOpen) {
    var auth = window.FeltoraAuth;
    if (!auth || !auth.currentUser()) {
      if (onError) onError(new Error('Sign in to read private messages.'));
      return null;
    }
    var closed = false;
    var listener = null;
    var messageState = {};
    dmTargetIdentity(toUser).then(function(target) {
      if (closed) return;
      listener = fbListenAuthenticated('/messages/' + dmRoomId(auth.uid(), target.uid), function(data, path, eventName) {
        var cleanPath = typeof path === 'string' ? path.replace(/^\/+|\/+$/g, '') : '';
        if (data === null) {
          if (!cleanPath) messageState = {};
          else delete messageState[cleanPath.split('/')[0]];
        } else if (!cleanPath || cleanPath === '/') {
          if (eventName === 'put') messageState = data && typeof data === 'object' ? Object.assign({}, data) : {};
          else if (data && typeof data === 'object') Object.assign(messageState, data);
        } else {
          var key = cleanPath.split('/')[0];
          if (eventName === 'put') messageState[key] = data;
          else if (data && typeof data === 'object') {
            messageState[key] = messageState[key] && typeof messageState[key] === 'object'
              ? Object.assign({}, messageState[key], data)
              : data;
          }
        }
        onMessages(sortedMessages(messageState));
      }, onError, onOpen);
    }).catch(function(error) {
      if (!closed && onError) onError(error);
    });
    return {
      close: function() {
        closed = true;
        if (listener) listener.close();
      }
    };
  }

  function fbMarkDMRead(toUser, messages) {
    var auth = window.FeltoraAuth;
    if (!auth || !auth.currentUser() || !auth.uid()) return Promise.reject(new Error('Sign in to update message receipts.'));
    return dmTargetIdentity(toUser).then(function(target) {
      var roomId = dmRoomId(auth.uid(), target.uid);
      var updates = {};
      (Array.isArray(messages) ? messages : []).forEach(function(message) {
        if (!message || !message.messageId || !message.fromUid || message.fromUid === auth.uid()) return;
        updates['messageReceipts/' + roomId + '/' + message.messageId + '/' + auth.uid()] = true;
      });
      return Object.keys(updates).length ? fbUpdate('/', updates) : null;
    });
  }

  function fbListenDMReceipts(toUser, onReceipts, onError) {
    var auth = window.FeltoraAuth;
    if (!auth || !auth.currentUser() || !auth.uid()) {
      if (onError) onError(new Error('Sign in to read message receipts.'));
      return null;
    }
    var closed = false;
    var listener = null;
    var receiptState = {};
    dmTargetIdentity(toUser).then(function(target) {
      if (closed) return;
      var roomId = dmRoomId(auth.uid(), target.uid);
      listener = fbListenAuthenticated('/messageReceipts/' + roomId, function(data, path, eventName) {
        var cleanPath = typeof path === 'string' ? path.replace(/^\/+|\/+$/g, '') : '';
        if (data === null) {
          if (!cleanPath) receiptState = {};
          else {
            var deletedParts = cleanPath.split('/');
            if (deletedParts.length === 1) delete receiptState[deletedParts[0]];
            else if (receiptState[deletedParts[0]]) delete receiptState[deletedParts[0]][deletedParts[1]];
          }
        } else if (!cleanPath) {
          if (eventName === 'put') receiptState = data && typeof data === 'object' ? Object.assign({}, data) : {};
          else if (data && typeof data === 'object') Object.assign(receiptState, data);
        } else {
          var parts = cleanPath.split('/');
          if (parts.length === 1) {
            if (eventName === 'put') receiptState[parts[0]] = data;
            else if (data && typeof data === 'object') {
              receiptState[parts[0]] = Object.assign({}, receiptState[parts[0]] || {}, data);
            }
          } else {
            receiptState[parts[0]] = receiptState[parts[0]] && typeof receiptState[parts[0]] === 'object'
              ? Object.assign({}, receiptState[parts[0]])
              : {};
            if (data === null) delete receiptState[parts[0]][parts[1]];
            else receiptState[parts[0]][parts[1]] = data;
          }
        }
        onReceipts(Object.assign({}, receiptState));
      }, onError);
    }).catch(function(error) {
      if (!closed && onError) onError(error);
    });
    return {
      close: function() {
        closed = true;
        if (listener) listener.close();
      }
    };
  }

  // ── FeltoraChat rooms ────────────────────────────────────────────
  function fbSendFChat(roomId, msg) {
    var auth = window.FeltoraAuth;
    if (!auth || !auth.currentUser() || !auth.uid()) {
      return Promise.reject(new Error('Sign in to send FeltoraChat messages.'));
    }
    var payload = Object.assign({}, msg, {
      from: auth.currentUser(),
      fromUid: auth.uid()
    });
    return fbPush('/fchat/' + roomId + '/messages', payload);
  }

  function sortedFChatMessages(data) {
    if (!data || typeof data !== 'object') return [];
    return Object.values(data).filter(function(message) {
      if (!message || typeof message !== 'object' || typeof message.from !== 'string'
          || !message.from.trim() || !Number.isFinite(Number(message.ts)) || Number(message.ts) <= 0) return false;
      var hasText = typeof message.text === 'string' && message.text.trim();
      var hasVoice = typeof message.voice === 'string'
        && /^data:audio\/[a-z0-9.+-]+(?:;[a-z0-9.+_-]+(?:=[a-z0-9.+_-]+)?)*;base64,/i.test(message.voice);
      var hasMedia = typeof message.mediaUrl === 'string'
        && /^https:\/\/firebasestorage\.googleapis\.com\//i.test(message.mediaUrl)
        && (message.mediaType === 'image' || message.mediaType === 'video');
      return !!(hasText || hasVoice || hasMedia);
    }).sort(function(a, b) { return Number(a.ts) - Number(b.ts); });
  }

  function fbGetFChat(roomId) {
    return fbGet('/fchat/' + roomId + '/messages').then(function(data) {
      return sortedFChatMessages(data);
    });
  }

  function fbListenFChat(roomId, onMessages) {
    var messageState = {};
    return fbListenAuthenticated('/fchat/' + roomId + '/messages', function(data, path, eventName) {
      var cleanPath = typeof path === 'string' ? path.replace(/^\/+|\/+$/g, '') : '';
      if (data === null) {
        if (!cleanPath) messageState = {};
        else delete messageState[cleanPath.split('/')[0]];
      } else if (!cleanPath) {
        if (eventName === 'put') messageState = data && typeof data === 'object' ? Object.assign({}, data) : {};
        else if (data && typeof data === 'object') Object.assign(messageState, data);
      } else {
        var key = cleanPath.split('/')[0];
        if (eventName === 'put') messageState[key] = data;
        else if (data && typeof data === 'object') {
          messageState[key] = messageState[key] && typeof messageState[key] === 'object'
            ? Object.assign({}, messageState[key], data)
            : data;
        }
      }
      onMessages(sortedFChatMessages(messageState));
    }, function(error) {
      console.error('FeltoraChat could not connect:', error);
    });
  }

  // ── Online presence ──────────────────────────────────────────────
  function fbSetOnline(username) {
    if (!username) return;
    return fbSet('/online/' + username, { ts: Date.now(), online: true });
  }

  function fbGetOnlineUsers() {
    return fbGet('/online').then(function(data) {
      if (!data) return {};
      var now = Date.now();
      var result = {};
      Object.keys(data).forEach(function(u) {
        result[u] = data[u].online && (now - data[u].ts) < 120000;
      });
      return result;
    });
  }

  // ── Reactions ────────────────────────────────────────────────────
  function fbAddReaction(convId, msgTs, emoji) {
    var auth = window.FeltoraAuth;
    if (!auth || !auth.currentUser() || !auth.uid()) {
      return Promise.reject(new Error('Sign in to react to messages.'));
    }
    return fbSet('/reactions/' + convId + '/' + msgTs + '/' + auth.uid(), emoji);
  }

  function fbGetReactions(convId) {
    return fbGet('/reactions/' + convId);
  }

  // ── Voice notes use the same authenticated chat message stream ───
  function fbSaveVoiceNote(convId, base64, fromUser, timestamp) {
    var ts = Number(timestamp) || Date.now();
    if (typeof convId === 'string' && convId.indexOf('dm-') === 0) {
      return fbSendDM(convId.slice(3), { from: fromUser, text: '', voice: base64, ts: ts });
    }
    if (typeof convId === 'string' && convId.indexOf('fchat-') === 0) {
      return fbSendFChat(convId.slice(6), { from: fromUser, text: '', voice: base64, ts: ts });
    }
    return Promise.reject(new Error('Choose a valid private or group conversation for this voice note.'));
  }

  // ── Export ───────────────────────────────────────────────────────
  window.FeltoraFirebase = {
    apiKey: FB_API_KEY,
    // DMs
    sendDM:       fbSendDM,
    getDMs:       fbGetDMs,
    getDMIndex:   fbGetDMIndex,
    listenDMs:    fbListenDMs,
    markDMRead:   fbMarkDMRead,
    listenDMReceipts: fbListenDMReceipts,
    dmRoomId:     dmRoomId,
    // FeltoraChat
    sendFChat:    fbSendFChat,
    getFChat:     fbGetFChat,
    listenFChat:  fbListenFChat,
    // Presence
    setOnline:    fbSetOnline,
    getOnlineUsers: fbGetOnlineUsers,
    // Reactions
    addReaction:  fbAddReaction,
    getReactions: fbGetReactions,
    // Voice notes
    saveVoiceNote: fbSaveVoiceNote,
    uploadChatMedia: uploadChatMedia,
    // Raw helpers (for online.js to use too)
    get:    fbGet,
    set:    fbSet,
    update: fbUpdate,
    push:   fbPush,
    delete: fbDelete,
    listen: fbListen,
    // Call signaling
    sendCallSignal:   function(roomId, data) { return fbSet('/calls/' + roomId, data); },
    listenCallSignal: function(roomId, cb)   {
      return fbListenAuthenticated('/calls/' + roomId, function(data) { cb(data); });
    },
    clearCallSignal:  function(roomId)       { return fbDelete('/calls/' + roomId); }
  };
})();
