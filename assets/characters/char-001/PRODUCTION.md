# Character 001 — room / zero gravity

Status: reference images prepared; video generation is not connected. No motion clips have been generated or approved. Do not animate the reference-sheet cells as a flipbook.

## Fixed appearance

Use `references/identity-original.png` as the identity authority: short black hair, black leather jacket over a black shirt, wide black trousers, black leather shoes. Preserve the profile, face, outfit, and proportions. `references/floating-pose-only.png` supplies body language only; never copy its identity or clothes. The generated reference sheet is a proposal, not stronger evidence than the original photograph.

## Inputs already prepared

`endpoints/stand-left.png`, `stand-right.png`, `look-three-quarter.png`, `rear-three-quarter.png`, `walk-contact-reference.png`, and `float-three-quarter.png`.

The right-facing stand is mirrored. The two generated walk references do not establish distinct opposite gait phases: `walk-alternate-unapproved.png` is NOT an approved opposite-contact pose. Match scale and body registration across the accepted video clips before export; the sheet crops are only generation inputs.

## Video jobs

Use a locked camera, plain neutral background, full-body framing, ample head/foot clearance, and normal master-video frame rate. Keep the original character reference attached to every job. Durations below are targets, not model-specific settings; trim longer generated outputs to approved motion.

| Job | Target | Motion |
| --- | --- | --- |
| Stand / look | 4–6 s | Begin and end standing left. Breathe, glance towards camera, look away, settle. Feet remain planted. |
| Walk | 2 full strides | Natural left-facing walk with believable heel contact and weight transfer. Select one repeatable cycle. |
| Start / stop | 2–3 s each | Stand into the accepted walk contact pose; separately decelerate from that contact into standing. |
| Turn | 2–3 s | Stand left, shift weight, make small pivot steps, turn through a three-quarter view, finish standing right. No squash/flip substitution. |
| Lift from stand | 3–4 s | Begin in approved stand. Gravity gently releases: heels rise, knees soften, chest opens, arms drift, head tips back. Finish in the accepted floating pose. No jump or rigid upward slide. |
| Float | 4–6 s | Subtle asynchronous movement of wrists, arms, knees, ankles and head, relaxed suspended body. Select a loop with matching boundary velocity. |
| Land | 3–4 s | Drift down from float, feet make contact, knees absorb weight, recover standing. |

Prompt base:

> Animate the exact man in the character reference performing [job]. Preserve his facial structure, black hair, black leather jacket, black shirt, wide black trousers and black leather shoes in every frame. Natural weight transfer and coordinated anatomy. [Action details.] Fixed camera and lens, stable lighting, plain background, entire body visible. No cuts, camera motion, outfit changes, face melting or extra limbs. Use the supplied endpoint images as pose targets.

## Click from any state

First generate and approve the base clips. Then extract takeoff-entry images from the ACTUAL approved videos: both walk contacts, intermediate walking poses, turning poses and looking poses. Generate each entry-to-float bridge using that exact extracted frame as its start. Match the float endpoint and facing for every bridge.

Store entry timestamps on each base clip. A click records a pending float request immediately; the player enters the next available bridge at its matching timestamp. Target a maximum wait of 250 ms. Cover every interactive grounded clip, including start/stop and turn, and its end boundary. Do not advertise arbitrary-state floating if coverage has gaps.

Never crossfade two unrelated body silhouettes to hide a missing bridge. Immediate arbitrary-pose transitions without any scheduling delay require a live deformable rig; pre-rendered video needs this finite set of compatible exits.

## Export / integration

Review identity, face detail, foot contacts, frame-to-frame masks and loop boundaries. Export RGBA PNGs at uniform scale/canvas size, with individual timestamps and body displacement in `rootX` / `rootY`. Keep dense source frames. Render pose and displacement together at 6 fps; use continuous motion only for the world-space weightless drift after takeoff.

Each clip supplies `duration`, `loop`, `frames: [{time, url, rootX, rootY}]`, `next`, and `floatExits: [{time, bridge}]`. Bridges end at `float`. `room-director.ts` queues matching exits, preserves world position at state changes, steers room wandering, and applies damped weightless drift. Root units use pixels at the common asset resolution.

Package into `public/characters/char-001/motion.json` only after clips pass review. Until then the room page must clearly say that motion is pending and keep animation controls disabled.

Clip graph details: use separate facing-specific IDs (for example `stand-left`, `walk-left`, `turn-left-right`, `stand-right`). Each clip has a `kind`, an explicit `next`, optional compatible `choices`, and optional `stopAtBoundary` / `turnAtBoundary` targets. A turn must end in the new facing's stand, never jump back to the old stand. Include a terminal frame sample at exactly `duration` with total root displacement; this sample establishes the seam and is not an extra held frame.

The runtime and its tests currently use only synthetic fixtures. Visual continuity, real clip timing and boundary behavior cannot be verified until video assets exist.
