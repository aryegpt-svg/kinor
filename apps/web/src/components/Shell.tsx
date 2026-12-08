/** Header (brand, search with suggestions, navigation), mobile tab bar and footer. */
import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react';
import { suggest, type Suggestion } from '@kinor/core';
import { Icon, Logo } from './icons';
import { Link, Menu } from './ui';
import { ACADEMY_ROUTES, navigate, useRoute, type RouteName } from '../lib/router';
import { useApp } from '../lib/store';
import { SITE } from '../lib/env';

export function SearchBox({ big, autoFocus, initial = '' }: { big?: boolean; autoFocus?: boolean; initial?: string }) {
  const { index, catalog } = useApp();
  const [q, setQ] = useState(initial);
  const [open, setOpen] = useState(false);
  const [sel, setSel] = useState(-1);
  const id = useId();
  const box = useRef<HTMLDivElement>(null);
  const items: Suggestion[] = useMemo(() => (index && catalog && q.trim() ? suggest(index, catalog.artists, catalog.categories, q, 8) : []), [index, catalog, q]);

  useEffect(() => { setQ(initial); }, [initial]);
  useEffect(() => {
    const close = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  const go = (s?: Suggestion) => {
    setOpen(false);
    if (s) {
      setQ('');
      navigate(s.kind === 'song' ? 'song' : s.kind === 'artist' ? 'artist' : 'category', s.slug);
    } else if (q.trim()) {
      navigate('search', undefined, { q: q.trim() });
    }
  };

  return (
    <div className={'searchbox' + (big ? ' bigsearch' : '')} ref={box}>
      <Icon name="search" />
      <input
        type="search"
        role="combobox"
        aria-expanded={open && items.length > 0}
        aria-controls={id}
        aria-autocomplete="list"
        aria-label="Search songs, artists, lyrics or chords"
        placeholder={big ? 'Song, artist, lyric, or chords like Am Dm E7' : 'Search songs, artists, chords'}
        value={q}
        autoFocus={autoFocus}
        onChange={(e) => { setQ(e.target.value); setOpen(true); setSel(-1); }}
        onFocus={() => setOpen(true)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') { e.preventDefault(); setSel((s) => Math.min(items.length - 1, s + 1)); }
          else if (e.key === 'ArrowUp') { e.preventDefault(); setSel((s) => Math.max(-1, s - 1)); }
          else if (e.key === 'Enter') { e.preventDefault(); go(sel >= 0 ? items[sel] : undefined); }
          else if (e.key === 'Escape') setOpen(false);
        }}
      />
      {open && items.length > 0 && (
        <div className="suggest" id={id} role="listbox">
          {items.map((s, i) => (
            <button key={s.kind + s.slug} role="option" aria-selected={i === sel} onMouseEnter={() => setSel(i)} onClick={() => go(s)}>
              <span className="kind">{s.kind === 'song' ? 'Song' : s.kind === 'artist' ? 'Artist' : 'Category'}</span>
              <span>{s.label}</span>
              {s.sublabel && <span className="sub">{s.sublabel}</span>}
            </button>
          ))}
          <button onClick={() => go()} aria-selected={false} role="option">
            <span className="kind">All</span><span>Search for “{q}”</span>
          </button>
        </div>
      )}
    </div>
  );
}

const NAV: { to: RouteName; label: string; opt?: boolean }[] = [
  { to: 'browse', label: 'Browse' },
  { to: 'academy', label: 'Academy' },
  { to: 'chords', label: 'Chords' },
  { to: 'strumming', label: 'Strumming', opt: true },
  { to: 'tools', label: 'Tuner', opt: true },
  { to: 'library', label: 'My library' },
  { to: 'community', label: 'Community', opt: true },
];

export function Header() {
  const route = useRoute();
  const { user, api } = useApp();
  const active = (to: RouteName) => route.name === to || (to === 'browse' && (route.name === 'category' || route.name === 'artist')) || (to === 'library' && route.name === 'songbook') || (to === 'academy' && ACADEMY_ROUTES.includes(route.name));
  return (
    <header className="top">
      <div className="wrap">
        <Link to="home" className="brand" aria-label="Kinor home"><Logo /><b>Kinor</b><span>כינור</span></Link>
        <SearchBox initial={route.name === 'search' ? route.query.get('q') ?? '' : ''} />
        <nav className="nav" aria-label="Main">
          {NAV.map((n) => <Link key={n.to} to={n.to} className={n.opt ? 'opt' : undefined} aria-current={active(n.to) ? 'page' : undefined}>{n.label}</Link>)}
          <div className="nav-more">
            <Menu label="More" items={[
              { label: 'Daily practice', icon: 'clock', onClick: () => navigate('practice') },
              { label: 'Chord trainer', icon: 'grid', onClick: () => navigate('trainer') },
              { label: 'Get the app', icon: 'download', onClick: () => navigate('app') },
              { label: 'Strumming patterns', icon: 'hand', onClick: () => navigate('strumming') },
              { label: 'Tuner & metronome', icon: 'tune', onClick: () => navigate('tools') },
              { label: 'Community', icon: 'users', onClick: () => navigate('community') },
              { label: 'Content & copyright', icon: 'shield', onClick: () => navigate('about') },
            ]} />
          </div>
          {(user?.role === 'reviewer' || user?.role === 'admin') && <Link to="review" aria-current={route.name === 'review' ? 'page' : undefined}>Review</Link>}
          <Link to="account" aria-current={route.name === 'account' ? 'page' : undefined}>{api.mode === 'server' && !user ? 'Sign in' : 'Account'}</Link>
        </nav>
      </div>
    </header>
  );
}

export function TabBar() {
  const route = useRoute();
  const tab = (to: RouteName, label: string, icon: Parameters<typeof Icon>[0]['name'], match: RouteName[]) => (
    <Link to={to} aria-current={match.includes(route.name) ? 'page' : undefined}><Icon name={icon} />{label}</Link>
  );
  return (
    <nav className="tabbar" aria-label="Main">
      {tab('home', 'Home', 'home', ['home'])}
      {tab('browse', 'Browse', 'list', ['browse', 'category', 'artist', 'search'])}
      {tab('academy', 'Academy', 'cap', [...ACADEMY_ROUTES, 'tools', 'chords', 'strumming'])}
      {tab('library', 'Library', 'book', ['library', 'songbook', 'new', 'edit'])}
      {tab('account', 'More', 'dots', ['account', 'community', 'review', 'about'])}
    </nav>
  );
}

export function Footer() {
  const { api } = useApp();
  return (
    <footer className="foot">
      <div className="wrap row between">
        <span>Kinor · chords for Jewish music{api.mode === 'local' ? (SITE ? ' · your library stays on this device' : ' · device-only preview') : ''}</span>
        <span className="row">
          <Link to="about">Content & copyright</Link>
          <Link to="community">Request a song</Link>
          <Link to="chords">Chord dictionary</Link>
          <Link to="academy">Guitar Academy</Link>
          <Link to="app">Get the app</Link>
        </span>
      </div>
    </footer>
  );
}

export function PageHead({ title, sub, actions }: { title: ReactNode; sub?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="row between" style={{ alignItems: 'flex-end', marginBottom: 20 }}>
      <div className="stack" style={{ gap: 6 }}>
        <h1>{title}</h1>
        {sub && <p className="muted" style={{ maxWidth: '62ch' }}>{sub}</p>}
      </div>
      {actions && <div className="row">{actions}</div>}
    </div>
  );
}
