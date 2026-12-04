import { useCallback, useEffect, useRef, useState } from 'react';
import { useNotification } from '../contexts/NotificationContext';

export function useMediaStream() {
  const { notify } = useNotification();

  const localStreamRef = useRef(null);
  const streamPromiseRef = useRef(null);
  const mediaModeRef = useRef('none'); // 'none' | 'video-audio' | 'audio-only' | 'text-only'

  const [localStream, setLocalStream] = useState(null);
  const [mediaMode, setMediaMode] = useState('none');
  const [isMicMuted, setIsMicMuted] = useState(false);
  const [isCamOff, setIsCamOff] = useState(false);

  const acquireStream = useCallback(async () => {
    const existing = localStreamRef.current;
    if (existing && existing.getTracks().some((t) => t.readyState === 'live')) {
      return existing;
    }

    if (streamPromiseRef.current) {
      return streamPromiseRef.current;
    }

    streamPromiseRef.current = (async () => {
      if (!navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== 'function') {
        localStreamRef.current = null;
        mediaModeRef.current = 'text-only';
        setLocalStream(null);
        setMediaMode('text-only');
        setIsMicMuted(true);
        setIsCamOff(true);
        notify(
          'Browser tidak mendukung akses kamera/mikrofon (atau memerlukan HTTPS). Melanjutkan dalam mode chat teks & file.',
          'warning'
        );
        return null;
      }

      // Tingkat 1: Video + Audio
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
        localStreamRef.current = stream;
        mediaModeRef.current = 'video-audio';
        setLocalStream(stream);
        setMediaMode('video-audio');
        setIsMicMuted(false);
        setIsCamOff(false);
        return stream;
      } catch {
        // Tingkat 2: Fallback Audio saja
        try {
          const audioStream = await navigator.mediaDevices.getUserMedia({ video: false, audio: true });
          localStreamRef.current = audioStream;
          mediaModeRef.current = 'audio-only';
          setLocalStream(audioStream);
          setMediaMode('audio-only');
          setIsMicMuted(false);
          setIsCamOff(true);
          notify(
            'Kamera tidak ditemukan atau izin ditolak. Koneksi dilanjutkan dalam mode Audio + Chat teks/file.',
            'warning'
          );
          return audioStream;
        } catch {
          // Tingkat 3: Fallback Text-only
          localStreamRef.current = null;
          mediaModeRef.current = 'text-only';
          setLocalStream(null);
          setMediaMode('text-only');
          setIsMicMuted(true);
          setIsCamOff(true);
          notify(
            'Kamera dan mikrofon tidak ditemukan atau diblokir. Koneksi tetap dilanjutkan dalam mode chat teks & file.',
            'warning'
          );
          return null;
        }
      }
    })();

    try {
      return await streamPromiseRef.current;
    } finally {
      streamPromiseRef.current = null;
    }
  }, [notify]);

  const stopStream = useCallback(() => {
    streamPromiseRef.current = null;
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((track) => {
        try {
          track.stop();
        } catch {
          // ignore
        }
      });
    }
    localStreamRef.current = null;
    mediaModeRef.current = 'none';
    setLocalStream(null);
    setMediaMode('none');
    setIsMicMuted(false);
    setIsCamOff(false);
  }, []);

  const toggleMic = useCallback(() => {
    const stream = localStreamRef.current;
    if (!stream) return;
    const audioTracks = stream.getAudioTracks();
    if (audioTracks.length === 0) return;

    setIsMicMuted((prev) => {
      const next = !prev;
      audioTracks.forEach((track) => {
        track.enabled = !next;
      });
      return next;
    });
  }, []);

  const toggleCam = useCallback(() => {
    const stream = localStreamRef.current;
    if (!stream) return;
    const videoTracks = stream.getVideoTracks();
    if (videoTracks.length === 0) return;

    setIsCamOff((prev) => {
      const next = !prev;
      videoTracks.forEach((track) => {
        track.enabled = !next;
      });
      return next;
    });
  }, []);

  useEffect(() => {
    return () => {
      stopStream();
    };
  }, [stopStream]);

  const hasAudioTrack = Boolean(localStream && localStream.getAudioTracks().length > 0);
  const hasVideoTrack = Boolean(localStream && localStream.getVideoTracks().length > 0);

  return {
    localStream,
    localStreamRef,
    mediaMode,
    mediaModeRef,
    isMicMuted,
    isCamOff,
    hasAudioTrack,
    hasVideoTrack,
    acquireStream,
    stopStream,
    toggleMic,
    toggleCam,
  };
}
