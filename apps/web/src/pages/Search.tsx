import { useMemo, useState } from 'react';
import { parseProgressionQuery, type SearchFilters } from '@kinor/core';
import { chordToString } from '@kinor/theory';
import { PageHead, SearchBox } from '../components/Shell';
import { SongList } from '../components/ui';
import { useApp } from '../lib/store';
import { useDocumentTitle, navigate } from '../lib/router';
import { usePrefs } from '../lib/prefs';

const WHY: Record<string, string> = {
  title: 'Title', artist: 'Artist', lyrics: 'Lyrics', chords: 'Uses these chords', progression: 'Same progression', category: 'Category', alt: 'Other spelling',
};

export function SearchPage({ query }: { query: string }) {
  const { index, catalog } = useApp();
  const prefs = usePrefs();
  const [f, setF] = useState<SearchFilters>({});
  useDocumentTitle(query ? `Search: ${query}` : 'Search');
  const hits = useMemo(() => (index && query ? index.search(query, f, 60) : []), [index, query, f]);
  const prog = useMemo(() => parseProgressionQuery(query), [query]);

  return (
    <div className="wrap page">
      <PageHead
        title={query ? <>Results for “{query}”</> : 'Search'}
        sub={prog
          ? <>Looking for songs that use <b className="nowrap">{prog.map((c) => chordToString(c, { unicode: prefs.unicode })).join(' – ')}</b> in any key.</>
          : 'Search by title in English or Hebrew, transliteration, artist, a line of lyrics, or a chord progression.'}
      />
      <div className="stack" style={{ marginBottom: 18 }}>
        <SearchBox initial={query} autoFocus={!query} />
        <div className="row">
          <select aria-label="Category" value={f.category ?? ''} onChange={(e) => setF({ ...f, category: e.target.value || undefined })} style={{ width: 'auto' }}>
            <option value="">All categories</option>
            {catalog!.categories.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}
          </select>
          <select aria-label="Difficulty" value={f.difficulty ?? ''} onChange={(e) => setF({ ...f, difficulty: (e.target.value || undefined) as SearchFilters['difficulty'] })} style={{ width: 'auto' }}>
            <option value="">Any difficulty</option><option>Beginner</option><option>Intermediate</option><option>Advanced</option>
          </select>
          <label className="check"><input type="checkbox" checked={!!f.playableOnly} onChange={(e) => setF({ ...f, playableOnly: e.target.checked || undefined })} />Only songs with chords</label>
        </div>
      </div>
      {query && (
        <SongList
          songs={hits.map((h) => h.song)}
          extra={(s) => {
            const h = hits.find((x) => x.song.id === s.id);
            return h ? <span className="badge" title="Why this matched">{WHY[h.matched] ?? h.matched}</span> : null;
          }}
          empty={
            <>
              <p>No songs match “{query}”.</p>
              <button className="btn" onClick={() => navigate('community')}>Request this song</button>
            </>
          }
        />
      )}
      {!query && (
        <div className="panel stack">
          <h3>Try</h3>
          <div className="chips">
            {['Shalom Aleichem', 'שלום עליכם', 'Tumbalalaika', 'Carlebach', 'Am Dm E7', 'kumzitz', 'Ishay Ribo'].map((x) => (
              <button key={x} className="chip" onClick={() => navigate('search', undefined, { q: x })} dir="auto">{x}</button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
