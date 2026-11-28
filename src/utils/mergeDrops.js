import curatedItems from '../data/curated.json';
import syncedDrops from '../data/drops.json';

function normalizeName(name) {
  return (name || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

function groupSyncedDrops(entries) {
  const grouped = new Map();
  for (const m of entries) {
    const gKey = `${m.difficulty}|${m.enemy}|${m.area}|${m.rate || ''}`;
    if (!grouped.has(gKey)) {
      grouped.set(gKey, {
        difficulty: m.difficulty,
        sectionIds: [],
        enemy: m.enemy,
        area: m.area,
        ep: m.episode,
        rate: m.rate || 'Check Wiki',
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
 * with synced Ephinea drop-chart entries. Also exposes uncurated synced items
 * when drops.json is populated so no Ephinea drop is hidden.
 */
export function buildHuntCatalog() {
  const syncedEntries = Array.isArray(syncedDrops?.entries) ? syncedDrops.entries : [];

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
      isCurated: true,
      drops: liveMatches.length > 0 ? groupSyncedDrops(liveMatches) : item.drops || [],
    };
  });

  // Include all additional items from synced Ephinea drop tables
  const uncuratedItems = [];
  for (const [key, entries] of syncedByItem.entries()) {
    if (curatedKeys.has(key)) continue;
    const displayName = entries[0].item;
    uncuratedItems.push({
      item: displayName,
      category: 'Rare Drop',
      tier: 'B',
      classes: ['HU', 'RA', 'FO'],
      why: 'Synced from Ephinea drop charts.',
      wikiSlug: encodeURIComponent(displayName.replace(/\s+/g, '_')),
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
  };
}
