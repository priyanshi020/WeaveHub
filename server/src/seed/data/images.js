/**
 * Image pool for seeded products.
 *
 * Every URL here has been checked to resolve, and each one depicts textile
 * material appropriate to the categories it is mapped to. Product galleries are
 * assembled from this pool rather than random remote URLs so a fresh seed never
 * renders a broken or nonsensical image.
 */

import { CATEGORIES } from '../../config/constants.js';

const w = (id, width = 900) =>
  `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=${width}&q=72`;

/** The curated shot for each category, reused from the marketplace taxonomy. */
const BY_CATEGORY = Object.fromEntries(CATEGORIES.map((c) => [c.slug, c.image]));

const RAW = {
  cotton: '1620799140408-edc6dcb6d633',
  silk: '1558769132-cb1aea458c5e',
  linen: '1523381210434-271e8be1f52b',
  denim: '1541099649105-f69ad21f3246',
  wool: '1516762689617-e1cffcef479d',
  synthetic: '1594633312681-425c7b97ccd1',
  knits: '1489987707025-afc232f7ea0f',
  technical: '1558618666-fcd25c85cd64',
  home: '1567016432779-094069958ea5',
  sustainable: '1542601906990-b4d3fb778b09',
};

/**
 * Categories whose imagery reads correctly for one another, so a listing can
 * vary its hero shot without showing denim on a silk product page.
 */
const COMPATIBLE = {
  cotton: ['cotton', 'sustainable'],
  silk: ['silk'],
  linen: ['linen', 'home'],
  denim: ['denim'],
  wool: ['wool'],
  synthetic: ['synthetic', 'technical'],
  knits: ['knits'],
  technical: ['technical', 'synthetic'],
  home: ['home', 'linen'],
  sustainable: ['sustainable', 'cotton'],
};

/** Detail shots that suit any material — used as second and third gallery slides. */
const NEUTRAL = ['cotton', 'linen', 'knits', 'home', 'sustainable', 'wool'];

/**
 * Builds a three-shot gallery for a product.
 * @param {string} category product category slug
 * @param {number} index    position within its category, for hero variety
 * @param {string} name     used for alt text
 */
export function galleryFor(category, index = 0, name = 'Fabric') {
  const family = COMPATIBLE[category] ?? [category];
  const hero = family[index % family.length];

  const details = NEUTRAL.filter((c) => c !== hero);
  const second = details[(index * 2 + 1) % details.length];
  const third = details[(index * 3 + 2) % details.length];

  return [
    { url: w(RAW[hero] ?? RAW.cotton), alt: `${name} — full roll` },
    { url: w(RAW[second], 700), alt: `${name} — weave detail` },
    { url: w(RAW[third], 700), alt: `${name} — drape and handle` },
  ];
}

export const categoryImage = (slug) => BY_CATEGORY[slug] ?? w(RAW.cotton);

/** Storefront cover art for suppliers, keyed by their primary material. */
export const coverFor = (slug) => w(RAW[slug] ?? RAW.cotton, 1600);

export default { galleryFor, categoryImage, coverFor };
