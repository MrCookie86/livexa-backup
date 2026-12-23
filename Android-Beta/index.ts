import { registerRootComponent } from 'expo';
import { registerGlobals } from '@livekit/react-native';

const startupBegin = Date.now();
console.log('[STARTUP] App import BEGIN');

const App = require('./App').default;

console.log('[STARTUP] App import DONE:', Date.now() - startupBegin, 'ms');

// registerRootComponent calls AppRegistry.registerComponent('main', () => App);
// It also ensures that whether you load the app in Expo Go or in a native build,
// the environment is set up appropriately
console.log('[STARTUP] LiveKit globals BEGIN');
registerGlobals();
console.log('[STARTUP] LiveKit globals DONE:', Date.now() - startupBegin, 'ms');
registerRootComponent(App);
console.log('[STARTUP] Root registered:', Date.now() - startupBegin, 'ms');
