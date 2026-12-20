# Agent Rules — CardCraft v2

## Architecture Boundaries
- **`src/engine/`**: Pure TypeScript ONLY. Zero DOM, Three.js, `Math.random()`, or `Date.now()` imports. All randomness must flow through `src/engine/rng.ts` (`rngState`).
- **`src/scene/`**: Three.js 3D tabletop renderer and animation choreography. Must dispose all GPU geometries, materials, and textures on cleanup.
- **`src/ui/`**: Thin Preact HUD and modal overlay. Keep rules logic out of components; call `src/engine/` and `TabletopDirector`.
- **`src/state/`**: JSON-plain versioned persistence (`localStorage`). Never store `Set` instances or transient animation state.

## Verification & Commits
Before committing changes:
1. Run `npm test` (Vitest unit tests — all must pass).
2. Run `npm run typecheck` (`tsc --noEmit`).
3. Run `npm run build` (`vite build`).
4. Update `src/data/changelogData.ts` with user-facing changes.
5. Update `src/ui/Modals.tsx` (`HowToPlayModal`) and `README.md` if game rules or scoring change.
