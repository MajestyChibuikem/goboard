import { describe, it, expect } from 'vitest';
import { mergeTechStack } from '../../shared/techStack';

describe('mergeTechStack', () => {
  it('adds new GitHub languages and marks them auto', () => {
    expect(mergeTechStack(['React'], [], ['TypeScript', 'CSS'])).toEqual({
      techStack: ['React', 'TypeScript', 'CSS'],
      techStackAuto: ['TypeScript', 'CSS'],
    });
  });

  it('does not duplicate entries the author already typed, and keeps them manual', () => {
    expect(mergeTechStack(['typescript', 'Firebase'], [], ['TypeScript'])).toEqual({
      techStack: ['typescript', 'Firebase'],
      techStackAuto: [],
    });
  });

  it('drops auto entries GitHub stops reporting, keeps manual ones', () => {
    expect(mergeTechStack(['Firebase', 'Python', 'CSS'], ['python', 'css'], ['CSS'])).toEqual({
      techStack: ['Firebase', 'CSS'],
      techStackAuto: ['CSS'],
    });
  });

  it('never removes a manual entry even when GitHub does not report it', () => {
    expect(mergeTechStack(['Go'], [], [])).toEqual({ techStack: ['Go'], techStackAuto: [] });
  });

  it('handles missing inputs', () => {
    expect(mergeTechStack(undefined, undefined, undefined)).toEqual({ techStack: [], techStackAuto: [] });
  });

  it('caps the list size', () => {
    const r = mergeTechStack(['A', 'B'], [], ['C', 'D', 'E'], 3);
    expect(r.techStack).toEqual(['A', 'B', 'C']);
  });
});
