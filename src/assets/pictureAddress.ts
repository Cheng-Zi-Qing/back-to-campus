const IS_PACKED = import.meta.env["VITE_MAP_VERSION"] !== undefined;

export const pictureAddress = (photo: `${string}.jpg` | `${string}.png`, isPacked = IS_PACKED): string => (isPacked ? photo.replace(/\.(?:jpg|png)$/, ".webp") : photo);
