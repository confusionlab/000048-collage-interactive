export type MotionFrame = { time: number; url: string; rootX: number; rootY: number };
export type FloatExit = { time: number; bridge: string };
export type RoomClip = {
  duration: number; loop: boolean; frames: MotionFrame[];
  kind: 'stand' | 'walk' | 'look' | 'turn' | 'transition' | 'float';
  choices?: string[]; stopAtBoundary?: string; turnAtBoundary?: string;
  next?: string; floatExits?: FloatExit[];
};
export type RoomLibrary = { initial: string; clips: Record<string, RoomClip> };
export type RoomPose = { clip: string; frame: MotionFrame; x: number; y: number; floating: boolean; floatRequested: boolean };

/** Owns state transitions and world movement; all body poses come from approved video. */
export class RoomDirector {
  private clipId: string;
  private time = 0;
  private originX = 0;
  private originY = 0;
  private pendingFloat = false;
  private vx = 0;
  private vy = 0;
  private age = 0;
  private cycles = 0;
  private boundary = 800;
  constructor(private library: RoomLibrary, private random = Math.random) {
    this.clipId = library.initial;
    if (!library.clips[this.clipId]) throw new Error('Approved motion clips are not available yet.');
    for (const [id, clip] of Object.entries(library.clips)) {
      if (!(clip.duration > 0) || !clip.frames.length || clip.frames[0].time !== 0) throw new Error(`Invalid clip: ${id}`);
      if (clip.frames[clip.frames.length - 1].time !== clip.duration) throw new Error(`Missing terminal root-motion sample: ${id}`);
      let previous = -1;
      for (const frame of clip.frames) {
        if (!Number.isFinite(frame.time) || frame.time < 0 || frame.time <= previous || frame.time > clip.duration || !Number.isFinite(frame.rootX) || !Number.isFinite(frame.rootY)) throw new Error(`Invalid frame: ${id}`);
        previous = frame.time;
      }
      for (const target of [clip.next, clip.stopAtBoundary, clip.turnAtBoundary, ...(clip.choices ?? [])].filter(Boolean)) {
        if (!library.clips[target!]) throw new Error(`Missing target clip: ${target}`);
      }
      for (const exit of clip.floatExits ?? []) {
        if (!library.clips[exit.bridge] || exit.time < 0 || exit.time > clip.duration) throw new Error(`Invalid float exit: ${id}`);
      }
    }
  }
  setBoundary(width: number) { this.boundary = Math.max(100, width / 2); }
  requestFloat() { if (this.clip.kind !== 'float') this.pendingFloat = true; }
  private get clip() { return this.library.clips[this.clipId]; }
  private frameAt(time: number) {
    const frames = this.clip.frames;
    let index = 0;
    while (index + 1 < frames.length && frames[index + 1].time <= time + 1e-9) index++;
    return frames[index];
  }
  pose(): RoomPose {
    const frame = this.frameAt(this.time);
    return { clip: this.clipId, frame, x: this.originX + frame.rootX, y: this.originY + frame.rootY, floating: this.clip.kind === 'float', floatRequested: this.pendingFloat };
  }
  private enter(id: string) {
    const position = this.pose();
    this.clipId = id; this.time = 0; this.cycles = 0;
    const first = this.clip.frames[0];
    this.originX = position.x - first.rootX; this.originY = position.y - first.rootY;
    if (this.clip.kind === 'float') { this.pendingFloat = false; this.vx = (this.random() - .5) * 15; this.vy = 12; }
  }
  update(dt: number) {
    // The host samples update() at the photographic display rate while grounded.
    let remaining = Math.max(0, Math.min(dt, .25));
    this.age += remaining;
    for (let guard = 0; remaining > 1e-8 && guard < 32; guard++) {
      const clip = this.clip;
      const exit = this.pendingFloat ? [...(clip.floatExits ?? [])].sort((a,b) => a.time-b.time).find(e => e.time + 1e-8 >= this.time) : undefined;
      const target = exit ? exit.time : clip.duration;
      const step = Math.min(remaining, Math.max(0, target - this.time));
      this.time += step; remaining -= step;
      if (this.clip.kind === 'float') {
        // Soft confinement produces drifting, not wrapping or hard edge bounces.
        this.vx += (-this.originX * .018 + Math.sin(this.age * .53) * 2.2) * step;
        this.vy += ((120 - this.originY) * .018 + Math.cos(this.age * .41) * 1.6) * step;
        this.vx *= Math.exp(-.18 * step); this.vy *= Math.exp(-.18 * step);
        this.originX += this.vx * step; this.originY += this.vy * step;
      }
      if (this.time + 1e-8 < target) break;
      if (exit) { this.enter(exit.bridge); continue; }
      this.cycles++;
      let next = clip.next;
      if (!this.pendingFloat && clip.choices?.length) next = clip.choices[Math.floor(this.random() * clip.choices.length)];
      if (!this.pendingFloat && clip.kind === 'walk' && (Math.abs(this.pose().x) > this.boundary || this.cycles >= 3)) next = clip.stopAtBoundary ?? next;
      if (!this.pendingFloat && clip.kind === 'stand' && Math.abs(this.pose().x) > this.boundary) next = clip.turnAtBoundary ?? next;
      if (next) this.enter(next);
      else if (clip.loop) {
        const last = clip.frames[clip.frames.length-1], first = clip.frames[0];
        this.originX += last.rootX - first.rootX; this.originY += last.rootY - first.rootY;
        this.time = 0;
      } else { this.time = clip.duration; remaining = 0; }
    }
    return this.pose();
  }
}
