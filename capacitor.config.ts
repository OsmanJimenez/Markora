import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'dev.osmanjimenez.markora',
  appName: 'Markora',
  webDir: 'dist/markora/browser',
  server: { hostname: 'localhost', androidScheme: 'https' },
  android: { allowMixedContent: false },
  plugins: { SystemBars: { insetsHandling: 'native' } },
};
export default config;
