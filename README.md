# Moving Stills

Local **pnpm + Vite + React + TypeScript + Three.js** photographic running-cycle study.

```sh
pnpm install
pnpm dev
```

Open http://127.0.0.1:5173. Node 20.19+; pnpm 10.17 is pinned. `pnpm build` type-checks and creates `dist/`. `pnpm test:motion` verifies the recorded motion sampler.

## Version 2: motion from film

The default **From film** version uses a complete stride extracted from actual running footage, instead of independently generated poses. The runner wears sportswear; **Original** restores the previous generated man in black clothes for comparison.

- **34 RGBA PNGs, 768 × 768**, one 1.36-second recorded stride.
- Displays at **6 fps** by default. The frame-rate slider changes the frequency of pose samples, while preserving stride speed.
- A single Three.js plane displays a selected photo and its matching recorded horizontal displacement in the same update. Travel speed is derived from the footage, not an unrelated fixed increment.
- Registration removes forward movement from the PNGs and stores it in the manifest. Small linear endpoint registration corrections bring corresponding loop poses together. Body bob, bent knees, foot roll, clothing, and motion blur remain from the footage.
- Background segmentation is supplemented with a registered empty background to recover blurred feet. Connected-component cleanup removes stray background fragments; film grading, grain, and a fine cut-paper edge produce the collage treatment.
- Frame extraction and mask registration have been visually inspected. The filmed source retains blur and some soft/rough matte edges; this is a cutout motion study, not precision rotoscoping.

## Controls

- Space: play/pause. Left/right arrows: single-source-frame stepping.
- Click one of six contact-sheet key poses to hold it.
- Frame rate: 1–12 fps, independent of the stride clock.
- Drag to reposition. Travel moves right and wraps around the stage.
- Paper, ink, and transparency-checker backgrounds.
- From film / Original comparison; the original six generated PNGs are preserved.
- Reduced-motion preference starts paused.

## Assets and source

- `public/frames-video/`: 34 transparent PNGs, atlas, manifest, and source credit.
- `public/running-cycle-video.zip`: current asset pack.
- `public/frames/` and `public/running-cycle.zip`: original generated assets and prompt.
- `assets/motion/pexels-8533913.mp4`: original filmed reference, excluded from public delivery.
- `assets/video-cycle-proof.jpg`: final key-frame contact sheet.
- `assets/source/running-contact-sheet.png`: original built-in image-generation output.
- `assets/generation-prompt.txt`: original exact generation prompt.
- `assets/experiments/`: rejected motion-capture/photographic-rig prototype, not used by the website.

Filmed source: **KoolShooters, “Side View of a Man Running at a Track,” Pexels**.

https://www.pexels.com/video/side-view-of-a-man-running-at-a-track-8533913/

https://www.pexels.com/license/

The default sequence is derived from licensed real footage, not generated video. The original image-generated version remains available. No claim of endorsement by the filmed person or photographer is implied.

## Rebuild video cutouts (optional)

The site and PNGs run without Python. Rebuilding the source assets requires FFmpeg, Python 3.11, and the preprocessing dependencies:

```sh
python3.11 -m venv .venv-motion
.venv-motion/bin/pip install -r scripts/video-requirements.txt
pnpm assets:video
```

The input preparation script downloads the public source when absent, extracts frames, and caches human segmentation masks. The first run also downloads the rembg human-segmentation model. The cycle script registers, repairs, grades, validates alpha bounds, and exports the selected frames and ZIP.

`pnpm assets` reproduces only the original six generated cutouts.

## Integration

`lib/motion.ts` samples the recorded pose and displacement together. `lib/runner.ts` handles preloading, one transparent `MeshBasicMaterial` on `PlaneGeometry`, an orthographic camera, resizing, playback, dragging, tab visibility, and disposal. There is no skeletal deformation, pose interpolation, or crossfade in the delivered animation.

No Sites, hosting service, backend, API keys, or deployment configuration.

## Character room (work in progress)

`/room` contains the new character reference preview and a gated Three.js room player. The supplied identity and floating-pose references are preserved under `assets/characters/char-001/references/`. Generated inputs and the exact built-in image-generation prompt are saved there; endpoint crops are in `endpoints/`. See `assets/characters/char-001/PRODUCTION.md` for the video jobs and pose-matched takeoff requirements.

**No video clips have been generated for this character.** `public/characters/char-001/motion.json` deliberately has status `awaiting-video`, so the page does not pretend to animate reference stills. A connected video-generation service is required to continue.

`pnpm test:room` checks the new director using synthetic clips, including queued click transitions and preserved world positions. Real motion and character consistency remain unverified. The original running study is still at `/`.

### Direct fal generation

The provider runner uses Kling O3 Pro through fal directly; Weave is not required.

1. Put a funded fal account's API key in the git-ignored `.env.local` as `FAL_KEY=...`. Keep the key local; do not use a `VITE_` prefix.
2. `pnpm motion:plan walk-left` prepares the first job without any network request.
3. `pnpm motion:generate walk-left` submits or resumes that job and downloads its master video when complete. If it is still running, rerun the same command. Request IDs are persisted; an uncertain submission stops for investigation instead of silently charging again.
4. Review `assets/characters/char-001/jobs/walk-left/master.mp4` before generating the remaining jobs defined in `scripts/motion/jobs.mjs`. Then extract cutouts and build pose-matched takeoff bridges from the actual approved video frames as described in `PRODUCTION.md`.

This is the generation stage, not a claim that the pending room has been animated. Character-specific extraction, bridge generation, and final motion validation remain dependent on the generated videos.

Provider schema: https://fal.ai/models/fal-ai/kling-video/o3/pro/reference-to-video/api
