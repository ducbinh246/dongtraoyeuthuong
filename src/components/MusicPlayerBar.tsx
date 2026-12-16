import { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  ListMusic,
  Music2,
  Pause,
  Play,
  Shuffle,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { CAMPAIGN_PLAYLIST } from '../data/campaignData';
import { pickRandomTrackIndex } from '../utils/campaignLogic';

function formatAudioTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const total = Math.floor(seconds);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export function MusicPlayerBar() {
  const [trackIndex, setTrackIndex] = useState<number>(() =>
    pickRandomTrackIndex(CAMPAIGN_PLAYLIST.length),
  );
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [playlistOpen, setPlaylistOpen] = useState(false);
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [awaitingGesture, setAwaitingGesture] = useState(true);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [audioError, setAudioError] = useState<string | null>(null);

  const containerRef = useRef<HTMLElement | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const didMountRef = useRef(false);
  const userPausedRef = useRef(false);
  const wantsPlayRef = useRef(false);
  const currentSong = CAMPAIGN_PLAYLIST[trackIndex];

  // Auto-start gently on first user gesture outside the player controls
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.volume = 0.65;

    const tryAutoplay = () => {
      if (userPausedRef.current) return;
      wantsPlayRef.current = true;
      void audio
        .play()
        .then(() => {
          setIsPlaying(true);
          setAwaitingGesture(false);
          setAudioError(null);
        })
        .catch(() => {
          setAwaitingGesture(true);
        });
    };

    const unlockOnGesture = (event: Event) => {
      if (userPausedRef.current) return;
      if (containerRef.current && event.target instanceof Node && containerRef.current.contains(event.target)) {
        return;
      }
      window.removeEventListener('pointerdown', unlockOnGesture);
      window.removeEventListener('keydown', unlockOnGesture);
      tryAutoplay();
    };

    window.addEventListener('pointerdown', unlockOnGesture);
    window.addEventListener('keydown', unlockOnGesture);

    return () => {
      window.removeEventListener('pointerdown', unlockOnGesture);
      window.removeEventListener('keydown', unlockOnGesture);
    };
  }, []);

  // Load new MP3 source only when track changes after initial mount
  useEffect(() => {
    if (!didMountRef.current) {
      didMountRef.current = true;
      return;
    }
    const audio = audioRef.current;
    if (!audio) return;
    setCurrentTime(0);
    setDuration(0);
    setAudioError(null);
    audio.load();

    if (wantsPlayRef.current && !userPausedRef.current) {
      void audio
        .play()
        .then(() => {
          setIsPlaying(true);
          setAwaitingGesture(false);
        })
        .catch(() => {
          setIsPlaying(false);
          setAwaitingGesture(true);
        });
    }
  }, [trackIndex]);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.muted = isMuted;
    }
  }, [isMuted]);

  const handleTogglePlay = async () => {
    const audio = audioRef.current;
    if (!audio) return;

    if (isPlaying) {
      userPausedRef.current = true;
      wantsPlayRef.current = false;
      audio.pause();
      setIsPlaying(false);
      setAwaitingGesture(false);
    } else {
      userPausedRef.current = false;
      wantsPlayRef.current = true;
      setAudioError(null);
      try {
        await audio.play();
        setIsPlaying(true);
        setAwaitingGesture(false);
      } catch {
        setAudioError('Không thể phát bài hát này ngay lúc này.');
        setIsPlaying(false);
      }
    }
  };

  const handlePrevTrack = () => {
    userPausedRef.current = false;
    wantsPlayRef.current = true;
    setTrackIndex((prev) => (prev - 1 + CAMPAIGN_PLAYLIST.length) % CAMPAIGN_PLAYLIST.length);
  };

  const handleNextTrack = () => {
    userPausedRef.current = false;
    wantsPlayRef.current = true;
    setTrackIndex((prev) => (prev + 1) % CAMPAIGN_PLAYLIST.length);
  };

  const handleShuffleTrack = () => {
    userPausedRef.current = false;
    wantsPlayRef.current = true;
    setTrackIndex((prev) => pickRandomTrackIndex(CAMPAIGN_PLAYLIST.length, prev));
  };

  const handleSelectTrack = (idx: number) => {
    userPausedRef.current = false;
    wantsPlayRef.current = true;
    if (idx === trackIndex && audioRef.current) {
      void audioRef.current
        .play()
        .then(() => {
          setIsPlaying(true);
          setAwaitingGesture(false);
        })
        .catch(() => {});
    } else {
      setTrackIndex(idx);
    }
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const nextSec = Number(e.target.value);
    if (audioRef.current && Number.isFinite(nextSec)) {
      audioRef.current.currentTime = nextSec;
      setCurrentTime(nextSec);
    }
  };

  const progressPct = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;

  return (
    <aside
      ref={containerRef}
      aria-label="Trình phát nhạc chiến dịch thiện nguyện"
      className={
        isCollapsed
          ? 'fixed bottom-3 right-3 z-30'
          : 'fixed bottom-3 right-3 left-3 sm:left-auto sm:w-[376px] z-30'
      }
    >
      {/* Keep audio element permanently mounted so collapsing never interrupts music playback */}
      <audio
        ref={audioRef}
        src={currentSong.audioUrl}
        preload="metadata"
        onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
        onLoadedMetadata={(e) => setDuration(e.currentTarget.duration || 0)}
        onPlay={() => {
          setIsPlaying(true);
          setAwaitingGesture(false);
        }}
        onPause={() => setIsPlaying(false)}
        onEnded={handleNextTrack}
        onError={() => {
          setIsPlaying(false);
          setAudioError('Không tải được tệp nhạc.');
        }}
      />

      {isCollapsed ? (
        <button
          type="button"
          data-testid="music-expand-btn"
          aria-label={`Mở rộng trình phát nhạc — ${currentSong.title}`}
          title={`Mở trình phát nhạc (${currentSong.title})`}
          onClick={() => setIsCollapsed(false)}
          className="relative w-12 h-12 rounded-full bg-[#15221B] hover:bg-[#0F6A4A] text-white shadow-lg border border-white/15 flex items-center justify-center transition-colors cursor-pointer"
        >
          <Music2 className="w-5 h-5 text-[#FACC15]" />
          {isPlaying && (
            <span
              aria-hidden="true"
              className="absolute -top-0.5 -right-0.5 flex h-3.5 w-3.5"
            >
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#4ADE80] opacity-75" />
              <span className="relative inline-flex rounded-full h-3.5 w-3.5 bg-[#22C55E] border-2 border-[#15221B]" />
            </span>
          )}
        </button>
      ) : (
        <>
          {/* Expandable 5-Song Real MP3 Playlist Popover */}
          {playlistOpen && (
            <div
              role="region"
              aria-label="Danh sách nhạc chiến dịch"
              data-testid="music-playlist-popover"
              className="mb-2 bg-white border border-[#D4DCD2] rounded-2xl shadow-lg overflow-hidden"
            >
              <div className="px-4 py-3 border-b border-[#E2E7E0] flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-xs font-bold text-[#15221B]">
                    Nhạc nền Đông trao yêu thương ({CAMPAIGN_PLAYLIST.length} ca khúc)
                  </p>
                  <p className="text-[11px] text-[#5E7065] truncate">{currentSong.moodNote}</p>
                </div>
                <button
                  type="button"
                  aria-label="Đóng danh sách nhạc"
                  onClick={() => setPlaylistOpen(false)}
                  className="p-1.5 rounded-lg text-[#5E7065] hover:bg-[#F1F4F0] cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Interactive Progress Scrubber */}
              <div className="px-4 py-2.5 bg-[#F9FAF8] border-b border-[#E2E7E0] space-y-1.5">
                <div className="flex items-center justify-between text-[11px] font-mono text-[#4B5D52] tabular-nums">
                  <span>{formatAudioTime(currentTime)}</span>
                  <span className="truncate px-2 font-sans font-semibold text-[#0F6A4A]">
                    {isPlaying ? 'Đang phát' : 'Tạm dừng'}
                  </span>
                  <span>{formatAudioTime(duration)}</span>
                </div>
                <input
                  type="range"
                  aria-label="Tua thời gian bài hát"
                  min={0}
                  max={duration || 100}
                  step={1}
                  value={Math.min(currentTime, duration || 100)}
                  onChange={handleSeek}
                  className="w-full h-1.5 accent-[#0F6A4A] cursor-pointer"
                />
                {audioError && <p className="text-[11px] text-[#B91C1C]">{audioError}</p>}
              </div>

              <ul className="divide-y divide-[#EDF2ED] max-h-64 overflow-y-auto">
                {CAMPAIGN_PLAYLIST.map((song, idx) => {
                  const active = idx === trackIndex;
                  return (
                    <li key={song.id}>
                      <button
                        type="button"
                        onClick={() => handleSelectTrack(idx)}
                        className={`w-full text-left px-4 py-2.5 flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                          active ? 'bg-[#EDF5F0]' : 'hover:bg-[#F9FAF8]'
                        }`}
                      >
                        <div className="min-w-0">
                          <p
                            className={`text-xs font-bold truncate ${
                              active ? 'text-[#0F6A4A]' : 'text-[#15221B]'
                            }`}
                          >
                            {idx + 1}. {song.title}
                          </p>
                          <p className="text-[11px] text-[#5E7065] truncate">
                            {song.artist} · {song.moodNote}
                          </p>
                        </div>
                        {active && (
                          <span className="text-[10px] font-bold text-[#0F6A4A] shrink-0">
                            {isPlaying ? 'Đang phát' : 'Đã chọn'}
                          </span>
                        )}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}

          {/* Slim 52px Floating Music Bar with Collapse Toggle */}
          <div
            data-testid="music-player-expanded"
            className="relative overflow-hidden h-[52px] bg-[#15221B] text-white rounded-xl px-2.5 sm:px-3 flex items-center justify-between gap-2 shadow-md border border-white/10"
          >
            {/* Progress hairline at bottom edge */}
            <div
              aria-hidden="true"
              className="absolute bottom-0 left-0 h-[2px] bg-[#38B87C] transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />

            <div className="flex items-center gap-2 min-w-0">
              <button
                type="button"
                aria-label={isPlaying ? 'Tạm dừng nhạc chiến dịch' : 'Phát nhạc chiến dịch'}
                onClick={() => void handleTogglePlay()}
                className="w-8 h-8 rounded-lg bg-[#0F6A4A] hover:bg-[#13825B] flex items-center justify-center shrink-0 transition-colors cursor-pointer"
              >
                {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
              </button>

              <div className="min-w-0">
                <p
                  data-testid="active-song-title"
                  className="text-xs font-bold text-white truncate leading-tight"
                >
                  {currentSong.title}
                </p>
                <p className="text-[11px] text-[#B9C9BF] truncate leading-tight">
                  {currentSong.artist}
                  {awaitingGesture && !isPlaying ? ' · Nhấn để nghe' : ''}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-0.5 shrink-0">
              <button
                type="button"
                aria-label="Bài trước"
                onClick={handlePrevTrack}
                className="p-1.5 rounded-md text-[#C7D6CD] hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
              >
                <SkipBack className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                aria-label="Chuyển bài tiếp theo"
                onClick={handleNextTrack}
                className="p-1.5 rounded-md text-[#C7D6CD] hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
              >
                <SkipForward className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                aria-label="Phát ngẫu nhiên bài khác"
                onClick={handleShuffleTrack}
                className="p-1.5 rounded-md text-[#C7D6CD] hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
              >
                <Shuffle className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                aria-label={isMuted ? 'Bật âm thanh' : 'Tắt tiếng'}
                onClick={() => setIsMuted((prev) => !prev)}
                className="p-1.5 rounded-md text-[#C7D6CD] hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
              >
                {isMuted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
              </button>
              <button
                type="button"
                aria-label={playlistOpen ? 'Thu gọn danh sách nhạc' : 'Mở danh sách 5 bài nhạc chiến dịch'}
                aria-expanded={playlistOpen}
                onClick={() => setPlaylistOpen((prev) => !prev)}
                className="p-1.5 rounded-md text-[#C7D6CD] hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
              >
                {playlistOpen ? (
                  <ChevronUp className="w-4 h-4 rotate-180" />
                ) : (
                  <ListMusic className="w-4 h-4" />
                )}
              </button>
              <button
                type="button"
                data-testid="music-collapse-btn"
                aria-label="Thu gọn trình phát nhạc"
                title="Thu gọn thành nút nhỏ"
                onClick={() => {
                  setPlaylistOpen(false);
                  setIsCollapsed(true);
                }}
                className="p-1.5 rounded-md text-[#C7D6CD] hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
              >
                <ChevronDown className="w-4 h-4" />
              </button>
            </div>
          </div>
        </>
      )}
    </aside>
  );
}
