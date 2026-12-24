import { Matrix4, Vector3 } from "three";
import type { Object3D, PerspectiveCamera } from "three";

export type PhotoShot = Readonly<{ size: readonly [number, number]; focal: number; eye: readonly number[]; turn: readonly number[] }>;
export type PhotoCrop = Readonly<{ x: number; y: number; height: number }>;

function facing([yaw = 0, pitch = 0, roll = 0]: readonly number[]): Matrix4 {
  const level = new Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
  const ahead = new Vector3(-Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch));
  const right = level.clone().multiplyScalar(Math.cos(roll)).addScaledVector(level.clone().cross(ahead), Math.sin(roll));
  return new Matrix4().makeBasis(right, right.clone().cross(ahead), ahead.clone().negate());
}

export function standAtPhoto(camera: PerspectiveCamera, site: Object3D, { size: [width, height], focal, eye, turn }: PhotoShot, crop: PhotoCrop, aspect: number): void {
  const placed = facing(turn).setPosition(new Vector3(...eye)).premultiply(site.matrixWorld);
  placed.decompose(camera.position, camera.quaternion, camera.scale);
  camera.fov = (2 * Math.atan(height / 2 / focal) * 180) / Math.PI;
  const cropWidth = crop.height * aspect;
  camera.aspect = width / height;
  camera.setViewOffset(width, height, crop.x - cropWidth / 2, crop.y - crop.height / 2, cropWidth, crop.height);
}

export function pointInPhoto({ size: [width, height], focal, eye, turn }: PhotoShot, { x, y }: PhotoCrop, distance: number): Vector3 {
  return new Vector3((x - width / 2) / focal, (height / 2 - y) / focal, -1).multiplyScalar(distance).applyMatrix4(facing(turn)).add(new Vector3(...eye));
}
