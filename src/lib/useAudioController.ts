import { useCallback, useEffect, useRef, useState } from 'react';

interface UseAudioController {
  playingId: string | null;
  isBuffering: boolean;
  playError: string | null;
  toggle: (id: string, src: string) => void;
  stop: () => void;
}

// One shared audio element for the whole page. The visible state derives from
// real audio events (play/pause/ended/error), so the icon can never drift from
// what is actually playing. Pausing keeps currentTime; resuming the same source
// continues from that position. Loading a different source resets playback.
export function useAudioController(): UseAudioController {
  const elRef = useRef<HTMLAudioElement | null>(null);
  const currentIdRef = useRef<string | null>(null);
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [isBuffering, setIsBuffering] = useState(false);
  const [playError, setPlayError] = useState<string | null>(null);

  const getEl = useCallback(() => {
    if (!elRef.current) {
      const el = new Audio();
      el.preload = 'metadata';
      elRef.current = el;
    }
    return elRef.current;
  }, []);

  const stop = useCallback(() => {
    const el = elRef.current;
    if (el) el.pause();
    currentIdRef.current = null;
    setPlayingId(null);
    setIsBuffering(false);
  }, []);

  const toggle = useCallback(
    (id: string, src: string) => {
      const el = getEl();
      setPlayError(null);

      if (currentIdRef.current === id && !el.paused) {
        el.pause();
        return;
      }

      const isNewSource = currentIdRef.current !== id;
      currentIdRef.current = id;
      if (isNewSource) {
        el.src = src;
        el.currentTime = 0;
      }
      setIsBuffering(true);
      el.play().catch(() => {
        setPlayError('Playback failed. The audio may be unsupported or unreachable.');
        setIsBuffering(false);
        setPlayingId(null);
        currentIdRef.current = null;
      });
    },
    [getEl],
  );

  useEffect(() => {
    const el = getEl();
    const onPlay = () => setPlayingId(currentIdRef.current);
    const onPause = () => setPlayingId(null);
    const onEnded = () => setPlayingId(null);
    const onWaiting = () => setIsBuffering(true);
    const onPlaying = () => setIsBuffering(false);
    const onError = () => {
      if (!currentIdRef.current) return;
      setPlayError('Playback failed. The audio may be unsupported or unreachable.');
      setPlayingId(null);
      setIsBuffering(false);
      currentIdRef.current = null;
    };
    el.addEventListener('play', onPlay);
    el.addEventListener('pause', onPause);
    el.addEventListener('ended', onEnded);
    el.addEventListener('waiting', onWaiting);
    el.addEventListener('playing', onPlaying);
    el.addEventListener('error', onError);
    return () => {
      el.removeEventListener('play', onPlay);
      el.removeEventListener('pause', onPause);
      el.removeEventListener('ended', onEnded);
      el.removeEventListener('waiting', onWaiting);
      el.removeEventListener('playing', onPlaying);
      el.removeEventListener('error', onError);
      el.pause();
    };
  }, [getEl]);

  return { playingId, isBuffering, playError, toggle, stop };
}
