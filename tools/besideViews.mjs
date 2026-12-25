const PICTURE = /\.(png|jpe?g|webp)$/i;

export const photoName = ({ name }) => name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

export function besidePairs(views, { placeId, files }) {
  return views.filter(({ place }) => place === placeId).map((view) => {
    const name = photoName(view);
    return { view, name, photo: files.find((file) => PICTURE.test(file) && file.replace(PICTURE, "") === name) };
  });
}
