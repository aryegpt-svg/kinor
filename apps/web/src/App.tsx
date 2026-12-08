import { GetAppPage } from './pages/GetApp';
import { useEffect } from 'react';
import { AppProvider, useApp } from './lib/store';
import { useRoute } from './lib/router';
import { Footer, Header, TabBar } from './components/Shell';
import { InstallBar } from './components/InstallBar';
import { ErrorNote, Loading, Toasts } from './components/ui';
import { HomePage } from './pages/Home';
import { BrowsePage, CategoryPage, ArtistPage } from './pages/Browse';
import { SearchPage } from './pages/Search';
import { SongPage } from './pages/Song';
import { PlayPage } from './pages/PlayAlong';
import { ChordsPage } from './pages/Chords';
import { StrummingPage } from './pages/Strumming';
import { ToolsPage } from './pages/Tools';
import { LibraryPage } from './pages/Library';
import { SongbookPage, SharedSongbookPage } from './pages/Songbook';
import { EditorPage } from './pages/Editor';
import { CommunityPage } from './pages/Community';
import { ReviewPage } from './pages/Review';
import { AccountPage } from './pages/Account';
import { AboutPage, NotFoundPage } from './pages/About';
import { AcademyProvider } from './lib/academy';
import { AcademyHomePage } from './pages/AcademyHome';
import { AssessmentPage, LessonPage, LessonsPage } from './pages/AcademyLessons';
import { StrumSchoolPage, TrainerPage, TransitionsPage } from './pages/AcademyTrainers';
import { PracticePage } from './pages/AcademyPractice';
import { LearnListPage, LearnSongPage } from './pages/AcademyLearn';
import { ProgressPage, TheoryPage } from './pages/AcademyProgress';

function Routes() {
  const route = useRoute();
  const { catalog, catalogError, reloadCatalog } = useApp();
  useEffect(() => { document.body.dataset.route = route.name; }, [route.name]);
  if (catalogError && !catalog) return <div className="wrap page"><ErrorNote error={catalogError} retry={() => void reloadCatalog()} /></div>;
  if (!catalog) return <Loading label="Loading songs" />;
  const p = route.param ?? '';
  switch (route.name) {
    case 'home': return <HomePage />;
    case 'browse': return <BrowsePage />;
    case 'category': return <CategoryPage slug={p} />;
    case 'artist': return <ArtistPage slug={p} />;
    case 'search': return <SearchPage query={route.query.get('q') ?? ''} />;
    case 'song': return <SongPage slug={p} />;
    case 'play': return <PlayPage slug={p} />;
    case 'chords': return <ChordsPage />;
    case 'strumming': return <StrummingPage />;
    case 'tools': return <ToolsPage />;
    case 'library': return <LibraryPage />;
    case 'songbook': return <SongbookPage id={p} />;
    case 'shared': return <SharedSongbookPage token={p} />;
    case 'new': return <EditorPage />;
    case 'edit': return <EditorPage songSlug={p} />;
    case 'community': return <CommunityPage />;
    case 'review': return <ReviewPage />;
    case 'account': return <AccountPage />;
    case 'about': return <AboutPage />;
    case 'app': return <GetAppPage />;
    case 'academy': return <AcademyHomePage />;
    case 'lessons': return <LessonsPage />;
    case 'lesson': return <LessonPage id={p} />;
    case 'assessment': return <AssessmentPage param={p} />;
    case 'trainer': return <TrainerPage param={route.param} />;
    case 'transitions': return <TransitionsPage />;
    case 'strum-school': return <StrumSchoolPage />;
    case 'practice': return <PracticePage />;
    case 'learn': return route.param ? <LearnSongPage slug={p} /> : <LearnListPage />;
    case 'theory': return <TheoryPage topic={route.param} />;
    case 'progress': return <ProgressPage />;
    default: return <NotFoundPage />;
  }
}

export function App() {
  return (
    <AppProvider>
      <AcademyProvider>
        <Header />
        <InstallBar />
        <main id="main"><Routes /></main>
        <Footer />
        <TabBar />
        <Toasts />
      </AcademyProvider>
    </AppProvider>
  );
}
