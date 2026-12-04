import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import Peer from 'peerjs';
import { useAuth } from './AuthContext';
import { useNotification } from './NotificationContext';

const PeerContext = createContext(null);

function buildPeerOptions(iceServers) {
  const options = {};

  if (Array.isArray(iceServers) && iceServers.length > 0) {
    options.config = { iceServers };
  }

  const host = (import.meta.env.VITE_PEER_HOST || '').trim();
  const port = (import.meta.env.VITE_PEER_PORT || '').trim();
  const path = (import.meta.env.VITE_PEER_PATH || '').trim();
  const secure = (import.meta.env.VITE_PEER_SECURE || '').trim();

  if (host) {
    options.host = host;
    if (port) options.port = Number(port);
    if (path) options.path = path;
    if (secure !== '') options.secure = secure === 'true' || secure === '1';
  }

  return Object.keys(options).length > 0 ? options : undefined;
}

export function PeerProvider({ children }) {
  const { user, iceServers, isAuthenticated } = useAuth();
  const { notify } = useNotification();

  const peerRef = useRef(null);
  const myPeerIdRef = useRef(null);
  const unavailableRetryRef = useRef(0);
  const retryTimerRef = useRef(null);

  const matchHandlersRef = useRef({
    onConnection: null,
    onCall: null,
    onPeerUnavailable: null,
  });
  const directHandlersRef = useRef({
    onConnection: null,
    onPeerUnavailable: null,
  });

  const [peer, setPeer] = useState(null);
  const [myPeerId, setMyPeerId] = useState(null);
  const [peerStatus, setPeerStatus] = useState('offline'); // 'offline' | 'connecting' | 'online' | 'duplicate'
  const [peerError, setPeerError] = useState('');
  const [initSeed, setInitSeed] = useState(0);

  const destroyCurrentPeer = useCallback(() => {
    if (retryTimerRef.current) {
      clearTimeout(retryTimerRef.current);
      retryTimerRef.current = null;
    }
    if (peerRef.current) {
      try {
        peerRef.current.destroy();
      } catch {
        // Ignore teardown errors
      }
      peerRef.current = null;
    }
    myPeerIdRef.current = null;
    setPeer(null);
    setMyPeerId(null);
  }, []);

  useEffect(() => {
    const myNim = String(user?.nim || '').trim();

    if (!isAuthenticated || !myNim) {
      destroyCurrentPeer();
      setPeerStatus('offline');
      setPeerError('');
      unavailableRetryRef.current = 0;
      return;
    }

    let cancelled = false;

    const createInstance = () => {
      if (cancelled) return;
      destroyCurrentPeer();
      setPeerStatus('connecting');
      setPeerError('');

      const peerOptions = buildPeerOptions(iceServers);
      const instance = peerOptions ? new Peer(myNim, peerOptions) : new Peer(myNim);
      peerRef.current = instance;
      setPeer(instance);

      instance.on('open', (id) => {
        if (cancelled || peerRef.current !== instance) return;
        myPeerIdRef.current = id;
        unavailableRetryRef.current = 0;
        setMyPeerId(id);
        setPeerStatus('online');
        setPeerError('');
      });

      instance.on('connection', (incomingConn) => {
        if (cancelled || peerRef.current !== instance) return;
        const mode = incomingConn.metadata?.mode;

        if (mode === 'direct-chat') {
          if (directHandlersRef.current.onConnection) {
            directHandlersRef.current.onConnection(incomingConn);
          }
          return;
        }

        if (matchHandlersRef.current.onConnection) {
          matchHandlersRef.current.onConnection(incomingConn);
          return;
        }

        // Jika bukan halaman Matching dan bukan direct-chat, tolak secara bersih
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
      });

      instance.on('call', (incomingCall) => {
        if (cancelled || peerRef.current !== instance) return;
        if (matchHandlersRef.current.onCall) {
          matchHandlersRef.current.onCall(incomingCall);
          return;
        }
        try {
          incomingCall.close();
        } catch {
          // ignore
        }
      });

      instance.on('disconnected', () => {
        if (cancelled || peerRef.current !== instance) return;
        setPeerStatus('connecting');
        if (!instance.destroyed) {
          try {
            instance.reconnect();
          } catch {
            // ignore
          }
        }
      });

      instance.on('error', (err) => {
        if (cancelled || peerRef.current !== instance) return;
        const errType = err?.type || 'unknown';

        // Tangani unavailable-id khusus jika NIM sedang aktif di tab/perangkat lain
        if (errType === 'unavailable-id') {
          if (!myPeerIdRef.current && unavailableRetryRef.current < 1) {
            unavailableRetryRef.current += 1;
            setPeerStatus('connecting');
            try {
              instance.destroy();
            } catch {
              // ignore
            }
            retryTimerRef.current = setTimeout(() => {
              createInstance();
            }, 1000);
            return;
          }

          myPeerIdRef.current = null;
          setMyPeerId(null);
          setPeerStatus('duplicate');
          const msg = `Akun dengan NIM ${myNim} sedang aktif di tab atau perangkat lain. Tutup tab lain lalu klik "Coba Hubungkan Ulang".`;
          setPeerError(msg);
          notify(msg, 'warning', 0);
          return;
        }

        if (errType === 'peer-unavailable') {
          matchHandlersRef.current.onPeerUnavailable?.(err);
          directHandlersRef.current.onPeerUnavailable?.(err);
          return;
        }

        if (errType === 'network' || errType === 'server-error' || errType === 'socket-error') {
          setPeerStatus('offline');
          setPeerError('Koneksi ke server signaling PeerJS terganggu.');
          notify('Koneksi ke server signaling PeerJS terganggu. Mencoba menghubungkan ulang...', 'warning');
          return;
        }

        if (errType === 'disconnected') {
          setPeerStatus('connecting');
          return;
        }

        setPeerError(`Kendala PeerJS (${errType})`);
        notify(`Terjadi kendala PeerJS (${errType}).`, 'error');
      });
    };

    createInstance();

    const handleBeforeUnload = () => {
      if (peerRef.current && !peerRef.current.destroyed) {
        try {
          peerRef.current.destroy();
        } catch {
          // ignore
        }
      }
    };

    window.addEventListener('beforeunload', handleBeforeUnload);

    return () => {
      cancelled = true;
      window.removeEventListener('beforeunload', handleBeforeUnload);
      destroyCurrentPeer();
    };
  }, [isAuthenticated, user?.nim, iceServers, initSeed, destroyCurrentPeer, notify]);

  const retryPeerConnection = useCallback(() => {
    unavailableRetryRef.current = 0;
    setInitSeed((n) => n + 1);
  }, []);

  const registerMatchHandlers = useCallback((handlers) => {
    matchHandlersRef.current = {
      onConnection: handlers?.onConnection || null,
      onCall: handlers?.onCall || null,
      onPeerUnavailable: handlers?.onPeerUnavailable || null,
    };
    return () => {
      matchHandlersRef.current = {
        onConnection: null,
        onCall: null,
        onPeerUnavailable: null,
      };
    };
  }, []);

  const registerDirectHandlers = useCallback((handlers) => {
    directHandlersRef.current = {
      onConnection: handlers?.onConnection || null,
      onPeerUnavailable: handlers?.onPeerUnavailable || null,
    };
    return () => {
      directHandlersRef.current = {
        onConnection: null,
        onPeerUnavailable: null,
      };
    };
  }, []);

  const value = useMemo(
    () => ({
      peer,
      peerRef,
      myPeerId,
      peerStatus,
      peerError,
      retryPeerConnection,
      registerMatchHandlers,
      registerDirectHandlers,
    }),
    [
      peer,
      myPeerId,
      peerStatus,
      peerError,
      retryPeerConnection,
      registerMatchHandlers,
      registerDirectHandlers,
    ]
  );

  return <PeerContext.Provider value={value}>{children}</PeerContext.Provider>;
}

export function usePeer() {
  const ctx = useContext(PeerContext);
  if (!ctx) {
    throw new Error('usePeer must be used within PeerProvider');
  }
  return ctx;
}
