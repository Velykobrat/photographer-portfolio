import { useViewportReveal } from '../../hooks/useViewportReveal';
import { useLanguage } from '../../localization';
import { LocalizedLink as Link } from '../../LocalizedLinks';
import {
  useParams,
} from 'react-router-dom';

import { getJournalArticles } from '../../data/journalArticles';
import {
  getCloudinaryImage,
  getCloudinarySrcSet,
} from '../../utils/cloudinary';

import SEO from '../../components/SEO/SEO';
import styles from './JournalArticle.module.css';
import NotFound from '../NotFound/NotFound';

const JournalArticle = () => {
  const { t, language } = useLanguage();
  const journalArticles = getJournalArticles(language);
  const { slug } = useParams();

  const contentRef = useViewportReveal<HTMLElement>(slug);
  const article = journalArticles.find(
    (item) => item.slug === slug
  );

  if (!article) {
    return <NotFound />;
  }

  return (
      <main ref={contentRef} className={styles.article}>
          
          <SEO
  title={article.title}
  description={article.excerpt}
  canonicalPath={`/journal/${article.slug}`}
  image={getCloudinaryImage(
    article.cardImagePublicId,
    1600
  )}
          />
          
      <header className={styles.hero}>
        <Link
          to="/journal"
          className={styles.back}
        >{t("← Journal")}</Link>

        <p className={styles.category}>
          {t(article.category)}
        </p>

        <h1 className={styles.title}>
          {article.title}
        </h1>

        <p className={styles.subtitle}>
          {article.subtitle}
        </p>
      </header>

      <div className={styles.coverWrapper}>
        <img
  src={getCloudinaryImage(
    article.heroImagePublicId,
    1800
  )}
  srcSet={getCloudinarySrcSet(
    article.heroImagePublicId,
    [640, 960, 1280, 1600, 2000]
  )}
  sizes="(max-width: 650px) calc(100vw - 36px), (max-width: 1284px) calc(100vw - 84px), 1200px"
  alt={article.title}
  className={styles.cover}
  loading="eager"
  fetchPriority="high"
  decoding="async"
/>
      </div>

      <section className={styles.content}>
        <div className={styles.intro}>
          {article.intro.map((paragraph) => (
            <p key={paragraph}>
              {paragraph}
            </p>
          ))}
        </div>

        <div className={styles.questions}>
          {article.questions.map(
            (item, index) => (
              <div key={item.question}>
                <div className={styles.questionBlock}>
                  <p className={styles.number}>
                    {String(index + 1).padStart(
                      2,
                      '0'
                    )}
                  </p>

                  <h2 className={styles.question}>
                    {item.question}
                  </h2>

                  <p className={styles.answer}>
                    {item.answer}
                  </p>
                </div>

                {index === 3 &&
                  article.inlineImagePublicId && (
                    <div data-motion-item=""
                      className={
                        styles.inlineImageWrapper
                      }
                    >
                      <img
  src={getCloudinaryImage(
    article.inlineImagePublicId,
    1200
  )}
  srcSet={getCloudinarySrcSet(
    article.inlineImagePublicId,
    [480, 800, 1200, 1600]
  )}
  sizes="(max-width: 650px) calc(100vw - 36px), 620px"
  alt={t("Margaret")}
  className={styles.inlineImage}
  loading="lazy"
  decoding="async"
/>
                    </div>
                  )}

                {index === 5 &&
                  article.featuredQuote && (
                    <blockquote data-motion-item="quote"
                      className={styles.quote}
                    >
                      “{article.featuredQuote}”
                    </blockquote>
                  )}
              </div>
            )
          )}
        </div>

        {article.closingImagePublicId && (
          <div data-motion-item=""
            className={
              styles.closingImageWrapper
            }
          >
            <img
  src={getCloudinaryImage(
    article.closingImagePublicId,
    1200
  )}
  srcSet={getCloudinarySrcSet(
    article.closingImagePublicId,
    [480, 800, 1200, 1600]
  )}
  sizes="(max-width: 650px) calc(100vw - 36px), 680px"
  alt="Margaret"
  className={styles.closingImage}
  loading="lazy"
  decoding="async"
/>
          </div>
        )}

        <footer className={styles.closing}>
          {article.closingTitle && (
            <h2>
              {article.closingTitle}
            </h2>
          )}

          {article.closing.map((paragraph) => (
            <p key={paragraph}>
              {paragraph}
            </p>
          ))}
        </footer>

        <Link
          to="/journal"
          className={styles.backLink}
        >
          {t("← Back to Journal")}
        </Link>
      </section>
    </main>
  );
};

export default JournalArticle;
