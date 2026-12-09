// Masks personal data before it reaches the LLM or the logs. Returns counts per type, never the values.
function luhnValid(digits) {
  let sum = 0;
  let double = false;
  for (let i = digits.length - 1; i >= 0; i--) {
    let d = Number(digits[i]);
    if (double) {
      d *= 2;
      if (d > 9) d -= 9;
    }
    sum += d;
    double = !double;
  }
  return sum % 10 === 0;
}

export function maskPii(text) {
  const found = {};
  const mask = (type) => () => {
    found[type] = (found[type] || 0) + 1;
    return `[${type}]`;
  };
  let out = text;

  out = out.replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, mask('EMAIL'));

  // card numbers: 13-19 digits that pass the Luhn checksum
  out = out.replace(/(?<!\d)(?:\d[ -]?){12,18}\d(?!\d)/g, (match) => {
    const digits = match.replace(/\D/g, '');
    if (digits.length < 13 || digits.length > 19 || !luhnValid(digits)) return match;
    return mask('CARD')();
  });

  // Indian mobile numbers (optionally +91 / 0 prefix, optional space after the first 5 digits)
  out = out.replace(/(?<!\d)(?:\+91[ -]?|0)?[6-9]\d{4}[ -]?\d{5}(?!\d)/g, mask('PHONE'));
  // other international numbers written with a + prefix
  out = out.replace(/\+\d{1,3}[ -]?\d{2,5}[ -]?\d{3,4}[ -]?\d{3,4}(?!\d)/g, mask('PHONE'));

  // Aadhaar: 12 digits, optionally grouped 4-4-4
  out = out.replace(/(?<!\d[ -]?)[2-9]\d{3}[ -]?\d{4}[ -]?\d{4}(?![ -]?\d)/g, mask('AADHAAR'));
  // PAN: 5 letters, 4 digits, 1 letter
  out = out.replace(/\b[A-Z]{5}\d{4}[A-Z]\b/g, mask('PAN'));

  return { text: out, found };
}