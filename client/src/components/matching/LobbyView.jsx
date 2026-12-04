import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Check,
  Copy,
  MessageSquare,
  Phone,
  RefreshCw,
  Shield,
  Shuffle,
  UserPlus,
  Users,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useDirectMessages } from '../../contexts/DirectMessagesContext';
import { useNotification } from '../../contexts/NotificationContext';
import { useSocket } from '../../contexts/SocketContext';
import { useFriends } from '../../hooks/useFriends';
import StatusPill from '../common/StatusPill';

export default function LobbyView({
  myPeerId,
  peerStatus,
  peerError,
  onRetryPeer,
  onStartRandomMatch,
  onConnectDirectly,
}) {
  const { user, updateSettings } = useAuth();
  const { notify } = useNotification();
  const { onlinePeers, isSocketConnected, requestPeersSync } = useSocket();
  const { friends, incomingRequests, sentRequests, refreshFriends } = useDirectMessages();
  const { sendFriendRequest, respondFriendRequest } = useFriends();

  const [quickIdentifier, setQuickIdentifier] = useState('');
  const [quickBusy, setQuickBusy] = useState(false);
  const [quickFeedback, setQuickFeedback] = useState({ text: '', isError: false });

  const [showName, setShowName] = useState(user?.preferences?.show_name_in_match ?? true);
  const [showNim, setShowNim] = useState(user?.preferences?.show_nim_in_match ?? false);
  const [savingPrivacy, setSavingPrivacy] = useState(false);

  const canConnect = Boolean(myPeerId && peerStatus === 'online' && isSocketConnected);

  // Petakan relasi untuk peer online
  const friendNimSet = new Set(friends.map((f) => String(f.nim)));
  const incomingByNim = new Map(incomingRequests.map((r) => [String(r.nim), r]));
  const sentNimSet = new Set(sentRequests.map((r) => String(r.nim)));

  const enrichedOnlinePeers = onlinePeers.map((peerItem) => {
    const nim = String(peerItem.nim || peerItem.peer_id);
    let relationshipStatus = 'none';
    let friendshipId = null;

    if (friendNimSet.has(nim)) {
      relationshipStatus = 'accepted';
    } else if (incomingByNim.has(nim)) {
      relationshipStatus = 'pending_received';
      friendshipId = incomingByNim.get(nim).friendship_id;
    } else if (sentNimSet.has(nim)) {
      relationshipStatus = 'pending_sent';
    }

    return {
      ...peerItem,
      relationship_status: relationshipStatus,
      friendship_id: friendshipId,
    };
  });

  const handleCopyNim = async () => {
    const value = myPeerId || user?.nim;
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
      notify('NIM / Peer ID berhasil disalin ke clipboard.', 'success', 3000);
    } catch {
      notify(`Peer ID (NIM) kamu: ${value}`, 'info', 4000);
    }
  };

  const handleQuickAddSubmit = async (e) => {
    e.preventDefault();
    const identifier = quickIdentifier.trim();
    if (!identifier) {
      setQuickFeedback({ text: 'Masukkan NIM atau nama mahasiswa terlebih dahulu.', isError: true });
      return;
    }

    setQuickBusy(true);
    setQuickFeedback({ text: '', isError: false });
    try {
      const res = await sendFriendRequest({ identifier, nim: identifier });
      if (res?.ok) {
        setQuickIdentifier('');
        setQuickFeedback({
          text: res.message || 'Permintaan pertemanan berhasil dikirim.',
          isError: false,
        });
      } else {
        setQuickFeedback({
          text: 'Gagal mengirim permintaan. Pastikan NIM/nama benar.',
          isError: true,
        });
      }
    } finally {
      setQuickBusy(false);
    }
  };

  const handleSavePrivacy = async (e) => {
    e.preventDefault();
    setSavingPrivacy(true);
    try {
      await updateSettings({
        show_name_in_match: showName,
        show_nim_in_match: showNim,
        allow_friend_requests: user?.preferences?.allow_friend_requests ?? true,
        message_notifications: user?.preferences?.message_notifications ?? true,
      });
      notify('Pengaturan privasi Random Match berhasil disimpan.', 'success', 3500);
    } catch {
      notify('Gagal menyimpan pengaturan privasi.', 'error');
    } finally {
      setSavingPrivacy(false);
    }
  };

  const badgeVariant =
    peerStatus === 'online'
      ? 'online'
      : peerStatus === 'connecting'
        ? 'connecting'
        : 'offline';
  const badgeLabel =
    peerStatus === 'online'
      ? 'PeerJS Online'
      : peerStatus === 'duplicate'
        ? 'NIM Aktif di Tab Lain'
        : peerStatus === 'connecting'
          ? 'Menghubungkan PeerJS...'
          : 'PeerJS Offline';

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_295px]">
      {/* Kolom Utama */}
      <div className="flex min-w-0 flex-col gap-5">
        {/* Panel CTA Random Match */}
        <section className="rounded-2xl border border-border-soft bg-white p-5 shadow-[0_10px_32px_rgba(38,61,53,0.035)] sm:p-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <span className="text-[10px] font-extrabold tracking-[1.6px] text-sage">
              RANDOM CONNECTION
            </span>
            <div className="flex items-center gap-2">
              <StatusPill variant={badgeVariant} label={badgeLabel} />
              {(peerStatus === 'duplicate' || peerStatus === 'offline') && (
                <button
                  type="button"
                  onClick={onRetryPeer}
                  className="inline-flex h-7 items-center gap-1 rounded-lg bg-sage-soft px-2.5 text-[11px] font-bold text-sage hover:bg-surface"
                >
                  <RefreshCw className="h-3 w-3" />
                  Coba Lagi
                </button>
              )}
            </div>
          </div>

          {peerError && (
            <div className="mb-4 rounded-xl border border-[#efd9af] bg-[#fdf4e3] px-3.5 py-2.5 text-xs font-semibold text-[#8a5a18]">
              {peerError}
            </div>
          )}

          {/* Peer ID Bar */}
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border-soft bg-ivory px-4 py-3">
            <div className="min-w-0">
              <p className="text-[10px] font-bold text-body">Peer ID Kamu (NIM)</p>
              <p className="font-mono text-sm font-extrabold text-heading">
                {myPeerId || user?.nim || 'NIM belum diatur'}
              </p>
            </div>
            <button
              type="button"
              onClick={handleCopyNim}
              disabled={!myPeerId}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-sage-soft px-3.5 text-xs font-extrabold text-sage transition hover:bg-surface disabled:opacity-50"
            >
              <Copy className="h-3.5 w-3.5" />
              Salin NIM
            </button>
          </div>

          {/* Match Stage */}
          <div className="flex min-h-[260px] flex-col items-center justify-center py-4 text-center">
            <div className="mb-4 grid h-20 w-20 place-items-center rounded-[26px] bg-sage-soft text-sage shadow-[0_15px_35px_rgba(82,121,111,0.12)]">
              <Shuffle className="h-9 w-9" />
            </div>
            <h2 className="text-xl font-extrabold text-heading">Siap bertemu seseorang?</h2>
            <p className="mt-1.5 mb-5 max-w-md text-xs leading-relaxed text-body">
              Mulai koneksi Peer-to-Peer acak untuk video call, audio, chat teks, dan berbagi file
              langsung antar mahasiswa USU tanpa menyimpan riwayat chat di server.
            </p>
            <button
              type="button"
              disabled={!canConnect}
              onClick={() => onStartRandomMatch(null)}
              className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-sage px-6 text-xs font-extrabold text-white shadow-sm transition hover:-translate-y-0.5 hover:bg-sage-dark disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Shuffle className="h-4 w-4" />
              <span>Mulai Koneksi / Random Match</span>
            </button>
            <p className="mt-3 text-[11px] text-body">
              {canConnect
                ? 'PeerJS & Socket.io siap. Kamu bisa membatalkan pencarian kapan saja.'
                : 'Menunggu koneksi PeerJS & Socket.io siap...'}
            </p>
          </div>
        </section>

        {/* Direktori Peer Online & Teman Terverifikasi */}
        <section className="rounded-2xl border border-border-soft bg-white p-5 shadow-[0_10px_32px_rgba(38,61,53,0.035)] sm:p-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <span className="block text-[10px] font-extrabold tracking-[1.6px] text-sage">
                DIREKTORI PEER AKTIF (REAL-TIME)
              </span>
              <h3 className="mt-1 text-base font-extrabold text-heading">
                Daftar Peer Online &amp; Teman
              </h3>
            </div>
            <div className="flex items-center gap-2">
              <Link
                to="/friends"
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-border-soft bg-white px-3 text-xs font-extrabold text-heading hover:bg-sage-soft"
              >
                <Users className="h-3.5 w-3.5" />
                Kelola Teman
              </Link>
              <button
                type="button"
                onClick={() => {
                  requestPeersSync();
                  refreshFriends();
                }}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-sage-soft px-3 text-xs font-extrabold text-sage hover:bg-surface"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Segarkan
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
            {/* Peer Online */}
            <div>
              <div className="mb-2.5 flex items-center justify-between border-b border-[#eef1ea] pb-2">
                <h4 className="text-xs font-extrabold text-heading">Peer Online</h4>
                <span className="rounded-full bg-sage-soft px-2.5 py-0.5 text-[10px] font-extrabold text-sage">
                  {enrichedOnlinePeers.length}
                </span>
              </div>
              <div className="flex max-h-[300px] flex-col gap-2 overflow-y-auto pr-0.5">
                {enrichedOnlinePeers.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-border-soft bg-[#fafbf8] px-4 py-6 text-center text-xs text-body">
                    Belum ada peer lain yang online saat ini.
                  </div>
                ) : (
                  enrichedOnlinePeers.map((item) => (
                    <div
                      key={item.nim}
                      className="flex items-center justify-between gap-2.5 rounded-xl border border-border-soft bg-[#fbfcf8] p-3"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="truncate text-xs font-extrabold text-heading">
                            {item.name}
                          </span>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                              item.status === 'available'
                                ? 'bg-[#eaf3eb] text-[#3d6658]'
                                : 'bg-[#fdf4e3] text-[#8a5a18]'
                            }`}
                          >
                            {item.status === 'available'
                              ? 'Tersedia'
                              : item.status === 'searching'
                                ? 'Mencari'
                                : 'Sibuk'}
                          </span>
                          {item.relationship_status === 'accepted' && (
                            <span className="rounded-full bg-sage-soft px-2 py-0.5 text-[10px] font-bold text-sage">
                              ✓ Teman
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 truncate text-[11px] text-body">
                          {[item.faculty, item.nim].filter(Boolean).join(' · ')}
                        </p>
                      </div>

                      <div className="flex shrink-0 items-center gap-1.5">
                        {item.relationship_status === 'none' && (
                          <button
                            type="button"
                            onClick={() => sendFriendRequest({ nim: item.nim, userId: item.user_id })}
                            className="inline-flex h-8 items-center gap-1 rounded-lg border border-border-soft bg-white px-2.5 text-[11px] font-bold text-heading hover:bg-sage-soft"
                          >
                            <UserPlus className="h-3 w-3" />
                            Add
                          </button>
                        )}
                        {item.relationship_status === 'pending_received' && (
                          <button
                            type="button"
                            onClick={() => respondFriendRequest(item.friendship_id, 'accepted')}
                            className="inline-flex h-8 items-center gap-1 rounded-lg bg-sage-soft px-2.5 text-[11px] font-bold text-sage hover:bg-surface"
                          >
                            <Check className="h-3 w-3" />
                            Terima
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={!canConnect || item.status !== 'available'}
                          onClick={() => onConnectDirectly(item.peer_id, item)}
                          className="inline-flex h-8 items-center rounded-lg bg-sage px-3 text-[11px] font-extrabold text-white hover:bg-sage-dark disabled:cursor-not-allowed disabled:opacity-45"
                        >
                          Hubungkan
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Teman Terverifikasi */}
            <div>
              <div className="mb-2.5 flex items-center justify-between border-b border-[#eef1ea] pb-2">
                <h4 className="text-xs font-extrabold text-heading">Teman Terverifikasi</h4>
                <span className="rounded-full bg-sage-soft px-2.5 py-0.5 text-[10px] font-extrabold text-sage">
                  {friends.length}
                </span>
              </div>
              <div className="flex max-h-[300px] flex-col gap-2 overflow-y-auto pr-0.5">
                {friends.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-border-soft bg-[#fafbf8] px-4 py-6 text-center text-xs text-body">
                    Belum ada teman terverifikasi. Tambahkan teman dari panel samping atau menu Teman.
                  </div>
                ) : (
                  friends.map((friend) => (
                    <div
                      key={friend.nim}
                      className="flex items-center justify-between gap-2.5 rounded-xl border border-border-soft bg-[#fbfcf8] p-3"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="truncate text-xs font-extrabold text-heading">
                            {friend.name}
                          </span>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                              friend.is_online
                                ? friend.status === 'available'
                                  ? 'bg-[#eaf3eb] text-[#3d6658]'
                                  : 'bg-[#fdf4e3] text-[#8a5a18]'
                                : 'bg-[#eef1ea] text-body'
                            }`}
                          >
                            {friend.is_online
                              ? friend.status === 'available'
                                ? 'Online'
                                : 'Online · Sibuk'
                              : 'Offline'}
                          </span>
                        </div>
                        <p className="mt-0.5 truncate text-[11px] text-body">
                          {[friend.faculty, friend.nim].filter(Boolean).join(' · ')}
                        </p>
                      </div>

                      <div className="flex shrink-0 items-center gap-1.5">
                        <Link
                          to={`/messages?friend=${encodeURIComponent(friend.nim)}`}
                          className="inline-flex h-8 items-center gap-1 rounded-lg bg-sage-soft px-2.5 text-[11px] font-extrabold text-sage hover:bg-surface"
                        >
                          <MessageSquare className="h-3 w-3" />
                          Chat
                        </Link>
                        {friend.is_online && friend.status === 'available' && (
                          <button
                            type="button"
                            disabled={!canConnect}
                            onClick={() => onConnectDirectly(friend.peer_id, friend)}
                            className="inline-flex h-8 items-center gap-1 rounded-lg bg-sage px-2.5 text-[11px] font-extrabold text-white hover:bg-sage-dark disabled:opacity-45"
                          >
                            <Phone className="h-3 w-3" />
                            Call
                          </button>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* Sidebar Kanan Lobby */}
      <div className="flex flex-col gap-5">
        <aside className="rounded-2xl border border-border-soft bg-white p-5 shadow-[0_10px_32px_rgba(38,61,53,0.035)]">
          <h3 className="text-sm font-extrabold text-heading">Tambah Teman (Verifikasi)</h3>
          <p className="mt-1.5 text-[11px] leading-relaxed text-body">
            Kirim permintaan pertemanan menggunakan NIM atau nama mahasiswa. Setelah diterima,
            kamu dapat langsung chat P2P di halaman Pesan.
          </p>
          <form onSubmit={handleQuickAddSubmit} className="mt-3.5 flex flex-col gap-2.5">
            <input
              type="text"
              value={quickIdentifier}
              onChange={(e) => setQuickIdentifier(e.target.value)}
              placeholder="Masukkan NIM atau nama lengkap"
              className="h-10 w-full rounded-xl border border-border-soft bg-[#fbfcf8] px-3 text-xs text-heading outline-none focus:border-sage focus:ring-2 focus:ring-sage/15"
            />
            <button
              type="submit"
              disabled={quickBusy}
              className="inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-xl bg-sage text-xs font-extrabold text-white transition hover:bg-sage-dark disabled:opacity-50"
            >
              <UserPlus className="h-3.5 w-3.5" />
              <span>{quickBusy ? 'Mengirim...' : 'Add Friend'}</span>
            </button>
            {quickFeedback.text && (
              <p
                className={`text-[11px] font-semibold ${
                  quickFeedback.isError ? 'text-[#984e43]' : 'text-[#3d6658]'
                }`}
              >
                {quickFeedback.text}
              </p>
            )}
          </form>
        </aside>

        <aside className="rounded-2xl border border-border-soft bg-white p-5 shadow-[0_10px_32px_rgba(38,61,53,0.035)]">
          <div className="flex items-center gap-2">
            <Shield className="h-4 w-4 text-sage" />
            <h3 className="text-sm font-extrabold text-heading">Atur Pengalamanmu</h3>
          </div>
          <p className="mt-1 text-[11px] leading-relaxed text-body">
            Kontrol informasi yang terlihat saat menemukan pasangan baru.
          </p>
          <form onSubmit={handleSavePrivacy} className="mt-3 divide-y divide-[#edf0e9]">
            <label className="flex cursor-pointer items-center justify-between py-3 text-xs font-bold text-heading">
              <span>Tampilkan nama</span>
              <input
                type="checkbox"
                checked={showName}
                onChange={(e) => setShowName(e.target.checked)}
                className="h-4 w-4 accent-sage"
              />
            </label>
            <label className="flex cursor-pointer items-center justify-between py-3 text-xs font-bold text-heading">
              <span>Tampilkan NIM</span>
              <input
                type="checkbox"
                checked={showNim}
                onChange={(e) => setShowNim(e.target.checked)}
                className="h-4 w-4 accent-sage"
              />
            </label>
            <div className="pt-3">
              <button
                type="submit"
                disabled={savingPrivacy}
                className="h-10 w-full rounded-xl bg-sage-soft text-xs font-extrabold text-sage transition hover:bg-surface disabled:opacity-50"
              >
                {savingPrivacy ? 'Menyimpan...' : 'Simpan Privasi'}
              </button>
            </div>
          </form>
          <p className="mt-3 rounded-xl bg-[#f3f5ef] p-3 text-[11px] leading-relaxed text-body">
            Jaga privasi dan jangan bagikan informasi sensitif kepada orang yang baru dikenal.
          </p>
        </aside>
      </div>
    </div>
  );
}
