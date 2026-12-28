import { useViewportReveal } from '../../hooks/useViewportReveal';
import { useLanguage } from '../../localization';
import { LocalizedLink as Link } from '../../LocalizedLinks';


import { getJournalArticles } from '../../data/journalArticles';
import {
  getCloudinaryImage,
  getCloudinarySrcSet,
} from '../../utils/cloudinary';

import SEO from '../../components/SEO/SEO';
import styles from './Blog.module.css';

const Blog = () => {
  const { t, language } = useLanguage();
  const listRef = useViewportReveal<HTMLElement>(language);
  const journalArticles = getJournalArticles(language);
  return (
    <main className={styles.journal}>

      <SEO
  title="Journal"
  description="Stories, conversations and notes about photography, people and the moments behind the frame."
  canonicalPath="/journal"
      />
      
      <header className={styles.intro}>
        <p className={styles.eyebrow}>{t("Stories & notes")}</p>

        <h1 className={styles.title}>{t("Journal")}</h1>

        <p className={styles.lead}>{t("Photography, people and stories behind the frame.")}</p>
      </header>

      <section ref={listRef} className={styles.newsList}>
        {journalArticles.map((article, index) => (
          <article
            key={article.id}
            data-motion-item={index > 0 ? '' : undefined}
            className={styles.articleCard}
          >
            <Link to={`/journal/${article.slug}`} className={styles.articleLink} aria-labelledby={`journal-${article.id}-title`}>
            <div className={styles.imageWrapper}>
              <img
  src={getCloudinaryImage(
    article.cardImagePublicId,
    1600
  )}
  srcSet={getCloudinarySrcSet(
    article.cardImagePublicId,
    [480, 800, 1200, 1600]
  )}
  sizes="(max-width: 650px) calc(100vw - 36px), (max-width: 900px) 50vw, 65vw"
  alt={article.title}
  className={styles.articleImage}
  loading={index === 0 ? 'eager' : 'lazy'}
  fetchPriority={index === 0 ? 'high' : 'auto'}
  decoding="async"
/>
            </div>

            <div className={styles.articleContent}>
              <p className={styles.articleCategory}>
                {t(article.category)}
              </p>

              <h2 id={`journal-${article.id}-title`} className={styles.articleTitle}>
                {article.title}
              </h2>

              <p className={styles.articleExcerpt}>
                {article.excerpt}
              </p>

              <span className={styles.readLink}>{t("Read story")}</span>
            </div>
            </Link>
          </article>
        ))}
      </section>
    </main>
  );
};

export default Blog;