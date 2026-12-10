export const arg = (name, fallback = undefined) => {
  const i = process.argv.indexOf(`--${name}`);
  const next = process.argv[i + 1];
  return i > -1 && next && !next.startsWith('--') ? next : fallback;
};
export const flag = (name) => process.argv.includes(`--${name}`);