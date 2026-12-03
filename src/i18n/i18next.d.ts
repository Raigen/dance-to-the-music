import 'i18next';

import type { de } from './resources';

// German resources are the source of truth: a key missing there fails `npm run typecheck`.
declare module 'i18next' {
  interface CustomTypeOptions {
    defaultNS: 'common';
    resources: typeof de;
  }
}
