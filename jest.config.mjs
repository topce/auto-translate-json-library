export default {
  testEnvironment: 'node',
  extensionsToTreatAsEsm: ['.ts'],
  transform: {
    // Tests are transpiled with SWC: TypeScript 7 (the native compiler) no
    // longer exposes the JS compiler API that ts-jest needs, and ts-jest's
    // peer range is `>=4.3 <7`. `tsc` (TS 7) still does all type checking,
    // including for the test files, because tsconfig.json includes them.
    '^.+\\.ts$': ['@swc/jest', {
      jsc: {
        parser: { syntax: 'typescript' },
        target: 'es2022',
        keepClassNames: true,
      },
      module: { type: 'es6' },
    }],
  },
  transformIgnorePatterns: [
    'node_modules/(?!(gettext-parser)/)'
  ],
  moduleNameMapper: {
    '^(\\.{1,2}/.*)\\.js$': '$1',
  },
  collectCoverageFrom: [
    'src/**/*.ts',
    '!src/**/*.d.ts',
    '!src/bin/**',
  ],
  moduleFileExtensions: ['ts', 'js', 'json'],
  testPathIgnorePatterns: [
    '/node_modules/',
    '/build/'
  ]
};
