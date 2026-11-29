import { useEffect, useMemo, useState } from 'react';
import {
  Compass,
  ExternalLink,
  Map as MapIcon,
  Search,
  Sparkles,
  Table2,
  X,
} from 'lucide-react';
import ItemIcon from './components/ItemIcon.jsx';
import SectionIdCrest from './components/SectionIdCrest.jsx';
import {
  CATEGORIES,
  CLASSES,
  DIFFICULTIES,
  EPISODES,
  POPULAR_QUESTS,
  SECTION_IDS,
  TIERS,
} from './data/constants.js';
import { buildHuntCatalog, getSyncMetadata } from './utils/mergeDrops.js';

const STORAGE_KEY = 'ephinea-hunt-guide:prefs';
const EPISODE_ORDER = ['Ep 1', 'Ep 2', 'Ep 4', 'Unknown'];
const EPISODE_LABELS = {
  'Ep 1': 'Episode 1',
  'Ep 2': 'Episode 2',
  'Ep 4': 'Episode 4',
  Unknown: 'Other Areas',
};

function loadPrefs() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export default function App() {
  const initialPrefs = useMemo(() => loadPrefs(), []);
  const catalog = useMemo(() => buildHuntCatalog(), []);
  const syncMeta = useMemo(() => getSyncMetadata(), []);

  const [mode, setMode] = useState('guide'); // 'guide' | 'quests' | 'chart' | 'lookup'
  const [sectionId, setSectionId] = useState(initialPrefs.sectionId || 'Whitill');
  const [difficulty, setDifficulty] = useState(initialPrefs.difficulty || 'Ultimate');
  const [episode, setEpisode] = useState('All');
  const [category, setCategory] = useState('All');
  const [playerClass, setPlayerClass] = useState('All');
  const [tier, setTier] = useState('All');
  const [selectedQuest, setSelectedQuest] = useState(POPULAR_QUESTS[0].id);
  const [search, setSearch] = useState('');
  const [modalItem, setModalItem] = useState(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ sectionId, difficulty }));
    } catch {
      // Ignore storage quota errors
    }
  }, [sectionId, difficulty]);

  const activeIdObj = SECTION_IDS.find((s) => s.id === sectionId);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();

    return catalog
      .map((item) => {
        const matchingDrops = (item.drops || []).filter((d) => {
          if (mode !== 'lookup' && d.difficulty !== difficulty) return false;
          if (mode !== 'lookup' && sectionId !== 'All' && !d.sectionIds.includes(sectionId)) {
            return false;
          }
          if (episode !== 'All' && d.ep !== episode) return false;
          return true;
        });

        return { ...item, matchingDrops };
      })
      .filter((item) => {
        if (item.matchingDrops.length === 0) return false;
        if (category !== 'All' && item.category !== category) return false;
        if (playerClass !== 'All' && !(item.classes || []).includes(playerClass)) return false;
        if (tier !== 'All' && item.tier !== tier) return false;

        if (mode === 'quests') {
          const questInfo = POPULAR_QUESTS.find((pq) => pq.id === selectedQuest);
          const matchesQuest = (item.quests || []).some(
            (iq) =>
              iq.name.toLowerCase().includes(selectedQuest.toLowerCase()) ||
              (questInfo && questInfo.name.toLowerCase().includes(iq.name.toLowerCase()))
          );
          if (!matchesQuest) return false;
        }

        if (q) {
          const hay = [
            item.item,
            item.why,
            item.category,
            ...(item.quests || []).map((x) => `${x.name} ${x.note}`),
            ...item.matchingDrops.map((d) => `${d.enemy} ${d.area}`),
          ]
            .join(' ')
            .toLowerCase();
          if (!hay.includes(q)) return false;
        }

        return true;
      });
  }, [
    catalog,
    mode,
    sectionId,
    difficulty,
    episode,
    category,
    playerClass,
    tier,
    selectedQuest,
    search,
  ]);

  // Separate curated hunts (cards) from uncurated synced drops (compact table)
  const curatedItems = useMemo(
    () => filteredItems.filter((i) => i.isCurated),
    [filteredItems]
  );
  const rawItems = useMemo(
    () => filteredItems.filter((i) => !i.isCurated),
    [filteredItems]
  );

  // Group items by Episode for clean scanning
  const groupByEpisode = (items) => {
    const groups = new Map();
    for (const ep of EPISODE_ORDER) groups.set(ep, []);
    for (const item of items) {
      const epsInItem = new Set(item.matchingDrops.map((d) => d.ep || 'Unknown'));
      for (const ep of epsInItem) {
        const bucket = groups.has(ep) ? ep : 'Unknown';
        groups.get(bucket).push({
          ...item,
          matchingDrops: item.matchingDrops.filter((d) => (d.ep || 'Unknown') === ep),
        });
      }
    }
    return EPISODE_ORDER.filter((ep) => groups.get(ep).length > 0).map((ep) => ({
      ep,
      label: EPISODE_LABELS[ep] || ep,
      items: groups.get(ep),
    }));
  };

  const curatedByEpisode = useMemo(() => groupByEpisode(curatedItems), [curatedItems]);
  const allByEpisode = useMemo(() => groupByEpisode(filteredItems), [filteredItems]);

  const renderCard = (item) => (
    <article key={`${item.item}-${item.matchingDrops[0]?.ep}`} className="hunt-card">
      <div className="card-top">
        <div className="card-title-wrap">
          <ItemIcon item={item.item} category={item.category} imageUrl={item.imageUrl} />
          <button className="card-title-btn" onClick={() => setModalItem(item)}>
            {item.item}
          </button>
        </div>
        <div className="card-actions">
          <span className={`badge tier-${item.tier}`}>Tier {item.tier}</span>
          {item.wikiSlug && (
            <a
              className="wiki-icon-btn"
              href={`https://wiki.pioneer2.net/w/${item.wikiSlug}`}
              target="_blank"
              rel="noreferrer"
              title="Open on Ephinea Wiki"
            >
              <ExternalLink size={13} />
            </a>
          )}
        </div>
      </div>

      {item.why && <p className="why-text">{item.why}</p>}

      <div className="drop-list">
        {item.matchingDrops.map((d, idx) => (
          <div key={idx} className="drop-row">
            <div className="drop-source">
              <span className="drop-enemy">{d.enemy}</span>
              {(d.area || mode === 'lookup' || sectionId === 'All') && (
                <span className="drop-area">
                  {[
                    d.area,
                    mode === 'lookup' || sectionId === 'All'
                      ? `${d.difficulty} (${d.sectionIds.join(', ')})`
                      : '',
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </span>
              )}
            </div>
            <span className="drop-rate">{d.rate}</span>
          </div>
        ))}
      </div>

      {item.quests && item.quests.length > 0 && (
        <div className="quests-box">
          {item.quests.map((q, idx) => (
            <div key={idx} className="quest-item">
              <span className="quest-pill">{q.name}</span>
              {q.note}
            </div>
          ))}
        </div>
      )}
    </article>
  );

  const renderDropTable = (items) => (
    <div className="table-wrap">
      <table className="hunt-table">
        <thead>
          <tr>
            <th>Item</th>
            <th>Enemy / Source</th>
            <th>Rate</th>
            <th>Wiki</th>
          </tr>
        </thead>
        <tbody>
          {items.map((item) => (
            <tr key={`${item.item}-${item.matchingDrops[0]?.ep}`}>
              <td>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <ItemIcon item={item.item} category={item.category} imageUrl={item.imageUrl} />
                  <button className="card-title-btn" onClick={() => setModalItem(item)}>
                    {item.item}
                  </button>
                </div>
              </td>
              <td>
                {item.matchingDrops.map((d, idx) => (
                  <div key={idx} style={{ marginBottom: idx < item.matchingDrops.length - 1 ? '0.25rem' : 0 }}>
                    <strong>{d.enemy}</strong>
                    {d.area ? <span style={{ color: '#93c5fd' }}> · {d.area}</span> : null}
                    {mode === 'lookup' || sectionId === 'All' ? (
                      <span style={{ color: '#93c5fd', fontSize: '0.75rem' }}>
                        {' '}
                        ({d.difficulty} · {d.sectionIds.join(', ')})
                      </span>
                    ) : null}
                  </div>
                ))}
              </td>
              <td>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem', alignItems: 'flex-start' }}>
                  {item.matchingDrops.map((d, idx) => (
                    <span key={idx} className="drop-rate">
                      {d.rate}
                    </span>
                  ))}
                </div>
              </td>
              <td>
                {item.wikiSlug && (
                  <a
                    className="wiki-icon-btn"
                    href={`https://wiki.pioneer2.net/w/${item.wikiSlug}`}
                    target="_blank"
                    rel="noreferrer"
                    title="Open on Ephinea Wiki"
                  >
                    <ExternalLink size={13} />
                  </a>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );

  return (
    <div className="layout-shell">
      {/* Left Frosted Sidebar */}
      <aside className="sidebar" aria-label="Filters">
        <div className="sidebar-section">
          <div className="sidebar-label">Search</div>
          <div className="search-wrap">
            <Search size={14} />
            <input
              className="search-input"
              type="search"
              placeholder="Item, enemy, or quest..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>

        {mode !== 'lookup' && (
          <div className="sidebar-section">
            <div className="sidebar-label">Section ID</div>
            <div className="id-grid-sidebar">
              {SECTION_IDS.map((sid) => (
                <button
                  key={sid.id}
                  className={`id-pill ${sectionId === sid.id ? 'active' : ''}`}
                  style={
                    sectionId === sid.id
                      ? {
                          borderColor: sid.color,
                          background: `${sid.color}28`,
                          boxShadow: `0 0 12px ${sid.color}38`,
                        }
                      : undefined
                  }
                  onClick={() => setSectionId(sid.id)}
                >
                  <SectionIdCrest id={sid.id} color={sid.color} size={15} />
                  {sid.id}
                </button>
              ))}
              <button
                className={`id-pill full-span ${sectionId === 'All' ? 'active' : ''}`}
                style={
                  sectionId === 'All'
                    ? { borderColor: '#22d3ee', background: 'rgba(34, 211, 238, 0.2)' }
                    : undefined
                }
                onClick={() => setSectionId('All')}
              >
                All Section IDs
              </button>
            </div>
          </div>
        )}

        {mode !== 'lookup' && (
          <div className="sidebar-section">
            <div className="sidebar-label">Difficulty</div>
            <div className="diff-grid" role="group" aria-label="Difficulty">
              {DIFFICULTIES.map((diff) => (
                <button
                  key={diff}
                  className={`diff-btn diff-${diff} ${difficulty === diff ? 'active' : ''}`}
                  onClick={() => setDifficulty(diff)}
                >
                  {diff}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="sidebar-section">
          <div className="sidebar-label">Episode</div>
          <div className="pill-row">
            {EPISODES.map((ep) => (
              <button
                key={ep}
                className={`mini-pill ${episode === ep ? 'active' : ''}`}
                onClick={() => setEpisode(ep)}
              >
                {ep}
              </button>
            ))}
          </div>
        </div>

        <div className="sidebar-section">
          <div className="sidebar-label">Class</div>
          <div className="pill-row">
            {CLASSES.map((cls) => (
              <button
                key={cls}
                className={`mini-pill ${playerClass === cls ? 'active' : ''}`}
                onClick={() => setPlayerClass(cls)}
              >
                {cls}
              </button>
            ))}
          </div>
        </div>

        <div className="sidebar-section">
          <div className="sidebar-label">Type &amp; Tier</div>
          <div className="sidebar-selects">
            <select
              className="select-input"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              aria-label="Item Type"
            >
              {CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat === 'All' ? 'All Types' : cat}
                </option>
              ))}
            </select>
            <select
              className="select-input"
              value={tier}
              onChange={(e) => setTier(e.target.value)}
              aria-label="Tier"
            >
              {TIERS.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.id === 'All' ? 'All Tiers' : `Tier ${t.id}`}
                </option>
              ))}
            </select>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="main-col">
        <header className="hud-header">
          <div className="brand">
            <div
              className="crest-box"
              style={
                activeIdObj
                  ? {
                      borderColor: activeIdObj.color,
                      background: `${activeIdObj.color}20`,
                      boxShadow: `0 0 20px ${activeIdObj.color}33`,
                    }
                  : undefined
              }
            >
              {activeIdObj ? (
                <SectionIdCrest id={activeIdObj.id} color={activeIdObj.color} size={24} />
              ) : (
                <Sparkles size={22} color="#22d3ee" />
              )}
            </div>
            <div>
              <h1>Ephinea Hunt Guide</h1>
              <p>
                {activeIdObj ? (
                  <strong style={{ color: activeIdObj.color }}>{activeIdObj.id}</strong>
                ) : (
                  'All Section IDs'
                )}{' '}
                · {difficulty} · {filteredItems.length} drops
              </p>
            </div>
          </div>

          <div className="sync-badge" title="Status of Ephinea drop-chart sync">
            <span className={`sync-dot ${syncMeta.lastSynced ? '' : 'pending'}`} />
            {syncMeta.lastSynced
              ? `Synced ${new Date(syncMeta.lastSynced).toLocaleDateString()} (${syncMeta.totalEntries.toLocaleString()} drops)`
              : 'Curated Database Ready'}
          </div>
        </header>

        <nav className="mode-tabs" aria-label="View mode">
          <button
            className={`mode-tab ${mode === 'guide' ? 'active' : ''}`}
            onClick={() => setMode('guide')}
          >
            <Compass size={15} /> Hunt Guide
          </button>
          <button
            className={`mode-tab ${mode === 'quests' ? 'active' : ''}`}
            onClick={() => setMode('quests')}
          >
            <MapIcon size={15} /> Farm by Quest
          </button>
          <button
            className={`mode-tab ${mode === 'chart' ? 'active' : ''}`}
            onClick={() => setMode('chart')}
          >
            <Table2 size={15} /> Full Drop Chart
          </button>
          <button
            className={`mode-tab ${mode === 'lookup' ? 'active' : ''}`}
            onClick={() => setMode('lookup')}
          >
            <Search size={15} /> All-ID Lookup
          </button>
        </nav>

        {mode === 'quests' && (
          <section className="quest-grid" aria-label="Popular farming quests">
            {POPULAR_QUESTS.map((q) => (
              <button
                key={q.id}
                className={`quest-card ${selectedQuest === q.id ? 'active' : ''}`}
                onClick={() => setSelectedQuest(q.id)}
              >
                <h3>
                  <span>{q.name}</span>
                  <span className="badge">{q.ep}</span>
                </h3>
                <p>{q.summary}</p>
              </button>
            ))}
          </section>
        )}

        {filteredItems.length === 0 ? (
          <div className="empty-state">
            <p>No items match your current filters.</p>
            <p>Try switching Difficulty to Ultimate or Hard, or clearing your search.</p>
          </div>
        ) : mode === 'chart' ? (
          allByEpisode.map((group) => (
            <section key={group.ep} className="episode-group">
              <div className="episode-header">
                <h2 className="episode-title">
                  <span className="episode-bar" />
                  {group.label}
                </h2>
                <span className="episode-count">{group.items.length} drops</span>
              </div>
              {renderDropTable(group.items)}
            </section>
          ))
        ) : (
          <>
            {curatedByEpisode.map((group) => (
              <section key={group.ep} className="episode-group">
                <div className="episode-header">
                  <h2 className="episode-title">
                    <span className="episode-bar" />
                    {group.label} — Curated Hunts
                  </h2>
                  <span className="episode-count">{group.items.length} hunts</span>
                </div>
                <div className="cards-grid">{group.items.map(renderCard)}</div>
              </section>
            ))}

            {mode === 'guide' && rawItems.length > 0 && (
              <section className="episode-group" style={{ marginTop: '0.5rem' }}>
                <div className="episode-header">
                  <h2 className="episode-title">
                    <span className="episode-bar" />
                    Full Drop Chart ({rawItems.length} additional drops)
                  </h2>
                  <span className="episode-count">Click any item to compare IDs</span>
                </div>
                {renderDropTable(rawItems)}
              </section>
            )}
          </>
        )}
      </div>

      {modalItem && (
        <div className="modal-backdrop" onClick={() => setModalItem(null)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                <ItemIcon
                  item={modalItem.item}
                  category={modalItem.category}
                  imageUrl={modalItem.imageUrl}
                />
                <div>
                  <h2 style={{ margin: 0 }}>{modalItem.item}</h2>
                  <span style={{ fontSize: '0.84rem', color: '#93c5fd' }}>
                    All Section IDs &amp; Difficulties
                  </span>
                </div>
              </div>
              <button className="close-btn" onClick={() => setModalItem(null)} aria-label="Close">
                <X size={16} />
              </button>
            </div>
            {modalItem.why && (
              <p className="why-text" style={{ marginBottom: '0.85rem' }}>
                {modalItem.why}
              </p>
            )}
            <div className="drop-list">
              {(modalItem.drops || []).map((d, idx) => (
                <div key={idx} className="drop-row">
                  <div className="drop-source">
                    <span className="drop-enemy">
                      {d.difficulty} — {d.enemy} ({d.ep}
                      {d.area ? ` · ${d.area}` : ''})
                    </span>
                    <span className="drop-area">IDs: {d.sectionIds.join(', ')}</span>
                  </div>
                  <span className="drop-rate">{d.rate}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
