module.exports = {
  moduleFileExtensions: ['js', 'json', 'ts'],
  rootDir: '.',
  testRegex: '.*\\.e2e-spec\\.ts$',
  transform: { '^.+\\.ts$': ['ts-jest', { diagnostics: false }] },
  testEnvironment: 'node',
  moduleNameMapper: {
    '^@common/(.*)$': '<rootDir>/src/common/$1',
    '^@config/(.*)$': '<rootDir>/src/config/$1',
    '^@database/(.*)$': '<rootDir>/src/database/$1',
    '^uuid$': '<rootDir>/test/mocks/uuid.ts',
    '^resend$': '<rootDir>/test/mocks/resend.ts',
    '^@nestjs/terminus$': '<rootDir>/test/mocks/terminus.ts',
  },
};
