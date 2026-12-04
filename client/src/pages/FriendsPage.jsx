import { Link } from 'react-router-dom';
import { Bell, MessageSquare, Radio, Shuffle, Users } from 'lucide-react';
import FriendList from '../components/friends/FriendList';
import FriendRequestsList from '../components/friends/FriendRequestsList';
import FriendSearchBox from '../components/friends/FriendSearchBox';
import { useFriends } from '../hooks/useFriends';

export default function FriendsPage() {
  const {
    friends,
    incomingRequests,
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
  } = useFriends();

  return (
    <div>
      <div className="mb-6">
        <span className="block text-[10px] font-extrabold tracking-[1.6px] text-sage">
          YOUR CAMPUS CIRCLE
        </span>
        <h1 className="mt-1.5 text-2xl font-extrabold tracking-tight text-heading sm:text-3xl">
          Teman
        </h1>
        <p className="mt-1 text-xs text-body sm:text-sm">
          Cari mahasiswa USU berdasarkan NIM atau nama, verifikasi permintaan pertemanan, dan mulai
          chat langsung secara P2P.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_290px]">
        <div className="flex min-w-0 flex-col gap-5">
          <FriendSearchBox
            query={searchQuery}
            onQueryChange={setSearchQuery}
            onSearchSubmit={performSearch}
            results={searchResults}
            searching={searching}
            busyIds={busyIds}
            onAddFriend={sendFriendRequest}
            onRespond={respondFriendRequest}
          />

          <FriendRequestsList
            requests={incomingRequests}
            busyIds={busyIds}
            onRespond={respondFriendRequest}
          />

          <FriendList friends={friends} loading={loadingFriends} onRefresh={refreshFriends} />
        </div>

        {/* Sidebar Ringkasan */}
        <aside className="h-max rounded-2xl border border-border-soft bg-white p-5 shadow-[0_10px_32px_rgba(38,61,53,0.035)]">
          <h3 className="text-sm font-extrabold text-heading">Ringkasan</h3>
          <div className="mt-3 divide-y divide-[#eef1ea]">
            <div className="flex items-center gap-3 py-3.5">
              <span className="grid h-10 w-10 place-items-center rounded-xl bg-sage-soft text-sage">
                <Users className="h-4 w-4" />
              </span>
              <div>
                <p className="text-xs font-extrabold text-heading">{counts.friends} Teman</p>
                <p className="text-[11px] text-body">Pertemanan terverifikasi</p>
              </div>
            </div>
            <div className="flex items-center gap-3 py-3.5">
              <span className="grid h-10 w-10 place-items-center rounded-xl bg-sage-soft text-[#529e6d]">
                <Radio className="h-4 w-4" />
              </span>
              <div>
                <p className="text-xs font-extrabold text-heading">{counts.online} Online</p>
                <p className="text-[11px] text-body">Aktif real-time via Socket.io</p>
              </div>
            </div>
            <div className="flex items-center gap-3 py-3.5">
              <span className="grid h-10 w-10 place-items-center rounded-xl bg-[#fdf4e3] text-[#8a5a18]">
                <Bell className="h-4 w-4" />
              </span>
              <div>
                <p className="text-xs font-extrabold text-heading">
                  {counts.incoming_requests} Permintaan
                </p>
                <p className="text-[11px] text-body">Menunggu verifikasi kamu</p>
              </div>
            </div>
          </div>

          <div className="mt-4 flex flex-col gap-2">
            <Link
              to="/messages"
              className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-sage text-xs font-extrabold text-white hover:bg-sage-dark"
            >
              <MessageSquare className="h-4 w-4" />
              Buka Pesan P2P
            </Link>
            <Link
              to="/matching"
              className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-sage-soft text-xs font-extrabold text-sage hover:bg-surface"
            >
              <Shuffle className="h-4 w-4" />
              Mulai Random Match
            </Link>
          </div>
        </aside>
      </div>
    </div>
  );
}
