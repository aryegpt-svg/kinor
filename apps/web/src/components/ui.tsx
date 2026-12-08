/** Small shared building blocks. */
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { STATUS_DESCRIPTIONS, STATUS_LABELS, type ArrangementStatus, type SongSummary } from '@kinor/core';
import { Icon, type IconName } from './icons';
import { Cover } from './Covers';
import { href, onLinkClick, type RouteName } from '../lib/router';
import { useApp } from '../lib/store';
import { usePrefs } from '../lib/prefs';
import { parseChord, chordToString, parseKey, keyToString } from '@kinor/theory';

export function Link({ to, param, query, children, className, ...rest }: { to: RouteName; param?: string; query?: Record<string, string>; children: ReactNode; className?: string } & Omit<React.AnchorHTMLAttributes<HTMLAnchorElement>, 'href'>) {
  return <a href={href(to, param, query)} onClick={onLinkClick} className={className} {...rest}>{children}</a>;
}

const STATUS_ICON: Record<ArrangementStatus, IconName> = { verified: 'shield', community: 'users', pending: 'clock', unverified: 'info' };

export function StatusBadge({ status, compact }: { status: ArrangementStatus; compact?: boolean }) {
  return (
    <span className={`badge ${status}`} title={STATUS_DESCRIPTIONS[status]}>
      <Icon name={STATUS_ICON[status]} />
      {compact && status === 'community' ? 'Community' : STATUS_LABELS[status]}
    </span>
  );
}

export function Segmented<T extends string>({ value, options, onChange, label, className }: { value: T; options: { value: T; label: ReactNode; title?: string }[]; onChange: (v: T) => void; label: string; className?: string }) {
  return (
    <div className={'seg ' + (className ?? '')} role="group" aria-label={label}>
      {options.map((o) => (
        <button key={o.value} type="button" aria-pressed={o.value === value} title={o.title} onClick={() => onChange(o.value)}>{o.label}</button>
      ))}
    </div>
  );
}

export function Dialog({ title, onClose, children, footer, wide }: { title: ReactNode; onClose: () => void; children: ReactNode; footer?: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    const first = ref.current?.querySelector<HTMLElement>('input, select, textarea, button:not([data-close])');
    (first ?? ref.current)?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); onClose(); } };
    document.addEventListener('keydown', onKey, true);
    return () => { document.removeEventListener('keydown', onKey, true); prev?.focus?.(); };
  }, [onClose]);
  return (
    <div className="scrim" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className={'dialog' + (wide ? ' wide' : '')} role="dialog" aria-modal="true" aria-label={typeof title === 'string' ? title : undefined} ref={ref} tabIndex={-1}>
        <header>
          <h2>{title}</h2>
          <button className="icon-btn" data-close onClick={onClose} aria-label="Close"><Icon name="x" /></button>
        </header>
        {children}
        {footer && <footer>{footer}</footer>}
      </div>
    </div>
  );
}

export function Loading({ label = 'Loading' }: { label?: string }) {
  return <div className="loading" role="status" aria-label={label}><div className="spinner" /></div>;
}

export function ErrorNote({ error, retry }: { error: Error | string; retry?: () => void }) {
  return (
    <div className="note danger" role="alert">
      <Icon name="info" />
      <div className="row grow between">
        <span>{typeof error === 'string' ? error : error.message}</span>
        {retry && <button className="btn sm" onClick={retry}>Try again</button>}
      </div>
    </div>
  );
}

export function Note({ children, tone, icon = 'info' }: { children: ReactNode; tone?: 'gold' | 'danger'; icon?: IconName }) {
  return <div className={'note ' + (tone ?? '')}><Icon name={icon} /><div>{children}</div></div>;
}

export function Toasts() {
  const { toasts, dismissToast } = useApp();
  return (
    <div className="toasts" aria-live="polite">
      {toasts.map((t) => (
        <div className="toast" key={t.id}>
          <span>{t.text}</span>
          {t.action ? <button onClick={() => { t.action!.run(); dismissToast(t.id); }}>{t.action.label}</button> : null}
        </div>
      ))}
    </div>
  );
}

