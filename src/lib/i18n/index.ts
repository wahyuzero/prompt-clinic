// i18n — simple reactive store
import { writable } from 'svelte/store';
import id from './id';

export type Locale = 'id';
// Add more locales here, e.g.: import en from './en';
const locales: Record<Locale, typeof id> = { id };

export const currentLocale = writable<Locale>('id');

function createI18nStore() {
	const { subscribe, set } = writable(id);

	return {
		subscribe,
		setLocale(locale: Locale) {
			currentLocale.set(locale);
			set(locales[locale]);
		}
	};
}

export const t = createI18nStore();
