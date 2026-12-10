import { arrayBufferToBase64, normalizePath, Plugin, requestUrl, TFile } from 'obsidian';
import {
  buildClipsMarkdown,
  buildMonthlyVolumeMarkdown,
  buildReviewCardsMarkdown,
  buildShelfIndexMarkdown,
  mergeWithDefaults,
  parseMonthlyVolumeMarkdown,
  PersistedState,
  StorageAdapter,
} from '../storage/vaultAdapter';
import {
  ClipItem,
  MemoItem,
  ReviewCard,
  ShelfItem,
  VaultFileSummary,
  VaultSearchHit,
  VaultTaskItem,
} from '../types';
import { EncryptedVaultBlob } from '../utils/cryptoVault';
import {
  extractVaultFlashcardsFromMarkdown,
  parseVaultTasksFromMarkdown,
  scoreVaultNoteRelevance,
  toggleTaskLineInMarkdown,
} from '../utils/webClipper';

async function ensureFolder(plugin: Plugin, folderPath: string): Promise<void> {
  const parts = normalizePath(folderPath).split('/').filter(Boolean);
  let cur = '';
  for (const part of parts) {
    cur = cur ? `${cur}/${part}` : part;
    const exists = await plugin.app.vault.adapter.exists(cur);
    if (!exists) {
      await plugin.app.vault.createFolder(cur);
    }
  }
}

