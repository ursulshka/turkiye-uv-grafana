// force timezone to UTC to allow tests to work regardless of local timezone
// generally used by snapshots, but can affect specific tests
process.env.TZ = 'UTC';

const base = require('./.config/jest.config');

module.exports = {
  // Jest configuration provided by Grafana scaffolding
  ...base,
  moduleNameMapper: {
    ...base.moduleNameMapper,
    // Görüntü dosyaları testlerde yalnızca bir yol (string) olarak görünür
    '\\.(png|jpe?g|gif)$': '<rootDir>/src/__mocks__/fileMock.js',
  },
};
