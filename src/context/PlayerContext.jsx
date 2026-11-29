import React, { createContext, useContext, useState, useEffect, useRef, useCallback } from "react";
import { TRACKS } from "../data/mockData";
import { songsAPI, favouritesAPI } from "../services/api";

/**
 * Checks whether a track is legally playable.
 * Fail-Closed:
 * - If isPlayable === false, returns false.
 * - If restricted, returns false.
 * - If pending, returns false.
 * - If official_youtube_embed, requires valid 11-char videoId and embeddable !== false.
 * - If native stream, requires non-empty audioUrl/streamUrl.
 */
/**
 * Inspects a track's available playback sources based on metadata and source enablement.
 */
export const getTrackSources = (track) => {
  if (!track) {
    return { hasYouTube: false, hasDirectAudio: false, isDual: false, isNeither: true };
  }
  const vid = track.youtubeVideoId || track.videoId || track.playbackSources?.youtube?.videoId;
  const hasYT = Boolean(
    vid &&
    typeof vid === "string" &&
    /^[a-zA-Z0-9_-]{11}$/.test(vid.trim()) &&
    track.embeddable !== false &&
    track.availableSources?.youtube !== false &&
    track.playbackSources?.youtube?.enabled !== false
  );

  const audioStream = track.audioUrl || track.streamUrl || track.playbackSources?.directAudio?.audioUrl;
  const hasAudio = Boolean(
    audioStream &&
    typeof audioStream === "string" &&
    audioStream.trim().length > 0 &&
    track.availableSources?.directAudio !== false &&
    track.playbackSources?.directAudio?.enabled !== false
  );

  return {
    hasYouTube: hasYT,
    hasDirectAudio: hasAudio,
    isDual: hasYT && hasAudio,
    isNeither: !hasYT && !hasAudio,
  };
};

/**
 * Validates whether a track represents an official YouTube embed.
 */
export const isYTTrack = (t) => {
  if (!t) return false;
  const { hasYouTube } = getTrackSources(t);
  return hasYouTube;
};

/**
 * Checks whether a track is legally playable.
 * Fail-Closed:
 * - If isPlayable === false, returns false.
 * - If restricted, returns false.
 * - If pending, returns false.
 * - Requires at least one enabled and authorized playback source (YouTube or Direct Audio).
 */
export const isTrackPlayable = (track) => {
  if (!track) return false;
  if (track.isPlayable === false) return false;
  if (track.verificationStatus === "restricted") return false;
  if (track.playbackBlockedReason) return false;
  if (track.adminPlaybackEnabled === false) return false;

  const { hasYouTube, hasDirectAudio } = getTrackSources(track);
  return hasYouTube || hasDirectAudio;
};

const PlayerContext = createContext(null);

