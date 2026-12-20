import { useLocation } from 'react-router-dom';
import { translations } from './translations';

export type Language = 'en' | 'uk';
export const getLanguage = (path: string): Language => path === '/uk' || path.startsWith('/uk/') ? 'uk' : 'en';
export const basePath = (path: string) => getLanguage(path) === 'uk' ? path.slice(3) || '/home' : path;
export const localizedPath = (path: string, language: Language) => language === 'uk' ? `/uk${path}` : path;

export function useLanguage() {
  const pathname = useLocation().pathname;
  const language = getLanguage(pathname);
  return { language, t: (text: string) => language === 'uk' ? translations[text] ?? text : text };
}

