import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, AudioWaveform, Pause, Play, Sliders } from 'lucide-react';
import { ArtworkImage } from '../components/ArtworkImage';
import { useAudioPlayer } from '../contexts/AudioPlayerContext';
import { useSiteData } from '../contexts/SiteDataContext';
import { formatDuration } from '../lib/validation';

const SOUND_LAB_PILLARS = [
  {
    title: 'Music Production',
    slug: 'music-production',
    description:
      'Original composition, arrangement, instrumentation and complete music production built around the artist’s voice and intent.',
  },
  {
    title: 'Recording',
    slug: 'vocal-recording',
    description:
      'Focused vocal and instrumental recording with calibrated gain staging, acoustic isolation, and attentive take coaching.',
  },
  {
    title: 'Mixing and Mastering',
    slug: 'mixing',
    description:
      'Precision tonal balance, dynamic control, stereo depth, clarity and final audio refinement ready for streaming and broadcast.',
  },
  {
    title: 'Live Instrument Tracking',
    slug: 'live-instrument-recording',
    description:
      'Recording of live guitar, bass, drums, keyboards and acoustic instruments to inject genuine human groove and texture.',
  },
  {
    title: 'Creative Development',
    slug: 'songwriting-consultation',
    description:
      'Songwriting consultation, structural arrangement, musical direction and creative guidance prior to and during tracking.',
  },
  {
    title: 'Audio Production',
    slug: 'jingles',
    description:
      'Commercial jingles, audiobooks, spoken-word production and branded audio systems engineered for clarity.',
  },
];

