/** Formats and inks of the sign-up poster, shared by its page (server) and the poster (client). */
export const posterFormats = ["a4", "a5", "cards"] as const;
export type PosterFormat = (typeof posterFormats)[number];
export const posterInks = ["color", "bw"] as const;
export type PosterInk = (typeof posterInks)[number];
