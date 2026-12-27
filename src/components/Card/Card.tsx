import { useEffect, useRef } from 'react';
import styles from './Card.module.css';
import { useLanguage } from '../../localization';

type CardProps = {
  image: string;
  srcSet?: string;
  alt: string;
  onClick: () => void;
  priority?: boolean;
};

const Card = ({
  image,
  srcSet,
  alt,
  onClick,
  priority = false,
}: CardProps) => {
  const { t } = useLanguage();
  const cardRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const card = cardRef.current;
    const motion = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    if (!card || priority || motion?.matches || !window.IntersectionObserver || card.getBoundingClientRect().top < window.innerHeight) return;
    let observer: IntersectionObserver | undefined;
    const reveal = () => {
      card.removeAttribute('data-reveal');
      observer?.disconnect();
    };
    try {
      observer = new IntersectionObserver(entries => {
        if (entries.some(entry => entry.isIntersecting)) reveal();
      }, { threshold: 0.01 });
      observer.observe(card);
      card.setAttribute('data-reveal', 'pending');
    } catch {
      reveal();
    }
    card.addEventListener('focus', reveal);
    motion?.addEventListener('change', reveal);
    return () => { reveal(); card.removeEventListener('focus', reveal); motion?.removeEventListener('change', reveal); };
  }, [priority]);
  return (
    <button
      ref={cardRef}
      type="button"
      className={styles.card}
      onClick={onClick}
      aria-label={`${t('Open')} ${alt}`}
    >
      <img
        src={image}
        srcSet={srcSet}
        sizes="(max-width: 600px) 100vw, (max-width: 1000px) 50vw, 33vw"
        alt={alt}
        className={styles.image}
        loading={priority ? 'eager' : 'lazy'}
        fetchPriority={priority ? 'high' : 'auto'}
        decoding="async"
      />
    </button>
  );
};

export default Card;
