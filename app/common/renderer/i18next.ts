import i18n, {use as i18nuse, type InitOptions} from 'i18next';
import HttpApi from 'i18next-http-backend';
import {initReactI18next} from 'react-i18next';

import {commonI18NextOptions} from '../shared/i18next.config.js';
import {PREFERRED_LANGUAGE} from '../shared/setting-defs.js';
import {getSetting, localesPath} from './polyfills.js';

const i18nextOptions: InitOptions = {
  ...commonI18NextOptions,
  lng: await getSetting(PREFERRED_LANGUAGE),
  backend: {
    loadPath: `${localesPath}/{{lng}}/{{ns}}.json`,
  },
};

if (!i18n.isInitialized) {
  await i18nuse(HttpApi).use(initReactI18next).init(i18nextOptions);
}

export default i18n;
