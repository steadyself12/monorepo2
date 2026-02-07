const { getDefaultConfig } = require('expo/metro-config');
const path = require('path');

const config = getDefaultConfig(__dirname);

// Add .mjs to source extensions so Metro can resolve @google/genai/web
config.resolver.sourceExts.push('mjs');

// Fix resolution for @google/genai/web package
// The web package.json points to ../dist/web/index.mjs which Metro can't resolve
config.resolver.resolveRequest = (context, realModuleName, platform) => {
  // Handle @google/genai/web import
  if (realModuleName === '@google/genai/web') {
    const webIndexPath = path.resolve(
      __dirname,
      'node_modules/@google/genai/dist/web/index.mjs'
    );
    return {
      type: 'sourceFile',
      filePath: webIndexPath,
    };
  }
  
  // Use default resolution for everything else
  return context.resolveRequest(context, realModuleName, platform);
};

module.exports = config;
