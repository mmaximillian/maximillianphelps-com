/*
 * three.js scenes that essays and slides can embed with the "3D scene" block.
 * To add one: create src/scenes/<name>.ts exporting `mount(canvas, opts)`, then
 * add it to both lists below. Each scene is its own chunk, loaded only when a
 * page that uses it scrolls it into view, so three.js never weighs down other pages.
 */
export const sceneNames = ['demo-wireframe'] as const;
export type SceneName = (typeof sceneNames)[number];

export interface SceneOptions { reducedMotion: boolean; dark: boolean }
export type Mount = (canvas: HTMLCanvasElement, opts: SceneOptions) => () => void;

export const loaders: Record<SceneName, () => Promise<{ mount: Mount }>> = {
  'demo-wireframe': () => import('./demo-wireframe'),
};
