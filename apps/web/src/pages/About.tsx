import { PageHead } from '../components/Shell';
import { Link } from '../components/ui';
import { StatusGuide } from './Community';
import { useDocumentTitle } from '../lib/router';

export function AboutPage() {
  useDocumentTitle('Content & copyright');
  return (
    <div className="wrap page narrow stack lg">
      <PageHead title="Content & copyright" sub="How Kinor decides what it can show, and how sure we are about each chart." />
      <section className="stack">
        <h2>How sure is each chart?</h2>
        <StatusGuide />
        <p className="muted">The charts that come with Kinor are our own harmonisations of public-domain melodies. None has been checked against a reference recording yet, so each is marked <b>Unverified</b> until a reviewer does that.</p>
      </section>
      <section className="stack">
        <h2>Lyrics</h2>
        <p className="muted">We show lyrics only when they are in the public domain, when we hold a licence, or when the person who sent them confirms they have the right to share them. Otherwise we show the chords alone. We don't copy lyrics or chord charts from other websites or books.</p>
      </section>
      <section className="stack">
        <h2>Songs under copyright</h2>
        <p className="muted">Contemporary songs are listed so people can find and request them, but their charts stay hidden until a licence is in place or a community arrangement has been reviewed. A chord chart of a copyrighted song can itself need permission from the music publisher.</p>
      </section>
      <section className="stack">
        <h2>Sound</h2>
        <p className="muted">Every sound in Kinor (chords, strums, metronome, reference notes) is synthesised in your browser. We don't stream recordings. Links to official recordings would only come through licensed partners.</p>
      </section>
      <section className="stack">
        <h2>Something wrong?</h2>
        <p className="muted">Use <i>Report</i> or <i>Suggest a correction</i> on any song. Rights holders can report a song with “Copyright concern” and it is reviewed first.</p>
        <p><Link to="community" className="btn">Community</Link></p>
      </section>
    </div>
  );
}

export function NotFoundPage() {
  useDocumentTitle('Not found');
  return (
    <div className="wrap page narrow stack">
      <h1>Page not found</h1>
      <p className="muted">That page doesn't exist. Try searching for a song.</p>
      <p><Link to="home" className="btn primary">Home</Link></p>
    </div>
  );
}