export const PlayerProvider = ({ children }) => {
  const playableInitialQueue = TRACKS.filter(isTrackPlayable);
  const initialTrack = playableInitialQueue[0] || TRACKS[0];
  const initialNormTrack = initialTrack
    ? { ...initialTrack, youtubeVideoId: initialTrack.youtubeVideoId || initialTrack.videoId }
    : null;

  const [currentTrack, setCurrentTrack] = useState(initialNormTrack);
  const currentTrackRef = useRef(initialNormTrack);
  useEffect(() => {
    currentTrackRef.current = currentTrack;
  }, [currentTrack]);

  const resolveInitialMode = (track) => {
    if (!track) return "native";
    const { hasYouTube, hasDirectAudio } = getTrackSources(track);
    if (hasYouTube && hasDirectAudio) {
      let savedPref = "youtube";
      try {
        savedPref = localStorage.getItem("soniq_preferred_playback_source") || track.playbackSources?.preferredSource || "youtube";
      } catch (e) {}
      return (savedPref === "direct_audio") ? "native" : "youtube";
    }
    if (hasYouTube) return "youtube";
    if (hasDirectAudio) return "native";
    return "native";
  };

  const [playbackMode, setPlaybackMode] = useState(() => resolveInitialMode(initialNormTrack));
  const playbackModeRef = useRef(playbackMode);
  useEffect(() => {
    playbackModeRef.current = playbackMode;
  }, [playbackMode]);

  const [isPlaying, setIsPlaying] = useState(false);
  const isPlayingRef = useRef(isPlaying);
  useEffect(() => {
    isPlayingRef.current = isPlaying;
  }, [isPlaying]);

  const [currentTime, setCurrentTime] = useState(0);
  const currentTimeRef = useRef(currentTime);
  useEffect(() => {
    currentTimeRef.current = currentTime;
  }, [currentTime]);
  const [duration, setDuration] = useState(initialTrack.duration || 180);
  const [volume, setVolumeState] = useState(0.8);
  const [isMuted, setIsMuted] = useState(false);
  const [isShuffled, setIsShuffled] = useState(false);
  const [repeatMode, setRepeatMode] = useState("off");
  const [queue, setQueue] = useState(playableInitialQueue);
  const [playbackAlert, setPlaybackAlert] = useState({ visible: false, message: "", type: "warning" });
  const [queueIndex, setQueueIndex] = useState(0);
  const [isYouTubeDockOpen, setIsYouTubeDockOpen] = useState(true);
  const [likedTrackIds, setLikedTrackIds] = useState(() => {
    try {
      const saved = localStorage.getItem("vasufy_liked_tracks");
      if (saved) return new Set(JSON.parse(saved));
    } catch (e) {}
    return new Set(TRACKS.filter(t => t.isLiked).map(t => t.id));
  });
  const [isQueueOpen, setIsQueueOpen] = useState(false);
  const [recentlyPlayed, setRecentlyPlayed] = useState([TRACKS[0], TRACKS[1], TRACKS[2]]);

  // Shuffle Deck & History Management
  const [shuffleHistory, setShuffleHistory] = useState([0]);
  const [shufflePointer, setShufflePointer] = useState(0);

  // Stable Refs to eliminate stale closures
  const queueRef = useRef(queue);
  const queueIndexRef = useRef(queueIndex);
  const repeatModeRef = useRef(repeatMode);
  const isShuffledRef = useRef(isShuffled);
  const shuffleHistoryRef = useRef(shuffleHistory);
  const shufflePointerRef = useRef(shufflePointer);
  const handleTrackEndRef = useRef(null);
  const nextTrackRef = useRef(null);

  useEffect(() => { queueRef.current = queue; }, [queue]);
  useEffect(() => { queueIndexRef.current = queueIndex; }, [queueIndex]);
  useEffect(() => { repeatModeRef.current = repeatMode; }, [repeatMode]);
  useEffect(() => { isShuffledRef.current = isShuffled; }, [isShuffled]);
  useEffect(() => { shuffleHistoryRef.current = shuffleHistory; }, [shuffleHistory]);
  useEffect(() => { shufflePointerRef.current = shufflePointer; }, [shufflePointer]);

  const audioRef = useRef(new Audio());
  const prevVolumeRef = useRef(0.8);
  const ytControllerRef = useRef(null);
  const lastTrackedPlayIdRef = useRef(null);

  const registerYtController = useCallback((controller) => {
    ytControllerRef.current = controller;
  }, []);

  // Central Track End Handler
  const handleTrackEnd = useCallback(() => {
    const mode = repeatModeRef.current;
    if (mode === "one") {
      lastTrackedPlayIdRef.current = null;
      if (playbackModeRef.current === "youtube") {
        ytControllerRef.current?.seek(0);
        ytControllerRef.current?.play();
        setIsPlaying(true);
      } else {
        const audio = audioRef.current;
        if (audio) {
          audio.currentTime = 0;
          audio.play().catch(() => {});
          setIsPlaying(true);
        }
      }
    } else {
      nextTrackRef.current?.();
    }
  }, []);

  useEffect(() => {
    handleTrackEndRef.current = handleTrackEnd;
  }, [handleTrackEnd]);

  // Initialize and handle Audio instance events with stable ref delegates
  useEffect(() => {
    const audio = audioRef.current;
    audio.preload = "metadata";

    const handleTimeUpdate = () => setCurrentTime(audio.currentTime);
    const handleLoadedMetadata = () => {
      if (audio.duration && !isNaN(audio.duration)) {
        setDuration(audio.duration);
      }
    };
    const handleEnded = () => {
      handleTrackEndRef.current?.();
    };
    const handlePlay = () => setIsPlaying(true);
    const handlePause = () => setIsPlaying(false);
    const handleAudioError = () => {
      if (playbackModeRef.current === "youtube" || !audio.getAttribute("src")) {
        return;
      }
      const code = audio.error ? audio.error.code : 0;
      let msg = "Audio playback failed.";
      if (code === 1) msg = "Audio playback aborted.";
      else if (code === 2) msg = "Network error downloading audio stream.";
      else if (code === 3) msg = "Audio decoding error or unsupported format.";
      else if (code === 4) msg = "Audio stream link expired or unavailable.";
      console.warn("[PlayerContext] Audio error code:", code, msg);
      setIsPlaying(false);
      setPlaybackAlert({
        visible: true,
        message: msg,
        type: "warning"
      });
      setTimeout(() => setPlaybackAlert(prev => ({ ...prev, visible: false })), 4000);
    };
    audio.addEventListener('error', handleAudioError);
    audio.addEventListener("timeupdate", handleTimeUpdate);
    audio.addEventListener("loadedmetadata", handleLoadedMetadata);
    audio.addEventListener("ended", handleEnded);
    audio.addEventListener("play", handlePlay);
    audio.addEventListener("pause", handlePause);

    return () => {
      audio.removeEventListener("timeupdate", handleTimeUpdate);
      audio.removeEventListener("loadedmetadata", handleLoadedMetadata);
      audio.removeEventListener("ended", handleEnded);
      audio.removeEventListener("play", handlePlay);
      audio.removeEventListener("pause", handlePause);
      audio.removeEventListener("error", handleAudioError);
    };
  }, []);

  // Update audio source when currentTrack changes
  useEffect(() => {
    if (!currentTrack) return;
    const initialMode = resolveInitialMode(currentTrack);
    setPlaybackMode(initialMode);

    if (initialMode === "youtube") {
      // Native audio is stopped and source cleared safely without firing error event
      const audio = audioRef.current;
      if (audio) {
        audio.pause();
        audio.removeAttribute("src");
        audio.load();
      }
      setDuration(currentTrack.duration || 240);
      setIsYouTubeDockOpen(true);
    } else {
      // Pause YouTube player if active
      ytControllerRef.current?.pause();
      // Native audio stream loaded
      const audio = audioRef.current;
      const streamSrc = currentTrack.audioUrl || currentTrack.streamUrl || currentTrack.playbackSources?.directAudio?.audioUrl;
      if (streamSrc) {
        if (audio.getAttribute("src") !== streamSrc) {
          audio.src = streamSrc;
          audio.load();
        }
        setDuration(currentTrack.duration || 180);
        if (isPlaying) {
          audio.play().catch((err) => {
            console.warn("Audio autoplay blocked or stream unavailable:", err.message);
            setIsPlaying(false);
          });
        }
      }
    }

    // Exactly-once playback tracking per distinct song play event (skips synthetic mock IDs)
    const trackPlayId = (currentTrack._id || currentTrack.id || '').toString().trim();
    if (trackPlayId && !/^(track-\d+|mock-|temp-|client-|local-)/i.test(trackPlayId)) {
      if (lastTrackedPlayIdRef.current !== trackPlayId) {
        lastTrackedPlayIdRef.current = trackPlayId;
        songsAPI.play(trackPlayId).catch(() => {});
      }
    }

    // Update browser document title
    document.title = `${currentTrack.title} • ${currentTrack.artist} | SONIQ`;
    // Record recently played
    setRecentlyPlayed(prev => [currentTrack, ...prev.filter(t => (t.id || t._id) !== (currentTrack.id || currentTrack._id))].slice(0, 20));
  }, [currentTrack]);

  // Seamless Dual Playback Source Switcher
  const switchPlaybackSource = useCallback((targetSource) => {
    const track = currentTrackRef.current;
    if (!track) return;

    const normTarget = targetSource === 'youtube' ? 'youtube' : 'native';
    if (playbackModeRef.current === normTarget) return;

    const { hasYouTube, hasDirectAudio } = getTrackSources(track);
    if (normTarget === 'youtube' && !hasYouTube) {
      setPlaybackAlert({
        visible: true,
        message: 'YouTube Official Player is unavailable for this track.',
        type: 'warning',
      });
      setTimeout(() => setPlaybackAlert((prev) => ({ ...prev, visible: false })), 3500);
      return;
    }

    if (normTarget === 'native' && !hasDirectAudio) {
      setPlaybackAlert({
        visible: true,
        message: 'Direct Audio Player is unavailable for this track.',
        type: 'warning',
      });
      setTimeout(() => setPlaybackAlert((prev) => ({ ...prev, visible: false })), 3500);
      return;
    }

    // Persist user preference for future dual-source tracks
    try {
      localStorage.setItem('soniq_preferred_playback_source', normTarget === 'youtube' ? 'youtube' : 'direct_audio');
    } catch (e) {}

    const wasPlaying = isPlayingRef.current;
    const captureTime = currentTimeRef.current;

    if (normTarget === 'youtube') {
      // 1. Immediately pause and silence HTML5 native audio engine
      const audio = audioRef.current;
      if (audio) {
        audio.pause();
        audio.removeAttribute('src');
        audio.load();
      }

      setPlaybackMode('youtube');
      setIsYouTubeDockOpen(true);

      setTimeout(() => {
        if (ytControllerRef.current) {
          if (captureTime > 0) {
            ytControllerRef.current.seek(captureTime);
          }
          if (wasPlaying) {
            ytControllerRef.current.play();
            setIsPlaying(true);
          }
        }
      }, 60);
    } else {
      // 2. Immediately pause YouTube player engine
      ytControllerRef.current?.pause();

      setPlaybackMode('native');

      const audio = audioRef.current;
      const streamSrc = track.audioUrl || track.streamUrl || track.playbackSources?.directAudio?.audioUrl;
      if (audio && streamSrc) {
        if (audio.getAttribute('src') !== streamSrc) {
          audio.src = streamSrc;
          audio.load();
        }
        if (captureTime > 0) {
          audio.currentTime = captureTime;
        }
        if (wasPlaying) {
          audio.play().catch((err) => {
            console.warn('Direct audio autoplay error:', err.message);
            setIsPlaying(false);
          });
          setIsPlaying(true);
        }
      }
    }
  }, []);

  // Handle Play / Pause commands for Native Audio
  useEffect(() => {
    if (playbackMode === "youtube") return;
    const audio = audioRef.current;
    if (isPlaying) {
      if (audio.paused && audio.src) {
        audio.play().catch(() => setIsPlaying(false));
      }
    } else {
      if (!audio.paused) {
        audio.pause();
      }
    }
  }, [isPlaying, playbackMode]);

  // Handle Volume & Mute changes for Native Audio
  useEffect(() => {
    const audio = audioRef.current;
    audio.volume = isMuted ? 0 : volume;
  }, [volume, isMuted]);

  const playTrack = useCallback((track, newQueue = null) => {
    if (!track) return;

    // Safety Guard: Check if track is legally playable
    if (!isTrackPlayable(track)) {
      const msg = track?.playbackBlockedMessage || (track?.verificationStatus === "pending"
        ? "Track unavailable: Pending manual licensing review."
        : "Track unavailable: Playback is restricted for this track.");
      console.warn("[Player Safety]", msg, track?.title);
      setPlaybackAlert({ visible: true, message: msg, type: "warning" });
      setTimeout(() => setPlaybackAlert(prev => ({ ...prev, visible: false })), 4000);
      return;
    }

    const normTrack = {
      ...track,
      id: track.id || track._id,
      _id: track._id || track.id,
      youtubeVideoId: track.youtubeVideoId || track.videoId
    };

    // Filter queue to ensure no unplayable/restricted tracks are ever queued
    if (newQueue && newQueue.length > 0) {
      const playableNewQueue = newQueue.filter(isTrackPlayable);
      if (playableNewQueue.length > 0) {
        const normQueue = playableNewQueue.map(t => ({ ...t, id: t.id || t._id, _id: t._id || t.id }));
        setQueue(normQueue);
        const index = normQueue.findIndex(t => (t.id || t._id) === (normTrack.id || normTrack._id));
        const resolvedIdx = index !== -1 ? index : 0;
        setQueueIndex(resolvedIdx);
        setShuffleHistory([resolvedIdx]);
        setShufflePointer(0);
      }
    } else {
      const currentQueue = queueRef.current;
      const existingIdx = currentQueue.findIndex(t => (t.id || t._id) === (normTrack.id || normTrack._id));
      if (existingIdx !== -1) {
        setQueueIndex(existingIdx);
        setShuffleHistory([existingIdx]);
        setShufflePointer(0);
      } else {
        const newIdx = currentQueue.length;
        setQueue(prev => [...prev.filter(isTrackPlayable), normTrack]);
        setQueueIndex(newIdx);
        setShuffleHistory([newIdx]);
        setShufflePointer(0);
      }
    }

    const currentId = currentTrackRef.current?.id || currentTrackRef.current?._id;
    const targetId = normTrack.id || normTrack._id;

    if (currentId === targetId) {
      setIsPlaying(true);
      if (isYTTrack(normTrack)) {
        ytControllerRef.current?.play();
      } else if (audioRef.current.paused) {
        audioRef.current.play().catch(() => setIsPlaying(false));
      }
    } else {
      setCurrentTrack(normTrack);
      setIsPlaying(true);
    }
  }, []);

  const playQueueIndex = useCallback((index) => {
    const currentQueue = queueRef.current;
    if (index >= 0 && index < currentQueue.length) {
      setQueueIndex(index);
      setCurrentTrack(currentQueue[index]);
      setIsPlaying(true);
      setShuffleHistory([index]);
      setShufflePointer(0);
    }
  }, []);

  const togglePlay = useCallback(() => {
    const currentQueue = queueRef.current;
    if (!currentTrackRef.current && currentQueue.length > 0) {
      setCurrentTrack(currentQueue[0]);
      setIsPlaying(true);
      return;
    }

    if (playbackModeRef.current === "youtube") {
      if (isPlayingRef.current) {
        ytControllerRef.current?.pause();
        setIsPlaying(false);
      } else {
        ytControllerRef.current?.play();
        setIsPlaying(true);
      }
    } else {
      setIsPlaying(prev => !prev);
    }
  }, []);

  const seek = useCallback((seconds) => {
    const clamped = Math.max(0, Math.min(seconds, duration));
    setCurrentTime(clamped);
    if (playbackModeRef.current === "youtube") {
      ytControllerRef.current?.seek(clamped);
    } else {
      audioRef.current.currentTime = clamped;
    }
  }, [duration]);

  const setVolume = useCallback((val) => {
    const clamped = Math.max(0, Math.min(val, 1));
    setVolumeState(clamped);
    if (clamped > 0 && isMuted) {
      setIsMuted(false);
    }
    if (playbackModeRef.current === "youtube") {
      ytControllerRef.current?.setVolume(clamped);
    }
  }, [isMuted]);

  const toggleMute = useCallback(() => {
    if (isMuted) {
      setIsMuted(false);
      const restored = prevVolumeRef.current > 0 ? prevVolumeRef.current : 0.8;
      setVolumeState(restored);
      if (playbackModeRef.current === "youtube") {
        ytControllerRef.current?.unMute();
        ytControllerRef.current?.setVolume(restored);
      }
    } else {
      prevVolumeRef.current = volume;
      setIsMuted(true);
      if (playbackModeRef.current === "youtube") {
        ytControllerRef.current?.mute();
      }
    }
  }, [isMuted, volume]);

  const nextTrack = useCallback(() => {
    const currentQueue = queueRef.current;
    if (!currentQueue || currentQueue.length === 0) return;

    if (isShuffledRef.current && currentQueue.length > 1) {
      const hist = shuffleHistoryRef.current;
      const ptr = shufflePointerRef.current;

      // If we previously navigated backward with Previous, move forward through shuffle history
      if (ptr < hist.length - 1) {
        const nextPtr = ptr + 1;
        setShufflePointer(nextPtr);
        const nextIdx = hist[nextPtr];
        if (nextIdx >= 0 && nextIdx < currentQueue.length) {
          setQueueIndex(nextIdx);
          setCurrentTrack(currentQueue[nextIdx]);
          setIsPlaying(true);
          return;
        }
      }

      // Generate next unplayed index in the shuffle deck
      const currentIdx = queueIndexRef.current;
      const qLen = currentQueue.length;
      const playedSet = new Set(hist);
      let candidates = [];
      for (let i = 0; i < qLen; i++) {
        if (i !== currentIdx && !playedSet.has(i)) {
          candidates.push(i);
        }
      }
      // If entire deck cycle has been played, start a fresh cycle
      if (candidates.length === 0) {
        candidates = Array.from({ length: qLen }, (_, i) => i).filter(i => i !== currentIdx);
      }

      const nextIdx = candidates.length > 0
        ? candidates[Math.floor(Math.random() * candidates.length)]
        : (currentIdx + 1) % qLen;

      setShuffleHistory(prev => [...prev, nextIdx]);
      setShufflePointer(prev => prev + 1);
      setQueueIndex(nextIdx);
      setCurrentTrack(currentQueue[nextIdx]);
      setIsPlaying(true);
      return;
    }

    // Normal sequential next
    const currentIdx = queueIndexRef.current;
    const nextIdx = currentIdx + 1;
    if (nextIdx < currentQueue.length) {
      setQueueIndex(nextIdx);
      setCurrentTrack(currentQueue[nextIdx]);
      setIsPlaying(true);
      setShuffleHistory([nextIdx]);
      setShufflePointer(0);
    } else if (repeatModeRef.current === "all") {
      setQueueIndex(0);
      setCurrentTrack(currentQueue[0]);
      setIsPlaying(true);
      setShuffleHistory([0]);
      setShufflePointer(0);
    } else {
      setIsPlaying(false);
    }
  }, []);

  useEffect(() => {
    nextTrackRef.current = nextTrack;
  }, [nextTrack]);

  const prevTrack = useCallback(() => {
    const currentQueue = queueRef.current;
    if (!currentQueue || currentQueue.length === 0) return;

    if (currentTimeRef.current > 3) {
      seek(0);
      return;
    }

    // Step backward in shuffle history
    if (isShuffledRef.current && shufflePointerRef.current > 0) {
      const prevPtr = shufflePointerRef.current - 1;
      setShufflePointer(prevPtr);
      const prevIdx = shuffleHistoryRef.current[prevPtr];
      if (prevIdx >= 0 && prevIdx < currentQueue.length) {
        setQueueIndex(prevIdx);
        setCurrentTrack(currentQueue[prevIdx]);
        setIsPlaying(true);
        return;
      }
    }

    const currentIdx = queueIndexRef.current;
    if (currentIdx > 0) {
      const prevIdx = currentIdx - 1;
      setQueueIndex(prevIdx);
      setCurrentTrack(currentQueue[prevIdx]);
      setIsPlaying(true);
      setShuffleHistory([prevIdx]);
      setShufflePointer(0);
    } else {
      seek(0);
    }
  }, [seek]);

  const toggleShuffle = useCallback(() => {
    setIsShuffled(prev => {
      const next = !prev;
      if (next) {
        setShuffleHistory([queueIndexRef.current]);
        setShufflePointer(0);
      }
      return next;
    });
  }, []);

  const cycleRepeat = useCallback(() => {
    setRepeatMode(prev => {
      if (prev === "off") return "all";
      if (prev === "all") return "one";
      return "off";
    });
  }, []);

  const toggleLike = useCallback((trackId) => {
    setLikedTrackIds(prev => {
      const next = new Set(prev);
      if (next.has(trackId)) {
        next.delete(trackId);
      } else {
        next.add(trackId);
      }
      try {
        localStorage.setItem("vasufy_liked_tracks", JSON.stringify(Array.from(next)));
      } catch (e) {}
      favouritesAPI.toggle(trackId).catch(() => {});
      return next;
    });
  }, []);

  const isLiked = useCallback((trackId) => likedTrackIds.has(trackId), [likedTrackIds]);

  const toggleQueue = useCallback(() => setIsQueueOpen(prev => !prev), []);
  const closeQueue = useCallback(() => setIsQueueOpen(false), []);

  const addToQueue = useCallback((track) => {
    if (!track) return false;
    if (!isTrackPlayable(track)) {
      setPlaybackAlert({
        visible: true,
        message: "Cannot add to queue: Track unavailable due to licensing restrictions.",
        type: "warning",
      });
      setTimeout(() => setPlaybackAlert(prev => ({ ...prev, visible: false })), 3500);
      return false;
    }

    const normTrack = {
      ...track,
      id: track.id || track._id,
      _id: track._id || track.id,
      youtubeVideoId: track.youtubeVideoId || track.videoId
    };

    setQueue(prev => [...prev, normTrack]);
    setPlaybackAlert({
      visible: true,
      message: `Added to Queue: ${normTrack.title}`,
      type: "success"
    });
    setTimeout(() => setPlaybackAlert(prev => ({ ...prev, visible: false })), 2500);
    return true;
  }, []);

  const playNext = useCallback((track) => {
    if (!track) return false;
    if (!isTrackPlayable(track)) {
      setPlaybackAlert({
        visible: true,
        message: "Cannot play next: Track unavailable due to licensing restrictions.",
        type: "warning",
      });
      setTimeout(() => setPlaybackAlert(prev => ({ ...prev, visible: false })), 3500);
      return false;
    }

    const normTrack = {
      ...track,
      id: track.id || track._id,
      _id: track._id || track.id,
      youtubeVideoId: track.youtubeVideoId || track.videoId
    };

    setQueue(prev => {
      const currentIdx = queueIndexRef.current;
      const insertIdx = Math.min(prev.length, currentIdx + 1);
      const nextQueue = [...prev];
      nextQueue.splice(insertIdx, 0, normTrack);
      return nextQueue;
    });

    setPlaybackAlert({
      visible: true,
      message: `Playing Next: ${normTrack.title}`,
      type: "success"
    });
    setTimeout(() => setPlaybackAlert(prev => ({ ...prev, visible: false })), 2500);
    return true;
  }, []);

  const clearUpcomingQueue = useCallback(() => {
    setQueue(prev => prev.slice(0, queueIndexRef.current + 1));
    setPlaybackAlert({
      visible: true,
      message: "Upcoming queue cleared.",
      type: "info"
    });
    setTimeout(() => setPlaybackAlert(prev => ({ ...prev, visible: false })), 2500);
  }, []);

  const removeFromQueue = useCallback((index) => {
    setQueue(prev => {
      if (prev.length <= 1) return prev;
      const newQueue = prev.filter((_, idx) => idx !== index);
      const currentIdx = queueIndexRef.current;
      if (index === currentIdx) {
        const nextIdx = Math.min(currentIdx, newQueue.length - 1);
        setQueueIndex(nextIdx);
        setCurrentTrack(newQueue[nextIdx]);
      } else if (index < currentIdx) {
        setQueueIndex(prevIdx => prevIdx - 1);
      }
      return newQueue;
    });
  }, []);

  // Global Keyboard shortcuts listener
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA") return;

      if (e.code === "Space") {
        e.preventDefault();
        togglePlay();
      } else if (e.code === "KeyM") {
        e.preventDefault();
        toggleMute();
      } else if (e.code === "ArrowRight" && (e.ctrlKey || e.metaKey)) {
        e.preventDefault();
        nextTrack();
      } else if (e.code === "ArrowLeft" && (e.ctrlKey || e.metaKey)) {
        e.preventDefault();
        prevTrack();
      } else if (e.code === "Escape") {
        closeQueue();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [togglePlay, toggleMute, nextTrack, prevTrack, closeQueue]);

  return (
    <PlayerContext.Provider
      value={{
        currentTrack,
        playbackMode,
        isPlaying,
        setIsPlaying,
        currentTime,
        setCurrentTime,
        duration,
        setDuration,
        volume,
        isMuted,
        isShuffled,
        repeatMode,
        queue,
        queueIndex,
        isQueueOpen,
        isYouTubeDockOpen,
        setIsYouTubeDockOpen,
        registerYtController,
        recentlyPlayed,
        playTrack,
        playQueueIndex,
        togglePlay,
        seek,
        setVolume,
        toggleMute,
        nextTrack,
        prevTrack,
        handleTrackEnd,
        toggleShuffle,
        cycleRepeat,
        toggleLike,
        isLiked,
        toggleQueue,
        closeQueue,
        addToQueue,
        playNext,
        clearUpcomingQueue,
        removeFromQueue,
        playbackAlert,
        setPlaybackAlert,
        isTrackPlayable,
        activeSource: playbackMode === 'youtube' ? 'youtube' : 'direct_audio',
        availableSources: getTrackSources(currentTrack),
        switchPlaybackSource,
        getTrackSources,
      }}
    >
      {children}
    </PlayerContext.Provider>
  );
};

export const usePlayer = () => {
  const context = useContext(PlayerContext);
  if (!context) {
    throw new Error("usePlayer must be used within a PlayerProvider");
  }
  return context;
};
