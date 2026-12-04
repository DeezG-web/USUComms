import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import api from '../api/axios';
import {
  decodeIncomingFileBlob,
  formatBytes,
  MAX_FILE_SIZE_BYTES,
} from '../utils/format';
import { useAuth } from './AuthContext';
import { useNotification } from './NotificationContext';
import { usePeer } from './PeerContext';
import { useSocket } from './SocketContext';

const DirectMessagesContext = createContext(null);

const CONNECT_TIMEOUT_MS = 6000;
const DC_PING_INTERVAL_MS = 4000;
const DC_TIMEOUT_MS = 9000;

export function DirectMessagesProvider({ children }) {
  const { user, isAuthenticated } = useAuth();
  const { notify } = useNotification();
  const { onlineNims, friendStatusMap, friendEventVersion } = useSocket();
  const { peer, peerRef, myPeerId, registerDirectHandlers } = usePeer();

  const myNim = String(user?.nim || '').trim();
  const myName = user?.name || 'Mahasiswa USU';
  const myUserId = Number(user?.id || 0);

  const [rawFriends, setRawFriends] = useState([]);
  const [rawIncomingRequests, setRawIncomingRequests] = useState([]);
  const [sentRequests, setSentRequests] = useState([]);
  const [loadingFriends, setLoadingFriends] = useState(false);

  const [activeFriendNim, setActiveFriendNim] = useState(null);
  const [messagesByNim, setMessagesByNim] = useState({});
  const [unreadByNim, setUnreadByNim] = useState({});
  const [connStatusByNim, setConnStatusByNim] = useState({}); // 'idle' | 'connecting' | 'connected' | 'offline'

  const activeFriendNimRef = useRef(null);
  const friendsRef = useRef([]);
  const connectionsRef = useRef(new Map());
  const connectTimeoutsRef = useRef(new Map());
  const watchdogsRef = useRef(new Map());
  const objectUrlsRef = useRef([]);

  useEffect(() => {
    activeFriendNimRef.current = activeFriendNim;
  }, [activeFriendNim]);

  // Gabungkan daftar teman dari REST dengan status Online/Offline real-time dari Socket.io & P2P
  const friends = useMemo(() => {
    const merged = rawFriends.map((friend) => {
      const nim = String(friend.nim || '');
      const socketStatus = friendStatusMap[nim];
      const p2pConnected = connStatusByNim[nim] === 'connected';
      const isOnline =
        p2pConnected ||
        onlineNims.has(nim) ||
        (socketStatus ? Boolean(socketStatus.is_online) : Boolean(friend.is_online));

      return {
        ...friend,
        is_online: isOnline,
        status: isOnline ? socketStatus?.status || friend.status || 'available' : 'offline',
        is_connected: p2pConnected,
      };
    });

    merged.sort((a, b) => {
      if (a.is_connected !== b.is_connected) return a.is_connected ? -1 : 1;
      if (a.is_online !== b.is_online) return a.is_online ? -1 : 1;
      return String(a.name || '').localeCompare(String(b.name || ''), 'id');
    });

    return merged;
  }, [rawFriends, onlineNims, friendStatusMap, connStatusByNim]);

  const incomingRequests = useMemo(() => {
    return rawIncomingRequests.map((req) => {
      const nim = String(req.nim || '');
      const socketStatus = friendStatusMap[nim];
      const isOnline =
        onlineNims.has(nim) || (socketStatus ? Boolean(socketStatus.is_online) : Boolean(req.is_online));
      return { ...req, is_online: isOnline };
    });
  }, [rawIncomingRequests, onlineNims, friendStatusMap]);

  useEffect(() => {
    friendsRef.current = friends;
  }, [friends]);

  const counts = useMemo(
    () => ({
      friends: friends.length,
      online: friends.filter((f) => f.is_online).length,
      incoming_requests: incomingRequests.length,
      sent_requests: sentRequests.length,
    }),
    [friends, incomingRequests.length, sentRequests.length]
  );

  const totalUnread = useMemo(
    () => Object.values(unreadByNim).reduce((acc, val) => acc + (Number(val) || 0), 0),
    [unreadByNim]
  );

  const refreshFriends = useCallback(async () => {
    if (!isAuthenticated) return;
    setLoadingFriends(true);
    try {
      const { data } = await api.get('/friends');
      if (data?.ok) {
        setRawFriends(Array.isArray(data.friends) ? data.friends : []);
        setRawIncomingRequests(Array.isArray(data.incoming_requests) ? data.incoming_requests : []);
        setSentRequests(Array.isArray(data.sent_requests) ? data.sent_requests : []);
      }
    } catch {
      // Abaikan gangguan jaringan sementara
    } finally {
      setLoadingFriends(false);
    }
  }, [isAuthenticated]);

  useEffect(() => {
    if (isAuthenticated) {
      refreshFriends();
    } else {
      setRawFriends([]);
      setRawIncomingRequests([]);
      setSentRequests([]);
      setActiveFriendNim(null);
      setMessagesByNim({});
      setUnreadByNim({});
      setConnStatusByNim({});
    }
  }, [isAuthenticated, friendEventVersion, refreshFriends]);

  const findFriendByNim = useCallback((nim) => {
    if (!nim) return null;
    return friendsRef.current.find((f) => String(f.nim) === String(nim)) || null;
  }, []);

  const pushMessage = useCallback((nim, entry) => {
    const key = String(nim);
    setMessagesByNim((prev) => {
      const list = prev[key] || [];
      return {
        ...prev,
        [key]: [...list, { id: `${Date.now()}-${Math.random()}`, ...entry }],
      };
    });
  }, []);

  const appendSystemMessage = useCallback((nim, text) => {
    const key = String(nim);
    setMessagesByNim((prev) => {
      const list = prev[key] || [];
      const last = list[list.length - 1];
      if (last && last.kind === 'system' && last.text === text) {
        return prev;
      }
      return {
        ...prev,
        [key]: [
          ...list,
          { id: `${Date.now()}-${Math.random()}`, kind: 'system', text, timestamp: Date.now() },
        ],
      };
    });
  }, []);

  const recordIncomingMessage = useCallback(
    (remoteNim, entry) => {
      const key = String(remoteNim);
      pushMessage(key, entry);

      if (activeFriendNimRef.current !== key) {
        setUnreadByNim((prev) => ({
          ...prev,
          [key]: (prev[key] || 0) + 1,
        }));
        const friend = findFriendByNim(key);
        notify(`Pesan P2P baru dari ${friend?.name || key}.`, 'info', 4000);
      }
    },
    [pushMessage, findFriendByNim, notify]
  );

  const clearConnectTimeout = useCallback((nim) => {
    const key = String(nim);
    const timer = connectTimeoutsRef.current.get(key);
    if (timer) {
      clearTimeout(timer);
      connectTimeoutsRef.current.delete(key);
    }
  }, []);

  const stopFriendWatchdog = useCallback((nim) => {
    const key = String(nim);
    const wd = watchdogsRef.current.get(key);
    if (wd) {
      clearInterval(wd.ping);
      clearInterval(wd.liveness);
      watchdogsRef.current.delete(key);
    }
  }, []);

  const handleConnectionClosed = useCallback(
    (remoteNim, conn, systemNotice) => {
      const key = String(remoteNim);
      clearConnectTimeout(key);
      stopFriendWatchdog(key);

      if (connectionsRef.current.get(key) === conn) {
        connectionsRef.current.delete(key);
      }

      try {
        conn.close();
      } catch {
        // ignore
      }

      setConnStatusByNim((prev) => ({ ...prev, [key]: 'offline' }));
      if (systemNotice) {
        appendSystemMessage(key, systemNotice);
      }
    },
    [clearConnectTimeout, stopFriendWatchdog, appendSystemMessage]
  );

  const startFriendWatchdog = useCallback(
    (nim, conn) => {
      const key = String(nim);
      stopFriendWatchdog(key);

      const state = {
        lastActivity: Date.now(),
        ping: null,
        liveness: null,
      };

      state.ping = setInterval(() => {
        if (connectionsRef.current.get(key) !== conn || !conn.open) {
          stopFriendWatchdog(key);
          return;
        }
        try {
          conn.send({ type: 'ping', ts: Date.now() });
        } catch {
          handleConnectionClosed(key, conn, 'Koneksi P2P terputus.');
        }
      }, DC_PING_INTERVAL_MS);

      state.liveness = setInterval(() => {
        if (connectionsRef.current.get(key) !== conn || !conn.open) {
          stopFriendWatchdog(key);
          return;
        }
        if (Date.now() - state.lastActivity > DC_TIMEOUT_MS) {
          handleConnectionClosed(key, conn, 'Teman terputus dari jaringan.');
        }
      }, 1500);

      watchdogsRef.current.set(key, state);
    },
    [stopFriendWatchdog, handleConnectionClosed]
  );

  const touchFriendActivity = useCallback((nim) => {
    const wd = watchdogsRef.current.get(String(nim));
    if (wd) {
      wd.lastActivity = Date.now();
    }
  }, []);

  const handleIncomingData = useCallback(
    (remoteNim, conn, data) => {
      const key = String(remoteNim);
      if (!data || typeof data !== 'object') {
        if (typeof data === 'string' && data.trim() !== '') {
          recordIncomingMessage(key, {
            kind: 'text',
            role: 'peer',
            sender: findFriendByNim(key)?.name || key,
            text: data,
            timestamp: Date.now(),
          });
        }
        return;
      }

      switch (data.type) {
        case 'ping':
          if (conn.open) {
            try {
              conn.send({ type: 'pong', ts: Date.now() });
            } catch {
              // ignore
            }
          }
          return;

        case 'pong':
          return;

        case 'bye':
          handleConnectionClosed(key, conn, 'Teman menutup sesi pesan P2P.');
          return;

        case 'chat': {
          const text = typeof data.text === 'string' ? data.text : '';
          if (!text.trim()) return;
          recordIncomingMessage(key, {
            kind: 'text',
            role: 'peer',
            sender: data.senderName || findFriendByNim(key)?.name || key,
            text,
            timestamp: data.timestamp || Date.now(),
          });
          return;
        }

        case 'file': {
          const fileName = String(data.fileName || 'file-diterima');
          const fileType = String(data.fileType || 'application/octet-stream');
          const blob = decodeIncomingFileBlob(data.fileData, fileType);
          if (!blob) {
            appendSystemMessage(key, `Gagal memproses file masuk: ${fileName}`);
            return;
          }

          const objectUrl = URL.createObjectURL(blob);
          objectUrlsRef.current.push(objectUrl);

          recordIncomingMessage(key, {
            kind: 'file',
            role: 'peer',
            sender: data.senderName || findFriendByNim(key)?.name || key,
            fileName,
            fileType,
            fileSize: data.fileSize || blob.size,
            objectUrl,
            timestamp: data.timestamp || Date.now(),
          });
          return;
        }

        default:
          break;
      }
    },
    [recordIncomingMessage, findFriendByNim, handleConnectionClosed, appendSystemMessage]
  );

  const attachDataConnectionHandlers = useCallback(
    (remoteNim, conn) => {
      const key = String(remoteNim);

      conn.on('open', () => {
        if (connectionsRef.current.get(key) !== conn) return;
        clearConnectTimeout(key);
        startFriendWatchdog(key, conn);
        setConnStatusByNim((prev) => ({ ...prev, [key]: 'connected' }));
        appendSystemMessage(key, 'Terhubung langsung secara Peer-to-Peer.');
      });

      conn.on('data', (data) => {
        if (connectionsRef.current.get(key) !== conn) return;
        touchFriendActivity(key);
        handleIncomingData(key, conn, data);
      });

      conn.on('close', () => {
        if (connectionsRef.current.get(key) !== conn) return;
        handleConnectionClosed(key, conn, 'Koneksi P2P dengan teman berakhir.');
      });

      conn.on('error', () => {
        if (connectionsRef.current.get(key) !== conn) return;
        handleConnectionClosed(key, conn, 'Terjadi gangguan koneksi P2P.');
      });
    },
    [
      clearConnectTimeout,
      startFriendWatchdog,
      appendSystemMessage,
      touchFriendActivity,
      handleIncomingData,
      handleConnectionClosed,
    ]
  );

  const connectToFriend = useCallback(
    (friendNim) => {
      const key = String(friendNim || '').trim();
      const currentPeer = peerRef.current;
      if (!currentPeer || !myPeerId || !key || key === myPeerId) return;

      const existing = connectionsRef.current.get(key);
      if (existing && existing.open) {
        setConnStatusByNim((prev) => ({ ...prev, [key]: 'connected' }));
        return;
      }

      clearConnectTimeout(key);
      if (existing) {
        try {
          existing.close();
        } catch {
          // ignore
        }
        connectionsRef.current.delete(key);
      }

      setConnStatusByNim((prev) => ({ ...prev, [key]: 'connecting' }));

      let conn;
      try {
        conn = currentPeer.connect(key, {
          reliable: true,
          metadata: {
            userId: myUserId,
            name: myName,
            nim: myNim,
            mode: 'direct-chat',
          },
        });
      } catch {
        setConnStatusByNim((prev) => ({ ...prev, [key]: 'offline' }));
        return;
      }

      connectionsRef.current.set(key, conn);
      attachDataConnectionHandlers(key, conn);

      const timeoutId = setTimeout(() => {
        if (connectionsRef.current.get(key) !== conn) return;
        if (!conn.open) {
          connectionsRef.current.delete(key);
          try {
            conn.close();
          } catch {
            // ignore
          }
          setConnStatusByNim((prev) => ({ ...prev, [key]: 'offline' }));
          appendSystemMessage(
            key,
            'Tidak dapat terhubung saat ini (teman kemungkinan sedang offline). Klik "Hubungkan" untuk mencoba lagi.'
          );
        }
      }, CONNECT_TIMEOUT_MS);

      connectTimeoutsRef.current.set(key, timeoutId);
    },
    [
      peerRef,
      myPeerId,
      myUserId,
      myName,
      myNim,
      clearConnectTimeout,
      attachDataConnectionHandlers,
      appendSystemMessage,
    ]
  );

  const selectFriend = useCallback(
    (friendNim) => {
      const key = String(friendNim || '').trim();
      if (!key) return;

      setActiveFriendNim(key);
      setUnreadByNim((prev) => (prev[key] ? { ...prev, [key]: 0 } : prev));

      const existing = connectionsRef.current.get(key);
      if (existing && existing.open) {
        setConnStatusByNim((prev) => ({ ...prev, [key]: 'connected' }));
      } else if (peerRef.current && myPeerId) {
        connectToFriend(key);
      } else {
        setConnStatusByNim((prev) => ({ ...prev, [key]: 'connecting' }));
      }
    },
    [peerRef, myPeerId, connectToFriend]
  );

  // Daftarkan handler direct-chat ke PeerContext (hidup persisten lintas halaman)
  useEffect(() => {
    const unregister = registerDirectHandlers({
      onConnection: (incomingConn) => {
        const remoteNim = String(incomingConn.peer || '').trim();
        if (!remoteNim || remoteNim === myNim) return;

        // Tangani glare jika kedua teman klik chat bersamaan
        const existing = connectionsRef.current.get(remoteNim);
        if (existing && existing !== incomingConn) {
          if (existing.open) {
            incomingConn.on('open', () => {
              try {
                incomingConn.close();
              } catch {
                // ignore
              }
            });
            return;
          }
          if (myNim && myNim < remoteNim) {
            incomingConn.on('open', () => {
              try {
                incomingConn.close();
              } catch {
                // ignore
              }
            });
            return;
          }
          clearConnectTimeout(remoteNim);
          try {
            existing.close();
          } catch {
            // ignore
          }
        }

        connectionsRef.current.set(remoteNim, incomingConn);
        attachDataConnectionHandlers(remoteNim, incomingConn);

        if (!findFriendByNim(remoteNim)) {
          refreshFriends();
        }
      },
      onPeerUnavailable: () => {
        const active = activeFriendNimRef.current;
        if (!active) return;
        const conn = connectionsRef.current.get(active);
        if (!conn || !conn.open) {
          clearConnectTimeout(active);
          setConnStatusByNim((prev) => ({ ...prev, [active]: 'offline' }));
          appendSystemMessage(
            active,
            'Teman sedang offline atau belum membuka USUComm. Klik "Hubungkan" saat teman sudah online.'
          );
        }
      },
    });

    return unregister;
  }, [
    registerDirectHandlers,
    myNim,
    clearConnectTimeout,
    attachDataConnectionHandlers,
    findFriendByNim,
    refreshFriends,
    appendSystemMessage,
  ]);

  // Jika user sudah memilih teman sebelum PeerJS selesai open, langsung hubungkan
  useEffect(() => {
    if (peer && myPeerId && activeFriendNim) {
      const existing = connectionsRef.current.get(activeFriendNim);
      if (!existing || !existing.open) {
        connectToFriend(activeFriendNim);
      }
    }
  }, [peer, myPeerId, activeFriendNim, connectToFriend]);

  // Cleanup saat logout / tutup tab
  useEffect(() => {
    const connections = connectionsRef.current;
    const timeouts = connectTimeoutsRef.current;
    const watchdogs = watchdogsRef.current;
    const objectUrls = objectUrlsRef.current;

    const sendByeToAll = () => {
      connections.forEach((conn) => {
        if (conn && conn.open) {
          try {
            conn.send({ type: 'bye' });
          } catch {
            // ignore
          }
        }
      });
    };

    window.addEventListener('beforeunload', sendByeToAll);
    return () => {
      window.removeEventListener('beforeunload', sendByeToAll);
      sendByeToAll();
      timeouts.forEach((t) => clearTimeout(t));
      timeouts.clear();
      watchdogs.forEach((wd) => {
        clearInterval(wd.ping);
        clearInterval(wd.liveness);
      });
      watchdogs.clear();
      connections.forEach((conn) => {
        try {
          conn.close();
        } catch {
          // ignore
        }
      });
      connections.clear();
      while (objectUrls.length > 0) {
        try {
          URL.revokeObjectURL(objectUrls.pop());
        } catch {
          // ignore
        }
      }
    };
  }, [isAuthenticated]);

  const sendText = useCallback(
    (targetNim, text) => {
      const key = String(targetNim || '').trim();
      const trimmed = String(text || '').trim();
      if (!key || !trimmed) return false;

      const conn = connectionsRef.current.get(key);
      if (!conn || !conn.open) {
        notify(
          'Belum terhubung P2P dengan teman ini. Pastikan teman sedang online lalu klik "Hubungkan".',
          'warning'
        );
        return false;
      }

      const timestamp = Date.now();
      try {
        conn.send({
          type: 'chat',
          text: trimmed,
          senderName: myName,
          timestamp,
        });
        pushMessage(key, {
          kind: 'text',
          role: 'me',
          sender: 'Kamu',
          text: trimmed,
          timestamp,
        });
        return true;
      } catch {
        notify('Gagal mengirim pesan teks P2P.', 'error');
        return false;
      }
    },
    [myName, notify, pushMessage]
  );

  const sendFile = useCallback(
    async (targetNim, file) => {
      const key = String(targetNim || '').trim();
      if (!key || !file) return false;

      const conn = connectionsRef.current.get(key);
      if (!conn || !conn.open) {
        notify('Koneksi P2P belum tersambung untuk mengirim file.', 'warning');
        return false;
      }

      if (file.size > MAX_FILE_SIZE_BYTES) {
        notify(
          `Ukuran file (${formatBytes(file.size)}) melebihi batas maksimal ${formatBytes(MAX_FILE_SIZE_BYTES)}.`,
          'warning'
        );
        return false;
      }

      try {
        const arrayBuffer = await file.arrayBuffer();
        const fileType = file.type || 'application/octet-stream';
        const timestamp = Date.now();

        conn.send({
          type: 'file',
          fileName: file.name,
          fileType,
          fileData: arrayBuffer,
          fileSize: file.size,
          senderName: myName,
          timestamp,
        });

        const localBlob = new Blob([arrayBuffer], { type: fileType });
        const localUrl = URL.createObjectURL(localBlob);
        objectUrlsRef.current.push(localUrl);

        pushMessage(key, {
          kind: 'file',
          role: 'me',
          sender: 'Kamu',
          fileName: file.name,
          fileType,
          fileSize: file.size,
          objectUrl: localUrl,
          timestamp,
        });
        return true;
      } catch {
        notify('Gagal membaca atau mengirim file via DataChannel P2P.', 'error');
        return false;
      }
    },
    [myName, notify, pushMessage]
  );

  const value = useMemo(
    () => ({
      friends,
      incomingRequests,
      sentRequests,
      counts,
      loadingFriends,
      refreshFriends,
      activeFriendNim,
      setActiveFriendNim,
      selectFriend,
      connectToFriend,
      messagesByNim,
      unreadByNim,
      connStatusByNim,
      totalUnread,
      sendText,
      sendFile,
    }),
    [
      friends,
      incomingRequests,
      sentRequests,
      counts,
      loadingFriends,
      refreshFriends,
      activeFriendNim,
      selectFriend,
      connectToFriend,
      messagesByNim,
      unreadByNim,
      connStatusByNim,
      totalUnread,
      sendText,
      sendFile,
    ]
  );

  return (
    <DirectMessagesContext.Provider value={value}>{children}</DirectMessagesContext.Provider>
  );
}

export function useDirectMessages() {
  const ctx = useContext(DirectMessagesContext);
  if (!ctx) {
    throw new Error('useDirectMessages must be used within DirectMessagesProvider');
  }
  return ctx;
}
