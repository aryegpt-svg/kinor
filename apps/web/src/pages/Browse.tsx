import { useMemo, useState } from 'react';
import { artistArt, songArt, type SongSummary } from '@kinor/core';
import { ArtistAvatar, ArtistCard, ArtistSpotify, Backdrop, CoverCard, Shelf } from '../components/Covers';
import { Icon } from '../components/icons';
import { PageHead } from '../components/Shell';
import { ErrorNote, Link, Loading, Note, SongList, keyName } from '../components/ui';
import { useApp, useAsync } from '../lib/store';
import { useDocumentTitle } from '../lib/router';
import { usePrefs } from '../lib/prefs';

interface Filters { category: string; artist: string; key: string; difficulty: string; language: string; playable: boolean; sort: 'title' | 'artist' | 'easiest' }
const NONE: Filters = { category: '', artist: '', key: '', difficulty: '', language: '', playable: false, sort: 'title' };
const DIFF_RANK = { Beginner: 0, Intermediate: 1, Advanced: 2 } as const;
const LANGS: [string, string][] = [['hebrew', 'Hebrew'], ['yiddish', 'Yiddish'], ['english', 'English'], ['aramaic', 'Aramaic'], ['ladino', 'Ladino'], ['instrumental', 'Instrumental / nigun']];

function apply(songs: SongSummary[], f: Filters): SongSummary[] {
  const out = songs.filter((s) =>
    (!f.category || s.categories.includes(f.category)) &&
    (!f.artist || s.artists.some((a) => a.id === f.artist)) &&
    (!f.key || s.key === f.key) &&
    (!f.difficulty || s.difficulty === f.difficulty) &&
    (!f.language || s.language === f.language) &&
    (!f.playable || (s.arrangementCount > 0 && !s.catalogOnly)),
  );
  const byTitle = (a: SongSummary, b: SongSummary) => a.title.localeCompare(b.title);
  if (f.sort === 'artist') return out.sort((a, b) => (a.artists[0]?.name ?? '').localeCompare(b.artists[0]?.name ?? '') || byTitle(a, b));
  if (f.sort === 'easiest') return out.sort((a, b) => (a.difficulty ? DIFF_RANK[a.difficulty] : 9) - (b.difficulty ? DIFF_RANK[b.difficulty] : 9) || byTitle(a, b));
  return out.sort(byTitle);
}

