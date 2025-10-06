// metro.config.js
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

config.resolver.alias = {
  ...config.resolver.alias,
  'firebase/auth/react-native': 'firebase/auth/dist/rn/index.js',
};

module.exports = config;
