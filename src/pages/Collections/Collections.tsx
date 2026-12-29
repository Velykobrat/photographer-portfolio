import { analytics } from '../../analytics/ga4';
import { useLanguage } from '../../localization';
import { LocalizedLink as Link } from '../../LocalizedLinks';
import { useViewportReveal } from '../../hooks/useViewportReveal';
import { useMemo, useState } from 'react';


import SEO from '../../components/SEO/SEO';
import styles from './Collections.module.css';

import {
  portfolioSeries,
  type PortfolioCategory,
} from '../../data/portfolioSeries';

import { portfolioImageUrl, portfolioSrcSet, seriesCover, seriesTitle } from '../../utils/portfolioImages';

type Filter = 'all' | PortfolioCategory;

const categoryLabels: Record<PortfolioCategory, string> = {
  portrait: 'Portrait',
  fashion: 'Fashion',
  personal: 'Personal',
  commercial: 'Commercial',
};

const categoryOrder: PortfolioCategory[] = ['portrait', 'fashion', 'personal', 'commercial'];

const Collections = () => {
  const { t, language } = useLanguage();
  const [hasFiltered, setHasFiltered] = useState(false);
  const [activeFilter, setActiveFilter] =
    useState<Filter>('all');
  const galleryRef = useViewportReveal<HTMLElement>(activeFilter, !hasFiltered);

  const availableCategories = useMemo(() => {
    const present = new Set(portfolioSeries.map(series => series.category));
    return categoryOrder.filter(category => present.has(category));
  }, []);

  const visibleSeries = useMemo(() => {
    const sorted = [...portfolioSeries].sort(
      (a, b) =>
        (a.order ?? 999) - (b.order ?? 999)
    );

    if (activeFilter === 'all') {
      return sorted;
    }

    return sorted.filter(
      (series) =>
        series.category === activeFilter
    );
  }, [activeFilter]);

  const featuredSeries =
    activeFilter === 'all'
      ? visibleSeries.find(
          (series) => series.featured
        )
      : undefined;

  const regularSeries = featuredSeries
    ? visibleSeries.filter(
        (series) =>
          series.slug !== featuredSeries.slug
      )
    : visibleSeries;

  return (
    <main className={styles.portfolio} data-filtered={hasFiltered || undefined}>
      <SEO
  title="Portfolio"
  description="Selected portrait, fashion, personal and commercial photography by MK Photography."
  canonicalPath="/collections"
      />
      
      <header className={styles.intro}>
        <p className={styles.eyebrow}>{t("Selected work")}</p>

        <h1 className={styles.title}>{t("Portfolio")}</h1>
        <p className={styles.description}>{t("Portrait, fashion, personal and commercial photography in Kyiv — selected series by MK Photography.")}</p>

        
      </header>

      <nav
        className={styles.filters}
        aria-label={t("Portfolio categories")}
      >
        <button
          type="button"
          className={`${styles.filterButton} ${
            activeFilter === 'all'
              ? styles.activeFilter
              : ''
          }`}
          onClick={() =>
            { if (activeFilter !== 'all') { setHasFiltered(true); setActiveFilter('all'); analytics.track('portfolio_filter', { category: 'all', language }); } }
          }
          aria-pressed={activeFilter === 'all'}
        >{t("All")}</button>

        {availableCategories.map(
          (category) => (
            <button
              key={category}
              type="button"
              className={`${styles.filterButton} ${
                activeFilter === category
                  ? styles.activeFilter
                  : ''
              }`}
              onClick={() =>
                { if (activeFilter !== category) { setHasFiltered(true); setActiveFilter(category); analytics.track('portfolio_filter', { category, language }); } }
              }
              aria-pressed={activeFilter === category}
            >
              {t(categoryLabels[category])}
            </button>
          )
        )}
      </nav>

      {featuredSeries && (
        <Link
          to={`/collections/${featuredSeries.slug}`}
          className={`${styles.seriesCard} ${styles.featuredCard}`}
        >
          <div className={styles.coverWrapper}>
            <img
  src={portfolioImageUrl(
    seriesCover(featuredSeries),
    1600
  )}
  srcSet={portfolioSrcSet(
    seriesCover(featuredSeries),
    [480, 800, 1200, 1600, 2000]
  )}
  sizes="(max-width: 600px) 100vw, 65vw"
  alt={`${seriesTitle(featuredSeries, language)} — ${t("photography series")}`}
  className={styles.cover}
  loading="eager"
  fetchPriority="high"
  decoding="async"
/>
          </div>

          <div className={styles.seriesInfo}>
            <p className={styles.featuredLabel}>{t("Featured series")}</p>

            <p className={styles.seriesCategory}>
              {
                t(categoryLabels[featuredSeries.category])
              }
            </p>

            <h2 className={styles.seriesTitle}>
              {seriesTitle(featuredSeries, language)}
            </h2>

            <span className={styles.viewSeries}>{t("View series →")}</span>
          </div>
        </Link>
      )}

      <section key={activeFilter} ref={galleryRef} className={styles.seriesGrid}>
        {regularSeries.map((series) => (
          <Link
            data-motion-item=""
            key={series.slug}
            to={`/collections/${series.slug}`}
            className={styles.seriesCard}
          >
            <div className={styles.coverWrapper}>
              <img
                src={portfolioImageUrl(
                  seriesCover(series),
                  1200
                )}
                srcSet={portfolioSrcSet(
                  seriesCover(series),
                  [480, 800, 1200, 1600]
                )}
                sizes="(max-width: 600px) 100vw, 50vw"
                alt={`${seriesTitle(series, language)} — ${t("photography series")}`}
                className={styles.cover}
                loading="lazy"
                decoding="async"
              />
            </div>

            <div className={styles.seriesInfo}>
              <p className={styles.seriesCategory}>
                {
                  t(categoryLabels[series.category])
                }
              </p>

              <h2 className={styles.seriesTitle}>
                {seriesTitle(series, language)}
              </h2>
            </div>
          </Link>
        ))}
      </section>
    </main>
  );
};

export default Collections;
