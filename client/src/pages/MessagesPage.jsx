import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import StatusPill from '../components/common/StatusPill';
import DirectChatWindow from '../components/messages/DirectChatWindow';
import FriendChatSidebar from '../components/messages/FriendChatSidebar';
import { useDirectMessages } from '../contexts/DirectMessagesContext';
import { useNotification } from '../contexts/NotificationContext';
import { usePeer } from '../contexts/PeerContext';

export default function MessagesPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { notify } = useNotification();
  const { myPeerId, peerStatus } = usePeer();
  const {
    friends,
    loadingFriends,
    activeFriendNim,
    selectFriend,
    connectToFriend,
    messagesByNim,
    unreadByNim,
    connStatusByNim,
    sendText,
    sendFile,
  } = useDirectMessages();

  const [mobileInChat, setMobileInChat] = useState(false);

  const queryFriendNim = searchParams.get('friend')?.trim() || '';

  // Auto-select teman saat URL memiliki ?friend={nim}
  useEffect(() => {
    if (!queryFriendNim || loadingFriends) return;
    const match = friends.find((f) => String(f.nim) === queryFriendNim);
    if (match) {
      if (activeFriendNim !== queryFriendNim) {
        selectFriend(queryFriendNim);
      }
      setMobileInChat(true);
    } else if (friends.length > 0) {
      notify(
        `NIM ${queryFriendNim} belum ada di daftar teman terverifikasi. Tambahkan & verifikasi terlebih dahulu di halaman Teman.`,
        'warning',
        6000
      );
    }
  }, [queryFriendNim, loadingFriends, friends, activeFriendNim, selectFriend, notify]);

  const handleSelectFriend = (nim) => {
    selectFriend(nim);
    setMobileInChat(true);
    setSearchParams({ friend: nim }, { replace: true });
  };

  const activeFriend = friends.find((f) => String(f.nim) === String(activeFriendNim)) || null;
  const activeMessages = activeFriend ? messagesByNim[activeFriend.nim] || [] : [];
  const activeConnStatus = activeFriend ? connStatusByNim[activeFriend.nim] || 'idle' : 'idle';

  const badgeVariant =
    peerStatus === 'online'
      ? 'online'
      : peerStatus === 'connecting'
        ? 'connecting'
        : 'offline';
  const badgeLabel =
    peerStatus === 'online'
      ? `Online · NIM ${myPeerId}`
      : peerStatus === 'duplicate'
        ? 'NIM Aktif di Tab Lain'
        : peerStatus === 'connecting'
          ? 'Menghubungkan PeerJS...'
          : 'PeerJS Offline';

  return (
    <div>
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <span className="block text-[10px] font-extrabold tracking-[1.6px] text-sage">
            DIRECT P2P CHAT
          </span>
          <h1 className="mt-1.5 text-2xl font-extrabold tracking-tight text-heading sm:text-3xl">
            Pesan
          </h1>
          <p className="mt-1 text-xs text-body sm:text-sm">
            Kirim pesan teks dan file secara langsung Peer-to-Peer ke teman terverifikasi (tanpa
            disimpan di server).
          </p>
        </div>

        <StatusPill variant={badgeVariant} label={badgeLabel} />
      </div>

      {/* Responsive WhatsApp-style Master-Detail Layout */}
      <div className="grid h-[600px] grid-cols-1 overflow-hidden rounded-2xl border border-border-soft bg-white shadow-[0_12px_36px_rgba(38,61,53,0.045)] md:grid-cols-[300px_minmax(0,1fr)]">
        <div className={`min-h-0 ${mobileInChat ? 'hidden md:block' : 'block'}`}>
          <FriendChatSidebar
            friends={friends}
            activeFriendNim={activeFriendNim}
            unreadByNim={unreadByNim}
            connStatusByNim={connStatusByNim}
            onSelectFriend={handleSelectFriend}
          />
        </div>

        <div className={`flex min-h-0 min-w-0 flex-col ${mobileInChat ? 'flex' : 'hidden md:flex'}`}>
          <DirectChatWindow
            friend={activeFriend}
            connStatus={activeConnStatus}
            messages={activeMessages}
            onBackMobile={() => setMobileInChat(false)}
            onReconnect={connectToFriend}
            onSendText={sendText}
            onSendFile={sendFile}
          />
        </div>
      </div>
    </div>
  );
}