export const SoundLabPage: React.FC = () => {
  const { homepage, soundLabDemos } = useSiteData();
  const { pauseForExternalAudio } = useAudioPlayer();

  const publishedDemos = soundLabDemos.filter((d) => d.rawAudioUrl && d.processedAudioUrl);
  const activeDemo = publishedDemos[0] || null;

  const [mode, setMode] = useState<'raw' | 'processed'>('processed');
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);

  const audioARef = useRef<HTMLAudioElement | null>(null);
  const audioBRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    const handleGlobalStart = () => {
      audioARef.current?.pause();
      audioBRef.current?.pause();
      setIsPlaying(false);
    };
    window.addEventListener('kulzbeat-global-audio-start', handleGlobalStart);
    return () => {
      window.removeEventListener('kulzbeat-global-audio-start', handleGlobalStart);
      audioARef.current?.pause();
      audioBRef.current?.pause();
    };
  }, []);

  const toggleABPlayback = () => {
    const a = audioARef.current;
    const b = audioBRef.current;
    if (!a || !b || !activeDemo) return;

    if (isPlaying) {
      a.pause();
      b.pause();
      setIsPlaying(false);
    } else {
      pauseForExternalAudio();
      const targetTime = mode === 'raw' ? a.currentTime : b.currentTime;
      a.currentTime = targetTime;
      b.currentTime = targetTime;
      a.muted = mode !== 'raw';
      b.muted = mode !== 'processed';
      void Promise.all([a.play(), b.play()])
        .then(() => setIsPlaying(true))
        .catch(() => setIsPlaying(false));
    }
  };

  const switchABMode = (nextMode: 'raw' | 'processed') => {
    setMode(nextMode);
    if (audioARef.current && audioBRef.current) {
      audioARef.current.muted = nextMode !== 'raw';
      audioBRef.current.muted = nextMode !== 'processed';
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-8 py-8 sm:py-12 space-y-14">
      {/* Header Split */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch border-b border-black/10 dark:border-white/10 pb-10">
        <div className="lg:col-span-6 flex flex-col justify-center">
          <div className="inline-flex items-center gap-2 text-xs font-mono uppercase tracking-widest text-[#CA8A04] dark:text-[#FACC15] mb-3">
            <AudioWaveform className="w-4 h-4" />
            <span>Kulzbeat Sound Lab</span>
          </div>
          <h1 className="font-display font-extrabold text-3xl sm:text-4xl tracking-tight mb-4">
            Engineering & Production Architecture
          </h1>
          <p className="text-sm sm:text-base text-[#4A4A48] dark:text-neutral-300 leading-relaxed mb-6">
            Inside Kulzbeat Sound Lab, musical ideas undergo disciplined arrangement, transparent capture, and deliberate tonal shaping—ensuring every element translates with authority.
          </p>
          <div className="flex flex-wrap gap-3">
            <Link
              to="/book?type=Mixing+and+Mastering"
              className="px-5 py-3 rounded-xl bg-[#FACC15] text-[#101010] font-semibold text-sm hover:bg-[#EAB308] transition-colors whitespace-nowrap"
            >
              Book Engineering Session
            </Link>
            <Link
              to="/services"
              className="px-5 py-3 rounded-xl border border-black/15 dark:border-white/15 font-semibold text-sm hover:border-[#FACC15] transition-colors whitespace-nowrap"
            >
              View All Services
            </Link>
          </div>
        </div>

        <div className="lg:col-span-6">
          <div className="rounded-2xl overflow-hidden border border-black/10 dark:border-white/10 aspect-video lg:h-full bg-[#181818]">
            <ArtworkImage
              src={homepage.soundLabImageUrl}
              alt="Kulzbeat Sound Lab analog hardware and mastering chain"
              title="Kulzbeat Sound Lab"
            />
          </div>
        </div>
      </section>

      {/* Six Capabilities Grid */}
      <section>
        <h2 className="font-display font-bold text-2xl tracking-tight mb-6">
          Core Sound Lab Disciplines
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {SOUND_LAB_PILLARS.map((item, idx) => (
            <div
              key={item.title}
              className="rounded-2xl border border-black/10 dark:border-white/10 bg-white dark:bg-[#202020] p-6 flex flex-col justify-between"
            >
              <div>
                <span className="font-mono text-xs text-[#777777] tabular-nums block mb-2">
                  {String(idx + 1).padStart(2, '0')}
                </span>
                <h3 className="font-display font-bold text-lg mb-2">{item.title}</h3>
                <p className="text-sm text-[#4A4A48] dark:text-neutral-400 leading-relaxed">
                  {item.description}
                </p>
              </div>
              <div className="mt-5 pt-4 border-t border-black/5 dark:border-white/5 flex items-center justify-between">
                <Link
                  to={`/services/${item.slug}`}
                  className="text-xs font-semibold hover:text-[#CA8A04] dark:hover:text-[#FACC15] inline-flex items-center gap-1"
                >
                  <span>Service Details</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
                <Link
                  to={`/book?type=${encodeURIComponent(item.title)}`}
                  className="text-xs font-semibold text-[#CA8A04] dark:text-[#FACC15] hover:underline"
                >
                  Book
                </Link>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Optional A/B Audio Comparison (Only rendered when paired files exist) */}
      {activeDemo && (
        <section className="rounded-3xl border border-black/10 dark:border-white/10 bg-white dark:bg-[#181818] p-6 sm:p-8">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 mb-6">
            <div>
              <div className="inline-flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-[#CA8A04] dark:text-[#FACC15] mb-1.5">
                <Sliders className="w-3.5 h-3.5" />
                <span>A / B Signal Comparison {activeDemo.isSample ? '· Sample Demo' : ''}</span>
              </div>
              <h2 className="font-display font-bold text-2xl tracking-tight">
                {activeDemo.title}
              </h2>
              <p className="text-sm text-[#4A4A48] dark:text-neutral-400 mt-1 max-w-2xl">
                {activeDemo.description}
              </p>
            </div>

            <div className="flex items-center gap-2 p-1 rounded-xl bg-[#ECECE8] dark:bg-[#101010] border border-black/10 dark:border-white/10 self-start">
              <button
                type="button"
                onClick={() => switchABMode('raw')}
                className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap min-h-[40px] ${
                  mode === 'raw'
                    ? 'bg-white dark:bg-[#202020] text-[#101010] dark:text-white shadow-sm'
                    : 'text-[#777777] hover:text-[#101010] dark:hover:text-white'
                }`}
              >
                A: Unprocessed
              </button>
              <button
                type="button"
                onClick={() => switchABMode('processed')}
                className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap min-h-[40px] ${
                  mode === 'processed'
                    ? 'bg-[#FACC15] text-[#101010] shadow-sm'
                    : 'text-[#777777] hover:text-[#101010] dark:hover:text-white'
                }`}
              >
                B: Processed
              </button>
            </div>
          </div>

          {/* Synchronized Hidden Audio Elements */}
          <audio
            ref={audioARef}
            src={activeDemo.rawAudioUrl}
            preload="none"
            onTimeUpdate={(e) => {
              if (mode === 'raw') setCurrentTime(e.currentTarget.currentTime);
            }}
            onLoadedMetadata={(e) => setDuration(e.currentTarget.duration || 10)}
            onEnded={() => setIsPlaying(false)}
          />
          <audio
            ref={audioBRef}
            src={activeDemo.processedAudioUrl}
            preload="none"
            onTimeUpdate={(e) => {
              if (mode === 'processed') setCurrentTime(e.currentTarget.currentTime);
            }}
            onEnded={() => setIsPlaying(false)}
          />

          <div className="flex items-center gap-4 p-4 rounded-2xl bg-[#F5F5F2] dark:bg-[#202020] border border-black/10 dark:border-white/10">
            <button
              type="button"
              onClick={toggleABPlayback}
              aria-label={isPlaying ? 'Pause A/B comparison' : 'Play A/B comparison'}
              className="w-12 h-12 rounded-full bg-[#FACC15] text-[#101010] flex items-center justify-center hover:bg-[#EAB308] shrink-0"
            >
              {isPlaying ? (
                <Pause className="w-5 h-5 fill-current" />
              ) : (
                <Play className="w-5 h-5 fill-current ml-0.5" />
              )}
            </button>

            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between text-xs mb-1.5">
                <span className="font-semibold">
                  Active Signal: {mode === 'raw' ? 'A — Unprocessed Input' : 'B — Processed Chain'}
                </span>
                <span className="font-mono tabular-nums text-[#777777]">
                  {formatDuration(currentTime)} / {formatDuration(duration || 10)}
                </span>
              </div>
              <div className="h-2 rounded-full bg-black/10 dark:bg-white/10 overflow-hidden">
                <div
                  className="h-full bg-[#FACC15] transition-all duration-100"
                  style={{
                    width: `${duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0}%`,
                  }}
                />
              </div>
            </div>
          </div>
        </section>
      )}
    </div>
  );
};
