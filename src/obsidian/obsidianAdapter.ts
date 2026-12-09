import { normalizePath, Plugin, requestUrl } from 'obsidian';
import {
  buildClipsMarkdown,
  buildMonthlyVolumeMarkdown,
  buildReviewCardsMarkdown,
  buildShelfIndexMarkdown,
  DEFAULT_PERSISTED_STATE,
  PersistedState,
  StorageAdapter,
} from '../storage/vaultAdapter';
import { ClipItem, MemoItem, ReviewCard, ShelfItem } from '../types';
import { EncryptedVaultBlob } from '../utils/cryptoVault';

async function ensureFolder(plugin: Plugin, folderPath: string): Promise<void> {
  const normalized = normalizePath(folderPath);
  const exists = await plugin.app.vault.adapter.exists(normalized);
  if (!exists) {
    await plugin.app.vault.createFolder(normalized);
  }
}

export function createObsidianStorageAdapter(plugin: Plugin): StorageAdapter {
  return {
    mode: 'obsidian',
    vaultName: plugin.app.vault.getName() || 'Obsidian 库',

    async fetchText(url: string): Promise<string> {
      const response = await requestUrl({ url });
      return response.text;
    },

    async loadState(): Promise<PersistedState> {
      const saved = (await plugin.loadData()) as Partial<PersistedState> | null;
      if (!saved) return { ...DEFAULT_PERSISTED_STATE };
      return {
        ...DEFAULT_PERSISTED_STATE,
        ...saved,
        byokConfig: {
          ...DEFAULT_PERSISTED_STATE.byokConfig,
          ...(saved.byokConfig || {}),
        },
      };
    },

    async saveState(state: PersistedState): Promise<void> {
      await plugin.saveData(state);
    },

    async syncMonthlyVolumeMd(
      volume: string,
      items: MemoItem[],
      baseFolder: string
    ): Promise<void> {
      const dir = normalizePath(`${baseFolder}/日记卷`);
      await ensureFolder(plugin, baseFolder);
      await ensureFolder(plugin, dir);
      const filePath = normalizePath(`${dir}/${volume}.md`);
      await plugin.app.vault.adapter.write(filePath, buildMonthlyVolumeMarkdown(volume, items));
    },

    async syncShelfIndexMd(shelf: ShelfItem[], baseFolder: string): Promise<void> {
      const dir = normalizePath(`${baseFolder}/书影音游`);
      await ensureFolder(plugin, baseFolder);
      await ensureFolder(plugin, dir);
      const filePath = normalizePath(`${dir}/书影音游归档.md`);
      await plugin.app.vault.adapter.write(filePath, buildShelfIndexMarkdown(shelf));
    },

    async syncClipsMd(clips: ClipItem[], baseFolder: string): Promise<void> {
      const dir = normalizePath(`${baseFolder}/剪藏订阅`);
      await ensureFolder(plugin, baseFolder);
      await ensureFolder(plugin, dir);
      const filePath = normalizePath(`${dir}/剪藏归档.md`);
      await plugin.app.vault.adapter.write(filePath, buildClipsMarkdown(clips));
    },

    async syncReviewCardsMd(cards: ReviewCard[], baseFolder: string): Promise<void> {
      const dir = normalizePath(`${baseFolder}/复习卡片`);
      await ensureFolder(plugin, baseFolder);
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
  };
}
