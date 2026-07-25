// Markdown files are bundled as Metro assets (see metro.config.js assetExts).
// require("./prompt.md") returns a numeric asset id consumed by expo-asset's
// Asset.fromModule(...). Declare the module shape so TypeScript accepts it.
declare module "*.md" {
  const assetId: number;
  export default assetId;
}