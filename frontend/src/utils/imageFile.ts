/** HEIC / HEIF pictures (iPhone and iPad). The server converts them, so they are accepted like any other picture. */
const HEIF_NAME = /.(heic|heif)$/i;

/** True for any picture file. Some browsers send no type for .heic files, so the file name counts too. */
export const isImageFile = (file: File): boolean => file.type.startsWith("image/") || (!file.type && HEIF_NAME.test(file.name));
