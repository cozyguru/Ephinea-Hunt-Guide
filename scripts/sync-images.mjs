import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CURATED_PATH = path.resolve(__dirname, '../src/data/curated.json');
const DROPS_PATH = path.resolve(__dirname, '../src/data/drops.json');
const OUTPUT_PATH = path.resolve(__dirname, '../src/data/item-images.json');

const SECTION_IDS = [
  'Viridia',
  'Greenill',
  'Skyly',
  'Bluefull',
  'Purplenum',
  'Pinkal',
  'Redria',
  'Oran',
  'Yellowboze',
  'Whitill',
];

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function fetchWikiPageImages(titles) {
  const url = new URL('https://wiki.pioneer2.net/w/api.php');
  url.searchParams.set('action', 'query');
  url.searchParams.set('titles', titles.join('|'));
  url.searchParams.set('prop', 'pageimages');
  url.searchParams.set('pithumbsize', '128');
  url.searchParams.set('redirects', '1');
  url.searchParams.set('format', 'json');

  const res = await fetch(url, {
    headers: {
      'User-Agent': 'EphineaHuntGuideBot/1.0 (+https://github.com/cozyguru/ephinea-hunt-guide)',
      Accept: 'application/json',
    },
  });

  if (!res.ok) {
    throw new Error(`Wiki API HTTP ${res.status}`);
  }

  return res.json();
}

async function main() {
  let existing = { lastSynced: null, sectionIds: {}, items: {} };
  try {
    existing = JSON.parse(await fs.readFile(OUTPUT_PATH, 'utf8'));
  } catch {
    // No existing file
  }

  const curated = JSON.parse(await fs.readFile(CURATED_PATH, 'utf8'));
  const drops = JSON.parse(await fs.readFile(DROPS_PATH, 'utf8'));

  const itemNames = new Set();
  for (const c of curated) {
    if (c.item) itemNames.add(c.item);
  }
  for (const d of drops.entries || []) {
    if (d.item) itemNames.add(d.item);
  }

  const sectionIds = { ...(existing.sectionIds || {}) };
  const items = { ...(existing.items || {}) };

  // 1. Fetch Section ID icon thumbnails
  try {
    const data = await fetchWikiPageImages(SECTION_IDS);
    const pages = Object.values(data?.query?.pages || {});
    for (const p of pages) {
      if (p.title && p.thumbnail?.source) {
        const match = SECTION_IDS.find((id) => id.toLowerCase() === p.title.toLowerCase());
        if (match) sectionIds[match] = p.thumbnail.source;
      }
    }
    console.log(`Fetched ${Object.keys(sectionIds).length}/10 Section ID images.`);
  } catch (err) {
    console.warn(`Section ID image fetch warning: ${err.message}`);
  }

  // 2. Fetch Item thumbnails in batches of 40
  const allTitles = Array.from(itemNames);
  let fetchedItems = 0;

  for (let i = 0; i < allTitles.length; i += 40) {
    const batch = allTitles.slice(i, i + 40);
    try {
      const data = await fetchWikiPageImages(batch);
      const redirects = new Map();
      for (const r of data?.query?.redirects || []) {
        redirects.set(r.to, r.from);
      }
      const normalized = new Map();
      for (const n of data?.query?.normalized || []) {
        normalized.set(n.to, n.from);
      }

      const pages = Object.values(data?.query?.pages || {});
      for (const p of pages) {
        if (!p.thumbnail?.source) continue;
        const resolvedTitle = p.title;
        items[resolvedTitle] = p.thumbnail.source;
        const fromRedirect = redirects.get(resolvedTitle);
        if (fromRedirect) items[fromRedirect] = p.thumbnail.source;
        const fromNorm = normalized.get(resolvedTitle);
        if (fromNorm) items[fromNorm] = p.thumbnail.source;
        fetchedItems++;
      }
    } catch (err) {
      console.warn(`Batch ${i}-${i + 40} warning: ${err.message}`);
    }
    await sleep(300);
  }

  const output = {
    lastSynced: new Date().toISOString(),
    sectionIds,
    items,
  };

  await fs.writeFile(OUTPUT_PATH, JSON.stringify(output, null, 2) + '\n', 'utf8');
  console.log(`Saved ${Object.keys(items).length} item images (${fetchedItems} updated) to ${OUTPUT_PATH}`);
}

main();
