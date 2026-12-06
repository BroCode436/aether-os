/**
 * Live internet helper functions powered by browser fetch() and free,
 * CORS-enabled public APIs (Open-Meteo, Wikipedia, Hacker News, GitHub, ipify).
 */

export interface WeatherInfo {
  city: string;
  country: string;
  temperatureC: number;
  apparentC: number;
  humidity: number;
  windKmh: number;
  condition: string;
}

export interface WikiSummary {
  title: string;
  description?: string;
  extract: string;
  url: string;
  thumbnail?: string;
}

export interface HnStory {
  id: number;
  title: string;
  url?: string;
  by: string;
  score: number;
  descendants?: number;
}

export interface GithubRepo {
  id: number;
  fullName: string;
  description: string | null;
  stars: number;
  language: string | null;
  url: string;
}

const WEATHER_CODES: Record<number, string> = {
  0: 'Clear sky',
  1: 'Mainly clear',
  2: 'Partly cloudy',
  3: 'Overcast',
  45: 'Foggy',
  48: 'Rime fog',
  51: 'Light drizzle',
  53: 'Moderate drizzle',
  55: 'Dense drizzle',
  61: 'Slight rain',
  63: 'Moderate rain',
  65: 'Heavy rain',
  71: 'Light snow',
  73: 'Moderate snow',
  75: 'Heavy snow',
  80: 'Rain showers',
  95: 'Thunderstorm',
};

export async function fetchWeather(cityName: string): Promise<WeatherInfo> {
  const q = encodeURIComponent(cityName.trim() || 'San Francisco');
  const geoRes = await fetch(
    `https://geocoding-api.open-meteo.com/v1/search?name=${q}&count=1&language=en&format=json`
  );
  if (!geoRes.ok) throw new Error(`Geocoding failed (${geoRes.status})`);
  const geoJson = (await geoRes.json()) as {
    results?: Array<{
      name: string;
      country?: string;
      latitude: number;
      longitude: number;
    }>;
  };
  const loc = geoJson.results?.[0];
  if (!loc) throw new Error(`City "${cityName}" not found`);

  const wxRes = await fetch(
    `https://api.open-meteo.com/v1/forecast?latitude=${loc.latitude}&longitude=${loc.longitude}&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m`
  );
  if (!wxRes.ok) throw new Error(`Weather API failed (${wxRes.status})`);
  const wxJson = (await wxRes.json()) as {
    current: {
      temperature_2m: number;
      relative_humidity_2m: number;
      apparent_temperature: number;
      weather_code: number;
      wind_speed_10m: number;
    };
  };

  return {
    city: loc.name,
    country: loc.country ?? '',
    temperatureC: wxJson.current.temperature_2m,
    apparentC: wxJson.current.apparent_temperature,
    humidity: wxJson.current.relative_humidity_2m,
    windKmh: wxJson.current.wind_speed_10m,
    condition: WEATHER_CODES[wxJson.current.weather_code] ?? 'Clear',
  };
}

export async function fetchWikiSummary(topic: string): Promise<WikiSummary> {
  const clean = topic.trim();
  // First search to resolve exact page title
  const searchRes = await fetch(
    `https://en.wikipedia.org/w/api.php?action=opensearch&search=${encodeURIComponent(
      clean
    )}&limit=1&format=json&origin=*`
  );
  let resolvedTitle = clean;
  if (searchRes.ok) {
    const searchData = (await searchRes.json()) as [string, string[]];
    if (searchData[1]?.[0]) {
      resolvedTitle = searchData[1][0];
    }
  }

  const res = await fetch(
    `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(resolvedTitle)}`
  );
  if (!res.ok) throw new Error(`No Wikipedia article found for "${topic}"`);
  const data = (await res.json()) as {
    title: string;
    description?: string;
    extract: string;
    content_urls?: { desktop?: { page?: string } };
    thumbnail?: { source?: string };
  };

  return {
    title: data.title,
    description: data.description,
    extract: data.extract,
    url:
      data.content_urls?.desktop?.page ??
      `https://en.wikipedia.org/wiki/${encodeURIComponent(data.title)}`,
    thumbnail: data.thumbnail?.source,
  };
}

export async function searchWikipedia(query: string): Promise<Array<{ title: string; url: string }>> {
  const res = await fetch(
    `https://en.wikipedia.org/w/api.php?action=opensearch&search=${encodeURIComponent(
      query
    )}&limit=8&format=json&origin=*`
  );
  if (!res.ok) throw new Error(`Search failed (${res.status})`);
  const data = (await res.json()) as [string, string[], string[], string[]];
  const titles = data[1] ?? [];
  const urls = data[3] ?? [];
  return titles.map((title, i) => ({ title, url: urls[i] ?? '' }));
}

export async function fetchHackerNewsTop(limit = 14): Promise<HnStory[]> {
  const idsRes = await fetch('https://hacker-news.firebaseio.com/v0/topstories.json');
  if (!idsRes.ok) throw new Error(`HN API failed (${idsRes.status})`);
  const ids = ((await idsRes.json()) as number[]).slice(0, limit);

  const items = await Promise.all(
    ids.map(async (id) => {
      const r = await fetch(`https://hacker-news.firebaseio.com/v0/item/${id}.json`);
      return r.ok ? ((await r.json()) as HnStory) : null;
    })
  );
  return items.filter((item): item is HnStory => Boolean(item && item.title));
}

export async function searchGithubRepos(query: string): Promise<GithubRepo[]> {
  const res = await fetch(
    `https://api.github.com/search/repositories?q=${encodeURIComponent(query)}&sort=stars&per_page=8`
  );
  if (!res.ok) throw new Error(`GitHub search failed (${res.status})`);
  const json = (await res.json()) as {
    items: Array<{
      id: number;
      full_name: string;
      description: string | null;
      stargazers_count: number;
      language: string | null;
      html_url: string;
    }>;
  };
  return json.items.map((r) => ({
    id: r.id,
    fullName: r.full_name,
    description: r.description,
    stars: r.stargazers_count,
    language: r.language,
    url: r.html_url,
  }));
}

export async function fetchPublicIp(): Promise<string> {
  const res = await fetch('https://api.ipify.org?format=json');
  if (!res.ok) throw new Error(`IP lookup failed (${res.status})`);
  const data = (await res.json()) as { ip: string };
  return data.ip;
}

export async function measureLatencyMs(url: string): Promise<number> {
  const target = url.startsWith('http') ? url : `https://${url}`;
  const start = performance.now();
  await fetch(target, { mode: 'no-cors', cache: 'no-store' });
  return Math.round(performance.now() - start);
}
