"use client";

import { useEffect, useRef, useState } from "react";

const records = [
  { title: "Quiet Orbit", artist: "Gavin Soares", sleeve: "orbit", spotify: null },
  { title: "Pink + White", artist: "Frank Ocean", sleeve: "pink", spotify: "3xKsf9qdS1CyvXSMEid6g8" },
  { title: "Show Me How", artist: "Men I Trust", sleeve: "blue", spotify: "01TyFEZu6mHbffsVfxgrFn" },
  { title: "Borderline", artist: "Tame Impala", sleeve: "amber", spotify: "5hM5arv9KDbCHS0k9uqwjr" },
  { title: "Time Moves Slow", artist: "BADBADNOTGOOD & Samuel T. Herring", sleeve: "purple", spotify: "7mdIZBXnLBRjicqazeQopy" },
] as const;

const featured = records.slice(0, 4);
type Track = (typeof records)[number];
type Phase = "idle" | "lift" | "out" | "in" | "drop";

export function ListeningRoom() {
  const [track, setTrack] = useState<Track>(records[0]);
  const [phase, setPhase] = useState<Phase>("idle");
  const [playing, setPlaying] = useState(false);
  const [spotifyOpen, setSpotifyOpen] = useState(false);
  const [queue, setQueue] = useState<Track[]>([]);
  const [queueOpen, setQueueOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const audio = useRef<HTMLAudioElement>(null);
  const searchDialog = useRef<HTMLDialogElement>(null);
  const searchButton = useRef<HTMLButtonElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const busy = useRef(false);
  const needsPlaybackGesture = useRef(false);
  const moving = phase !== "idle";
  const needleDown = playing || spotifyOpen || phase === "drop";
  const query = search.trim().toLowerCase();
  const matches = records.filter(record => `${record.title} ${record.artist}`.toLowerCase().includes(query));

  useEffect(() => () => {
    if (timer.current !== null) clearTimeout(timer.current);
  }, []);

  function afterMotion(milliseconds: number, next: () => void) {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      next();
      return;
    }
    timer.current = setTimeout(() => {
      timer.current = null;
      next();
    }, milliseconds);
  }

  function ready() {
    busy.current = false;
    setPhase("idle");
  }

  function play(record: Track) {
    setStatus("");
    if (record.spotify) {
      setSpotifyOpen(true);
      ready();
      return;
    }

    busy.current = true;
    setPhase("drop");
    const startAudio = () => {
      const player = audio.current;
      if (!player) {
        ready();
        return;
      }
      void player.play().then(() => {
        needsPlaybackGesture.current = false;
      }).catch(() => {
        needsPlaybackGesture.current = true;
        setStatus("Playback couldn’t start. Press Play to try again.");
      }).finally(ready);
    };
    if (needsPlaybackGesture.current) startAudio();
    else afterMotion(430, startAudio);
  }

  function select(next: Track, start = playing || spotifyOpen) {
    if (busy.current) return;
    if (next === track) {
      if (start && !playing && !spotifyOpen) play(next);
      return;
    }

    busy.current = true;
    setStatus("");
    audio.current?.pause();
    if (audio.current) audio.current.currentTime = 0;
    setSpotifyOpen(false);
    setPhase("lift");
    afterMotion(280, () => {
      setPhase("out");
      afterMotion(420, () => {
        setTrack(next);
        setPhase("in");
        afterMotion(470, () => {
          if (start) play(next);
          else ready();
        });
      });
    });
  }

  function togglePlay() {
    if (busy.current) return;
    if (playing) audio.current?.pause();
    else if (spotifyOpen) setSpotifyOpen(false);
    else play(track);
  }

  function advance(direction: -1 | 1, start?: boolean) {
    if (busy.current) return;
    if (direction === 1 && queue.length) {
      select(queue[0], start);
      setQueue(previous => previous.slice(1));
      return;
    }
    const index = featured.findIndex(record => record === track);
    const next = index < 0 ? (direction === 1 ? 0 : featured.length - 1) : (index + direction + featured.length) % featured.length;
    select(featured[next], start);
  }

  function onTrackEnd() {
    setPlaying(false);
    if (queue.length) advance(1, true);
  }

  function closeSearch() {
    searchDialog.current?.close();
    searchButton.current?.focus();
  }

  const playLabel = track.spotify
    ? (spotifyOpen ? "Close Spotify player" : "Open Spotify player")
    : (playing ? "Pause" : "Play");

  return <div className="listening-room">
    <div className="listening-heading">
      <div>
        <h1>Listening Room</h1>
        <p>A few records to put on.</p>
      </div>
      <button ref={searchButton} type="button" className="folio-raised-control" aria-haspopup="dialog" onClick={() => {
        setSearch("");
        searchDialog.current?.showModal();
        searchDialog.current?.querySelector("input")?.focus();
      }}>+ Add a song</button>
    </div>

    <div className="listening-stage">
      <section className="folio-contribution-case listening-deck" aria-label="Record player" data-phase={phase} data-playing={playing}>
        <div className="listening-platter-well" aria-hidden="true" />
        <div className="listening-platter" aria-hidden="true">
          <div className="listening-record">
            <div className="listening-label" data-sleeve={track.sleeve} />
          </div>
        </div>
        <div className="listening-pivot-well" aria-hidden="true" />
        <div className="listening-pivot" aria-hidden="true" />
        <div className="listening-arm" data-down={needleDown} aria-hidden="true"><i /><i /><i /><i /></div>
        <div className="listening-rest" aria-hidden="true" />
        <div className="listening-key-well">
          <button type="button" className="folio-raised-control folio-raised-control-primary listening-play" aria-label={playLabel} disabled={moving} onClick={togglePlay}>
            <span aria-hidden="true">{playing || spotifyOpen ? "Ⅱ" : "▶"}</span>
            <span>{playing ? "Pause" : spotifyOpen ? "Close" : "Play"}</span>
          </button>
        </div>
      </section>
    </div>

    <div className="listening-readout">
      <div aria-live="polite"><strong>{track.title}</strong><p>{track.artist}</p></div>
      <div className="listening-transport">
        <button type="button" className="folio-raised-control" aria-label="Previous record" disabled={moving} onClick={() => advance(-1)}>◀◀</button>
        <button type="button" className="folio-raised-control" aria-label="Next record" disabled={moving} onClick={() => advance(1)}>▶▶</button>
      </div>
    </div>

    {spotifyOpen && track.spotify && <div className="listening-spotify">
      <iframe key={track.spotify} title={`Spotify player for ${track.title}`}
        src={`https://open.spotify.com/embed/track/${track.spotify}`}
        allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture" />
      <a href={`https://open.spotify.com/track/${track.spotify}`} target="_blank" rel="noopener noreferrer" className="folio-text-link">Open in Spotify ↗</a>
    </div>}
    <audio ref={audio} src="/audio/quiet-orbit.m4a" preload="none" onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onEnded={onTrackEnd} />

    <section className="listening-shelf" aria-labelledby="listening-picks">
      <div className="listening-shelf-heading">
        <h2 id="listening-picks">On the shelf</h2>
        <button type="button" className="listening-queue-toggle" aria-expanded={queueOpen} aria-controls="listening-queue" onClick={() => setQueueOpen(previous => !previous)}>Queue · {queue.length}</button>
      </div>
      <div className="listening-records">
        {featured.map(record => <button key={record.title} type="button" className="listening-sleeve" aria-pressed={record === track} disabled={moving} onClick={() => select(record)}>
          <span className="listening-cover" data-sleeve={record.sleeve} aria-hidden="true" />
          <span><strong>{record.title}</strong><small>{record.artist}</small></span>
        </button>)}
      </div>
      <div id="listening-queue" className="listening-queue" hidden={!queueOpen}>
        {queue.length ? <ol>{queue.map((record, index) => <li key={`${record.title}-${index}`}>
          <span>{record.title} <small>{record.artist}</small></span>
          <button type="button" className="folio-raised-control" aria-label={`Remove ${record.title} from queue`}
            onClick={() => setQueue(previous => previous.filter((_, position) => position !== index))}>Remove</button>
        </li>)}</ol> : <p>Your queue is empty.</p>}
      </div>
    </section>

    <p className="listening-status" role="status">{status}</p>
    <dialog ref={searchDialog} className="listening-search" aria-labelledby="listening-search-title" onClose={() => searchButton.current?.focus()}>
      <div className="listening-shelf-heading">
        <h2 id="listening-search-title">Add a song</h2>
        <button type="button" className="folio-raised-control" aria-label="Close search" onClick={closeSearch}>×</button>
      </div>
      <input type="search" aria-label="Search the listening room collection" placeholder="Search the collection" value={search} onChange={event => setSearch(event.target.value)} />
      <ul>{matches.map(record => <li key={record.title}>
        <div><strong>{record.title}</strong><small>{record.artist}</small></div>
        <div className="listening-transport">
          <button type="button" className="folio-raised-control" disabled={moving} onClick={() => { closeSearch(); select(record, true); }}>Play</button>
          <button type="button" className="folio-raised-control" onClick={() => {
            setQueue(previous => [...previous, record]);
            setStatus(`${record.title} added to the queue.`);
            closeSearch();
            setQueueOpen(true);
          }}>Add to queue</button>
        </div>
      </li>)}</ul>
      {!matches.length && <p>No records in this collection match your search.</p>}
    </dialog>
  </div>;
}
