/** Reading appearance: shared defaults, options, and validation for both halves. */
export const READING_DEFAULTS = {
  readingTheme: 'auto',
  readingFont: 'serif',
  customFont: '',
  density: 'comfortable',
  fontSize: 19,
  lineHeight: 1.9,
  textWidth: 36,
  defaultVersion: 'rewrite',
  showImages: true,
};

/** Network settings are separate so resetting reading appearance never clears a proxy choice. */
export const FEED_NETWORK_DEFAULTS = {
  feedProxyMode: 'inherit',
  feedProxyUrl: '',
};

/** Background refresh settings, kept separate for the same reason. */
export const REFRESH_SETTINGS_DEFAULTS = {
  backgroundRefresh: true,
  refreshIntervalMinutes: 30,
};

export const REFRESH_INTERVAL_MIN = 5;
export const REFRESH_INTERVAL_MAX = 240;
export const REFRESH_INTERVAL_STEP = 5;
export const REFRESH_INTERVAL_OPTIONS = [
  [5, '每 5 分钟'], [10, '每 10 分钟'], [15, '每 15 分钟'], [30, '每 30 分钟（默认）'],
  [60, '每小时'], [120, '每 2 小时'], [240, '每 4 小时'],
];

export const FEED_PROXY_MODES = ['inherit', 'direct', 'custom', 'system'];

/** Theme id -> [background, foreground]; `auto` follows the host theme. */
export const THEMES = {
  auto: null, light: ['#ffffff', '#202124'], paper: ['#f5efdf', '#40382e'], sage: ['#e8eee3', '#29382c'],
  mist: ['#e7edf2', '#293741'], dark: ['#252525', '#dedede'], black: ['#090909', '#cccccc'],
};

export const FONTS = {
  serif: { label: '宋体', family: '"Noto Serif SC","Noto Serif CJK SC","Source Han Serif CN","Source Han Serif SC","Songti SC","SimSun",Georgia,serif' },
  sans: { label: '黑体', family: '"Noto Sans SC","Noto Sans CJK SC","Source Han Sans CN","Source Han Sans SC","PingFang SC","Microsoft YaHei",system-ui,sans-serif' },
  sourceHanSerif: { label: '思源宋体', family: '"Source Han Serif SC","Source Han Serif CN","Noto Serif SC","Noto Serif CJK SC","Songti SC","SimSun",serif' },
  sourceHanSans: { label: '思源黑体', family: '"Source Han Sans SC","Source Han Sans CN","Noto Sans SC","Noto Sans CJK SC","PingFang SC","Microsoft YaHei",sans-serif' },
  wenkai: { label: '霞鹜文楷', family: '"LXGW WenKai","LXGW WenKai Screen","Kaiti SC","KaiTi","STKaiti",serif' },
  zhenkai: { label: '朱雀仿宋', family: '"Zhuque Fangsong","Fangsong","FangSong","STFangsong",serif' },
  custom: { label: '自选设备字体', family: 'serif' },
};

export const TEXT_WIDTHS = [
  { value: 28, label: '窄 · 28 字' },
  { value: 32, label: '偏窄 · 32 字' },
  { value: 36, label: '适中 · 36 字' },
  { value: 40, label: '偏宽 · 40 字' },
  { value: 44, label: '宽 · 44 字' },
];

/** List density options: comfortable is the default scan size, compact the tighter legacy look. */
export const DENSITY_OPTIONS = [['comfortable', '舒适'], ['compact', '紧凑']];

/** Resolve the CSS font stack for one settings object. */
export function fontStack(settings) {
  if (settings.readingFont === 'custom') {
    const name = String(settings.customFont ?? '').trim();
    return name ? `${JSON.stringify(name)},${FONTS.serif.family}` : FONTS.serif.family;
  }
  return (FONTS[settings.readingFont] ?? FONTS.serif).family;
}

export function validateSettings(patch = {}) {
  if (!patch || typeof patch !== 'object' || Array.isArray(patch)) throw new Error('设置必须是对象');
  const result = {};
  for (const [key, value] of Object.entries(patch)) {
    if (['aiAssist', 'showImages', 'backgroundRefresh'].includes(key)) {
      if (typeof value !== 'boolean') throw new Error(`${key} 必须是布尔值`);
    } else if (key === 'refreshIntervalMinutes') {
      if (typeof value !== 'number' || !Number.isFinite(value) || !Number.isInteger(value)) throw new Error('后台刷新间隔必须是整数分钟');
      if (value < REFRESH_INTERVAL_MIN || value > REFRESH_INTERVAL_MAX) throw new Error(`后台刷新间隔必须在 ${REFRESH_INTERVAL_MIN}–${REFRESH_INTERVAL_MAX} 分钟之间`);
      if (value % REFRESH_INTERVAL_STEP !== 0) throw new Error(`后台刷新间隔必须是 ${REFRESH_INTERVAL_STEP} 分钟的倍数`);
      result[key] = value;
      continue;
    } else if (key === 'readingTheme') {
      if (!Object.hasOwn(THEMES, value)) throw new Error('无效阅读主题');
    } else if (key === 'readingFont') {
      if (!Object.hasOwn(FONTS, value)) throw new Error('无效字体');
    } else if (key === 'defaultVersion') {
      if (!['original', 'translation', 'rewrite'].includes(value)) throw new Error('无效默认版本');
    } else if (key === 'feedProxyMode') {
      if (!FEED_PROXY_MODES.includes(value)) throw new Error('无效订阅代理模式');
      result[key] = value;
    } else if (key === 'feedProxyUrl') {
      if (typeof value !== 'string' || value.length > 500) throw new Error('代理地址格式无效');
      const trimmed = value.trim();
      if (trimmed === '') {
        result[key] = '';
        continue;
      }
      let url;
      try { url = new URL(trimmed); } catch { throw new Error('代理地址格式无效'); }
      if (!['http:', 'https:'].includes(url.protocol)) throw new Error('代理地址只支持 HTTP/HTTPS');
      if (url.username || url.password) throw new Error('代理地址不能包含用户名或密码');
      if (url.pathname !== '/' || url.search || url.hash) throw new Error('代理地址只填写协议、主机和端口');
      result[key] = url.href.replace(/\/$/, '');
      continue;
    } else if (key === 'customFont') {
      if (typeof value !== 'string' || value.length > 100) throw new Error('自选字体名最长 100 字符');
    } else if (key === 'density') {
      if (!DENSITY_OPTIONS.some(([option]) => option === value)) throw new Error('无效列表密度');
    } else if (['fontSize', 'lineHeight', 'textWidth'].includes(key)) {
      const ranges = { fontSize: [14, 32], lineHeight: [1.5, 2.4], textWidth: [28, 44] };
      const [min, max] = ranges[key];
      if (typeof value !== 'number' || !Number.isFinite(value) || value < min || value > max) throw new Error(`${key} 超出范围`);
    } else continue;
    result[key] = value;
  }
  return result;
}
