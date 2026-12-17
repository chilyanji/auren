import Hero from '../components/home/Hero.jsx';
import FamilyGrid from '../components/home/FamilyGrid.jsx';
import DiscoveryBand from '../components/home/DiscoveryBand.jsx';
import EditorialStrip from '../components/home/EditorialStrip.jsx';

import SectionHeader from '../components/common/SectionHeader.jsx';
import ProductGrid from '../components/product/ProductGrid.jsx';
import ProductGridSkeleton from '../components/product/ProductCardSkeleton.jsx';

import { useHomepage } from '../hooks/useProducts.js';
import { useSeo } from '../hooks/useSeo.js';
import { organizationJsonLd, websiteJsonLd } from '../utils/seo.js';

export default function Home() {
  const { featured, newArrivals, bestSellers, loading } = useHomepage();

  // No title: the home page uses the site's default title as-is.
  useSeo({ path: '/', jsonLd: [organizationJsonLd(), websiteJsonLd()] });

  // One rail renderer — skeleton while loading, hidden if the rail is empty.
  const rail = (items) => {
    if (loading) return <ProductGridSkeleton count={4} />;
    if (!items.length) return null;
    return <ProductGrid products={items} priorityCount={4} />;
  };

  return (
    <>
      <Hero />

      <section className="section">
        <div className="container">
          <SectionHeader eyebrow="Start here" title="Shop by scent family"
                         linkTo="/shop" linkLabel="All fragrance" />
          <FamilyGrid />
        </div>
      </section>

      <section className="section section--alt">
        <div className="container">
          <SectionHeader eyebrow="Most worn this season" title="Trending now"
                         linkTo="/shop?sort=popular" />
          {rail(featured)}
        </div>
      </section>

      <DiscoveryBand />

      <section className="section">
        <div className="container">
          <SectionHeader eyebrow="Just landed" title="New arrivals"
                         linkTo="/shop?sort=newest" />
          {rail(newArrivals)}
        </div>
      </section>

      <section className="section section--alt">
        <div className="container">
          <SectionHeader eyebrow="Proven over years" title="Best sellers"
                         linkTo="/shop?sort=popular" />
          {rail(bestSellers)}
        </div>
      </section>

      <section className="section">
        <div className="container">
          <SectionHeader eyebrow="The fragrance guide" title="Know what you're buying"
                         linkTo="/guide" linkLabel="Read the guide" />
          <EditorialStrip />
        </div>
      </section>
    </>
  );
}