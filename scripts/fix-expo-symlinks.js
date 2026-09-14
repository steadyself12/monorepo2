/**
 * Fix Expo plugin symlinks for pnpm monorepo
 *
 * pnpm hoists packages to root node_modules, but Expo's config plugin
 * loader looks in apps/mobile/node_modules. This script creates symlinks
 * for packages that need to be resolvable from the app directory.
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const MOBILE_NODE_MODULES = path.join(ROOT, 'apps', 'mobile', 'node_modules');
const ROOT_NODE_MODULES = path.join(ROOT, 'node_modules');

// Packages that need to be symlinked for Expo config plugins
const PACKAGES_TO_LINK = [
  'expo-updates',
];

function ensureSymlink(packageName) {
  const source = path.join(ROOT_NODE_MODULES, packageName);
  const target = path.join(MOBILE_NODE_MODULES, packageName);

  // Check if source exists
  if (!fs.existsSync(source)) {
    console.log(`[fix-expo-symlinks] Skipping ${packageName}: not in root node_modules`);
    return;
  }

  // Check if target already exists
  if (fs.existsSync(target)) {
    const stats = fs.lstatSync(target);
    if (stats.isSymbolicLink()) {
      console.log(`[fix-expo-symlinks] ${packageName}: symlink already exists`);
      return;
    }
    // If it's a real directory, skip
    console.log(`[fix-expo-symlinks] ${packageName}: real directory exists, skipping`);
    return;
  }

  // Ensure mobile node_modules exists
  if (!fs.existsSync(MOBILE_NODE_MODULES)) {
    fs.mkdirSync(MOBILE_NODE_MODULES, { recursive: true });
  }

  // Create relative symlink
  const relativePath = path.relative(MOBILE_NODE_MODULES, source);
  fs.symlinkSync(relativePath, target);
  console.log(`[fix-expo-symlinks] Created symlink: ${packageName}`);
}

// Run
console.log('[fix-expo-symlinks] Fixing Expo plugin symlinks...');
PACKAGES_TO_LINK.forEach(ensureSymlink);
console.log('[fix-expo-symlinks] Done.');
