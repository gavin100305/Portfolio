"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { SkeuoVinylPlayer, type VinylPlayerHandle, type VinylTrack } from "./vinyl/skeuo-vinyl-player";

const starterRecords = [
  { id: "3xKsf9qdS1CyvXSMEid6g8", title: "Pink + White", artist: "Frank Ocean", spotifyId: "3xKsf9qdS1CyvXSMEid6g8",
    cover: "https://image-cdn-ak.spotifycdn.com/image/ab67616d00001e02c5649add07ed3720be9d5526", labelColor: "#a65c72" },
  { id: "01TyFEZu6mHbffsVfxgrFn", title: "Show Me How", artist: "Men I Trust", spotifyId: "01TyFEZu6mHbffsVfxgrFn",
    cover: "https://image-cdn-ak.spotifycdn.com/image/ab67616d00001e0240faefaf8ebe0e1564c60faa", labelColor: "#577d9c" },
  { id: "5hM5arv9KDbCHS0k9uqwjr", title: "Borderline", artist: "Tame Impala", spotifyId: "5hM5arv9KDbCHS0k9uqwjr",
    cover: "https://image-cdn-ak.spotifycdn.com/image/ab67616d00001e0258267bd34420a00d5cf83a49", labelColor: "#a6763c" },
  { id: "7mdIZBXnLBRjicqazeQopy", title: "Time Moves Slow", artist: "BADBADNOTGOOD & Samuel T. Herring", spotifyId: "7mdIZBXnLBRjicqazeQopy",
    cover: "https://image-cdn-ak.spotifycdn.com/image/ab67616d00001e024c25615869ca1047f9b01c6e", labelColor: "#705c9e" },
] as const satisfies readonly VinylTrack[];

type Track = Extract<VinylTrack, { spotifyId: string }>;
type SearchResult = { query: string; tracks?: Track[]; error?: string };

export function ListeningRoom({ shelf }: { shelf: readonly Track[] }) {
  const records = shelf.length ? shelf : starterRecords;
  const [queue, setQueue] = useState<Track[]>([]);
  const [queueOpen, setQueueOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [result, setResult] = useState<SearchResult>();
  const [status, setStatus] = useState("");
  const player = useRef<VinylPlayerHandle>(null);
  const searchDialog = useRef<HTMLDialogElement>(null);
  const searchButton = useRef<HTMLButtonElement>(null);
  const query = search.trim();
  const currentResult = result?.query === query ? result : undefined;
  const matches = query.length < 2 ? records : currentResult?.tracks ?? [];

  useEffect(() => {
    if (!searchOpen || query.length < 2) return;
    const controller = new AbortController();
    const debounce = setTimeout(async () => {
      try {
        const response = await fetch(`/api/spotify/search?${new URLSearchParams({ q: query })}`, {
          signal: controller.signal,
        });
        const data: { tracks?: Track[]; error?: string } = await response.json();
        if (!controller.signal.aborted) setResult({ query, ...data });
      } catch {
        if (!controller.signal.aborted) setResult({ query, error: "Spotify search is unavailable. Try again in a moment." });
      }
    }, 350);
    return () => {
      clearTimeout(debounce);
      controller.abort();
    };
  }, [query, searchOpen]);

  function takeNextTrack() {
    const next = queue[0];
    if (next) setQueue(previous => previous.slice(1));
    return next;
  }

  function moveQueueItem(from: number, to: number) {
    setQueue(previous => {
      const reordered = [...previous];
      const [track] = reordered.splice(from, 1);
      reordered.splice(to, 0, track);
      return reordered;
    });
  }

  return <div className="listening-room">
    <div className="listening-heading">
      <div>
        <h1>Listening Room</h1>
        <p>A few records to put on.</p>
      </div>
      <button ref={searchButton} type="button" className="folio-raised-control" aria-haspopup="dialog" onClick={() => {
        setSearch("");
        setResult(undefined);
        setSearchOpen(true);
        setStatus("");
        searchDialog.current?.showModal();
        searchDialog.current?.querySelector("input")?.focus();
      }}>+ Add a song</button>
    </div>

    <SkeuoVinylPlayer tracks={records} playerRef={player} takeNextTrack={takeNextTrack} hasQueuedTrack={queue.length > 0} />

    <div className="listening-queue-controls">
      <button type="button" className="listening-queue-toggle" aria-expanded={queueOpen} aria-controls="listening-queue" onClick={() => setQueueOpen(previous => !previous)}>Queue · {queue.length}</button>
    </div>
    <div id="listening-queue" className="listening-queue" hidden={!queueOpen}>
      {queue.length ? <ol>{queue.map((record, index) => <li key={`${record.id}-${index}`}>
        <span>{record.title} <small>{record.artist}</small></span>
        <div className="listening-transport">
          <button type="button" className="folio-raised-control" aria-label={`Move ${record.title} earlier`}
            disabled={index === 0} onClick={() => moveQueueItem(index, index - 1)}>↑</button>
          <button type="button" className="folio-raised-control" aria-label={`Move ${record.title} later`}
            disabled={index === queue.length - 1} onClick={() => moveQueueItem(index, index + 1)}>↓</button>
          <button type="button" className="folio-raised-control" aria-label={`Remove ${record.title} from queue`}
            onClick={() => setQueue(previous => previous.filter((_, position) => position !== index))}>Remove</button>
        </div>
      </li>)}</ol> : <p>Your queue is empty.</p>}
    </div>

    <p className="listening-status" role="status">{status}</p>
    <dialog ref={searchDialog} className="listening-search" aria-labelledby="listening-search-title" onClose={event => {
      if (event.currentTarget.open) return;
      setSearchOpen(false);
      setStatus("");
      searchButton.current?.focus();
    }}>
      <div className="listening-search-heading">
        <h2 id="listening-search-title">Add a song</h2>
        <button type="button" className="folio-raised-control" aria-label="Close search" onClick={() => searchDialog.current?.close()}>×</button>
      </div>
      <input type="search" aria-label="Search Spotify" placeholder="Search Spotify by song or artist" maxLength={100} value={search} onChange={event => {
        setSearch(event.target.value);
        setResult(undefined);
        setStatus("");
      }} />
      <ul>{matches.map(record => <li key={record.id}>
        <div className="listening-search-record">
          {record.cover && <Image src={record.cover} width={36} height={36} alt="" unoptimized />}
          <div><strong>{record.title}</strong><small>{record.artist}</small></div>
        </div>
        <div className="listening-transport">
          <button type="button" className="folio-raised-control" onClick={() => {
            if (player.current?.playTrack(record)) searchDialog.current?.close();
            else setStatus("Wait for the record to finish changing.");
          }}>Play</button>
          <button type="button" className="folio-raised-control" onClick={() => {
            setQueue(previous => [...previous, record]);
            searchDialog.current?.close();
            setQueueOpen(true);
          }}>Add to queue</button>
        </div>
      </li>)}</ul>
      {query.length >= 2 && <p role="status">
        {currentResult?.error ?? (!currentResult ? "Searching Spotify…" : !matches.length ? "No songs found." : "")}
      </p>}
      {status && <p role="status">{status}</p>}
    </dialog>
  </div>;
}
