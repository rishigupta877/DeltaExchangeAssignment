module.exports = {
  preset: '@react-native/jest-preset',
  resolver: '<rootDir>/jest.resolver.js',
  setupFiles: ['<rootDir>/jest.setup.js'],
  // The preset transforms only React Native itself; these ship ES modules too.
  transformIgnorePatterns: [
    'node_modules/(?!(@?react-native|@react-navigation|react-native-.*)(-.*)?/)',
  ],
  testMatch: ['<rootDir>/__tests__/**/*.test.{ts,tsx}'],
};
