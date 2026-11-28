/* global __dirname */
/**
 * Metro configuration for React Native
 * https://github.com/facebook/react-native
 *
 * @format
 */

const { getDefaultConfig } = require("expo/metro-config");

const config = getDefaultConfig(__dirname);

// 🚀 Production Web Bundle Optimization
// Reduces JS bundle size, drops console logs, strips license headers, and performs dead code elimination
config.transformer.minifierConfig = {
  compress: {
    drop_console: true,
    passes: 2,
    dead_code: true,
  },
  mangle: {
    toplevel: true,
  },
  output: {
    comments: false,
  },
};

module.exports = config;
