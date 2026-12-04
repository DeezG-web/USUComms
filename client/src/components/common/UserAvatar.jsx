import { getInitials } from '../../utils/format';

export default function UserAvatar({ name, isOnline, showDot = false, size = 'md' }) {
  const sizeClass =
    size === 'sm'
      ? 'h-9 w-9 text-xs rounded-xl'
      : size === 'lg'
        ? 'h-16 w-16 text-2xl rounded-2xl'
        : 'h-10 w-10 text-sm rounded-xl';

  return (
    <div
      className={`relative grid shrink-0 place-items-center bg-sage-soft font-extrabold text-sage ${sizeClass}`}
    >
      <span>{getInitials(name)}</span>
      {showDot && (
        <span
          className={`absolute -right-0.5 -bottom-0.5 h-3 w-3 rounded-full border-2 border-white ${
            isOnline ? 'bg-[#529e6d]' : 'bg-[#b9c2ba]'
          }`}
        />
      )}
    </div>
  );
}
