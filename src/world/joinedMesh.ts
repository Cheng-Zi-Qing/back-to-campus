import { BatchedMesh, BufferAttribute, Frustum, Matrix4, Sphere } from "three";
import type { BufferGeometry, Camera, Material, Mesh, WebGLRenderer, Scene } from "three";

type Drawn = { _multiDrawStarts: Int32Array; _multiDrawCounts: Int32Array; _multiDrawCount: number; _indirectTexture: { needsUpdate: boolean } };
type Piece = Readonly<{ start: number; sphere: Sphere }> & { count: number; isShown: boolean };
export type Stretch = Readonly<{ start: number; count: number }>;

const UNMOVED = new Matrix4();
const cornersOf = (geometry: BufferGeometry): number => geometry.getAttribute("position").count;
const lengthOf = (geometry: BufferGeometry): number => geometry.index?.count ?? cornersOf(geometry);
const sumOf = (geometries: readonly BufferGeometry[], sizeOf: (geometry: BufferGeometry) => number): number => geometries.reduce((sum, geometry) => sum + sizeOf(geometry), 0);

export class JoinedMesh extends BatchedMesh {
  private readonly pieces: readonly Piece[];

  constructor(geometries: readonly BufferGeometry[], material: Material) {
    super(geometries.length, sumOf(geometries, cornersOf), sumOf(geometries, ({ index }) => index?.count ?? 0), material);
    this.frustumCulled = false;
    this.pieces = geometries.map((geometry) => this.join(geometry));
    this.drawing()._indirectTexture.needsUpdate = true;
  }

  plan(piece: number, isShown: boolean, longest: number): void {
    const planned = this.pieces[piece];
    if (planned === undefined) return;
    planned.isShown = isShown;
    planned.count = longest;
  }

  inSightOf(camera: Camera): readonly Stretch[] {
    const sight = new Frustum().setFromProjectionMatrix(new Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse), camera.coordinateSystem, camera.reversedDepth);
    const stretches: { start: number; count: number }[] = [];
    for (const { start, count, sphere, isShown } of this.pieces) {
      if (!isShown || count === 0 || !sight.intersectsSphere(sphere)) continue;
      const last = stretches.at(-1);
      if (last !== undefined && last.start + last.count === start) last.count += count;
      else stretches.push({ start, count });
    }
    return stretches;
  }

  override onBeforeRender = (_renderer: WebGLRenderer, _scene: Scene, camera: Camera): void => this.listFor(camera);

  override onBeforeShadow = (_renderer: WebGLRenderer, _object: unknown, _camera: Camera, shadowCamera: Camera): void => this.listFor(shadowCamera);

  private listFor(camera: Camera): void {
    const drawing = this.drawing();
    const bytes = this.geometry.index?.array.BYTES_PER_ELEMENT ?? 1;
    const stretches = this.inSightOf(camera);
    stretches.forEach(({ start, count }, turn) => {
      drawing._multiDrawStarts[turn] = start * bytes;
      drawing._multiDrawCounts[turn] = count;
    });
    drawing._multiDrawCount = stretches.length;
  }

  private drawing(): Drawn {
    return this as unknown as Drawn;
  }

  private join(geometry: BufferGeometry): Piece {
    const id = this.addGeometry(geometry);
    this.setMatrixAt(this.addInstance(id), UNMOVED);
    const range = this.getGeometryRangeAt(id);
    if (range === null) throw new Error("a joined piece has no place in its mesh");
    if (geometry.boundingSphere === null) geometry.computeBoundingSphere();
    shareCorners(geometry, this.geometry, range.vertexStart);
    return { start: range.start, count: lengthOf(geometry), sphere: (geometry.boundingSphere ?? new Sphere()).clone(), isShown: true };
  }
}

export const drawnLengthOf = ({ geometry }: Mesh): number => Math.min(lengthOf(geometry), geometry.drawRange.count);

function shareCorners(own: BufferGeometry, all: BufferGeometry, from: number): void {
  const count = cornersOf(own);
  own.dispose();
  for (const [name, { itemSize, normalized }] of Object.entries(own.attributes)) {
    own.setAttribute(name, new BufferAttribute(all.getAttribute(name).array.subarray(from * itemSize, (from + count) * itemSize), itemSize, normalized));
  }
}
