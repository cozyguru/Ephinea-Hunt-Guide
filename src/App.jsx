import { useEffect, useMemo, useState } from 'react';
import { Compass, ExternalLink, Map, Search, Sparkles, X } from 'lucide-react';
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
  }, [catalog, mode, sectionId, difficulty, episode, category, playerClass, tier, selectedQuest, search]);

  return (
    <div className="app-shell">
      <header className="header">
        <div className="brand">
          <h1>
            <Sparkles size={22} color="#38bdf8" />
            Ephinea PSO:BB Hunt Guide
          </h1>
          <p>Curated popular drops, Section ID comparison, and best farming quests.</p>
        </div>
        <div className="sync-badge" title="Status of Ephinea drop-chart sync">
          <span className={`sync-dot ${syncMeta.lastSynced ? '' : 'pending'}`} />
          {syncMeta.lastSynced
            ? `Synced ${new Date(syncMeta.lastSynced).toLocaleDateString()} (${syncMeta.totalEntries.toLocaleString()} drops)`
            : 'Using built-in curated rates (run Sync action for full wiki tables)'}
        </div>
      </header>

      <nav className="mode-tabs" aria-label="View mode">
        <button
          className={`mode-tab ${mode === 'guide' ? 'active' : ''}`}
          onClick={() => setMode('guide')}
        >
          <Compass size={16} /> Hunt Guide (By ID & Difficulty)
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
          <Search size={16} /> All-ID Item Lookup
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
                {q.name} <span className="badge">{q.ep}</span>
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
                      ? { borderColor: sid.color, background: `${sid.color}22` }
                      : undefined
                  }
                  onClick={() => setSectionId(sid.id)}
                >
                  <span className="id-dot" style={{ backgroundColor: sid.color }} />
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
                  className={`seg-btn ${difficulty === diff ? 'active' : ''}`}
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
        </div>
      </section>

      <div className="results-meta">
        <span>
          Showing <strong>{filteredItems.length}</strong> curated{' '}
          {filteredItems.length === 1 ? 'hunt' : 'hunts'}
          {mode !== 'lookup' ? ` for ${sectionId} on ${difficulty}` : ' across all IDs & difficulties'}
        </span>
        <span>Tip: Click any item name to compare all Section IDs</span>
      </div>

      {filteredItems.length === 0 ? (
        <div className="empty-state">
          <p>No curated hunts match your current filters.</p>
          <p>Try switching Difficulty to Ultimate, selecting All IDs, or clearing your search.</p>
        </div>
      ) : (
        <main className="cards-grid">
          {filteredItems.map((item) => (
            <article key={item.item} className="hunt-card">
              <div className="card-top">
                <button className="card-title-btn" onClick={() => setModalItem(item)}>
                  {item.item}
                </button>
                <div className="badges">
                  <span className={`badge tier-${item.tier}`}>Tier {item.tier}</span>
                  <span className="badge">{item.category}</span>
                  {(item.classes || []).map((c) => (
                    <span key={c} className="badge">
                      {c}
                    </span>
                  ))}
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
                    Best Quests to Farm
                  </div>
                  {item.quests.map((q, idx) => (
                    <div key={idx} className="quest-item">
                      <span className="quest-name">
                        {q.name} ({q.ep}):
                      </span>{' '}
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
      )}

      {modalItem && (
        <div className="modal-backdrop" onClick={() => setModalItem(null)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <h2 style={{ margin: 0 }}>{modalItem.item}</h2>
                <span style={{ fontSize: '0.84rem', color: '#94a3b8' }}>
                  All Section IDs &amp; Difficulties
                </span>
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
