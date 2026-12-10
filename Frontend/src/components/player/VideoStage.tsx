"use client";

import { useCallback, useEffect, useRef, useState } from "react";

function fmt(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
  const s = Math.floor(seconds % 60);
  const m = Math.floor((seconds / 60) % 60);
  const h = Math.floor(seconds / 3600);
  const mm = h > 0 ? String(m).padStart(2, "0") : String(m);
  return `${h > 0 ? `${h}:` : ""}${mm}:${String(s).padStart(2, "0")}`;
}

const RATES = [0.75, 1, 1.25, 1.5, 2];

interface VideoStageProps {
  src: string | null;
  title: string;
  emptyTitle?: string;
  emptyHint?: string;
}

export default function VideoStage({ src, title, emptyTitle, emptyHint }: VideoStageProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);

  const [playing, setPlaying] = useState(false);
  const [current, setCurrent] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(1);
  const [muted, setMuted] = useState(false);
  const [rate, setRate] = useState(1);
  const [visible, setVisible] = useState(true);
  const hideTimer = useRef<number | null>(null);

  // Reset the transport whenever the lesson changes.
  useEffect(() => {
    setPlaying(false);
    setCurrent(0);
    setDuration(0);
  }, [src]);

  const togglePlay = useCallback(() => {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused) void video.play().catch(() => undefined);
    else video.pause();
  }, []);

  // Keyboard shortcuts, but never hijack typing in the chat composer.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName)) return;
      if (!videoRef.current) return;

      switch (event.key) {
        case " ":
        case "k":
          event.preventDefault();
          togglePlay();
          break;
        case "ArrowRight":
          videoRef.current.currentTime = Math.min(
            videoRef.current.duration || 0,
            videoRef.current.currentTime + 5,
          );
          break;
        case "ArrowLeft":
          videoRef.current.currentTime = Math.max(0, videoRef.current.currentTime - 5);
          break;
        case "m":
          setMuted((prev) => !prev);
          break;
        case "f":
          void wrapRef.current?.requestFullscreen?.();
          break;
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [togglePlay]);

  useEffect(() => {
    const video = videoRef.current;
    if (video) {
      video.volume = volume;
      video.muted = muted;
      video.playbackRate = rate;
    }
  }, [volume, muted, rate]);

  const showControls = () => {
    setVisible(true);
    if (hideTimer.current) window.clearTimeout(hideTimer.current);
    hideTimer.current = window.setTimeout(() => {
      if (videoRef.current && !videoRef.current.paused) setVisible(false);
    }, 2600);
  };

  if (!src) {
    return (
      <div className="stage">
        <div className="stage-empty">
          <div>
            <strong>{emptyTitle ?? "No video yet"}</strong>
            <span>{emptyHint ?? "The instructor hasn't attached a video to this lesson."}</span>
          </div>
        </div>
      </div>
    );
  }

  const pct = duration > 0 ? (current / duration) * 100 : 0;

  return (
    <div
      className="stage"
      ref={wrapRef}
      onMouseMove={showControls}
      onMouseLeave={() => playing && setVisible(false)}
      aria-label={`Video player: ${title}`}
    >
      <video
        ref={videoRef}
        className="stage-video"
        src={src}
        preload="metadata"
        playsInline
        controlsList="nodownload noplaybackrate"
        disablePictureInPicture
        onContextMenu={(event) => event.preventDefault()}
        onClick={togglePlay}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onLoadedMetadata={(event) => setDuration(event.currentTarget.duration || 0)}
        onTimeUpdate={(event) => setCurrent(event.currentTarget.currentTime)}
        onEnded={() => setPlaying(false)}
      />

      <div className={`stage-controls ${visible ? "is-visible" : ""}`}>
        <div className="scrub-row">
          <input
            className="scrub"
            type="range"
            min={0}
            max={duration || 0}
            step={0.1}
            value={current}
            style={{ ["--pct" as string]: `${pct}%` }}
            onChange={(event) => {
              const value = Number(event.target.value);
              if (videoRef.current) videoRef.current.currentTime = value;
              setCurrent(value);
            }}
            aria-label="Seek"
          />
        </div>

        <div className="ctrl-bar">
          <button
            type="button"
            className="ctrl-btn is-primary"
            onClick={togglePlay}
            aria-label={playing ? "Pause" : "Play"}
          >
            {playing ? (
              <svg viewBox="0 0 24 24"><path d="M8 5h3v14H8zm5 0h3v14h-3z" /></svg>
            ) : (
              <svg viewBox="0 0 24 24"><path d="M8 5l11 7-11 7z" /></svg>
            )}
          </button>

          <button
            type="button"
            className="ctrl-btn"
            onClick={() => {
              if (videoRef.current) videoRef.current.currentTime = Math.max(0, current - 10);
            }}
            aria-label="Back 10 seconds"
          >
            <svg viewBox="0 0 24 24"><path d="M12 5V1L7 6l5 5V7a6 6 0 1 1-6 6H4a8 8 0 1 0 8-8z" /></svg>
          </button>

          <button
            type="button"
            className="ctrl-btn"
            onClick={() => {
              if (videoRef.current) videoRef.current.currentTime = current + 10;
            }}
            aria-label="Forward 10 seconds"
          >
            <svg viewBox="0 0 24 24"><path d="M12 5V1l5 5-5 5V7a6 6 0 1 0 6 6h2a8 8 0 1 1-8-8z" /></svg>
          </button>

          <span className="ctrl-time">
            {fmt(current)} <span style={{ opacity: 0.5 }}>/</span> {fmt(duration)}
          </span>

          <span className="ctrl-spacer" />

          <button
            type="button"
            className="ctrl-btn"
            onClick={() => setMuted((prev) => !prev)}
            aria-label={muted ? "Unmute" : "Mute"}
          >
            {muted ? (
              <svg viewBox="0 0 24 24"><path d="M4 9v6h4l5 4V5L8 9H4zm12.6 3l2.4 2.4-1.4 1.4L15.2 13l-2.4 2.4-1.4-1.4L13.8 11.6 11.4 9.2l1.4-1.4 2.4 2.4 2.4-2.4 1.4 1.4z" /></svg>
            ) : (
              <svg viewBox="0 0 24 24"><path d="M4 9v6h4l5 4V5L8 9H4zm12 3a4 4 0 0 0-2-3.5v7A4 4 0 0 0 16 12zm-2-7v2a6 6 0 0 1 0 10v2a8 8 0 0 0 0-14z" /></svg>
            )}
          </button>

          <input
            className="scrub ctrl-volume"
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={muted ? 0 : volume}
            style={{ ["--pct" as string]: `${(muted ? 0 : volume) * 100}%` }}
            onChange={(event) => {
              const value = Number(event.target.value);
              setVolume(value);
              setMuted(value === 0);
            }}
            aria-label="Volume"
          />

          <button
            type="button"
            className="ctrl-rate"
            onClick={() => {
              const next = RATES[(RATES.indexOf(rate) + 1) % RATES.length];
              setRate(next);
            }}
            aria-label="Playback speed"
          >
            {rate}×
          </button>

          <button
            type="button"
            className="ctrl-btn"
            onClick={() => {
              const el = wrapRef.current;
              if (!el) return;
              if (document.fullscreenElement) void document.exitFullscreen();
              else void el.requestFullscreen?.();
            }}
            aria-label="Fullscreen"
          >
            <svg viewBox="0 0 24 24"><path d="M4 4h6v2H6v4H4V4zm10 0h6v6h-2V6h-4V4zM4 14h2v4h4v2H4v-6zm14 0h2v6h-6v-2h4v-4z" /></svg>
          </button>
        </div>
      </div>
    </div>
  );
}
