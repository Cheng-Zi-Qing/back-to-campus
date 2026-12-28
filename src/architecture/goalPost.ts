import { BoxGeometry, Group, Mesh, MeshStandardMaterial } from "three";

export type GoalPostSpot = Readonly<{ x: number; y: number; z: number; turn: number }>;
export const GOAL_POST = { wide: 5.64, bar: 3.05, top: 12.2, thick: 0.16, back: 1.6 } as const;
const YELLOW = 0xf2c41d;

export function createGoalPost({ x: spotX, y: spotY, z: spotZ, turn }: GoalPostSpot): Group {
  const post = new Group();
  const paint = new MeshStandardMaterial({ color: YELLOW, roughness: 0.5 });
  const { wide, bar, top, thick, back } = GOAL_POST;
  const bars = [
    [thick, bar, thick, 0, bar / 2, back], [thick, thick, back, 0, bar, back / 2], [wide, thick, thick, 0, bar, 0],
    [thick, top - bar, thick, -wide / 2, (top + bar) / 2, 0], [thick, top - bar, thick, wide / 2, (top + bar) / 2, 0],
  ] as const;
  for (const [width, height, depth, x, y, z] of bars) {
    const mesh = new Mesh(new BoxGeometry(width, height, depth).translate(x, y, z), paint);
    mesh.castShadow = true;
    post.add(mesh);
  }
  post.rotation.y = turn;
  post.position.set(spotX, spotY, spotZ);
  return post;
}
