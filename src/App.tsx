import { useRoute } from '@/lib/router';
import { Shell } from '@/components/Shell';
import { Landing } from '@/pages/Landing';
import { PicksPage } from '@/pages/Picks';
import { LeaderboardPage } from '@/pages/Leaderboard';
import { AdminPage } from '@/pages/Admin';

export function App() {
  const [route] = useRoute();

  let page: React.ReactNode = null;
  switch (route.name) {
    case 'picks':       page = <PicksPage />; break;
    case 'leaderboard': page = <LeaderboardPage />; break;
    case 'admin':       page = <AdminPage />; break;
    case 'landing':
    default:            page = <Landing />; break;
  }

  return <Shell>{page}</Shell>;
}
