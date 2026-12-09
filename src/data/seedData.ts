import { ClipItem, MemoItem, ReviewCard, RssFeed, ShelfItem, TodoItem, VaultEntry } from '../types';

export const SEED_MEMOS: MemoItem[] = [
  {
    id: 'm-01',
    content:
      '下午泡了一壶冷萃，把书桌重新理了一遍。删掉手机里七八个零散记录软件，只留一个干净的个人工作台，心里反而踏实很多。',
    tags: ['生活', '极简'],
    mood: '☀',
    createdAt: '2026-12-09T14:22:00+08:00',
    volume: '2026-12',
  },
  {
    id: 'm-02',
    content:
      '重看《银翼杀手 2049》：配乐里的低频轰鸣和雨夜雾气太迷人了，后半段关于记忆真实性的那场戏百看不厌。',
    tags: ['观影', '随笔'],
    mood: '☾',
    createdAt: '2026-12-08T22:45:00+08:00',
    volume: '2026-12',
  },
  {
    id: 'm-03',
    content:
      '早起跑完五公里，冬天的风有点冷但空气特别透亮。顺路在街角买了热豆浆，效率高的一天通常从不赖床开始。',
    tags: ['运动', '日常'],
    mood: '⚡',
    createdAt: '2026-12-07T08:15:00+08:00',
    volume: '2026-12',
  },
  {
    id: 'm-04',
    content:
      '读完《设计心理学》第四章关于「心智模型」的段落：真正顺手的器物不会逼着你去记说明书，所有反馈都在意料之中。',
    tags: ['读书', '思考'],
    mood: '☀',
    createdAt: '2026-12-05T11:30:00+08:00',
    volume: '2026-12',
  },
  {
    id: 'm-05',
    content:
      '周末在咖啡馆花了三小时推完《极乐迪斯科》第三天主线，文本密度高得惊人，内陆帝国的独白像一首阴郁又温柔的诗。',
    tags: ['游戏', '周末'],
    mood: '☁',
    createdAt: '2026-11-29T19:05:00+08:00',
    volume: '2026-11',
  },
  {
    id: 'm-06',
    content:
      '把常用账号密码和备用恢复码整理进加密保险库，顺手清理了一批三年没登录过的旧服务。',
    tags: ['整理', '效率'],
    mood: '⚡',
    createdAt: '2026-11-24T21:18:00+08:00',
    volume: '2026-11',
  },
];

export const SEED_SHELF: ShelfItem[] = [
  {
    id: 's-01',
    title: '沙丘',
    subtitle: '丹尼斯·维伦纽瓦',
    category: 'cinema',
    status: 'done',
    rating: 5,
    year: '2021',
    review: '极致的几何构图与沙漠尺度的压迫感，每一帧都像建筑素描。',
    progressLabel: '155 分钟 · 看过',
    posterSeed: 'dune',
  },
  {
    id: 's-02',
    title: '极乐迪斯科',
    subtitle: 'ZA/UM · 角色扮演',
    category: 'game',
    status: 'active',
    rating: 5,
    year: '2019',
    review: '文本艺术与油画美学的巅峰，对话树本身就是一本互动文学巨著。',
    progressLabel: '64.2 小时 · 在玩',
    hoursPlayed: 64.2,
    posterSeed: 'disco',
  },
  {
    id: 's-03',
    title: '三体 II · 黑暗森林',
    subtitle: '刘慈欣 · 重庆出版社',
    category: 'book',
    status: 'done',
    rating: 5,
    year: '2008',
    review: '面壁计划与水滴降临的冷峻想象力，宇宙社会学公理极简而锋利。',
    progressLabel: '470 / 470 页 · 读完',
    posterSeed: 'threebody',
  },
  {
    id: 's-04',
    title: '银翼杀手 2049',
    subtitle: '丹尼斯·维伦纽瓦',
    category: 'cinema',
    status: 'done',
    rating: 5,
    year: '2017',
    review: '琥珀色沙尘与冷灰雨夜的色彩教科书，关于记忆与真实性的漫长独白。',
    progressLabel: '164 分钟 · 重温',
    posterSeed: 'blade',
  },
  {
    id: 's-05',
    title: '黑神话：悟空',
    subtitle: '游戏科学 · 动作冒险',
    category: 'game',
    status: 'done',
    rating: 4,
    year: '2024',
    review: '中式古建扫描与章节末尾定格动画质感惊艳，二周目全成就达成。',
    progressLabel: '92.8 小时 · 通关',
    hoursPlayed: 92.8,
    posterSeed: 'wukong',
  },
  {
    id: 's-06',
    title: '设计心理学',
    subtitle: '唐·诺曼',
    category: 'book',
    status: 'active',
    rating: 4,
    year: '2013',
    review: '好设计是隐形的，坏设计会让你怀疑自己。正在重读心智模型章节。',
    progressLabel: '218 / 310 页 · 在读',
    posterSeed: 'design',
  },
];

