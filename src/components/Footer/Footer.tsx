import { useLanguage } from '../../localization';

import styles from './Footer.module.css';
import developerLogo from '../../img/developer-logo.svg';

const Footer = () => {
  const { t } = useLanguage();
  const currentYear = new Date().getFullYear();

  return (
    <footer className={styles.footer}>
      <div className={styles.inner}>
        <p className={styles.copyright}>
          © {currentYear} MK PHOTOGRAPHY
        </p>

        <div
          className={styles.developer}
        >
          <span>{t("Designed & developed by")}</span>

          <img
            src={developerLogo}
            alt="BeBetter"
            className={styles.developerLogo}
          />
        </div>
      </div>
    </footer>
  );
};

export default Footer;