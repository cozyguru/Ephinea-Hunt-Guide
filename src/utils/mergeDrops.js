import curatedItems from '../data/curated.json';
import syncedDrops from '../data/drops.json';
import itemImages from '../data/item-images.json';

function normalizeName(name) {
  return (name || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

function cleanArea(area, ep) {
  const trimmed = (area || '').trim();
  if (!trimmed) return '';
  if (/^episode\s*[124]$/i.test(trimmed)) return '';
  if (ep && trimmed.toLowerCase() === ep.toLowerCase()) return '';
  return trimmed;
}

function groupSyncedDrops(entries, curatedDrops = []) {
  const grouped = new Map();
  for (const m of entries) {
    let resolvedRate = m.rate;
    if (!resolvedRate && curatedDrops.length > 0) {
      const match = curatedDrops.find(
        (cd) =>
          cd.difficulty === m.difficulty &&
          cd.sectionIds.includes(m.sectionId) &&
          m.enemy.toLowerCase().includes(cd.enemy.toLowerCase())
      );
      if (match?.rate) resolvedRate = match.rate;
    }

    const cleanedArea = cleanArea(m.area, m.episode);
    const gKey = `${m.difficulty}|${m.enemy}|${cleanedArea}|${resolvedRate || ''}`;
    if (!grouped.has(gKey)) {
      grouped.set(gKey, {
        difficulty: m.difficulty,
        sectionIds: [],
        enemy: m.enemy,
        area: cleanedArea,
        ep: m.episode,
        rate: resolvedRate || 'Rare',
      });
    }
    const group = grouped.get(gKey);
    if (!group.sectionIds.includes(m.sectionId)) {
      group.sectionIds.push(m.sectionId);
    }
  }
  return Array.from(grouped.values());
}

/**
 * Merges curated item metadata (tiers, best quests, class tags, why hunt)
 * with synced Ephinea drop-chart entries and cached Wiki item images.
 */
export function buildHuntCatalog() {
  const syncedEntries = Array.isArray(syncedDrops?.entries) ? syncedDrops.entries : [];
  const imageMap = itemImages?.items || {};

  const syncedByItem = new Map();
  for (const entry of syncedEntries) {
    const key = normalizeName(entry.item);
    if (!syncedByItem.has(key)) syncedByItem.set(key, []);
    syncedByItem.get(key).push(entry);
  }

  const curatedKeys = new Set();

  const mergedCurated = curatedItems.map((item) => {
    const key = normalizeName(item.item);
    curatedKeys.add(key);
    const liveMatches = syncedByItem.get(key) || [];

    return {
      ...item,
      imageUrl: imageMap[item.item] || null,
      isCurated: true,
      drops:
        liveMatches.length > 0
          ? groupSyncedDrops(liveMatches, item.drops || [])
          : item.drops || [],
    };
  });

  const uncuratedItems = [];
  for (const [key, entries] of syncedByItem.entries()) {
    if (curatedKeys.has(key)) continue;
    const displayName = entries[0].item;
    uncuratedItems.push({
      item: displayName,
      category: 'Rare Drop',
      tier: 'B',
      classes: ['HU', 'RA', 'FO'],
      why: '',
      wikiSlug: encodeURIComponent(displayName.replace(/\s+/g, '_')),
      imageUrl: imageMap[displayName] || null,
      quests: [],
      isCurated: false,
      drops: groupSyncedDrops(entries),
    });
  }

  return [...mergedCurated, ...uncuratedItems];
}

export function getSyncMetadata() {
  return {
    lastSynced: syncedDrops?.lastSynced || null,
    totalEntries: syncedDrops?.totalEntries || 0,
    countsByDifficulty: syncedDrops?.countsByDifficulty || null,
  };
}
