# 90 FPS Optimization Branch — Contents & One Remaining Step

Branch: `perf/90fps-governor-pbr-textures-nitro` (based on `main` @ `c475e7c`)

## Already on this branch
- `src/game/fpsGovernor.ts` — 90 FPS frame-time governor (dynamic resolution scale, quality tiers)
- `src/game/fpsGovernor.test.ts` — governor unit tests
- `src/game/texturePack.test.ts` — procedural PBR texture pack tests
- `.perf/part_00` … `.perf/part_03` — gzip+base64 payload of the modified-file patch
  (reconstructed SHA-256: `669e7b89da345436a0f979ba62458624e28448c4facd32a96ef453c81ea3876f`)
- `apply-perf-patch.sh` — applies that patch and cleans up `.perf/`
- `.perf/patch.b64` — obsolete, corrupted copy (safe to delete; ignored by the script)

## Modified files carried by the patch (9)
`src/components/GameHUD.tsx`, `src/game/buildingsAndTransit.ts`, `src/game/engine.ts`,
`src/game/mansionEstate.ts`, `src/game/mansionVehicles.ts`, `src/game/textures.ts`,
`src/game/vehicles.ts`, `src/types.ts`, `vite.config.ts`

What they do: wire the governor into `ShooterEngine.tick()`, cut bloom-composer MSAA
(0 mobile / 2 desktop), add 5 procedural PBR textures (brick facade, mansion marble,
mansion gold, carbon fiber, alloy rim) and map them onto buildings, the mansion estate
and standard/mansion vehicles, and add the Shift Nitro Boost (physics + HUD meter).

## Apply it (from the repo root, on this branch)
```bash
git fetch origin
git checkout perf/90fps-governor-pbr-textures-nitro
bash apply-perf-patch.sh
npx tsc --noEmit && npx vite build
git add -A && git commit -m "perf(game): 90 FPS governor, PBR textures, nitro boost"
git push
```

Then delete this file, `PERF_UPLOAD_NOTES.md`, once merged.

## Verification already done on the source commit (ec589d3)
- `tsc --noEmit` → exit 0
- `node --import tsx --test src/game/*.test.ts` → 104 passed, 0 failed
- `vite build` → exit 0
