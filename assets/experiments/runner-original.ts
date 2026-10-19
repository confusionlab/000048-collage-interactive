import * as THREE from 'three';
export type Runner = {
  setPlaying: (playing: boolean) => void; setFps: (fps: number) => void;
  setTravel: (travel: boolean) => void; seek: (frame: number) => void;
  step: (direction: number) => void; dispose: () => void;
};
/** A single textured plane. No perspective, interpolation, skeleton or lighting. */
export async function createRunner(container: HTMLElement, urls: string[], onFrame: (index: number) => void, initialPlaying = true): Promise<Runner> {
  const textures: THREE.Texture[] = [];
  const loader = new THREE.TextureLoader();
  const results = await Promise.allSettled(urls.map(async (url) => {
    const texture = await loader.loadAsync(url);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.minFilter = THREE.LinearFilter; texture.magFilter = THREE.LinearFilter;
    texture.generateMipmaps = false; textures.push(texture); return texture;
  }));
  if (results.some((r) => r.status === 'rejected')) {
    textures.forEach((t) => t.dispose()); throw new Error('A photograph could not load. Reload to try again.');
  }
  const ordered = results.map((r) => (r as PromiseFulfilledResult<THREE.Texture>).value);
  let renderer: THREE.WebGLRenderer;
  try { renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true }); }
  catch { textures.forEach((t) => t.dispose()); throw new Error('This browser cannot create a WebGL canvas. Try a browser with hardware acceleration.'); }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2)); renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.domElement.setAttribute('aria-label', 'Six-frame photographic runner rendered on a Three.js plane');
  renderer.domElement.setAttribute('role', 'img'); container.appendChild(renderer.domElement);
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 10); camera.position.z = 2;
  const geometry = new THREE.PlaneGeometry(1, 1);
  const material = new THREE.MeshBasicMaterial({ map: ordered[0], transparent: true, depthWrite: false, toneMapped: false });
  const plane = new THREE.Mesh(geometry, material); scene.add(plane);
  let width = 1, height = 1, size = 1, index = 0, playing = initialPlaying, fps = 6, traveling = false;
  let raf = 0, last = performance.now(), accumulator = 0, dragging = false, pointerId: number | null = null;
  let previousX = 0, previousY = 0;
  const render = () => renderer.render(scene, camera);
  const seek = (next: number) => {
    index = ((next % ordered.length) + ordered.length) % ordered.length;
    material.map = ordered[index]; container.dataset.frame = String(index); onFrame(index); render();
  };
  const clampPosition = () => {
    plane.position.x = THREE.MathUtils.clamp(plane.position.x, -width / 2 + size * .3, width / 2 - size * .3);
    plane.position.y = THREE.MathUtils.clamp(plane.position.y, -height * .15, height * .15);
  };
  const resize = () => {
    width = container.clientWidth; height = container.clientHeight; renderer.setSize(width, height, false);
    camera.left = -width / 2; camera.right = width / 2; camera.top = height / 2; camera.bottom = -height / 2;
    camera.updateProjectionMatrix(); size = Math.min(height * 1.03, width * .91, 620);
    plane.scale.set(size, size, 1); clampPosition(); render();
  };
  const observer = new ResizeObserver(resize); observer.observe(container); resize(); seek(0);
  const animate = (now: number) => {
    const dt = Math.min((now - last) / 1000, .1); last = now;
    if (playing && !document.hidden) {
      accumulator += dt;
      if (accumulator >= 1 / fps) {
        const steps = Math.floor(accumulator * fps); accumulator %= 1 / fps;
        // Travel uses the same stepped clock as the photographic poses.
        if (traveling && !dragging) {
          plane.position.x += size * .13 * steps;
          if (plane.position.x > width / 2 + size / 2) plane.position.x = -width / 2 - size / 2;
        }
        seek(index + steps);
      }
    }
    raf = requestAnimationFrame(animate);
  };
  raf = requestAnimationFrame(animate);
  const down = (e: PointerEvent) => {
    if (e.button !== 0 || pointerId !== null) return;
    dragging = true; pointerId = e.pointerId; previousX = e.clientX; previousY = e.clientY;
    container.setPointerCapture(e.pointerId);
  };
  const move = (e: PointerEvent) => {
    if (!dragging || e.pointerId !== pointerId) return;
    plane.position.x += e.clientX - previousX; plane.position.y -= e.clientY - previousY;
    previousX = e.clientX; previousY = e.clientY; clampPosition(); render();
  };
  const up = (e: PointerEvent) => {
    if (e.pointerId !== pointerId) return; dragging = false; pointerId = null;
    if (container.hasPointerCapture(e.pointerId)) container.releasePointerCapture(e.pointerId);
  };
  const visibility = () => { accumulator = 0; last = performance.now(); };
  container.addEventListener('pointerdown', down); container.addEventListener('pointermove', move);
  container.addEventListener('pointerup', up); container.addEventListener('pointercancel', up);
  document.addEventListener('visibilitychange', visibility);
  return {
    setPlaying: (value) => { playing = value; accumulator = 0; last = performance.now(); },
    setFps: (value) => { fps = Math.max(1, Math.min(12, value)); accumulator = 0; },
    setTravel: (value) => { traveling = value; if (!value) { plane.position.set(0, 0, 0); render(); } },
    seek: (value) => { accumulator = 0; seek(value); },
    step: (value) => { accumulator = 0; seek(index + value); },
    dispose: () => {
      cancelAnimationFrame(raf); observer.disconnect();
      container.removeEventListener('pointerdown', down); container.removeEventListener('pointermove', move);
      container.removeEventListener('pointerup', up); container.removeEventListener('pointercancel', up);
      document.removeEventListener('visibilitychange', visibility);
      geometry.dispose(); material.dispose(); textures.forEach((t) => t.dispose());
      renderer.dispose(); renderer.domElement.remove();
    },
  };
}
