import { ItemView, WorkspaceLeaf } from 'obsidian';
import React from 'react';
import { createRoot, Root } from 'react-dom/client';
import { App } from '../App';
import { StorageAdapter } from '../storage/vaultAdapter';
import { ModuleId } from '../types';

export const VIEW_TYPE_MONO_OS = 'blok-workbench';

export class MonoOsView extends ItemView {
  private root: Root | null = null;
  private adapter: StorageAdapter;
  private initialModule: ModuleId;

  constructor(leaf: WorkspaceLeaf, adapter: StorageAdapter, initialModule: ModuleId = 'overview') {
    super(leaf);
    this.adapter = adapter;
    this.initialModule = initialModule;
  }

  getViewType(): string {
    return VIEW_TYPE_MONO_OS;
  }

  getDisplayText(): string {
    return 'blok';
  }

  getIcon(): string {
    return 'layout-grid';
  }

  async onOpen(): Promise<void> {
    this.contentEl.empty();
    this.contentEl.addClass('mono-os-view-content');
    const mountEl = this.contentEl.createDiv({ cls: 'mono-os-mount' });
    mountEl.style.width = '100%';
    mountEl.style.height = '100%';

    this.root = createRoot(mountEl);
    this.root.render(
      React.createElement(App, {
        adapter: this.adapter,
        initialModule: this.initialModule,
      })
    );
  }

  async onClose(): Promise<void> {
    if (this.root) {
      this.root.unmount();
      this.root = null;
    }
    this.contentEl.empty();
  }
}
