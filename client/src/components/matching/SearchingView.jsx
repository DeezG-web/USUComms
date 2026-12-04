import { useEffect, useRef } from 'react';
import { MessageSquare, Shuffle, X } from 'lucide-react';

export default function SearchingView({
  statusText,
  countdown,
  localStream,
  mediaMode,
  onCancel,
}) {
  const previewVideoRef = useRef(null);

  const hasLiveVideo = Boolean(
    localStream && localStream.getVideoTracks().some((t) => t.readyState === 'live' && t.enabled)
  );

  useEffect(() => {
    const el = previewVideoRef.current;
    if (!el) return;
    if (localStream && hasLiveVideo) {
      el.srcObject = localStream;
      el.muted = true;
      el.play().catch(() => {});
    } else {
      el.srcObject = null;
    }
  }, [localStream, hasLiveVideo]);

  const fallbackMessage =
    mediaMode === 'audio-only'
      ? 'Mode Audio Saja (kamera tidak tersedia). Pencarian tetap dilanjutkan.'
      : 'Mode Chat Teks & File (kamera/mic tidak tersedia). Pencarian tetap dilanjutkan.';

  return (
    <div className="mx-auto mt-4 max-w-[680px] rounded-2xl border border-border-soft bg-white px-6 py-9 text-center shadow-[0_10px_32px_rgba(38,61,53,0.05)] sm:px-8">
      <span className="block text-[10px] font-extrabold tracking-[1.6px] text-sage">
        PENCARIAN RANDOM MATCH
      </span>

      {/* Pulse Radar */}
      <div className="relative mx-auto my-5 grid h-24 w-24 place-items-center" aria-hidden="true">
        <div className="animate-p2p-pulse absolute inset-0 rounded-[28px] border-2 border-sage" />
        <div className="animate-p2p-pulse-delay absolute inset-0 rounded-[28px] border-2 border-sage" />
        <div className="relative z-10 grid h-20 w-20 place-items-center rounded-[24px] bg-sage-soft text-sage shadow-md">
          <Shuffle className="h-9 w-9" />
        </div>
      </div>

      <h2 className="text-xl font-extrabold text-heading">{statusText}</h2>
      <p className="mx-auto mt-1.5 mb-5 max-w-md text-xs leading-relaxed text-body">
        Menghubungkan secara atomik dengan mahasiswa USU yang sedang mencari (
        <strong className="text-heading">{countdown}</strong> detik tersisa).
      </p>

      {/* Preview Kamera Lokal */}
      <div className="relative mx-auto mb-6 aspect-[16/10] w-full max-w-[420px] overflow-hidden rounded-2xl border border-border-soft bg-[#1e2d28] shadow-lg">
        <video
          ref={previewVideoRef}
          autoPlay
          muted
          playsInline
          className="block h-full w-full -scale-x-100 object-cover"
        />

        {!hasLiveVideo && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-[#1e2d28]/92 px-6 text-center text-xs font-semibold text-surface">
            <MessageSquare className="h-7 w-7 text-olive" />
            <span>{fallbackMessage}</span>
          </div>
        )}

        <span className="absolute bottom-2.5 left-2.5 z-10 rounded-full bg-[#14201c]/75 px-3 py-1 text-[10px] font-bold text-white backdrop-blur-sm">
          Preview Kamera Kamu
        </span>
      </div>

      <button
        type="button"
        onClick={onCancel}
        className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-[#fbeae7] px-6 text-xs font-extrabold text-[#984e43] transition hover:bg-[#f6dad4]"
      >
        <X className="h-4 w-4" />
        <span>Batal Pencarian</span>
      </button>
    </div>
  );
}
