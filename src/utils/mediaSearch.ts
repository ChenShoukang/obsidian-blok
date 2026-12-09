import { MediaCategory } from '../types';

export interface MediaSearchHit {
  title: string;
  subtitle: string;
  year: string;
  category: MediaCategory;
  coverUrl?: string;
}

/**
 * Lightweight zero-key online lookup (inspired by Ryot / bz metadata fetchers):
 * - Books: Open Library Search API
 * - Cinema: Apple iTunes Public Movie Search API (CORS-friendly & free)
 */
export async function searchOnlineMedia(
  query: string,
  category: MediaCategory
): Promise<MediaSearchHit[]> {
  const q = query.trim();
  if (!q) return [];

  if (category === 'book') {
    const url = `https://openlibrary.org/search.json?q=${encodeURIComponent(q)}&limit=6`;
    const res = await fetch(url);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    const docs = Array.isArray(data?.docs) ? data.docs : [];
    return docs.slice(0, 6).map((d: Record<string, unknown>) => {
      const coverId = typeof d.cover_i === 'number' ? d.cover_i : undefined;
      const authors = Array.isArray(d.author_name) ? d.author_name.slice(0, 2).join(', ') : '未知作者';
      return {
        title: String(d.title || q),
        subtitle: authors,
        year: d.first_publish_year ? String(d.first_publish_year) : '—',
        category: 'book' as const,
        coverUrl: coverId ? `https://covers.openlibrary.org/b/id/${coverId}-M.jpg` : undefined,
      };
    });
  }

  // Cinema (and fallback for games via iTunes / software search)
  const entity = category === 'game' ? 'software' : 'movie';
  const url = `https://itunes.apple.com/search?term=${encodeURIComponent(q)}&entity=${entity}&limit=6&country=cn`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const data = await res.json();
  const results = Array.isArray(data?.results) ? data.results : [];

  return results.slice(0, 6).map((item: Record<string, unknown>) => {
    const rawArt = typeof item.artworkUrl100 === 'string' ? item.artworkUrl100 : undefined;
    const hiResArt = rawArt ? rawArt.replace('100x100bb', '400x400bb') : undefined;
    const release = typeof item.releaseDate === 'string' ? item.releaseDate.slice(0, 4) : '—';
    return {
      title: String(item.trackName || item.collectionName || q),
      subtitle: String(item.artistName || '—'),
      year: release,
      category,
      coverUrl: hiResArt,
    };
  });
}

export interface ParsedRssArticle {
  title: string;
  url: string;
  excerpt: string;
  publishedAt: string;
}

/**
 * Parses standard RSS 2.0 or Atom XML strings into clean article records.
 */
export function parseRssXml(xmlText: string): ParsedRssArticle[] {
  const parser = new DOMParser();
  const doc = parser.parseFromString(xmlText, 'text/xml');

  const rssItems = Array.from(doc.querySelectorAll('item'));
  if (rssItems.length > 0) {
    return rssItems.slice(0, 12).map((node) => {
      const title = node.querySelector('title')?.textContent?.trim() || '无标题';
      const url = node.querySelector('link')?.textContent?.trim() || '';
      const rawDesc =
        node.querySelector('description')?.textContent ||
        node.querySelector('content\\:encoded')?.textContent ||
        '';
      const cleanDesc = rawDesc.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
      const pubDate = node.querySelector('pubDate')?.textContent?.trim();
      const iso = pubDate && !Number.isNaN(Date.parse(pubDate))
        ? new Date(pubDate).toISOString().slice(0, 10)
        : new Date().toISOString().slice(0, 10);
      return {
        title,
        url,
        excerpt: cleanDesc.slice(0, 160) || title,
        publishedAt: iso,
      };
    });
  }

  const atomEntries = Array.from(doc.querySelectorAll('entry'));
  return atomEntries.slice(0, 12).map((node) => {
    const title = node.querySelector('title')?.textContent?.trim() || '无标题';
    const linkEl = node.querySelector('link');
    const url = linkEl?.getAttribute('href') || linkEl?.textContent?.trim() || '';
    const rawDesc =
      node.querySelector('summary')?.textContent ||
      node.querySelector('content')?.textContent ||
      '';
    const cleanDesc = rawDesc.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
    const updated = node.querySelector('updated')?.textContent?.trim();
    const iso = updated ? updated.slice(0, 10) : new Date().toISOString().slice(0, 10);
    return {
      title,
      url,
      excerpt: cleanDesc.slice(0, 160) || title,
      publishedAt: iso,
    };
  });
}
