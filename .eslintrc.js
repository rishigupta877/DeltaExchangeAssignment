module.exports = {
  root: true,
  extends: '@react-native',
  ignorePatterns: ['server/', 'android/', 'ios/'],
  overrides: [{ files: ['jest.setup.js'], env: { jest: true } }],
};
