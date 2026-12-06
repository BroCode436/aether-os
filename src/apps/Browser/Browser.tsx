import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  CloudSun,
  Download,
  ExternalLink,
  Globe,
  Home,
  Plus,
  RefreshCw,
  Search,
  Star,
  WifiOff,
  X,
} from 'lucide-react';
import { useOS } from '../../context/OSContext';
import { kvGet, kvSet } from '../../services/db';
import {
  fetchHackerNewsTop,
  fetchWeather,
  fetchWikiSummary,
  GithubRepo,
  HnStory,
  searchGithubRepos,
  searchWikipedia,
  WeatherInfo,
  WikiSummary,
} from '../../services/network';
import { WindowInstance } from '../../types/os';
import styles from './Browser.module.css';

interface BrowserProps {
  win: WindowInstance;
}

interface BrowserTab {
  id: string;
  title: string;
  history: string[];
  histIndex: number;
}

interface BookmarkItem {
  title: string;
  url: string;
}

const DEFAULT_BOOKMARKS: BookmarkItem[] = [
  { title: 'Start Page', url: 'aether://home' },
  { title: 'Wikipedia: Linux', url: 'aether://wiki?q=Linux' },
  { title: 'Wikipedia: WebAssembly', url: 'aether://wiki?q=WebAssembly' },
  { title: 'GitHub: React', url: 'aether://github?q=react' },
  { title: 'Example.com', url: 'https://example.com' },
];

function normalizeAddress(raw: string, searchMode: 'wiki' | 'github' | 'web'): string {
  const trimmed = raw.trim();
  if (!trimmed) return 'aether://home';
  if (trimmed.startsWith('aether://') || trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
    return trimmed;
  }
  if (/^[a-z0-9.-]+\.[a-z]{2,}(\/.*)?$/i.test(trimmed)) {
    return `https://${trimmed}`;
  }
  if (searchMode === 'github') return `aether://github?q=${encodeURIComponent(trimmed)}`;
  if (searchMode === 'web') return `https://en.wikipedia.org/wiki/Special:Search?search=${encodeURIComponent(trimmed)}`;
  return `aether://wiki?q=${encodeURIComponent(trimmed)}`;
}

function titleFromUrl(url: string): string {
  if (url === 'aether://home') return 'Aether Start';
  if (url.startsWith('aether://wiki')) {
    const q = new URLSearchParams(url.split('?')[1] ?? '').get('q');
    return q ? `Wiki: ${q}` : 'Wikipedia';
  }
  if (url.startsWith('aether://github')) {
    const q = new URLSearchParams(url.split('?')[1] ?? '').get('q');
    return q ? `GitHub: ${q}` : 'GitHub Search';
  }
  try {
    return new URL(url).hostname;
  } catch {
    return url;
  }
}

