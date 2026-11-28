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

function detectSectionIdFromCell($, cell) {
  const txt = cleanText($(cell).text()).toLowerCase();
  const imgAlt = cleanText($(cell).find('img').attr('alt') || '').toLowerCase();
  const imgTitle = cleanText($(cell).find('img').attr('title') || '').toLowerCase();
  const imgSrc = cleanText($(cell).find('img').attr('src') || '').toLowerCase();
  const combined = `${txt} ${imgAlt} ${imgTitle} ${imgSrc}`;

  return SECTION_IDS.find((id) => combined.includes(id.toLowerCase())) || null;
}

function detectEpisode(text) {
  const lower = (text || '').toLowerCase();
  if (
    lower.includes('episode 1') ||
    lower.includes('ep1') ||
    lower.includes('forest') ||
    lower.includes('cave') ||
    lower.includes('mine') ||
    lower.includes('ruins')
  ) {
    return 'Ep 1';
  }
  if (
    lower.includes('episode 2') ||
    lower.includes('ep2') ||
    lower.includes('vr temple') ||
    lower.includes('spaceship') ||
    lower.includes('central control') ||
    lower.includes('seabed') ||
    lower.includes('tower') ||
    lower.includes('jungle') ||
    lower.includes('mountain') ||
    lower.includes('seaside')
  ) {
    return 'Ep 2';
  }
  if (
    lower.includes('episode 4') ||
    lower.includes('ep4') ||
    lower.includes('crater') ||
    lower.includes('subterranean desert') ||
    lower.includes('desert')
  ) {
    return 'Ep 4';
  }
  return 'Unknown';
}

function parseCellLines($, cell) {
  // Replace <br> with newlines so multi-line cells stay separated
  const clone = $(cell).clone();
  clone.find('br').replaceWith('\n');
  const raw = clone.text();
  const lines = raw
    .split(/\n+/)
    .map((l) => cleanText(l))
    .filter((l) => l && l !== '-' && l !== '—' && l.toLowerCase() !== 'none');

  if (lines.length === 0) return [];

  const results = [];
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    // Case 1: "Item Name 1/1050" or "Item Name (1/1050)" on one line
    const rateMatch = line.match(/\(?\s*(\d+\s*\/\s*[\d,.]+)\s*\)?$/);
    if (rateMatch) {
      const rate = rateMatch[1].replace(/\s+/g, '');
      const item = cleanText(line.slice(0, rateMatch.index));
      if (item) {
        results.push({ item, rate });
        continue;
      }
      // Case 2: Rate was on its own line after Item Name
      if (results.length > 0 && !results[results.length - 1].rate) {
        results[results.length - 1].rate = rate;
        continue;
      }
    }
    // Case 3: Item name without rate on this line (rate might be on next line)
    if (!/^\d+\s*\/\s*[\d,.]+$/.test(line)) {
      results.push({ item: line, rate: null });
    }
  }

  return results;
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

      // Detect header row containing Section IDs (via text or <img> alt/title/src)
      const detectedIds = cells
        .map((__, el) => detectSectionIdFromCell($, el))
        .get();
      if (detectedIds.filter(Boolean).length >= 5) {
        columnMap = {};
        detectedIds.forEach((id, idx) => {
          if (id) columnMap[idx] = id;
        });
        return;
      }

      // Single-cell section/area banner row
      if (cells.length === 1 || (cells.attr('colspan') && Number(cells.attr('colspan')) >= 5)) {
        const banner = cleanText($(cells[0]).text());
        if (banner) {
          currentArea = banner;
          const ep = detectEpisode(banner);
          if (ep !== 'Unknown') currentEpisode = ep;
        }
        return;
      }

      if (!columnMap) return;

      const enemy = cleanText($(cells[0]).text());
      if (!enemy) return;

      for (const [colIndexStr, sectionId] of Object.entries(columnMap)) {
        const colIndex = Number(colIndexStr);
        if (colIndex >= cells.length) continue;
        const parsedItems = parseCellLines($, cells[colIndex]);
        for (const parsed of parsedItems) {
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
      }
    });

  return rows;
}

async function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function fetchDifficulty(diff) {
  const url = `https://ephinea.pioneer2.net/drop-charts/${diff.slug}/`;
  console.log(`Fetching ${diff.key} from ${url}...`);

  let res;
  for (let attempt = 1; attempt <= 2; attempt++) {
    res = await fetch(url, {
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
        Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.9',
        Referer: 'https://ephinea.pioneer2.net/',
      },
    });
    if (res.ok) break;
    if (res.status === 403 || res.status === 429) {
      await sleep(2000 * attempt);
    } else {
      break;
    }
  }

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
    await sleep(1200);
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
