import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as cheerio from 'cheerio';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUTPUT_PATH = path.resolve(__dirname, '../src/data/drops.json');

const DIFFICULTIES = [
  { key: 'Normal', slug: 'normal' },
  { key: 'Hard', slug: 'hard' },
  { key: 'Very Hard', slug: 'very-hard' },
  { key: 'Ultimate', slug: 'ultimate' },
];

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

function cleanText(text) {
  return (text || '').replace(/\s+/g, ' ').trim();
}

function detectEpisode(text) {
  const lower = (text || '').toLowerCase();
  if (lower.includes('episode 1') || lower.includes('ep1') || lower.includes('forest') || lower.includes('cave') || lower.includes('mine') || lower.includes('ruins')) {
    return 'Ep 1';
  }
  if (lower.includes('episode 2') || lower.includes('ep2') || lower.includes('vr temple') || lower.includes('spaceship') || lower.includes('central control') || lower.includes('seabed') || lower.includes('tower')) {
    return 'Ep 2';
  }
  if (lower.includes('episode 4') || lower.includes('ep4') || lower.includes('crater') || lower.includes('subterranean desert')) {
    return 'Ep 4';
  }
  return 'Unknown';
}

function parseCell(cellText) {
  const text = cleanText(cellText);
  if (!text || text === '-' || text === '—' || text.toLowerCase() === 'none') {
    return null;
  }
  // Match trailing rate like "1/1050" or "1 / 1,050" or "(1/1050)"
  const rateMatch = text.match(/\(?\s*(\d+\s*\/\s*[\d,.]+)\s*\)?$/);
  if (rateMatch) {
    const rate = rateMatch[1].replace(/\s+/g, '');
    const item = cleanText(text.slice(0, rateMatch.index));
    if (item) {
      return { item, rate };
    }
  }
  return { item: text, rate: null };
}

function parseDropTable($, table, difficulty, fallbackContext) {
  const rows = [];
  let columnMap = null;
  let currentArea = fallbackContext.area || '';
  let currentEpisode = fallbackContext.episode || 'Unknown';

  $(table)
    .find('tr')
    .each((_, tr) => {
      const cells = $(tr).children('th, td');
      if (cells.length === 0) return;

      const cellTexts = cells.map((__, el) => cleanText($(el).text())).get();

      // Detect header row containing Section IDs
      const foundIds = SECTION_IDS.map((id) =>
        cellTexts.findIndex((txt) => txt.toLowerCase() === id.toLowerCase())
      );
      if (foundIds.filter((idx) => idx !== -1).length >= 5) {
        columnMap = {};
        SECTION_IDS.forEach((id, i) => {
          if (foundIds[i] !== -1) columnMap[foundIds[i]] = id;
        });
        return;
      }

      // Single-cell section/area banner row
      if (cells.length === 1 || (cells.attr('colspan') && Number(cells.attr('colspan')) >= 5)) {
        const banner = cellTexts[0];
        if (banner) {
          currentArea = banner;
          const ep = detectEpisode(banner);
          if (ep !== 'Unknown') currentEpisode = ep;
        }
        return;
      }

      if (!columnMap) return;

      // Enemy / Box name is usually the first non-ID column
      const enemy = cellTexts[0];
      if (!enemy) return;

      for (const [colIndexStr, sectionId] of Object.entries(columnMap)) {
        const colIndex = Number(colIndexStr);
        if (colIndex >= cellTexts.length) continue;
        const parsed = parseCell(cellTexts[colIndex]);
        if (!parsed) continue;

        rows.push({
          difficulty,
          episode: currentEpisode !== 'Unknown' ? currentEpisode : detectEpisode(currentArea),
          area: currentArea,
          enemy,
          sectionId,
          item: parsed.item,
          rate: parsed.rate,
        });
      }
    });

  return rows;
}

async function fetchDifficulty(diff) {
  const url = `https://ephinea.pioneer2.net/drop-charts/${diff.slug}/`;
  console.log(`Fetching ${diff.key} from ${url}...`);
  const res = await fetch(url, {
    headers: {
      'User-Agent': 'EphineaHuntGuideBot/1.0 (+https://github.com)',
      Accept: 'text/html',
    },
  });

  if (!res.ok) {
    throw new Error(`HTTP ${res.status} fetching ${url}`);
  }

  const html = await res.text();
  const $ = cheerio.load(html);
  const allRows = [];

  $('table').each((_, table) => {
    const prevHeading = cleanText($(table).prevAll('h1, h2, h3, h4').first().text());
    const context = {
      area: prevHeading,
      episode: detectEpisode(prevHeading),
    };
    const parsed = parseDropTable($, table, diff.key, context);
    allRows.push(...parsed);
  });

  console.log(`  Parsed ${allRows.length} entries for ${diff.key}`);
  return allRows;
}

async function main() {
  let existing = { lastSynced: null, source: 'ephinea.pioneer2.net', entries: [] };
  try {
    const raw = await fs.readFile(OUTPUT_PATH, 'utf8');
    existing = JSON.parse(raw);
  } catch {
    // No existing file yet
  }

  const collected = [];
  let hadError = false;

  for (const diff of DIFFICULTIES) {
    try {
      const entries = await fetchDifficulty(diff);
      collected.push(...entries);
    } catch (err) {
      hadError = true;
      console.error(`Failed to sync ${diff.key}: ${err.message}`);
    }
  }

  if (collected.length === 0) {
    console.warn('No entries collected; preserving existing drops.json.');
    if (hadError && existing.entries.length === 0) {
      process.exitCode = 1;
    }
    return;
  }

  const output = {
    lastSynced: new Date().toISOString(),
    source: 'https://ephinea.pioneer2.net/drop-charts/',
    totalEntries: collected.length,
    entries: collected,
  };

  await fs.mkdir(path.dirname(OUTPUT_PATH), { recursive: true });
  await fs.writeFile(OUTPUT_PATH, JSON.stringify(output, null, 2) + '\n', 'utf8');
  console.log(`Saved ${collected.length} drop entries to ${OUTPUT_PATH}`);
}

main();
