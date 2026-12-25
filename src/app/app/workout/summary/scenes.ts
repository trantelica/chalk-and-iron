// The nine summaries, each loaded only when needed (spec Section 6). A workout
// may end where there is no signal, so while it runs the phone fetches all
// three of its skin's; the service worker keeps them (public/sw.js).
import { SCENES, type SceneId } from '@/rules/summary';
import type { Skin } from '@/rules/look';
import type { Scene } from './kit';

const LOAD: Record<SceneId, () => Promise<{ scene: Scene; pictures?: string[] }>> = {
  stack: () => import('./stack'), poster: () => import('./poster'), steel: () => import('./steel'),
  boss: () => import('./boss'), run: () => import('./run'), prize: () => import('./prize'),
  pour: () => import('./pour'), drops: () => import('./drops'), ribbon: () => import('./ribbon'),
};

export const loadScene = async (id: SceneId): Promise<Scene> => (await LOAD[id]()).scene;

/** Fetches a skin's summaries ahead of time. With no signal it does nothing, and the plain summary stands in. */
export function readyScenes(skin: Skin): void {
  for (const id of SCENES[skin]) {
    LOAD[id]().then((m) => m.pictures?.forEach((src) => { new Image().src = src; })).catch(() => {});
  }
}
