/** Album covers, artist pictures and swipeable shelves. */
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { artistArt, songArt, type SongSummary } from '@kinor/core';
import { Link } from './ui';
import { Icon } from './icons';
import type { RouteName } from '../lib/router';

/** Pages shown inside another site's frame (the Claude preview) cannot embed other sites' players. */
export const FRAMED = (() => { try { return window.self !== window.top; } catch { return true; } })();

// A designed cover for songs without artwork: a deep tone picked from the title, the title set in the
// book's serif, and the first letter large behind it.
const TONES: [string, string][] = [
  ['#2f4a46', '#16302c'], ['#5a2a2f', '#331519'], ['#2e3757', '#171d33'], ['#4b4422', '#2a2611'],
  ['#4a2f4d', '#28182a'], ['#6a4a1f', '#3b280f'], ['#2a4a5c', '#122836'], ['#3f3f3a', '#1e1e1b'],
];
function hash(s: string) { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; }

export function DesignedCover({ seed, title, sub, he }: { seed: string; title: string; sub?: string; he?: string }) {
  const [a, b] = TONES[hash(seed) % TONES.length];
  const letter = (he || title).trim().charAt(0);
  return (
    <div className="dcover" style={{ background: `radial-gradient(120% 90% at 20% 10%, ${a}, ${b})` }} aria-hidden>
      <span className="dl" dir="auto">{letter}</span>
      <span className="dt">{title}</span>
      {sub && <span className="ds">{sub}</span>}
    </div>
  );
}

/** A song's cover: Spotify artwork where we have a confident match, otherwise a designed cover. */
export function Cover({ song, large, className }: { song: Pick<SongSummary, 'slug' | 'title' | 'titleHebrew' | 'artists'>; large?: boolean; className?: string }) {
  const art = songArt(song.slug);
  const [failed, setFailed] = useState(false);
  const artist = song.artists.map((a) => a.name).join(', ');
  return (
    <div className={'cover' + (className ? ' ' + className : '')}>
      {art && !failed
        ? <img src={large ? art.image : art.thumb} alt="" loading="lazy" decoding="async" onError={() => setFailed(true)} />
        : <DesignedCover seed={song.slug} title={song.title} sub={artist} he={song.titleHebrew} />}
    </div>
  );
}

/** True once the cover image has loaded (used to show a blurred backdrop only when there is one). */
export function useArtLoaded(src?: string) {
  const [ok, setOk] = useState(false);
  useEffect(() => {
    setOk(false);
    if (!src) return;
    const img = new Image();
    img.onload = () => setOk(true);
    img.src = src;
    return () => { img.onload = null; };
  }, [src]);
  return ok;
}

export function Backdrop({ src }: { src?: string }) {
  const ok = useArtLoaded(src);
  return ok ? <div className="backdrop" aria-hidden><img src={src} alt="" /></div> : null;
}

export function ArtistAvatar({ slug, name, covers = [] }: { slug: string; name: string; covers?: SongSummary[] }) {
  const art = artistArt(slug);
  const [failed, setFailed] = useState(false);
  if (art && !failed) return <div className="avatar"><img src={art.thumb} alt="" loading="lazy" onError={() => setFailed(true)} /></div>;
  const withArt = covers.filter((s) => songArt(s.slug)).slice(0, 4);
  if (withArt.length >= 4 && !failed) {
    return <div className="avatar mosaic">{withArt.map((s) => <img key={s.slug} src={songArt(s.slug)!.thumb} alt="" loading="lazy" onError={() => setFailed(true)} />)}</div>;
  }
  const initials = name.split(/\s+/).filter((w) => /\w/.test(w)).slice(0, 2).map((w) => w[0]).join('');
  const [a, b] = TONES[hash(slug) % TONES.length];
  return <div className="avatar initials" style={{ background: `radial-gradient(120% 100% at 30% 20%, ${a}, ${b})` }} aria-hidden>{initials}</div>;
}

export function CoverCard({ song, note }: { song: SongSummary; note?: ReactNode }) {
  return (
    <Link to="song" param={song.slug} className="ccard">
      <Cover song={song} />
      <span className="ct">{song.title}</span>
      <span className="ca">{note ?? (song.artists.map((a) => a.name).join(', ') || 'Unknown artist')}</span>
    </Link>
  );
}

export function ArtistCard({ slug, name, count, covers }: { slug: string; name: string; count: number; covers: SongSummary[] }) {
  return (
    <Link to="artist" param={slug} className="acard">
      <ArtistAvatar slug={slug} name={name} covers={covers} />
      <span className="ct">{name}</span>
      <span className="ca">{count} song{count === 1 ? '' : 's'}</span>
    </Link>
  );
}

/** A row that scrolls sideways, one card at a time, with buttons and arrow keys. */
export function Shelf({ title, link, children, wide }: { title: ReactNode; link?: { to: RouteName; param?: string; label: string }; children: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const [edge, setEdge] = useState({ start: true, end: false });
  const update = () => {
    const el = ref.current;
    if (!el) return;
    setEdge({ start: el.scrollLeft < 8, end: el.scrollLeft + el.clientWidth > el.scrollWidth - 8 });
  };
  useEffect(() => {
    update();
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const go = (dir: 1 | -1) => ref.current?.scrollBy({ left: dir * ref.current.clientWidth * 0.85, behavior: 'smooth' });
  return (
    <section className="shelf section-gap">
      <div className="sec-head">
        <h2>{title}</h2>
        <div className="row tight">
          {link && <Link to={link.to} param={link.param} className="small">{link.label}</Link>}
          <button className="icon-btn sm" onClick={() => go(-1)} disabled={edge.start} aria-label="Scroll back"><Icon name="left" /></button>
          <button className="icon-btn sm" onClick={() => go(1)} disabled={edge.end} aria-label="Scroll on"><Icon name="right" /></button>
        </div>
      </div>
      <div className={'shelf-row' + (wide ? ' wide' : '')} ref={ref} onScroll={update} tabIndex={0}
        onKeyDown={(e) => { if (e.key === 'ArrowRight') { e.preventDefault(); go(1); } if (e.key === 'ArrowLeft') { e.preventDefault(); go(-1); } }}>
        {children}
      </div>
    </section>
  );
}

/** "Listen on Spotify", and where the page may embed other sites, Spotify's own player. */
export function SpotifyListen({ slug }: { slug: string }) {
  const art = songArt(slug);
  const [open, setOpen] = useState(false);
  if (!art) return null;
  return (
    <div className="spotify no-print">
      <div className="row tight">
        <a className="btn sm spotify-btn" href={art.url} target="_blank" rel="noopener noreferrer"><Icon name="external" />Listen on Spotify</a>
        {!FRAMED && <button className="btn sm ghost" aria-expanded={open} onClick={() => setOpen((o) => !o)}><Icon name={open ? 'x' : 'play'} />{open ? 'Hide player' : 'Play here'}</button>}
        <span className="tiny faint">Recording: “{art.title}”. Cover art from Spotify.</span>
      </div>
      {open && <iframe title={`Spotify player: ${art.title}`} src={art.embed} width="100%" height="152" loading="lazy" allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture" style={{ border: 0, borderRadius: 12, marginTop: 10 }} />}
    </div>
  );
}

export function ArtistSpotify({ slug }: { slug: string }) {
  const art = artistArt(slug);
  if (!art) return null;
  return <a className="btn sm spotify-btn" href={art.url} target="_blank" rel="noopener noreferrer"><Icon name="external" />Spotify</a>;
}
