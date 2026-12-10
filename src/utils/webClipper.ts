import { VaultTaskItem } from '../types';

/**
 * Extracts clean readable title, host, excerpt, and Markdown body from raw HTML.
 * Designed for zero-dependency client-side Web Clipping inside Obsidian.
 */
export function extractReadableArticleFromHtml(
  html: string,
  url: string
): {
  title: string;
  source: string;
  excerpt: string;
  fullText: string;
} {
  let source = '网页剪藏';
  try {
    source = new URL(url).hostname.replace(/^www\./, '');
  } catch {
    // keep default
  }

  const decodeEntities = (s: string) =>
    s
      .replace(/&nbsp;/gi, ' ')
      .replace(/&amp;/gi, '&')
      .replace(/&lt;/gi, '<')
      .replace(/&gt;/gi, '>')
      .replace(/&quot;/gi, '"')
      .replace(/&#39;/gi, "'")
      .replace(/&#(\d+);/g, (_, num) => String.fromCharCode(Number(num)));

  // Extract title: og:title -> <title> -> <h1>
  let title = '';
  const ogMatch =
    html.match(/<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)["']/i) ||
    html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:title["']/i);
  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const h1Match = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i);

  title = decodeEntities((ogMatch?.[1] || titleMatch?.[1] || h1Match?.[1] || source).replace(/<[^>]+>/g, ''))
    .replace(/\s+/g, ' ')
    .trim();

  // Prefer <article> or <main> if present
  const articleMatch =
    html.match(/<article[^>]*>([\s\S]*?)<\/article>/i) ||
    html.match(/<main[^>]*>([\s\S]*?)<\/main>/i) ||
    html.match(/<body[^>]*>([\s\S]*?)<\/body>/i);

  let bodyHtml = articleMatch ? articleMatch[1] : html;

  // Strip noisy non-content containers
  bodyHtml = bodyHtml
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, ' ')
    .replace(/<svg[\s\S]*?<\/svg>/gi, ' ')
    .replace(/<nav[\s\S]*?<\/nav>/gi, ' ')
    .replace(/<header[\s\S]*?<\/header>/gi, ' ')
    .replace(/<footer[\s\S]*?<\/footer>/gi, ' ')
    .replace(/<aside[\s\S]*?<\/aside>/gi, ' ');

  // Convert structural blocks into Markdown-ish newlines
  const textWithBreaks = bodyHtml
    .replace(/<(h[1-3])[^>]*>([\s\S]*?)<\/\1>/gi, '\n\n## $2\n\n')
    .replace(/<(p|div|li|blockquote|br|tr)[^>]*>/gi, '\n')
    .replace(/<\/(p|div|li|blockquote)>/gi, '\n')
    .replace(/<[^>]+>/g, '');

  const paragraphs = decodeEntities(textWithBreaks)
    .split(/\n+/)
    .map((line) => line.replace(/\s+/g, ' ').trim())
    .filter((line) => line.length >= 12 || line.startsWith('## '));

  const fullText = paragraphs.slice(0, 60).join('\n\n').slice(0, 12000);
  const plainSummary = paragraphs
    .filter((p) => !p.startsWith('## '))
    .slice(0, 2)
    .join(' ')
    .slice(0, 220);

  return {
    title: title || source,
    source,
    excerpt: plainSummary || title || url,
    fullText: fullText || plainSummary || title,
  };
}

/**
 * Scans unchecked/checked Markdown checklist items (`- [ ] ...` / `- [x] ...`) from a Vault note,
 * ignoring fenced code blocks.
 */
export function parseVaultTasksFromMarkdown(
  content: string,
  filePath: string,
  fileName: string
): VaultTaskItem[] {
  const lines = content.split(/\r?\n/);
  const tasks: VaultTaskItem[] = [];
  let inFence = false;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (/^\s*```/.test(line)) {
      inFence = !inFence;
      continue;
    }
    if (inFence) continue;

    const match = line.match(/^\s*[-*]\s+\[([ xX])\]\s+(.+)$/);
    if (!match) continue;
    const done = match[1].toLowerCase() === 'x';
    const text = match[2].trim();
    if (!text) continue;

    tasks.push({
      id: `vt::${filePath}::${i}`,
      filePath,
      fileName,
      line: i,
      text,
      done,
    });
  }

  return tasks;
}

/**
 * Toggles a specific task line between `- [ ]` and `- [x]` in Markdown text.
 */
export function toggleTaskLineInMarkdown(content: string, lineIndex: number): string {
  const eol = content.includes('\r\n') ? '\r\n' : '\n';
  const lines = content.split(/\r?\n/);
  if (lineIndex < 0 || lineIndex >= lines.length) return content;

  const line = lines[lineIndex];
  if (/^\s*[-*]\s+\[ \]/.test(line)) {
    lines[lineIndex] = line.replace(/^(\s*[-*]\s+)\[ \]/, '$1[x]');
  } else if (/^\s*[-*]\s+\[[xX]\]/.test(line)) {
    lines[lineIndex] = line.replace(/^(\s*[-*]\s+)\[[xX]\]/, '$1[ ]');
  }
  return lines.join(eol);
}

/**
 * Harvests flashcards directly from Obsidian Markdown notes:
 * 1) `Question :: Answer` single-line syntax (obsidian-spaced-repetition style)
 * 2) `==cloze highlight==` sentences converted to fill-in-the-blank cards
 */
export function extractVaultFlashcardsFromMarkdown(
  content: string,
  filePath: string,
  fileName: string
): Array<{ front: string; back: string; deck: string; sourcePath: string }> {
  const lines = content.split(/\r?\n/);
  const cards: Array<{ front: string; back: string; deck: string; sourcePath: string }> = [];
  let inFence = false;
  let inFrontmatter = false;

  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i];
    if (i === 0 && raw.trim() === '---') {
      inFrontmatter = true;
      continue;
    }
    if (inFrontmatter) {
      if (raw.trim() === '---') inFrontmatter = false;
      continue;
    }
    if (/^\s*```/.test(raw)) {
      inFence = !inFence;
      continue;
    }
    if (inFence) continue;

    const trimmed = raw.replace(/^[-*>\s]+/, '').trim();
    if (!trimmed) continue;

    // Pattern 1: Question :: Answer
    const qaIdx = trimmed.indexOf('::');
    if (qaIdx > 1 && qaIdx < trimmed.length - 2 && !trimmed.startsWith('http')) {
      const front = trimmed.slice(0, qaIdx).trim();
      const back = trimmed.slice(qaIdx + 2).trim();
      if (front.length >= 2 && back.length >= 1) {
        cards.push({ front, back, deck: fileName, sourcePath: filePath });
        continue;
      }
    }

    // Pattern 2: ==Cloze highlight==
    const clozeMatch = trimmed.match(/==([^=]{2,80})==/);
    if (clozeMatch) {
      const answer = clozeMatch[1].trim();
      const prompt = trimmed.replace(/==[^=]{2,80}==/, '【 ____ 】');
      cards.push({ front: prompt, back: answer, deck: fileName, sourcePath: filePath });
    }
  }

  return cards;
}

/**
 * Lightweight local relevance scorer for searching Obsidian Vault notes in both Chinese and English.
 */
export function scoreVaultNoteRelevance(
  query: string,
  title: string,
  content: string
): { score: number; snippet: string } {
  const q = query.trim().toLowerCase();
  if (!q) return { score: 0, snippet: '' };

  const tokens = Array.from(
    new Set(
      q
        .split(/[\s,，。？！、；;：:()（）\[\]【】]+/)
        .flatMap((part) => {
          const clean = part.trim();
          if (!clean) return [];
          // For CJK phrases longer than 3 chars, also add 2-char bigrams for recall
          if (/[\u4e00-\u9fa5]/.test(clean) && clean.length >= 4) {
            const grams = [clean];
            for (let i = 0; i < clean.length - 1; i += 2) {
              grams.push(clean.slice(i, i + 2));
            }
            return grams;
          }
          return [clean];
        })
        .filter((t) => t.length >= 2)
    )
  );

  if (tokens.length === 0) return { score: 0, snippet: '' };

  const lowerTitle = title.toLowerCase();
  const lowerBody = content.toLowerCase();
  let score = 0;
  let firstHitPos = -1;

  for (const tok of tokens) {
    if (lowerTitle.includes(tok)) score += 6;
    const pos = lowerBody.indexOf(tok);
    if (pos !== -1) {
      score += 2;
      if (firstHitPos === -1 || pos < firstHitPos) firstHitPos = pos;
    }
  }

  if (score === 0) return { score: 0, snippet: '' };

  const start = Math.max(0, firstHitPos === -1 ? 0 : firstHitPos - 40);
  const rawSnippet = content
    .slice(start, start + 220)
    .replace(/^---[\s\S]*?---/, '')
    .replace(/\s+/g, ' ')
    .trim();

  return { score, snippet: rawSnippet };
}
