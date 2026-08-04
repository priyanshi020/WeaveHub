/* Tiny leveled logger — keeps output readable without pulling in a logging framework. */
const COLORS = {
  reset: '\x1b[0m',
  gray: '\x1b[90m',
  red: '\x1b[31m',
  yellow: '\x1b[33m',
  green: '\x1b[32m',
  cyan: '\x1b[36m',
};

const stamp = () => new Date().toISOString().slice(11, 23);

const write = (color, label, args) => {
  // eslint-disable-next-line no-console
  console.log(`${COLORS.gray}${stamp()}${COLORS.reset} ${color}${label}${COLORS.reset}`, ...args);
};

export const logger = {
  info: (...args) => write(COLORS.cyan, 'info ', args),
  warn: (...args) => write(COLORS.yellow, 'warn ', args),
  error: (...args) => write(COLORS.red, 'error', args),
  success: (...args) => write(COLORS.green, 'ok   ', args),
  debug: (...args) => {
    if (process.env.NODE_ENV !== 'production') write(COLORS.gray, 'debug', args);
  },
};

export default logger;
