const VARIANT_CLASSES = {
  online: {
    pill: 'bg-sage-soft text-sage',
    dot: 'bg-[#529e6d]',
  },
  available: {
    pill: 'bg-[#eaf3eb] text-[#3d6658]',
    dot: 'bg-[#529e6d]',
  },
  connecting: {
    pill: 'bg-[#fdf4e3] text-[#8a5a18]',
    dot: 'bg-[#d4942a] animate-pulse',
  },
  busy: {
    pill: 'bg-[#fdf4e3] text-[#8a5a18]',
    dot: 'bg-[#d4942a]',
  },
  offline: {
    pill: 'bg-[#fbeae7] text-[#984e43]',
    dot: 'bg-[#c55c4b]',
  },
  muted: {
    pill: 'bg-[#eef1ea] text-body',
    dot: 'bg-[#9aa69c]',
  },
};

export default function StatusPill({ variant = 'online', label, className = '' }) {
  const style = VARIANT_CLASSES[variant] || VARIANT_CLASSES.online;
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold ${style.pill} ${className}`}
    >
      <span className={`h-2 w-2 rounded-full ${style.dot}`} />
      <span>{label}</span>
    </span>
  );
}
