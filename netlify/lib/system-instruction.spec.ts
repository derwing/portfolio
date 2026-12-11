import { describe, expect, it } from 'vitest';
import { buildSystemInstruction, SYSTEM_INSTRUCTION_MARKER } from './system-instruction';

describe('buildSystemInstruction: voz', () => {
  const text = buildSystemInstruction('es', 'Hecho de prueba');

  it('habla en primera persona y no se presenta como asistente de IA de Derwing', () => {
    expect(text).toContain('primera persona');
    expect(text).toContain('te muestro mi CV');
    expect(text).not.toMatch(/Eres el asistente de IA/i);
  });

  it('limita la aclaración de IA a pregunta directa o falta de conocimiento', () => {
    expect(text).toContain('Solo aclara que eres una IA si el visitante lo pregunta directamente');
  });

  it('conserva el marcador, el conocimiento y el idioma', () => {
    expect(text).toContain(SYSTEM_INSTRUCTION_MARKER);
    expect(text).toContain('<conocimiento>\nHecho de prueba\n</conocimiento>');
    expect(buildSystemInstruction('en', 'x')).toContain('en (inglés)');
  });
});
