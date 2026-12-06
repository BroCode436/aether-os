import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Disc3,
  Pause,
  Play,
  Repeat,
  Repeat1,
  Shuffle,
  SkipBack,
  SkipForward,
  Upload,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useOS } from '../../context/OSContext';
import { isAudioFileName } from '../../services/vfs';
import { VfsNode, WindowInstance } from '../../types/os';
import styles from './MusicPlayer.module.css';

interface MusicPlayerProps {
  win: WindowInstance;
}

function formatTime(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return '0:00';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

function cleanTrackTitle(name: string): string {
  return name.replace(/\.[^.]+$/, '').replace(/^\d+\s*-\s*/, '');
}

export const MusicPlayer: React.FC<MusicPlayerProps> = ({ win }) => {
  const { settings, vfsNodes, getNodeByPath, createFile, pushNotification } = useOS();

  const tracks = useMemo<VfsNode[]>(
    () =>
      vfsNodes
        .filter(
          (n) =>
            n.type === 'file' &&
            isAudioFileName(n.name) &&
            n.binaryData &&
            !n.path.startsWith('/Trash/')
        )
        .sort((a, b) => a.name.localeCompare(b.name)),
    [vfsNodes]
  );

  const [currentTrackId, setCurrentTrackId] = useState<string | null>(() => {
    const requested = win.launchData?.trackId as string | undefined;
    return requested ?? tracks[0]?.id ?? null;
  });
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [localVolume, setLocalVolume] = useState(85);
  const [localMute, setLocalMute] = useState(false);
  const [shuffle, setShuffle] = useState(false);
  const [repeat, setRepeat] = useState<'off' | 'all' | 'one'>('all');

  const audioRef = useRef<HTMLAudioElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const uploadRef = useRef<HTMLInputElement>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const sourceConnectedRef = useRef(false);

  // Sync if opened with a specific trackId
  useEffect(() => {
    const requested = win.launchData?.trackId as string | undefined;
    if (requested && tracks.some((t) => t.id === requested)) {
      setCurrentTrackId(requested);
      setIsPlaying(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [win.launchData?._nonce]);

  const currentTrack =
    tracks.find((t) => t.id === currentTrackId) ?? tracks[0] ?? null;

  // Create Blob URL for active track
  const trackUrl = useMemo(() => {
    if (!currentTrack?.binaryData) return null;
    const blob = new Blob([currentTrack.binaryData], {
      type: currentTrack.mimeType || 'audio/wav',
    });
    return URL.createObjectURL(blob);
  }, [currentTrack]);

  useEffect(() => {
    return () => {
      if (trackUrl) URL.revokeObjectURL(trackUrl);
    };
  }, [trackUrl]);

  // Apply master volume * player volume
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    if (settings.isMuted || localMute) {
      audio.volume = 0;
    } else {
      audio.volume = (settings.volume / 100) * (localVolume / 100);
    }
  }, [settings.volume, settings.isMuted, localVolume, localMute]);

  // Play/Pause synchronization
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio || !trackUrl) return;

    if (isPlaying) {
      if (!sourceConnectedRef.current) {
        try {
          const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
          const ctx = new Ctx();
          const analyser = ctx.createAnalyser();
          analyser.fftSize = 64;
          const src = ctx.createMediaElementSource(audio);
          src.connect(analyser);
          analyser.connect(ctx.destination);
          audioCtxRef.current = ctx;
          analyserRef.current = analyser;
          sourceConnectedRef.current = true;
        } catch {
          // Graceful fallback if AudioContext fails
        }
      }
      if (audioCtxRef.current?.state === 'suspended') {
        audioCtxRef.current.resume().catch(() => {});
      }
      audio.play().catch(() => setIsPlaying(false));
    } else {
      audio.pause();
    }
  }, [isPlaying, trackUrl]);

  // Spectrum Visualizer animation loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    const bins = new Uint8Array(32);

    const draw = () => {
      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      if (analyserRef.current && isPlaying) {
        analyserRef.current.getByteFrequencyData(bins);
      } else {
        for (let i = 0; i < bins.length; i++) {
          bins[i] = Math.max(8, bins[i] * 0.9);
        }
      }

      const barCount = 28;
      const gap = 4;
      const barWidth = (w - gap * (barCount + 1)) / barCount;
      const accent = getComputedStyle(document.documentElement)
        .getPropertyValue('--accent')
        .trim() || '#4f8cff';

      for (let i = 0; i < barCount; i++) {
        const val = bins[i] / 255;
        const barH = Math.max(4, val * (h - 14));
        const x = gap + i * (barWidth + gap);
        const y = h - barH - 6;

        ctx.fillStyle = accent;
        ctx.globalAlpha = 0.35 + val * 0.65;
        ctx.beginPath();
        ctx.roundRect(x, y, barWidth, barH, 3);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying]);

  const handleNext = () => {
    if (tracks.length === 0) return;
    if (shuffle && tracks.length > 1) {
      const others = tracks.filter((t) => t.id !== currentTrack?.id);
      const pick = others[Math.floor(Math.random() * others.length)];
      setCurrentTrackId(pick.id);
      setIsPlaying(true);
      return;
    }
    const idx = tracks.findIndex((t) => t.id === currentTrack?.id);
    const nextIdx = (idx + 1) % tracks.length;
    setCurrentTrackId(tracks[nextIdx].id);
    setIsPlaying(true);
  };

  const handlePrev = () => {
    if (tracks.length === 0) return;
    if (audioRef.current && audioRef.current.currentTime > 3) {
      audioRef.current.currentTime = 0;
      return;
    }
    const idx = tracks.findIndex((t) => t.id === currentTrack?.id);
    const prevIdx = (idx - 1 + tracks.length) % tracks.length;
    setCurrentTrackId(tracks[prevIdx].id);
    setIsPlaying(true);
  };

  const handleTrackEnded = () => {
    if (repeat === 'one' && audioRef.current) {
      audioRef.current.currentTime = 0;
      audioRef.current.play().catch(() => {});
      return;
    }
    const idx = tracks.findIndex((t) => t.id === currentTrack?.id);
    if (repeat === 'off' && !shuffle && idx === tracks.length - 1) {
      setIsPlaying(false);
      return;
    }
    handleNext();
  };

  const handleUploadAudio = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const musicFolder = getNodeByPath('/home/user/Music') ?? getNodeByPath('/home/user');
    if (!musicFolder) return;

    let firstAddedId: string | null = null;
    for (const f of Array.from(files)) {
      const buf = await f.arrayBuffer();
      const created = createFile(
        musicFolder.id,
        f.name,
        '',
        { artist: 'Local Upload', coverHue: Math.floor(Math.random() * 360) },
        buf
      );
      if (created && !firstAddedId) firstAddedId = created.id;
    }

    if (firstAddedId) {
      setCurrentTrackId(firstAddedId);
      setIsPlaying(true);
    }

    pushNotification({
      title: 'Audio Added',
      message: `Added ${files.length} track(s) to Music library.`,
      appId: 'music',
      type: 'success',
    });
  };

  const hue = currentTrack?.meta?.coverHue ?? 220;

  return (
    <div className={styles.player}>
      <audio
        ref={audioRef}
        src={trackUrl ?? undefined}
        onCanPlay={() => {
          if (isPlaying && audioRef.current?.paused) {
            audioRef.current.play().catch(() => {});
          }
        }}
        onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
        onLoadedMetadata={(e) => setDuration(e.currentTarget.duration)}
        onEnded={handleTrackEnded}
      />

      <div className={styles.nowPlaying}>
        <div className={styles.artworkRow}>
          <div
            className={styles.albumArt}
            style={{
              background: `radial-gradient(circle at 25% 25%, hsla(${hue}, 85%, 65%, 0.75), hsla(${
                (hue + 45) % 360
              }, 75%, 32%, 0.95))`,
            }}
          >
            <Disc3
              size={48}
              color="rgba(255,255,255,0.88)"
              style={{
                animation: isPlaying ? 'spin 8s linear infinite' : 'none',
              }}
            />
          </div>
          <div className={styles.trackMeta}>
            <span className={styles.trackBadge}>
              {isPlaying ? 'Now Playing' : 'Ready'}
            </span>
            <div className={styles.trackTitle}>
              {currentTrack ? cleanTrackTitle(currentTrack.name) : 'No Track Selected'}
            </div>
            <div className={styles.trackArtist}>
              {currentTrack?.meta?.artist || 'Aether Audio Library'}
              {currentTrack?.meta?.album ? ` · ${currentTrack.meta.album}` : ''}
            </div>
          </div>
        </div>

        <div className={styles.visualizerWrap}>
          <canvas ref={canvasRef} width={360} height={100} className={styles.canvas} />
        </div>

        <div className={styles.scrubberSection}>
          <input
            type="range"
            min={0}
            max={duration || 1}
            step={0.1}
            value={Math.min(currentTime, duration || 1)}
            className={styles.range}
            aria-label="Seek audio position"
            onChange={(e) => {
              const t = Number(e.target.value);
              setCurrentTime(t);
              if (audioRef.current) audioRef.current.currentTime = t;
            }}
          />
          <div className={styles.timeRow}>
            <span>{formatTime(currentTime)}</span>
            <span>{formatTime(duration)}</span>
          </div>
        </div>

        <div className={styles.controlsRow}>
          <div style={{ display: 'flex', gap: 4 }}>
            <button
              type="button"
              className={`${styles.iconBtn} ${shuffle ? styles.active : ''}`}
              title="Shuffle"
              onClick={() => setShuffle((s) => !s)}
            >
              <Shuffle size={15} />
            </button>
            <button
              type="button"
              className={`${styles.iconBtn} ${repeat !== 'off' ? styles.active : ''}`}
              title={`Repeat: ${repeat}`}
              onClick={() =>
                setRepeat((r) => (r === 'off' ? 'all' : r === 'all' ? 'one' : 'off'))
              }
            >
              {repeat === 'one' ? <Repeat1 size={15} /> : <Repeat size={15} />}
            </button>
          </div>

          <div className={styles.transport}>
            <button
              type="button"
              className={styles.iconBtn}
              title="Previous"
              onClick={handlePrev}
            >
              <SkipBack size={18} />
            </button>
            <button
              type="button"
              className={styles.playBtn}
              title={isPlaying ? 'Pause' : 'Play'}
              onClick={() => setIsPlaying((p) => !p)}
            >
              {isPlaying ? <Pause size={19} /> : <Play size={19} style={{ marginLeft: 2 }} />}
            </button>
            <button
              type="button"
              className={styles.iconBtn}
              title="Next"
              onClick={handleNext}
            >
              <SkipForward size={18} />
            </button>
          </div>

          <div className={styles.volumeBox}>
            <button
              type="button"
              onClick={() => setLocalMute((m) => !m)}
              title="Toggle Mute"
            >
              {localMute || localVolume === 0 || settings.isMuted ? (
                <VolumeX size={15} />
              ) : (
                <Volume2 size={15} />
              )}
            </button>
            <input
              type="range"
              min={0}
              max={100}
              value={localMute ? 0 : localVolume}
              className={styles.range}
              aria-label="Player volume"
              onChange={(e) => {
                setLocalMute(false);
                setLocalVolume(Number(e.target.value));
              }}
            />
          </div>
        </div>
      </div>

      <aside className={styles.playlistPane}>
        <div className={styles.playlistHeader}>
          <span>Playlist ({tracks.length})</span>
          <button
            type="button"
            className={styles.uploadBtn}
            onClick={() => uploadRef.current?.click()}
          >
            <Upload size={12} />
            <span>Add Audio</span>
          </button>
          <input
            ref={uploadRef}
            type="file"
            accept="audio/*"
            multiple
            hidden
            onChange={(e) => {
              handleUploadAudio(e.target.files);
              e.target.value = '';
            }}
          />
        </div>

        <div className={styles.trackList}>
          {tracks.map((track, idx) => {
            const active = track.id === currentTrack?.id;
            return (
              <button
                key={track.id}
                type="button"
                className={`${styles.trackRow} ${active ? styles.current : ''}`}
                onClick={() => {
                  setCurrentTrackId(track.id);
                  setIsPlaying(true);
                }}
              >
                <span className={styles.trackIndex}>{active && isPlaying ? '▶' : idx + 1}</span>
                <div className={styles.trackRowInfo}>
                  <div className={styles.trackRowName}>{cleanTrackTitle(track.name)}</div>
                  <div className={styles.trackRowSub}>
                    {track.meta?.artist || 'Audio Track'}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </aside>
    </div>
  );
};
