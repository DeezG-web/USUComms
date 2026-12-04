import { X } from 'lucide-react';
import { useNotification } from '../../contexts/NotificationContext';

const STYLES = {
  info: 'bg-sage-soft text-sage-dark border-sage/15',
  success: 'bg-[#eaf3eb] text-[#3d6658] border-[#cde2cf]',
  warning: 'bg-[#fdf4e3] text-[#8a5a18] border-[#efd9af]',
  error: 'bg-[#fbeae7] text-[#984e43] border-[#f2ccc5]',
};

export default function NotificationBanner() {
  const { notice, dismiss } = useNotification();

  if (!notice) return null;

  const tone = STYLES[notice.type] || STYLES.info;

  return (
    <div
      role="status"
      aria-live="polite"
      className={`mb-4 flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-xs font-semibold shadow-sm ${tone}`}
    >
      <span>{notice.message}</span>
      <button
        type="button"
        onClick={dismiss}
        aria-label="Tutup notifikasi"
        className="rounded-md p-1 opacity-75 transition hover:opacity-100"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}