export const SEED_TODOS: TodoItem[] = [
  { id: 't-01', text: '整理 12 月读书笔记并生成复习卡片', done: false },
  { id: 't-02', text: '清完今日到期的 FSRS 记忆卡片', done: false },
  { id: 't-03', text: '阅读 RSS 未读文章并剪藏精华段落', done: true },
];

export const SEED_FEEDS: RssFeed[] = [
  { id: 'f-01', title: '阮一峰的网络日志', url: 'https://www.ruanyifeng.com/blog/atom.xml', lastFetched: '2026-12-09' },
  { id: 'f-02', title: '少数派 Matrix', url: 'https://sspai.com/feed', lastFetched: '2026-12-09' },
];

export const SEED_CLIPS: ClipItem[] = [
  {
    id: 'c-01',
    title: 'Local-First Software：你拥有你的数据，即便跨越十年',
    url: 'https://www.inkandswitch.com/local-first/',
    source: 'Ink & Switch',
    excerpt: '本地优先软件把数据主权交还给用户，网络只是多端同步与协作的通道，而非囚禁文件的牢笼。',
    tags: ['架构', '本地优先'],
    kind: 'clip',
    read: false,
    savedAt: '2026-12-09',
  },
  {
    id: 'c-02',
    title: '瑞士国际主义平面风格与网格系统的当代演进',
    url: 'https://example.com/swiss-grid',
    source: '少数派 Matrix',
    excerpt: '严格的数学网格并非限制创意，恰恰通过秩序与留白，让信息密度与呼吸感得以共存。',
    tags: ['设计', '排版'],
    kind: 'rss',
    read: false,
    savedAt: '2026-12-08',
  },
  {
    id: 'c-03',
    title: 'FSRS 间隔重复算法原理解析：为什么比 SM-2 更省时间',
    url: 'https://github.com/open-spaced-repetition/fsrs4anki',
    source: 'Open Spaced Repetition',
    excerpt: '通过稳定度（S）、难度（D）与可提取性（R）三参数模型，在同等记忆留存率下减少约 20%-30% 复习次数。',
    tags: ['记忆', '算法'],
    kind: 'clip',
    read: true,
    savedAt: '2026-12-06',
  },
];