function FilterBar({ songs, f, set, fixed }: { songs: SongSummary[]; f: Filters; set: (f: Filters) => void; fixed?: 'category' | 'artist' }) {
  const { catalog } = useApp();
  const prefs = usePrefs();
  const keys = useMemo(() => [...new Set(songs.map((s) => s.key).filter((k): k is string => !!k))].sort(), [songs]);
  const active = JSON.stringify({ ...f, sort: 'title' }) !== JSON.stringify({ ...NONE, ...(fixed ? { [fixed]: f[fixed] } : {}) });
  return (
    <div className="stack" style={{ marginBottom: 18 }}>
      {fixed !== 'category' && (
        <div className="chips scroll" role="group" aria-label="Category">
          <button className="chip" aria-pressed={!f.category} onClick={() => set({ ...f, category: '' })}>All</button>
          {catalog!.categories.map((c) => (
            <button key={c.slug} className="chip" aria-pressed={f.category === c.slug} onClick={() => set({ ...f, category: f.category === c.slug ? '' : c.slug })}>{c.name}</button>
          ))}
        </div>
      )}
      <details className="filters" open={wideScreen() && fixed !== 'artist'}>
      <summary className="btn sm ghost"><Icon name="settings" />Filter and sort{active ? ' · on' : ''}</summary>
      <div className="form-grid">
        {fixed !== 'artist' && (
          <label className="field"><span>Artist</span>
            <select value={f.artist} onChange={(e) => set({ ...f, artist: e.target.value })}>
              <option value="">Any artist</option>
              {catalog!.artists.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
            </select>
          </label>
        )}
        <label className="field"><span>Key</span>
          <select value={f.key} onChange={(e) => set({ ...f, key: e.target.value })}>
            <option value="">Any key</option>
            {keys.map((k) => <option key={k} value={k}>{keyName(k, prefs.unicode)}</option>)}
          </select>
        </label>
        <label className="field"><span>Difficulty</span>
          <select value={f.difficulty} onChange={(e) => set({ ...f, difficulty: e.target.value })}>
            <option value="">Any level</option>
            <option>Beginner</option><option>Intermediate</option><option>Advanced</option>
          </select>
        </label>
        <label className="field"><span>Language</span>
          <select value={f.language} onChange={(e) => set({ ...f, language: e.target.value })}>
            <option value="">Any language</option>
            {LANGS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </label>
        <label className="field"><span>Sort by</span>
          <select value={f.sort} onChange={(e) => set({ ...f, sort: e.target.value as Filters['sort'] })}>
            <option value="title">Title</option><option value="artist">Artist</option><option value="easiest">Easiest first</option>
          </select>
        </label>
      </div>
      <div className="row between">
        <label className="check"><input type="checkbox" checked={f.playable} onChange={(e) => set({ ...f, playable: e.target.checked })} />Only songs with chords</label>
        {active && <button className="btn sm ghost" onClick={() => set({ ...NONE, ...(fixed ? { [fixed]: f[fixed] } : {}) })}>Clear filters</button>}
      </div>
      </details>
    </div>
  );
}

const VIEW_KEY = 'kinor:browse-view';
const wideScreen = () => typeof window !== 'undefined' && window.matchMedia('(min-width: 760px)').matches;
function savedView(): 'grid' | 'list' {
  try { return localStorage.getItem(VIEW_KEY) === 'list' ? 'list' : 'grid'; } catch { return 'grid'; }
}

function Filtered({ songs, fixed, initial }: { songs: SongSummary[]; fixed?: 'category' | 'artist'; initial?: Partial<Filters> }) {
  const [f, set] = useState<Filters>({ ...NONE, ...initial });
  const [view, setView] = useState(savedView);
  const list = useMemo(() => apply(songs, f), [songs, f]);
  const choose = (v: 'grid' | 'list') => { setView(v); try { localStorage.setItem(VIEW_KEY, v); } catch { /* storage blocked */ } };
  return (
    <>
      <FilterBar songs={songs} f={f} set={set} fixed={fixed} />
      <div className="row between" style={{ marginBottom: 10 }}>
        <p className="small muted">{list.length} song{list.length === 1 ? '' : 's'}</p>
        <div className="seg" role="group" aria-label="View">
          <button aria-pressed={view === 'grid'} onClick={() => choose('grid')}><Icon name="grid" />Covers</button>
          <button aria-pressed={view === 'list'} onClick={() => choose('list')}><Icon name="list" />List</button>
        </div>
      </div>
      {view === 'grid'
        ? (list.length ? <div className="cover-grid">{list.map((s) => <CoverCard key={s.id} song={s} />)}</div> : <div className="empty">No songs match these filters.</div>)
        : <SongList songs={list} empty="No songs match these filters." />}
    </>
  );
}

function ArtistShelf() {
  const { catalog } = useApp();
  const artists = useMemo(() => catalog!.artists
    .map((a) => ({ a, list: catalog!.songs.filter((s) => s.artists.some((x) => x.id === a.id)) }))
    .filter((x) => x.list.length)
    .sort((x, y) => x.a.name.localeCompare(y.a.name)), [catalog]);
  return (
    <Shelf title={`Artists · ${artists.length}`} wide>
      {artists.map(({ a, list }) => <ArtistCard key={a.id} slug={a.slug} name={a.name} count={list.length} covers={list} />)}
    </Shelf>
  );
}

export function BrowsePage() {
  const { catalog } = useApp();
  useDocumentTitle('Browse');
  return (
    <div className="wrap page">
      <PageHead title="Browse songs" sub="Every song in Kinor. Filter by category, artist, key or how hard it is to play." />
      <ArtistShelf />
      <h2 style={{ margin: '8px 0 14px' }}>All songs</h2>
      <Filtered songs={catalog!.songs} />
    </div>
  );
}

export function CategoryPage({ slug }: { slug: string }) {
  const { catalog } = useApp();
  const cat = catalog!.categories.find((c) => c.slug === slug);
  useDocumentTitle(cat?.name);
  if (!cat) return <div className="wrap page"><ErrorNote error="That category doesn't exist." /></div>;
  const songs = catalog!.songs.filter((s) => s.categories.includes(slug));
  return (
    <div className="wrap page">
      <PageHead title={<>{cat.name} {cat.nameHebrew && <span className="he muted" dir="rtl" style={{ fontSize: '.6em' }}>{cat.nameHebrew}</span>}</>} sub={cat.description} actions={<Link to="browse" className="btn ghost">All categories</Link>} />
      <Filtered songs={songs} fixed="category" initial={{ category: slug }} />
    </div>
  );
}

export function ArtistPage({ slug }: { slug: string }) {
  const { api } = useApp();
  const { data, error, loading, reload } = useAsync(() => api.artist(slug), [api, slug]);
  useDocumentTitle(data?.artist.name);
  if (loading && !data) return <Loading />;
  if (error || !data) return <div className="wrap page"><ErrorNote error={error ?? 'Not found'} retry={reload} /></div>;
  const { artist, songs } = data;
  const lead = artistArt(artist.slug)?.image ?? songs.map((s) => songArt(s.slug)?.image).find(Boolean);
  const playable = songs.filter((s) => s.arrangementCount > 0 && !s.catalogOnly);
  return (
    <div className="artist-page">
      <section className="artist-hero">
        <Backdrop src={lead} />
        <div className="wrap artist-in">
          <ArtistAvatar slug={artist.slug} name={artist.name} covers={songs} />
          <div className="stack" style={{ gap: 8 }}>
            <span className="small spot-kicker">Artist</span>
            <h1>{artist.name} {artist.nameHebrew && <span className="he" dir="rtl" style={{ fontSize: '.6em' }}>{artist.nameHebrew}</span>}</h1>
            <p className="muted">{songs.length} song{songs.length === 1 ? '' : 's'} in the book{artist.description ? ` · ${artist.description}` : ''}</p>
            <div className="row tight">
              {playable[0] && <Link to="play" param={playable[0].slug} className="btn primary"><Icon name="play" filled />Play “{playable[0].title}”</Link>}
              <ArtistSpotify slug={artist.slug} />
            </div>
          </div>
        </div>
      </section>
      <div className="wrap page" style={{ paddingTop: 20 }}>
      {songs.every((s) => s.catalogOnly || !s.arrangementCount) && songs.length > 0 && (
        <div style={{ marginBottom: 16 }}>
          <Note>{artist.name}'s songs are under copyright. They will get chord charts once a licence is in place or a reviewed community arrangement is approved. <Link to="community">Request a song</Link>.</Note>
        </div>
      )}
      <Filtered songs={songs} fixed="artist" initial={{ artist: artist.id }} />
      </div>
    </div>
  );
}
