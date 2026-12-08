/**
 * Album artwork for songbook songs and artists, from Spotify.
 *
 * Only songs with a confident match (title and credited artist agree) have artwork. The picture
 * is always loaded from Spotify's image server and shown with a link back to Spotify, as Spotify
 * asks of apps that display its artwork. Everything else gets a designed cover in the app.
 */
import { ARTIST_SPOTIFY, SONG_SPOTIFY } from './covers-data.js';

export interface SpotifyArt {
  /** 640px artwork. */
  image: string;
  /** 300px artwork, for lists and grids. */
  thumb: string;
  /** The recording on Spotify. */
  url: string;
  /** Embeddable player for the recording. */
  embed: string;
  /** Title of the recording as Spotify lists it. */
  title: string;
}

const CDN = 'https://i.scdn.co/image/';
const small = (id: string) => id.replace(/^ab67616d0000b273/, 'ab67616d00001e02').replace(/^ab6761610000e5eb/, 'ab67616100005174');

export function songArt(slug: string): SpotifyArt | undefined {
  const s = SONG_SPOTIFY[slug];
  if (!s) return undefined;
  return {
    image: CDN + s.image,
    thumb: CDN + small(s.image),
    url: `https://open.spotify.com/track/${s.track}`,
    embed: `https://open.spotify.com/embed/track/${s.track}?utm_source=generator`,
    title: s.title,
  };
}

export function artistArt(slug: string): Omit<SpotifyArt, 'embed' | 'title'> | undefined {
  const a = ARTIST_SPOTIFY[slug];
  if (!a) return undefined;
  return { image: CDN + a.image, thumb: CDN + small(a.image), url: `https://open.spotify.com/artist/${a.id}` };
}

/** How many songbook songs have Spotify artwork. */
export const SONG_ART_COUNT = Object.keys(SONG_SPOTIFY).length;
