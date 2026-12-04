import { useState } from 'react';
import { Link } from 'react-router-dom';
import { MessageSquare, RefreshCw } from 'lucide-react';
import StatusPill from '../common/StatusPill';
import UserAvatar from '../common/UserAvatar';

export default function FriendList({ friends = [], loading = false, onRefresh }) {
  const [filter, setFilter] = useState('all'); // 'all' | 'online' | 'offline'

  const filtered = friends.filter((friend) => {
    if (filter === 'online') return Boolean(friend.is_online);
    if (filter === 'offline') return !friend.is_online;
    return true;
  });

  return (
    <section className="rounded-2xl border border-border-soft bg-white p-5 shadow-[0_10px_32px_rgba(38,61,53,0.035)]">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="block text-[10px] font-extrabold tracking-[1.6px] text-sage">
            TEMAN TERVERIFIKASI
          </span>
          <h2 className="mt-1 text-base font-extrabold text-heading">Daftar Teman</h2>
        </div>

        <div className="flex items-center gap-2">
          <span className="grid h-6 min-w-[24px] place-items-center rounded-full bg-sage-soft px-2 text-[11px] font-extrabold text-sage">
            {friends.length}
          </span>
          <select
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            aria-label="Filter status teman"
            className="h-9 rounded-xl border border-border-soft bg-white px-2.5 text-xs font-bold text-heading outline-none focus:border-sage"
          >
            <option value="all">Semua teman</option>
            <option value="online">Online</option>
            <option value="offline">Offline</option>
          </select>
          <button
            type="button"
            onClick={onRefresh}
            disabled={loading}
            title="Segarkan daftar teman"
            className="inline-flex h-9 items-center justify-center rounded-xl bg-sage-soft px-3 text-sage hover:bg-surface disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border-soft bg-[#fafbf8] px-4 py-7 text-center text-xs text-body">
          {friends.length === 0
            ? 'Belum ada teman terverifikasi. Cari mahasiswa di atas atau tambahkan teman lewat Random Match.'
            : `Tidak ada teman dengan status ${filter === 'online' ? 'Online' : 'Offline'} saat ini.`}
        </div>
      ) : (
        <div className="flex flex-col gap-2.5">
          {filtered.map((friend) => (
            <div
              key={friend.friendship_id || friend.nim}
              className="flex flex-col justify-between gap-3 rounded-xl border border-border-soft bg-[#fbfcf8] p-3.5 sm:flex-row sm:items-center"
            >
              <div className="flex min-w-0 items-center gap-3">
                <UserAvatar name={friend.name} isOnline={friend.is_online} showDot />
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <strong className="truncate text-xs font-extrabold text-heading">
                      {friend.name}
                    </strong>
                    <StatusPill
                      variant={friend.is_online ? 'available' : 'muted'}
                      label={friend.is_online ? 'Online' : 'Offline'}
                    />
                  </div>
                  <p className="mt-0.5 truncate text-[11px] text-body">
                    {[friend.nim ? `NIM: ${friend.nim}` : '', friend.faculty, friend.study_program]
                      .filter(Boolean)
                      .join(' · ')}
                  </p>
                </div>
              </div>

              <div className="flex shrink-0 items-center justify-end gap-2">
                <Link
                  to={`/messages?friend=${encodeURIComponent(friend.nim)}`}
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-sage px-4 text-xs font-extrabold text-white transition hover:bg-sage-dark"
                >
                  <MessageSquare className="h-3.5 w-3.5" />
                  Chat
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
