import { describe, expect, it } from 'vitest';
import { detectMessageLanguage, resolveReplyLanguage } from './reply-language';

describe('detectMessageLanguage', () => {
  it.each([
    ['Which project are you most proud of?', 'en'],
    ['Tell me about your experience', 'en'],
    ['Hello, can you show me your resume?', 'en'],
    ['¿De qué proyecto estás más orgulloso?', 'es'],
    ['Cuéntame sobre tu experiencia', 'es'],
    ['Hola, ¿qué tecnologías usas?', 'es']
  ] as const)('%s -> %s', (text, expected) => {
    expect(detectMessageLanguage(text)).toBe(expected);
  });

  it.each([
    '',
    'CV?',
    'AidPass',
    'Quel projet es-tu le plus fier de présenter ?',
    'Ich möchte deinen Lebenslauf sehen'
  ])('ambiguo u otro idioma -> null: %s', (text) => {
    expect(detectMessageLanguage(text)).toBeNull();
  });
});

describe('resolveReplyLanguage', () => {
  it('gana el idioma de la pregunta sobre el de la interfaz', () => {
    const messages = [{ role: 'user', text: 'Which project are you most proud of?' }] as const;
    expect(resolveReplyLanguage(messages, 'es')).toBe('en');
    expect(resolveReplyLanguage([{ role: 'user', text: '¿Qué proyectos tienes?' }], 'en')).toBe('es');
  });

  it('usa el último mensaje del visitante, no las respuestas del modelo', () => {
    expect(
      resolveReplyLanguage(
        [
          { role: 'user', text: 'Hola, ¿qué tecnologías usas?' },
          { role: 'model', text: 'Uso Angular y .NET.' },
          { role: 'user', text: 'And what about your studies?' }
        ],
        'es'
      )
    ).toBe('en');
  });

  it('cae al idioma de interfaz si es ambiguo u otro idioma', () => {
    expect(resolveReplyLanguage([{ role: 'user', text: 'CV?' }], 'en')).toBe('en');
    expect(resolveReplyLanguage([{ role: 'user', text: 'Quel projet est le plus important ?' }], 'es')).toBe('es');
  });
});