function sanitizeFileName(raw: string): string {
  const cleaned = raw
    .replace(/[\\/:*?"<>|#^[\]]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 64);
  return cleaned || `未命名-${Date.now()}`;
}

export function createObsidianStorageAdapter(plugin: Plugin): StorageAdapter {
  return {
    mode: 'obsidian',
    vaultName: plugin.app.vault.getName() || 'Obsidian 库',

    async fetchText(url: string): Promise<string> {
      const response = await requestUrl({ url });
      return response.text;
    },

    async fetchImageAsDataUrl(url: string): Promise<string | undefined> {
      try {
        const response = await requestUrl({ url });
        const contentType = response.headers['content-type'] || 'image/jpeg';
        const b64 = arrayBufferToBase64(response.arrayBuffer);
        return `data:${contentType};base64,${b64}`;
      } catch {
        return undefined;
      }
    },

    async loadState(): Promise<PersistedState> {
      const saved = (await plugin.loadData()) as Partial<PersistedState> | null;
      return mergeWithDefaults(saved);
    },

    async saveState(state: PersistedState): Promise<void> {
      await plugin.saveData(state);
    },

    async readMonthlyVolumeMd(volume: string, baseFolder: string): Promise<MemoItem[]> {
      const filePath = normalizePath(`${baseFolder}/日记卷/${volume}.md`);
      const exists = await plugin.app.vault.adapter.exists(filePath);
      if (!exists) return [];
      const raw = await plugin.app.vault.adapter.read(filePath);
      return parseMonthlyVolumeMarkdown(raw, volume);
    },

    async syncMonthlyVolumeMd(
      volume: string,
      items: MemoItem[],
      baseFolder: string
    ): Promise<void> {
      const dir = normalizePath(`${baseFolder}/日记卷`);
      await ensureFolder(plugin, dir);
      const filePath = normalizePath(`${dir}/${volume}.md`);
      await plugin.app.vault.adapter.write(filePath, buildMonthlyVolumeMarkdown(volume, items));
    },

    async syncShelfIndexMd(shelf: ShelfItem[], baseFolder: string): Promise<void> {
      const dir = normalizePath(`${baseFolder}/书影音游`);
      await ensureFolder(plugin, dir);
      const filePath = normalizePath(`${dir}/书影音游归档.md`);
      await plugin.app.vault.adapter.write(filePath, buildShelfIndexMarkdown(shelf));
    },

    async syncClipsMd(clips: ClipItem[], baseFolder: string): Promise<void> {
      const dir = normalizePath(`${baseFolder}/阅读订阅`);
      await ensureFolder(plugin, dir);
      const filePath = normalizePath(`${dir}/阅读归档.md`);
      await plugin.app.vault.adapter.write(filePath, buildClipsMarkdown(clips));
    },

    async syncReviewCardsMd(cards: ReviewCard[], baseFolder: string): Promise<void> {
      const dir = normalizePath(`${baseFolder}/复习卡片`);
      await ensureFolder(plugin, dir);
      const filePath = normalizePath(`${dir}/卡片库.md`);
      await plugin.app.vault.adapter.write(filePath, buildReviewCardsMarkdown(cards));
    },

    async syncEncryptedVaultFile(
      blob: EncryptedVaultBlob,
      baseFolder: string
    ): Promise<void> {
      await ensureFolder(plugin, baseFolder);
      const filePath = normalizePath(`${baseFolder}/.vault.enc.json`);
      await plugin.app.vault.adapter.write(filePath, JSON.stringify(blob, null, 2));
    },

    // =========================================================================
    // Deep Obsidian Vault Bridge (v2.0)
    // =========================================================================

    async listVaultFiles(): Promise<{ totalNotes: number; recentFiles: VaultFileSummary[] }> {
      const files = plugin.app.vault.getMarkdownFiles();
      const sorted = [...files].sort((a, b) => b.stat.mtime - a.stat.mtime);
      const recentFiles: VaultFileSummary[] = sorted.slice(0, 40).map((f) => ({
        path: f.path,
        basename: f.basename,
        folder: f.parent?.path && f.parent.path !== '/' ? f.parent.path : '根目录',
        mtime: f.stat.mtime,
        size: f.stat.size,
      }));
      return { totalNotes: files.length, recentFiles };
    },

    async openVaultFile(path: string): Promise<void> {
      await plugin.app.workspace.openLinkText(path, '', false);
    },

    async createAndOpenVaultNote(
      folder: string,
      title: string,
      content: string
    ): Promise<string> {
      const safeName = sanitizeFileName(title);
      const dir = folder.trim() ? normalizePath(folder.trim()) : '';
      if (dir) await ensureFolder(plugin, dir);
      const filePath = normalizePath(dir ? `${dir}/${safeName}.md` : `${safeName}.md`);
      const exists = await plugin.app.vault.adapter.exists(filePath);
      if (!exists) {
        await plugin.app.vault.create(filePath, content);
      }
      await plugin.app.workspace.openLinkText(filePath, '', false);
      return filePath;
    },

    async scanVaultTasks(limit = 40): Promise<VaultTaskItem[]> {
      const files = [...plugin.app.vault.getMarkdownFiles()].sort(
        (a, b) => b.stat.mtime - a.stat.mtime
      );
      const collected: VaultTaskItem[] = [];
      // Scan the 80 most recently modified notes for fast, responsive loading
      for (const file of files.slice(0, 80)) {
        if (file.path.includes('/阅读订阅/阅读归档.md')) continue;
        const content = await plugin.app.vault.cachedRead(file);
        if (!content.includes('[ ]') && !content.includes('[x]') && !content.includes('[X]')) {
          continue;
        }
        const found = parseVaultTasksFromMarkdown(content, file.path, file.basename);
        for (const t of found) {
          if (!t.done) {
            collected.push(t);
            if (collected.length >= limit) return collected;
          }
        }
      }
      return collected;
    },

    async toggleVaultTask(filePath: string, line: number): Promise<boolean> {
      const abstract = plugin.app.vault.getAbstractFileByPath(filePath);
      if (!(abstract instanceof TFile)) return false;
      const raw = await plugin.app.vault.read(abstract);
      const updated = toggleTaskLineInMarkdown(raw, line);
      if (updated === raw) return false;
      await plugin.app.vault.modify(abstract, updated);
      return true;
    },

    async scanVaultFlashcards(): Promise<
      Array<{ front: string; back: string; deck: string; sourcePath: string }>
    > {
      const files = [...plugin.app.vault.getMarkdownFiles()].sort(
        (a, b) => b.stat.mtime - a.stat.mtime
      );
      const results: Array<{ front: string; back: string; deck: string; sourcePath: string }> = [];
      for (const file of files.slice(0, 120)) {
        if (file.path.endsWith('卡片库.md')) continue;
        const content = await plugin.app.vault.cachedRead(file);
        if (!content.includes('::') && !content.includes('==')) continue;
        const cards = extractVaultFlashcardsFromMarkdown(content, file.path, file.basename);
        results.push(...cards);
        if (results.length >= 100) break;
      }
      return results;
    },

    async searchVaultNotes(query: string, limit = 5): Promise<VaultSearchHit[]> {
      const files = [...plugin.app.vault.getMarkdownFiles()].sort(
        (a, b) => b.stat.mtime - a.stat.mtime
      );
      const scored: VaultSearchHit[] = [];
      for (const file of files.slice(0, 150)) {
        const content = await plugin.app.vault.cachedRead(file);
        const { score, snippet } = scoreVaultNoteRelevance(query, file.basename, content);
        if (score > 0) {
          scored.push({ path: file.path, basename: file.basename, snippet, score });
        }
      }
      return scored.sort((a, b) => b.score - a.score).slice(0, limit);
    },

    async saveClipMarkdownNote(clip: ClipItem, baseFolder: string): Promise<string> {
      const dir = normalizePath(`${baseFolder}/阅读订阅/文章`);
      await ensureFolder(plugin, dir);
      const safeName = sanitizeFileName(clip.title);
      const filePath = normalizePath(`${dir}/${safeName}.md`);
      const md = [
        '---',
        `title: "${clip.title.replace(/"/g, '\\"')}"`,
        `source: "${clip.source}"`,
        clip.url ? `url: "${clip.url}"` : '',
        `saved: ${clip.savedAt}`,
        `tags: [${clip.tags.map((t) => `"${t}"`).join(', ')}]`,
        '---',
        '',
        `# ${clip.title}`,
        '',
        clip.url ? `> 原文：${clip.url}` : '',
        '',
        clip.fullText || clip.excerpt,
        '',
      ]
        .filter((line, i, arr) => !(line === '' && arr[i - 1] === ''))
        .join('\n');
      await plugin.app.vault.adapter.write(filePath, md);
      return filePath;
    },

    async saveShelfMarkdownNote(item: ShelfItem, baseFolder: string): Promise<string> {
      const catCn: Record<ShelfItem['category'], string> = {
        book: '读书',
        cinema: '观影',
        game: '游戏',
      };
      const dir = normalizePath(`${baseFolder}/书影音游/笔记`);
      await ensureFolder(plugin, dir);
      const safeName = sanitizeFileName(item.title);
      const filePath = normalizePath(`${dir}/${safeName}.md`);
      const exists = await plugin.app.vault.adapter.exists(filePath);
      if (!exists) {
        const md = [
          '---',
          `title: "${item.title.replace(/"/g, '\\"')}"`,
          `category: "${catCn[item.category]}"`,
          `creator: "${item.subtitle.replace(/"/g, '\\"')}"`,
          `year: "${item.year}"`,
          `rating: ${item.rating}`,
          `status: "${item.status}"`,
          `progress: "${item.progressLabel}"`,
          item.hoursPlayed ? `hours: ${item.hoursPlayed}` : '',
          '---',
          '',
          `# 《${item.title}》`,
          '',
          `- 创作者：${item.subtitle || '—'}`,
          `- 评分：${'★'.repeat(item.rating)}${'☆'.repeat(5 - item.rating)}`,
          `- 进度：${item.progressLabel}`,
          '',
          '## 短评',
          '',
          item.review || '写下你的阅读 / 观影 / 游玩笔记……',
          '',
        ]
          .filter((l, i, arr) => !(l === '' && arr[i - 1] === ''))
          .join('\n');
        await plugin.app.vault.create(filePath, md);
      }
      await plugin.app.workspace.openLinkText(filePath, '', false);
      return filePath;
    },
  };
}
