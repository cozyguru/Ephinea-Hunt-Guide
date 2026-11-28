import { useEffect, useMemo, useState } from 'react';
import {
  Compass,
  ExternalLink,
  LayoutGrid,
  List,
  Map,
  Search,
  Sparkles,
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

  const [mode, setMode] = useState('guide'); // 'guide' | 'quests' | 'lookup'
  const [viewType, setViewType] = useState(initialPrefs.viewType || 'cards');
  const [sectionId, setSectionId] = useState(initialPrefs.sectionId || 'Whitill');
  const [difficulty, setDifficulty] = useState(initialPrefs.difficulty || 'Ultimate');
  const [episode, setEpisode] = useState('All');
  const [category, setCategory] = useState('All');
  const [playerClass, setPlayerClass] = useState('All');
  const [tier, setTier] = useState('All');
  const [curatedOnly, setCuratedOnly] = useState(false);
  const [selectedQuest, setSelectedQuest] = useState(POPULAR_QUESTS[0].id);
  const [search, setSearch] = useState('');
  const [modalItem, setModalItem] = useState(null);

  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ sectionId, difficulty, viewType })
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [sectionId, difficulty, viewType]);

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
        if (curatedOnly && !item.isCurated) return false;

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
    curatedOnly,
    selectedQuest,
    search,
  ]);

  return (
    <div className="app-shell">
      <header className="hud-header">
        <div className="brand">
          <div
            className="crest-box"
            style={
              activeIdObj
                ? {
                    borderColor: activeIdObj.color,
                    background: `${activeIdObj.color}20`,
                    boxShadow: `0 0 22px ${activeIdObj.color}33`,
                  }
                : undefined
            }
          >
            {activeIdObj ? (
              <SectionIdCrest id={activeIdObj.id} color={activeIdObj.color} size={26} />
            ) : (
              <Sparkles size={24} color="#22d3ee" />
            )}
          </div>
          <div>
            <h1>Ephinea Hunt Guide</h1>
            <p>
              Ragol Drop Terminal ·{' '}
              {activeIdObj ? (
                <strong style={{ color: activeIdObj.color }}>{activeIdObj.id}</strong>
              ) : (
                'All Section IDs'
              )}{' '}
              · {difficulty}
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

      <div className="nav-bar">
        <nav className="mode-tabs" aria-label="View mode">
          <button
            className={`mode-tab ${mode === 'guide' ? 'active' : ''}`}
            onClick={() => setMode('guide')}
          >
            <Compass size={16} /> Hunt Guide
          </button>
          <button
            className={`mode-tab ${mode === 'quests' ? 'active' : ''}`}
            onClick={() => setMode('quests')}
          >
            <Map size={16} /> Farm by Quest
          </button>
          <button
            className={`mode-tab ${mode === 'lookup' ? 'active' : ''}`}
            onClick={() => setMode('lookup')}
          >
            <Search size={16} /> All-ID Lookup
          </button>
        </nav>

        <div className="view-toggle" aria-label="Layout view">
          <button
            className={`view-btn ${viewType === 'cards' ? 'active' : ''}`}
            onClick={() => setViewType('cards')}
          >
            <LayoutGrid size={14} /> Cards
          </button>
          <button
            className={`view-btn ${viewType === 'table' ? 'active' : ''}`}
            onClick={() => setViewType('table')}
          >
            <List size={14} /> Table
          </button>
        </div>
      </div>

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

      <section className="filter-panel" aria-label="Filters">
        {mode !== 'lookup' && (
          <div className="filter-section">
            <div className="filter-label">
              Section ID {activeIdObj ? `— ${activeIdObj.focus}` : '— Showing all 10 IDs'}
            </div>
            <div className="id-grid">
              <button
                className={`id-pill ${sectionId === 'All' ? 'active' : ''}`}
                onClick={() => setSectionId('All')}
              >
                All IDs
              </button>
              {SECTION_IDS.map((sid) => (
                <button
                  key={sid.id}
                  className={`id-pill ${sectionId === sid.id ? 'active' : ''}`}
                  style={
                    sectionId === sid.id
                      ? {
                          borderColor: sid.color,
                          background: `${sid.color}28`,
                          boxShadow: `0 0 14px ${sid.color}38`,
                        }
                      : undefined
                  }
                  onClick={() => setSectionId(sid.id)}
                >
                  <SectionIdCrest id={sid.id} color={sid.color} size={15} />
                  {sid.id}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="filter-section controls-row">
          {mode !== 'lookup' && (
            <div className="seg-group" role="group" aria-label="Difficulty">
              {DIFFICULTIES.map((diff) => (
                <button
                  key={diff}
                  className={`seg-btn diff-${diff} ${difficulty === diff ? 'active' : ''}`}
                  onClick={() => setDifficulty(diff)}
                >
                  {diff}
                </button>
              ))}
            </div>
          )}

          <select
            className="select-input"
            value={episode}
            onChange={(e) => setEpisode(e.target.value)}
            aria-label="Episode"
          >
            {EPISODES.map((ep) => (
              <option key={ep} value={ep}>
                {ep === 'All' ? 'All Episodes' : ep}
              </option>
            ))}
          </select>

          <select
            className="select-input"
            value={playerClass}
            onChange={(e) => setPlayerClass(e.target.value)}
            aria-label="Class"
          >
            {CLASSES.map((cls) => (
              <option key={cls} value={cls}>
                {cls === 'All' ? 'All Classes' : `${cls} Gear`}
              </option>
            ))}
          </select>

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
                {t.label}
              </option>
            ))}
          </select>

          <div className="search-wrap">
            <Search size={15} />
            <input
              className="search-input"
              type="search"
              placeholder="Search item, enemy, or quest..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <button
            className={`id-pill ${curatedOnly ? 'active' : ''}`}
            style={
              curatedOnly
                ? { borderColor: '#fbbf24', background: 'rgba(251, 191, 36, 0.2)', color: '#fde68a' }
                : undefined
            }
            onClick={() => setCuratedOnly((v) => !v)}
            title="Toggle between curated popular hunts and all synced Ephinea drops"
          >
            {curatedOnly ? 'Curated Only' : 'All Drops'}
          </button>
        </div>
      </section>

      <div className="results-meta">
        <span>
          Showing <strong>{filteredItems.length}</strong>{' '}
          {filteredItems.length === 1 ? 'item' : 'items'}
          {mode !== 'lookup'
            ? ` for ${sectionId} on ${difficulty}`
            : ' across all IDs & difficulties'}
        </span>
        <span>Click any item name to compare all 10 Section IDs</span>
      </div>

      {filteredItems.length === 0 ? (
        <div className="empty-state">
          <p>No items match your current filters.</p>
          <p>Try switching Difficulty to Ultimate or Hard, selecting All IDs, or clearing your search.</p>
        </div>
      ) : viewType === 'cards' ? (
        <main className="cards-grid">
          {filteredItems.map((item) => (
            <article key={item.item} className="hunt-card">
              <div className="card-top">
                <div className="card-title-wrap">
                  <ItemIcon
                    item={item.item}
                    category={item.category}
                    imageUrl={item.imageUrl}
                  />
                  <button className="card-title-btn" onClick={() => setModalItem(item)}>
                    {item.item}
                  </button>
                </div>
                <div className="badges">
                  <span className={`badge tier-${item.tier}`}>Tier {item.tier}</span>
                  <span className="badge">{item.category}</span>
                </div>
              </div>

              <p className="why-text">{item.why}</p>

              <div className="drop-list">
                {item.matchingDrops.map((d, idx) => (
                  <div key={idx} className="drop-row">
                    <div className="drop-source">
                      <span className="drop-enemy">{d.enemy}</span>
                      <span className="drop-area">
                        {d.ep} · {d.area}
                        {mode === 'lookup' || sectionId === 'All'
                          ? ` · ${d.difficulty} (${d.sectionIds.join(', ')})`
                          : ''}
                      </span>
                    </div>
                    <span className="drop-rate">{d.rate}</span>
                  </div>
                ))}
              </div>

              {item.quests && item.quests.length > 0 && (
                <div className="quests-box">
                  <div className="filter-label" style={{ marginBottom: '0.1rem' }}>
                    Best Quests
                  </div>
                  {item.quests.map((q, idx) => (
                    <div key={idx} className="quest-item">
                      <span className="quest-pill">
                        {q.name} · {q.ep}
                      </span>
                      {q.note}
                    </div>
                  ))}
                </div>
              )}

              <div className="card-footer">
                <button
                  className="wiki-link"
                  style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer' }}
                  onClick={() => setModalItem(item)}
                >
                  Compare all IDs
                </button>
                {item.wikiSlug && (
                  <a
                    className="wiki-link"
                    href={`https://wiki.pioneer2.net/w/${item.wikiSlug}`}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Ephinea Wiki <ExternalLink size={13} />
                  </a>
                )}
              </div>
            </article>
          ))}
        </main>
      ) : (
        <main className="table-wrap">
          <table className="hunt-table">
            <thead>
              <tr>
                <th>Item</th>
                <th>Tier / Type</th>
                <th>Drop Source &amp; Rate</th>
                <th>Best Quests</th>
                <th>Wiki</th>
              </tr>
            </thead>
            <tbody>
              {filteredItems.map((item) => (
                <tr key={item.item}>
                  <td>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
                      <ItemIcon
                        item={item.item}
                        category={item.category}
                        imageUrl={item.imageUrl}
                      />
                      <button className="card-title-btn" onClick={() => setModalItem(item)}>
                        {item.item}
                      </button>
                    </div>
                    <div style={{ fontSize: '0.76rem', color: '#93c5fd', marginTop: '0.28rem' }}>
                      {item.why}
                    </div>
                  </td>
                  <td>
                    <div className="badges" style={{ justifyContent: 'flex-start' }}>
                      <span className={`badge tier-${item.tier}`}>Tier {item.tier}</span>
                      <span className="badge">{item.category}</span>
                    </div>
                  </td>
                  <td>
                    {item.matchingDrops.map((d, idx) => (
                      <div key={idx} style={{ marginBottom: '0.35rem' }}>
                        <strong>{d.enemy}</strong> ({d.ep} · {d.area}){' '}
                        <span className="drop-rate">{d.rate}</span>
                      </div>
                    ))}
                  </td>
                  <td>
                    {(item.quests || []).map((q, idx) => (
                      <div key={idx} className="quest-item" style={{ marginBottom: '0.25rem' }}>
                        <span className="quest-pill">{q.name}</span>
                        {q.note}
                      </div>
                    ))}
                  </td>
                  <td>
                    {item.wikiSlug && (
                      <a
                        className="wiki-link"
                        href={`https://wiki.pioneer2.net/w/${item.wikiSlug}`}
                        target="_blank"
                        rel="noreferrer"
                      >
                        Wiki <ExternalLink size={13} />
                      </a>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </main>
      )}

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
            <p className="why-text" style={{ marginBottom: '0.85rem' }}>
              {modalItem.why}
            </p>
            <div className="drop-list">
              {(modalItem.drops || []).map((d, idx) => (
                <div key={idx} className="drop-row">
                  <div className="drop-source">
                    <span className="drop-enemy">
                      {d.difficulty} — {d.enemy} ({d.ep} · {d.area})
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
