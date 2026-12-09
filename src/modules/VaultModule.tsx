import React, { useEffect, useState } from 'react';
import { AsciiBox } from '../components/AsciiBox';
import { VaultEntry } from '../types';
import { decryptVaultData, EncryptedVaultBlob, encryptVaultData } from '../utils/cryptoVault';

interface VaultModuleProps {
  seedEntries: VaultEntry[];
  persistedBlob: EncryptedVaultBlob | null;
  onBlobChange: (blob: EncryptedVaultBlob, count: number) => void;
}

const DEFAULT_PASS = 'blok2026';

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
  const [passphrase, setPassphrase] = useState('');
  const [activePass, setActivePass] = useState(DEFAULT_PASS);
  const [errorMsg, setErrorMsg] = useState('');
  const [decryptAnim, setDecryptAnim] = useState<string | null>(null);
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [showCipher, setShowCipher] = useState(false);

  const [showAdd, setShowAdd] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newCategory, setNewCategory] = useState<VaultEntry['category']>('LOGIN');
  const [newUser, setNewUser] = useState('');
  const [newSecret, setNewSecret] = useState('');

  useEffect(() => {
    if (persistedBlob) {
      setEncryptedBlob(persistedBlob);
      return;
    }
    let mounted = true;
    encryptVaultData(JSON.stringify(seedEntries), DEFAULT_PASS).then((blob) => {
      if (mounted) {
        setEncryptedBlob(blob);
        onBlobChange(blob, seedEntries.length);
      }
    });
    return () => {
      mounted = false;
    };
  }, [seedEntries, persistedBlob]);

  const runDecryptScramble = (onDone: () => void) => {
    const glyphs = '0123456789ABCDEF#@$%&*░▒▓';
    let step = 0;
    const timer = window.setInterval(() => {
      step++;
      let noise = '';
      for (let i = 0; i < 32; i++) {
        noise += glyphs[Math.floor(Math.random() * glyphs.length)];
      }
      setDecryptAnim(`解密中 :: ${noise}`);
      if (step >= 9) {
        window.clearInterval(timer);
        setDecryptAnim(null);
        onDone();
      }
    }, 35);
  };

  const handleUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!encryptedBlob) return;
    setErrorMsg('');

    try {
      const jsonStr = await decryptVaultData(encryptedBlob, passphrase);
      const parsed: VaultEntry[] = JSON.parse(jsonStr);
      runDecryptScramble(() => {
        setEntries(parsed);
        setActivePass(passphrase);
        setUnlocked(true);
        setPassphrase('');
      });
    } catch {
      setErrorMsg('密码错误，校验未通过');
    }
  };

  const handleLock = () => {
    setUnlocked(false);
    setEntries([]);
    setRevealedIds({});
  };

  const handleAddEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || !newSecret.trim()) return;
    const nextEntry: VaultEntry = {
      id: `v-${Date.now()}`,
      title: newTitle.trim(),
      category: newCategory,
      username: newUser.trim() || '—',
      secret: newSecret.trim(),
      updatedAt: new Date().toISOString().slice(0, 10),
    };
    const nextList = [nextEntry, ...entries];
    setEntries(nextList);
    const reEncrypted = await encryptVaultData(JSON.stringify(nextList), activePass);
    setEncryptedBlob(reEncrypted);
    onBlobChange(reEncrypted, nextList.length);
    setNewTitle('');
    setNewUser('');
    setNewSecret('');
    setShowAdd(false);
  };

  const handleCopy = (id: string, text: string) => {
    navigator.clipboard?.writeText(text);
    setCopiedId(id);
    window.setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 2000);
  };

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
            <div style={{ marginTop: 8, fontWeight: 700, letterSpacing: '0.08em' }}>
              保险库已锁定
            </div>

            {decryptAnim ? (
              <div
                className="mo-accent"
                style={{
                  margin: '18px 0',
                  padding: '10px',
                  border: '1px dashed var(--mo-accent)',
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
                    解锁 ↵
                  </button>
                </div>
                <div style={{ display: 'flex', justifyContent: 'center', gap: 8 }}>
                  <button
                    type="button"
                    className="mo-btn mo-btn-sm"
                    onClick={() => setPassphrase(DEFAULT_PASS)}
                  >
                    快速填入默认密码
                  </button>
                  <button
                    type="button"
                    className="mo-btn mo-btn-sm mo-btn-ghost"
                    onClick={() => setShowCipher((v) => !v)}
                  >
                    {showCipher ? '隐藏密文' : '查看密文'}
                  </button>
                </div>
              </form>
            )}

            {errorMsg && (
              <div style={{ color: 'var(--mo-danger)', fontSize: 12, marginTop: 12 }}>
                {errorMsg}
              </div>
            )}

            {showCipher && encryptedBlob && (
              <pre
                className="mo-selectable"
                style={{
                  marginTop: 16,
                  textAlign: 'left',
                  padding: 12,
                  background: 'var(--mo-bg)',
                  border: '1px solid var(--mo-border)',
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

  return (
    <div className="mo-container">
      <AsciiBox
        title={`密码本（${entries.length} 项）`}
        glyph="⛨"
        rightSlot={
          <div style={{ display: 'flex', gap: 6 }}>
            <button
              type="button"
              className="mo-btn mo-btn-sm"
              onClick={() => setShowCipher((v) => !v)}
            >
              {showCipher ? '隐藏密文' : '密文预览'}
            </button>
            <button
              type="button"
              className="mo-btn mo-btn-sm mo-btn-primary"
              onClick={() => setShowAdd((v) => !v)}
            >
              {showAdd ? '取消' : '+ 新增条项'}
            </button>
            <button type="button" className="mo-btn mo-btn-sm" onClick={handleLock}>
              锁定 ⛨
            </button>
          </div>
        }
        noPadding
      >
        {showAdd && (
          <form
            onSubmit={handleAddEntry}
            style={{
              padding: 14,
              borderBottom: '1px solid var(--mo-border)',
              background: 'var(--mo-surface)',
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
              gap: 8,
            }}
          >
            <input
              className="mo-input"
              placeholder="名称"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              required
            />
            <select
              className="mo-select"
              value={newCategory}
              onChange={(e) => setNewCategory(e.target.value as VaultEntry['category'])}
            >
              <option value="LOGIN">账号密码</option>
              <option value="API_KEY">密钥</option>
              <option value="RECOVERY">恢复码</option>
              <option value="NOTE">私密笔记</option>
            </select>
            <input
              className="mo-input"
              placeholder="账号 / 备注"
              value={newUser}
              onChange={(e) => setNewUser(e.target.value)}
            />
            <input
              className="mo-input"
              placeholder="密码 / 私密内容"
              value={newSecret}
              onChange={(e) => setNewSecret(e.target.value)}
              required
            />
            <button type="submit" className="mo-btn mo-btn-primary" style={{ gridColumn: '1 / -1' }}>
              加密保存 ↵
            </button>
          </form>
        )}

        <div>
          {entries.map((entry) => {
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
                <div className="mo-selectable" style={{ fontFamily: 'inherit', wordBreak: 'break-all' }}>
                  {isShown ? (
                    <span className="mo-accent">{entry.secret}</span>
                  ) : (
                    <span className="mo-muted">
                      {'•'.repeat(Math.min(18, Math.max(10, entry.secret.length)))}
                    </span>
                  )}
                </div>
                <div style={{ display: 'flex', gap: 6 }}>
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
                    {copiedId === entry.id ? '✓ 已复制' : '复制'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </AsciiBox>

      {showCipher && encryptedBlob && (
        <AsciiBox title="加密密文 · .vault.enc.json" glyph="⊞">
          <pre
            className="mo-selectable"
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
