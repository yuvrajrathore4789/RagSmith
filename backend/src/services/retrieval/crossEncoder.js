import { AutoTokenizer, AutoModelForSequenceClassification } from '@huggingface/transformers';

const MODEL = 'Xenova/ms-marco-MiniLM-L-6-v2';
let loading = null;

export function loadCrossEncoder() {
  loading ??= Promise.all([
    AutoTokenizer.from_pretrained(MODEL),
    AutoModelForSequenceClassification.from_pretrained(MODEL, { dtype: 'q8' }),
  ]).catch((err) => {
    loading = null; // try again on the next request
    throw err;
  });
  return loading;
}

// One raw relevance score (logit) per passage. Higher is better, and it can be negative.
export async function scorePairs(query, passages) {
  const [tokenizer, model] = await loadCrossEncoder();
  const inputs = tokenizer(new Array(passages.length).fill(query), {
    text_pair: passages,
    padding: true,
    truncation: true,
  });
  const { logits } = await model(inputs);
  return logits.tolist().map((row) => row[0]);
}