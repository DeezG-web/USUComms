import { useCallback, useEffect, useRef, useState } from 'react';
import api from '../api/axios';
import { useAuth } from '../contexts/AuthContext';
import { useDirectMessages } from '../contexts/DirectMessagesContext';
import { useNotification } from '../contexts/NotificationContext';
import { usePeer } from '../contexts/PeerContext';
import { useSocket } from '../contexts/SocketContext';
import {
  decodeIncomingFileBlob,
  formatBytes,
  MAX_FILE_SIZE_BYTES,
} from '../utils/format';
import { useMediaStream } from './useMediaStream';

const SEARCH_MAX_TIMEOUT_MS = 20000;
const GHOST_WATCHDOG_MS = 6000;
const DC_PING_INTERVAL_MS = 3000;
const DC_TIMEOUT_MS = 7000;

export function usePeerConnection() {
  const { user } = useAuth();
  const { notify } = useNotification();
  const { socket, onlinePeers, emitStatus, requestPeersSync } = useSocket();
  const { peer, peerRef, myPeerId, peerStatus, peerError, retryPeerConnection, registerMatchHandlers } =
    usePeer();
  const { refreshFriends } = useDirectMessages();
  const media = useMediaStream();

  const myNim = String(user?.nim || '').trim();
  const showName = user?.preferences?.show_name_in_match ?? true;
  const showNim = user?.preferences?.show_nim_in_match ?? false;

  // 3-State UI Transition: 'lobby' | 'searching' | 'connected'
  const [uiState, setUiState] = useState('lobby');
  const [searchingStatus, setSearchingStatus] = useState('Mencari peer yang tersedia...');
  const [countdown, setCountdown] = useState(Math.ceil(SEARCH_MAX_TIMEOUT_MS / 1000));
  const [remotePeer, setRemotePeer] = useState(null);
  const [remoteStream, setRemoteStream] = useState(null);
  const [messages, setMessages] = useState([]);
  const [isSendingFile, setIsSendingFile] = useState(false);

  // Refs untuk mencegah stale closure di event PeerJS & Socket.io
  const uiStateRef = useRef('lobby');
  const currentConnRef = useRef(null);
  const currentCallRef = useRef(null);
  const remotePeerRef = useRef(null);
  const isConnectingRef = useRef(false);
  const isSkippedByRemoteRef = useRef(false);
  const pendingTargetRef = useRef(null);
  const searchTokenRef = useRef(0);
  const lastRemoteActivityRef = useRef(0);
  const onlinePeersRef = useRef(onlinePeers);
  const objectUrlsRef = useRef([]);

  const searchTimeoutRef = useRef(null);
  const searchCountdownRef = useRef(null);
  const ghostWatchdogRef = useRef(null);
  const dcPingRef = useRef(null);
  const dcLivenessRef = useRef(null);

  useEffect(() => {
    onlinePeersRef.current = onlinePeers;
  }, [onlinePeers]);

  const setSyncedUiState = useCallback((nextState) => {
    uiStateRef.current = nextState;
    setUiState(nextState);
  }, []);

  const setSyncedRemotePeer = useCallback((info) => {
    remotePeerRef.current = info;
    setRemotePeer(info);
  }, []);

  const getLocalDisplayName = useCallback(() => {
    return showName ? user?.name || 'Mahasiswa USU' : 'Mahasiswa USU (Anonim)';
  }, [showName, user?.name]);

  const buildLocalMetadata = useCallback(
    () => ({
      mode: 'match',
      userId: user?.id || 0,
      name: getLocalDisplayName(),
      nim: showNim ? myNim : '',
      peerNim: myNim,
      faculty: user?.faculty || '',
    }),
    [user?.id, user?.faculty, getLocalDisplayName, showNim, myNim]
  );

  // ---------------------------------------------------------------------------
  // Timers & Resource Cleanup
  // ---------------------------------------------------------------------------

  const clearSearchTimers = useCallback(() => {
    if (searchTimeoutRef.current) {
      clearTimeout(searchTimeoutRef.current);
      searchTimeoutRef.current = null;
    }
    if (searchCountdownRef.current) {
      clearInterval(searchCountdownRef.current);
      searchCountdownRef.current = null;
    }
  }, []);

  const clearGhostWatchdog = useCallback(() => {
    if (ghostWatchdogRef.current) {
      clearTimeout(ghostWatchdogRef.current);
      ghostWatchdogRef.current = null;
    }
  }, []);

  const stopDataChannelWatchdog = useCallback(() => {
    if (dcPingRef.current) {
      clearInterval(dcPingRef.current);
      dcPingRef.current = null;
    }
    if (dcLivenessRef.current) {
      clearInterval(dcLivenessRef.current);
      dcLivenessRef.current = null;
    }
  }, []);

  const clearChat = useCallback(() => {
    setMessages([]);
    while (objectUrlsRef.current.length > 0) {
      const url = objectUrlsRef.current.pop();
      try {
        URL.revokeObjectURL(url);
      } catch {
        // ignore
      }
    }
  }, []);

  const closeConnectionsSilently = useCallback((delayCloseMs = 0) => {
    const connToClose = currentConnRef.current;
    const callToClose = currentCallRef.current;

    currentConnRef.current = null;
    currentCallRef.current = null;
    setRemoteStream(null);

    const doClose = () => {
      if (callToClose) {
        try {
          callToClose.close();
        } catch {
          // ignore
        }
      }
      if (connToClose) {
        try {
          connToClose.close();
        } catch {
          // ignore
        }
      }
    };

    if (delayCloseMs > 0) {
      setTimeout(doClose, delayCloseMs);
    } else {
      doClose();
    }
  }, []);

  const appendMessage = useCallback((entry) => {
    setMessages((prev) => [...prev, { id: `${Date.now()}-${Math.random()}`, ...entry }]);
  }, []);

  const appendSystemMessage = useCallback(
    (text) => {
      appendMessage({ kind: 'system', text, timestamp: Date.now() });
    },
    [appendMessage]
  );

  const checkRemoteFriendshipStatus = useCallback(async (remoteNim) => {
    if (!remoteNim) return;
    try {
      const { data } = await api.get(`/users/search?q=${encodeURIComponent(remoteNim)}`);
      if (!data?.ok || !Array.isArray(data.users)) return;
      const exact = data.users.find(
        (u) => String(u.nim || '').toLowerCase() === String(remoteNim).toLowerCase()
      );
      if (!exact) return;

      setRemotePeer((prev) => {
        if (!prev || (prev.nim !== remoteNim && prev.peer_id !== remoteNim)) return prev;
        const updated = {
          ...prev,
          user_id: exact.user_id || prev.user_id,
          nim: exact.nim || remoteNim,
          faculty: prev.faculty || exact.faculty || '',
          relationship_status: exact.relationship_status || 'none',
          friendship_id: exact.friendship_id || null,
        };
        remotePeerRef.current = updated;
        return updated;
      });
    } catch {
      // ignore
    }
  }, []);

  // ---------------------------------------------------------------------------
  // Remote Disconnect Handling
  // ---------------------------------------------------------------------------

  const handleRemoteDisconnect = useCallback(
    (reason = 'Koneksi dengan lawan bicara terputus.') => {
      if (isSkippedByRemoteRef.current) return;
      if (uiStateRef.current !== 'connected' && !currentConnRef.current && !currentCallRef.current) {
        return;
      }

      clearGhostWatchdog();
      clearSearchTimers();
      stopDataChannelWatchdog();
      closeConnectionsSilently();
      media.stopStream();
      clearChat();

      isConnectingRef.current = false;
      isSkippedByRemoteRef.current = false;
      pendingTargetRef.current = null;
      setSyncedRemotePeer(null);

      emitStatus('available');
      setSyncedUiState('lobby');
      notify(reason, 'warning');
      requestPeersSync();
    },
    [
      clearGhostWatchdog,
      clearSearchTimers,
      stopDataChannelWatchdog,
      closeConnectionsSilently,
      media,
      clearChat,
      setSyncedRemotePeer,
      emitStatus,
      setSyncedUiState,
      notify,
      requestPeersSync,
    ]
  );

  const startDataChannelWatchdog = useCallback(() => {
    stopDataChannelWatchdog();
    lastRemoteActivityRef.current = Date.now();

    dcPingRef.current = setInterval(() => {
      const conn = currentConnRef.current;
      if (uiStateRef.current !== 'connected' || !conn || !conn.open) return;
      try {
        conn.send({ type: 'ping', ts: Date.now() });
      } catch {
        handleRemoteDisconnect('Gagal mengirim sinyal ping ke lawan bicara. Koneksi terputus.');
      }
    }, DC_PING_INTERVAL_MS);

    dcLivenessRef.current = setInterval(() => {
      if (uiStateRef.current !== 'connected') {
        stopDataChannelWatchdog();
        return;
      }
      if (Date.now() - lastRemoteActivityRef.current > DC_TIMEOUT_MS) {
        handleRemoteDisconnect(
          'Lawan bicara terputus secara mendadak (tidak ada respons lebih dari 7 detik).'
        );
      }
    }, 1000);
  }, [stopDataChannelWatchdog, handleRemoteDisconnect]);

  // ---------------------------------------------------------------------------
  // Random Match Queue (Socket.io join-queue / leave-queue / skip-peer)
  // ---------------------------------------------------------------------------

  const cancelSearch = useCallback(
    (message = 'Pencarian dibatalkan.', notifType = 'info') => {
      searchTokenRef.current += 1;
      isSkippedByRemoteRef.current = false;
      clearSearchTimers();
      clearGhostWatchdog();
      closeConnectionsSilently();
      isConnectingRef.current = false;
      pendingTargetRef.current = null;
      setSyncedRemotePeer(null);

      socket?.emit('leave-queue');
      media.stopStream();
      setSyncedUiState('lobby');
      if (message) {
        notify(message, notifType);
      }
      requestPeersSync();
    },
    [
      clearSearchTimers,
      clearGhostWatchdog,
      closeConnectionsSilently,
      setSyncedRemotePeer,
      socket,
      media,
      setSyncedUiState,
      notify,
      requestPeersSync,
    ]
  );

  const startRandomSearch = useCallback(
    async (excludeNim = null, customStatusText = null) => {
      if (!myPeerId || !peerRef.current) {
        notify('Peer ID belum siap. Tunggu beberapa saat lalu coba lagi.', 'warning');
        return;
      }
      if (!socket?.connected) {
        notify('Koneksi Socket.io ke server belum tersambung.', 'warning');
        return;
      }
      if (currentConnRef.current?.open) {
        return;
      }

      clearSearchTimers();
      clearGhostWatchdog();

      const myToken = ++searchTokenRef.current;
      let remaining = Math.ceil(SEARCH_MAX_TIMEOUT_MS / 1000);

      setSearchingStatus(customStatusText || 'Mencari peer yang tersedia...');
      setCountdown(remaining);
      setSyncedUiState('searching');

      // Akuisisi media aman (Video+Audio -> Audio -> Text-only)
      await media.acquireStream();

      if (myToken !== searchTokenRef.current || uiStateRef.current !== 'searching') {
        if (uiStateRef.current === 'lobby') {
          media.stopStream();
        }
        return;
      }

      isSkippedByRemoteRef.current = false;

      searchCountdownRef.current = setInterval(() => {
        remaining = Math.max(0, remaining - 1);
        setCountdown(remaining);
      }, 1000);

      searchTimeoutRef.current = setTimeout(() => {
        if (myToken !== searchTokenRef.current || uiStateRef.current !== 'searching') return;
        cancelSearch(
          'Belum ada peer yang tersedia dalam 20 detik. Pencarian dihentikan dan kamera dimatikan.',
          'warning'
        );
      }, SEARCH_MAX_TIMEOUT_MS);

      socket.emit('join-queue', { excludeNim });
    },
    [
      myPeerId,
      peerRef,
      socket,
      clearSearchTimers,
      clearGhostWatchdog,
      setSyncedUiState,
      media,
      cancelSearch,
      notify,
    ]
  );

  const handleSkippedByRemote = useCallback(
    (skippedPeerNim) => {
      if (isSkippedByRemoteRef.current) return;
      if (uiStateRef.current !== 'connected' && !currentConnRef.current && !currentCallRef.current) {
        return;
      }

      isSkippedByRemoteRef.current = true;

      clearGhostWatchdog();
      clearSearchTimers();
      stopDataChannelWatchdog();
      closeConnectionsSilently();
      clearChat();

      isConnectingRef.current = false;
      pendingTargetRef.current = null;
      setSyncedRemotePeer(null);

      const skipMessage = 'Lawan melewati obrolan. Mencari peer berikutnya...';
      notify(skipMessage, 'info');

      // Pertahankan kamera/localStream aktif & langsung masuk antrean pencarian berikutnya
      startRandomSearch(skippedPeerNim || null, skipMessage);
    },
    [
      clearGhostWatchdog,
      clearSearchTimers,
      stopDataChannelWatchdog,
      closeConnectionsSilently,
      clearChat,
      setSyncedRemotePeer,
      notify,
      startRandomSearch,
    ]
  );

  // ---------------------------------------------------------------------------
  // Media Calls & DataConnection Lifecycle
  // ---------------------------------------------------------------------------

  const setupMediaCallHandlers = useCallback(
    (call) => {
      call.on('stream', (incomingRemoteStream) => {
        if (call !== currentCallRef.current) return;
        setRemoteStream(incomingRemoteStream);
      });

      call.on('close', () => {
        if (call !== currentCallRef.current) return;
        if (isSkippedByRemoteRef.current) return;
        handleRemoteDisconnect('Panggilan media dengan lawan bicara berakhir.');
      });

      call.on('error', () => {
        if (call !== currentCallRef.current) return;
        if (isSkippedByRemoteRef.current) return;
        handleRemoteDisconnect('Terjadi gangguan pada koneksi media lawan bicara.');
      });
    },
    [handleRemoteDisconnect]
  );

  const initiateMediaCall = useCallback(
    (targetPeerId) => {
      const currentPeer = peerRef.current;
      const stream = media.localStreamRef.current;
      if (!currentPeer || !stream || !targetPeerId) return;

      try {
        const call = currentPeer.call(targetPeerId, stream);
        if (!call) return;
        currentCallRef.current = call;
        setupMediaCallHandlers(call);
      } catch {
        appendSystemMessage(
          'Panggilan video/audio gagal dimulai. Kamu tetap dapat menggunakan chat teks & file.'
        );
      }
    },
    [peerRef, media.localStreamRef, setupMediaCallHandlers, appendSystemMessage]
  );

  const handleIncomingMediaCall = useCallback(
    async (incomingCall) => {
      const remoteId = incomingCall.peer;

      if (
        uiStateRef.current === 'connected' &&
        currentConnRef.current?.open &&
        currentConnRef.current.peer !== remoteId
      ) {
        try {
          incomingCall.close();
        } catch {
          // ignore
        }
        return;
      }

      if (!media.localStreamRef.current && media.mediaModeRef.current === 'none') {
        await media.acquireStream();
      }

      if (currentConnRef.current && currentConnRef.current.peer !== remoteId) {
        try {
          incomingCall.close();
        } catch {
          // ignore
        }
        return;
      }

      currentCallRef.current = incomingCall;
      setupMediaCallHandlers(incomingCall);

      try {
        if (media.localStreamRef.current) {
          incomingCall.answer(media.localStreamRef.current);
        } else {
          incomingCall.answer();
        }
      } catch {
        // ignore
      }
    },
    [media, setupMediaCallHandlers]
  );

  const handleIncomingDataPayload = useCallback(
    (conn, data) => {
      if (!data || typeof data !== 'object') {
        if (typeof data === 'string' && data.trim() !== '') {
          appendMessage({
            kind: 'text',
            role: 'peer',
            sender: remotePeerRef.current?.name || 'Lawan Bicara',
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

        case 'skipped':
          handleSkippedByRemote(conn.peer);
          return;

        case 'bye':
          handleRemoteDisconnect('Lawan bicara mengakhiri panggilan.');
          return;

        case 'busy':
          clearGhostWatchdog();
          clearSearchTimers();
          closeConnectionsSilently();
          media.stopStream();
          isConnectingRef.current = false;
          pendingTargetRef.current = null;
          setSyncedRemotePeer(null);
          emitStatus('available');
          setSyncedUiState('lobby');
          notify('Peer tersebut sedang sibuk dalam panggilan lain.', 'warning');
          requestPeersSync();
          return;

        case 'meta': {
          const remoteUser = data.user || {};
          const known = onlinePeersRef.current.find(
            (p) => p.peer_id === conn.peer || p.nim === conn.peer
          );
          const resolvedNim =
            remoteUser.peerNim ||
            remoteUser.nim ||
            remotePeerRef.current?.nim ||
            known?.nim ||
            conn.peer;

          setSyncedRemotePeer({
            peer_id: conn.peer,
            user_id: remoteUser.userId || remotePeerRef.current?.user_id || known?.user_id || null,
            name: remoteUser.name || remotePeerRef.current?.name || known?.name || 'Mahasiswa USU',
            nim: resolvedNim,
            display_nim: remoteUser.nim || '',
            faculty: remoteUser.faculty || remotePeerRef.current?.faculty || known?.faculty || '',
            relationship_status:
              remotePeerRef.current?.relationship_status || known?.relationship_status || 'none',
            friendship_id: remotePeerRef.current?.friendship_id || known?.friendship_id || null,
          });

          checkRemoteFriendshipStatus(resolvedNim);

          // Jika initiator tidak punya kamera/mic (text-only), responder tetap kirim media
          if (data.hasMedia === false && media.localStreamRef.current && !currentCallRef.current) {
            initiateMediaCall(conn.peer);
          }
          return;
        }

        case 'chat': {
          const text = typeof data.text === 'string' ? data.text : '';
          if (text.trim()) {
            appendMessage({
              kind: 'text',
              role: 'peer',
              sender: data.senderName || remotePeerRef.current?.name || 'Lawan Bicara',
              text,
              timestamp: data.timestamp || Date.now(),
            });
          }
          return;
        }

        case 'file': {
          const fileName = String(data.fileName || 'file-diterima');
          const fileType = String(data.fileType || 'application/octet-stream');
          const blob = decodeIncomingFileBlob(data.fileData, fileType);
          if (!blob) {
            appendSystemMessage(`Gagal memproses file masuk: ${fileName}`);
            return;
          }
          const objectUrl = URL.createObjectURL(blob);
          objectUrlsRef.current.push(objectUrl);

          appendMessage({
            kind: 'file',
            role: 'peer',
            sender: data.senderName || remotePeerRef.current?.name || 'Lawan Bicara',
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
    [
      appendMessage,
      appendSystemMessage,
      handleSkippedByRemote,
      handleRemoteDisconnect,
      clearGhostWatchdog,
      clearSearchTimers,
      closeConnectionsSilently,
      media,
      setSyncedRemotePeer,
      emitStatus,
      setSyncedUiState,
      notify,
      requestPeersSync,
      checkRemoteFriendshipStatus,
      initiateMediaCall,
    ]
  );

  const setupDataConnectionHandlers = useCallback(
    (conn, isInitiator) => {
      conn.on('open', async () => {
        if (conn !== currentConnRef.current) return;

        clearGhostWatchdog();
        clearSearchTimers();
        isConnectingRef.current = false;
        isSkippedByRemoteRef.current = false;
        pendingTargetRef.current = null;

        if (!media.localStreamRef.current && media.mediaModeRef.current === 'none') {
          await media.acquireStream();
        }

        if (conn !== currentConnRef.current || !conn.open) {
          if (uiStateRef.current === 'lobby') media.stopStream();
          return;
        }

        clearChat();
        setSyncedUiState('connected');
        emitStatus('busy', { partnerNim: conn.peer });

        checkRemoteFriendshipStatus(remotePeerRef.current?.nim || conn.peer);

        appendSystemMessage(
          'Terhubung secara Peer-to-Peer. Pesan dan file dikirim langsung tanpa disimpan di server.'
        );

        try {
          conn.send({
            type: 'meta',
            user: buildLocalMetadata(),
            hasMedia: Boolean(media.localStreamRef.current),
          });
        } catch {
          // ignore
        }

        startDataChannelWatchdog();

        if (isInitiator && media.localStreamRef.current && !currentCallRef.current) {
          initiateMediaCall(conn.peer);
        }
      });

      conn.on('data', (data) => {
        if (conn !== currentConnRef.current) return;
        lastRemoteActivityRef.current = Date.now();
        handleIncomingDataPayload(conn, data);
      });

      conn.on('close', () => {
        if (conn !== currentConnRef.current) return;
        if (isSkippedByRemoteRef.current) return;

        if (isConnectingRef.current) {
          clearGhostWatchdog();
          clearSearchTimers();
          closeConnectionsSilently();
          media.stopStream();
          isConnectingRef.current = false;
          pendingTargetRef.current = null;
          setSyncedRemotePeer(null);
          emitStatus('available');
          setSyncedUiState('lobby');
          notify('Peer menutup koneksi sebelum tersambung.', 'warning');
          requestPeersSync();
          return;
        }

        handleRemoteDisconnect('Lawan bicara telah memutus koneksi.');
      });

      conn.on('error', () => {
        if (conn !== currentConnRef.current) return;
        if (isSkippedByRemoteRef.current) return;

        if (isConnectingRef.current) {
          clearGhostWatchdog();
          clearSearchTimers();
          closeConnectionsSilently();
          media.stopStream();
          isConnectingRef.current = false;
          pendingTargetRef.current = null;
          setSyncedRemotePeer(null);
          emitStatus('available');
          setSyncedUiState('lobby');
          notify('Gagal tersambung ke peer tujuan.', 'error');
          requestPeersSync();
          return;
        }

        handleRemoteDisconnect('Terjadi kesalahan pada koneksi P2P dengan lawan bicara.');
      });
    },
    [
      clearGhostWatchdog,
      clearSearchTimers,
      media,
      clearChat,
      setSyncedUiState,
      emitStatus,
      checkRemoteFriendshipStatus,
      appendSystemMessage,
      buildLocalMetadata,
      startDataChannelWatchdog,
      initiateMediaCall,
      handleIncomingDataPayload,
      closeConnectionsSilently,
      setSyncedRemotePeer,
      notify,
      requestPeersSync,
      handleRemoteDisconnect,
    ]
  );

  const initiateOutgoingConnection = useCallback(
    (targetPeerId, peerInfo = null) => {
      const currentPeer = peerRef.current;
      if (!currentPeer || !targetPeerId || targetPeerId === myPeerId) return;

      clearGhostWatchdog();
      isConnectingRef.current = true;
      isSkippedByRemoteRef.current = false;
      pendingTargetRef.current = targetPeerId;

      const known = onlinePeersRef.current.find(
        (p) => p.peer_id === targetPeerId || p.nim === targetPeerId
      );

      setSyncedRemotePeer({
        peer_id: targetPeerId,
        user_id: peerInfo?.user_id || known?.user_id || null,
        name: peerInfo?.name || known?.name || 'Mahasiswa USU',
        nim: peerInfo?.nim || known?.nim || targetPeerId,
        display_nim: peerInfo?.display_nim || '',
        faculty: peerInfo?.faculty || known?.faculty || '',
        relationship_status: peerInfo?.relationship_status || known?.relationship_status || 'none',
        friendship_id: peerInfo?.friendship_id || known?.friendship_id || null,
      });

      let conn;
      try {
        conn = currentPeer.connect(targetPeerId, {
          reliable: true,
          metadata: buildLocalMetadata(),
        });
      } catch {
        isConnectingRef.current = false;
        pendingTargetRef.current = null;
        media.stopStream();
        emitStatus('available');
        setSyncedUiState('lobby');
        notify('Gagal membuka koneksi DataChannel ke peer tujuan.', 'error');
        return;
      }

      currentConnRef.current = conn;

      // Ghost Peer Watchdog (6 detik)
      ghostWatchdogRef.current = setTimeout(() => {
        if (conn !== currentConnRef.current) return;
        if (!conn.open) {
          clearGhostWatchdog();
          clearSearchTimers();
          closeConnectionsSilently();
          media.stopStream();
          isConnectingRef.current = false;
          pendingTargetRef.current = null;
          setSyncedRemotePeer(null);
          emitStatus('available');
          setSyncedUiState('lobby');
          notify(
            'Peer tidak merespons dalam 6 detik (Ghost Peer / Offline). Koneksi dibatalkan.',
            'warning'
          );
          requestPeersSync();
        }
      }, GHOST_WATCHDOG_MS);

      setupDataConnectionHandlers(conn, true);
    },
    [
      peerRef,
      myPeerId,
      clearGhostWatchdog,
      setSyncedRemotePeer,
      buildLocalMetadata,
      media,
      emitStatus,
      setSyncedUiState,
      notify,
      clearSearchTimers,
      closeConnectionsSilently,
      requestPeersSync,
      setupDataConnectionHandlers,
    ]
  );

  const handleIncomingDataConnection = useCallback(
    (incomingConn) => {
      const remoteId = incomingConn.peer;

      if (
        uiStateRef.current === 'connected' &&
        currentConnRef.current?.open &&
        currentConnRef.current.peer !== remoteId
      ) {
        incomingConn.on('open', () => {
          try {
            incomingConn.send({ type: 'busy' });
          } catch {
            // ignore
          }
          setTimeout(() => {
            try {
              incomingConn.close();
            } catch {
              // ignore
            }
          }, 80);
        });
        return;
      }

      // Glare tie-breaker saat direct call bersamaan
      if (
        isConnectingRef.current &&
        pendingTargetRef.current === remoteId &&
        currentConnRef.current &&
        currentConnRef.current !== incomingConn
      ) {
        if (myPeerId && myPeerId < remoteId) {
          incomingConn.on('open', () => {
            try {
              incomingConn.close();
            } catch {
              // ignore
            }
          });
          return;
        }
        clearGhostWatchdog();
        const outgoing = currentConnRef.current;
        currentConnRef.current = null;
        try {
          outgoing.close();
        } catch {
          // ignore
        }
      }

      searchTokenRef.current += 1;
      clearSearchTimers();
      clearGhostWatchdog();

      isConnectingRef.current = true;
      isSkippedByRemoteRef.current = false;
      pendingTargetRef.current = remoteId;
      currentConnRef.current = incomingConn;

      const meta = incomingConn.metadata || {};
      const known = onlinePeersRef.current.find((p) => p.peer_id === remoteId || p.nim === remoteId);

      setSyncedRemotePeer({
        peer_id: remoteId,
        user_id: meta.userId || remotePeerRef.current?.user_id || known?.user_id || null,
        name: meta.name || remotePeerRef.current?.name || known?.name || 'Mahasiswa USU',
        nim: meta.peerNim || meta.nim || remotePeerRef.current?.nim || known?.nim || remoteId,
        display_nim: meta.nim || remotePeerRef.current?.display_nim || '',
        faculty: meta.faculty || remotePeerRef.current?.faculty || known?.faculty || '',
        relationship_status:
          remotePeerRef.current?.relationship_status || known?.relationship_status || 'none',
        friendship_id: remotePeerRef.current?.friendship_id || known?.friendship_id || null,
      });

      ghostWatchdogRef.current = setTimeout(() => {
        if (incomingConn !== currentConnRef.current) return;
        if (!incomingConn.open) {
          clearGhostWatchdog();
          closeConnectionsSilently();
          media.stopStream();
          isConnectingRef.current = false;
          pendingTargetRef.current = null;
          setSyncedRemotePeer(null);
          emitStatus('available');
          setSyncedUiState('lobby');
          notify('Koneksi masuk tidak dapat diselesaikan (timeout 6 detik).', 'warning');
          requestPeersSync();
        }
      }, GHOST_WATCHDOG_MS);

      setupDataConnectionHandlers(incomingConn, false);
    },
    [
      myPeerId,
      clearGhostWatchdog,
      clearSearchTimers,
      setSyncedRemotePeer,
      closeConnectionsSilently,
      media,
      emitStatus,
      setSyncedUiState,
      notify,
      requestPeersSync,
      setupDataConnectionHandlers,
    ]
  );

  // Hubungkan langsung ke peer dari daftar Lobby
  const connectDirectlyToPeer = useCallback(
    async (targetPeerId, peerInfo = null) => {
      if (!myPeerId || !peerRef.current) {
        notify('Peer ID kamu belum siap.', 'warning');
        return;
      }
      if (targetPeerId === myPeerId) {
        notify('Tidak bisa terhubung ke Peer ID milik sendiri.', 'warning');
        return;
      }
      if (isConnectingRef.current || uiStateRef.current === 'connected') {
        notify('Kamu sedang dalam proses koneksi atau panggilan aktif.', 'warning');
        return;
      }

      clearSearchTimers();
      const myToken = ++searchTokenRef.current;
      let remaining = Math.ceil(GHOST_WATCHDOG_MS / 1000);

      setSearchingStatus(`Menghubungi ${peerInfo?.name || targetPeerId}...`);
      setCountdown(remaining);
      setSyncedUiState('searching');

      await media.acquireStream();

      if (myToken !== searchTokenRef.current || uiStateRef.current !== 'searching') {
        if (uiStateRef.current === 'lobby') media.stopStream();
        return;
      }

      searchCountdownRef.current = setInterval(() => {
        remaining = Math.max(0, remaining - 1);
        setCountdown(remaining);
      }, 1000);

      initiateOutgoingConnection(targetPeerId, peerInfo);
    },
    [
      myPeerId,
      peerRef,
      notify,
      clearSearchTimers,
      setSyncedUiState,
      media,
      initiateOutgoingConnection,
    ]
  );

  // ---------------------------------------------------------------------------
  // Connected Controls: Next/Skip & End Call
  // ---------------------------------------------------------------------------

  const endCall = useCallback(() => {
    const partnerNim = currentConnRef.current?.peer || remotePeerRef.current?.nim || null;
    isSkippedByRemoteRef.current = false;

    if (currentConnRef.current?.open) {
      try {
        currentConnRef.current.send({ type: 'bye' });
      } catch {
        // ignore
      }
    }

    socket?.emit('match-ended', { partnerNim });

    clearGhostWatchdog();
    clearSearchTimers();
    stopDataChannelWatchdog();
    closeConnectionsSilently(100);
    media.stopStream();
    clearChat();

    isConnectingRef.current = false;
    pendingTargetRef.current = null;
    setSyncedRemotePeer(null);

    setSyncedUiState('lobby');
    notify('Panggilan telah diakhiri.', 'info');
    requestPeersSync();
  }, [
    socket,
    clearGhostWatchdog,
    clearSearchTimers,
    stopDataChannelWatchdog,
    closeConnectionsSilently,
    media,
    clearChat,
    setSyncedRemotePeer,
    setSyncedUiState,
    notify,
    requestPeersSync,
  ]);

  const nextPeer = useCallback(() => {
    const previousPeerId = currentConnRef.current?.peer || remotePeerRef.current?.nim || null;

    if (currentConnRef.current?.open) {
      try {
        currentConnRef.current.send({ type: 'skipped' });
      } catch {
        // ignore
      }
    }

    socket?.emit('skip-peer', { partnerNim: previousPeerId });

    clearGhostWatchdog();
    clearSearchTimers();
    stopDataChannelWatchdog();
    closeConnectionsSilently(150);
    clearChat();

    isConnectingRef.current = false;
    isSkippedByRemoteRef.current = false;
    pendingTargetRef.current = null;
    setSyncedRemotePeer(null);

    startRandomSearch(previousPeerId, 'Mencari peer berikutnya...');
  }, [
    socket,
    clearGhostWatchdog,
    clearSearchTimers,
    stopDataChannelWatchdog,
    closeConnectionsSilently,
    clearChat,
    setSyncedRemotePeer,
    startRandomSearch,
  ]);

  // ---------------------------------------------------------------------------
  // Chat Teks & Kirim File P2P + Add Friend saat Connected
  // ---------------------------------------------------------------------------

  const sendTextMessage = useCallback(
    (text) => {
      const conn = currentConnRef.current;
      const trimmed = String(text || '').trim();
      if (!trimmed) return false;
      if (!conn || !conn.open) {
        notify('Belum terhubung ke peer. Pesan tidak dapat dikirim.', 'warning');
        return false;
      }

      const timestamp = Date.now();
      try {
        conn.send({
          type: 'chat',
          text: trimmed,
          senderName: getLocalDisplayName(),
          timestamp,
        });
        appendMessage({
          kind: 'text',
          role: 'me',
          sender: 'Kamu',
          text: trimmed,
          timestamp,
        });
        return true;
      } catch {
        notify('Gagal mengirim pesan teks melalui DataChannel.', 'error');
        return false;
      }
    },
    [notify, getLocalDisplayName, appendMessage]
  );

  const sendFileMessage = useCallback(
    async (file) => {
      const conn = currentConnRef.current;
      if (!file) return false;
      if (!conn || !conn.open) {
        notify('Koneksi terputus sebelum file dikirim.', 'warning');
        return false;
      }
      if (file.size > MAX_FILE_SIZE_BYTES) {
        notify(
          `Ukuran file terlalu besar (${formatBytes(file.size)}). Batas maksimal transfer P2P adalah ${formatBytes(MAX_FILE_SIZE_BYTES)}.`,
          'warning'
        );
        return false;
      }

      setIsSendingFile(true);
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
          senderName: getLocalDisplayName(),
          timestamp,
        });

        const localBlob = new Blob([arrayBuffer], { type: fileType });
        const localUrl = URL.createObjectURL(localBlob);
        objectUrlsRef.current.push(localUrl);

        appendMessage({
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
        notify('Gagal membaca atau mengirim file melalui P2P.', 'error');
        return false;
      } finally {
        setIsSendingFile(false);
      }
    },
    [notify, getLocalDisplayName, appendMessage]
  );

  const handleConnectedFriendAction = useCallback(async () => {
    const info = remotePeerRef.current;
    const targetNim = info?.nim || info?.peer_id || currentConnRef.current?.peer;
    if (!targetNim) return;

    try {
      if (info?.relationship_status === 'pending_received') {
        const { data } = await api.post('/friends/respond', {
          friendship_id: info.friendship_id || undefined,
          nim: targetNim,
          status: 'accepted',
        });
        if (data?.ok) {
          notify(data.message || 'Permintaan pertemanan diterima!', 'success');
          setRemotePeer((prev) => {
            if (!prev) return prev;
            const next = { ...prev, relationship_status: 'accepted' };
            remotePeerRef.current = next;
            return next;
          });
          refreshFriends();
        }
      } else {
        const { data } = await api.post('/friends/request', { nim: targetNim });
        if (data?.ok) {
          const nextRel = data.relationship_status || 'pending_sent';
          notify(data.message || 'Permintaan pertemanan dikirim.', 'success');
          setRemotePeer((prev) => {
            if (!prev) return prev;
            const next = {
              ...prev,
              relationship_status: nextRel,
              friendship_id: data.friendship_id || prev.friendship_id,
            };
            remotePeerRef.current = next;
            return next;
          });
          refreshFriends();
        }
      }
    } catch (err) {
      notify(err.response?.data?.message || 'Gagal memproses permintaan pertemanan.', 'error');
    }
  }, [notify, refreshFriends]);

  // ---------------------------------------------------------------------------
  // Register PeerContext & Socket.io Matchmaking Listeners
  // ---------------------------------------------------------------------------

  useEffect(() => {
    const unregister = registerMatchHandlers({
      onConnection: handleIncomingDataConnection,
      onCall: handleIncomingMediaCall,
      onPeerUnavailable: () => {
        if (isConnectingRef.current || pendingTargetRef.current) {
          clearGhostWatchdog();
          clearSearchTimers();
          closeConnectionsSilently();
          media.stopStream();
          isConnectingRef.current = false;
          pendingTargetRef.current = null;
          setSyncedRemotePeer(null);
          emitStatus('available');
          setSyncedUiState('lobby');
          notify('Peer tujuan tidak tersedia atau sudah offline.', 'warning');
          requestPeersSync();
        }
      },
    });
    return unregister;
  }, [
    registerMatchHandlers,
    handleIncomingDataConnection,
    handleIncomingMediaCall,
    clearGhostWatchdog,
    clearSearchTimers,
    closeConnectionsSilently,
    media,
    setSyncedRemotePeer,
    emitStatus,
    setSyncedUiState,
    notify,
    requestPeersSync,
  ]);

  useEffect(() => {
    if (!socket) return;

    const onMatchFound = ({ isInitiator, peer: matchedPeer }) => {
      if (uiStateRef.current !== 'searching' || !matchedPeer?.peer_id) return;

      clearSearchTimers();
      setSearchingStatus('Peer ditemukan! Membangun koneksi P2P...');
      setSyncedRemotePeer(matchedPeer);

      if (isInitiator) {
        initiateOutgoingConnection(matchedPeer.peer_id, matchedPeer);
      } else {
        // Responder menunggu koneksi masuk dari initiator dengan Ghost Watchdog 6 detik
        clearGhostWatchdog();
        isConnectingRef.current = true;
        pendingTargetRef.current = matchedPeer.peer_id;
        ghostWatchdogRef.current = setTimeout(() => {
          if (uiStateRef.current === 'searching' && !currentConnRef.current?.open) {
            clearGhostWatchdog();
            closeConnectionsSilently();
            media.stopStream();
            isConnectingRef.current = false;
            pendingTargetRef.current = null;
            setSyncedRemotePeer(null);
            emitStatus('available');
            setSyncedUiState('lobby');
            notify('Koneksi match tidak tersambung dalam 6 detik. Silakan coba lagi.', 'warning');
          }
        }, GHOST_WATCHDOG_MS);
      }
    };

    const onSkipPeer = ({ skippedBy }) => {
      handleSkippedByRemote(skippedBy);
    };

    const onPartnerDisconnected = ({ message }) => {
      handleRemoteDisconnect(message || 'Lawan bicara terputus secara mendadak.');
    };

    const onPartnerEnded = ({ message }) => {
      handleRemoteDisconnect(message || 'Lawan bicara mengakhiri panggilan.');
    };

    socket.on('match-found', onMatchFound);
    socket.on('skip-peer', onSkipPeer);
    socket.on('partner-disconnected', onPartnerDisconnected);
    socket.on('partner-ended', onPartnerEnded);

    return () => {
      socket.off('match-found', onMatchFound);
      socket.off('skip-peer', onSkipPeer);
      socket.off('partner-disconnected', onPartnerDisconnected);
      socket.off('partner-ended', onPartnerEnded);
    };
  }, [
    socket,
    clearSearchTimers,
    clearGhostWatchdog,
    setSyncedRemotePeer,
    initiateOutgoingConnection,
    closeConnectionsSilently,
    media,
    emitStatus,
    setSyncedUiState,
    notify,
    handleSkippedByRemote,
    handleRemoteDisconnect,
  ]);

  // Cleanup saat berpindah dari halaman /matching atau menutup tab
  useEffect(() => {
    const handleBeforeUnload = () => {
      if (currentConnRef.current?.open) {
        try {
          currentConnRef.current.send({ type: 'bye' });
        } catch {
          // ignore
        }
      }
    };

    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload);
      if (uiStateRef.current === 'searching') {
        socket?.emit('leave-queue');
      } else if (uiStateRef.current === 'connected') {
        if (currentConnRef.current?.open) {
          try {
            currentConnRef.current.send({ type: 'bye' });
          } catch {
            // ignore
          }
        }
        socket?.emit('match-ended', {
          partnerNim: currentConnRef.current?.peer || remotePeerRef.current?.nim || null,
        });
      }
      clearSearchTimers();
      clearGhostWatchdog();
      stopDataChannelWatchdog();
      closeConnectionsSilently();
      clearChat();
    };
  }, [
    socket,
    clearSearchTimers,
    clearGhostWatchdog,
    stopDataChannelWatchdog,
    closeConnectionsSilently,
    clearChat,
  ]);

  return {
    uiState,
    peer,
    myPeerId,
    peerStatus,
    peerError,
    retryPeerConnection,
    searchingStatus,
    countdown,
    remotePeer,
    remoteStream,
    messages,
    isSendingFile,
    media,
    startRandomSearch,
    cancelSearch,
    connectDirectlyToPeer,
    nextPeer,
    endCall,
    sendTextMessage,
    sendFileMessage,
    handleConnectedFriendAction,
  };
}
