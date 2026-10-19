# Photographic characters → animated collage crowd

## Quick version

Make a **character reference library** first: the same person, face, outfit, and proportions in a few clear views. Use those references to create the beginning and end of an action, then generate a continuous video between them. Approve the motion and appearance before extracting transparent PNGs. Play those frames at a low frame rate in Three.js.

**Character references → start/end poses → video → quality check → PNG cutouts → interactive crowd**

The character’s appearance must stay fixed while the action changes. Keep the soft, gritty analog feeling of the original photograph, but preserve readable faces and clothing. Add stronger grain after the motion is approved.

## Concrete production instructions

### 1. Build the character lookup library

- Give each character a permanent ID, such as `char-001`.
- Save an approved full-body image, a clear face crop, and front, side, and three-quarter views. Keep individual images as well as a labeled reference sheet.
- Record the exact outfit, shoes, hair, proportions, and distinctive features. These are fixed across every action.
- Keep the original photograph as the style reference; keep identity references separate from style references.
- Approve each character before making animation. Do not substitute an unrelated filmed person or outfit.

### 2. Define actions and connections

Start with `stand`, `walk`, `takeoff`, `float`, `land`, `sit-down`, `sit`, and `stand-up`.

Mark each asset as a **loop** or a **transition**. Specify its duration, facing direction, start/end pose, and movement through space. Sitting actions must specify the seat height and contact position.

### 3. Make the start and end images

- Create both images from the approved character references. Check the face and outfit against the library.
- Use the same locked camera, lighting, scale, and full-body framing. Leave room for hands, feet, and airborne movement.
- Use a plain, contrasting background suitable for removal; avoid shadows merging into the body.
- For transitions, match the neighboring clips’ boundary poses. For loops, match the pose **and direction of motion** at the boundary; matching two still images alone does not guarantee a smooth loop.

### 4. Generate the motion video

Use a video generator that supports start/end images and, where available, character references. Generate a continuous master at its normal frame rate; do not generate separate animation poses independently.

Prompt template:

> Animate [character ID] from the supplied starting pose to the supplied ending pose over [duration]. Action: [specific movement, weight shifts, and contacts]. Preserve the reference face, hair, outfit, shoes, and proportions throughout. Locked camera, consistent lighting, whole body visible, plain background. Continuous physical motion, no cuts, camera movement, outfit changes, or facial deformation.

For takeoff, describe the preparation, push-off, release from the ground, and settling into float. For standing up, describe leaning forward, transferring weight onto the feet, and extending the legs.

### 5. Approve before extracting

Watch the full clip and inspect the face, hands, clothing, and feet frame by frame. Reject identity drift, mushy faces, changing garments, extra limbs, sliding planted feet, or a visible loop jump. Regenerate the failed clip rather than hiding defects with grain or crossfades.

### 6. Export the cutouts

- Remove the background with a mask tracked consistently through time. Inspect blurred feet, hair, and gaps between limbs.
- Export true RGBA PNGs on one fixed-size canvas with consistent scale and alignment. Never resize each pose to its own bounds.
- Preserve natural body bob. Separate forward displacement into root-motion metadata so playback does not apply it twice.
- Apply consistent monochrome grading, restrained grain, and a subtle cut-paper edge. Keep the clean master too.
- Save the dense frame sequence; sample it at approximately 6 fps during playback without changing the action’s duration.

### 7. Package and play

```text
characters/char-001/
  character.json          # Identity, outfit, reference paths
  references/             # Approved sheet, face, individual views
  actions/walk/
    start.png / end.png
    master.mp4
    frames/               # Transparent PNG sequence
    atlas.png
    motion.json           # Duration, frame times, root motion,
                          # loop/transition, contacts, entry/exit poses
```

In Three.js, sample the pose and its displacement together. Connect actions through their authored transitions. For a crowd, give each person a character ID, position, action, and independent playback phase. Reuse textures and batch compatible sprites as the crowd grows.

Each new character needs its own approved action renders; a reference sheet alone does not transfer another character’s animation. Reuse action specifications and prompts to keep production consistent.

**First milestone:** approve one character doing `stand → walk → takeoff → float`, then repeat with a second character. Expand the library only after both preserve their appearance and move naturally.