export const Browser: React.FC<BrowserProps> = ({ win }) => {
  const { isOnline, updateSettings, getNodeByPath, createFile, openApp, pushNotification } =
    useOS();

  const startUrl = (win.launchData?.url as string) || 'aether://home';
  const [tabs, setTabs] = useState<BrowserTab[]>([
    { id: 'tab-1', title: titleFromUrl(startUrl), history: [startUrl], histIndex: 0 },
  ]);
  const [activeTabId, setActiveTabId] = useState('tab-1');
  const [addressInput, setAddressInput] = useState(startUrl);
  const [searchEngine, setSearchEngine] = useState<'wiki' | 'github' | 'web'>('wiki');
  const [bookmarks, setBookmarks] = useState<BookmarkItem[]>(DEFAULT_BOOKMARKS);

  // Live Start Page state
  const [cityInput, setCityInput] = useState('San Francisco');
  const [weather, setWeather] = useState<WeatherInfo | null>(null);
  const [weatherErr, setWeatherErr] = useState<string | null>(null);
  const [stories, setStories] = useState<HnStory[]>([]);
  const [storiesLoading, setStoriesLoading] = useState(false);
  const [heroQuery, setHeroQuery] = useState('');

  // Wiki / GitHub / Page Fetch state
  const [wikiData, setWikiData] = useState<WikiSummary | null>(null);
  const [wikiHits, setWikiHits] = useState<Array<{ title: string; url: string }>>([]);
  const [ghRepos, setGhRepos] = useState<GithubRepo[]>([]);
  const [pageLoading, setPageLoading] = useState(false);
  const [pageError, setPageError] = useState<string | null>(null);
  const [reloadNonce, setReloadNonce] = useState(0);

  const activeTab = tabs.find((t) => t.id === activeTabId) ?? tabs[0];
  const currentUrl = activeTab.history[activeTab.histIndex] ?? 'aether://home';

  // Load saved bookmarks
  useEffect(() => {
    kvGet<BookmarkItem[]>('browserBookmarks')
      .then((saved) => {
        if (saved && saved.length > 0) setBookmarks(saved);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    setAddressInput(currentUrl);
  }, [currentUrl, activeTabId]);

  useEffect(() => {
    const reqUrl = win.launchData?.url as string | undefined;
    if (reqUrl) navigateTo(reqUrl);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [win.launchData?._nonce]);

  const navigateTo = (rawUrl: string) => {
    const url = normalizeAddress(rawUrl, searchEngine);
    setTabs((prev) =>
      prev.map((t) => {
        if (t.id !== activeTab.id) return t;
        const nextHist = [...t.history.slice(0, t.histIndex + 1), url];
        return {
          ...t,
          title: titleFromUrl(url),
          history: nextHist,
          histIndex: nextHist.length - 1,
        };
      })
    );
  };

  // Load Start Page feeds when online
  const loadStartFeeds = async (city = cityInput) => {
    if (!isOnline) return;
    setStoriesLoading(true);
    setWeatherErr(null);
    try {
      const [wx, hn] = await Promise.all([
        fetchWeather(city).catch((err) => {
          setWeatherErr(err instanceof Error ? err.message : 'Weather unavailable');
          return null;
        }),
        fetchHackerNewsTop(12).catch(() => []),
      ]);
      if (wx) setWeather(wx);
      setStories(hn);
    } finally {
      setStoriesLoading(false);
    }
  };

  // Load dynamic page data for currentUrl
  useEffect(() => {
    if (!isOnline) return;
    let cancelled = false;
    setPageError(null);

    if (currentUrl === 'aether://home') {
      loadStartFeeds(cityInput);
      return;
    }

    if (currentUrl.startsWith('aether://wiki')) {
      const q = new URLSearchParams(currentUrl.split('?')[1] ?? '').get('q') || 'Operating system';
      setPageLoading(true);
      Promise.all([fetchWikiSummary(q), searchWikipedia(q)])
        .then(([summary, hits]) => {
          if (!cancelled) {
            setWikiData(summary);
            setWikiHits(hits);
          }
        })
        .catch((err) => {
          if (!cancelled) setPageError(err instanceof Error ? err.message : 'Failed to load');
        })
        .finally(() => {
          if (!cancelled) setPageLoading(false);
        });
    } else if (currentUrl.startsWith('aether://github')) {
      const q = new URLSearchParams(currentUrl.split('?')[1] ?? '').get('q') || 'typescript';
      setPageLoading(true);
      searchGithubRepos(q)
        .then((repos) => {
          if (!cancelled) setGhRepos(repos);
        })
        .catch((err) => {
          if (!cancelled) setPageError(err instanceof Error ? err.message : 'Failed to load');
        })
        .finally(() => {
          if (!cancelled) setPageLoading(false);
        });
    }

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentUrl, isOnline, reloadNonce]);

  const isBookmarked = bookmarks.some((b) => b.url === currentUrl);
  const toggleBookmark = () => {
    const next = isBookmarked
      ? bookmarks.filter((b) => b.url !== currentUrl)
      : [...bookmarks, { title: titleFromUrl(currentUrl), url: currentUrl }];
    setBookmarks(next);
    kvSet('browserBookmarks', next).catch(console.error);
  };

  const saveContentToDownloads = (fileName: string, content: string) => {
    const downloads = getNodeByPath('/home/user/Downloads') ?? getNodeByPath('/home/user');
    if (!downloads) return;
    const saved = createFile(downloads.id, fileName, content);
    if (saved) {
      pushNotification({
        title: 'Saved to Downloads',
        message: `Saved ${saved.name} (${saved.path})`,
        appId: 'browser',
        type: 'success',
      });
      openApp('editor', { filePath: saved.path });
    }
  };

  const handleFetchExternalToVfs = async () => {
    if (!isOnline || !currentUrl.startsWith('http')) return;
    try {
      const res = await fetch(currentUrl);
      const text = await res.text();
      const host = new URL(currentUrl).hostname.replace(/[^a-z0-9.-]/gi, '_');
      saveContentToDownloads(`${host}.txt`, text);
    } catch {
      pushNotification({
        title: 'Direct Fetch Blocked (CORS)',
        message: 'This site restricts cross-origin reading. Use "Open External ↗" instead.',
        appId: 'browser',
        type: 'warning',
      });
    }
  };

  const addTab = () => {
    const id = `tab-${Date.now()}`;
    setTabs((prev) => [
      ...prev,
      { id, title: 'Aether Start', history: ['aether://home'], histIndex: 0 },
    ]);
    setActiveTabId(id);
  };

  const closeTab = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (tabs.length === 1) {
      navigateTo('aether://home');
      return;
    }
    const idx = tabs.findIndex((t) => t.id === id);
    const next = tabs.filter((t) => t.id !== id);
    setTabs(next);
    if (activeTabId === id) {
      setActiveTabId(next[Math.max(0, idx - 1)].id);
    }
  };

  const goBack = () => {
    if (activeTab.histIndex <= 0) return;
    setTabs((prev) =>
      prev.map((t) =>
        t.id === activeTab.id
          ? {
              ...t,
              histIndex: t.histIndex - 1,
              title: titleFromUrl(t.history[t.histIndex - 1]),
            }
          : t
      )
    );
  };

  const goForward = () => {
    if (activeTab.histIndex >= activeTab.history.length - 1) return;
    setTabs((prev) =>
      prev.map((t) =>
        t.id === activeTab.id
          ? {
              ...t,
              histIndex: t.histIndex + 1,
              title: titleFromUrl(t.history[t.histIndex + 1]),
            }
          : t
      )
    );
  };

  return (
    <div className={styles.browser}>
      <div className={styles.tabBar}>
        {tabs.map((tab) => (
          <div
            key={tab.id}
            role="tab"
            aria-selected={tab.id === activeTab.id}
            className={`${styles.tab} ${tab.id === activeTab.id ? styles.active : ''}`}
            onClick={() => setActiveTabId(tab.id)}
          >
            <Globe size={13} color="var(--accent)" />
            <span className={styles.tabTitle}>{tab.title}</span>
            <button
              type="button"
              className={styles.tabClose}
              aria-label={`Close ${tab.title}`}
              onClick={(e) => closeTab(tab.id, e)}
            >
              <X size={11} />
            </button>
          </div>
        ))}
        <button type="button" className={styles.newTabBtn} title="New Tab" onClick={addTab}>
          <Plus size={14} />
        </button>
      </div>

      <div className={styles.navBar}>
        <button
          type="button"
          className={styles.iconBtn}
          disabled={activeTab.histIndex <= 0}
          onClick={goBack}
          title="Back"
        >
          <ArrowLeft size={15} />
        </button>
        <button
          type="button"
          className={styles.iconBtn}
          disabled={activeTab.histIndex >= activeTab.history.length - 1}
          onClick={goForward}
          title="Forward"
        >
          <ArrowRight size={15} />
        </button>
        <button
          type="button"
          className={styles.iconBtn}
          onClick={() => setReloadNonce((n) => n + 1)}
          title="Reload"
        >
          <RefreshCw size={14} />
        </button>
        <button
          type="button"
          className={styles.iconBtn}
          onClick={() => navigateTo('aether://home')}
          title="Home"
        >
          <Home size={14} />
        </button>

        <form
          className={styles.addressForm}
          onSubmit={(e) => {
            e.preventDefault();
            navigateTo(addressInput);
          }}
        >
          <Search size={13} color="var(--text-muted)" />
          <input
            type="text"
            className={styles.addressInput}
            value={addressInput}
            onChange={(e) => setAddressInput(e.target.value)}
            placeholder="Enter URL or search Wikipedia / GitHub..."
          />
        </form>

        <button
          type="button"
          className={`${styles.iconBtn} ${isBookmarked ? styles.starred : ''}`}
          onClick={toggleBookmark}
          title={isBookmarked ? 'Remove Bookmark' : 'Bookmark Page'}
        >
          <Star size={14} fill={isBookmarked ? 'currentColor' : 'none'} />
        </button>
      </div>

      <div className={styles.bookmarksBar}>
        {bookmarks.map((b) => (
          <button
            key={b.url}
            type="button"
            className={styles.bookmarkPill}
            onClick={() => navigateTo(b.url)}
          >
            <Bookmark size={11} />
            <span>{b.title}</span>
          </button>
        ))}
      </div>

      <div className={styles.viewport}>
        {!isOnline ? (
          <div className={styles.offlineScreen}>
            <WifiOff size={36} color="var(--text-muted)" />
            <div style={{ fontSize: 16, fontWeight: 600 }}>You are currently offline</div>
            <div style={{ fontSize: 12.5, color: 'var(--text-muted)', maxWidth: 340 }}>
              Enable AetherOS Wi-Fi or check your internet connection to browse live feeds, search Wikipedia, and load web pages.
            </div>
            <button
              type="button"
              className={styles.primaryBtn}
              onClick={() => updateSettings({ wifiEnabled: true })}
            >
              Turn On Wi-Fi
            </button>
          </div>
        ) : currentUrl === 'aether://home' ? (
          <div className={styles.homePage}>
            <div className={styles.hero}>
              <div className={styles.heroTitle}>Aether Internet</div>
              <form
                className={styles.heroSearch}
                onSubmit={(e) => {
                  e.preventDefault();
                  if (heroQuery.trim()) navigateTo(heroQuery);
                }}
              >
                <Search size={16} color="var(--text-muted)" />
                <input
                  type="text"
                  className={styles.heroInput}
                  placeholder="Search Wikipedia, GitHub repos, or type a URL..."
                  value={heroQuery}
                  onChange={(e) => setHeroQuery(e.target.value)}
                />
                <select
                  className={styles.modeSelect}
                  value={searchEngine}
                  onChange={(e) => setSearchEngine(e.target.value as 'wiki' | 'github' | 'web')}
                >
                  <option value="wiki">Wikipedia</option>
                  <option value="github">GitHub</option>
                  <option value="web">Web URL</option>
                </select>
                <button type="submit" className={styles.primaryBtn}>
                  Go
                </button>
              </form>
            </div>

            <div className={styles.widgetsGrid}>
              <div className={styles.card}>
                <div className={styles.cardHeader}>
                  <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <CloudSun size={15} color="var(--accent)" />
                    Live Weather
                  </span>
                </div>
                <form
                  style={{ display: 'flex', gap: 6 }}
                  onSubmit={(e) => {
                    e.preventDefault();
                    loadStartFeeds(cityInput);
                  }}
                >
                  <input
                    type="text"
                    value={cityInput}
                    onChange={(e) => setCityInput(e.target.value)}
                    placeholder="City..."
                    style={{
                      flex: 1,
                      padding: '5px 8px',
                      borderRadius: 6,
                      background: 'var(--surface-sidebar)',
                      border: '1px solid var(--border-subtle)',
                      fontSize: 12,
                    }}
                  />
                  <button type="submit" className={styles.secondaryBtn}>
                    Check
                  </button>
                </form>

                {weatherErr ? (
                  <div style={{ fontSize: 12, color: 'var(--danger)' }}>{weatherErr}</div>
                ) : weather ? (
                  <>
                    <div className={styles.wxTemp}>{Math.round(weather.temperatureC)}°C</div>
                    <div className={styles.wxMeta}>
                      <strong style={{ color: 'var(--text-primary)' }}>
                        {weather.city}
                        {weather.country ? `, ${weather.country}` : ''}
                      </strong>
                      <span>{weather.condition}</span>
                      <span>
                        Feels {Math.round(weather.apparentC)}°C · Humidity {weather.humidity}% ·
                        Wind {weather.windKmh} km/h
                      </span>
                    </div>
                  </>
                ) : (
                  <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                    Fetching live forecast...
                  </div>
                )}
              </div>

              <div className={styles.card}>
                <div className={styles.cardHeader}>
                  <span>Hacker News · Live Top Stories</span>
                  <button
                    type="button"
                    className={styles.secondaryBtn}
                    onClick={() => loadStartFeeds(cityInput)}
                  >
                    Refresh
                  </button>
                </div>
                <div className={styles.storyList}>
                  {storiesLoading && stories.length === 0 ? (
                    <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                      Loading live stories...
                    </div>
                  ) : (
                    stories.map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        className={styles.storyRow}
                        onClick={() => {
                          if (s.url) navigateTo(s.url);
                        }}
                      >
                        <span style={{ fontWeight: 500 }}>{s.title}</span>
                        <span className={styles.storyMeta}>{s.score} pts</span>
                      </button>
                    ))
                  )}
                </div>
              </div>
            </div>
          </div>
        ) : currentUrl.startsWith('aether://wiki') ? (
          <div className={styles.readerScroll}>
            {pageLoading ? (
              <div style={{ color: 'var(--text-muted)' }}>Loading Wikipedia...</div>
            ) : pageError ? (
              <div style={{ color: 'var(--danger)' }}>{pageError}</div>
            ) : (
              wikiData && (
                <>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
                    <div>
                      <h1 style={{ margin: 0, fontSize: 22 }}>{wikiData.title}</h1>
                      {wikiData.description && (
                        <p style={{ margin: '4px 0 0', fontSize: 13, color: 'var(--text-muted)' }}>
                          {wikiData.description}
                        </p>
                      )}
                    </div>
                    <div style={{ display: 'flex', gap: 8, alignItems: 'flex-start' }}>
                      <button
                        type="button"
                        className={styles.secondaryBtn}
                        onClick={() =>
                          saveContentToDownloads(
                            `${wikiData.title.replace(/[^a-z0-9-_]/gi, '_')}.md`,
                            `# ${wikiData.title}\n\n${
                              wikiData.description ? `*${wikiData.description}*\n\n` : ''
                            }${wikiData.extract}\n\nSource: ${wikiData.url}\n`
                          )
                        }
                      >
                        <Download size={13} />
                        <span>Save to Downloads</span>
                      </button>
                      <a
                        href={wikiData.url}
                        target="_blank"
                        rel="noreferrer"
                        className={styles.secondaryBtn}
                        style={{ textDecoration: 'none' }}
                      >
                        <ExternalLink size={13} />
                        <span>Full Article</span>
                      </a>
                    </div>
                  </div>

                  {wikiData.thumbnail && (
                    <img
                      src={wikiData.thumbnail}
                      alt={wikiData.title}
                      style={{
                        maxWidth: 220,
                        borderRadius: 10,
                        border: '1px solid var(--border-subtle)',
                      }}
                    />
                  )}
                  <p style={{ fontSize: 14, lineHeight: 1.7, margin: 0 }}>{wikiData.extract}</p>

                  {wikiHits.length > 1 && (
                    <div style={{ marginTop: 10 }}>
                      <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-muted)', marginBottom: 6 }}>
                        Related Articles
                      </div>
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                        {wikiHits.map((h) => (
                          <button
                            key={h.title}
                            type="button"
                            className={styles.secondaryBtn}
                            onClick={() =>
                              navigateTo(`aether://wiki?q=${encodeURIComponent(h.title)}`)
                            }
                          >
                            {h.title}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </>
              )
            )}
          </div>
        ) : currentUrl.startsWith('aether://github') ? (
          <div className={styles.readerScroll}>
            <h2 style={{ margin: 0, fontSize: 18 }}>GitHub Repositories</h2>
            {pageLoading ? (
              <div style={{ color: 'var(--text-muted)' }}>Searching GitHub...</div>
            ) : pageError ? (
              <div style={{ color: 'var(--danger)' }}>{pageError}</div>
            ) : (
              <div className={styles.storyList}>
                {ghRepos.map((repo) => (
                  <div key={repo.id} className={styles.card} style={{ marginBottom: 8 }}>
                    <div className={styles.cardHeader}>
                      <span style={{ color: 'var(--accent)', fontSize: 14 }}>{repo.fullName}</span>
                      <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                        ★ {repo.stars.toLocaleString()} {repo.language ? `· ${repo.language}` : ''}
                      </span>
                    </div>
                    <div style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
                      {repo.description || 'No description'}
                    </div>
                    <div style={{ display: 'flex', gap: 8 }}>
                      <a
                        href={repo.url}
                        target="_blank"
                        rel="noreferrer"
                        className={styles.secondaryBtn}
                        style={{ textDecoration: 'none' }}
                      >
                        <ExternalLink size={12} />
                        <span>Open on GitHub</span>
                      </a>
                      <button
                        type="button"
                        className={styles.secondaryBtn}
                        onClick={() =>
                          saveContentToDownloads(
                            `${repo.fullName.replace('/', '_')}.md`,
                            `# ${repo.fullName}\n\nStars: ${repo.stars}\nLanguage: ${
                              repo.language ?? 'N/A'
                            }\nURL: ${repo.url}\n\n${repo.description ?? ''}\n`
                          )
                        }
                      >
                        <Download size={12} />
                        <span>Save Info</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : (
          <>
            <div className={styles.iframeNotice}>
              <span>
                Viewing external URL. Note: Some websites block embedded frames via browser security headers.
              </span>
              <div style={{ display: 'flex', gap: 6 }}>
                <button
                  type="button"
                  className={styles.secondaryBtn}
                  onClick={handleFetchExternalToVfs}
                >
                  <Download size={12} />
                  <span>Fetch to Downloads</span>
                </button>
                <a
                  href={currentUrl}
                  target="_blank"
                  rel="noreferrer"
                  className={styles.secondaryBtn}
                  style={{ textDecoration: 'none' }}
                >
                  <ExternalLink size={12} />
                  <span>Open External</span>
                </a>
              </div>
            </div>
            <iframe
              key={`${currentUrl}-${reloadNonce}`}
              src={currentUrl}
              title={activeTab.title}
              className={styles.iframe}
              sandbox="allow-scripts allow-same-origin allow-forms allow-popups"
            />
          </>
        )}
      </div>
    </div>
  );
};
