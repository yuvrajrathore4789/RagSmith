import 'dotenv/config';
import Groq from 'groq-sdk';

const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });
const list = await groq.models.list();
console.log(list.data.map((m) => m.id).sort().join('\n'));