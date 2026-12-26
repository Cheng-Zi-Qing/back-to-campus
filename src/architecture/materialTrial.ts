import type { BufferGeometry, Material } from "three";
import { Group } from "three";
import { createParts } from "./partMeshes";

type Materials<Name extends string> = Readonly<Record<Name, Material>>;
export type PartsBuilder = <Name extends string>(parts: ReadonlyMap<Name, BufferGeometry>, materials: Materials<Name>, renewed?: Partial<Materials<Name>>) => Group;
export type MaterialTrial = Readonly<{ createParts: PartsBuilder; toggle: () => boolean }>;

const TRIAL = { parameter: "trial", value: "materials" } as const;
export const isTrialWanted = (search: string): boolean => new URLSearchParams(search).get(TRIAL.parameter) === TRIAL.value;

export function createMaterialTrial(shared: ReadonlyMap<Material, Material>): MaterialTrial {
  const pairs: Readonly<{ before: Group; after: Group }>[] = [];
  let isNew = true;
  const show = ({ before, after }: (typeof pairs)[number]): void => {
    before.visible = !isNew;
    after.visible = isNew;
  };
  return {
    createParts: (parts, materials, renewed = {}) => {
      const renewedAs = (name: keyof typeof materials): Material | undefined => renewed[name] ?? shared.get(materials[name]);
      const names = [...parts.keys()];
      const changing = new Map([...parts].filter(([name]) => renewedAs(name) !== undefined));
      const building = createParts(new Map([...parts].filter(([name]) => !changing.has(name))), materials);
      const after = Object.fromEntries(names.map((name) => [name, renewedAs(name) ?? materials[name]])) as typeof materials;
      const pair = { before: createParts(changing, materials), after: createParts(changing, after) };
      pairs.push(pair);
      show(pair);
      return building.add(pair.before, pair.after);
    },
    toggle: () => {
      isNew = !isNew;
      pairs.forEach(show);
      return isNew;
    },
  };
}
