import { useMemo } from 'react';
import { SHABBOS_SONGS, songArt, type SongSummary } from '@kinor/core';
import { chordToString, parseChord, standardVoicing } from '@kinor/theory';
import { SearchBox } from '../components/Shell';
import { ChordDiagram } from '../components/ChordDiagram';
import { Link, SongList, StatusBadge, keyName } from '../components/ui';
import { ArtistCard, Backdrop, Cover, CoverCard, Shelf, SpotifyListen } from '../components/Covers';
import { Icon } from '../components/icons';
import { useApp } from '../lib/store';
import { usePrefs } from '../lib/prefs';
import { useDocumentTitle } from '../lib/router';

const QUICK = ['kumzitz', 'more-versions', 'niggunim', 'yiddish'];

/** The day's song, large, with its cover and first chords. */
function Spotlight({ song }: { song: SongSummary }) {
  const prefs = usePrefs();
  const art = songArt(song.slug);
  const chords = (song.chords ?? []).slice(0, 4).map((s) => ({ s, c: parseChord(s) })).filter((x) => x.c);
  return (
    <section className="spotlight">
      <Backdrop src={art?.image} />
      <div className="wrap spot-in">
        <Link to="song" param={song.slug} className="spot-cover" aria-label={`Open ${song.title}`}><Cover song={song} large /></Link>
        <div className="spot-text">
          <span className="small spot-kicker">Play tonight</span>
          <h2 className="spot-title">{song.title} {song.titleHebrew && <span className="he" dir="rtl">{song.titleHebrew}</span>}</h2>
          <div className="spot-by">
            {song.artists.map((a, i) => <span key={a.id}>{i > 0 && ', '}<Link to="artist" param={a.slug}>{a.name}</Link></span>)}
            <span className="faint"> · Key {keyName(song.key, prefs.unicode)}{song.difficulty ? ` · ${song.difficulty}` : ''}</span>
            {song.status && <> <StatusBadge status={song.status} compact /></>}
          </div>
          <div className="diagrams">
            {chords.map(({ s, c }) => {
              const v = standardVoicing(c!);
              return v ? <ChordDiagram key={s} voicing={v} chord={c!} name={chordToString(c!, { unicode: prefs.unicode })} leftHanded={prefs.leftHanded} width={96} /> : null;
            })}
          </div>
          <div className="row">
            <Link to="play" param={song.slug} className="btn primary"><Icon name="play" filled />Play along</Link>
            <Link to="song" param={song.slug} className="btn">Chords & capo</Link>
            <Link to="learn" param={song.slug} className="btn ghost"><Icon name="cap" />Learn it</Link>
          </div>
          <SpotifyListen slug={song.slug} />
        </div>
      </div>
    </section>
  );
}

