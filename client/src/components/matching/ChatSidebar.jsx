import { useEffect, useRef, useState } from 'react';
import { Paperclip, Send, X } from 'lucide-react';
import { useNotification } from '../../contexts/NotificationContext';
import { formatBytes, formatTime, MAX_FILE_SIZE_BYTES } from '../../utils/format';

export default function ChatSidebar({
  title = 'Chat & Kirim File P2P',
  subtitle = 'Langsung · Tanpa Server',
  messages = [],
  onSendText,
  onSendFile,
  disabled = false,
  sendingFile = false,
  placeholder = 'Ketik pesan teks...',
  heightClass = 'h-[540px]',
}) {
  const { notify } = useNotification();
  const [text, setText] = useState('');
  const [selectedFile, setSelectedFile] = useState(null);
  const fileInputRef = useRef(null);
  const scrollEndRef = useRef(null);

  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const clearSelectedFile = () => {
    setSelectedFile(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) {
      clearSelectedFile();
      return;
    }
    if (file.size > MAX_FILE_SIZE_BYTES) {
      notify(
        `File melebihi batas maksimal ${formatBytes(MAX_FILE_SIZE_BYTES)}.`,
        'warning'
      );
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
      const ok = onSendText(trimmed);
      if (ok !== false) {
        setText('');
      }
    }

    if (selectedFile) {
      const fileToSend = selectedFile;
      clearSelectedFile();
      await onSendFile(fileToSend);
    }
  };

  return (
    <div
      className={`flex flex-col overflow-hidden rounded-2xl border border-border-soft bg-white shadow-[0_10px_32px_rgba(38,61,53,0.04)] ${heightClass}`}
    >
      <div className="flex items-center justify-between gap-2 border-b border-border-soft bg-[#fbfcf8] px-4 py-3.5">
        <h3 className="text-sm font-extrabold text-heading">{title}</h3>
        <span className="rounded-full bg-sage-soft px-2.5 py-1 text-[10px] font-bold text-sage">
          {subtitle}
        </span>
      </div>

      {/* Daftar Pesan */}
      <div className="flex flex-1 flex-col gap-2.5 overflow-y-auto bg-ivory p-4" aria-live="polite">
        {messages.length === 0 ? (
          <div className="my-auto text-center text-xs text-body">
            Belum ada pesan. Mulai obrolan atau kirim file secara langsung via DataChannel P2P.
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
                className={`flex max-w-[84%] flex-col gap-1 rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed break-words ${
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
                      isMe
                        ? 'border-white/25 bg-white/15'
                        : 'border-border-soft bg-ivory'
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

      {/* Preview File Terpilih */}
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

      {/* Input Form */}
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
            disabled={disabled || sendingFile}
            className="absolute inset-0 cursor-pointer opacity-0"
          />
        </label>

        <input
          type="text"
          value={text}
          onChange={(e) => setText(e.target.value)}
          disabled={disabled}
          placeholder={placeholder}
          autoComplete="off"
          className="h-10 w-full rounded-xl border border-border-soft bg-[#fbfcf8] px-3 text-xs text-heading outline-none transition focus:border-sage focus:ring-2 focus:ring-sage/15 disabled:opacity-60"
        />

        <button
          type="submit"
          disabled={disabled || sendingFile || (!text.trim() && !selectedFile)}
          className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-sage px-4 text-xs font-extrabold text-white transition hover:bg-sage-dark disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Send className="h-3.5 w-3.5" />
          <span>{sendingFile ? '...' : 'Kirim'}</span>
        </button>
      </form>
    </div>
  );
}
