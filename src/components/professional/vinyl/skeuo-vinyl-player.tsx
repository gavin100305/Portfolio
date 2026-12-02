"use client";

import Image from "next/image";
import { useEffect, useImperativeHandle, useRef, useState, type CSSProperties, type PointerEvent, type Ref } from "react";
import { SkeuoButton } from "./skeuo-button";
import { SkeuoIcon } from "./skeuo-icons";
import { SkeuoSlider } from "./skeuo-slider";
import { SpotifyEmbed, type SpotifyController, type SpotifyPlayback } from "./spotify-embed";
import "./styles/skeuo-vinyl-player.css";

export type VinylTrack = {
  id: string;
  title: string;
  artist?: string;
  labelColor?: string;
  cover?: string;
} & ({ src: string; spotifyId?: never } | { spotifyId: string; src?: never });

export type VinylPlayerHandle = { playTrack: (track: VinylTrack) => boolean };
export type SkeuoVinylPlayerProps = {
  tracks: readonly VinylTrack[];
  label?: string;
  className?: string;
  playerRef?: Ref<VinylPlayerHandle>;
  takeNextTrack?: () => VinylTrack | undefined;
  hasQueuedTrack?: boolean;
};
type ChangePhase = "idle" | "lift" | "park" | "eject" | "insert" | "cue" | "lower";
type RecordFlight = {
  track: VinylTrack;
  angle: number;
  from: DOMRect;
  to: DOMRect;
  left: number;
  top: number;
  external?: "enter" | "leave";
  onSettle: () => void;
};
const needleTravel = 340;
const armSwing = 720;
const recordTravel = 700;
const recordSettle = 55;
const leadInAngle = 29;
const runoutAngle = 44;

function formatTime(seconds: number) {
  const elapsed = Math.max(0, Math.floor(seconds));
  return `${Math.floor(elapsed / 60)}:${String(elapsed % 60).padStart(2, "0")}`;
}

export function SkeuoVinylPlayer({ tracks, ...props }: SkeuoVinylPlayerProps) {
  if (!tracks.length) return null;
  const playlist = JSON.stringify(tracks.map(({ id, src, spotifyId }) => [id, src ?? spotifyId]));
  return <Turntable key={playlist} tracks={tracks} {...props} />;
}

