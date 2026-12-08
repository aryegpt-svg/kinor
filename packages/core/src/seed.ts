/**
 * Seed catalogue: the songs of Kumzitz Book 1 (see book.ts and docs/CONTENT_POLICY.md).
 * The server loads these into an empty database; the single-file preview reads them directly.
 */
import { buildBookCatalog } from './book.js';

const book = buildBookCatalog();

export const CATEGORIES = book.categories;
export const ARTISTS = book.artists;
export const SONGS = book.songs;
export const ARRANGEMENTS = book.arrangements;
