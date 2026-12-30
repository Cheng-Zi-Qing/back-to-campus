export function textBefore(git, file) {
  const earlier = git("merge-base", "--all", "HEAD", "MERGE_HEAD").split("\n").filter(Boolean);
  return earlier.length > 1 ? git("show", `${earlier[0]}:${file}`) : git("show", `:1:${file}`);
}
