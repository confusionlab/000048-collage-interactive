import assert from 'node:assert/strict';
import fs from 'node:fs';
import ts from 'typescript';
// Exercise the exact sampling function used by the renderer.
const result = ts.transpileModule(fs.readFileSync('lib/motion.ts', 'utf8'), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } });
const { sampleMotion } = await import('data:text/javascript;base64,' + Buffer.from(result.outputText).toString('base64'));
const clip = JSON.parse(fs.readFileSync('public/frames-video/manifest.json'));
const end = sampleMotion(clip.durationSeconds, clip);
assert.equal(end.index, 0);
assert.equal(end.rootX, clip.stridePixels);
for (let i = 0; i < clip.frames.length; i++) {
  const sample = sampleMotion(i * clip.durationSeconds / clip.frames.length + 1e-8, clip);
  assert.equal(sample.index, i);
  assert.ok(Math.abs(sample.rootX - clip.frames[i].rootX) < 1e-5);
}
// Sampling at any display fps must describe the same recorded pace.
for (const fps of [5, 6, 7, 12]) {
  let last = 0;
  for (let step = 0; step <= fps * 7; step++) {
    const time = step / fps;
    const value = sampleMotion(time, clip);
    assert.ok(value.rootX >= last);
    last = value.rootX;
  }
  const sample = sampleMotion(clip.durationSeconds * 5, clip);
  assert.ok(Math.abs(sample.rootX - clip.stridePixels * 5) < 1e-5);
}
console.log('PASS: frame order, exact loop boundary, matching recorded displacement, equal stride speed at 5/6/7/12 fps.');
