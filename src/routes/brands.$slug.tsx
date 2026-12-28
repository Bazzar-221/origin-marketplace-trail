import { createFileRoute } from '@tanstack/react-router';
import { BrandStorePage } from '@/components/discovery/PublicProfilePages';
import { pageMeta } from '@/lib/seo';

export const Route = createFileRoute('/brands/$slug')({
  head: ({ params }) => pageMeta(`${params.slug} Brand Store`, 'Explore approved products from this ORIGIN brand.'),
  component: BrandRoute,
});

function BrandRoute() {
  const { slug } = Route.useParams();
  return <BrandStorePage slug={slug} />;
}
