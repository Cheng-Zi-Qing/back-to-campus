import type { Camera, Mesh, Object3D } from "three";

type Sighting = { query: WebGLQuery | null; isWaiting: boolean; isSeen: boolean };
type Mirror = Pick<Mesh, "onBeforeRender" | "onAfterRender" | "renderOrder">;

const AFTER_ALL_THAT_HIDES_IT = 1;

export function mirrorOnlyWhenSeen(water: Mirror, unmirrored: () => readonly Object3D[]): void {
  const drawMirror = water.onBeforeRender;
  const sightings = new WeakMap<Camera, Sighting>();
  let counting: Sighting | undefined;
  water.renderOrder = AFTER_ALL_THAT_HIDES_IT;
  water.onBeforeRender = (...picture) => {
    const [renderer, , camera] = picture;
    const card = renderer.getContext() as WebGL2RenderingContext;
    const sighting = sightings.get(camera) ?? { query: null, isWaiting: false, isSeen: true };
    sightings.set(camera, sighting);
    readSighting(card, sighting);
    if (sighting.isSeen) {
      const hidden = unmirrored().filter(({ visible }) => visible);
      for (const thing of hidden) thing.visible = false;
      drawMirror.apply(water, picture);
      for (const thing of hidden) thing.visible = true;
    }
    if (sighting.isWaiting) return;
    sighting.query ??= card.createQuery();
    if (sighting.query === null) return;
    card.beginQuery(card.ANY_SAMPLES_PASSED, sighting.query);
    counting = sighting;
  };
  water.onAfterRender = (renderer) => {
    if (counting === undefined) return;
    const card = renderer.getContext() as WebGL2RenderingContext;
    card.endQuery(card.ANY_SAMPLES_PASSED);
    counting.isWaiting = true;
    counting = undefined;
  };
}

function readSighting(card: WebGL2RenderingContext, sighting: Sighting): void {
  if (!sighting.isWaiting || sighting.query === null) return;
  const isReady: unknown = card.getQueryParameter(sighting.query, card.QUERY_RESULT_AVAILABLE);
  if (isReady === false) return;
  sighting.isWaiting = false;
  sighting.isSeen = isReady !== true || Boolean(card.getQueryParameter(sighting.query, card.QUERY_RESULT));
  if (isReady !== true) sighting.query = null;
}
