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
        <p className="muted">Every chart that comes with Kinor is from <b>Kumzitz Book 1</b> by Josh Davidovici. The pages were converted to chord charts, and each song names the page it came from. None has been checked against a recording yet, so each is marked <b>Unverified</b> until a reviewer does that.</p>
        <p className="muted">The book prints the chords you play and a capo suggestion, sometimes a range such as “Capo 0–5”. When it gives a range, Kinor uses the capo that gives the key printed in the book, so you see the chords exactly as printed. You can move the capo, change the key or simplify chords on any song.</p>
      </section>
      <section className="stack">
        <h2>Lyrics</h2>
        <p className="muted">The words appear as printed in Kumzitz Book 1. The book is © Josh Davidovici, and the words and melodies belong to their writers and publishers. Permission to publish them hasn't been confirmed yet, so this catalogue shouldn't be made public until it is.</p>
        <p className="muted">For songs that members add, we show lyrics only when the person confirms they have the right to share them. Otherwise we keep the chords alone. We don't copy lyrics or chord charts from websites.</p>
      </section>
      <section className="stack">
        <h2>Songs under copyright</h2>
        <p className="muted">Most of these songs are under copyright, and a chord chart of a copyrighted song can itself need permission from the music publisher. A rights holder can report any song with “Copyright concern”. Reviewers see those reports first and can take a chart down at once.</p>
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
