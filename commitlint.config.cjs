/** @type {import('@commitlint/types').UserConfig} */
module.exports = {
  extends: ['@commitlint/config-conventional'],
  rules: {
    'type-enum': [
      2,
      'always',
      [
        'feat',
        'fix',
        'style',
        'refactor',
        'perf',
        'test',
        'docs',
        'chore',
        'build',
        'ci',
        'revert',
      ],
    ],
    'scope-enum': [
      1,
      'always',
      [
        'court',
        'member',
        'history',
        'settings',
        'matcher',
        'storage',
        'layout',
        'ui',
        'types',
        'config',
        'deps',
        'docs',
      ],
    ],
    'subject-case': [0],
    'header-max-length': [2, 'always', 72],
  },
};