export const SEED_REVIEW_CARDS: ReviewCard[] = [
  {
    id: 'r-01',
    deck: '设计思考',
    front: '唐·诺曼在《设计心理学》中提出的「可供性（Affordance）」指什么？',
    back: '物体本身物理特征与人的能力之间的关系——无需阅读说明书，一眼就能感知它可以如何被操作（如门把手暗示拉、平板暗示推）。',
    stability: 3.2,
    difficulty: 4.5,
    reps: 2,
    lapses: 0,
    due: '2026-12-09T00:00:00+08:00',
    lastReview: '2026-12-06T09:00:00+08:00',
  },
  {
    id: 'r-02',
    deck: '算法与效率',
    front: 'FSRS 记忆模型中的三个核心变量（D / S / R）分别代表什么？',
    back: 'D = Difficulty（卡片固有难度）；S = Stability（记忆稳定度，即保留率降至 90% 所需的天数）；R = Retrievability（当前时刻成功回忆的概率）。',
    stability: 1.5,
    difficulty: 5.2,
    reps: 1,
    lapses: 0,
    due: '2026-12-09T00:00:00+08:00',
    lastReview: '2026-12-07T18:00:00+08:00',
  },
  {
    id: 'r-03',
    deck: '科幻与文学',
    front: '《三体 II》中「宇宙社会学」的两条基本公理是什么？',
    back: '第一，生存是文明的第一需要；第二，文明不断增长和扩张，但宇宙中的物质总量保持不变。由此结合猜疑链与技术爆炸推导出「黑暗森林法则」。',
    stability: 6.4,
    difficulty: 3.8,
    reps: 3,
    lapses: 0,
    due: '2026-12-09T00:00:00+08:00',
    lastReview: '2026-12-03T10:00:00+08:00',
  },
  {
    id: 'r-04',
    deck: '加密与安全',
    front: '为什么 AES-GCM 加密每次保存都必须生成全新的随机 IV（Nonce）？',
    back: '在相同密钥下重复使用 IV 会导致密文流异或泄露明文信息并破坏认证标签（GHASH）的安全性，因此每次加密均需使用 CSPRNG 生成 96-bit 随机 IV。',
    stability: 12.0,
    difficulty: 4.2,
    reps: 4,
    lapses: 0,
    due: '2026-12-18T00:00:00+08:00',
    lastReview: '2026-12-06T12:00:00+08:00',
  },
];

export const SEED_VAULT: VaultEntry[] = [
  {
    id: 'v-01',
    title: '笔记云同步 · WebDAV',
    category: 'LOGIN',
    username: 'vault@icloud.com',
    secret: 'wk9-X7mP-49qL-82vR-sync',
    updatedAt: '2026-12-06',
  },
  {
    id: 'v-02',
    title: '大模型接口密钥',
    category: 'API_KEY',
    username: '个人主力额度',
    secret: 'sk-live-9f8a7b6c5d4e3f2a1b0c9d8e7f6a5b4c',
    updatedAt: '2026-12-08',
  },
  {
    id: 'v-03',
    title: 'GitHub 两步验证恢复码',
    category: 'RECOVERY',
    username: 'github-personal',
    secret: '7A9C-4F1E / 8B2D-0A6C / 5E3F-9C1B',
    updatedAt: '2026-11-24',
  },
  {
    id: 'v-04',
    title: '2027 年度私密计划',
    category: 'NOTE',
    username: '私密便笺',
    secret: '写满 12 卷月度日记，精读 24 本书，保持每周三次跑步。',
    updatedAt: '2026-12-09',
  },
];

export function generateHeatmapData(extraToday: number): { date: string; count: number; level: 0 | 1 | 2 | 3 | 4 }[] {
  const days = 364; // Full 52-week GitHub-style matrix (52 x 7)
  const today = new Date('2026-12-09T12:00:00+08:00');
  const result: { date: string; count: number; level: 0 | 1 | 2 | 3 | 4 }[] = [];

  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(today.getDate() - i);
    const iso = d.toISOString().slice(0, 10);

    const hash = Math.sin(i * 12.9898 + 78.233) * 43758.5453;
    const rand = hash - Math.floor(hash);
    let count = 0;
    if (rand > 0.28) count = 1;
    if (rand > 0.56) count = 2;
    if (rand > 0.78) count = 4;
    if (rand > 0.91) count = 7;

    if (i === 0) {
      count = Math.max(3, count) + extraToday;
    }

    const level: 0 | 1 | 2 | 3 | 4 =
      count === 0 ? 0 : count === 1 ? 1 : count <= 3 ? 2 : count <= 5 ? 3 : 4;

    result.push({ date: iso, count, level });
  }
  return result;
}
