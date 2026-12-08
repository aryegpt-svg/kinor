/** Get the app: install it to a phone or computer, or download the one-file version. */
import { useState } from 'react';
import { PageHead } from '../components/Shell';
import { Note } from '../components/ui';
import { Icon } from '../components/icons';
import { FRAMED } from '../components/Covers';
import { isIOS, isStandalone, useInstallPrompt } from '../lib/install';
import { useApp } from '../lib/store';
import { SITE } from '../lib/env';
import { useDocumentTitle } from '../lib/router';

export function GetAppPage() {
  const { api, toast, catalog } = useApp();
  useDocumentTitle('Get the app');
  const install = useInstallPrompt();
  const [busy, setBusy] = useState(false);
  const server = api.mode === 'server';
  const hosted = server || SITE;
  const standalone = isStandalone();

  return (
    <div className="wrap page narrow-page">
      <PageHead title="Get the Kinor app" sub="Keep every song, the tuner and Guitar Academy on your phone or computer, with its own icon, full screen, and working without a connection." />

      <section className="app-card">
        <div className="app-icon" aria-hidden><img src={ICON} alt="" /></div>
        <div className="stack" style={{ gap: 10 }}>
          <h2>Install on this device</h2>
          {standalone ? (
            <p className="muted"><Icon name="check" /> You’re using the installed app.</p>
          ) : !hosted ? (
            <p className="muted">Installing needs the Kinor website. This copy {FRAMED ? 'is a preview inside another page' : 'is the one-file version'}, which browsers can’t install. Open Kinor from its web address to install it.</p>
          ) : install ? (
            <>
              <p className="muted">Your browser can add Kinor to your home screen or apps list.</p>
              <div className="row"><button className="btn primary lg" disabled={busy} onClick={async () => { setBusy(true); const r = await install(); setBusy(false); toast(r === 'accepted' ? 'Kinor is installed' : 'Not installed'); }}><Icon name="download" />Install Kinor</button></div>
            </>
          ) : isIOS() ? (
            <ol className="steps">
              <li>Tap the <b>Share</b> button (Safari’s toolbar, or the address bar in Chrome).</li>
              <li>Choose <b>Add to Home Screen</b>.</li>
              <li>Tap <b>Add</b>. Kinor opens full screen from its icon.</li>
            </ol>
          ) : (
            <ol className="steps">
              <li><b>Android (Chrome):</b> open the ⋮ menu and choose <b>Install app</b> or <b>Add to Home screen</b>.</li>
              <li><b>Computer (Chrome or Edge):</b> click the install icon at the right of the address bar, or ⋮ → <b>Install Kinor</b>.</li>
              <li><b>iPhone or iPad:</b> open this page in Safari, tap <b>Share</b>, then <b>Add to Home Screen</b>.</li>
            </ol>
          )}
          {server && <p className="small muted">The installed app keeps the songs you’ve opened and your library for use offline, and stays signed in to your account.</p>}
          {SITE && <p className="small muted">The installed app works offline. Your library, songbooks and Academy progress are kept on this device.</p>}
        </div>
      </section>

      <section className="app-card">
        <div className="app-icon file" aria-hidden><Icon name="download" /></div>
        <div className="stack" style={{ gap: 10 }}>
          <h2>Download the one-file app</h2>
          <p className="muted">One HTML file with all {catalog!.songs.length} songs, the chord tools, the tuner’s reference notes and Guitar Academy. Open it in any browser, even with no internet. Your library and practice are kept in that browser. Album covers and Spotify links need a connection.</p>
          {hosted ? (
            <div className="row"><a className="btn lg" href={server ? '/download/kinor.html' : 'Kinor.html'} download="Kinor.html"><Icon name="download" />Download Kinor.html</a><span className="small muted">About 0.8 MB</span></div>
          ) : FRAMED ? (
            <Note>This preview can’t start downloads. Ask for the file <b>Kinor.html</b>, or open Kinor from its web address and download it there.</Note>
          ) : (
            <p className="small muted"><Icon name="check" /> You’re using it now. Keep this file to open Kinor any time.</p>
          )}
        </div>
      </section>

      <p className="small muted">{SITE ? 'Accounts, sharing and community requests need the full Kinor server.' : 'The microphone tuner and account sync need the website or the installed app.'} Phone app stores aren’t available yet.</p>
    </div>
  );
}

const ICON = 'data:image/svg+xml;utf8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="7" fill="#1b1a17"/><path d="M10 6c-2 6-2 14 1 20h10c3-6 3-14 1-20" fill="none" stroke="#d0a94e" stroke-width="2.2" stroke-linecap="round"/><path d="M9 9h14M13 9v15M16 9v15M19 9v15" stroke="#d0a94e" stroke-width="1.4"/></svg>');
