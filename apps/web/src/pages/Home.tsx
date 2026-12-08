import { useMemo } from 'react';
import { type SongSummary } from '@kinor/core';
import { chordToString, parseChord, standardVoicing } from '@kinor/theory';
import { SearchBox } from '../components/Shell';
import { ChordDiagram } from '../components/ChordDiagram';
import { Link, SongList, StatusBadge, keyName } from '../components/ui';
import { Icon } from '../components/icons';
import { useApp } from '../lib/store';
import { usePrefs } from '../lib/prefs';
import { useDocumentTitle } from '../lib/router';

const QUICK = ['kumzitz', 'more-versions', 'niggunim', 'yiddish'];

function Featured({ song }: { song: SongSummary }) {
  const prefs = usePrefs();
  const chords = (song.chords ?? []).slice(0, 4).map((s) => ({ s, c: parseChord(s) })).filter((x) => x.c);
  return (
    <div className="featured">
      <div className="fhead">
        <div>
          <span className="small muted">Play tonight</span><br />
          <b>{song.title}</b> {song.titleHebrew && <span className="he muted" dir="rtl">{song.titleHebrew}</span>}
        </div>
        {song.status && <StatusBadge status={song.status} compact />}
      </div>
      <div className="diagrams">
        {chords.map(({ s, c }) => {
          const v = standardVoicing(c!);
          return v ? <ChordDiagram key={s} voicing={v} chord={c!} name={chordToString(c!, { unicode: prefs.unicode })} leftHanded={prefs.leftHanded} width={120} /> : null;
        })}
      </div>
      {song.firstLine && <p className="line he" dir="auto">{song.firstLine}</p>}
      <div className="row">
        <Link to="play" param={song.slug} className="btn primary"><Icon name="play" filled />Play along</Link>
        <Link to="song" param={song.slug} className="btn">Chords & capo</Link>
        <span className="small muted">Key {keyName(song.key, prefs.unicode)}{song.difficulty ? ` · ${song.difficulty}` : ''}</span>
      </div>
    </div>
  );
}

export function HomePage() {
  const { catalog, lib, songById, user, api } = useApp();
  useDocumentTitle(undefined);
  const playable = useMemo(() => catalog!.songs.filter((s) => s.arrangementCount > 0 && !s.catalogOnly), [catalog]);
  const waiting = useMemo(() => catalog!.songs.filter((s) => s.catalogOnly || !s.arrangementCount), [catalog]);
  // A different featured song each day.
  const featured = useMemo(() => {
    const day = Math.floor(Date.now() / 86_400_000);
    return playable[day % Math.max(1, playable.length)];
  }, [playable]);
  const recent = (lib?.library.recent ?? []).map((r) => songById(r.songId)).filter((s): s is SongSummary => !!s).slice(0, 5);
  const cats = catalog!.categories;
  // Artists with the most songs first.
  const artists = useMemo(() => {
    const count = (id: string) => catalog!.songs.filter((s) => s.artists.some((x) => x.id === id)).length;
    return [...catalog!.artists].sort((a, b) => count(b.id) - count(a.id) || a.name.localeCompare(b.name)).slice(0, 12);
  }, [catalog]);

  return (
    <div className="wrap page" style={{ paddingTop: 0 }}>
      <section className="hero">
        <div>
          <h1>Kumzitz Book&nbsp;1, ready to play</h1>
          <p className="lede">All {catalog!.songs.length} songs from Josh Davidovici’s Kumzitz Book 1. Change the key, find the best capo, make hard chords easy, and play along hands-free.</p>
          <SearchBox big />
          <div className="chips" style={{ marginTop: 16 }}>
            {QUICK.map((slug) => {
              const c = cats.find((x) => x.slug === slug);
              return c ? <Link key={slug} to="category" param={slug} className="chip">{c.name}</Link> : null;
            })}
          </div>
        </div>
        {featured && <Featured song={featured} />}
      </section>

      {recent.length > 0 && (
        <section className="section-gap">
          <div className="sec-head"><h2>Continue playing</h2><Link to="library">Library</Link></div>
          <SongList songs={recent} />
        </section>
      )}

      <section className="section-gap">
        <div className="sec-head">
          <h2>From the book</h2>
          <Link to="browse">All {catalog!.songs.length} songs</Link>
        </div>
        <SongList songs={playable.slice(0, 8)} />
      </section>

      <section className="section-gap">
        <div className="sec-head"><h2>Categories</h2></div>
        <div className="tiles">
          {cats.map((c) => {
            const n = catalog!.songs.filter((s) => s.categories.includes(c.slug)).length;
            return (
              <Link key={c.slug} to="category" param={c.slug} className="tile">
                <b>{c.name}</b>
                {c.nameHebrew && <span className="he" dir="rtl">{c.nameHebrew}</span>}
                <small>{n} song{n === 1 ? '' : 's'}</small>
              </Link>
            );
          })}
        </div>
      </section>

      <section className="section-gap">
        <div className="sec-head"><h2>Artists</h2><Link to="browse">Browse all</Link></div>
        <div className="tiles">
          {artists.map((a) => {
            const n = catalog!.songs.filter((s) => s.artists.some((x) => x.id === a.id)).length;
            return (
              <Link key={a.id} to="artist" param={a.slug} className="tile">
                <b>{a.name}</b>
                {a.nameHebrew && <span className="he" dir="rtl">{a.nameHebrew}</span>}
                <small>{n} song{n === 1 ? '' : 's'}</small>
              </Link>
            );
          })}
        </div>
      </section>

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
    </div>
  );
}
