import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { io } from 'socket.io-client';
import { useAuth } from './AuthContext';
import { useNotification } from './NotificationContext';

const SocketContext = createContext(null);

const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || window.location.origin;

export function SocketProvider({ children }) {
  const { token, user } = useAuth();
  const { notify } = useNotification();

  const socketRef = useRef(null);
  const [socket, setSocket] = useState(null);
  const [isSocketConnected, setIsSocketConnected] = useState(false);
  const [onlinePeers, setOnlinePeers] = useState([]);
  const [onlineNims, setOnlineNims] = useState(() => new Set());
  const [friendStatusMap, setFriendStatusMap] = useState({});
  const [friendEventVersion, setFriendEventVersion] = useState(0);

  useEffect(() => {
    if (!token || !user?.nim) {
      if (socketRef.current) {
        socketRef.current.disconnect();
        socketRef.current = null;
      }
      setSocket(null);
      setIsSocketConnected(false);
      setOnlinePeers([]);
      setOnlineNims(new Set());
      setFriendStatusMap({});
      return;
    }

    const instance = io(SOCKET_URL, {
      auth: { token },
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 1200,
    });

    socketRef.current = instance;
    setSocket(instance);

    instance.on('connect', () => {
      setIsSocketConnected(true);
    });

    instance.on('disconnect', () => {
      setIsSocketConnected(false);
    });

    instance.on('connect_error', () => {
      setIsSocketConnected(false);
    });

    instance.on('presence:peers_update', (payload = {}) => {
      const peers = Array.isArray(payload.peers) ? payload.peers : [];
      const nims = Array.isArray(payload.onlineNims)
        ? payload.onlineNims
        : peers.map((p) => String(p.nim));

      setOnlinePeers(peers.filter((p) => String(p.nim) !== String(user.nim)));
      setOnlineNims(new Set(nims.map((n) => String(n))));

      const nextStatusMap = {};
      for (const peer of peers) {
        nextStatusMap[String(peer.nim)] = {
          is_online: true,
          status: peer.status || 'available',
        };
      }
      setFriendStatusMap((prev) => {
        const merged = { ...prev };
        for (const key of Object.keys(merged)) {
          if (!nextStatusMap[key]) {
            merged[key] = { is_online: false, status: 'offline' };
          }
        }
        return { ...merged, ...nextStatusMap };
      });
    });

    instance.on('presence:friend_status', (payload = {}) => {
      if (!payload?.nim) return;
      const key = String(payload.nim);
      const isOnline = Boolean(payload.is_online);

      setOnlineNims((prev) => {
        const next = new Set(prev);
        if (isOnline) next.add(key);
        else next.delete(key);
        return next;
      });

      setFriendStatusMap((prev) => ({
        ...prev,
        [key]: {
          is_online: isOnline,
          status: isOnline ? payload.status || 'available' : 'offline',
        },
      }));
    });

    instance.on('presence:duplicate_session', (payload = {}) => {
      if (payload?.message) {
        notify(payload.message, 'warning', 7000);
      }
    });

    instance.on('friend:request_received', (payload = {}) => {
      setFriendEventVersion((v) => v + 1);
      notify(payload?.message || 'Kamu menerima permintaan pertemanan baru!', 'info', 6000);
    });

    instance.on('friend:request_responded', (payload = {}) => {
      setFriendEventVersion((v) => v + 1);
      const type = payload?.status === 'accepted' ? 'success' : 'info';
      notify(payload?.message || 'Status permintaan pertemanan diperbarui.', type, 6000);
    });

    return () => {
      instance.removeAllListeners();
      instance.disconnect();
      if (socketRef.current === instance) {
        socketRef.current = null;
      }
      setSocket(null);
      setIsSocketConnected(false);
    };
  }, [token, user?.nim, notify]);

  const emitStatus = useCallback((status, extra = {}) => {
    if (socketRef.current?.connected) {
      socketRef.current.emit('presence:update_status', { status, ...extra });
    }
  }, []);

  const requestPeersSync = useCallback(() => {
    if (socketRef.current?.connected) {
      socketRef.current.emit('presence:sync');
    }
  }, []);

  const value = useMemo(
    () => ({
      socket,
      isSocketConnected,
      onlinePeers,
      onlineNims,
      friendStatusMap,
      friendEventVersion,
      emitStatus,
      requestPeersSync,
    }),
    [
      socket,
      isSocketConnected,
      onlinePeers,
      onlineNims,
      friendStatusMap,
      friendEventVersion,
      emitStatus,
      requestPeersSync,
    ]
  );

  return <SocketContext.Provider value={value}>{children}</SocketContext.Provider>;
}

export function useSocket() {
  const ctx = useContext(SocketContext);
  if (!ctx) {
    throw new Error('useSocket must be used within SocketProvider');
  }
  return ctx;
}
