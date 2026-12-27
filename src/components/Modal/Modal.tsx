import { useLanguage } from '../../localization';
import { useEffect, useRef, useState } from "react";
import type { TouchEvent } from "react";
import { createPortal } from "react-dom";

import styles from "./Modal.module.css";

type ModalProps = {
  image: string;
  alt: string;

  current: number;
  total: number;

  onClose: () => void;
  onNext: () => void;
  onPrevious: () => void;
};

const SWIPE_THRESHOLD = 50;

const reducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

// The last decoded frame stays underneath the incoming image until its fade completes.
const ViewerImage = ({ image, alt }: { image: string; alt: string }) => {
  const [settled, setSettled] = useState({ image, alt });
  const [ready, setReady] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const target = useRef(image);
  useEffect(() => {
    target.current = image;
    return () => { clearTimeout(timer.current); };
  }, [image]);
  const loaded = () => {
    if (target.current !== image) return;
    setReady(image);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      if (target.current === image) setSettled({ image, alt });
    }, reducedMotion() ? 0 : 350);
  };
  const pending = settled.image !== image;
  return <>
    <img src={settled.image} alt={pending ? '' : alt} aria-hidden={pending || undefined}
      className={styles.image} draggable={false} />
    {pending && <img key={image} src={image} alt={alt} draggable={false}
      className={styles.image + ' ' + styles.incoming}
      data-ready={ready === image ? 'true' : 'false'} onLoad={loaded} />}
  </>;
};

const Modal = ({
  image,
  alt,
  current,
  total,
  onClose,
  onNext,
  onPrevious,
}: ModalProps) => {
  const { t } = useLanguage();
  const [closing, setClosing] = useState(false);
  const closingRef = useRef(false);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const [immersed, setImmersed] = useState(false);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);

  const touchStartX = useRef<number | null>(null);
  const touchStartY = useRef<number | null>(null);

  const onCloseRef = useRef(onClose);
  const onNextRef = useRef(onNext);
  const onPreviousRef = useRef(onPrevious);

  useEffect(() => {
    onCloseRef.current = onClose;
    onNextRef.current = onNext;
    onPreviousRef.current = onPrevious;
  }, [onClose, onNext, onPrevious]);

  const requestClose = () => {
    if (closingRef.current) return;
    closingRef.current = true;
    if (reducedMotion()) { onCloseRef.current(); return; }
    setClosing(true);
    closeTimer.current = setTimeout(() => onCloseRef.current(), 200);
  };
  const requestCloseRef = useRef(requestClose);
  useEffect(() => { requestCloseRef.current = requestClose; });
  useEffect(() => () => clearTimeout(closeTimer.current), []);

  useEffect(() => {
    const media = window.matchMedia?.('(min-width: 769px) and (hover: hover) and (pointer: fine)');
    if (!media) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const wake = () => {
      clearTimeout(timer);
      setImmersed(false);
      if (media.matches) timer = setTimeout(() => setImmersed(true), 2000);
    };
    const dialog = dialogRef.current;
    dialog?.addEventListener('pointermove', wake);
    dialog?.addEventListener('focusin', wake);
    document.addEventListener('keydown', wake);
    media.addEventListener('change', wake);
    wake();
    return () => {
      clearTimeout(timer);
      dialog?.removeEventListener('pointermove', wake);
      dialog?.removeEventListener('focusin', wake);
      document.removeEventListener('keydown', wake);
      media.removeEventListener('change', wake);
    };
  }, []);

  useEffect(() => {
    const previousFocus =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Tab") {
        const buttons = dialogRef.current?.querySelectorAll<HTMLButtonElement>(
          "button:not(:disabled)",
        );
        const first = buttons?.[0];
        const last = buttons?.[buttons.length - 1];
        if (first && last) {
          if (event.shiftKey && document.activeElement === first) {
            event.preventDefault();
            last.focus();
          } else if (!event.shiftKey && document.activeElement === last) {
            event.preventDefault();
            first.focus();
          }
        }
      }
      if (event.key === "Escape") {
        event.preventDefault();
        requestCloseRef.current();
      }

      if (event.key === "ArrowRight") {
        event.preventDefault();
        if (!closingRef.current) onNextRef.current();
      }

      if (event.key === "ArrowLeft") {
        event.preventDefault();
        if (!closingRef.current) onPreviousRef.current();
      }
    };

    document.addEventListener("keydown", handleKeyDown);

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    // The dialog is portalled outside the app so background controls are inert.
    const root = document.getElementById("root");
    const wasInert = root?.inert ?? false;
    if (root) root.inert = true;

    closeButtonRef.current?.focus();

    return () => {
      document.removeEventListener("keydown", handleKeyDown);

      document.body.style.overflow = previousOverflow;
      if (root) root.inert = wasInert;

      previousFocus?.focus();
    };
  }, []);

  const handleTouchStart = (event: TouchEvent<HTMLDivElement>) => {
    touchStartX.current = event.touches.length === 1 ? event.touches[0]?.clientX ?? null : null;
    touchStartY.current = event.touches[0]?.clientY ?? null;
  };

  const handleTouchEnd = (event: TouchEvent<HTMLDivElement>) => {
    if (closingRef.current || touchStartX.current === null) {
      return;
    }

    const touchEndX = event.changedTouches[0]?.clientX;

    if (touchEndX === undefined) {
      touchStartX.current = null;
      return;
    }

    const distance = touchEndX - touchStartX.current;
    const verticalDistance =
      (event.changedTouches[0]?.clientY ?? 0) - (touchStartY.current ?? 0);

    if (
      Math.abs(distance) >= SWIPE_THRESHOLD &&
      Math.abs(distance) > Math.abs(verticalDistance)
    ) {
      if (distance < 0) {
        onNext();
      } else {
        onPrevious();
      }
    }

    touchStartX.current = null;
    touchStartY.current = null;
  };

  return createPortal(
    <div
      ref={dialogRef}
      className={styles.overlay}
      data-closing={closing ? 'true' : undefined}
      data-immersed={immersed ? 'true' : undefined}
      onClick={requestClose}
      role="dialog"
      aria-modal="true"
      aria-label={t('Photo viewer')}
    >
      <button
        ref={closeButtonRef}
        type="button"
        className={styles.close}
        onClick={(event) => { event.stopPropagation(); requestClose(); }}
        aria-label={t("Close image")}
      >
        ×
      </button>

      <button
        type="button"
        className={`${styles.navigationButton} ${styles.previous}`}
        onClick={(event) => {
          event.stopPropagation();
          if (!closingRef.current) onPrevious();
        }}
        aria-label={t("Previous image")}
      >
        ←
      </button>

      <div
        className={styles.imageWrapper}
        onClick={(event) => event.stopPropagation()}
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        onTouchCancel={() => {
          touchStartX.current = null;
          touchStartY.current = null;
        }}
      >
        <ViewerImage image={image} alt={alt} />
      </div>

      <button
        type="button"
        className={`${styles.navigationButton} ${styles.next}`}
        onClick={(event) => {
          event.stopPropagation();
          if (!closingRef.current) onNext();
        }}
        aria-label={t("Next image")}
      >
        →
      </button>

      <div className={styles.counter} aria-live="polite" aria-atomic="true">
        {String(current).padStart(2, "0")}
        <span>/</span>
        {String(total).padStart(2, "0")}
      </div>
    </div>,
    document.body,
  );
};

export default Modal;