export function HomePage() {
  const { catalog, lib, songById, user, api } = useApp();
  useDocumentTitle(undefined);
  const songs = catalog!.songs;
  const playable = useMemo(() => songs.filter((s) => s.arrangementCount > 0 && !s.catalogOnly), [songs]);
  const waiting = useMemo(() => songs.filter((s) => s.catalogOnly || !s.arrangementCount), [songs]);
  const day = Math.floor(Date.now() / 86_400_000);
  // A different song each day, preferring ones with a cover.
  const featured = useMemo(() => {
    const pool = playable.filter((s) => songArt(s.slug));
    const list = pool.length ? pool : playable;
    return list[day % Math.max(1, list.length)];
  }, [playable, day]);
  // Twelve picks that rotate daily, so the shelf changes as you come back.
  const picks = useMemo(() => {
    const start = (day * 7) % Math.max(1, playable.length);
    return [...playable.slice(start), ...playable.slice(0, start)].filter((s) => s.id !== featured?.id).slice(0, 14);
  }, [playable, day, featured]);
  const recent = (lib?.library.recent ?? []).map((r) => songById(r.songId)).filter((s): s is SongSummary => !!s).slice(0, 12);
  const cats = catalog!.categories;
  const bySlug = (slugs: string[]) => slugs.map((sl) => songs.find((s) => s.slug === sl)).filter((s): s is SongSummary => !!s);
  const shabbos = bySlug([...SHABBOS_SONGS]);
  const easy = playable.filter((s) => s.difficulty === 'Beginner').slice(0, 16);
  const artists = useMemo(() => {
    const songsOf = (id: string) => songs.filter((s) => s.artists.some((x) => x.id === id));
    return catalog!.artists.map((a) => ({ a, list: songsOf(a.id) })).filter((x) => x.list.length)
      .sort((x, y) => y.list.length - x.list.length || x.a.name.localeCompare(y.a.name));
  }, [catalog, songs]);
  const shelfFor = (slug: string) => songs.filter((s) => s.categories.includes(slug));

  return (
    <div className="home">
      <section className="wrap home-top">
        <h1>Kumzitz Book&nbsp;1, ready to play</h1>
        <p className="lede">All {songs.length} songs from Josh Davidovici’s Kumzitz Book 1. Change the key, find the best capo, make hard chords easy, and play along hands-free.</p>
        <SearchBox big />
        <div className="chips" style={{ marginTop: 14 }}>
          {QUICK.map((slug) => {
            const c = cats.find((x) => x.slug === slug);
            return c ? <Link key={slug} to="category" param={slug} className="chip">{c.name}</Link> : null;
          })}
        </div>
      </section>

      {featured && <Spotlight song={featured} />}

      <div className="wrap">
        {recent.length > 0 && (
          <Shelf title="Continue playing" link={{ to: 'library', label: 'Library' }}>
            {recent.map((s) => <CoverCard key={s.id} song={s} />)}
          </Shelf>
        )}

        <Shelf title="Today’s picks" link={{ to: 'browse', label: `All ${songs.length} songs` }}>
          {picks.map((s) => <CoverCard key={s.id} song={s} />)}
        </Shelf>

        <Shelf title="Artists" link={{ to: 'browse', label: 'Browse' }} wide>
          {artists.map(({ a, list }) => <ArtistCard key={a.id} slug={a.slug} name={a.name} count={list.length} covers={list} />)}
        </Shelf>

        {shabbos.length > 0 && (
          <Shelf title="For the Shabbos table">
            {shabbos.map((s) => <CoverCard key={s.id} song={s} />)}
          </Shelf>
        )}

        {easy.length > 0 && (
          <Shelf title="Easy to start with" link={{ to: 'learn', label: 'Learn a song' }}>
            {easy.map((s) => <CoverCard key={s.id} song={s} note={`${s.artists[0]?.name ?? ''}${s.shapes ? ` · ${s.shapes.length} chords` : ''}`} />)}
          </Shelf>
        )}

        {['niggunim', 'yiddish', 'more-versions'].map((slug) => {
          const c = cats.find((x) => x.slug === slug);
          const list = shelfFor(slug);
          return c && list.length ? (
            <Shelf key={slug} title={c.name} link={{ to: 'category', param: slug, label: `All ${list.length}` }}>
              {list.map((s) => <CoverCard key={s.id} song={s} />)}
            </Shelf>
          ) : null;
        })}

        {waiting.length > 0 && (
          <section className="section-gap">
            <div className="sec-head">
              <h2>Waiting for a chart</h2>
              <Link to="community">How songs get added</Link>
            </div>
            <p className="muted" style={{ marginBottom: 12, maxWidth: '70ch' }}>
              These songs are in the catalogue, but their lyrics and music are under copyright. We'll show chords once we have a licence or a reviewed community arrangement{api.mode === 'server' ? '. Ask for the ones you want' : ''}.
            </p>
            <SongList songs={waiting.slice(0, 10)} />
          </section>
        )}
        {!user && api.mode === 'server' && (
          <div className="note gold section-gap"><Icon name="heart" /><div><b>Make it yours.</b> <Link to="account">Create a free account</Link> to save favourites, build Shabbos and kumzitz songbooks, keep your own arrangements and send corrections.</div></div>
        )}
        <p className="tiny faint section-gap">Album artwork comes from Spotify and links to the recording there. Songs without a matching recording on Spotify get a designed cover.</p>
      </div>
    </div>
  );
}
