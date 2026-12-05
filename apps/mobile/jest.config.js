module.exports = {
  preset: 'react-native',
  setupFiles: ['<rootDir>/jest.setup.js'],
  // React Native component suites spend most of their budget in Babel
  // transforms on a cold cache; the default 5s per test is too tight.
  testTimeout: 20000,
  // Single React copy for tests: the workspace root also hosts react (for the
  // web app), so force every 'react' import in this suite to the mobile copy.
  moduleNameMapper: {
    '^react$': '<rootDir>/node_modules/react',
  },
  transformIgnorePatterns: [
    'node_modules/(?!((react-native|@react-native|@react-navigation|@gorhom|@devcard)/|\\.pnpm/(react-native|@react-native|@react-navigation|@gorhom)[^/]*))',
  ],
};
