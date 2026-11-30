import { useState, useRef, useEffect } from "react";
import desktopBgVideo from "@/assets/desktop-bg-video.mp4";
import mobileBgVideo from "@/assets/mobile-bg-video.mp4";
import desktopBgVideoHi from "@/assets/desktop-bg-video-hi.mp4";
import mobileBgVideoHi from "@/assets/mobile-bg-video-hi.mp4";
import homeBg from "@/assets/home-bg.jpg";
import mobileBg from "@/assets/mobile-bg.jpg";
import { useNetworkSpeed } from "@/hooks/useNetworkSpeed";

interface VideoBackgroundProps {
  beatIntensity?: number;
  onLoaded?: () => void;
}

const VideoBackground = ({ beatIntensity = 0, onLoaded }: VideoBackgroundProps) => {
  const [isMobile] = useState(() => window.innerWidth < 768);
  const [ready, setReady] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const readyRef = useRef(false);
  const { isSlow, isFast } = useNetworkSpeed();

  const poster = isMobile ? mobileBg : homeBg;
  // On fast networks, swap to higher-bitrate hi-res video
  const mobileSrc = isFast ? mobileBgVideoHi : mobileBgVideo;
  const desktopSrc = isFast ? desktopBgVideoHi : desktopBgVideo;

  const handleReady = () => {
    if (readyRef.current) return;
    readyRef.current = true;
    setReady(true);
    onLoaded?.();
  };

  // Slow networks get the poster only, so reveal content straight away.
  useEffect(() => {
    if (isSlow) handleReady();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isSlow]);

  // Pause decoding while the tab is hidden or the command palette covers the page; resume after.
  useEffect(() => {
    const sync = () => {
      const v = videoRef.current;
      if (!v) return;
      if (document.hidden || document.body.dataset.palette === "open") v.pause();
      else void v.play().catch(() => {});
    };
    document.addEventListener("visibilitychange", sync);
    const mo = new MutationObserver(sync);
    mo.observe(document.body, { attributes: true, attributeFilter: ["data-palette"] });
    return () => { document.removeEventListener("visibilitychange", sync); mo.disconnect(); };
  }, []);

  // On very slow networks: show poster image only — no video download
  if (isSlow) {
    return (
      <div className="absolute inset-0 overflow-hidden">
        <img
          src={poster}
          alt=""
          className="absolute inset-0 w-full h-full object-cover"
          style={{ transform: 'translateZ(0)' }}
        />
      <div className="absolute inset-0 bg-black/35 pointer-events-none" />
        <div className="absolute inset-0" style={{
          background: isMobile
            ? 'linear-gradient(to bottom, hsl(var(--background) / 0.6), hsl(var(--background) / 0.4), hsl(var(--background) / 0.7))'
            : 'linear-gradient(to right, hsl(var(--background) / 0.85), hsl(var(--background) / 0.5), transparent)',
        }} />
        <div className="absolute inset-0 pointer-events-none" style={{
          background: 'radial-gradient(ellipse at center, transparent 40%, hsl(var(--background) / 0.5) 100%)',
        }} />
      </div>
    );
  }

  return (
    <div className="absolute inset-0 overflow-hidden">
      {isMobile ? (
        <video
          ref={videoRef}
          src={mobileSrc}
          poster={poster}
          autoPlay
          loop
          muted
          playsInline
          className="absolute inset-0 w-full h-full object-cover"
          style={{
            transform: 'translateZ(0)',
            opacity: ready ? 1 : 0,
            transition: 'opacity 0.8s ease-out',
          }}
          onLoadedData={handleReady}
          onError={handleReady}
        />
      ) : (
        <video
          ref={videoRef}
          src={desktopSrc}
          poster={poster}
          autoPlay
          loop
          muted
          playsInline
          // The file is stored already rotated to landscape, so the GPU just scales it.
          className="absolute inset-0 w-full h-full object-cover"
          style={{
            opacity: ready ? 1 : 0,
            transition: 'opacity 0.8s ease-out',
          }}
          onLoadedData={handleReady}
          onError={handleReady}
        />
      )}

      {/* All shading in one layer: fewer full-screen layers to blend over each video frame. */}
      <div className="absolute inset-0 pointer-events-none" style={{
        background: [
          'radial-gradient(ellipse at center, transparent 40%, hsl(var(--background) / 0.5) 100%)',
          'linear-gradient(to top, hsl(var(--background) / 0.6), transparent 50%, hsl(var(--background) / 0.2))',
          isMobile
            ? 'linear-gradient(to bottom, hsl(var(--background) / 0.6), hsl(var(--background) / 0.4), hsl(var(--background) / 0.7))'
            : 'linear-gradient(to right, hsl(var(--background) / 0.85), hsl(var(--background) / 0.5), transparent)',
          'linear-gradient(rgba(0,0,0,0.35), rgba(0,0,0,0.35))',
        ].join(', '),
        transform: 'translateZ(0)',
      }} />

      {beatIntensity > 0 && (
        <div className="absolute inset-0 bg-primary/5 pointer-events-none"
          style={{ opacity: beatIntensity * 0.3, transition: 'opacity 0.1s ease-out', transform: 'translateZ(0)' }} />
      )}

    </div>
  );
};

export default VideoBackground;
