const reactNativeResolver = require('@react-native/jest-preset/jest/resolver');
const reanimatedResolver = require('react-native-reanimated/jest/resolver');

/** Jest accepts one resolver, so run Reanimated's on top of React Native's. */
module.exports = (request, options) =>
  reanimatedResolver(request, {
    ...options,
    defaultResolver: (path, inner) =>
      reactNativeResolver(path, {
        ...inner,
        defaultResolver: options.defaultResolver,
      }),
  });
