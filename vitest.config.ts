import { defineConfig } from 'vitest/config';
export default defineConfig({
  test: {
    environment: 'node',
    include: ['netlify/**/*.spec.ts', 'netlify/**/*.spec.mts'],
    passWithNoTests: true,
    coverage: {
      provider: 'v8',
      // El contrato compartido (src/shared/chat-contract) se mide en Karma, no aquí.
      include: ['netlify/**/*.{ts,mts}'],
      exclude: ['**/*.spec.ts', '**/*.spec.mts', '**/*.d.ts', 'netlify/evaluation/**'],
      reporter: ['text', 'text-summary', 'lcov'],
      thresholds: { lines: 70 }
    }
  }
});
