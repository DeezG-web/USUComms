export const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB

export function formatBytes(bytes) {
  if (!bytes || bytes < 1024) return `${bytes || 0} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function formatTime(timestamp) {
  const date = timestamp ? new Date(timestamp) : new Date();
  return date.toLocaleTimeString('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function getInitials(name) {
  const trimmed = String(name || '?').trim();
  return trimmed ? trimmed.charAt(0).toUpperCase() : '?';
}

export function decodeIncomingFileBlob(fileData, fileType = 'application/octet-stream') {
  try {
    if (fileData instanceof Blob) {
      return fileData;
    }
    if (fileData instanceof ArrayBuffer || ArrayBuffer.isView(fileData)) {
      return new Blob([fileData], { type: fileType });
    }
    if (typeof fileData === 'string') {
      const base64Part = fileData.includes(',') ? fileData.split(',')[1] : fileData;
      const binary = atob(base64Part);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i += 1) {
        bytes[i] = binary.charCodeAt(i);
      }
      return new Blob([bytes], { type: fileType });
    }
  } catch {
    return null;
  }
  return null;
}
