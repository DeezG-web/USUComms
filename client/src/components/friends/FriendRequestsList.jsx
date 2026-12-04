import { Check, X } from 'lucide-react';
import StatusPill from '../common/StatusPill';
import UserAvatar from '../common/UserAvatar';

export default function FriendRequestsList({ requests = [], busyIds = {}, onRespond }) {
  return (
    <section className="rounded-2xl border border-border-soft bg-white p-5 shadow-[0_10px_32px_rgba(38,61,53,0.035)]">
      <div className="mb-4 flex items-center justify-between gap-2">
        <div>
          <span className="block text-[10px] font-extrabold tracking-[1.6px] text-sage">
            VERIFIKASI KONEKSI
          </span>
          <h2 className="mt-1 text-base font-extrabold text-heading">Permintaan Pertemanan</h2>
        </div>
        <span className="grid h-6 min-w-[24px] place-items-center rounded-full bg-[#fdf4e3] px-2 text-[11px] font-extrabold text-[#8a5a18]">
          {requests.length}
        </span>
      </div>

      {requests.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border-soft bg-[#fafbf8] px-4 py-6 text-center text-xs text-body">
          Tidak ada permintaan pertemanan masuk saat ini.
        </div>
      ) : (
        <div className="flex flex-col gap-2.5">
          {requests.map((req) => {
            const busy = Boolean(busyIds[`resp-${req.friendship_id}`]);
            return (
              <div
                key={req.friendship_id}
                className="flex flex-col justify-between gap-3 rounded-xl border border-border-soft bg-[#fbfcf8] p-3.5 sm:flex-row sm:items-center"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <UserAvatar name={req.name} isOnline={req.is_online} showDot />
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <strong className="truncate text-xs font-extrabold text-heading">
                        {req.name}
                      </strong>
                      <StatusPill
                        variant={req.is_online ? 'available' : 'muted'}
                        label={req.is_online ? 'Online' : 'Offline'}
                      />
                    </div>
                    <p className="mt-0.5 truncate text-[11px] text-body">
                      {[req.nim ? `NIM: ${req.nim}` : '', req.faculty, req.study_program]
                        .filter(Boolean)
                        .join(' · ')}
                    </p>
                  </div>
                </div>

                <div className="flex shrink-0 items-center justify-end gap-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => onRespond(req.friendship_id, 'accepted')}
                    className="inline-flex h-9 items-center gap-1 rounded-xl bg-sage px-3.5 text-xs font-extrabold text-white hover:bg-sage-dark disabled:opacity-50"
                  >
                    <Check className="h-3.5 w-3.5" />
                    Terima
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => onRespond(req.friendship_id, 'rejected')}
                    className="inline-flex h-9 items-center gap-1 rounded-xl bg-[#fbeae7] px-3.5 text-xs font-extrabold text-[#984e43] hover:bg-[#f6dad4] disabled:opacity-50"
                  >
                    <X className="h-3.5 w-3.5" />
                    Tolak
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