export function Stars({ value, count }: { value: number; count: number }) {
  if (!count) return <span className="faint small">No ratings yet</span>;
  return (
    <span className="row tight small" title={`${value.toFixed(1)} out of 5 from ${count} rating${count === 1 ? '' : 's'}`}>
      <span className="stars-row">{'★★★★★'.slice(0, Math.round(value))}<span className="faint">{'★★★★★'.slice(Math.round(value))}</span></span>
      <span className="muted">{value.toFixed(1)} ({count})</span>
    </span>
  );
}

/** Short key name: "B♭", "F♯m", "E freygish". */
export function keyName(key: string | undefined, unicode = true): string {
  if (!key) return '';
  const k = parseKey(key);
  return k ? keyToString(k, { unicode }) : key;
}

export function chordLabel(symbol: string, unicode: boolean): string {
  const c = parseChord(symbol);
  return c ? chordToString(c, { unicode }) : symbol;
}

export function SongRow({ song, extra }: { song: SongSummary; extra?: ReactNode }) {
  return <li><SongLink song={song} extra={extra} /></li>;
}

export function SongLink({ song, extra }: { song: SongSummary; extra?: ReactNode }) {
  const prefs = usePrefs();
  return (
      <Link to="song" param={song.slug} className="songrow">
        <Cover song={song} className="thumb" />
        <div>
          <div className="t">{song.title}{song.titleHebrew && <span className="he" dir="rtl">{song.titleHebrew}</span>}</div>
          <div className="a">{song.artists.map((a) => a.name).join(', ') || 'Unknown artist'}{song.firstLine ? <span className="faint"> · {song.firstLine}</span> : null}</div>
        </div>
        <div className="meta">
          {extra}
          {song.isPrivate && <span className="badge private">Private</span>}
          {song.catalogOnly || !song.arrangementCount ? (
            <span className="badge" title="We can't show chords for this song yet">No chart yet</span>
          ) : (
            <>
              {song.difficulty && <span className="badge diff">{song.difficulty}</span>}
              {song.key && <span className="keytag" title="Key">{keyName(song.key, prefs.unicode)}</span>}
            </>
          )}
        </div>
        {song.chords && song.chords.length > 0 && <div className="chords">{song.chords.slice(0, 8).map((c) => chordLabel(c, prefs.unicode)).join('  ')}</div>}
      </Link>
  );
}

export function SongList({ songs, empty, extra }: { songs: SongSummary[]; empty?: ReactNode; extra?: (s: SongSummary) => ReactNode }) {
  if (!songs.length) return <div className="empty">{empty ?? 'No songs here yet.'}</div>;
  return <ul className="songs">{songs.map((s) => <SongRow key={s.id} song={s} extra={extra?.(s)} />)}</ul>;
}

export function timeAgo(iso: string): string {
  const s = (Date.now() - new Date(iso).getTime()) / 1000;
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  if (s < 86400 * 30) return `${Math.floor(s / 86400)} d ago`;
  return new Date(iso).toLocaleDateString();
}

/** A button that opens a small list of actions. */
export function Menu({ label, icon = 'dots', items }: { label: string; icon?: IconName; items: ({ label: string; icon: IconName; onClick: () => void } | false | null | undefined)[] }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('mousedown', close); document.removeEventListener('keydown', esc); };
  }, [open]);
  return (
    <div className="menu" ref={ref}>
      <button type="button" className="btn ghost sm" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((o) => !o)}><Icon name={icon} />{label}</button>
      {open && (
        <div className="menu-list" role="menu">
          {items.filter((x): x is { label: string; icon: IconName; onClick: () => void } => !!x).map((it) => (
            <button key={it.label} role="menuitem" type="button" onClick={() => { setOpen(false); it.onClick(); }}><Icon name={it.icon} />{it.label}</button>
          ))}
        </div>
      )}
    </div>
  );
}
