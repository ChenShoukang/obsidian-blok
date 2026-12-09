import React, { useEffect, useRef, useState } from 'react';
import { AsciiBox } from '../components/AsciiBox';
import { VaultEntry } from '../types';
import { decryptVaultData, EncryptedVaultBlob, encryptVaultData } from '../utils/cryptoVault';

interface VaultModuleProps {
  seedEntries: VaultEntry[];
  persistedBlob: EncryptedVaultBlob | null;
  onBlobChange: (blob: EncryptedVaultBlob, count: number) => void;
}

const AUTO_LOCK_SECONDS = 5 * 60; // 5-minute inactivity auto-lock

const CAT_LABELS: Record<VaultEntry['category'], string> = {
  LOGIN: '账号密码',
  API_KEY: '密钥',
  RECOVERY: '恢复码',
  NOTE: '私密笔记',
};

const LOCK_ART = `
      ╭─────────╮
      │  ╭───╮  │
      │  │   │  │
    ╭─┴──┴───┴──┴─╮
    │  ░░░░░░░░░  │
    │  ░░  ◈  ░░  │
    │  ░░  │  ░░  │
    │  ░░░░░░░░░  │
    ╰─────────────╯
`;

export const VaultModule: React.FC<VaultModuleProps> = ({
  seedEntries,
  persistedBlob,
  onBlobChange,
}) => {
  const [encryptedBlob, setEncryptedBlob] = useState<EncryptedVaultBlob | null>(persistedBlob);
  const [unlocked, setUnlocked] = useState(false);
  const [entries, setEntries] = useState<VaultEntry[]>([]);
  const [activePass, setActivePass] = useState('');

  // Setup / Unlock form state
  const [passphrase, setPassphrase] = useState('');
  const [confirmPass, setConfirmPass] = useState('');
  const [includeSamples, setIncludeSamples] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [decryptAnim, setDecryptAnim] = useState<string | null>(null);

  // Unlocked operations state
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [showCipher, setShowCipher] = useState(false);
  const [idleRemaining, setIdleRemaining] = useState(AUTO_LOCK_SECONDS);
  const lastActivityRef = useRef<number>(Date.now());

  // Add / Edit entry state
  const [showAdd, setShowAdd] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formTitle, setFormTitle] = useState('');
  const [formCategory, setFormCategory] = useState<VaultEntry['category']>('LOGIN');
  const [formUser, setFormUser] = useState('');
  const [formSecret, setFormSecret] = useState('');

  // Change master password modal state
  const [showChangePass, setShowChangePass] = useState(false);
  const [oldPassInput, setOldPassInput] = useState('');
  const [newPassInput, setNewPassInput] = useState('');
  const [newPassConfirm, setNewPassConfirm] = useState('');
  const [passStatus, setPassStatus] = useState('');

  useEffect(() => {
    if (persistedBlob) {
      setEncryptedBlob(persistedBlob);
    }
  }, [persistedBlob]);

  const handleLock = () => {
    setUnlocked(false);
    setEntries([]);
    setActivePass('');
    setRevealedIds({});
    setShowAdd(false);
    setEditingId(null);
    setShowChangePass(false);
  };

  // 5-minute idle auto-lock watchdog when unlocked
  useEffect(() => {
    if (!unlocked) return;
    lastActivityRef.current = Date.now();
    setIdleRemaining(AUTO_LOCK_SECONDS);

    const bump = () => {
      lastActivityRef.current = Date.now();
    };
    window.addEventListener('pointerdown', bump);
    window.addEventListener('keydown', bump);

    const timer = window.setInterval(() => {
      const elapsed = Math.floor((Date.now() - lastActivityRef.current) / 1000);
      const left = Math.max(0, AUTO_LOCK_SECONDS - elapsed);
      setIdleRemaining(left);
      if (left <= 0) {
        handleLock();
      }
    }, 1000);

    return () => {
      window.removeEventListener('pointerdown', bump);
      window.removeEventListener('keydown', bump);
      window.clearInterval(timer);
    };
  }, [unlocked]);

  const runDecryptScramble = (onDone: () => void) => {
    const glyphs = '0123456789ABCDEF#@$%&*░▒▓';
    let step = 0;
    const timer = window.setInterval(() => {
      step++;
      let noise = '';
      for (let i = 0; i < 30; i++) {
        noise += glyphs[Math.floor(Math.random() * glyphs.length)];
      }
      setDecryptAnim(`AES-256-GCM :: ${noise}`);
      if (step >= 8) {
        window.clearInterval(timer);
        setDecryptAnim(null);
        onDone();
      }
    }, 32);
  };

  const persistEntries = async (nextList: VaultEntry[], pass: string) => {
    const blob = await encryptVaultData(JSON.stringify(nextList), pass);
    setEncryptedBlob(blob);
    setEntries(nextList);
    onBlobChange(blob, nextList.length);
  };

  const handleInitVault = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (passphrase.length < 6) {
      setErrorMsg('主密码至少需要 6 位字符');
      return;
    }
    if (passphrase !== confirmPass) {
      setErrorMsg('两次输入的主密码不一致');
      return;
    }
    const initialList = includeSamples ? seedEntries : [];
    const chosenPass = passphrase;
    await persistEntries(initialList, chosenPass);
    runDecryptScramble(() => {
      setActivePass(chosenPass);
      setUnlocked(true);
      setPassphrase('');
      setConfirmPass('');
    });
  };

  const handleUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!encryptedBlob) return;
    setErrorMsg('');
    try {
      const jsonStr = await decryptVaultData(encryptedBlob, passphrase);
      const parsed: VaultEntry[] = JSON.parse(jsonStr);
      const chosenPass = passphrase;
      runDecryptScramble(() => {
        setEntries(parsed);
        setActivePass(chosenPass);
        setUnlocked(true);
        setPassphrase('');
      });
    } catch {
      setErrorMsg('密码错误，解密校验失败');
    }
  };

  const openAddForm = () => {
    setEditingId(null);
    setFormTitle('');
    setFormCategory('LOGIN');
    setFormUser('');
    setFormSecret('');
    setShowAdd(true);
  };

  const openEditForm = (entry: VaultEntry) => {
    setEditingId(entry.id);
    setFormTitle(entry.title);
    setFormCategory(entry.category);
    setFormUser(entry.username);
    setFormSecret(entry.secret);
    setShowAdd(true);
  };

  const handleSaveEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formTitle.trim() || !formSecret.trim()) return;

    const today = new Date().toISOString().slice(0, 10);
    let nextList: VaultEntry[];
    if (editingId) {
      nextList = entries.map((item) =>
        item.id === editingId
          ? {
              ...item,
              title: formTitle.trim(),
              category: formCategory,
              username: formUser.trim() || '—',
              secret: formSecret.trim(),
              updatedAt: today,
            }
          : item
      );
    } else {
      const created: VaultEntry = {
        id: `v-${Date.now()}`,
        title: formTitle.trim(),
        category: formCategory,
        username: formUser.trim() || '—',
        secret: formSecret.trim(),
        updatedAt: today,
      };
      nextList = [created, ...entries];
    }

    await persistEntries(nextList, activePass);
    setShowAdd(false);
    setEditingId(null);
  };

  const handleDeleteEntry = async (id: string) => {
    const nextList = entries.filter((e) => e.id !== id);
    await persistEntries(nextList, activePass);
  };

  const handleChangeMasterPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPassStatus('');
    if (oldPassInput !== activePass) {
      setPassStatus('当前主密码不正确');
      return;
    }
    if (newPassInput.length < 6) {
      setPassStatus('新主密码至少需要 6 位字符');
      return;
    }
    if (newPassInput !== newPassConfirm) {
      setPassStatus('两次输入的新密码不一致');
      return;
    }
    await persistEntries(entries, newPassInput);
    setActivePass(newPassInput);
    setOldPassInput('');
    setNewPassInput('');
    setNewPassConfirm('');
    setShowChangePass(false);
  };

  const handleCopy = (id: string, text: string) => {
    navigator.clipboard?.writeText(text);
    setCopiedId(id);
    window.setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 2000);
  };

  // First-time Initialization View (User sets their own Master Password!)
  if (!encryptedBlob) {
    return (
      <div className="mo-container">
        <AsciiBox
          title="初始化加密密码本"
          glyph="⛨"
          rightSlot={<span className="mo-pill mo-pill-accent">AES-256-GCM</span>}
        >
          <div className="mo-vault-lock-screen">
            <pre className="mo-ascii-art">{LOCK_ART}</pre>
            <div style={{ marginTop: 8, fontWeight: 700 }}>设置你的个人主密码</div>

            <form
              onSubmit={handleInitVault}
              style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 18 }}
            >
              <input
                className="mo-input"
                type="password"
                placeholder="输入主密码（至少 6 位）"
                value={passphrase}
                onChange={(e) => setPassphrase(e.target.value)}
                required
              />
              <input
                className="mo-input"
                type="password"
                placeholder="再次确认主密码"
                value={confirmPass}
                onChange={(e) => setConfirmPass(e.target.value)}
                required
              />
              <label
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 6,
                  fontSize: 12,
                  color: 'var(--mo-fg-soft)',
                  cursor: 'pointer',
                }}
              >
                <input
                  type="checkbox"
                  checked={includeSamples}
                  onChange={(e) => setIncludeSamples(e.target.checked)}
                />
                初始写入示例条项（可随时删除）
              </label>
              <button type="submit" className="mo-btn mo-btn-primary">
                创建并加密密码本 ↵
              </button>
            </form>

            {errorMsg && (
              <div style={{ color: 'var(--mo-fg)', fontSize: 12, marginTop: 12, fontWeight: 600 }}>
                {errorMsg}
              </div>
            )}
          </div>
        </AsciiBox>
      </div>
    );
  }

  // Locked View
  if (!unlocked) {
    return (
      <div className="mo-container">
        <AsciiBox
          title="密码本"
          glyph="⛨"
          rightSlot={<span className="mo-pill mo-pill-accent">已锁定 · AES-256</span>}
        >
          <div className="mo-vault-lock-screen">
            <pre className="mo-ascii-art">{LOCK_ART}</pre>
            <div style={{ marginTop: 8, fontWeight: 700, letterSpacing: '0.06em' }}>
              密码本已锁定
            </div>

            {decryptAnim ? (
              <div
                className="mo-accent mo-mono"
                style={{
                  margin: '18px 0',
                  padding: '10px',
                  border: '1px dashed var(--mo-border-strong)',
                  fontSize: 12,
                }}
              >
                {decryptAnim}
              </div>
            ) : (
              <form
                onSubmit={handleUnlock}
                style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 18 }}
              >
                <div style={{ display: 'flex', gap: 8 }}>
                  <input
                    className="mo-input"
                    type="password"
                    placeholder="输入主密码解锁"
                    value={passphrase}
                    onChange={(e) => setPassphrase(e.target.value)}
                  />
                  <button type="submit" className="mo-btn mo-btn-primary">
                    解锁
                  </button>
                </div>
                <div style={{ display: 'flex', justifyContent: 'center' }}>
                  <button
                    type="button"
                    className="mo-btn mo-btn-sm mo-btn-ghost"
                    onClick={() => setShowCipher((v) => !v)}
                  >
                    {showCipher ? '隐藏密文' : '查看本地密文'}
                  </button>
                </div>
              </form>
            )}

            {errorMsg && (
              <div style={{ color: 'var(--mo-fg)', fontSize: 12, marginTop: 12, fontWeight: 600 }}>
                {errorMsg}
              </div>
            )}

            {showCipher && (
              <pre
                className="mo-selectable mo-mono"
                style={{
                  marginTop: 16,
                  textAlign: 'left',
                  padding: 12,
                  background: 'var(--mo-bg)',
                  border: '1px solid var(--mo-border)',
                  borderRadius: 'var(--mo-radius-sm)',
                  fontSize: 11,
                  overflowX: 'auto',
                  whiteSpace: 'pre-wrap',
                  wordBreak: 'break-all',
                }}
              >
                {JSON.stringify(encryptedBlob, null, 2)}
              </pre>
            )}
          </div>
        </AsciiBox>
      </div>
    );
  }

  const idleMin = Math.floor(idleRemaining / 60);
  const idleSec = String(idleRemaining % 60).padStart(2, '0');

  return (
    <div className="mo-container">
      <AsciiBox
        title={`密码本（${entries.length} 项）`}
        glyph="⛨"
        rightSlot={
          <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
            <span className="mo-pill" title="无操作自动锁定倒计时">
              自动锁 {idleMin}:{idleSec}
            </span>
            <button
              type="button"
              className="mo-btn mo-btn-sm"
              onClick={() => setShowChangePass((v) => !v)}
            >
              改主密码
            </button>
            <button
              type="button"
              className="mo-btn mo-btn-sm"
              onClick={() => setShowCipher((v) => !v)}
            >
              {showCipher ? '隐藏密文' : '密文'}
            </button>
            <button
              type="button"
              className="mo-btn mo-btn-sm mo-btn-primary"
              onClick={() => (showAdd ? setShowAdd(false) : openAddForm())}
            >
              {showAdd ? '取消' : '+ 新增'}
            </button>
            <button type="button" className="mo-btn mo-btn-sm" onClick={handleLock}>
              锁定
            </button>
          </div>
        }
        noPadding
      >
        {showChangePass && (
          <form
            onSubmit={handleChangeMasterPassword}
            style={{
              padding: 16,
              borderBottom: '1px solid var(--mo-border)',
              background: 'var(--mo-bg)',
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))',
              gap: 8,
            }}
          >
            <input
              className="mo-input"
              type="password"
              placeholder="当前主密码"
              value={oldPassInput}
              onChange={(e) => setOldPassInput(e.target.value)}
              required
            />
            <input
              className="mo-input"
              type="password"
              placeholder="新主密码（至少 6 位）"
              value={newPassInput}
              onChange={(e) => setNewPassInput(e.target.value)}
              required
            />
            <input
              className="mo-input"
              type="password"
              placeholder="确认新主密码"
              value={newPassConfirm}
              onChange={(e) => setNewPassConfirm(e.target.value)}
              required
            />
            <button type="submit" className="mo-btn mo-btn-primary">
              重新加密保存
            </button>
            {passStatus && (
              <div style={{ gridColumn: '1 / -1', fontSize: 12, fontWeight: 600 }}>
                {passStatus}
              </div>
            )}
          </form>
        )}

        {showAdd && (
          <form
            onSubmit={handleSaveEntry}
            style={{
              padding: 16,
              borderBottom: '1px solid var(--mo-border)',
              background: 'var(--mo-bg)',
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
              gap: 8,
            }}
          >
            <input
              className="mo-input"
              placeholder="名称"
              value={formTitle}
              onChange={(e) => setFormTitle(e.target.value)}
              required
            />
            <select
              className="mo-select"
              value={formCategory}
              onChange={(e) => setFormCategory(e.target.value as VaultEntry['category'])}
            >
              <option value="LOGIN">账号密码</option>
              <option value="API_KEY">密钥</option>
              <option value="RECOVERY">恢复码</option>
              <option value="NOTE">私密笔记</option>
            </select>
            <input
              className="mo-input"
              placeholder="账号 / 备注"
              value={formUser}
              onChange={(e) => setFormUser(e.target.value)}
            />
            <input
              className="mo-input"
              placeholder="密码 / 私密内容"
              value={formSecret}
              onChange={(e) => setFormSecret(e.target.value)}
              required
            />
            <button type="submit" className="mo-btn mo-btn-primary" style={{ gridColumn: '1 / -1' }}>
              {editingId ? '更新并重新加密' : '加密保存'}
            </button>
          </form>
        )}

        <div>
          {entries.length === 0 ? (
            <div className="mo-muted" style={{ textAlign: 'center', padding: '28px 0' }}>
              暂无条目，点击右上角「+ 新增」添加第一条加密记录
            </div>
          ) : (
            entries.map((entry) => {
              const isShown = !!revealedIds[entry.id];
              return (
                <div key={entry.id} className="mo-vault-row">
                  <div>
                    <span className="mo-pill" style={{ marginRight: 8 }}>
                      {CAT_LABELS[entry.category]}
                    </span>
                    <strong>{entry.title}</strong>
                  </div>
                  <div className="mo-muted mo-selectable">{entry.username}</div>
                  <div className="mo-selectable mo-mono" style={{ wordBreak: 'break-all', fontSize: 12 }}>
                    {isShown ? (
                      <span>{entry.secret}</span>
                    ) : (
                      <span className="mo-muted">
                        {'•'.repeat(Math.min(18, Math.max(10, entry.secret.length)))}
                      </span>
                    )}
                  </div>
                  <div style={{ display: 'flex', gap: 5 }}>
                    <button
                      type="button"
                      className="mo-btn mo-btn-sm"
                      onClick={() =>
                        setRevealedIds((prev) => ({ ...prev, [entry.id]: !prev[entry.id] }))
                      }
                    >
                      {isShown ? '隐藏' : '查看'}
                    </button>
                    <button
                      type="button"
                      className="mo-btn mo-btn-sm"
                      onClick={() => handleCopy(entry.id, entry.secret)}
                    >
                      {copiedId === entry.id ? '✓' : '复制'}
                    </button>
                    <button
                      type="button"
                      className="mo-btn mo-btn-sm mo-btn-ghost"
                      onClick={() => openEditForm(entry)}
                    >
                      编辑
                    </button>
                    <button
                      type="button"
                      className="mo-btn mo-btn-sm mo-btn-ghost"
                      onClick={() => void handleDeleteEntry(entry.id)}
                    >
                      ×
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </AsciiBox>

      {showCipher && (
        <AsciiBox title="加密密文 · .vault.enc.json" glyph="⊞">
          <pre
            className="mo-selectable mo-mono"
            style={{
              margin: 0,
              fontSize: 11,
              whiteSpace: 'pre-wrap',
              wordBreak: 'break-all',
              color: 'var(--mo-fg-soft)',
            }}
          >
            {JSON.stringify(encryptedBlob, null, 2)}
          </pre>
        </AsciiBox>
      )}
    </div>
  );
};
