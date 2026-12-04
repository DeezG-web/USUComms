import { Link } from 'react-router-dom';
import { Check, MessageSquare, Search, UserPlus, X } from 'lucide-react';
import StatusPill from '../common/StatusPill';
import UserAvatar from '../common/UserAvatar';

export default function FriendSearchBox({
  query,
  onQueryChange,
  onSearchSubmit,
  results,
  searching,
  busyIds,
  onAddFriend,
  onRespond,
}) {
  return (
    <section className="rounded-2xl border border-border-soft bg-white p-5 shadow-[0_10px_32px_rgba(38,61,53,0.035)]">
      <div className="mb-4">
        <span className="block text-[10px] font-extrabold tracking-[1.6px] text-sage">
          TEMUKAN MAHASISWA USU
        </span>
        <h2 className="mt-1 text-base font-extrabold text-heading">Cari Teman</h2>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          onSearchSubmit(query);
        }}
        className="flex gap-2"
      >
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-body" />
          <input
            type="search"
            value={query}
            onChange={(e) => onQueryChange(e.target.value)}
            placeholder="Masukkan NIM atau nama mahasiswa..."
            autoComplete="off"
            className="h-11 w-full rounded-xl border border-border-soft bg-[#fbfcf8] pr-3 pl-9 text-xs text-heading outline-none transition focus:border-sage focus:ring-2 focus:ring-sage/15"
          />
        </div>
        <button
          type="submit"
          className="inline-flex h-11 items-center rounded-xl bg-sage px-5 text-xs font-extrabold text-white transition hover:bg-sage-dark"
        >
          Cari
        </button>
      </form>

      {query.trim() !== '' && (
        <div className="mt-3.5">
          {searching ? (
            <div className="rounded-xl border border-dashed border-border-soft bg-[#fafbf8] py-5 text-center text-xs text-body">
              Mencari mahasiswa...
            </div>
          ) : results.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border-soft bg-[#fafbf8] py-5 text-center text-xs text-body">
              Tidak ditemukan mahasiswa dengan kata kunci &ldquo;{query.trim()}&rdquo;.
            </div>
          ) : (
            <div className="flex flex-col gap-2.5">
              {results.map((person) => {
                const status = person.relationship_status || 'none';
                const reqBusy = Boolean(busyIds[`req-${person.user_id || person.nim}`]);
                const respBusy = Boolean(busyIds[`resp-${person.friendship_id}`]);

                return (
                  <div
                    key={person.user_id || person.nim}
                    className="flex flex-col justify-between gap-3 rounded-xl border border-border-soft bg-[#fbfcf8] p-3.5 sm:flex-row sm:items-center"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <UserAvatar name={person.name} isOnline={person.is_online} showDot />
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <strong className="truncate text-xs font-extrabold text-heading">
                            {person.name}
                          </strong>
                          <StatusPill
                            variant={person.is_online ? 'available' : 'muted'}
                            label={person.is_online ? 'Online' : 'Offline'}
                          />
                        </div>
                        <p className="mt-0.5 truncate text-[11px] text-body">
                          {[
                            person.nim ? `NIM: ${person.nim}` : '',
                            person.faculty,
                            person.study_program,
                          ]
                            .filter(Boolean)
                            .join(' · ')}
                        </p>
                      </div>
                    </div>

                    <div className="flex shrink-0 flex-wrap items-center justify-end gap-2">
                      {status === 'accepted' ? (
                        <>
                          <span className="rounded-full bg-[#eaf3eb] px-2.5 py-1 text-[10px] font-extrabold text-[#3d6658]">
                            ✓ Berteman
                          </span>
                          <Link
                            to={`/messages?friend=${encodeURIComponent(person.nim)}`}
                            className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-sage px-3.5 text-xs font-extrabold text-white hover:bg-sage-dark"
                          >
                            <MessageSquare className="h-3.5 w-3.5" />
                            Chat
                          </Link>
                        </>
                      ) : status === 'pending_sent' ? (
                        <button
                          type="button"
                          disabled
                          className="inline-flex h-9 items-center rounded-xl bg-sage-soft px-3.5 text-xs font-extrabold text-sage opacity-80"
                        >
                          Menunggu Verifikasi
                        </button>
                      ) : status === 'pending_received' ? (
                        <>
                          <button
                            type="button"
                            disabled={respBusy}
                            onClick={() => onRespond(person.friendship_id, 'accepted')}
                            className="inline-flex h-9 items-center gap-1 rounded-xl bg-sage px-3.5 text-xs font-extrabold text-white hover:bg-sage-dark disabled:opacity-50"
                          >
                            <Check className="h-3.5 w-3.5" />
                            Terima
                          </button>
                          <button
                            type="button"
                            disabled={respBusy}
                            onClick={() => onRespond(person.friendship_id, 'rejected')}
                            className="inline-flex h-9 items-center gap-1 rounded-xl bg-[#fbeae7] px-3.5 text-xs font-extrabold text-[#984e43] hover:bg-[#f6dad4] disabled:opacity-50"
                          >
                            <X className="h-3.5 w-3.5" />
                            Tolak
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          disabled={reqBusy}
                          onClick={() =>
                            onAddFriend({ userId: person.user_id || person.id, nim: person.nim })
                          }
                          className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-sage px-3.5 text-xs font-extrabold text-white hover:bg-sage-dark disabled:opacity-50"
                        >
                          <UserPlus className="h-3.5 w-3.5" />
                          {reqBusy ? 'Mengirim...' : 'Add Friend'}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
