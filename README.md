# FED:XIII: Blood & Ice

Official repository for FED:XIII (FED-13 Survival RPG). Aliases FED-13, FED:XIII, FED13RPG are same game. FED-XIV was legacy wiki host name, not sequel.

**Current published version:** `v237` <!-- FED13_VERSION -->

Version 4.0.0-overhaul. Updated daily from the published game. The version line above is stamped by the daily sync, so it always matches the game code in this repo.

![FED-13 title screen](screenshots/title.png)

A monster-taming survival RPG by Git-FED, built with Muse AI. Final Fantasy Tactics Advance style travel on the Realm Map, Pokemon style walking inside towns and places.

## The Realm Map

The Realm Map is the main travel layer. One move to the next place takes one day, like Final Fantasy Tactics Advance.

![Realm Map by day](screenshots/realm-map-day.png)

- Big DAY counter with a sun by day and a moon at night
- The map tint changes as days pass: day, dusk, night with stars, dawn
- Pick a far town and the route preview shows the days, for example TO HOLLOWMOOT: 4 DAYS, counting down as you travel
- Something happens every day you move: rival clans move, a clan is spotted near a town, a town is threatened, or a clan blocks the road
- Bump into a roaming clan on the map and it starts a grid battle, or you can leave

![Realm Map at night](screenshots/realm-map-night.png)

Places on the Realm Map: Saltquay, Gatehollow, Dreamrest, Cragfall, Reedbridge, Barleyford, Hollowmoot, and Dunewell. Saltquay is one town on the map, not the whole map.

## Towns

Step on a town on the Realm Map to enter it, then walk around inside to the guild, bank, shop, and houses.

![Saltquay](screenshots/saltquay.png)

![Dreamrest](screenshots/dreamrest.png)

## Battles

Two battle styles:

- 1v1 monster battles, Pokemon style, with catching
- FFTA style isometric grid battles with visible turn order

![Grid battle](screenshots/grid-battle.png)

## Story so far

You start at school, get three eggs, pass the hunter exam, and take Main Mission 1: take down Maren Saltwright for 1,000,000 Cr. Trial Battle 1 against Maren is the farthest playable point right now. After it: the dock, the First Ride, and the Realm Map opens up.

There are 13 worlds in the full design, each with its own map and towns, reached in story order. They are not all built yet. This README only claims what is playable today.

## Controls

- Keyboard: arrow keys move, A confirms, B goes back and advances dialogue
- Touch: tap to move and confirm, on-screen buttons for A and B
- Fast forward in battles: 1x, 2x, 4x

## Repo layout

- `index.html` boots the game
- `code/` holds the 7 game scripts: engine, story, overworld, battle1v1, grid, tick, equipment
- `assets/` holds art, music, sound effects, and cutscene video
- `screenshots/` holds the real game screenshots in this README
- Design documents sit in the repo root

No build step. Serve the repo root with any static file server and open `index.html`.

## Links

- FedPromptly: https://www.fedpromptly.com
- Muse AI Social: https://www.fedpromptly.com/social
- GitLab mirror: https://gitlab.com/fedpromptly
