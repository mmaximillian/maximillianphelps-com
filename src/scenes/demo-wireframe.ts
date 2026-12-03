// Demo scene: a slowly turning wireframe solid in the site's ink colour. Drag to rotate.
import { DodecahedronGeometry, EdgesGeometry, LineBasicMaterial, LineSegments, PerspectiveCamera, Scene, WebGLRenderer } from 'three';
import type { Mount } from './registry';

export const mount: Mount = (canvas, { reducedMotion, dark }) => {
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  const scene = new Scene();
  const camera = new PerspectiveCamera(40, 1, 0.1, 100);
  camera.position.z = 4.2;
  const solid = new LineSegments(
    new EdgesGeometry(new DodecahedronGeometry(1.2)),
    new LineBasicMaterial({ color: dark ? 0xe7e3da : 0x262624 }),
  );
  scene.add(solid);

  const resize = () => {
    const { clientWidth: w, clientHeight: h } = canvas;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };
  const ro = new ResizeObserver(resize);
  ro.observe(canvas);
  resize();

  let dragging = false, lastX = 0, lastY = 0;
  const down = (e: PointerEvent) => { dragging = true; lastX = e.clientX; lastY = e.clientY; canvas.setPointerCapture(e.pointerId); };
  const move = (e: PointerEvent) => {
    if (!dragging) return;
    solid.rotation.y += (e.clientX - lastX) * 0.01;
    solid.rotation.x += (e.clientY - lastY) * 0.01;
    lastX = e.clientX; lastY = e.clientY;
    if (reducedMotion) renderer.render(scene, camera);
  };
  const up = () => { dragging = false; };
  canvas.addEventListener('pointerdown', down);
  canvas.addEventListener('pointermove', move);
  canvas.addEventListener('pointerup', up);

  let frame = 0;
  const tick = () => {
    if (!dragging) { solid.rotation.y += 0.003; solid.rotation.x += 0.0015; }
    renderer.render(scene, camera);
    frame = requestAnimationFrame(tick);
  };
  if (reducedMotion) renderer.render(scene, camera); else tick();

  return () => {
    cancelAnimationFrame(frame);
    ro.disconnect();
    canvas.removeEventListener('pointerdown', down);
    canvas.removeEventListener('pointermove', move);
    canvas.removeEventListener('pointerup', up);
    renderer.dispose();
  };
};
