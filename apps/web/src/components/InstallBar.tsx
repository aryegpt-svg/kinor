/** A bar on every page that offers to install Kinor, until it is installed or dismissed. */
import { useState } from 'react';
import { Icon } from './icons';
import { Link } from './ui';
import { useApp } from '../lib/store';
import { SITE } from '../lib/env';
import { isAndroid, isInAppBrowser, isIOS, isStandalone, useInstallPrompt } from '../lib/install';
import { FRAMED } from './Covers';

const KEY = 'kinor:install-bar-hidden';
const HIDE_DAYS = 14;

function hiddenRecently() {
  try { const t = Number(localStorage.getItem(KEY)); return t > 0 && Date.now() - t < HIDE_DAYS * 864e5; } catch { return false; }
}

export function InstallBar() {
  const { api, toast } = useApp();
  const install = useInstallPrompt();
  const [hidden, setHidden] = useState(hiddenRecently);
  const hosted = (api.mode === 'server' || SITE) && !FRAMED;
  if (!hosted || hidden || isStandalone()) return null;

  const hide = () => { try { localStorage.setItem(KEY, String(Date.now())); } catch { /* storage blocked */ } setHidden(true); };

  let body: React.ReactNode;
  if (isInAppBrowser()) {
    body = <span>To install Kinor, open this page in {isIOS() ? 'Safari' : 'Chrome'}: use this app’s menu and choose <b>Open in browser</b>.</span>;
  } else if (install) {
    body = (
      <>
        <span>Install Kinor for its own icon, full screen and offline use.</span>
        <button className="btn sm primary" onClick={async () => { const r = await install(); toast(r === 'accepted' ? 'Kinor is installed' : 'Not installed'); }}><Icon name="download" />Install</button>
      </>
    );
  } else if (isIOS()) {
    body = <span>Add Kinor to your Home Screen: tap <ShareGlyph /> <b>Share</b>, then <b>Add to Home Screen</b>.</span>;
  } else if (isAndroid()) {
    body = <span>Install Kinor: open the browser menu <b>⋮</b> and tap <b>Install app</b> or <b>Add to Home screen</b>.</span>;
  } else {
    return null; // Desktop browsers without an install prompt: the Get the app page explains the options.
  }

  return (
    <div className="install-bar" role="region" aria-label="Install Kinor">
      <div className="wrap install-in">
        <img className="install-icon" src={(SITE ? './' : '/') + 'icon-192.png'} alt="" />
        <div className="install-text">{body} <Link to="app" className="small">More ways</Link></div>
        <button className="icon-btn sm" aria-label="Hide for now" onClick={hide}><Icon name="x" /></button>
      </div>
    </div>
  );
}

/** The iOS share symbol (a box with an arrow), so people can find it in Safari's toolbar. */
function ShareGlyph() {
  return (
    <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden style={{ verticalAlign: '-3px' }} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 3v12M8 7l4-4 4 4M6 11H5a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-8a1 1 0 0 0-1-1h-1" />
    </svg>
  );
}
