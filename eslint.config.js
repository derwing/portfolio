// @ts-check
const eslint = require('@eslint/js');
const tseslint = require('typescript-eslint');
const angular = require('angular-eslint');

module.exports = tseslint.config(
  {
    ignores: ['dist/**', '.angular/**', 'node_modules/**', 'coverage/**']
  },
  {
    files: ['**/*.ts', '**/*.mts'],
    extends: [
      eslint.configs.recommended,
      ...tseslint.configs.recommended,
      ...tseslint.configs.stylistic,
      ...angular.configs.tsRecommended
    ],
    processor: angular.processInlineTemplates,
    rules: {
      // Decisión del dueño (ver .kiro/steering/tech.md): el proyecto sigue en NgModules y no se migra a standalone.
      '@angular-eslint/prefer-standalone': 'off',
      // Misma razón: la inyección por constructor es el estilo vigente; migrar a inject() se hará junto con standalone.
      '@angular-eslint/prefer-inject': 'off',
      '@angular-eslint/directive-selector': ['error', { type: 'attribute', prefix: 'app', style: 'camelCase' }],
      '@angular-eslint/component-selector': ['error', { type: 'element', prefix: 'app', style: 'kebab-case' }]
    }
  },
  {
    files: ['**/*.html'],
    extends: [...angular.configs.templateRecommended, ...angular.configs.templateAccessibility],
    rules: {
      // Decisión del dueño: no migrar a control flow (@if/@for) todavía; *ngIf/*ngFor siguen siendo válidos en Angular 21.
      '@angular-eslint/template/prefer-control-flow': 'off'
    }
  }
);
