# Cantaloupe Bob — miniature city

The site is a miniature isometric city you can explore. Each section of the site is a building, and you travel to it with the camera. The city sits between a mountain range (drawn as a stacked-contour topo model) and the ocean, with a river running from the mountains through the city to the sea. Like a real coastal city, it has a skyscraper downtown that tapers into mid-rise districts and suburbs, then into winding foothill streets, villages and farmland. A cruise ship is docked in the harbour. It uses a "riso print" palette: navy ink on oat paper.

Stack: React 19, Vite, TypeScript, React Three Fiber / three.js, GSAP, zustand and react-router. Install with `bun install`, then use `bun run dev`, `bun run build` or `bun run lint`.

## How it works

The URL is the source of truth. Every route renders the same `CityPage`. The current path is resolved to a place in the city (`src/city/navigation.ts`), and the camera flies there. Markers, the menu, panel links and clicks on buildings all call `useGo()`, which navigates the same way.

| Path | What lives there |
| --- | --- |
| `src/city/locations.ts` | **Navigation registry**: each location's section, place, colour, icon, route and camera framing, plus sub-locations (work floors, stuff lots) |
| `src/city/layout.ts` | Where landmarks sit on the city grid and their geometry anchors |
| `src/city/config.ts` | World size, landscape bounds, intro timeline, camera defaults, light/dark palettes |
| `src/city/geo.ts` | Landscape maths shared by the generator and the scene: mountain heightfield, river path, shoreline |
| `src/city/urban.ts` | Urbanity field (downtown core, old town, waterfront) and the skyline height curve that shapes the city |
| `src/city/generate.ts` | Seeded procedural city: downtown-to-suburb blocks, organic hillside/valley roads and cul-de-sacs, houses, farm fields, harbour, trees, cars, bridges |
| `src/city/scene/*` | 3D layer: line-art, topo and water shaders (`materials.ts`), terrain, landscape (mountains, river, beach, ocean), landmarks, ambient details (boats, cruise ship), `CameraRig` (fly-to, pan, zoom, parallax) |
| `src/city/camera.ts` | Camera state, framing maths and the `cameraController` used by UI code |
| `src/city/ui/*` | DOM overlay: projected markers, menu, HUD and the content panel (one per location in `ui/panels/`) |
| `src/pages/CityPage.tsx` | Construction intro, route → camera travel, focus de-emphasis |
| `src/content/*` | Copy and articles (`stuff/` and `work/` article components) |

## Adding content

- **Project or role**: add an entry to `stuffItems` or `workItems` in `src/content/index.tsx` and an article component under `src/content/stuff|work/`. The lots on Workshop Row and the floors of the Exchange Tower are generated from these lists.
- **New location**:
  1. Reserve a block in `layout.ts`. Keep it clear of the river, which runs between columns 5 and 6.
  2. Build its landmark in `scene/Landmarks.tsx`.
  3. Register it in `LOCATIONS`.
  4. Add a panel to `CONTENT` in `ui/Panel.tsx` and a route in `src/router/index.tsx`.

Users with reduced motion enabled skip the intro and ambient camera drift. If WebGL is unavailable, the menu and panels still work.
