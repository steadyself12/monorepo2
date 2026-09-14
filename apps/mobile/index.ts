// IMPORTANT: reanimated must be imported FIRST before anything else
// This ensures worklets are initialized before any other modules
import "react-native-reanimated";

// Polyfills for base64 encoding/decoding (needed for audio processing)
import "./src/polyfills";

import { registerRootComponent } from "expo";

import App from "./App";

// registerRootComponent calls AppRegistry.registerComponent('main', () => App);
// It also ensures that whether you load the app in Expo Go or in a native build,
// the environment is set up appropriately
registerRootComponent(App);
