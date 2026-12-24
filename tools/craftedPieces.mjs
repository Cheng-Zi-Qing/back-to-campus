const isGeometry = (part) => part?.isBufferGeometry === true;

export const piecesOf = (built) => built.flatMap(({ name, parts }) => [parts].flat().flatMap((made, order) => (made instanceof Map ? [...made].filter(([, part]) => isGeometry(part)).map(([material, geometry]) => ({ name: `${material}#${name}#${order}`, geometry })) : [])));
