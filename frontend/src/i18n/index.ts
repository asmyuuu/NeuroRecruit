import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import LanguageDetector from 'i18next-browser-languagedetector'

import ru from './locales/ru'
import kk from './locales/kk'
import en from './locales/en'

void i18n
    .use(LanguageDetector)
    .use(initReactI18next)
    .init({
        resources: {
            ru: { translation: ru },
            kk: { translation: kk },
            en: { translation: en },
        },
        fallbackLng: 'ru',
        supportedLngs: ['ru', 'kk', 'en'],
        interpolation: { escapeValue: false },
        detection: {
            order: ['localStorage', 'navigator'],
            lookupLocalStorage: 'lng',
            caches: ['localStorage'],
        },
    })

export default i18n
