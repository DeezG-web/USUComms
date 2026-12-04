import { useEffect, useRef } from 'react';
import { CameraOff, Check, Clock, User, UserPlus } from 'lucide-react';
import StatusPill from '../common/StatusPill';

export default function VideoContainer({
  remotePeer,
  remoteStream,
  localStream,
  mediaMode,
  isCamOff,
  onFriendAction,
}) {
  const remoteVideoRef = useRef(null);
  const localVideoRef = useRef(null);

  const hasLocalLiveVideo = Boolean(
    localStream &&
      !isCamOff &&
      localStream.getVideoTracks().some((t) => t.readyState === 'live' && t.enabled)
  );

  const hasRemoteLiveVideo = Boolean(
    remoteStream && remoteStream.getVideoTracks().some((t) => t.readyState === 'live')
  );

  useEffect(() => {
    const el = remoteVideoRef.current;
    if (!el) return;
    if (remoteStream) {
      el.srcObject = remoteStream;
      el.play().catch(() => {});
    } else {
      el.srcObject = null;
    }
  }, [remoteStream]);

  useEffect(() => {
    const el = localVideoRef.current;
    if (!el) return;
    if (localStream && hasLocalLiveVideo) {
      el.srcObject = localStream;
      el.muted = true;
      el.play().catch(() => {});
    } else {
      el.srcObject = null;
    }
  }, [localStream, hasLocalLiveVideo]);

  const modeLabel =
    mediaMode === 'video-audio'
      ? 'Video & Audio P2P'
      : mediaMode === 'audio-only'
        ? 'Audio & Chat P2P'
        : 'Mode Chat Teks & File';

  const localFallbackText =
    mediaMode === 'audio-only'
      ? 'Mode Audio Saja'
      : mediaMode === 'text-only' || !localStream
        ? 'Chat Teks & File'
        : isCamOff
          ? 'Kamera dimatikan'
          : 'Kamera tidak tersedia';

  const relStatus = remotePeer?.relationship_status || 'none';
  const visibleNim = remotePeer?.display_nim || remotePeer?.nim || remotePeer?.peer_id || '';
  const metaText = [remotePeer?.faculty, visibleNim ? `NIM: ${visibleNim}` : '']
    .filter(Boolean)
    .join(' · ');

  return (
    <div className="flex flex-col gap-3.5">
      {/* Header Peer Terhubung */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <span className="block text-[10px] font-extrabold tracking-[1.6px] text-sage">
            TERHUBUNG PEER-TO-PEER
          </span>
          <h2 className="truncate text-base font-extrabold text-heading">
            {remotePeer?.name || 'Mahasiswa USU'}
          </h2>
          <p className="truncate text-xs text-body">{metaText || 'Terhubung via PeerJS'}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <StatusPill variant="online" label={modeLabel} />

          {relStatus === 'accepted' ? (
            <button
              type="button"
              disabled
              className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-sage-soft px-3.5 text-xs font-extrabold text-sage opacity-80"
            >
              <Check className="h-3.5 w-3.5" />
              Berteman
            </button>
          ) : relStatus === 'pending_sent' ? (
            <button
              type="button"
              disabled
              className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#fdf4e3] px-3.5 text-xs font-extrabold text-[#8a5a18] opacity-90"
            >
              <Clock className="h-3.5 w-3.5" />
              Menunggu Verifikasi
            </button>
          ) : relStatus === 'pending_received' ? (
            <button
              type="button"
              onClick={onFriendAction}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-sage px-3.5 text-xs font-extrabold text-white transition hover:bg-sage-dark"
            >
              <Check className="h-3.5 w-3.5" />
              Terima Pertemanan
            </button>
          ) : (
            <button
              type="button"
              onClick={onFriendAction}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-sage px-3.5 text-xs font-extrabold text-white transition hover:bg-sage-dark"
            >
              <UserPlus className="h-3.5 w-3.5" />
              Add Friend
            </button>
          )}
        </div>
      </div>

      {/* Stage Video Remote + Local PiP */}
      <div className="relative aspect-[16/10] min-h-[260px] w-full overflow-hidden rounded-2xl border border-border-soft bg-[#192622] sm:min-h-[340px]">
        <video
          ref={remoteVideoRef}
          autoPlay
          playsInline
          className="block h-full w-full bg-[#192622] object-cover"
        />

        {!hasRemoteLiveVideo && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-[#1e2d28]/92 px-6 text-center text-xs font-semibold text-surface">
            <span className="grid h-12 w-12 place-items-center rounded-2xl bg-white/10">
              <User className="h-6 w-6" />
            </span>
            <p className="max-w-xs">
              {remoteStream
                ? 'Lawan bicara terhubung dalam mode Audio + Chat.'
                : 'Mode chat teks/file atau menunggu video lawan bicara...'}
            </p>
          </div>
        )}

        <span className="absolute bottom-3 left-3 z-10 rounded-full bg-[#14201c]/75 px-3 py-1 text-[11px] font-bold text-white backdrop-blur-sm">
          {remotePeer?.name || 'Lawan Bicara'}
        </span>

        {/* Local Picture-in-Picture */}
        <div className="absolute right-3 bottom-3 z-20 aspect-[16/10] w-[34%] min-w-[120px] max-w-[205px] overflow-hidden rounded-xl border-2 border-white/80 bg-[#243831] shadow-xl">
          <video
            ref={localVideoRef}
            autoPlay
            muted
            playsInline
            className="block h-full w-full -scale-x-100 object-cover"
          />
          {!hasLocalLiveVideo && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-1 bg-[#1e2d28]/95 p-2 text-center text-[10px] font-semibold text-surface">
              <CameraOff className="h-4 w-4" />
              <span>{localFallbackText}</span>
            </div>
          )}
          <span className="absolute bottom-1.5 left-1.5 rounded-full bg-[#14201c]/75 px-2 py-0.5 text-[9px] font-bold text-white">
            Kamu
          </span>
        </div>
      </div>
    </div>
  );
}
