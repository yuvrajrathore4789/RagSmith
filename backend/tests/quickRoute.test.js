import { describe, it, expect } from 'vitest';
import { quickRoute, needsSupervisor } from '../src/services/graph/quickRoute.js';

describe('quickRoute', () => {
  it.each(['hi', 'Hello!!', 'thanks!', 'Thank you', 'good morning'])('greeting: %s', (t) => {
    expect(quickRoute(t)).toBe('greeting');
  });

  it.each(['Write me a short poem about the ocean.', 'Write a Python script that sorts a list', 'tell me a joke'])(
    'off topic: %s',
    (t) => {
      expect(quickRoute(t)).toBe('off_topic');
    }
  );

  it.each([
    'What is the Observer design pattern?',
    'hi, what is the observer pattern?',
    'Write down the steps of the Singleton pattern',
    'Create a summary of chapter 2',
    'Explain how to write a poem',
  ])('plain question: %s', (t) => {
    expect(quickRoute(t)).toBe('question');
  });
});

describe('needsSupervisor', () => {
  it('is only needed when there is context to resolve', () => {
    expect(needsSupervisor({ history: [], summary: '' })).toBe(false);
    expect(needsSupervisor({ history: [{ role: 'user', content: 'x' }], summary: '' })).toBe(true);
    expect(needsSupervisor({ history: [], summary: 'We discussed X.' })).toBe(true);
    expect(needsSupervisor()).toBe(false);
  });
});