import { embedTexts } from '../src/services/llm/embedding.service.js';

const [vector] = await embedTexts(['hello world']);
console.log(`OK: got an embedding with ${vector.length} dimensions`);