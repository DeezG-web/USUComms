import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, MessageSquare, Paperclip, RefreshCw, Send, Users, X } from 'lucide-react';
import { useNotification } from '../../contexts/NotificationContext';
import { formatBytes, formatTime, MAX_FILE_SIZE_BYTES } from '../../utils/format';
import StatusPill from '../common/StatusPill';
import UserAvatar from '../common/UserAvatar';

export default function DirectChatWindow({
  friend,
  connStatus,
  messages = [],
  onBackMobile,
  onReconnect,
  onSendText,
  onSendFile,
}) {
  const { notify } = useNotification();
  const [text, setText] = useState('');
  const [selectedFile, setSelectedFile] = useState(null);
  const [sendingFile, setSendingFile] = useState(false);
  const fileInputRef = useRef(null);
  const scrollEndRef = useRef(null);

  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, friend?.nim]);

  useEffect(() => {
    setSelectedFile(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  }, [friend?.nim]);

  if (!friend) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center bg-white px-6 py-12 text-center">
        <div className="mb-3 grid h-16 w-16 place-items-center rounded-2xl bg-sage-soft text-sage">
          <MessageSquare className="h-7 w-7" />
        </div>
        <h2 className="text-lg font-extrabold text-heading">Pilih teman untuk mulai chat P2P.</h2>
        <p className="mt-1.5 mb-5 max-w-sm text-xs leading-relaxed text-body">
          Klik salah satu teman terverifikasi di sebelah kiri untuk membuka koneksi Peer-to-Peer
          langsung tanpa melalui Random Match.
        </p>
        <Link
          to="/friends"
          className="inline-flex h-10 items-center gap-2 rounded-xl bg-sage px-4 text-xs font-extrabold text-white hover:bg-sage-dark"
        >
          <Users className="h-4 w-4" />
          Kelola Daftar Teman
        </Link>
      </div>
    );
  }

  const isConnected = connStatus === 'connected';
  const isConnecting = connStatus === 'connecting';

  const statusVariant = isConnected ? 'online' : isConnecting ? 'connecting' : 'offline';
  const statusLabel = isConnected
    ? 'Terhubung P2P'
    : isConnecting
      ? 'Menghubungkan P2P...'
      : 'Terputus / Offline';

  const clearSelectedFile = () => {
    setSelectedFile(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) {
      clearSelectedFile();
      return;
    }
    if (file.size > MAX_FILE_SIZE_BYTES) {
      notify(`File melebihi batas maksimal ${formatBytes(MAX_FILE_SIZE_BYTES)}.`, 'warning');
      clearSelectedFile();
      return;
    }
    setSelectedFile(file);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const trimmed = text.trim();
    if (!trimmed && !selectedFile) return;

    if (trimmed) {
      const ok = onSendText(friend.nim, trimmed);
      if (ok) setText('');
    }

    if (selectedFile) {
      const fileToSend = selectedFile;
      clearSelectedFile();
      setSendingFile(true);
      try {
        await onSendFile(friend.nim, fileToSend);
      } finally {
        setSendingFile(false);
      }
    }
  };

  return (
    <div className="flex h-full min-h-0 flex-1 flex-col bg-white">
      {/* Header Active Chat */}
      <div className="flex items-center justify-between gap-3 border-b border-border-soft bg-[#fbfcf8] px-4 py-3.5">
        <div className="flex min-w-0 items-center gap-2.5">
          <button
            type="button"
            onClick={onBackMobile}
            aria-label="Kembali ke daftar teman"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-border-soft bg-white text-heading hover:bg-sage-soft md:hidden"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>

          <UserAvatar
            name={friend.name}
            isOnline={friend.is_online || isConnected}
            showDot
            size="sm"
          />
          <div className="min-w-0">
            <h3 className="truncate text-sm font-extrabold text-heading">{friend.name}</h3>
            <p className="truncate text-[11px] text-body">
              {[
                `NIM: ${friend.nim}`,
                friend.faculty,
                friend.is_online || isConnected ? 'Online' : 'Offline',
              ]
                .filter(Boolean)
                .join(' · ')}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <StatusPill variant={statusVariant} label={statusLabel} />
          {!isConnected && !isConnecting && (
            <button
              type="button"
              onClick={() => onReconnect(friend.nim)}
              className="inline-flex h-8 items-center gap-1 rounded-xl bg-sage-soft px-3 text-[11px] font-extrabold text-sage hover:bg-surface"
            >
              <RefreshCw className="h-3 w-3" />
              Hubungkan
            </button>
          )}
        </div>
      </div>

      {/* Chat Messages Area */}
      <div className="flex flex-1 flex-col gap-2.5 overflow-y-auto bg-ivory p-4" aria-live="polite">
        {messages.length === 0 ? (
          <div className="my-auto text-center text-xs text-body">
            Kirim pesan teks atau file langsung ke <strong>{friend.name}</strong> melalui WebRTC
            DataChannel (tanpa disimpan di server).
          </div>
        ) : (
          messages.map((msg) => {
            if (msg.kind === 'system') {
              return (
                <div
                  key={msg.id}
                  className="mx-auto max-w-[92%] rounded-full bg-sage-soft px-3 py-1.5 text-center text-[11px] font-bold text-sage-dark"
                >
                  {msg.text}
                </div>
              );
            }

            const isMe = msg.role === 'me';
            return (
              <div
                key={msg.id}
                className={`flex max-w-[78%] flex-col gap-1 rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed break-words ${
                  isMe
                    ? 'self-end rounded-br-sm bg-sage text-white'
                    : 'self-start rounded-bl-sm border border-border-soft bg-white text-heading'
                }`}
              >
                <span className="text-[10px] font-bold opacity-75">
                  {msg.sender} · {formatTime(msg.timestamp)}
                </span>

                {msg.kind === 'file' ? (
                  <div
                    className={`flex flex-col gap-2 rounded-xl border p-2.5 ${
                      isMe ? 'border-white/25 bg-white/15' : 'border-border-soft bg-ivory'
                    }`}
                  >
                    {msg.fileType?.startsWith('image/') && msg.objectUrl && (
                      <img
                        src={msg.objectUrl}
                        alt={msg.fileName}
                        className="max-h-44 max-w-[220px] rounded-lg object-cover"
                      />
                    )}
                    <a
                      href={msg.objectUrl}
                      download={msg.fileName}
                      className="inline-flex items-center gap-1.5 text-[11px] font-extrabold underline"
                    >
                      <Paperclip className="h-3.5 w-3.5 shrink-0" />
                      <span className="truncate">
                        {msg.fileName} ({formatBytes(msg.fileSize)})
                      </span>
                    </a>
                  </div>
                ) : (
                  <p className="whitespace-pre-wrap">{msg.text}</p>
                )}
              </div>
            );
          })
        )}
        <div ref={scrollEndRef} />
      </div>

      {/* Selected File Preview */}
      {selectedFile && (
        <div className="flex items-center justify-between gap-2 border-t border-border-soft bg-sage-soft px-3.5 py-2 text-[11px] font-bold text-sage-dark">
          <span className="truncate">
            📎 Siap kirim: {selectedFile.name} ({formatBytes(selectedFile.size)})
          </span>
          <button
            type="button"
            onClick={clearSelectedFile}
            aria-label="Hapus file terpilih"
            className="rounded p-0.5 hover:bg-white/60"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Message Form */}
      <form
        onSubmit={handleSubmit}
        className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 border-t border-border-soft bg-white p-3"
      >
        <label
          title="Pilih file untuk dikirim via P2P (maks 10 MB)"
          className="relative inline-flex h-10 cursor-pointer items-center justify-center gap-1 rounded-xl border border-border-soft bg-[#fbfcf8] px-3 text-xs font-extrabold text-heading transition hover:bg-sage-soft hover:text-sage"
        >
          <Paperclip className="h-4 w-4" />
          <span className="hidden sm:inline">File</span>
          <input
            ref={fileInputRef}
            type="file"
            onChange={handleFileChange}
            disabled={sendingFile}
            className="absolute inset-0 cursor-pointer opacity-0"
          />
        </label>

        <input
          type="text"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Ketik pesan P2P ke teman..."
          autoComplete="off"
          className="h-10 w-full rounded-xl border border-border-soft bg-[#fbfcf8] px-3 text-xs text-heading outline-none transition focus:border-sage focus:ring-2 focus:ring-sage/15"
        />

        <button
          type="submit"
          disabled={sendingFile || (!text.trim() && !selectedFile)}
          className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-sage px-4 text-xs font-extrabold text-white transition hover:bg-sage-dark disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Send className="h-3.5 w-3.5" />
          <span>{sendingFile ? '...' : 'Kirim'}</span>
        </button>
      </form>
    </div>
  );
}
