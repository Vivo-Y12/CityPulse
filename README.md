# CityPulse Game

A 3D living British city sandbox built with Three.js (WebGL) and plain JavaScript — runs directly in desktop and mobile browsers with zero install required.

## Play Live

- **GitHub Pages (Recommended):** https://vivo-y12.github.io/CityPulse/ *(best for instant play, auto-updates, and fast repeat-visit caching)*
- **Single-file build:** https://vivo-y12.github.io/CityPulse/citypulse-game.html *(portable offline file)*

Every push to `main` automatically updates the live GitHub Pages site.

## Features

- **Square Open-World City:** Multi-lane avenues, side streets, crosswalks, working traffic lights, street lamps, river bridges, parks, shops, hospital, petrol station, and residential/commercial/industrial zones.
- **Living Traffic & Pedestrians:** Left-hand UK-style traffic, red double-decker buses on routes, parked vehicles, emergency services, and pedestrians with daily routines.
- **Day/Night Cycle & Weather:** Dynamic sun/moon sky lighting, automatic street and window lights at night, occasional rain with wet-road reflections, and procedural Web Audio (city ambience, engine, horn, sirens, rain).
- **Autonomous City Events:** Traffic jams, accidents with emergency response, police chases, fires, street market, and garbage truck routes.
- **Player Gameplay, Garage & Jobs:** Walk, drive, refuel, buy food, ride buses, complete taxi and delivery jobs, buy/switch upgraded cars at **CityPulse Motors** dealership & garage, and place GPS waypoints on the square Big Map (`M`) alongside the circular HUD Minimap.
- **Police & Wanted System:** Red-light violations, speeding past patrol cars, and high-speed crashes raise wanted stars (`1–3`) with active police pursuit, evasion cooldowns, and fines.
- **Graphics Quality Tiers:** `Low`, `Medium`, `High`, `Very High`, `Ultra`, `Extreme`, and `Auto` (dynamic scaling, pixel ratio, shadow maps, planar reflections on Medium+, HDR bloom, and anisotropy).
- **Mobile & Progress Backup:** Safe-area responsive touch controls with joystick deadzone/curve and pointer-capture safety, automatic `localStorage` saving (`citypulse-save-v1`), plus **Export save** / **Import save** JSON backup in the Pause menu.

## Controls

| Action | Desktop | Mobile |
| --- | --- | --- |
| Move / Steer | `WASD` / Arrow keys | Left joystick |
| Look / Zoom | Mouse drag / Scroll wheel | Drag screen / Pinch |
| Run / Jump / Handbrake | `Shift` / `Space` | Run / Jump / Brake buttons |
| Interact (car, shop, fuel, bus) | `E` | `E` button |
| Headlights / Horn | `L` / `H` | Horn button |
| Camera / Map / Pause | `C` / `M` / `P` | HUD buttons |

## Project Structure

```text
index.html            Main entry page (loads src/ directly)
citypulse-game.html   Self-contained single-file build (~3.1 MB)
build.py              Bundles index.html, src/, and three.min.js into citypulse-game.html
three.min.js          Three.js r128 (MIT)
src/
  01-core.js          Engine, renderer, quality tiers, instancing, audio, input
  02-city.js          Terrain, water, road network, intersections
  02b-city.js         Buildings, districts, landmarks, props
  03-vehicles.js      Traffic, buses, emergency vehicles, parking
  04-peds.js          Pedestrians and daily routines
  05-events.js        Autonomous city events
  06-player.js        Walking, driving, interactions, jobs
  07-main.js          Camera, weather, map/GPS, HUD, loop, save/export/import
  08-photos.js        Embedded PolyHaven PBR textures (WebP/JPEG) + water normal map
  style.css           HUD, menus, responsive map styling
```

## Build

Rebuild `citypulse-game.html` after editing anything inside `index.html` or `src/`:

```bash
python3 build.py
```

The build script uses relative paths and verifies that no uninlined `src/` references remain in the single-file output.

## Credits

- Vehicle styling inspired by the low-poly car set (CC-BY · BetelgeuseMan — [Sketchfab](https://sketchfab.com/3d-models/low-poly-car-set-9b8a51478e404a3594e11584b90a0e91))
- City style reference: "Brightwater — A Living City"
- Road & pavement photo textures: PolyHaven (CC0)
- 3D engine: Three.js r128 (MIT)
