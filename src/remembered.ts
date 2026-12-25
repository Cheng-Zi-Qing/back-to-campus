export function remembered<Key extends object, Rest extends readonly unknown[], Result>(plan: (key: Key, ...rest: Rest) => Result): (key: Key, ...rest: Rest) => Result {
  const known = new WeakMap<Key, Readonly<{ rest: Rest; result: Result }>>();
  return (key, ...rest) => {
    const found = known.get(key);
    if (found !== undefined && found.rest.every((value, index) => value === rest[index])) return found.result;
    const result = plan(key, ...rest);
    known.set(key, { rest, result });
    return result;
  };
}
