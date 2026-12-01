"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { SkeuoIcon } from "./vinyl/skeuo-icons";
import { SkeuoVinylPlayer, type VinylPlayerHandle, type VinylTrack } from "./vinyl/skeuo-vinyl-player";

const starterRecords = [
  { id: "51rY2Arz4ds8EfjcVrzC9v", title: "Sunroof", artist: "Nicky Youre, hey daisy", spotifyId: "51rY2Arz4ds8EfjcVrzC9v",
    cover: "https://i.scdn.co/image/ab67616d0000b273f3d6a1f944b7df2cd927cf17", labelColor: "#c99b4b" },
  { id: "1nYzjrdVQ8RpF93M0jPFW7", title: "Remember That Night?", artist: "Sara Kays", spotifyId: "1nYzjrdVQ8RpF93M0jPFW7",
    cover: "https://i.scdn.co/image/ab67616d0000b273f809ba17450d220b014aaa78", labelColor: "#99789e" },
  { id: "15vzANxN8G9wWfwAJLLMCg", title: "Paris", artist: "The Chainsmokers", spotifyId: "15vzANxN8G9wWfwAJLLMCg",
    cover: "https://i.scdn.co/image/ab67616d0000b273e9cb236aa581ad999b3a73b7", labelColor: "#567b90" },
  { id: "2mdEsXPu8ZmkHRRtAdC09e", title: "Cinnamon Girl", artist: "Lana Del Rey", spotifyId: "2mdEsXPu8ZmkHRRtAdC09e",
    cover: "https://i.scdn.co/image/ab67616d0000b273879e9318cb9f4e05ee552ac9", labelColor: "#688878" },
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
      <button ref={searchButton} type="button" className="folio-raised-control folio-raised-control-primary" aria-haspopup="dialog" onClick={() => {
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
        <button type="button" className="folio-raised-control listening-search-close" aria-label="Close search"
          onClick={() => searchDialog.current?.close()}>
          <SkeuoIcon name="close" size={18} />
        </button>
      </div>
      <label className="listening-search-field">
        <SkeuoIcon name="search" size={19} />
        <input type="search" aria-label="Search Spotify" placeholder="Search Spotify by song or artist" maxLength={100}
          value={search} onChange={event => {
            const value = event.target.value;
            if (value.trim() !== query) setResult(undefined);
            setSearch(value);
            setStatus("");
          }} />
      </label>
      <div className="listening-search-well">
        {query.length >= 2 && <p className="listening-search-status" role="status">
          {currentResult?.error ?? (!currentResult ? "Searching Spotify…" : !matches.length ? "No songs found." : "")}
        </p>}
        {status && <p className="listening-search-status" role="status">{status}</p>}
        {matches.length > 0 && <ul className="listening-search-grid" aria-label={query.length < 2 ? "Record shelf" : "Spotify search results"}>
          {matches.map(record => <li key={record.id} className="listening-search-record">
            <div className="listening-sleeve-display" aria-hidden="true">
              <div className="listening-sleeve-pocket">
                <span className="listening-sleeve-vinyl">
                  <span className="listening-sleeve-label" style={record.labelColor ? { backgroundColor: record.labelColor } : undefined} />
                </span>
                <span className="listening-sleeve-cover">
                  {record.cover
                    ? <Image src={record.cover} width={300} height={300} alt="" unoptimized />
                    : <SkeuoIcon name="music" size={30} />}
                </span>
              </div>
            </div>
            <div className="listening-search-record-info">
              <strong>{record.title}</strong>
              <small>{record.artist}</small>
            </div>
            <div className="listening-search-actions">
              <button type="button" className="folio-raised-control folio-raised-control-primary"
                aria-label={`Play ${record.title}`} onClick={() => {
                  if (player.current?.playTrack(record)) searchDialog.current?.close();
                  else setStatus("Wait for the record to finish changing.");
                }}>
                <SkeuoIcon name="play" size={14} />
                Play
              </button>
              <button type="button" className="folio-raised-control listening-search-queue" aria-label={`Add ${record.title} to queue`} onClick={() => {
                setQueue(previous => [...previous, record]);
                searchDialog.current?.close();
                setQueueOpen(true);
              }}>
                <SkeuoIcon name="plus" size={14} />
                Queue
              </button>
            </div>
          </li>)}
        </ul>}
      </div>
    </dialog>
  </div>;
}