function Turntable({ tracks, label = "Vinyl player", className = "", playerRef, takeNextTrack, hasQueuedTrack }: SkeuoVinylPlayerProps) {
  const drag = useRef<{ id: number; x: number; y: number; offsetX: number; offsetY: number } | null>(null);
  const [cueAngle, setCueAngle] = useState<number | null>(null);
  const [cueStart, setCueStart] = useState<{ angle: number; progress: number } | null>(null);
  const audio = useRef<HTMLAudioElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const platter = useRef<HTMLDivElement>(null);
  const rack = useRef<HTMLDivElement>(null);
  const flyingRecord = useRef<HTMLDivElement>(null);
  const pending = useRef<ReturnType<typeof setTimeout>[]>([]);
  const changing = useRef(false);
  const wantsPlayback = useRef(false);
  const playRequest = useRef(0);
  const spotify = useRef<SpotifyController>(null);
  const spotifyStarted = useRef(false);
  const [track, setTrack] = useState(tracks[0]);
  const [phase, setPhase] = useState<ChangePhase>("idle");
  const [flight, setFlight] = useState<RecordFlight>();
  const [recordAngles, setRecordAngles] = useState<Record<string, number>>({});
  const [liftProgress, setLiftProgress] = useState<number | null>(null);
  const [playing, setPlaying] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [duration, setDuration] = useState(0);
  const [error, setError] = useState(false);
  const [spotifyOpen, setSpotifyOpen] = useState(false);
  const [spotifyStarting, setSpotifyStarting] = useState(false);
  const index = tracks.findIndex(record => record.id === track.id);
  const progress = duration > 0 ? Math.min(1, elapsed / duration) : 0;
  const needleDown = cueAngle === null && (playing || spotifyStarting) && (phase === "idle" || phase === "lower");
  const hovering = cueAngle !== null || (phase === "lift" && liftProgress !== null) || (phase === "cue" && (playing || spotifyStarting));
  const armProgress = phase === "lift" ? liftProgress ?? 0 : progress;
  const remainingProgress = cueStart
    ? Math.min(1, Math.max(0, (armProgress - cueStart.progress) / Math.max(.001, 1 - cueStart.progress)))
    : armProgress;
  const startAngle = cueStart?.angle ?? leadInAngle;

  useImperativeHandle(playerRef, () => ({
    playTrack(next) {
      if (changing.current || drag.current) return false;
      if (next.id !== track.id) selectTrack(next, true);
      else if (!playing && !spotifyStarting && !wantsPlayback.current) cuePlayback();
      return true;
    },
  }));

  useEffect(() => {
    const media = audio.current;
    const timers = pending.current;
    const request = playRequest;
    return () => {
      timers.forEach(clearTimeout);
      request.current++;
      media?.pause();
    };
  }, []);

  useEffect(() => {
    const node = flyingRecord.current;
    if (!node || !flight) return;
    let active = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    void Promise.allSettled(node.getAnimations({ subtree: true }).map((animation) => animation.finished)).then(() => {
      if (active) timer = setTimeout(flight.onSettle, recordSettle);
    });
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [flight]);

  function stop() {
    playRequest.current++;
    wantsPlayback.current = false;
    setPlaying(false);
    audio.current?.pause();
  }

  function start(media: HTMLAudioElement) {
    const request = ++playRequest.current;
    wantsPlayback.current = true;
    setError(false);
    setPlaying(true);
    void media.play().catch(() => {
      if (request !== playRequest.current) return;
      wantsPlayback.current = false;
      setPlaying(false);
      setError(true);
    });
  }

  function cueSpotify(play: () => void, swing = armSwing) {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      play();
      return;
    }
    changing.current = true;
    setSpotifyStarting(true);
    setPhase(swing ? "cue" : "lower");
    pending.current.push(
      setTimeout(() => {
        changing.current = false;
        pending.current.length = 0;
        setPhase("idle");
        play();
      }, swing + needleTravel),
    );
    if (swing) pending.current.push(setTimeout(() => setPhase("lower"), swing));
  }

  function cuePlayback(swing = armSwing) {
    if (track.src === undefined) {
      if (!spotifyOpen) {
        setSpotifyOpen(true);
        cueSpotify(() => spotify.current?.play(), swing);
      } else if (spotify.current) cueSpotify(() => spotify.current?.play(), swing);
      else document.querySelector<HTMLIFrameElement>(".listening-spotify iframe")?.focus();
      return;
    }
    const media = audio.current;
    if (!media) return;
    if (!media.getAttribute("src")) media.src = track.src;
    else if (media.error) media.load();
    start(media);
  }

  function pausePlayback() {
    if (track.spotifyId) {
      spotify.current?.pause();
      setSpotifyStarting(false);
    }
    stop();
  }

  function togglePlayback() {
    if (changing.current || drag.current) return;
    if (playing || wantsPlayback.current || spotifyStarting) pausePlayback();
    else cuePlayback();
  }

  function beginCue(event: PointerEvent<HTMLButtonElement>) {
    if (changing.current || drag.current || event.button !== 0 || !event.isPrimary) return;
    const tip = event.currentTarget.querySelector(".sk-vinyl-cartridge")?.getBoundingClientRect();
    if (!tip) return;
    drag.current = {
      id: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      offsetX: tip.left + tip.width / 2 - event.clientX,
      offsetY: tip.bottom - event.clientY,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
    updateCue(event);
  }

  function updateCue(event: PointerEvent<HTMLButtonElement>) {
    const held = drag.current;
    const pivot = event.currentTarget.closest(".sk-vinyl-pivot")?.getBoundingClientRect();
    const record = platter.current?.getBoundingClientRect();
    if (!held || held.id !== event.pointerId || !pivot || !record) return;
    const x = event.clientX + held.offsetX;
    const y = event.clientY + held.offsetY;
    const pivotX = pivot.left + pivot.width / 2;
    const pivotY = pivot.top + pivot.height / 2;
    const angle = Math.max(-9, Math.min(65, Math.atan2(pivotX - x, y - pivotY) * 180 / Math.PI));
    setCueAngle(angle);
    const centerX = record.left + record.width / 2;
    const centerY = record.top + record.height / 2;
    const armLength = event.currentTarget.offsetHeight;
    const radians = angle * Math.PI / 180;
    const tipX = pivotX - armLength * Math.sin(radians);
    const tipY = pivotY + armLength * Math.cos(radians);
    return {
      angle,
      landed: Math.hypot(x - centerX, y - centerY) <= record.width / 2
        && Math.hypot(tipX - centerX, tipY - centerY) <= record.width / 2,
    };
  }

  function finishCue(event: PointerEvent<HTMLButtonElement>, cancelled = false) {
    const held = drag.current;
    if (!held || held.id !== event.pointerId) return;
    const moved = Math.hypot(event.clientX - held.x, event.clientY - held.y) > 4;
    const drop = !cancelled && moved ? updateCue(event) : undefined;
    drag.current = null;
    setCueAngle(null);
    if (!drop) {
      if (!cancelled && !moved) togglePlayback();
      return;
    }
    if (!drop.landed) {
      setCueStart(null);
      pausePlayback();
      return;
    }
    setCueStart({ angle: drop.angle, progress });
    if (!playing && !wantsPlayback.current && !spotifyStarting) cuePlayback(0);
  }

  function moveRecord(record: VinylTrack, incoming: boolean, onSettle: () => void) {
    const machine = stage.current;
    const carrier = platter.current;
    const collection = rack.current;
    if (!machine || !carrier) {
      onSettle();
      return;
    }

    const slotIndex = tracks.findIndex(item => item.id === record.id);
    const slot = collection?.querySelector<HTMLElement>(`[data-record="${slotIndex}"] .sk-vinyl-rack-record`);
    if (slot && collection) {
      const viewport = collection.getBoundingClientRect();
      const slotBox = slot.getBoundingClientRect();
      if (slotBox.left < viewport.left || slotBox.right > viewport.right) {
        collection.scrollLeft += slotBox.left - viewport.left - (viewport.width - slotBox.width) / 2;
      } else if (slotBox.top < viewport.top || slotBox.bottom > viewport.bottom) {
        collection.scrollTop += slotBox.top - viewport.top - (viewport.height - slotBox.height) / 2;
      }
    }
    const bounds = machine.getBoundingClientRect();
    const deckRecord = carrier.getBoundingClientRect();
    const recordSize = Math.min(deckRecord.width * 0.34, 68);
    const rackRecord = slot?.getBoundingClientRect() ??
      new DOMRect(bounds.right - recordSize, deckRecord.top, recordSize, recordSize);
    const [from, to] = incoming ? [rackRecord, deckRecord] : [deckRecord, rackRecord];
    if (from.width === 0 || to.width === 0) {
      onSettle();
      return;
    }

    let angle = recordAngles[record.id] ?? 0;
    const disc = !incoming && carrier.firstElementChild;
    if (disc) {
      const transform = getComputedStyle(disc).transform;
      if (transform !== "none") {
        const { a, b } = new DOMMatrixReadOnly(transform);
        angle = (angle + Math.atan2(b, a) * 180 / Math.PI) % 360;
      }
      setRecordAngles(angles => ({ ...angles, [record.id]: angle }));
    }
    setFlight({
      track: record, angle, from, to, left: from.left - bounds.left, top: from.top - bounds.top,
      external: slot ? undefined : incoming ? "enter" : "leave",
      onSettle,
    });
  }

  function selectTrack(nextTrack: VinylTrack, resume = wantsPlayback.current || playing) {
    const media = audio.current;
    if (!media || changing.current || drag.current || nextTrack.id === track.id) return;
    const motion = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    changing.current = motion;
    pending.current.length = 0;
    if (motion) {
      setLiftProgress(wantsPlayback.current || playing ? progress : null);
      setPhase("lift");
    }

    playRequest.current++;
    media.pause();
    spotify.current?.pause();
    spotifyStarted.current = false;
    setSpotifyStarting(false);
    setSpotifyOpen(false);
    setElapsed(0);
    setDuration(0);
    setError(false);
    // Keep the play call inside the transport gesture on browsers that require one.
    media.muted = motion;
    if (nextTrack.src) {
      media.src = nextTrack.src;
      if (resume) start(media);
      else stop();
    } else {
      media.removeAttribute("src");
      media.load();
      stop();
    }

    if (!motion) {
      setCueStart(null);
      setTrack(nextTrack);
      setSpotifyOpen(resume && Boolean(nextTrack.spotifyId));
      return;
    }

    const cueRecord = () => {
      setFlight(undefined);
      setPhase("cue");
      setSpotifyStarting(resume && Boolean(nextTrack.spotifyId));
      pending.current.push(
        setTimeout(() => setPhase("lower"), armSwing),
        setTimeout(() => {
          // The incoming side starts at the lead-in when the stylus lands.
          if (media.readyState > 0) media.currentTime = 0;
          media.muted = false;
          if (wantsPlayback.current && media.paused) start(media);
          setSpotifyOpen(resume && Boolean(nextTrack.spotifyId));
          changing.current = false;
          pending.current.length = 0;
          setPhase("idle");
        }, armSwing + needleTravel),
      );
    };

    const insertRecord = () => {
      setFlight(undefined);
      setCueStart(null);
      setTrack(nextTrack);
      setPhase("insert");
      moveRecord(nextTrack, true, cueRecord);
    };

    pending.current.push(
      setTimeout(() => setPhase("park"), needleTravel),
      setTimeout(() => {
        setPhase("eject");
        moveRecord(track, false, insertRecord);
      }, needleTravel + armSwing),
    );
  }

  function advance(automatic = false) {
    if (changing.current || drag.current) return;
    const queued = takeNextTrack?.();
    if (queued?.id === track.id) {
      const media = audio.current;
      if (track.src && media) {
        media.currentTime = 0;
        if (automatic || wantsPlayback.current) start(media);
      } else if (spotify.current) {
        spotifyStarted.current = false;
        spotify.current.restart();
        spotify.current.play();
      } else setSpotifyOpen(true);
      return;
    }
    if (queued) selectTrack(queued, true);
    else if (index >= 0 && index < tracks.length - 1) selectTrack(tracks[index + 1], automatic || undefined);
    else if (automatic) stop();
    else selectTrack(tracks[0]);
  }

  function onSpotifyPlayback(state: SpotifyPlayback) {
    if (changing.current) return;
    const active = !state.isPaused && !state.isBuffering;
    if (active) {
      setSpotifyStarting(false);
      spotifyStarted.current = true;
    }
    setPlaying(active);
    if (Number.isFinite(state.position)) setElapsed(state.position / 1000);
    if (Number.isFinite(state.duration)) setDuration(state.duration / 1000);
    if (spotifyStarted.current && !state.isBuffering && state.duration > 0 && state.position >= state.duration) {
      spotifyStarted.current = false;
      onEnded();
    }
  }

  function onEnded() {
    drag.current = null;
    setCueAngle(null);
    advance(true);
  }

  return (
    <><section
      data-sk-root=""
      aria-label={label}
      className={`sk-vinyl-player ${className}`.trim()}
      data-phase={phase}
      data-cue-drag={cueAngle !== null ? "" : undefined}
      data-needle={needleDown ? "down" : "up"}
      data-spinning={(playing || spotifyStarting) && (phase === "idle" || phase === "cue" || phase === "lower") ? "" : undefined}
      data-tonearm={hovering ? "hover" : needleDown ? "down" : "rest"}
      data-rack={tracks.length > 1 ? "present" : undefined}
      style={{
        "--sk-vinyl-drag-angle": cueAngle === null ? undefined : `${cueAngle}deg`,
        "--sk-vinyl-playing-angle": `${startAngle + Math.max(0, runoutAngle - startAngle) * remainingProgress}deg`,
        "--sk-vinyl-needle-time": `${needleTravel}ms`,
        "--sk-vinyl-arm-time": `${armSwing}ms`,
        "--sk-vinyl-flight-time": `${recordTravel}ms`,
      } as CSSProperties}
    >
      <div ref={stage} className="sk-vinyl-stage">
        <div className="sk-vinyl-deck">
          <span className="sk-vinyl-platter-well" />
          <div className="sk-vinyl-platter">
            <div className="sk-vinyl-disc-carrier" ref={platter} key={track.id} data-in-flight={flight ? "" : undefined}>
              <RecordDisc track={track} angle={recordAngles[track.id] ?? 0} />
            </div>
            {!track.cover && <span className="sk-vinyl-spindle" />}
          </div>
          <span className="sk-vinyl-arm-rest" />
          <div className="sk-vinyl-pivot">
            <div className="sk-vinyl-arm">
              <span className="sk-vinyl-counterweight" />
              <button
                type="button"
                className="sk-vinyl-arm-shaft"
                aria-label={playing || spotifyStarting ? "Lift the needle" : "Lower the needle to play"}
                disabled={phase !== "idle"}
                onPointerDown={beginCue}
                onPointerMove={updateCue}
                onPointerUp={(event) => finishCue(event)}
                onPointerCancel={(event) => finishCue(event, true)}
                onLostPointerCapture={(event) => finishCue(event, true)}
                onClick={(event) => { if (event.detail === 0) togglePlayback(); }}
              >
                <span className="sk-vinyl-tube" />
                <span className="sk-vinyl-cartridge" />
              </button>
            </div>
          </div>
          <span className="sk-vinyl-lamp" />
          <span className="sk-vinyl-fasteners">
            <i /><i /><i /><i />
          </span>
        </div>
        {tracks.length > 1 && (
          <div className="sk-vinyl-rack" role="group" aria-label="Records">
            <span className="sk-vinyl-rack-title" aria-hidden="true">Records</span>
            <div className="sk-vinyl-rack-list" ref={rack}>
              {tracks.map((record, slot) => (
                <button
                  type="button"
                  key={record.id}
                  data-record={slot}
                  aria-label={`Load ${record.title}`}
                  aria-pressed={slot === index}
                  aria-disabled={phase !== "idle" || slot === index}
                  onClick={() => selectTrack(record)}
                >
                  <span className="sk-vinyl-rack-record" aria-hidden="true">
                    {slot !== index && <RecordDisc track={record} angle={recordAngles[record.id] ?? 0} />}
                  </span>
                  <span className="sk-vinyl-rack-label">{record.title}</span>
                </button>
              ))}
            </div>
          </div>
        )}
        {flight && (
          <div key={phase} ref={flyingRecord} className="sk-vinyl-flight" aria-hidden="true" data-external={flight.external} style={{
            left: flight.left,
            top: flight.top,
            width: flight.from.width,
            "--sk-vinyl-flight-x": `${flight.to.left + flight.to.width / 2 - flight.from.left - flight.from.width / 2}px`,
            "--sk-vinyl-flight-y": `${flight.to.top + flight.to.height / 2 - flight.from.top - flight.from.height / 2}px`,
            "--sk-vinyl-flight-scale": flight.to.width / flight.from.width,
          } as CSSProperties}>
            <RecordDisc track={flight.track} angle={flight.angle} />
          </div>
        )}
      </div>

      <div className="sk-vinyl-transport">
        <div className="sk-vinyl-track" aria-live="polite" aria-atomic="true">
          <strong>{track.title}</strong>
          {track.artist && <span>{track.artist}</span>}
        </div>
        <div className="sk-vinyl-buttons">
          <SkeuoButton square aria-label="Previous track" disabled={tracks.length < 2 || phase !== "idle"}
            onClick={() => selectTrack(tracks[index <= 0 ? tracks.length - 1 : index - 1])}>
            <SkipIcon previous />
          </SkeuoButton>
          <SkeuoButton square variant="primary"
            aria-label={playing ? "Pause" : "Play"}
            disabled={phase !== "idle"} onClick={togglePlayback}>
            <SkeuoIcon name={playing ? "pause" : "play"} size={22} />
          </SkeuoButton>
          <SkeuoButton square aria-label="Next track" disabled={(!hasQueuedTrack && tracks.length < 2 && index >= 0) || phase !== "idle"}
            onClick={() => advance()}>
            <SkipIcon />
          </SkeuoButton>
        </div>
      </div>

      <div className="sk-vinyl-timeline">
        <span aria-hidden="true">{formatTime(elapsed)}</span>
        <SkeuoSlider
          aria-label="Playback position"
          aria-valuetext={`${formatTime(elapsed)} of ${formatTime(duration)}`}
          max={duration || 1}
          step={0.1}
          value={Math.min(elapsed, duration)}
          disabled={Boolean(track.spotifyId) || !duration || phase !== "idle"}
          onValueChange={(position) => {
            const media = audio.current;
            if (!media) return;
            media.currentTime = position;
            setElapsed(media.currentTime);
          }}
        />
        <span aria-hidden="true">{formatTime(duration)}</span>
      </div>
      {error && <p className="sk-vinyl-error" role="status">This track couldn’t play. Try again or choose another track.</p>}
      <audio
        ref={audio}
        preload="none"
        onLoadedMetadata={(event) => setDuration(Number.isFinite(event.currentTarget.duration) ? event.currentTarget.duration : 0)}
        onTimeUpdate={(event) => { if (!changing.current) setElapsed(event.currentTarget.currentTime); }}
        onPause={(event) => {
          if (changing.current || !event.currentTarget.paused || event.currentTarget.ended) return;
          wantsPlayback.current = false;
          setPlaying(false);
        }}
        onError={() => { stop(); setError(true); }}
        onEnded={onEnded}
      />
    </section>
    {track.spotifyId && <div className="listening-spotify">
      {spotifyOpen && <SpotifyEmbed key={track.spotifyId} id={track.spotifyId} title={track.title}
        controller={spotify} onPlayback={onSpotifyPlayback}
        onReady={() => { if (!changing.current) spotify.current?.play(); }} />}
      <a href={`https://open.spotify.com/track/${track.spotifyId}`} target="_blank" rel="noopener noreferrer"
        className="folio-text-link listening-spotify-link" aria-label={`Open ${track.title} in Spotify`}>
        <Image className="listening-spotify-logo-light" src="/images/spotify-logo-black.svg" alt="" width={70} height={19} />
        <Image className="listening-spotify-logo-dark" src="/images/spotify-logo-white.svg" alt="" width={70} height={19} />
        <span aria-hidden="true">↗</span>
      </a>
    </div>}</>
  );
}

function RecordDisc({ track, angle }: { track: VinylTrack; angle: number }) {
  return (
    <span className="sk-vinyl-disc" style={{
      "--sk-vinyl-accent": track.labelColor ?? "var(--sk-accent)",
      rotate: `${angle}deg`,
    } as CSSProperties}>
      <span className="sk-vinyl-center" data-cover={track.cover ? "" : undefined}>
        {track.cover ? <Image className="sk-vinyl-cover" src={track.cover} width={300} height={300} alt="" unoptimized /> : "33⅓"}
      </span>
    </span>
  );
}

function SkipIcon({ previous = false }: { previous?: boolean }) {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"
      style={previous ? { transform: "scaleX(-1)" } : undefined}>
      <path d="M6 5l10 7-10 7V5Zm13 0v14" />
    </svg>
  );
}
