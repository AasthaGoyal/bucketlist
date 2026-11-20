/** Static Wikimedia Commons photos (paths like "a/ae/File.jpg") → thumbnail URLs. Pure; safe on client & server. */
export type CommonsPhoto = { url: string; page: string; credit: string };

export function commonsPhoto(img: string | undefined | null, width: 500 | 960 | 1280 | 1920 = 1280): CommonsPhoto | null {
  if (!img) return null;
  const file = img.split("/").pop()!;
  return {
    url: `https://thumb.wikimedia.org/wikipedia/commons/thumb/${img}/${width}px-${file}`,
    page: `https://commons.wikimedia.org/wiki/File:${file}`,
    credit: "Photo: Wikimedia Commons",
  };
}
