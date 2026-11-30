"use client";

import { useRef, useState } from "react";
import { SkeuoVinylPlayer, type VinylPlayerHandle, type VinylTrack } from "./vinyl/skeuo-vinyl-player";

const records = [
  { id: "pink-white", title: "Pink + White", artist: "Frank Ocean", spotifyId: "3xKsf9qdS1CyvXSMEid6g8",
    cover: "https://image-cdn-ak.spotifycdn.com/image/ab67616d00001e02c5649add07ed3720be9d5526", labelColor: "#a65c72" },
  { id: "show-me-how", title: "Show Me How", artist: "Men I Trust", spotifyId: "01TyFEZu6mHbffsVfxgrFn",
    cover: "https://image-cdn-ak.spotifycdn.com/image/ab67616d00001e0240faefaf8ebe0e1564c60faa", labelColor: "#577d9c" },
  { id: "borderline", title: "Borderline", artist: "Tame Impala", spotifyId: "5hM5arv9KDbCHS0k9uqwjr",
    cover: "https://image-cdn-ak.spotifycdn.com/image/ab67616d00001e0258267bd34420a00d5cf83a49", labelColor: "#a6763c" },
  { id: "time-moves-slow", title: "Time Moves Slow", artist: "BADBADNOTGOOD & Samuel T. Herring", spotifyId: "7mdIZBXnLBRjicqazeQopy",
    cover: "https://image-cdn-ak.spotifycdn.com/image/ab67616d00001e024c25615869ca1047f9b01c6e", labelColor: "#705c9e" },
] as const satisfies readonly VinylTrack[];

type Track = (typeof records)[number];

export function ListeningRoom() {
  const [queue, setQueue] = useState<Track[]>([]);
  const [queueOpen, setQueueOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const player = useRef<VinylPlayerHandle>(null);
  const searchDialog = useRef<HTMLDialogElement>(null);
  const searchButton = useRef<HTMLButtonElement>(null);
  const query = search.trim().toLowerCase();
  const matches = records.filter(record => `${record.title} ${record.artist}`.toLowerCase().includes(query));

  function takeNextTrack() {
    const next = queue[0];
    if (next) setQueue(previous => previous.slice(1));
    return next?.id;
  }

  return <div className="listening-room">
    <div className="listening-heading">
      <div>
        <h1>Listening Room</h1>
        <p>A few records to put on.</p>
      </div>
      <button ref={searchButton} type="button" className="folio-raised-control" aria-haspopup="dialog" onClick={() => {
        setSearch("");
        setStatus("");
        searchDialog.current?.showModal();
        searchDialog.current?.querySelector("input")?.focus();
      }}>+ Add a song</button>
    </div>

    <SkeuoVinylPlayer tracks={records} playerRef={player} takeNextTrack={takeNextTrack} />

    <div className="listening-queue-controls">
      <button type="button" className="listening-queue-toggle" aria-expanded={queueOpen} aria-controls="listening-queue" onClick={() => setQueueOpen(previous => !previous)}>Queue · {queue.length}</button>
    </div>
    <div id="listening-queue" className="listening-queue" hidden={!queueOpen}>
      {queue.length ? <ol>{queue.map((record, index) => <li key={`${record.id}-${index}`}>
        <span>{record.title} <small>{record.artist}</small></span>
        <button type="button" className="folio-raised-control" aria-label={`Remove ${record.title} from queue`}
          onClick={() => setQueue(previous => previous.filter((_, position) => position !== index))}>Remove</button>
      </li>)}</ol> : <p>Your queue is empty.</p>}
    </div>

    <p className="listening-status" role="status">{status}</p>
    <dialog ref={searchDialog} className="listening-search" aria-labelledby="listening-search-title" onClose={() => searchButton.current?.focus()}>
      <div className="listening-search-heading">
        <h2 id="listening-search-title">Add a song</h2>
        <button type="button" className="folio-raised-control" aria-label="Close search" onClick={() => searchDialog.current?.close()}>×</button>
      </div>
      <input type="search" aria-label="Search the listening room collection" placeholder="Search the collection" value={search} onChange={event => setSearch(event.target.value)} />
      <ul>{matches.map(record => <li key={record.id}>
        <div><strong>{record.title}</strong><small>{record.artist}</small></div>
        <div className="listening-transport">
          <button type="button" className="folio-raised-control" onClick={() => {
            if (player.current?.playTrack(record.id)) searchDialog.current?.close();
            else setStatus("Wait for the record to finish changing.");
          }}>Play</button>
          <button type="button" className="folio-raised-control" onClick={() => {
            setQueue(previous => [...previous, record]);
            searchDialog.current?.close();
            setQueueOpen(true);
          }}>Add to queue</button>
        </div>
      </li>)}</ul>
      {!matches.length && <p>No records in this collection match your search.</p>}
      {status && <p role="status">{status}</p>}
    </dialog>
  </div>;
}
