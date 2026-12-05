# Gavin Soares · Portfolio

A full-stack developer portfolio with an interactive ASCII art gallery, a playable pixel-art space station, and a virtual record player.

**[Live portfolio](https://gavin-soares.vercel.app/)** · [Projects](https://gavin-soares.vercel.app/projects) · [Space station](https://gavin-soares.vercel.app/space) · [Listening Room](https://gavin-soares.vercel.app/listening-room)

![Gavin Soares above moonlit desert dunes rendered in colored ASCII](public/artwork/desert-dunes-night-ascii.webp)

## Explore the site

| Route | What’s there |
| --- | --- |
| [/](https://gavin-soares.vercel.app/) | A draggable artwork dial, project gallery, experience, achievements, GitHub activity, résumé, and contact. |
| [/projects](https://gavin-soares.vercel.app/projects) | The full project collection, with screenshots, implementation details, and demo or source links where available. |
| [/space](https://gavin-soares.vercel.app/space) | A walkable station with seven rooms, interactive equipment, a penalty shootout, and an optional 3D station view. |
| [/listening-room](https://gavin-soares.vercel.app/listening-room) | A virtual turntable and record shelf with Spotify integration. |

In the station, use **WASD** or the **arrow keys** to move, or drag to steer on a touch screen. Select a room or press **Enter** to open it. **Escape** returns you to the station. Room links such as [Projects](https://gavin-soares.vercel.app/space#projects) also open directly.

## Run locally

Requires **Node.js 20.9+** and **npm**.

```bash
npm ci
npm run dev
```

Open [localhost:3000](http://localhost:3000/) to view the portfolio.

### Optional integrations

Copy [`.env.example`](.env.example) to `.env.local` and fill in the services you want to use. The core portfolio runs without them.

| Integration | Configuration |
| --- | --- |
| Live visitor astronauts | Set `NEXT_PUBLIC_PRESENCE_URL` to the Cloudflare Worker URL. [Worker setup and deployment](workers/presence/README.md) |
| Contact form | Set the EmailJS service ID, template ID, and public key. The direct email link is available without EmailJS. |
| Spotify search and shelf | Set the server-side Spotify client credentials for search. For the shelf, add the playlist ID and a refresh token from [the authorization script](scripts/authorize-spotify.mjs). |

### Checks

```bash
npm run lint
npx next typegen
npm run typecheck
npm run build
```

## Project structure

Built with Next.js, React, TypeScript, Tailwind CSS, GSAP, and Three.js.

| Location | What to edit |
| --- | --- |
| [`src/app/page.tsx`](src/app/page.tsx) | Homepage intro, section order, and primary links. |
| [`src/data/professional-projects.ts`](src/data/professional-projects.ts) | Project collection and featured entries. |
| [`src/data`](src/data) | Experience, achievements, shared profile details, and station data. |
| [`src/components/professional`](src/components/professional) | Homepage artwork, project previews, résumé viewer, and Listening Room controls. |
| [`src/app/professional.css`](src/app/professional.css) | Portfolio colors, typography, and component styles. |
| [`src/data/station-world.ts`](src/data/station-world.ts) | Station layout, walkable areas, collision geometry, and bounds. |
| [`workers/presence`](workers/presence) | Optional Cloudflare Worker for anonymous live visitors. |

Station room IDs and their deep links are maintained in [`src/data/sections.ts`](src/data/sections.ts). Changes to station bounds or collision geometry should be deployed with the presence Worker when live visitors are enabled.

## Credits

The station’s original illustrations and controls draw inspiration from the equipment silhouettes and material hierarchy of the [Among Us Airship](https://www.innersloth.com/airship-map-is-now-live-2/). Technology marks come from [Devicon](https://github.com/devicons/devicon) and [Simple Icons](https://github.com/simple-icons/simple-icons). Local fonts and their licenses live in [`src/app/fonts`](src/app/fonts). Artwork credits appear below the scene selector where applicable.
