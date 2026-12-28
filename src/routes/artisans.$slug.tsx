import { createFileRoute } from '@tanstack/react-router';
import { ArtisanProfilePage } from '@/components/discovery/PublicProfilePages';
import { pageMeta } from '@/lib/seo';

export const Route = createFileRoute('/artisans/$slug')({
  head: ({ params }) => pageMeta(`${params.slug} Maker Profile`, 'View this ORIGIN artisan or maker profile.'),
  component: ArtisanRoute,
});

function ArtisanRoute() {
  const { slug } = Route.useParams();
  return <ArtisanProfilePage slug={slug} />;
}
