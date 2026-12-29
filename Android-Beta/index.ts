import React from 'react';
import { Platform } from 'react-native';
import { registerRootComponent } from 'expo';
import { registerGlobals } from '@livekit/react-native';
import { clearVideoCacheAsync } from 'expo-video';
import { markLivexaFeedCachePrepared } from './components/LivexaFeedCacheSession';
import { prepareLivexaOfflineDirectory, purgeLegacyFeedDirectory } from './components/LivexaOfflineFeedWindow';
import { feedStartupTrace } from './components/LivexaFeedStartupTrace';

// Legacy Expo cache bytes are never used by the new feed; clean them without
// delaying the authorized UI. The new private disk cache is checked lazily.
function configureVideoCache() {
  if (Platform.OS !== 'android') return;
  prepareLivexaOfflineDirectory();
  markLivexaFeedCachePrepared();
  void clearVideoCacheAsync().catch(() => console.warn('[STARTUP] Legacy video cache purge deferred'));
  setTimeout(purgeLegacyFeedDirectory, 10000);
}

function LivexaBootstrap() {
  const [App, setApp] = React.useState<React.ComponentType | null>(null);
  React.useEffect(() => {
    configureVideoCache();
    const RootApp = require('./App').default;
    setApp(() => RootApp);
    feedStartupTrace('root_ready');
  }, []);
  return App ? React.createElement(App) : null;
}
registerGlobals();
registerRootComponent(LivexaBootstrap);
feedStartupTrace('root_registered');
