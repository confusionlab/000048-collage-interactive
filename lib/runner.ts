import * as THREE from 'three';
import { sampleMotion, type MotionData } from './motion';
export type Runner = {
  setPlaying: (playing: boolean) => void; setFps: (fps: number) => void;
  setTravel: (travel: boolean) => void; seek: (frame: number) => void;
  step: (direction: number) => void; dispose: () => void;
};
/** One plane, with a recorded motion clock independent of the photographic frame rate. */
export async function createRunner(container: HTMLElement, urls: string[], onFrame: (index: number) => void, initialPlaying = true, motion?: MotionData): Promise<Runner> {
  const clip: MotionData = motion ?? { width: 512, durationSeconds: 1, stridePixels: 400, frames: urls.map((_, i) => ({ rootX: i * 400 / urls.length })) };
  const loader = new THREE.TextureLoader();
  const loaded = await Promise.allSettled(urls.map(async (url) => {
    const texture = await loader.loadAsync(url);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.minFilter = THREE.LinearFilter; texture.magFilter = THREE.LinearFilter;
    texture.generateMipmaps = false; return texture;
  }));
  const textures = loaded.flatMap((r) => r.status === 'fulfilled' ? [r.value] : []);
  if (textures.length !== urls.length) { textures.forEach((t) => t.dispose()); throw new Error('A photograph could not load. Reload to try again.'); }
  let renderer: THREE.WebGLRenderer;
  try { renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true }); }
  catch { textures.forEach((t) => t.dispose()); throw new Error('WebGL is unavailable. Try a browser with hardware acceleration.'); }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2)); renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.domElement.setAttribute('aria-label', 'Photographic running cycle on a Three.js plane');
  renderer.domElement.setAttribute('role', 'img'); container.appendChild(renderer.domElement);
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, .1, 10); camera.position.z = 2;
  const geometry = new THREE.PlaneGeometry(1, 1);
  const material = new THREE.MeshBasicMaterial({ map: textures[0], transparent: true, depthWrite: false, toneMapped: false });
  const plane = new THREE.Mesh(geometry, material); scene.add(plane);
  let width = 1, height = 1, size = 1, index = 0, playing = initialPlaying, fps = 6, traveling = false;
  let raf = 0, last = performance.now(), accumulator = 0, elapsed = 0, sampledTime = 0;
  let originX = 0, originY = 0, travelStart = 0, currentRoot = 0;
  let pointerId: number | null = null, previousX = 0, previousY = 0;
  const render = () => {
    let x = originX;
    if (traveling) {
      const span = width + size;
      x += (currentRoot - travelStart) * size / clip.width;
      x = ((x + span / 2) % span + span) % span - span / 2;
    }
    plane.position.set(x, originY, 0);
    container.dataset.rootX = currentRoot.toFixed(4);
    container.dataset.worldX = x.toFixed(4);
    renderer.render(scene, camera);
  };
  const display = (time: number) => {
    sampledTime = time;
    const sample = sampleMotion(time, clip); index = sample.index; currentRoot = sample.rootX;
    material.map = textures[index]; container.dataset.frame = String(index);
    container.dataset.motionTime = time.toFixed(4); onFrame(index); render();
  };
  const resize = () => {
    width = container.clientWidth; height = container.clientHeight; renderer.setSize(width, height, false);
    camera.left = -width / 2; camera.right = width / 2; camera.top = height / 2; camera.bottom = -height / 2;
    camera.updateProjectionMatrix(); size = Math.min(height * 1.03, width * .91, 620);
    plane.scale.set(size, size, 1); originX = THREE.MathUtils.clamp(originX, -width * .35, width * .35); render();
  };
  const observer = new ResizeObserver(resize); observer.observe(container); resize(); display(0);
  const animate = (now: number) => {
    const dt = Math.min((now - last) / 1000, .25); last = now;
    if (playing && !document.hidden) {
      elapsed += dt; accumulator += dt;
      if (accumulator >= 1 / fps) {
        accumulator %= 1 / fps;
        // No independent smooth translation: the planted foot and photo must agree.
        display(elapsed - accumulator);
      }
    }
    raf = requestAnimationFrame(animate);
  };
  raf = requestAnimationFrame(animate);
  const seek = (next: number) => {
    const n = ((next % textures.length) + textures.length) % textures.length;
    elapsed = Math.floor(sampledTime / clip.durationSeconds) * clip.durationSeconds + n / textures.length * clip.durationSeconds;
    accumulator = 0; display(elapsed);
  };
  const down = (e: PointerEvent) => {
    if (e.button !== 0 || pointerId !== null) return;
    pointerId = e.pointerId; previousX = e.clientX; previousY = e.clientY; container.setPointerCapture(e.pointerId);
  };
  const move = (e: PointerEvent) => {
    if (e.pointerId !== pointerId) return;
    originX += e.clientX - previousX; originY -= e.clientY - previousY;
    originX = THREE.MathUtils.clamp(originX, -width * .4, width * .4);
    originY = THREE.MathUtils.clamp(originY, -height * .12, height * .12);
    previousX = e.clientX; previousY = e.clientY; render();
  };
  const up = (e: PointerEvent) => {
    if (e.pointerId !== pointerId) return; pointerId = null;
    if (container.hasPointerCapture(e.pointerId)) container.releasePointerCapture(e.pointerId);
  };
  const visibility = () => { elapsed = sampledTime; accumulator = 0; last = performance.now(); };
  container.addEventListener('pointerdown', down); container.addEventListener('pointermove', move);
  container.addEventListener('pointerup', up); container.addEventListener('pointercancel', up); document.addEventListener('visibilitychange', visibility);
  return {
    setPlaying: (value) => { playing = value; elapsed = sampledTime; accumulator = 0; last = performance.now(); },
    setFps: (value) => { fps = Math.max(1, Math.min(12, value)); elapsed = sampledTime; accumulator = 0; },
    setTravel: (value) => { traveling = value; travelStart = currentRoot; originX = 0; render(); },
    seek, step: (direction) => seek(index + direction),
    dispose: () => {
      cancelAnimationFrame(raf); observer.disconnect();
      container.removeEventListener('pointerdown', down); container.removeEventListener('pointermove', move);
      container.removeEventListener('pointerup', up); container.removeEventListener('pointercancel', up); document.removeEventListener('visibilitychange', visibility);
      geometry.dispose(); material.dispose(); textures.forEach((t) => t.dispose()); renderer.dispose(); renderer.domElement.remove();
    },
  };
}
