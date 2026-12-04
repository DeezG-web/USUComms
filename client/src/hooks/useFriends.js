import { useCallback, useEffect, useRef, useState } from 'react';
import api from '../api/axios';
import { useDirectMessages } from '../contexts/DirectMessagesContext';
import { useNotification } from '../contexts/NotificationContext';
import { useSocket } from '../contexts/SocketContext';

export function useFriends() {
  const { notify } = useNotification();
  const { onlineNims, friendStatusMap } = useSocket();
  const {
    friends,
    incomingRequests,
    sentRequests,
    counts,
    loadingFriends,
    refreshFriends,
  } = useDirectMessages();

  const [searchQuery, setSearchQuery] = useState('');
  const [rawSearchResults, setRawSearchResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [busyIds, setBusyIds] = useState({});

  const latestQueryRef = useRef('');

  const performSearch = useCallback(async (query) => {
    const q = String(query || '').trim();
    latestQueryRef.current = q;

    if (!q) {
      setRawSearchResults([]);
      setSearching(false);
      return;
    }

    setSearching(true);
    try {
      const { data } = await api.get(`/users/search?q=${encodeURIComponent(q)}`);
      if (latestQueryRef.current !== q) return;
      if (data?.ok && Array.isArray(data.users)) {
        setRawSearchResults(data.users);
      } else {
        setRawSearchResults([]);
      }
    } catch {
      if (latestQueryRef.current === q) {
        setRawSearchResults([]);
      }
    } finally {
      if (latestQueryRef.current === q) {
        setSearching(false);
      }
    }
  }, []);

  // Debounce 300ms saat mengetik
  useEffect(() => {
    const trimmed = searchQuery.trim();
    if (!trimmed) {
      latestQueryRef.current = '';
      setRawSearchResults([]);
      setSearching(false);
      return;
    }
    const timer = setTimeout(() => {
      performSearch(trimmed);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchQuery, performSearch]);

  // Perkaya hasil pencarian dengan status Online/Offline real-time dari Socket.io
  const searchResults = rawSearchResults.map((u) => {
    const nim = String(u.nim || '');
    const sock = friendStatusMap[nim];
    const isOnline = onlineNims.has(nim) || (sock ? Boolean(sock.is_online) : Boolean(u.is_online));
    return {
      ...u,
      is_online: isOnline,
      status: isOnline ? sock?.status || u.status || 'available' : 'offline',
    };
  });

  const sendFriendRequest = useCallback(
    async ({ userId, nim, identifier }) => {
      const busyKey = `req-${userId || nim || identifier}`;
      setBusyIds((prev) => ({ ...prev, [busyKey]: true }));
      try {
        const { data } = await api.post('/friends/request', {
          user_id: userId,
          nim,
          identifier,
        });
        if (data?.ok) {
          notify(data.message || 'Permintaan pertemanan berhasil dikirim.', 'success');
          await refreshFriends();
          if (latestQueryRef.current) {
            performSearch(latestQueryRef.current);
          }
          return data;
        }
        notify(data?.message || 'Gagal mengirim permintaan pertemanan.', 'error');
        return null;
      } catch (err) {
        notify(
          err.response?.data?.message || 'Terjadi kesalahan saat mengirim permintaan pertemanan.',
          'error'
        );
        return null;
      } finally {
        setBusyIds((prev) => ({ ...prev, [busyKey]: false }));
      }
    },
    [notify, refreshFriends, performSearch]
  );

  const respondFriendRequest = useCallback(
    async (friendshipId, status) => {
      const busyKey = `resp-${friendshipId}`;
      setBusyIds((prev) => ({ ...prev, [busyKey]: true }));
      try {
        const { data } = await api.post('/friends/respond', {
          friendship_id: friendshipId,
          status,
        });
        if (data?.ok) {
          notify(data.message || 'Status permintaan pertemanan diperbarui.', 'success');
          await refreshFriends();
          if (latestQueryRef.current) {
            performSearch(latestQueryRef.current);
          }
          return data;
        }
        notify(data?.message || 'Gagal memproses permintaan pertemanan.', 'error');
        return null;
      } catch (err) {
        notify(
          err.response?.data?.message || 'Gangguan jaringan saat memproses permintaan pertemanan.',
          'error'
        );
        return null;
      } finally {
        setBusyIds((prev) => ({ ...prev, [busyKey]: false }));
      }
    },
    [notify, refreshFriends, performSearch]
  );

  return {
    friends,
    incomingRequests,
    sentRequests,
    counts,
    loadingFriends,
    refreshFriends,
    searchQuery,
    setSearchQuery,
    searchResults,
    searching,
    performSearch,
    sendFriendRequest,
    respondFriendRequest,
    busyIds,
  };
}
