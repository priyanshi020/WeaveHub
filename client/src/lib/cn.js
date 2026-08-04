import clsx from 'clsx';

/**
 * Class name helper. `clsx` alone is enough here because component variants are
 * composed from disjoint token sets rather than overlapping Tailwind utilities.
 */
export const cn = (...inputs) => clsx(inputs);

export default cn;
