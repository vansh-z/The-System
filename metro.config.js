const { existsSync } = require('node:fs');
const { basename, join } = require('node:path');
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);
config.resolver.sourceExts.push('sql'); // Drizzle migrations

// A file in the private folder sound/ replaces the sound of the same name in the app (plan §14.6).
config.resolver.resolveRequest = (context, name, platform) => {
  const own = join(__dirname, 'sound', basename(name));
  if (/assets\/sounds\/\w+\.wav$/.test(name) && existsSync(own)) return { type: 'assetFiles', filePaths: [own] };
  return context.resolveRequest(context, name, platform);
};

module.exports = config;
