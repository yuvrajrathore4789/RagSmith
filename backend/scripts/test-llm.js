import { generate } from '../src/services/llm/llm.service.js';

for (const tier of ['fast', 'strong']) {
  const res = await generate({
    tier,
    messages: [{ role: 'user', content: 'Reply with the single word: ok' }],
    maxTokens: 20,
  });
  console.log(`${tier}: provider=${res.provider} model=${res.model} text=${JSON.stringify(res.text)} tokens=${res.usage.promptTokens}+${res.usage.completionTokens}`);
}

const json = await generate({
  tier: 'fast',
  json: true,
  messages: [{ role: 'user', content: 'Return a JSON object with one key "ok" set to true.' }],
  maxTokens: 50,
});
console.log(`json: provider=${json.provider} text=${json.text}`);