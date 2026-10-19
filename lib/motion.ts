export type MotionData = {
  width: number;
  durationSeconds: number;
  stridePixels: number;
  frames: { rootX: number }[];
};
/** Pose and displacement are sampled together from one recorded timeline. */
export function sampleMotion(time: number, motion: MotionData) {
  const cycles = Math.floor(Math.max(0, time) / motion.durationSeconds);
  const phase = Math.max(0, time) / motion.durationSeconds - cycles;
  const index = Math.min(motion.frames.length - 1, Math.floor(phase * motion.frames.length + 1e-8));
  return { index, rootX: cycles * motion.stridePixels + motion.frames[index].rootX };
}
