module.exports = {
  preset: 'react-native',
  // Upstream RN template smoke test imports full App tree with unmocked native modules & navigation assets.
  testPathIgnorePatterns: ['/node_modules/', '<rootDir>/__tests__/App\\.test\\.tsx'],
};
