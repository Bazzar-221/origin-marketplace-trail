import { createFileRoute } from '@tanstack/react-router';
import { SellerStorefrontPage } from '@/components/discovery/PublicProfilePages';
import { pageMeta } from '@/lib/seo';

export const Route = createFileRoute('/sellers/$slug')({
  head: ({ params }) => pageMeta(`${params.slug} Seller Storefront`, 'Shop approved products from this ORIGIN seller.'),
  component: SellerRoute,
});

function SellerRoute() {
  const { slug } = Route.useParams();
  return <SellerStorefrontPage slug={slug} />;
}
