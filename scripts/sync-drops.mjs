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
  const clone = $(cell).clone();
  clone.find('br').replaceWith('\n');
  const raw = clone.text();
  const lines = raw
    .split(/\n+/)
    .map((l) => cleanText(l))
    .filter((l) => l && l !== '-' && l !== '—' && l.toLowerCase() !== 'none');

  if (lines.length === 0) return [];

  // Check if the cell or a child element carries a tooltip rate (e.g. title="1/1050")
  const tooltipText = [
    $(cell).attr('title'),
    $(cell).attr('data-original-title'),
    $(cell).find('[title]').first().attr('title'),
    $(cell).find('[data-original-title]').first().attr('data-original-title'),
  ]
    .filter(Boolean)
    .join(' ');
  const tooltipRateMatch = tooltipText.match(/(\d+\s*\/\s*[\d,.]+)/);
  const fallbackTooltipRate = tooltipRateMatch ? tooltipRateMatch[1].replace(/\s+/g, '') : null;

  const results = [];
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const rateMatch = line.match(/\(?\s*(\d+\s*\/\s*[\d,.]+)\s*\)?$/);
    if (rateMatch) {
      const rate = rateMatch[1].replace(/\s+/g, '');
      const item = cleanText(line.slice(0, rateMatch.index));
      if (item) {
        results.push({ item, rate });
        continue;
      }
      if (results.length > 0 && !results[results.length - 1].rate) {
        results[results.length - 1].rate = rate;
        continue;
      }
    }
    if (!/^\d+\s*\/\s*[\d,.]+$/.test(line)) {
      results.push({ item: line, rate: fallbackTooltipRate });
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

  const res = await fetch(url, {
    headers: {
      'User-Agent': 'EphineaHuntGuideBot/1.0 (+https://github.com/cozyguru/ephinea-hunt-guide)',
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

  // Group existing entries by difficulty so partial failures never wipe other difficulties
  const byDifficulty = new Map();
  for (const diff of DIFFICULTIES) {
    byDifficulty.set(
      diff.key,
      (existing.entries || []).filter((e) => e.difficulty === diff.key)
    );
  }

  let updatedCount = 0;

  for (const diff of DIFFICULTIES) {
    try {
      const entries = await fetchDifficulty(diff);
      if (entries.length > 0) {
        byDifficulty.set(diff.key, entries);
        updatedCount++;
      } else {
        console.warn(`  0 entries parsed for ${diff.key}; keeping existing ${byDifficulty.get(diff.key).length} entries.`);
      }
    } catch (err) {
      console.error(`  Failed to sync ${diff.key}: ${err.message} (keeping existing ${byDifficulty.get(diff.key).length} entries)`);
    }
    await sleep(2500);
  }

  const merged = DIFFICULTIES.flatMap((d) => byDifficulty.get(d.key) || []);

  if (merged.length === 0) {
    console.warn('No entries available; leaving drops.json untouched.');
    return;
  }

  const countsByDiff = Object.fromEntries(
    DIFFICULTIES.map((d) => [d.key, (byDifficulty.get(d.key) || []).length])
  );

  const output = {
    lastSynced: updatedCount > 0 ? new Date().toISOString() : existing.lastSynced,
    source: 'https://ephinea.pioneer2.net/drop-charts/',
    totalEntries: merged.length,
    countsByDifficulty: countsByDiff,
    entries: merged,
  };

  await fs.mkdir(path.dirname(OUTPUT_PATH), { recursive: true });
  await fs.writeFile(OUTPUT_PATH, JSON.stringify(output, null, 2) + '\n', 'utf8');
  console.log(`Saved ${merged.length} drop entries to ${OUTPUT_PATH}`, countsByDiff);
}

main();
