'use client';

import { useRef, useState } from 'react';

export default function TournamentIntro({ onFinish }: { onFinish: () => void }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [hasStarted, setHasStarted] = useState(false);

  const handleStart = () => {
    setHasStarted(true);
    if (videoRef.current) {
      videoRef.current.volume = 1.0; // Full volume
      videoRef.current.play();
    }
  };

  const handleVideoEnd = () => {
    onFinish(); // Trigger the parent to show the tournament UI
  };

  const handleSkip = () => {
    onFinish(); // Allow skipping
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#05050f] flex items-center justify-center overflow-hidden">
      
      {/* 1. The Video Element */}
      <video
        ref={videoRef}
        src="/intro.mp4"
        className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-1000 ${hasStarted ? 'opacity-100' : 'opacity-0'}`}
        onEnded={handleVideoEnd}
        playsInline
        // We do NOT set "muted", because we want the sound!
      />

      {/* 2. The "Click to Start" Overlay (Bypasses Autoplay blocking) */}
      {!hasStarted && (
        <div className="relative z-10 text-center">
          <button 
            onClick={handleStart}
            className="group relative px-12 py-6 bg-transparent border-2 border-[#e94560] rounded-full overflow-hidden transition-all hover:scale-105 hover:shadow-[0_0_40px_rgba(233,69,96,0.6)]"
          >
            <div className="absolute inset-0 bg-[#e94560]/20 group-hover:bg-[#e94560]/40 transition-all"></div>
            <span className="relative text-3xl font-black text-white tracking-widest uppercase">
              🏆 Enter the Arena
            </span>
          </button>
          <p className="text-gray-500 mt-6 text-sm animate-pulse">Sound On 🔊</p>
        </div>
      )}

      {/* 3. Cinematic Overlay Text (Visible while video plays) */}
      {hasStarted && (
        <div className="relative z-10 text-center pointer-events-none">
          <h1 className="text-7xl md:text-9xl font-black text-transparent bg-clip-text bg-gradient-to-b from-white to-gray-400 uppercase tracking-tighter drop-shadow-[0_0_50px_rgba(233,69,96,0.8)]">
            TOURNAMENT
          </h1>
          <div className="w-full h-1 bg-[#e94560] mt-4 mb-4 shadow-[0_0_20px_#e94560]"></div>
          <h2 className="text-2xl md:text-4xl text-white font-bold tracking-[0.5em]">
            CSTAM 3.0
          </h2>
        </div>
      )}

      {/* 4. Skip Button */}
      {hasStarted && (
        <button 
          onClick={handleSkip}
          className="absolute bottom-8 right-8 z-20 px-4 py-2 bg-black/50 hover:bg-black/80 border border-white/20 text-white text-sm rounded backdrop-blur-md transition"
        >
          Skip →
        </button>
      )}
    </div>
  );
}