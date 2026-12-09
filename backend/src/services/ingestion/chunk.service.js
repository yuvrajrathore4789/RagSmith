const SIZE = 1000; // characters, roughly 250 tokens
const OVERLAP = 150;
const MIN_CHARS = 40;

function normalize(text) {
  return text
    .replace(/\r/g, '')
    .replace(/[ \t]+/g, ' ')
    .replace(/ ?\n ?/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

// Split one page into overlapping windows, preferring paragraph / sentence boundaries.
function splitText(text) {
  const pieces = [];
  let start = 0;
  while (start < text.length) {
    let end = Math.min(start + SIZE, text.length);
    if (end < text.length) {
      const window = text.slice(start, end);
      const cut = Math.max(window.lastIndexOf('\n\n'), window.lastIndexOf('. '), window.lastIndexOf('\n'));
      if (cut > SIZE * 0.5) end = start + cut + 1;
    }
    const piece = text.slice(start, end).trim();
    if (piece.length >= MIN_CHARS) pieces.push(piece);
    if (end >= text.length) break;
    start = Math.max(end - OVERLAP, start + 1);
  }
  return pieces;
}

// Chunks never cross a page boundary, so every chunk has an exact page number.
export function chunkPages(pages) {
  const chunks = [];
  for (const { page, text } of pages) {
    for (const piece of splitText(normalize(text))) {
      chunks.push({ chunkIndex: chunks.length, page, text: piece });
    }
  }
  return chunks;
}