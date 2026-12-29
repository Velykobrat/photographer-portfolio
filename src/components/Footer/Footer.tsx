import { openAnalyticsPreferences } from '../../analytics/ga4';
import { useLanguage } from '../../localization';

import styles from './Footer.module.css';
import developerLogo from '../../img/developer-logo.svg';

const Footer = () => {
  const { t } = useLanguage();
  const currentYear = Math.max(2027, new Date().getFullYear());

  return (
    <footer className={styles.footer}>
      <div className={styles.inner}>
        <p className={styles.copyright}>
          © {currentYear} MK PHOTOGRAPHY
        </p>

        <button type="button" className={styles.analyticsLink} onClick={openAnalyticsPreferences}>{t("Analytics preferences")}</button>

        <a
          href="https://bebetter-development.vercel.app/"
          target="_blank"
          rel="noopener noreferrer"
          className={styles.developer}
        >
          <span>{t("Designed & developed by")}</span>

          <img
            src={developerLogo}
            alt="BeBetter"
            className={styles.developerLogo}
          />
        </a>
      </div>
    </footer>
  );
};

export default Footer;