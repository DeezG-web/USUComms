import { useState } from 'react';
import { Search } from 'lucide-react';
import UserAvatar from '../common/UserAvatar';

export default function FriendChatSidebar({
  friends = [],
  activeFriendNim,
  unreadByNim = {},
  connStatusByNim = {},
  onSelectFriend,
}) {
  const [search, setSearch] = useState('');

  const q = search.trim().toLowerCase();
  const filtered = friends.filter((f) => {
    if (!q) return true;
    return (
      String(f.name || '').toLowerCase().includes(q) ||
      String(f.nim || '').toLowerCase().includes(q)
    );
  });

  const onlineCount = friends.filter((f) => f.is_online).length;

  return (
    <aside className="flex h-full min-h-0 flex-col border-r border-border-soft bg-white p-3.5">
      <div className="mb-2.5 flex items-center justify-between">
        <strong className="text-xs font-extrabold text-heading">Daftar Teman</strong>
        <span className="text-[11px] font-bold text-body">
          {onlineCount} online · {friends.length} teman
        </span>
      </div>

      <div className="relative">
        <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-body" />
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Cari teman atau NIM..."
          className="h-10 w-full rounded-xl border border-border-soft bg-[#f7f8f4] pr-3 pl-8 text-xs text-heading outline-none focus:border-sage focus:ring-2 focus:ring-sage/15"
        />
      </div>

      <div className="mt-3 flex flex-1 flex-col gap-1.5 overflow-y-auto pr-0.5">
        {filtered.length === 0 ? (
          <div className="mt-6 px-3 text-center text-xs leading-relaxed text-body">
            {friends.length === 0
              ? 'Belum ada teman terverifikasi. Tambahkan teman di menu Teman terlebih dahulu.'
              : 'Tidak ada teman yang cocok dengan pencarian.'}
          </div>
        ) : (
          filtered.map((friend) => {
            const nim = String(friend.nim);
            const isSelected = activeFriendNim === nim;
            const isConnected = connStatusByNim[nim] === 'connected';
            const isOnline = Boolean(friend.is_online || isConnected);
            const unread = unreadByNim[nim] || 0;

            return (
              <button
                key={nim}
                type="button"
                onClick={() => onSelectFriend(nim)}
                className={`flex w-full items-center justify-between gap-2.5 rounded-xl border p-2.5 text-left transition ${
                  isSelected
                    ? 'border-sage/25 bg-sage-soft'
                    : 'border-transparent bg-transparent hover:border-border-soft hover:bg-ivory'
                }`}
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <UserAvatar name={friend.name} isOnline={isOnline} showDot size="sm" />
                  <div className="min-w-0">
                    <p className="truncate text-xs font-extrabold text-heading">{friend.name}</p>
                    <p className="truncate text-[10px] font-medium text-body">NIM: {nim}</p>
                  </div>
                </div>

                <div className="flex shrink-0 flex-col items-end gap-1">
                  <span
                    className={`text-[10px] font-extrabold ${
                      isConnected
                        ? 'text-sage'
                        : isOnline
                          ? 'text-[#3d6658]'
                          : 'text-body'
                    }`}
                  >
                    {isConnected ? 'Terhubung' : isOnline ? 'Online' : 'Offline'}
                  </span>
                  {unread > 0 && (
                    <span className="grid h-5 min-w-[20px] place-items-center rounded-full bg-sage px-1.5 text-[10px] font-extrabold text-white">
                      {unread > 99 ? '99+' : unread}
                    </span>
                  )}
                </div>
              </button>
            );
          })
        )}
      </div>
    </aside>
  );
}
