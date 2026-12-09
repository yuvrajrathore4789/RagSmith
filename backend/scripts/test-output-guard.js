import { verifyAnswer } from '../src/services/guardrails/output.guard.js';

const chunks = [
  { docName: 'demo.pdf', page: 1, text: 'The Observer pattern lets a subject notify many observers when its state changes.' },
];

const cases = {
  'A grounded answer': 'The Observer pattern lets a subject notify observers when its state changes [1].',
  'An invented claim': 'The Observer pattern was invented in 1994 by Alan Turing [1].',
  'A fake citation': 'Observers are notified when the subject changes [2].',
  'No citation at all': 'Observers are notified when the subject changes.',
};

for (const [name, answer] of Object.entries(cases)) {
  const v = await verifyAnswer({ answer, chunks });
  console.log(`${name}: passed=${v.passed} grounding=${v.grounding} unsupported=${JSON.stringify(v.unsupportedClaims)} invalid=${JSON.stringify(v.invalidCitations)} noCitations=${v.noCitations}`);
}