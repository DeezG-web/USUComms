import { Camera, CameraOff, Mic, MicOff, PhoneOff, SkipForward } from 'lucide-react';

export default function MediaControlsBar({
  hasAudioTrack,
  hasVideoTrack,
  isMicMuted,
  isCamOff,
  onToggleMic,
  onToggleCam,
  onNextPeer,
  onEndCall,
}) {
  return (
    <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
      <button
        type="button"
        disabled={!hasAudioTrack}
        onClick={onToggleMic}
        className={`inline-flex h-11 items-center justify-center gap-1.5 rounded-xl border px-3 text-xs font-extrabold transition disabled:cursor-not-allowed disabled:opacity-50 ${
          hasAudioTrack && isMicMuted
            ? 'border-[#f2ccc5] bg-[#fbeae7] text-[#984e43]'
            : 'border-border-soft bg-white text-heading hover:bg-sage-soft'
        }`}
      >
        {!hasAudioTrack || isMicMuted ? (
          <MicOff className="h-4 w-4 shrink-0" />
        ) : (
          <Mic className="h-4 w-4 shrink-0" />
        )}
        <span className="truncate">
          {!hasAudioTrack ? 'No Mic' : isMicMuted ? 'Unmute Mic' : 'Mute Mic'}
        </span>
      </button>

      <button
        type="button"
        disabled={!hasVideoTrack}
        onClick={onToggleCam}
        className={`inline-flex h-11 items-center justify-center gap-1.5 rounded-xl border px-3 text-xs font-extrabold transition disabled:cursor-not-allowed disabled:opacity-50 ${
          hasVideoTrack && isCamOff
            ? 'border-[#f2ccc5] bg-[#fbeae7] text-[#984e43]'
            : 'border-border-soft bg-white text-heading hover:bg-sage-soft'
        }`}
      >
        {!hasVideoTrack || isCamOff ? (
          <CameraOff className="h-4 w-4 shrink-0" />
        ) : (
          <Camera className="h-4 w-4 shrink-0" />
        )}
        <span className="truncate">
          {!hasVideoTrack ? 'No Kamera' : isCamOff ? 'Nyalakan Cam' : 'Matikan Cam'}
        </span>
      </button>

      <button
        type="button"
        onClick={onNextPeer}
        className="inline-flex h-11 items-center justify-center gap-1.5 rounded-xl bg-sage px-3 text-xs font-extrabold text-white transition hover:bg-sage-dark"
      >
        <SkipForward className="h-4 w-4 shrink-0" />
        <span>Next / Skip</span>
      </button>

      <button
        type="button"
        onClick={onEndCall}
        className="inline-flex h-11 items-center justify-center gap-1.5 rounded-xl bg-[#fbeae7] px-3 text-xs font-extrabold text-[#984e43] transition hover:bg-[#f6dad4]"
      >
        <PhoneOff className="h-4 w-4 shrink-0" />
        <span>Stop</span>
      </button>
    </div>
  );
}
