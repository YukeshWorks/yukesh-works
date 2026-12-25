const files = import.meta.glob<string>("../assets/art/covers/*.webp", { eager: true, query: "?url", import: "default" });

/** Cover art by file name, e.g. cover("snake"). */
export const cover = (name: string): string => files[`../assets/art/covers/${name}.webp`] ?? "";
