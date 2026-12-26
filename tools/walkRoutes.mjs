const JOINED = 0.05;
const DOORSTEP = 60;

const apart = ([ax, az], [bx, bz]) => Math.hypot(ax - bx, az - bz);
const keyOf = ([x, z]) => `${Math.round(x / JOINED)},${Math.round(z / JOINED)}`;

function graphOf(lines) {
  const nodes = new Map();
  const nodeAt = (point) => {
    const key = keyOf(point);
    if (!nodes.has(key)) nodes.set(key, { key, point, next: [] });
    return nodes.get(key);
  };
  for (const { points, tunnel } of lines) {
    if (tunnel) continue;
    points.slice(1).forEach((to, index) => {
      const [one, other] = [nodeAt(points[index]), nodeAt(to)];
      one.next.push(other);
      other.next.push(one);
    });
  }
  return nodes;
}

function cheapestFirst() {
  const heap = [];
  const swap = (one, other) => { [heap[one], heap[other]] = [heap[other], heap[one]]; };
  return {
    get isEmpty() { return heap.length === 0; },
    push(cost, item) {
      heap.push({ cost, item });
      for (let at = heap.length - 1; at > 0 && heap[at].cost < heap[(at - 1) >> 1].cost; at = (at - 1) >> 1) swap(at, (at - 1) >> 1);
    },
    pop() {
      swap(0, heap.length - 1);
      const top = heap.pop();
      for (let at = 0; ;) {
        const least = [2 * at + 1, 2 * at + 2].filter((child) => child < heap.length).reduce((best, child) => (heap[child].cost < heap[best].cost ? child : best), at);
        if (least === at) return top.item;
        swap(at, least);
        at = least;
      }
    },
  };
}

export function walksFrom(start, lines) {
  const nodes = [...graphOf(lines).values()];
  const first = nodes.reduce((best, node) => (apart(node.point, start) < apart(best.point, start) ? node : best));
  const meters = new Map([[first.key, 0]]);
  const before = new Map();
  const open = cheapestFirst();
  open.push(0, first);
  while (!open.isEmpty) {
    const here = open.pop();
    for (const next of here.next) {
      const reached = meters.get(here.key) + apart(here.point, next.point);
      if (reached >= (meters.get(next.key) ?? Number.POSITIVE_INFINITY)) continue;
      meters.set(next.key, reached);
      before.set(next.key, here);
      open.push(reached, next);
    }
  }
  return { reached: nodes.filter(({ key }) => meters.has(key)), before };
}

export function stretchesTo(targets, { reached, before }) {
  const stretches = new Map();
  const cutOff = [];
  for (const target of targets) {
    const end = reached.reduce((best, node) => (apart(node.point, target.spot) < apart(best.point, target.spot) ? node : best));
    if (apart(end.point, target.spot) > DOORSTEP) cutOff.push(target.name);
    for (let node = end; before.has(node.key) && !stretches.has(node.key); node = before.get(node.key)) stretches.set(node.key, { from: before.get(node.key).point, to: node.point });
  }
  return { stretches: [...stretches.values()], cutOff };
}
