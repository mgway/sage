export const THEME_STORAGE_KEY = 'sage.theme';

export const THEME_COLOR_LIGHT = '#f8fafc';
export const THEME_COLOR_DARK = '#020617';

/** Runs before paint so a stored dark theme does not flash light styles. */
export const THEME_BOOTSTRAP_SCRIPT = `try{if(localStorage.getItem(${JSON.stringify(THEME_STORAGE_KEY)})==='dark'){document.documentElement.classList.add('dark');document.documentElement.style.colorScheme='dark'}}catch(e){}`;
