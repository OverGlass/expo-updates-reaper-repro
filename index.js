import { registerRootComponent } from 'expo';

import App from './App';

// EXPO_PUBLIC_UPDATE is inlined at export time (see scripts/export-updates.sh).
// U2 and U3 crash at module scope, before anything renders.
if (process.env.EXPO_PUBLIC_UPDATE === 'U2' || process.env.EXPO_PUBLIC_UPDATE === 'U3') {
  throw new Error(`${process.env.EXPO_PUBLIC_UPDATE} crashes at module scope`);
}

registerRootComponent(App);
