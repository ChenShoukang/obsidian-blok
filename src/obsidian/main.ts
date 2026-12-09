import { Plugin, WorkspaceLeaf } from 'obsidian';
import {
  DEFAULT_PERSISTED_STATE,
  PersistedState,
  StorageAdapter,
} from '../storage/vaultAdapter';
import { ModuleId } from '../types';
import { MonoOsSettingTab } from './MonoOsSettingTab';
import { MonoOsView, VIEW_TYPE_MONO_OS } from './MonoOsView';
import { createObsidianStorageAdapter } from './obsidianAdapter';

export default class MonoOsPlugin extends Plugin {
  adapter!: StorageAdapter;
  cachedState: PersistedState = { ...DEFAULT_PERSISTED_STATE };
  private pendingModule: ModuleId = 'overview';

  async onload(): Promise<void> {
    this.adapter = createObsidianStorageAdapter(this);
    this.cachedState = await this.adapter.loadState();

    this.registerView(
      VIEW_TYPE_MONO_OS,
      (leaf: WorkspaceLeaf) => new MonoOsView(leaf, this.adapter, this.pendingModule)
    );

    this.addRibbonIcon('layout-grid', '打开 blok 工作台', () => {
      void this.activateView('overview');
    });

    this.addCommand({
      id: 'open-blok',
      name: '打开 blok 工作台',
      callback: () => void this.activateView('overview'),
    });

    this.addCommand({
      id: 'open-blok-stream',
      name: 'blok · 笔记',
      callback: () => void this.activateView('stream'),
    });

    this.addCommand({
      id: 'open-blok-shelf',
      name: 'blok · 影音',
      callback: () => void this.activateView('shelf'),
    });

    this.addCommand({
      id: 'open-blok-clips',
      name: 'blok · 阅读',
      callback: () => void this.activateView('clips'),
    });

    this.addCommand({
      id: 'open-blok-review',
      name: 'blok · 复习',
      callback: () => void this.activateView('review'),
    });

    this.addCommand({
      id: 'open-blok-vault',
      name: 'blok · 密码本',
      callback: () => void this.activateView('vault'),
    });

    this.addCommand({
      id: 'open-blok-oracle',
      name: 'blok · 助手',
      callback: () => void this.activateView('oracle'),
    });

    this.addSettingTab(new MonoOsSettingTab(this.app, this));
  }

  async activateView(module: ModuleId = 'overview'): Promise<void> {
    const { workspace } = this.app;
    this.pendingModule = module;

    let leaf: WorkspaceLeaf | null = null;
    const leaves = workspace.getLeavesOfType(VIEW_TYPE_MONO_OS);

    if (leaves.length > 0) {
      leaf = leaves[0];
    } else {
      leaf = workspace.getLeaf('tab');
      await leaf.setViewState({ type: VIEW_TYPE_MONO_OS, active: true });
    }

    if (leaf) {
      workspace.revealLeaf(leaf);
    }
  }

  onunload(): void {
    // Obsidian detaches registered views automatically
  }
}
