import curatedItems from '../data/curated.json';
import syncedDrops from '../data/drops.json';

function normalizeName(name) {
  return (name || '').toLowerCase().replace(/\s+/g, ' ').trim();
}

/**
 * Merges curated item metadata (tiers, best quests, class tags, why hunt)
 * with synced Ephinea drop-chart entries when available.
 */
export function buildHuntCatalog() {
  const syncedEntries = Array.isArray(syncedDrops?.entries) ? syncedDrops.entries : [];

  // Index synced drops by normalized item name
  const syncedByItem = new Map();
  for (const entry of syncedEntries) {
    const key = normalizeName(entry.item);
    if (!syncedByItem.has(key)) syncedByItem.set(key, []);
    syncedByItem.get(key).push(entry);
  }

  return curatedItems.map((item) => {
    const key = normalizeName(item.item);
    const liveMatches = syncedByItem.get(key) || [];

    // If synced drops exist for this item, group them into our drop format;
    // otherwise use the built-in curated drop entries so the app works offline/out of the box.
    let drops = item.drops || [];
    if (liveMatches.length > 0) {
      const grouped = new Map();
      for (const m of liveMatches) {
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
      drops = Array.from(grouped.values());
    }

    return {
      ...item,
      drops,
    };
  });
}

export function getSyncMetadata() {
  return {
    lastSynced: syncedDrops?.lastSynced || null,
    totalEntries: syncedDrops?.totalEntries || 0,
  };
}
