window.__ModuleLoader__.load({
	id: "dsh-rss-reader",
	factory: (require) => {
		var module = { exports: {} };
		var exports = module.exports;
		Object.defineProperty(exports, Symbol.toStringTag, { value: "Module" });

var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// src/client/index.jsx
var index_exports = {};
__export(index_exports, {
  PANEL_ID: () => PANEL_ID,
  apply: () => apply,
  inject: () => inject
});
module.exports = __toCommonJS(index_exports);

// src/client/NativeConversation.jsx
function ChatView({ renderSlot }) {
  return renderSlot("conversation.session", { view: "chat" });
}
function NativeConversation({ sessionId, useSession, useConversation, useSessions, renderFactorySlot }) {
  const session = useSession((s) => s);
  const conversation = useConversation((s) => s);
  const blank = useSessions((s) => s.byId[sessionId]?.blank);
  const active = conversation.activeTargets.size > 0 || !session.blank && !session.awaitingFirstTurn || session.running;
  const settling = !active && session.openState === "loading" && blank !== true;
  const hero = !active && (session.openState === "open" || blank === true);
  return renderFactorySlot("conversation.content", { variant: "embedded", phase: settling ? "settling" : hero ? "hero" : "active", hero }, { slots: { views: ChatView } });
}

// src/client/native-chat.js
function nativeChatBridge(ctx) {
  let scope;
  const watchers = /* @__PURE__ */ new Set();
  ctx.inject(["sessions", "uiSession", "uiWorkspace"], (child) => {
    scope = child;
    for (const notify of watchers) notify();
    return () => {
      scope = void 0;
      for (const notify of watchers) notify();
    };
  });
  return {
    defaultChatWorkspace() {
      const items = scope?.uiWorkspace.workspaces.list.getSnapshot().items ?? [];
      const preferred = items.find((w) => w.title === "default-workspace" || /(?:^|\/)default-workspace$/.test(w.path || ""));
      return (preferred ?? items[0])?.workspaceId;
    },
    watchChatWorkspaces(listener) {
      watchers.add(listener);
      const unsubscribe = scope?.uiWorkspace.workspaces.list.subscribe(listener) ?? (() => {
      });
      return () => {
        watchers.delete(listener);
        unsubscribe();
      };
    },
    chatWorkspaces() {
      return scope?.uiWorkspace.workspaces.list.getSnapshot().items.map((w) => ({ id: w.workspaceId, name: w.title || w.name || w.path, path: w.path })) ?? [];
    },
    async openChat({ workspaceId, sessionId }) {
      if (!scope) throw new Error("Harness \u5BF9\u8BDD\u670D\u52A1\u5C1A\u672A\u5C31\u7EEA");
      const active = scope;
      if (!active.uiWorkspace.workspaces.list.getSnapshot().items.some((w) => w.workspaceId === workspaceId)) throw new Error("\u8BF7\u9009\u62E9\u5DE5\u4F5C\u533A");
      const id = sessionId || await active.sessions.create({ workspaceId });
      const reference = active.sessions.retain(id, { source: "dsh-rss-reader" });
      try {
        const source = active.uiSession.bindingSource(reference);
        if (typeof source.value.props.inputActions?.setDraft !== "function") throw new Error("\u5F53\u524D Harness \u7248\u672C\u4E0D\u652F\u6301\u539F\u751F\u4F34\u8BFB");
        return {
          sessionId: id,
          reference,
          release: () => reference.release(),
          async sendPrompt(prompt) {
            const { input } = source.value.hooks ?? {};
            const actions = source.value.props.inputActions;
            if (typeof actions.submit !== "function" || typeof input?.getSnapshot !== "function" || typeof input?.subscribe !== "function") throw new Error("\u5F53\u524D Harness \u7248\u672C\u4E0D\u652F\u6301\u5FEB\u6377\u53D1\u9001");
            const state = input.getSnapshot();
            if (state.phase !== "plain") throw new Error("\u5F53\u524D\u8F93\u5165\u6846\u6B63\u5728\u5904\u7406\u6D88\u606F\uFF0C\u8BF7\u7A0D\u540E\u91CD\u8BD5");
            if (state.attachmentIds?.length) throw new Error("\u8F93\u5165\u6846\u6709\u5F85\u53D1\u9001\u9644\u4EF6\uFF0C\u8BF7\u5148\u5904\u7406\u9644\u4EF6");
            if (state.draft.trim()) throw new Error("\u8F93\u5165\u6846\u5DF2\u6709\u8349\u7A3F\uFF0C\u8BF7\u5148\u53D1\u9001\u6216\u6E05\u7A7A\u8349\u7A3F");
            actions.setDraft(prompt);
            if (input.getSnapshot().draft !== prompt) await new Promise((resolve, reject) => {
              const timeout = setTimeout(() => {
                unsubscribe();
                reject(new Error("\u63D0\u793A\u8BCD\u5DF2\u653E\u5165\u8F93\u5165\u6846\uFF0C\u8BF7\u624B\u52A8\u53D1\u9001"));
              }, 1200);
              const unsubscribe = input.subscribe(() => {
                if (input.getSnapshot().draft === prompt) {
                  clearTimeout(timeout);
                  unsubscribe();
                  resolve();
                }
              });
              if (input.getSnapshot().draft === prompt) {
                clearTimeout(timeout);
                unsubscribe();
                resolve();
              }
            });
            if (input.getSnapshot().phase !== "plain") throw new Error("\u8F93\u5165\u6846\u6B63\u5728\u5904\u7406\u6D88\u606F\uFF0C\u8BF7\u7A0D\u540E\u91CD\u8BD5");
            actions.submit();
          }
        };
      } catch (error) {
        reference.release();
        throw error;
      }
    }
  };
}

// src/client/request-cache.js
function shareRequests(api, cacheable = () => true) {
  const allows = typeof cacheable === "function" ? cacheable : (name) => cacheable.has(name);
  const inflight = /* @__PURE__ */ new Map();
  const wrapped = {};
  for (const [name, value] of Object.entries(api)) {
    if (typeof value !== "function" || !allows(name)) {
      wrapped[name] = value;
      continue;
    }
    wrapped[name] = async (...args) => {
      const token = `${name}:${JSON.stringify(args)}`;
      const existing = inflight.get(token);
      if (existing) return existing;
      const pending = Promise.resolve().then(() => value(...args)).finally(() => {
        if (inflight.get(token) === pending) inflight.delete(token);
      });
      inflight.set(token, pending);
      return pending;
    };
  }
  return wrapped;
}

// src/client/ReaderPage.jsx
var import_react16 = require("react");

// src/host/sanitize.js
var VOID_TAGS = /* @__PURE__ */ new Set([
  "br",
  "hr",
  "img",
  "wbr",
  "input",
  "col",
  "source"
]);
var ALLOWED_TAGS = /* @__PURE__ */ new Set([
  "p",
  "br",
  "hr",
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
  "ul",
  "ol",
  "li",
  "blockquote",
  "pre",
  "code",
  "em",
  "i",
  "strong",
  "b",
  "u",
  "s",
  "del",
  "a",
  "img",
  "figure",
  "figcaption",
  "table",
  "thead",
  "tbody",
  "tfoot",
  "tr",
  "th",
  "td",
  "sup",
  "sub",
  "small",
  "mark",
  "details",
  "summary",
  "span",
  "div",
  "abbr",
  "time",
  "kbd",
  "samp"
]);
var DROP_CONTENT_TAGS = /* @__PURE__ */ new Set([
  "script",
  "style",
  "iframe",
  "object",
  "embed",
  "noscript",
  "form",
  "textarea",
  "select",
  "button",
  "svg",
  "math",
  "template",
  "title",
  "head",
  "link",
  "meta",
  "base"
]);
var SAFE_URL_ATTRS = /* @__PURE__ */ new Set(["href", "src", "cite", "poster"]);
function decodeHtmlEntities(text) {
  if (!text.includes("&")) return text;
  const named = {
    amp: "&",
    lt: "<",
    gt: ">",
    quot: '"',
    apos: "'",
    nbsp: " ",
    mdash: "\u2014",
    ndash: "\u2013",
    hellip: "\u2026",
    laquo: "\xAB",
    raquo: "\xBB",
    ldquo: "\u201C",
    rdquo: "\u201D",
    lsquo: "\u2018",
    rsquo: "\u2019",
    copy: "\xA9",
    reg: "\xAE",
    trade: "\u2122",
    middot: "\xB7",
    bull: "\u2022",
    times: "\xD7",
    deg: "\xB0"
  };
  return text.replace(/&(#[0-9]{1,7}|#x[0-9a-fA-F]{1,6}|[a-zA-Z][a-zA-Z0-9]{1,30});/g, (raw, body) => {
    if (body[0] === "#") {
      const code = body[1] === "x" || body[1] === "X" ? parseInt(body.slice(2), 16) : parseInt(body.slice(1), 10);
      if (!Number.isFinite(code) || code < 32 || code > 1114111 || code >= 55296 && code <= 57343) return raw;
      try {
        return String.fromCodePoint(code);
      } catch {
        return raw;
      }
    }
    return named[body.toLowerCase()] ?? raw;
  });
}
function escapeText(text) {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}
function escapeAttr(value) {
  return escapeText(value).replace(/"/g, "&quot;");
}
function isSafeUrl(raw) {
  const value = raw.trim();
  if (value === "" || value.startsWith("#")) return true;
  if (/^(?:https?:|mailto:)/i.test(value)) return true;
  if (value.startsWith("/") || value.startsWith("./") || value.startsWith("../")) return true;
  return false;
}
function safeUrl(raw, baseUrl) {
  const value = raw.trim();
  if (!isSafeUrl(value)) return void 0;
  if (baseUrl) {
    try {
      return new URL(value, baseUrl).href;
    } catch {
      return void 0;
    }
  }
  return value;
}
function sanitizeHtml(html, options = {}) {
  const { baseUrl, maxLength = 4e5 } = options;
  let out = "";
  const stack = [];
  let i = 0;
  const n = html.length;
  let droppedDepth = 0;
  while (i < n && out.length < maxLength) {
    const lt = html.indexOf("<", i);
    if (lt === -1) {
      if (droppedDepth === 0) out += escapeText(decodeHtmlEntities(html.slice(i)));
      break;
    }
    if (lt > i && droppedDepth === 0) out += escapeText(decodeHtmlEntities(html.slice(i, lt)));
    if (html.startsWith("<!--", lt)) {
      const end = html.indexOf("-->", lt + 4);
      i = end === -1 ? n : end + 3;
      continue;
    }
    if (html.startsWith("<!", lt) || html.startsWith("<?", lt)) {
      const end = html.indexOf(">", lt);
      i = end === -1 ? n : end + 1;
      continue;
    }
    const gt = findTagEnd(html, lt);
    if (gt === -1) break;
    const source = html.slice(lt + 1, gt);
    i = gt + 1;
    if (source.startsWith("/")) {
      const name = source.slice(1).trim().toLowerCase();
      const openIdx = stack.lastIndexOf(name);
      if (openIdx !== -1) {
        while (stack.length > openIdx) {
          const closing = stack.pop();
          if (droppedDepth > 0) {
            if (closing === "__drop__") droppedDepth -= 1;
            else out += `</${closing}>`;
          } else {
            out += `</${closing}>`;
          }
        }
      }
      continue;
    }
    const selfClosing = source.endsWith("/");
    const header = selfClosing ? source.slice(0, -1) : source;
    const nameMatch = /^[^\s/>]+/.exec(header);
    if (!nameMatch) continue;
    const tag = nameMatch[0].toLowerCase();
    if (DROP_CONTENT_TAGS.has(tag)) {
      if (!selfClosing && !VOID_TAGS.has(tag)) droppedDepth += 1;
      continue;
    }
    if (!ALLOWED_TAGS.has(tag)) continue;
    const attrs = parseAttrs(header.slice(nameMatch[0].length));
    const rendered = [];
    for (const [key, value] of Object.entries(attrs)) {
      if (key.startsWith("on") || key === "style" || key === "class" && false) continue;
      if (!SAFE_URL_ATTRS.has(key)) {
        if (key === "alt" || key === "title" || key === "colspan" || key === "rowspan" || key === "datetime") {
          rendered.push(`${key}="${escapeAttr(value.slice(0, 300))}"`);
        }
        continue;
      }
      const url = safeUrl(decodeHtmlEntities(value), baseUrl);
      if (url !== void 0) rendered.push(`${key}="${escapeAttr(url)}"`);
    }
    const attrText = rendered.length > 0 ? ` ${rendered.join(" ")}` : "";
    if (tag === "img") {
      out += `<img${attrText} loading="lazy">`;
      continue;
    }
    if (VOID_TAGS.has(tag)) {
      out += `<${tag}>`;
      continue;
    }
    out += `<${tag}${attrText}>`;
    if (!selfClosing) stack.push(tag);
  }
  while (stack.length > 0) out += `</${stack.pop()}>`;
  return out.slice(0, maxLength);
}
function findTagEnd(source, from) {
  let quote = "";
  for (let i = from + 1; i < source.length; i += 1) {
    const ch = source[i];
    if (quote !== "") {
      if (ch === quote) quote = "";
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      continue;
    }
    if (ch === ">") return i;
  }
  return -1;
}
var ATTR = /([^\s=/]+)\s*=\s*("([^"]*)"|'([^']*)')?/g;
function parseAttrs(header) {
  const attrs = {};
  ATTR.lastIndex = 0;
  let match;
  while ((match = ATTR.exec(header)) !== null) {
    attrs[match[1].toLowerCase()] = match[3] ?? match[4] ?? "";
  }
  return attrs;
}

// src/host/markdown.js
function escapeHtml(text) {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}
function escapeAttrPart(value) {
  return value.replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}
function inline(text) {
  let out = escapeHtml(text);
  const codes = [];
  out = out.replace(/`([^`]+)`/g, (_, code) => {
    codes.push(`<code>${code}</code>`);
    return `\0${codes.length - 1}\0`;
  });
  out = out.replace(/!\[([^\]]*)\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g, (_, alt, src) => `<img src="${escapeAttrPart(src)}" alt="${alt}" loading="lazy">`).replace(/\[([^\]]+)\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g, (_, label, href) => {
    const safe = /^(?:https?:|mailto:|\/|#)/i.test(href) ? href : "#";
    return `<a href="${escapeAttrPart(safe)}" target="_blank" rel="noreferrer">${label}</a>`;
  }).replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>").replace(/(^|[\s(])\*([^*\s][^*]*)\*/g, "$1<em>$2</em>").replace(/(^|[\s(])_([^_\s][^_]*)_/g, "$1<em>$2</em>").replace(/~~([^~]+)~~/g, "<del>$1</del>");
  return out.replace(/\u0000(\d+)\u0000/g, (_, index) => codes[Number(index)]);
}
function markdownToHtml(markdown) {
  const lines = markdown.replace(/\r\n/g, "\n").split("\n");
  const out = [];
  let paragraph = [];
  let listType;
  let inQuote = false;
  let codeFence = false;
  let codeBuffer = [];
  const closeParagraph = () => {
    if (paragraph.length > 0) {
      out.push(`<p>${inline(paragraph.join(" "))}</p>`);
      paragraph = [];
    }
  };
  const closeList = () => {
    if (listType !== void 0) {
      out.push(`</${listType}>`);
      listType = void 0;
    }
  };
  const closeQuote = () => {
    if (inQuote) {
      out.push("</blockquote>");
      inQuote = false;
    }
  };
  for (const rawLine of lines) {
    const line = rawLine.replace(/\s+$/, "");
    if (codeFence) {
      if (/^```/.test(line)) {
        out.push(`<pre><code>${escapeHtml(codeBuffer.join("\n"))}</code></pre>`);
        codeBuffer = [];
        codeFence = false;
      } else {
        codeBuffer.push(rawLine);
      }
      continue;
    }
    if (/^```/.test(line)) {
      closeParagraph();
      closeList();
      closeQuote();
      codeFence = true;
      continue;
    }
    if (line.trim() === "") {
      closeParagraph();
      closeList();
      closeQuote();
      continue;
    }
    const heading = /^(#{1,6})\s+(.*)$/.exec(line);
    if (heading) {
      closeParagraph();
      closeList();
      closeQuote();
      const level = heading[1].length;
      out.push(`<h${level}>${inline(heading[2])}</h${level}>`);
      continue;
    }
    if (/^(?:-{3,}|\*{3,})$/.test(line.trim())) {
      closeParagraph();
      closeList();
      closeQuote();
      out.push("<hr>");
      continue;
    }
    const quote = /^>\s?(.*)$/.exec(line);
    if (quote) {
      closeParagraph();
      closeList();
      if (!inQuote) {
        out.push("<blockquote>");
        inQuote = true;
      }
      out.push(`<p>${inline(quote[1])}</p>`);
      continue;
    }
    const ordered = /^\s*\d+[.)]\s+(.*)$/.exec(line);
    const unordered = /^\s*[-*+]\s+(.*)$/.exec(line);
    if (ordered || unordered) {
      closeParagraph();
      closeQuote();
      const wanted = ordered ? "ol" : "ul";
      if (listType !== wanted) {
        closeList();
        out.push(`<${wanted}>`);
        listType = wanted;
      }
      out.push(`<li>${inline((ordered ?? unordered)[1])}</li>`);
      continue;
    }
    paragraph.push(line.trim());
  }
  if (codeFence && codeBuffer.length > 0) out.push(`<pre><code>${escapeHtml(codeBuffer.join("\n"))}</code></pre>`);
  closeParagraph();
  closeList();
  closeQuote();
  return out.join("\n");
}

// src/reading-settings.js
var READING_DEFAULTS = {
  readingTheme: "auto",
  readingFont: "serif",
  customFont: "",
  density: "comfortable",
  fontSize: 19,
  lineHeight: 1.9,
  textWidth: 36,
  defaultVersion: "rewrite",
  showImages: true
};
var REFRESH_INTERVAL_OPTIONS = [
  [5, "\u6BCF 5 \u5206\u949F"],
  [10, "\u6BCF 10 \u5206\u949F"],
  [15, "\u6BCF 15 \u5206\u949F"],
  [30, "\u6BCF 30 \u5206\u949F\uFF08\u9ED8\u8BA4\uFF09"],
  [60, "\u6BCF\u5C0F\u65F6"],
  [120, "\u6BCF 2 \u5C0F\u65F6"],
  [240, "\u6BCF 4 \u5C0F\u65F6"]
];
var FEED_PROXY_MODES = ["inherit", "direct", "custom", "system"];
var THEMES = {
  auto: null,
  light: ["#ffffff", "#202124"],
  paper: ["#f5efdf", "#40382e"],
  sage: ["#e8eee3", "#29382c"],
  mist: ["#e7edf2", "#293741"],
  dark: ["#252525", "#dedede"],
  black: ["#090909", "#cccccc"]
};
var FONTS = {
  serif: { label: "\u5B8B\u4F53", family: '"Noto Serif SC","Noto Serif CJK SC","Source Han Serif CN","Source Han Serif SC","Songti SC","SimSun",Georgia,serif' },
  sans: { label: "\u9ED1\u4F53", family: '"Noto Sans SC","Noto Sans CJK SC","Source Han Sans CN","Source Han Sans SC","PingFang SC","Microsoft YaHei",system-ui,sans-serif' },
  sourceHanSerif: { label: "\u601D\u6E90\u5B8B\u4F53", family: '"Source Han Serif SC","Source Han Serif CN","Noto Serif SC","Noto Serif CJK SC","Songti SC","SimSun",serif' },
  sourceHanSans: { label: "\u601D\u6E90\u9ED1\u4F53", family: '"Source Han Sans SC","Source Han Sans CN","Noto Sans SC","Noto Sans CJK SC","PingFang SC","Microsoft YaHei",sans-serif' },
  wenkai: { label: "\u971E\u9E5C\u6587\u6977", family: '"LXGW WenKai","LXGW WenKai Screen","Kaiti SC","KaiTi","STKaiti",serif' },
  zhenkai: { label: "\u6731\u96C0\u4EFF\u5B8B", family: '"Zhuque Fangsong","Fangsong","FangSong","STFangsong",serif' },
  custom: { label: "\u81EA\u9009\u8BBE\u5907\u5B57\u4F53", family: "serif" }
};
var TEXT_WIDTHS = [
  { value: 28, label: "\u7A84 \xB7 28 \u5B57" },
  { value: 32, label: "\u504F\u7A84 \xB7 32 \u5B57" },
  { value: 36, label: "\u9002\u4E2D \xB7 36 \u5B57" },
  { value: 40, label: "\u504F\u5BBD \xB7 40 \u5B57" },
  { value: 44, label: "\u5BBD \xB7 44 \u5B57" }
];
var DENSITY_OPTIONS = [["comfortable", "\u8212\u9002"], ["compact", "\u7D27\u51D1"]];
function fontStack(settings) {
  if (settings.readingFont === "custom") {
    const name = String(settings.customFont ?? "").trim();
    return name ? `${JSON.stringify(name)},${FONTS.serif.family}` : FONTS.serif.family;
  }
  return (FONTS[settings.readingFont] ?? FONTS.serif).family;
}

// src/client/list-window.js
var ListWindow = class {
  constructor(estimate = 130) {
    this.estimate = estimate;
    this.ids = [];
    this.positions = /* @__PURE__ */ new Map();
    this.sizes = /* @__PURE__ */ new Map();
    this.tree = new Float64Array(1);
    this.heights = [];
  }
  setItems(ids) {
    if (ids.length === this.ids.length && ids.every((id, index) => id === this.ids[index])) return;
    this.ids = ids;
    this.positions = new Map(ids.map((id, index) => [id, index]));
    this.sizes = new Map([...this.sizes].filter(([id]) => this.positions.has(id)));
    this.tree = new Float64Array(ids.length + 1);
    this.heights = ids.map((id) => this.sizes.get(id) || this.estimate);
    for (let i = 1; i < this.tree.length; i++) {
      this.tree[i] += this.heights[i - 1];
      const parent = i + (i & -i);
      if (parent < this.tree.length) this.tree[parent] += this.tree[i];
    }
  }
  /** Apply a measured height delta to every enclosing prefix sum. */
  add(index, delta) {
    for (let i = index + 1; i < this.tree.length; i += i & -i) this.tree[i] += delta;
  }
  /** Pixel offset of one row index. */
  offset(index) {
    let value = 0;
    for (let i = Math.min(index, this.ids.length); i > 0; i -= i & -i) value += this.tree[i];
    return value;
  }
  get total() {
    return this.offset(this.ids.length);
  }
  /** Row index whose bottom edge first passes `top`. */
  indexAt(top) {
    let lo = 0;
    let hi = this.ids.length;
    while (lo < hi) {
      const mid = lo + hi >>> 1;
      if (this.offset(mid + 1) <= top) lo = mid + 1;
      else hi = mid;
    }
    return Math.min(lo, Math.max(0, this.ids.length - 1));
  }
  idAt(index) {
    return this.ids[index];
  }
  position(id) {
    return this.positions.get(id);
  }
  /** Record one rendered row height; returns whether anything changed. */
  measure(id, height) {
    const index = this.positions.get(id);
    if (index === void 0 || height <= 0 || Math.abs(this.heights[index] - height) < 0.5) return false;
    this.add(index, height - this.heights[index]);
    this.heights[index] = height;
    this.sizes.set(id, height);
    return true;
  }
  /** Rows to render for one viewport, with the spacer heights around them. */
  range(top, viewport) {
    const start = Math.max(0, this.indexAt(Math.max(0, top)) - 6);
    const end = Math.min(this.ids.length, Math.max(start + 1, this.indexAt(top + viewport) + 7));
    return { start, end, before: this.offset(start), after: this.total - this.offset(end) };
  }
  clearMeasurements() {
    const ids = this.ids;
    this.ids = [];
    this.sizes.clear();
    this.setItems(ids);
  }
};

// node_modules/lucide-react/dist/esm/createLucideIcon.mjs
var import_react3 = require("react");

// node_modules/lucide-react/dist/esm/shared/src/utils/toKebabCase.mjs
var toKebabCase = (string) => string?.replace(/([a-z0-9])([A-Z])/g, "$1-$2").toLowerCase();

// node_modules/lucide-react/dist/esm/shared/src/utils/toLucideIconData.mjs
function toLucideIconData(iconName, iconNode, aliases = []) {
  if (iconNode == null) {
    throw new Error("[lucide]: iconNode is required when icon name is used");
  }
  return {
    name: toKebabCase(iconName),
    size: 24,
    node: iconNode,
    ...aliases.length > 0 ? { aliases } : {}
  };
}

// node_modules/lucide-react/dist/esm/shared/src/utils/toCamelCase.mjs
var toCamelCase = (string) => {
  let out = "";
  let upperNext = false;
  for (const ch of string) {
    if (ch === "-" || ch === "_" || ch <= " ") {
      upperNext = out.length > 0;
      continue;
    }
    if (out.length === 0) {
      out += ch.toLowerCase();
    } else {
      out += upperNext ? ch.toUpperCase() : ch;
    }
    upperNext = false;
  }
  return out;
};

// node_modules/lucide-react/dist/esm/shared/src/utils/toPascalCase.mjs
var toPascalCase = (string) => {
  const camelCase = toCamelCase(string);
  return camelCase.charAt(0).toUpperCase() + camelCase.slice(1);
};

// node_modules/lucide-react/dist/esm/Icon.mjs
var import_react2 = require("react");

// node_modules/lucide-react/dist/esm/shared/src/utils/mergeClasses.mjs
var mergeClasses = (...classes) => classes.filter((className, index, array) => {
  return Boolean(className) && className.trim() !== "" && array.indexOf(className) === index;
}).join(" ").trim();

// node_modules/lucide-react/dist/esm/shared/src/build/defaultAttributes.mjs
var defaultAttributes = {
  xmlns: "http://www.w3.org/2000/svg",
  width: 24,
  height: 24,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  "stroke-width": 2,
  "stroke-linecap": "round",
  "stroke-linejoin": "round"
};

// node_modules/lucide-react/dist/esm/shared/src/build/buildLucideIconNode.mjs
function isDefined(value) {
  return value !== null && value !== void 0;
}
function buildLucideIconNode(icon, params = {}) {
  const attributeNames = params.attributeNames ?? {};
  const getAttributeName = (attributeName) => attributeNames[attributeName] ?? attributeName;
  const viewBoxWidth = icon.size ?? icon.width ?? defaultAttributes["width"];
  const viewBoxHeight = icon.size ?? icon.height ?? defaultAttributes["height"];
  const aliasClassNames = icon.aliases?.filter((alias) => typeof alias === "string" && alias.trim() !== "").map((alias) => `lucide-${alias}`) ?? [];
  const iconClassNames = [...icon.name ? [`lucide-${icon.name}`] : [], ...aliasClassNames];
  const classNamesFromClassName = params.className?.split(" ").filter(Boolean) ?? [];
  const className = params.includeDefaultClasses === false ? mergeClasses(...classNamesFromClassName) : mergeClasses("lucide", ...iconClassNames, ...classNamesFromClassName);
  const calculatedStrokeWidth = params.absoluteStrokeWidth ? Number(params.strokeWidth ?? defaultAttributes["stroke-width"]) * Number(icon.size ?? icon.width ?? defaultAttributes["width"]) / Number(params.size ?? params.width ?? defaultAttributes["width"]) : params.strokeWidth ?? defaultAttributes["stroke-width"];
  const attributes = {
    ...Object.entries(defaultAttributes).reduce((attrs, [attrName, value]) => {
      attrs[getAttributeName(attrName)] = value;
      return attrs;
    }, {}),
    ..."color" in params && params.color && {
      [getAttributeName("stroke")]: params.color
    },
    ..."size" in params && isDefined(params.size) && {
      [getAttributeName("width")]: params.size,
      [getAttributeName("height")]: params.size
    },
    ..."width" in params && isDefined(params.width) && {
      [getAttributeName("width")]: params.width
    },
    ..."height" in params && isDefined(params.height) && {
      [getAttributeName("height")]: params.height
    },
    [getAttributeName("stroke-width")]: calculatedStrokeWidth,
    ...className && {
      [getAttributeName("class")]: className
    },
    [getAttributeName("viewBox")]: `0 0 ${viewBoxWidth} ${viewBoxHeight}`,
    ...params.hasA11yProp === false ? {
      [getAttributeName("aria-hidden")]: "true"
    } : {},
    ..."attributes" in params && params.attributes
  };
  return [
    "svg",
    attributes,
    icon.node.map((child) => {
      const [name, attrs, children] = child;
      const nextAttrs = params.nonScalingStroke ? { [getAttributeName("vector-effect")]: "non-scaling-stroke", ...attrs } : attrs;
      return children ? [name, nextAttrs, children] : [name, nextAttrs];
    })
  ];
}

// node_modules/lucide-react/dist/esm/shared/src/build/buildLucideIconForReact.mjs
function buildLucideIconForReact(icon, params = {}) {
  return buildLucideIconNode(icon, {
    ...params,
    attributeNames: {
      ...params.attributeNames,
      class: "className",
      "stroke-width": "strokeWidth",
      "stroke-linecap": "strokeLinecap",
      "stroke-linejoin": "strokeLinejoin",
      "vector-effect": "vectorEffect"
    }
  });
}

// node_modules/lucide-react/dist/esm/shared/src/utils/hasA11yProp.mjs
var hasA11yProp = (props) => {
  for (const prop in props) {
    if (prop.startsWith("aria-") || prop === "role" || prop === "title") {
      return true;
    }
  }
  return false;
};

// node_modules/lucide-react/dist/esm/context.mjs
var import_react = require("react");
var LucideContext = (0, import_react.createContext)({});
var useLucideContext = () => (0, import_react.useContext)(LucideContext);

// node_modules/lucide-react/dist/esm/Icon.mjs
var Icon = (0, import_react2.forwardRef)(
  ({
    color,
    size,
    width,
    height,
    strokeWidth,
    absoluteStrokeWidth,
    nonScalingStroke,
    className = "",
    children,
    iconNode = [],
    icon = {
      node: iconNode,
      aliases: [],
      size: 24
    },
    ...rest
  }, ref) => {
    const {
      size: contextSize = 24,
      strokeWidth: contextStrokeWidth = 2,
      absoluteStrokeWidth: contextAbsoluteStrokeWidth = false,
      nonScalingStroke: contextNonScalingStroke = false,
      color: contextColor = "currentColor",
      className: contextClass = ""
    } = useLucideContext() ?? {};
    const hasAccessibleProp = Boolean(children) || hasA11yProp(rest);
    const [name, svgAttributes, builtIconNode = []] = buildLucideIconForReact(icon, {
      color: color ?? contextColor,
      width: width ?? size ?? contextSize,
      height: height ?? size ?? contextSize,
      strokeWidth: strokeWidth ?? contextStrokeWidth,
      absoluteStrokeWidth: absoluteStrokeWidth ?? contextAbsoluteStrokeWidth,
      nonScalingStroke: nonScalingStroke ?? contextNonScalingStroke,
      className: mergeClasses(contextClass, className),
      hasA11yProp: hasAccessibleProp,
      attributes: rest
    });
    return (0, import_react2.createElement)(
      name,
      {
        ref,
        ...svgAttributes
      },
      [
        ...builtIconNode.map(([tag, attrs]) => (0, import_react2.createElement)(tag, attrs)),
        ...Array.isArray(children) ? children : [children]
      ]
    );
  }
);

// node_modules/lucide-react/dist/esm/createLucideIcon.mjs
function createLucideIcon(iconDataOrName, iconNode = [], aliases = []) {
  const iconData = typeof iconDataOrName === "string" ? toLucideIconData(iconDataOrName, iconNode, aliases) : iconDataOrName;
  const Component2 = (0, import_react3.forwardRef)(
    ({ className, ...props }, ref) => (0, import_react3.createElement)(Icon, {
      ref,
      icon: iconData,
      className,
      ...props
    })
  );
  if (iconData.name) {
    Component2.displayName = toPascalCase(iconData.name);
  }
  return Component2;
}

// node_modules/lucide-react/dist/esm/icons/book-open.mjs
var __iconData = {
  name: "book-open",
  size: 24,
  node: [
    ["path", { d: "M12 5v16", key: "1f6ucr" }],
    [
      "path",
      {
        d: "M20.001 19A2 2 0 0022 17V5a2 2 0 00-1.999-2L16 3.002A5 5 0 0012 5a5 5 0 00-4-2H4a2 2 0 00-2 2v12a2 2 0 001.999 2H8a5 5 0 014 2 5 5 0 014-2z",
        key: "1fyvmf"
      }
    ]
  ]
};
__iconData.node;
var BookOpen = createLucideIcon(__iconData);

// node_modules/lucide-react/dist/esm/icons/copy.mjs
var __iconData2 = {
  name: "copy",
  size: 24,
  node: [
    ["rect", { width: "14", height: "14", x: "8", y: "8", rx: "2", ry: "2", key: "17jyea" }],
    ["path", { d: "M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2", key: "zix9uf" }]
  ]
};
__iconData2.node;
var Copy = createLucideIcon(__iconData2);

// node_modules/lucide-react/dist/esm/icons/download.mjs
var __iconData3 = {
  name: "download",
  size: 24,
  node: [
    ["path", { d: "M12 15V3", key: "m9g1x1" }],
    ["path", { d: "M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4", key: "ih7n3h" }],
    ["path", { d: "m7 10 5 5 5-5", key: "brsn70" }]
  ]
};
__iconData3.node;
var Download = createLucideIcon(__iconData3);

// node_modules/lucide-react/dist/esm/icons/folder.mjs
var __iconData4 = {
  name: "folder",
  size: 24,
  node: [
    [
      "path",
      {
        d: "M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z",
        key: "1kt360"
      }
    ]
  ]
};
__iconData4.node;
var Folder = createLucideIcon(__iconData4);

// node_modules/lucide-react/dist/esm/icons/info.mjs
var __iconData5 = {
  name: "info",
  size: 24,
  node: [
    ["circle", { cx: "12", cy: "12", r: "10", key: "1mglay" }],
    ["path", { d: "M12 16v-4", key: "1dtifu" }],
    ["path", { d: "M12 8h.01", key: "e9boi3" }]
  ]
};
__iconData5.node;
var Info = createLucideIcon(__iconData5);

// node_modules/lucide-react/dist/esm/icons/layers.mjs
var __iconData6 = {
  name: "layers",
  size: 24,
  node: [
    [
      "path",
      {
        d: "M12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83z",
        key: "zw3jo"
      }
    ],
    [
      "path",
      {
        d: "M2 12a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 12",
        key: "1wduqc"
      }
    ],
    [
      "path",
      {
        d: "M2 17a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 17",
        key: "kqbvx6"
      }
    ]
  ],
  aliases: ["layers-3"]
};
__iconData6.node;
var Layers = createLucideIcon(__iconData6);

// node_modules/lucide-react/dist/esm/icons/monitor.mjs
var __iconData7 = {
  name: "monitor",
  size: 24,
  node: [
    ["rect", { width: "20", height: "14", x: "2", y: "3", rx: "2", key: "48i651" }],
    ["line", { x1: "8", x2: "16", y1: "21", y2: "21", key: "1svkeh" }],
    ["line", { x1: "12", x2: "12", y1: "17", y2: "21", key: "vw1qmm" }]
  ]
};
__iconData7.node;
var Monitor = createLucideIcon(__iconData7);

// node_modules/lucide-react/dist/esm/icons/notebook-pen.mjs
var __iconData8 = {
  name: "notebook-pen",
  size: 24,
  node: [
    [
      "path",
      { d: "M13.4 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-7.4", key: "re6nr2" }
    ],
    ["path", { d: "M2 6h4", key: "aawbzj" }],
    ["path", { d: "M2 10h4", key: "l0bgd4" }],
    ["path", { d: "M2 14h4", key: "1gsvsf" }],
    ["path", { d: "M2 18h4", key: "1bu2t1" }],
    [
      "path",
      {
        d: "M21.378 5.626a1 1 0 1 0-3.004-3.004l-5.01 5.012a2 2 0 0 0-.506.854l-.837 2.87a.5.5 0 0 0 .62.62l2.87-.837a2 2 0 0 0 .854-.506z",
        key: "pqwjuv"
      }
    ]
  ]
};
__iconData8.node;
var NotebookPen = createLucideIcon(__iconData8);

// node_modules/lucide-react/dist/esm/icons/pencil.mjs
var __iconData9 = {
  name: "pencil",
  size: 24,
  node: [
    [
      "path",
      {
        d: "M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z",
        key: "1a8usu"
      }
    ],
    ["path", { d: "m15 5 4 4", key: "1mk7zo" }]
  ]
};
__iconData9.node;
var Pencil = createLucideIcon(__iconData9);

// node_modules/lucide-react/dist/esm/icons/plus.mjs
var __iconData10 = {
  name: "plus",
  size: 24,
  node: [
    ["path", { d: "M5 12h14", key: "1ays0h" }],
    ["path", { d: "M12 5v14", key: "s699le" }]
  ]
};
__iconData10.node;
var Plus = createLucideIcon(__iconData10);

// node_modules/lucide-react/dist/esm/icons/refresh-cw.mjs
var __iconData11 = {
  name: "refresh-cw",
  size: 24,
  node: [
    ["path", { d: "M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8", key: "v9h5vc" }],
    ["path", { d: "M21 3v5h-5", key: "1q7to0" }],
    ["path", { d: "M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16", key: "3uifl3" }],
    ["path", { d: "M8 16H3v5", key: "1cv678" }]
  ]
};
__iconData11.node;
var RefreshCw = createLucideIcon(__iconData11);

// node_modules/lucide-react/dist/esm/icons/rss.mjs
var __iconData12 = {
  name: "rss",
  size: 24,
  node: [
    ["path", { d: "M4 11a9 9 0 0 1 9 9", key: "pv89mb" }],
    ["path", { d: "M4 4a16 16 0 0 1 16 16", key: "k0647b" }],
    ["circle", { cx: "5", cy: "19", r: "1", key: "bfqh0e" }]
  ]
};
__iconData12.node;
var Rss = createLucideIcon(__iconData12);

// node_modules/lucide-react/dist/esm/icons/search.mjs
var __iconData13 = {
  name: "search",
  size: 24,
  node: [
    ["path", { d: "m21 21-4.34-4.34", key: "14j7rj" }],
    ["circle", { cx: "11", cy: "11", r: "8", key: "4ej97u" }]
  ]
};
__iconData13.node;
var Search = createLucideIcon(__iconData13);

// node_modules/lucide-react/dist/esm/icons/sparkles.mjs
var __iconData14 = {
  name: "sparkles",
  size: 24,
  node: [
    [
      "path",
      {
        d: "M11.017 2.814a1 1 0 0 1 1.966 0l1.051 5.558a2 2 0 0 0 1.594 1.594l5.558 1.051a1 1 0 0 1 0 1.966l-5.558 1.051a2 2 0 0 0-1.594 1.594l-1.051 5.558a1 1 0 0 1-1.966 0l-1.051-5.558a2 2 0 0 0-1.594-1.594l-5.558-1.051a1 1 0 0 1 0-1.966l5.558-1.051a2 2 0 0 0 1.594-1.594z",
        key: "1s2grr"
      }
    ],
    ["path", { d: "M20 2v4", key: "1rf3ol" }],
    ["path", { d: "M22 4h-4", key: "gwowj6" }],
    ["circle", { cx: "4", cy: "20", r: "2", key: "6kqj1y" }]
  ],
  aliases: ["stars"]
};
__iconData14.node;
var Sparkles = createLucideIcon(__iconData14);

// node_modules/lucide-react/dist/esm/icons/trash.mjs
var __iconData15 = {
  name: "trash",
  size: 24,
  node: [
    ["path", { d: "M10 11v6", key: "nco0om" }],
    ["path", { d: "M14 11v6", key: "outv1u" }],
    ["path", { d: "M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6", key: "miytrc" }],
    ["path", { d: "M3 6h18", key: "d0wm0j" }],
    ["path", { d: "M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2", key: "e791ji" }]
  ],
  aliases: ["trash-2"]
};
__iconData15.node;
var Trash = createLucideIcon(__iconData15);

// node_modules/lucide-react/dist/esm/icons/upload.mjs
var __iconData16 = {
  name: "upload",
  size: 24,
  node: [
    ["path", { d: "M12 3v12", key: "1x0j5s" }],
    ["path", { d: "m17 8-5-5-5 5", key: "7q97r8" }],
    ["path", { d: "M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4", key: "ih7n3h" }]
  ]
};
__iconData16.node;
var Upload = createLucideIcon(__iconData16);

// node_modules/lucide-react/dist/esm/icons/wand-sparkles.mjs
var __iconData17 = {
  name: "wand-sparkles",
  size: 24,
  node: [
    [
      "path",
      {
        d: "m21.64 3.64-1.28-1.28a1.21 1.21 0 0 0-1.72 0L2.36 18.64a1.21 1.21 0 0 0 0 1.72l1.28 1.28a1.2 1.2 0 0 0 1.72 0L21.64 5.36a1.2 1.2 0 0 0 0-1.72",
        key: "ul74o6"
      }
    ],
    ["path", { d: "m14 7 3 3", key: "1r5n42" }],
    ["path", { d: "M5 6v4", key: "ilb8ba" }],
    ["path", { d: "M19 14v4", key: "blhpug" }],
    ["path", { d: "M10 2v2", key: "7u0qdc" }],
    ["path", { d: "M7 8H3", key: "zfb6yr" }],
    ["path", { d: "M21 16h-4", key: "1cnmox" }],
    ["path", { d: "M11 3H9", key: "1obp7u" }]
  ],
  aliases: ["wand-2"]
};
__iconData17.node;
var WandSparkles = createLucideIcon(__iconData17);

// node_modules/lucide-react/dist/esm/icons/x.mjs
var __iconData18 = {
  name: "x",
  size: 24,
  node: [
    ["path", { d: "M18 6 6 18", key: "1bl5f8" }],
    ["path", { d: "m6 6 12 12", key: "d8bk6v" }]
  ]
};
__iconData18.node;
var X = createLucideIcon(__iconData18);

// src/client/icons.jsx
var import_jsx_runtime = require("react/jsx-runtime");
var PATHS = {
  "chevron-down": ["m6 9 6 6 6-6"],
  "chevron-up": ["m18 15-6-6-6 6"],
  "arrow-left": ["M19 12H5", "m12 19-7-7 7-7"],
  plus: ["M12 5v14", "M5 12h14"],
  x: ["M18 6 6 18", "M6 6l12 12"],
  search: ["M11 3a8 8 0 1 0 0 16 8 8 0 0 0 0-16", "m21 21-4.3-4.3"],
  "refresh-cw": ["M3 12a9 9 0 0 1 15.5-6.2L21 8", "M21 3v5h-5", "M21 12a9 9 0 0 1-15.5 6.2L3 16", "M3 21v-5h5"],
  "panel-left-close": ["M3 5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z", "M9 3v18", "m16 15-3-3 3-3"],
  "panel-left-open": ["M3 5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z", "M9 3v18", "m14 9 3 3-3 3"],
  bookmark: ["m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2Z"],
  "circle-check": ["M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20", "m9 12 2 2 4-4"],
  "check-check": ["M18 6 7 17l-5-5", "m22 10-7.5 7.5L13 16"],
  "list-filter": ["M4 6h16", "M7 12h10", "M10 18h4"],
  "columns-2": ["M3 5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z", "M12 3v18"],
  "columns-3": ["M3 5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z", "M9 3v18", "M15 3v18"],
  circle: ["M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20"],
  "file-plus": ["M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z", "M14 2v5h6", "M12 12v6", "M9 15h6"],
  "file-check": ["M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z", "M14 2v5h6", "m9 15 2 2 4-4"],
  "file-pen": ["M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z", "M14 2v5h6", "M11 14h3l4-4-3-3-4 4Z"],
  "notebook-pen": ["M13.4 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-7.4", "M2 6h4", "M2 10h4", "M2 14h4", "M2 18h4", "m18.4 2.6a2.1 2.1 0 0 1 3 3L14 13l-4 1 1-4Z"],
  ellipsis: ["M12 12h.01", "M19 12h.01", "M5 12h.01"],
  settings: ["M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2Z", "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z"],
  type: ["M4 7V4h16v3", "M9 20h6", "M12 4v16"],
  sparkles: ["M9.9 2.6 11.4 7l4.4 1.5-4.4 1.5-1.5 4.4-1.5-4.4L4 8.5 8.4 7Z", "M18 5.5l.9 2.5 2.5.9-2.5.9-.9 2.5-.9-2.5-2.5-.9 2.5-.9Z"],
  rss: ["M4 11a9 9 0 0 1 9 9", "M4 4a16 16 0 0 1 16 16", "M6 19a1 1 0 1 0 0-2 1 1 0 0 0 0 2Z"],
  folder: ["M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z"],
  globe: ["M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20", "M2 12h20", "M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10Z"],
  "message-circle": ["M7.9 20A9 9 0 1 0 4 16.1L2 22Z"],
  podcast: ["M12 12a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z", "M16.85 18.58a9 9 0 1 0-9.7 0", "M8 14a5 5 0 1 1 8 0", "M10 20a1 1 0 0 1-1-1v-1a2 2 0 1 1 4 0v1a1 1 0 0 1-1 1Z"],
  mail: ["M2 5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2Z", "m22 7-10 5L2 7"],
  newspaper: ["M4 22h16a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2H8a2 2 0 0 0-2 2v16a2 2 0 0 1-4 0V6", "M18 14h-8", "M15 18h-5", "M10 6h8v4h-8Z"],
  tv: ["M2 7a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v13a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2Z", "m17 2-5 5-5-5"],
  "code-xml": ["m18 16 4-4-4-4", "m6 8-4 4 4 4", "m14.5 4-5 16"],
  feather: ["M20.24 12.24a6 6 0 0 0-8.49-8.49L5 10.5V19h8.5Z", "M16 8 2 22", "M17.5 15H9"],
  braces: ["M8 3H7a2 2 0 0 0-2 2v5a2 2 0 0 1-2 2 2 2 0 0 1 2 2v5a2 2 0 0 0 2 2h1", "M16 3h1a2 2 0 0 1 2 2v5a2 2 0 0 0 2 2 2 2 0 0 0-2 2v5a2 2 0 0 1-2 2h-1"],
  "app-window": ["M2 5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2Z", "M2 9h20", "M6 6.5h.01", "M9 6.5h.01"],
  moon: ["M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"],
  hammer: ["m15 12-8.5 8.5a2.12 2.12 0 1 1-3-3L12 9", "M17.64 15 22 10.64", "m20.91 11.7-1.25-1.25c-.6-.6-.93-1.4-.93-2.25v-.86L16.01 4.6a5.56 5.56 0 0 0-3.94-1.64H9l.92.82A6.18 6.18 0 0 1 12 8.4v1.56l2 2h2.47l2.26 1.91"],
  gamepad: ["M6 12h4", "M8 10v4", "M15 13h.01", "M18 11h.01", "M17.32 5H6.68a4 4 0 0 0-3.98 3.59l-.87 7a4 4 0 0 0 6.79 3.35L9.7 18h4.6l1.08 1a4 4 0 0 0 6.79-3.35l-.87-7A4 4 0 0 0 17.32 5Z"],
  "tree-deciduous": ["M9.9 2.6 11.4 7l4.4 1.5-4.4 1.5-1.5 4.4-1.5-4.4L4 8.5 8.4 7Z"],
  "circle-alert": ["M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20", "M12 8v4", "M12 16h.01"]
};
var ALIASES = { "gamepad-2": "gamepad", "notebook-pen-2": "notebook-pen", "panel-left": "panel-left-close" };
function Icon2({ name, size = 17, className, strokeWidth = 1.7, ...rest }) {
  if (name === "wand-sparkles") return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(WandSparkles, { size, className, strokeWidth, "aria-hidden": "true", focusable: "false", ...rest });
  const paths = PATHS[ALIASES[name] ?? name] ?? PATHS.circle;
  return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(
    "svg",
    {
      xmlns: "http://www.w3.org/2000/svg",
      viewBox: "0 0 24 24",
      width: size,
      height: size,
      fill: "none",
      stroke: "currentColor",
      strokeWidth,
      strokeLinecap: "round",
      strokeLinejoin: "round",
      className,
      "aria-hidden": "true",
      focusable: "false",
      ...rest,
      children: paths.map((d) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d }, d))
    }
  );
}

// src/client/ChannelPicker.jsx
var import_react4 = require("react");
var import_jsx_runtime2 = require("react/jsx-runtime");
function groupChannels(channels) {
  const sections = { \u805A\u5408: [], \u8BA2\u9605\u5206\u7EC4: [], \u6211\u7684\u8BA2\u9605\u6E90: [] };
  for (const channel of channels) {
    if (channel.key === "all") {
      sections.\u805A\u5408.push({ ...channel, subtitle: `${channel.unread} \u7BC7\u672A\u8BFB` });
    } else if (channel.key === "favorites") {
      sections.\u805A\u5408.push({ ...channel, subtitle: `${channel.articleCount ?? 0} \u7BC7\u6536\u85CF` });
    } else if (channel.key.startsWith("group:")) {
      sections.\u8BA2\u9605\u5206\u7EC4.push({ ...channel, subtitle: `${channels.filter((item) => item.group === channel.name).length} \u4E2A\u8BA2\u9605\u6E90` });
    } else {
      sections.\u6211\u7684\u8BA2\u9605\u6E90.push({ ...channel, subtitle: channel.lastError ? `\u83B7\u53D6\u5931\u8D25\uFF1A${channel.lastError}` : channel.url, error: Boolean(channel.lastError) });
    }
  }
  return sections;
}
function ChannelMark({ channel, size = 22 }) {
  const [failed, setFailed] = (0, import_react4.useState)(false);
  const key = channel.key ?? "";
  if (key.startsWith("feed:") && channel.iconUrl && !failed) {
    return /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { className: "qrs-channel-mark qrs-source-image", style: { width: size, height: size, flex: `0 0 ${size}px` }, "aria-hidden": "true", children: /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("img", { src: channel.iconUrl, alt: "", loading: "lazy", referrerPolicy: "no-referrer", onError: () => setFailed(true) }) });
  }
  if (key.startsWith("feed:")) {
    let hash = 0;
    for (const char of channel.name || key) hash = hash * 31 + char.codePointAt(0) >>> 0;
    return /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { className: "qrs-channel-mark qrs-source-letter", style: { width: size, height: size, flex: `0 0 ${size}px`, "--qrs-source-hue": hash % 360 }, "aria-hidden": "true", children: [...(channel.name || "R").trim()][0]?.toUpperCase() || "R" });
  }
  const IconType = key === "all" || key === "feeds:all" ? Layers : key.startsWith("feed:") ? Rss : key.startsWith("group:") ? Folder : BookOpen;
  const variant = key === "all" ? " all" : key === "favorites" ? " favorites" : "";
  return /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { className: `qrs-channel-mark${variant}`, style: { width: size, height: size, flex: `0 0 ${size}px` }, "aria-hidden": "true", children: key === "favorites" ? /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(Icon2, { name: "bookmark", size: Math.max(16, Math.round(size * 0.72)), strokeWidth: 1.8 }) : /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(IconType, { size: Math.max(16, Math.round(size * 0.72)), strokeWidth: 1.8 }) });
}
function ChannelPicker({ channels, current, anchor, onSelect, onManage, onClose }) {
  const [query, setQuery] = (0, import_react4.useState)("");
  const sections = (0, import_react4.useMemo)(() => groupChannels(channels), [channels]);
  const searching = query.trim() !== "";
  const matches = (channel) => `${channel.name} ${channel.subtitle ?? ""}`.toLowerCase().includes(query.trim().toLowerCase());
  const visible = searching ? channels.map((channel) => {
    const all = Object.values(sections).flat();
    return all.find((item) => item.key === channel.key) ?? channel;
  }).filter(matches) : [];
  const row = (channel) => /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { className: "qrs-channel-option-wrap", children: /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)(
    "button",
    {
      type: "button",
      className: "qrs-channel-option",
      "aria-current": channel.key === current,
      onClick: () => {
        onSelect(channel.key);
        onClose();
      },
      children: [
        /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(ChannelMark, { channel, size: 26 }),
        /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("span", { className: "qrs-channel-copy", children: [
          /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { className: "qrs-channel-name", children: channel.name }),
          channel.subtitle && /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { className: "qrs-channel-subtitle", children: channel.subtitle })
        ] }),
        channel.key === current && /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { className: "qrs-channel-check", children: /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(Icon2, { name: "circle-check", size: 16 }) })
      ]
    }
  ) }, channel.key);
  return /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { className: "qrs-channel-backdrop", onClick: onClose, children: /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { className: "qrs-channel-picker", style: anchor ? { left: anchor.left, top: anchor.top } : void 0, role: "dialog", "aria-label": "\u9009\u62E9\u9891\u9053", onClick: (event) => event.stopPropagation(), children: [
    /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { className: "qrs-channel-heading", children: [
      /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { children: [
        /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("strong", { children: "\u5207\u6362\u9891\u9053" }),
        /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("small", { children: "\u9009\u62E9\u60F3\u8BFB\u7684\u5185\u5BB9" })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("button", { type: "button", className: "qrs-icon", "aria-label": "\u5173\u95ED\u9891\u9053\u5217\u8868", onClick: onClose, children: /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(Icon2, { name: "x" }) })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { className: "qrs-channel-top", children: [
      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(Icon2, { name: "search", size: 16 }),
      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(
        "input",
        {
          type: "search",
          "aria-label": "\u641C\u7D22\u9891\u9053",
          placeholder: "\u641C\u7D22\u9891\u9053\u3001\u5206\u7EC4\u6216\u8BA2\u9605\u6E90\u2026",
          value: query,
          onChange: (event) => setQuery(event.target.value),
          autoFocus: true
        }
      )
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { className: "qrs-channel-options", children: searching ? visible.length ? visible.map(row) : /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { className: "qrs-channel-empty", children: "\u6CA1\u6709\u5339\u914D\u7684\u9891\u9053" }) : Object.entries(sections).map(([title, items]) => items.length === 0 ? null : /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { children: [
      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { className: "qrs-channel-section", children: title }),
      items.map((channel) => row(channel))
    ] }, title)) }),
    /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { className: "qrs-channel-footer", children: [
      /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("button", { type: "button", className: "qrs-channel-manage", onClick: onManage, children: [
        /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(Icon2, { name: "settings", size: 16 }),
        "\u7BA1\u7406\u8BA2\u9605",
        /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(Icon2, { name: "chevron-down", size: 13 })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("button", { type: "button", className: "qrs-channel-close", onClick: onClose, children: "\u5B8C\u6210" })
    ] })
  ] }) });
}

// src/client/SourceNav.jsx
var import_react5 = require("react");
var import_jsx_runtime3 = require("react/jsx-runtime");
var COLLAPSED_KEY = "qrs.navCollapsed";
var UNREAD_ONLY_KEY = "qrs.navOnlyUnread";
function storedCollapsed() {
  try {
    const value = JSON.parse(localStorage.getItem(COLLAPSED_KEY) || "[]");
    return Array.isArray(value) ? value.filter((item) => typeof item === "string") : [];
  } catch {
    return [];
  }
}
function storedUnreadOnly() {
  try {
    return localStorage.getItem(UNREAD_ONLY_KEY) === "true";
  } catch {
    return false;
  }
}
function SourceNav({ channels, current, onSelect, onAdd, onDiscover, onManage, onFeedContextMenu }) {
  const [collapsed, setCollapsed] = (0, import_react5.useState)(storedCollapsed);
  const [onlyUnread, setOnlyUnread] = (0, import_react5.useState)(storedUnreadOnly);
  const all = channels.find((item) => item.key === "all");
  const favorites = channels.find((item) => item.key === "favorites");
  const groups = channels.filter((item) => item.kind === "aggregate" && item.key.startsWith("group:"));
  const feeds = channels.filter((item) => item.kind === "feed" && item.key !== "feeds:all");
  const unread = (item) => (Number(item.unread) || 0) > 0;
  const visibleGroups = groups.map((group) => {
    const name = group.key.slice("group:".length);
    const children = feeds.filter((item) => item.group === name && (!onlyUnread || unread(item)));
    return { group, name, children };
  }).filter(({ group, children }) => !onlyUnread || unread(group) || children.length > 0);
  const ungrouped = feeds.filter((item) => !item.group && (!onlyUnread || unread(item)));
  const noUpdates = onlyUnread && visibleGroups.length === 0 && ungrouped.length === 0;
  (0, import_react5.useEffect)(() => {
    const group = channels.find((item) => item.key === current)?.group;
    if (!group) return;
    setCollapsed((previous) => {
      if (!previous.includes(group)) return previous;
      const next = previous.filter((name) => name !== group);
      localStorage.setItem(COLLAPSED_KEY, JSON.stringify(next));
      return next;
    });
  }, [channels, current]);
  const toggleGroup = (name) => {
    setCollapsed((previous) => {
      const next = previous.includes(name) ? previous.filter((item) => item !== name) : [...previous, name];
      localStorage.setItem(COLLAPSED_KEY, JSON.stringify(next));
      return next;
    });
  };
  const toggleUnreadOnly = () => {
    setOnlyUnread((previous) => {
      const next = !previous;
      try {
        localStorage.setItem(UNREAD_ONLY_KEY, String(next));
      } catch {
      }
      return next;
    });
  };
  const row = (channel, { nested = false } = {}) => {
    const count = Number(channel.unread) || 0;
    const active = channel.key === current;
    return /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)(
      "button",
      {
        type: "button",
        className: `qrs-source-row${nested ? " is-feed" : ""}${active ? " is-active" : ""}`,
        "aria-current": active ? "true" : void 0,
        title: `${channel.name} \xB7 ${count} \u7BC7\u672A\u8BFB`,
        onContextMenu: channel.kind === "feed" && onFeedContextMenu ? (event) => onFeedContextMenu(channel, event) : void 0,
        onClick: () => onSelect(channel.key),
        children: [
          /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(ChannelMark, { channel, size: 22 }),
          /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { className: "qrs-source-name", children: channel.name }),
          channel.lastError && /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { className: "qrs-source-error", title: `\u83B7\u53D6\u5931\u8D25\uFF1A${channel.lastError}`, "aria-label": "\u83B7\u53D6\u5931\u8D25", children: /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(Icon2, { name: "circle-alert", size: 14 }) }),
          /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { className: `qrs-source-count${count > 0 ? " has-unread" : ""}`, "aria-label": `${count} \u7BC7\u672A\u8BFB`, children: count })
        ]
      },
      channel.key
    );
  };
  return /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("nav", { className: "qrs-sources", "aria-label": "\u8BA2\u9605\u6E90", children: [
    /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("header", { className: "qrs-sources-head", children: [
      /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { className: "qrs-sources-title", children: "\u8BA2\u9605\u6E90" }),
      /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "qrs-sources-actions", children: [
        /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("button", { type: "button", className: "qrs-icon", title: "\u6DFB\u52A0\u8BA2\u9605", "aria-label": "\u6DFB\u52A0\u8BA2\u9605", onClick: onAdd, children: /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(Icon2, { name: "plus", size: 16 }) }),
        /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("button", { type: "button", className: "qrs-icon", title: "\u63A2\u7D22\u8BA2\u9605", "aria-label": "\u63A2\u7D22\u8BA2\u9605", onClick: onDiscover, children: /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(Icon2, { name: "newspaper", size: 16 }) }),
        /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(
          "button",
          {
            type: "button",
            className: `qrs-icon qrs-source-filter${onlyUnread ? " is-on" : ""}`,
            title: onlyUnread ? "\u663E\u793A\u6240\u6709\u8BA2\u9605\u6E90" : "\u53EA\u663E\u793A\u6709\u672A\u8BFB\u6587\u7AE0\u7684\u8BA2\u9605\u6E90",
            "aria-label": "\u53EA\u770B\u6709\u66F4\u65B0\u7684 RSS \u6E90",
            "aria-pressed": onlyUnread,
            onClick: toggleUnreadOnly,
            children: /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(Icon2, { name: "list-filter", size: 16 })
          }
        ),
        /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("button", { type: "button", className: "qrs-icon", title: "\u7BA1\u7406\u8BA2\u9605", "aria-label": "\u7BA1\u7406\u8BA2\u9605", onClick: onManage, children: /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(Icon2, { name: "settings", size: 16 }) })
      ] })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "qrs-sources-scroll", children: [
      all && row(all),
      favorites && row(favorites),
      visibleGroups.map(({ group, name, children }) => {
        const open = !collapsed.includes(name);
        return /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "qrs-source-group", children: [
          /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "qrs-source-group-row", children: [
            /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(
              "button",
              {
                type: "button",
                className: "qrs-source-disclosure",
                "aria-label": `${open ? "\u6298\u53E0" : "\u5C55\u5F00"}\u5206\u7EC4 ${name}`,
                "aria-expanded": open,
                onClick: () => toggleGroup(name),
                children: /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(Icon2, { name: "chevron-down", size: 14 })
              }
            ),
            row(group)
          ] }),
          open && children.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("div", { className: "qrs-source-children", children: children.map((feed) => row(feed, { nested: true })) })
        ] }, group.key);
      }),
      ungrouped.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "qrs-source-ungrouped", children: [
        visibleGroups.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("div", { className: "qrs-source-caption", children: "\u672A\u5206\u7EC4" }),
        ungrouped.map((feed) => row(feed))
      ] }),
      noUpdates && /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "qrs-sources-empty", children: [
        /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(Icon2, { name: "check-check", size: 18 }),
        /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("br", {}),
        "\u6682\u65F6\u6CA1\u6709\u5E26\u672A\u8BFB\u6587\u7AE0\u7684\u8BA2\u9605\u6E90\u3002",
        /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("br", {}),
        "\u5173\u95ED\u7B5B\u9009\u53EF\u67E5\u770B\u5168\u90E8\u3002"
      ] }),
      channels.length === 0 && /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "qrs-sources-empty", children: [
        "\u8FD8\u6CA1\u6709\u8BA2\u9605\u6E90\u3002",
        /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("br", {}),
        "\u70B9\u51FB\u4E0A\u65B9\u6309\u94AE\u5F00\u59CB\u6DFB\u52A0\u3002"
      ] })
    ] })
  ] });
}

// src/client/ReadingAppearance.jsx
var import_jsx_runtime4 = require("react/jsx-runtime");
function ReadingControls({ settings, onChange, variant = "compact" }) {
  const set = (patch) => onChange(patch);
  const page = variant === "page";
  return /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)(import_jsx_runtime4.Fragment, { children: [
    /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { className: "qrs-reading-settings-fields", children: [
      /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("label", { className: "qrs-reading-setting", children: [
        /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { children: "\u5B57\u4F53" }),
        /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("select", { value: settings.readingFont, onChange: (event) => set({ readingFont: event.target.value }), children: Object.entries(FONTS).map(([value, font]) => /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("option", { value, children: font.label }, value)) })
      ] }),
      settings.readingFont === "custom" && /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("label", { className: "qrs-reading-setting", children: [
        /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { children: "\u5B57\u4F53\u540D" }),
        /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(
          "input",
          {
            "aria-label": "\u81EA\u9009\u5B57\u4F53\u540D",
            value: settings.customFont ?? "",
            placeholder: "\u4F8B\u5982 LXGW WenKai",
            onChange: (event) => set({ customFont: event.target.value })
          }
        )
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("label", { className: "qrs-reading-setting", children: [
        /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { children: "\u5B57\u53F7" }),
        /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("output", { children: [
          settings.fontSize,
          " px"
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(
          "input",
          {
            type: "range",
            min: "14",
            max: "32",
            step: "1",
            value: settings.fontSize,
            onChange: (event) => set({ fontSize: Number(event.target.value) })
          }
        )
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("label", { className: "qrs-reading-setting", children: [
        /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { children: "\u884C\u8DDD" }),
        /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("output", { children: [
          settings.lineHeight.toFixed(1),
          " \u500D"
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(
          "input",
          {
            type: "range",
            min: "1.5",
            max: "2.4",
            step: "0.1",
            value: settings.lineHeight,
            onChange: (event) => set({ lineHeight: Number(event.target.value) })
          }
        )
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { className: "qrs-reading-setting", children: [
        /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { children: "\u7248\u5FC3\u5BBD\u5EA6" }),
        page ? /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("div", { className: "qrs-segmented qrs-width-options", role: "group", "aria-label": "\u7248\u5FC3\u5BBD\u5EA6", children: TEXT_WIDTHS.map((width) => /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("button", { type: "button", "aria-pressed": settings.textWidth === width.value, onClick: () => set({ textWidth: width.value }), children: width.value }, width.value)) }) : /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("select", { "aria-label": "\u7248\u5FC3\u5BBD\u5EA6", value: settings.textWidth, onChange: (event) => set({ textWidth: Number(event.target.value) }), children: TEXT_WIDTHS.map((width) => /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("option", { value: width.value, children: width.label }, width.value)) })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { className: "qrs-reading-setting", children: [
        /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { children: "\u5217\u8868\u5BC6\u5EA6" }),
        page ? /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("div", { className: "qrs-segmented", role: "group", "aria-label": "\u5217\u8868\u5BC6\u5EA6", children: DENSITY_OPTIONS.map(([value, label]) => /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("button", { type: "button", "aria-pressed": (settings.density ?? "comfortable") === value, onClick: () => set({ density: value }), children: label }, value)) }) : /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("select", { "aria-label": "\u5217\u8868\u5BC6\u5EA6", value: settings.density ?? "comfortable", onChange: (event) => set({ density: event.target.value }), children: DENSITY_OPTIONS.map(([value, label]) => /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("option", { value, children: label }, value)) })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { className: "qrs-reading-setting qrs-theme-setting", children: [
        /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { children: "\u9605\u8BFB\u4E3B\u9898" }),
        page ? /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("div", { className: "qrs-theme-options", role: "group", "aria-label": "\u9605\u8BFB\u4E3B\u9898", children: [["auto", "\u8DDF\u968F\u5E94\u7528"], ["light", "\u660E\u4EAE"], ["paper", "\u7EB8\u5F20"], ["sage", "\u9752\u7EFF"], ["mist", "\u96FE\u84DD"], ["dark", "\u6DF1\u8272"], ["black", "\u7EAF\u9ED1"]].map(([value, label]) => /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("button", { type: "button", "aria-pressed": settings.readingTheme === value, onClick: () => set({ readingTheme: value }), children: [
          /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { className: `qrs-theme-swatch${value === "auto" ? " qrs-theme-swatch-auto" : ""}`, style: value === "auto" ? void 0 : { background: THEMES[value][0], color: THEMES[value][1] }, children: value === "auto" ? /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(Monitor, { size: 20, strokeWidth: 1.6 }) : "Aa" }),
          /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { children: label })
        ] }, value)) }) : /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("select", { "aria-label": "\u9605\u8BFB\u4E3B\u9898", value: settings.readingTheme, onChange: (event) => set({ readingTheme: event.target.value }), children: [["auto", "\u8DDF\u968F\u5E94\u7528"], ["light", "\u660E\u4EAE"], ["paper", "\u7EB8\u5F20"], ["sage", "\u9752\u7EFF"], ["mist", "\u96FE\u84DD"], ["dark", "\u6DF1\u8272"], ["black", "\u7EAF\u9ED1"]].map(([value, label]) => /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("option", { value, children: label }, value)) })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { className: "qrs-reading-setting", children: [
        /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { children: "\u9ED8\u8BA4\u7248\u672C" }),
        page ? /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("div", { className: "qrs-segmented", role: "group", "aria-label": "\u9ED8\u8BA4\u7248\u672C", children: [["original", "\u539F\u6587"], ["translation", "\u8BD1\u6587"], ["rewrite", "AI \u89E3\u8BFB"]].map(([value, label]) => /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("button", { type: "button", "aria-pressed": settings.defaultVersion === value, onClick: () => set({ defaultVersion: value }), children: label }, value)) }) : /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("select", { "aria-label": "\u9ED8\u8BA4\u7248\u672C", value: settings.defaultVersion, onChange: (event) => set({ defaultVersion: event.target.value }), children: [
          /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("option", { value: "original", children: "\u539F\u6587" }),
          /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("option", { value: "translation", children: "\u8BD1\u6587" }),
          /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("option", { value: "rewrite", children: "AI \u89E3\u8BFB" })
        ] })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { className: "qrs-reading-setting qrs-reading-setting-check", children: [
        /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { children: "\u6587\u7AE0\u56FE\u7247" }),
        page ? /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("label", { className: "qrs-switch", children: [
          /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("input", { type: "checkbox", "aria-label": "\u6587\u7AE0\u56FE\u7247", checked: settings.showImages !== false, onChange: (event) => set({ showImages: event.target.checked }) }),
          /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { "aria-hidden": "true" })
        ] }) : /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("input", { type: "checkbox", "aria-label": "\u6587\u7AE0\u56FE\u7247", checked: settings.showImages !== false, onChange: (event) => set({ showImages: event.target.checked }) })
      ] })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(
      "button",
      {
        type: "button",
        className: "qrs-reading-reset",
        onClick: () => set({ ...READING_DEFAULTS }),
        children: "\u6062\u590D\u9ED8\u8BA4"
      }
    )
  ] });
}
function ReadingAppearance({ settings, onChange, onClose }) {
  return /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { className: "qrs-reading-settings", role: "dialog", "aria-label": "\u9605\u8BFB\u8BBE\u7F6E", children: [
    /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { className: "qrs-reading-settings-head", children: [
      /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("strong", { children: "\u9605\u8BFB\u8BBE\u7F6E" }),
      /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("button", { type: "button", onClick: onClose, children: "\u5B8C\u6210" })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(ReadingControls, { settings, onChange })
  ] });
}

// src/client/dialogs.jsx
var import_react6 = require("react");
var import_jsx_runtime5 = require("react/jsx-runtime");
function Modal({ label, onClose, children, wide = false }) {
  return /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("div", { className: "qrs-modal-backdrop", onClick: onClose, children: /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("div", { className: `qrs-modal${wide ? " is-wide" : ""}`, role: "dialog", "aria-label": label, onClick: (event) => event.stopPropagation(), children }) });
}
function AddFeedDialog({ api, onClose, onDone, notify }) {
  const [url, setUrl] = (0, import_react6.useState)("");
  const [name, setName] = (0, import_react6.useState)("");
  const [group, setGroup] = (0, import_react6.useState)("");
  const [busy, setBusy] = (0, import_react6.useState)(false);
  const [error, setError] = (0, import_react6.useState)("");
  const submit = async () => {
    setBusy(true);
    setError("");
    try {
      const result = await api.addSubscription({ url: url.trim(), name: name.trim() || void 0, group: group.trim() || void 0 });
      await onDone();
      onClose();
      if (result?.lastError) notify?.(`\u5DF2\u6DFB\u52A0\uFF0C\u4F46\u9996\u6B21\u83B7\u53D6\u5931\u8D25\uFF1A${result.lastError}`, true);
    } catch (reason) {
      setError(reason?.message ?? String(reason));
    } finally {
      setBusy(false);
    }
  };
  return /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)(Modal, { label: "\u6DFB\u52A0\u8BA2\u9605", onClose, children: [
    /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("h2", { children: "\u6DFB\u52A0\u8BA2\u9605" }),
    /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("input", { "aria-label": "\u8BA2\u9605\u5730\u5740", placeholder: "RSS / Atom \u5730\u5740 (https://\u2026)", value: url, onChange: (event) => {
      setUrl(event.target.value);
      if (error) setError("");
    }, autoFocus: true }),
    /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("input", { "aria-label": "\u8BA2\u9605\u540D\u79F0", placeholder: "\u540D\u79F0(\u53EF\u9009,\u9ED8\u8BA4\u8BFB\u53D6\u6E90\u6807\u9898)", value: name, onChange: (event) => setName(event.target.value) }),
    /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("input", { "aria-label": "\u8BA2\u9605\u5206\u7EC4", placeholder: "\u5206\u7EC4(\u53EF\u9009)", value: group, onChange: (event) => setGroup(event.target.value) }),
    error && /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("div", { className: "qrs-dialog-error", role: "alert", children: [
      "\u6DFB\u52A0\u5931\u8D25\uFF1A",
      error
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("div", { className: "qrs-modal-actions", children: [
      /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("button", { type: "button", onClick: onClose, children: "\u53D6\u6D88" }),
      /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("button", { type: "button", "aria-busy": busy, disabled: busy || !/^https?:\/\//i.test(url.trim()), onClick: () => void submit(), children: busy ? "\u8BA2\u9605\u4E2D\u2026" : "\u8BA2\u9605" })
    ] })
  ] });
}

// src/client/SettingsPage.jsx
var import_react10 = require("react");

// package.json
var package_default = {
  name: "dsh-rss-reader",
  description: "DSH RSS Reader for DeepSeek Harness: personal RSS/Atom subscriptions, a reading panel, AI companion, and agent tools",
  version: "0.5.0",
  private: true,
  license: "GPL-3.0-only",
  engines: {
    dsh: "^0.4.0-rc.1"
  },
  repository: {
    type: "git",
    url: "https://github.com/hiwujie/dsh-rss-reader.git"
  },
  keywords: [
    "deepseek-harness",
    "dsh-plugin",
    "rss",
    "reader",
    "reading"
  ],
  type: "module",
  scripts: {
    build: "node build.mjs",
    test: "node tests/smoke.mjs && node tests/article-context.mjs && node tests/reading-scope.mjs && node tests/video.mjs && node tests/platform.mjs && node tests/video-player.mjs && node tests/video-player-client.mjs && node tests/reading-version.mjs && node tests/render.mjs && node tests/typography.mjs && node tests/list-density.mjs && node tests/feed-network.mjs && node tests/background-refresh.mjs && node tests/channels.mjs && node tests/favorites.mjs && node tests/notes.mjs && node tests/feed-content.mjs && node tests/subscriptions.mjs && node tests/harness-integration.mjs && node tests/companion-draft.mjs && node tests/request-cache.mjs && node tests/list-window.mjs && node tests/body-store.mjs && node tests/progressive-loading.mjs",
    prepack: "npm run build && node scripts/verify-package.mjs",
    check: "npm run build && npm test && node scripts/verify-package.mjs && node scripts/check-dsh-compat.mjs"
  },
  main: "lib/index.js",
  exports: {
    ".": {
      default: "./lib/index.js"
    },
    "./client": {
      default: "./lib/client.js"
    },
    "./package.json": "./package.json"
  },
  files: [
    "README.md",
    "NOTICE",
    "src/data/recommended-feeds.json",
    "icon.svg",
    "cordis.patch.yml",
    "lib"
  ],
  dsh: {
    bundle: {
      patch: "./cordis.patch.yml"
    },
    meta: {
      title: "DSH RSS Reader",
      description: "DSH RSS Reader\uFF1A\u4E2A\u4EBA RSS/Atom \u8BA2\u9605\u9605\u8BFB\u5668\uFF0C\u652F\u6301 OPML\u3001\u672A\u8BFB/\u6536\u85CF\u3001AI \u4F34\u8BFB\u4E0E Agent \u5DE5\u5177"
    },
    client: {
      platform: "web",
      inject: [
        "@deepseek-ai/dsh-api-remotes",
        "@deepseek-ai/dsh-api-gateway",
        "@deepseek-ai/dsh-client-connection",
        "@deepseek-ai/dsh-client-ui-layout",
        "@deepseek-ai/dsh-client-ui-sidebar"
      ]
    }
  },
  peerDependencies: {
    "@deepseek-ai/dsh-agent-default-model": "^0.4.0-rc.1"
  },
  peerDependenciesMeta: {
    "@deepseek-ai/cordis": {
      optional: true
    },
    "@deepseek-ai/dsh-typert-protocol": {
      optional: true
    },
    "@deepseek-ai/dsh-tools": {
      optional: true
    },
    "@deepseek-ai/dsh-llm": {
      optional: true
    },
    "@deepseek-ai/dsh-agent-default-model": {
      optional: true
    },
    "@deepseek-ai/dsh-home-paths": {
      optional: true
    }
  },
  devDependencies: {
    esbuild: "^0.28.1",
    jsdom: "^26.1.0",
    "lucide-react": "^1.49.0",
    react: "^18.3.1",
    "react-dom": "^18.3.1"
  },
  homepage: "https://github.com/hiwujie/dsh-rss-reader#readme",
  bugs: {
    url: "https://github.com/hiwujie/dsh-rss-reader/issues"
  },
  icon: "./icon.svg"
};

// src/client/OpmlImport.jsx
var import_react7 = require("react");
var import_jsx_runtime6 = require("react/jsx-runtime");
function OpmlImport({ api, onDone }) {
  const [xml, setXml] = (0, import_react7.useState)("");
  const [url, setUrl] = (0, import_react7.useState)("");
  const [preview, setPreview] = (0, import_react7.useState)(null);
  const [selected, setSelected] = (0, import_react7.useState)([]);
  const [query, setQuery] = (0, import_react7.useState)("");
  const [busy, setBusy] = (0, import_react7.useState)(false);
  const [message, setMessage] = (0, import_react7.useState)("");
  const run = async (fn) => {
    setBusy(true);
    setMessage("");
    try {
      await fn();
    } catch (error) {
      setMessage(error?.message ?? String(error));
    } finally {
      setBusy(false);
    }
  };
  const inspect = (params) => run(async () => {
    const result = await api.opmlPreview(params);
    setPreview(result);
    setSelected(result.entries.filter((entry) => !entry.duplicate).map((entry) => entry.url));
  });
  const reset = () => {
    setPreview(null);
    setSelected([]);
  };
  const visible = preview?.entries.filter((entry) => `${entry.name} ${entry.group ?? ""} ${entry.url}`.toLowerCase().includes(query.toLowerCase())) ?? [];
  return /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("fieldset", { className: "qrs-opml-import", disabled: busy, children: [
    /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("legend", { children: "\u5BFC\u5165 OPML" }),
    /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("input", { type: "file", "aria-label": "\u9009\u62E9 OPML \u6587\u4EF6", accept: ".opml,.xml,text/xml", onChange: (e) => {
      const file = e.target.files?.[0];
      if (file) void run(async () => {
        if (file.size > 5 * 1024 * 1024) throw new Error("\u6587\u4EF6\u8D85\u8FC7 5 MB");
        const text = await file.text();
        setXml(text);
        reset();
      });
    } }),
    /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("textarea", { "aria-label": "OPML \u5185\u5BB9", placeholder: "\u7C98\u8D34 OPML\uFF0C\u6216\u9009\u62E9\u6587\u4EF6", rows: 4, value: xml, onChange: (e) => {
      setXml(e.target.value);
      reset();
    } }),
    /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("button", { type: "button", className: "qmrss-btn", disabled: !xml.trim(), onClick: () => void inspect({ xml }), children: "\u9884\u89C8\u5185\u5BB9" }),
    /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("input", { "aria-label": "OPML \u5730\u5740", placeholder: "https://example.org/subscriptions.opml", value: url, onChange: (e) => {
      setUrl(e.target.value);
      reset();
    } }),
    /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("button", { type: "button", className: "qmrss-btn", disabled: !url.trim(), onClick: () => void inspect({ url: url.trim() }), children: "\u4ECE\u5730\u5740\u9884\u89C8" }),
    preview && /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)(import_jsx_runtime6.Fragment, { children: [
      /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("input", { "aria-label": "\u7B5B\u9009\u5BFC\u5165\u8BA2\u9605", placeholder: "\u7B5B\u9009\u540D\u79F0\u3001\u5206\u7EC4\u3001\u5730\u5740", value: query, onChange: (e) => setQuery(e.target.value) }),
      /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("div", { className: "qmrss-row", children: [
        /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("button", { type: "button", className: "qmrss-btn", onClick: () => setSelected(visible.filter((entry) => !entry.duplicate).map((entry) => entry.url)), children: "\u9009\u62E9\u7B5B\u9009\u7ED3\u679C" }),
        /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("button", { type: "button", className: "qmrss-btn", onClick: () => setSelected([]), children: "\u6E05\u7A7A\u9009\u62E9" })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("div", { className: "qrs-opml-results", children: visible.map((entry) => /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("label", { children: [
        /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("input", { type: "checkbox", disabled: entry.duplicate, checked: selected.includes(entry.url), onChange: (e) => setSelected(e.target.checked ? [...selected, entry.url] : selected.filter((url2) => url2 !== entry.url)) }),
        entry.name || entry.url,
        " ",
        entry.group && ` \xB7 ${entry.group}`,
        " ",
        entry.duplicate && "\uFF08\u5DF2\u8BA2\u9605\uFF09"
      ] }, entry.url)) }),
      /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("button", { type: "button", className: "qmrss-btn", disabled: !selected.length, onClick: () => void run(async () => {
        const result = await api.opmlImport(preview.xml, selected);
        setMessage(`\u5DF2\u5BFC\u5165 ${result.added} \u9879\uFF0C\u8DF3\u8FC7 ${result.skipped} \u9879\u3002\u8FDB\u5165\u9891\u9053\u540E\u4F1A\u81EA\u52A8\u83B7\u53D6\u6587\u7AE0\u3002`);
        reset();
        await onDone();
      }), children: [
        "\u5BFC\u5165\u6240\u9009\uFF08",
        selected.length,
        "\uFF09"
      ] })
    ] }),
    busy && /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("div", { role: "status", children: "\u5904\u7406\u4E2D\u2026" }),
    message && /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("div", { role: "status", children: message })
  ] });
}

// src/client/SubscriptionManager.jsx
var import_react8 = require("react");
var import_jsx_runtime7 = require("react/jsx-runtime");
function host(url) {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}
function SubscriptionManager({ api, subscriptions, onChange, notify }) {
  const [query, setQuery] = (0, import_react8.useState)("");
  const [errorsOnly, setErrorsOnly] = (0, import_react8.useState)(false);
  const [selected, setSelected] = (0, import_react8.useState)([]);
  const [group, setGroup] = (0, import_react8.useState)("");
  const [editing, setEditing] = (0, import_react8.useState)(null);
  const [editingGroup, setEditingGroup] = (0, import_react8.useState)(null);
  const [busy, setBusy] = (0, import_react8.useState)(false);
  const [confirmDelete, setConfirmDelete] = (0, import_react8.useState)(false);
  const errorCount = subscriptions.filter((sub) => sub.lastError).length;
  (0, import_react8.useEffect)(() => {
    if (!errorCount) setErrorsOnly(false);
  }, [errorCount]);
  const visible = subscriptions.filter((sub) => (!errorsOnly || sub.lastError) && `${sub.name} ${sub.group ?? ""} ${sub.url}`.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()));
  const groups = [...new Set(subscriptions.map((sub) => sub.group).filter(Boolean))].sort((a, b) => a.localeCompare(b, "zh-CN"));
  const execute = async (operation) => {
    setBusy(true);
    try {
      await operation();
    } catch (error) {
      notify(`\u64CD\u4F5C\u5931\u8D25\uFF1A${error?.message ?? String(error)}`, true);
    } finally {
      try {
        const result = await api.listSubscriptions();
        onChange(result.subscriptions);
      } catch (error) {
        notify(`\u91CD\u65B0\u8BFB\u53D6\u8BA2\u9605\u5931\u8D25\uFF1A${error?.message ?? String(error)}`, true);
      }
      setBusy(false);
    }
  };
  const batch = async (operation) => {
    const failed = [];
    for (const id of selected) {
      try {
        await operation(id);
      } catch (error) {
        failed.push(`${id}: ${error?.message ?? String(error)}`);
      }
    }
    setSelected([]);
    if (failed.length) throw new Error(failed.join("; "));
    notify("\u6279\u91CF\u64CD\u4F5C\u5B8C\u6210");
  };
  const toggleSelected = (id, checked) => setSelected((current) => checked ? [...current, id] : current.filter((item) => item !== id));
  return /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("section", { className: "qrs-subscriptions", "aria-label": "\u7BA1\u7406\u8BA2\u9605", children: [
    /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("div", { className: "qrs-subscriptions-toolbar", children: [
      /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("label", { className: "qrs-subscriptions-search", children: [
        /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(Search, { size: 16 }),
        /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("input", { "aria-label": "\u641C\u7D22\u8BA2\u9605", placeholder: "\u641C\u7D22\u540D\u79F0\u3001\u5206\u7EC4\u6216\u5730\u5740", value: query, onChange: (event) => setQuery(event.target.value) })
      ] }),
      errorCount > 0 && /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("div", { className: "qrs-segmented", role: "group", "aria-label": "\u8BA2\u9605\u72B6\u6001", children: [
        /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("button", { type: "button", "aria-pressed": !errorsOnly, onClick: () => setErrorsOnly(false), children: "\u5168\u90E8" }),
        /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("button", { type: "button", "aria-pressed": errorsOnly, title: "\u7B5B\u9009\u83B7\u53D6\u5931\u8D25\u7684\u8BA2\u9605\u6E90", onClick: () => setErrorsOnly(true), children: [
          "\u5F02\u5E38 ",
          errorCount
        ] })
      ] })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("div", { className: "qrs-subscriptions-selection", children: [
      /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("button", { type: "button", disabled: busy || !visible.length, onClick: () => setSelected(visible.map((sub) => sub.id)), children: "\u9009\u62E9\u5F53\u524D\u7ED3\u679C" }),
      /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("span", { children: [
        visible.length,
        " \u4E2A\u7ED3\u679C"
      ] })
    ] }),
    selected.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("div", { className: "qrs-subscriptions-batch", "aria-label": "\u6279\u91CF\u64CD\u4F5C", children: [
      /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("strong", { children: [
        "\u5DF2\u9009 ",
        selected.length,
        " \u9879"
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("label", { children: [
        /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(Folder, { size: 15 }),
        /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("input", { "aria-label": "\u6279\u91CF\u79FB\u52A8\u5206\u7EC4", placeholder: "\u76EE\u6807\u5206\u7EC4\uFF0C\u7559\u7A7A\u4E3A\u672A\u5206\u7EC4", value: group, onChange: (event) => setGroup(event.target.value) })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("button", { type: "button", disabled: busy, onClick: () => void execute(() => batch((id) => api.updateSubscription({ id, group }))), children: "\u79FB\u52A8\u5206\u7EC4" }),
      /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("button", { type: "button", disabled: busy, onClick: () => void execute(() => batch((id) => api.refresh(id))), children: [
        /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(RefreshCw, { size: 14 }),
        "\u5237\u65B0"
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("button", { type: "button", disabled: busy, className: "danger", onClick: () => setConfirmDelete(true), children: [
        /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(Trash, { size: 14 }),
        "\u9000\u8BA2"
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("button", { type: "button", className: "icon", "aria-label": "\u53D6\u6D88\u9009\u62E9", onClick: () => {
        setSelected([]);
        setConfirmDelete(false);
      }, children: /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(X, { size: 16 }) })
    ] }),
    confirmDelete && /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("div", { className: "qrs-subscriptions-confirm", role: "alert", children: [
      "\u786E\u8BA4\u9000\u8BA2\u8FD9 ",
      selected.length,
      " \u4E2A\u8BA2\u9605\u6E90\uFF1F",
      /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("button", { type: "button", className: "danger", onClick: () => {
        setConfirmDelete(false);
        void execute(() => batch((id) => api.removeSubscription(id)));
      }, children: "\u786E\u8BA4\u9000\u8BA2" }),
      /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("button", { type: "button", onClick: () => setConfirmDelete(false), children: "\u53D6\u6D88" })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("div", { className: "qrs-subscriptions-list", children: [
      visible.map((sub) => /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("div", { className: "qrs-subscription-row", children: [
        /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("input", { type: "checkbox", "aria-label": `\u9009\u62E9 ${sub.name}`, disabled: busy, checked: selected.includes(sub.id), onChange: (event) => toggleSelected(sub.id, event.target.checked) }),
        /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("div", { className: "qrs-subscription-avatar", "aria-hidden": "true", children: sub.name.trim().slice(0, 1) || "R" }),
        /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("div", { className: "qrs-subscription-copy", children: [
          /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("strong", { children: sub.name }),
          /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("span", { title: sub.url, children: [
            host(sub.url),
            sub.group && /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)(import_jsx_runtime7.Fragment, { children: [
              " \xB7 ",
              sub.group
            ] })
          ] }),
          sub.lastError && /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("small", { role: "status", children: [
            "\u83B7\u53D6\u5931\u8D25\uFF1A",
            sub.lastError
          ] })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("div", { className: "qrs-subscription-actions", children: [
          /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("button", { type: "button", "aria-label": `\u7F16\u8F91 ${sub.name}`, title: "\u7F16\u8F91", disabled: busy, onClick: () => setEditing({ id: sub.id, name: sub.name, group: sub.group ?? "" }), children: /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(Pencil, { size: 15 }) }),
          /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("button", { type: "button", "aria-label": `\u590D\u5236 ${sub.name} \u5730\u5740`, title: "\u590D\u5236\u5730\u5740", onClick: () => void navigator.clipboard.writeText(sub.url).then(() => notify("\u5730\u5740\u5DF2\u590D\u5236")).catch((error) => notify(`\u590D\u5236\u5931\u8D25\uFF1A${error.message}`, true)), children: /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(Copy, { size: 15 }) })
        ] })
      ] }, sub.id)),
      !visible.length && /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("div", { className: "qrs-subscriptions-empty", children: errorsOnly ? "\u6CA1\u6709\u83B7\u53D6\u5931\u8D25\u7684\u8BA2\u9605\u6E90" : "\u6CA1\u6709\u5339\u914D\u7684\u8BA2\u9605\u6E90" })
    ] }),
    groups.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("div", { className: "qrs-group-manager", children: [
      /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("div", { className: "qrs-group-heading", children: [
        /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("strong", { children: "\u8BA2\u9605\u5206\u7EC4" }),
        /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("span", { children: [
          groups.length,
          " \u4E2A\u5206\u7EC4"
        ] })
      ] }),
      groups.map((name) => /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("div", { className: "qrs-group-row", children: [
        /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(Folder, { size: 15 }),
        /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("span", { children: name }),
        /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("small", { children: [
          subscriptions.filter((sub) => sub.group === name).length,
          " \u4E2A\u8BA2\u9605\u6E90"
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("button", { type: "button", "aria-label": `\u7F16\u8F91\u5206\u7EC4 ${name}`, onClick: () => setEditingGroup({ oldName: name, name }), children: /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(Pencil, { size: 15 }) })
      ] }, name))
    ] }),
    editing && /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("div", { className: "qrs-subscription-editor-backdrop", onClick: () => setEditing(null), children: /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("form", { className: "qrs-subscription-editor", role: "dialog", "aria-modal": "true", "aria-label": "\u7F16\u8F91\u8BA2\u9605", onClick: (event) => event.stopPropagation(), onKeyDown: (event) => {
      if (event.key === "Escape") {
        event.stopPropagation();
        setEditing(null);
      }
    }, onSubmit: (event) => {
      event.preventDefault();
      if (!busy && editing.name.trim()) void execute(async () => {
        await api.updateSubscription(editing);
        setEditing(null);
        notify("\u8BA2\u9605\u5DF2\u66F4\u65B0");
      });
    }, children: [
      /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("div", { children: [
        /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("strong", { children: "\u7F16\u8F91\u8BA2\u9605" }),
        /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("button", { type: "button", "aria-label": "\u5173\u95ED\u7F16\u8F91", onClick: () => setEditing(null), children: /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(X, { size: 16 }) })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("label", { children: [
        "\u540D\u79F0",
        /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("input", { autoFocus: true, "aria-label": "\u8BA2\u9605\u540D\u79F0", value: editing.name, onChange: (event) => setEditing({ ...editing, name: event.target.value }) })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("label", { children: [
        "\u5206\u7EC4",
        /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("input", { "aria-label": "\u8BA2\u9605\u5206\u7EC4", list: "qrs-existing-groups", value: editing.group, onChange: (event) => setEditing({ ...editing, group: event.target.value }) }),
        /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("datalist", { id: "qrs-existing-groups", children: groups.map((name) => /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("option", { value: name }, name)) })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("div", { className: "qrs-subscription-editor-actions", children: [
        /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("button", { type: "button", onClick: () => setEditing(null), children: "\u53D6\u6D88" }),
        /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("button", { type: "submit", disabled: busy || !editing.name.trim(), children: "\u4FDD\u5B58\u66F4\u6539" })
      ] })
    ] }) }),
    editingGroup && /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("div", { className: "qrs-subscription-editor-backdrop", onClick: () => setEditingGroup(null), children: /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("form", { className: "qrs-subscription-editor", role: "dialog", "aria-modal": "true", "aria-label": "\u7F16\u8F91\u8BA2\u9605\u5206\u7EC4", onClick: (event) => event.stopPropagation(), onKeyDown: (event) => {
      if (event.key === "Escape") {
        event.stopPropagation();
        setEditingGroup(null);
      }
    }, onSubmit: (event) => {
      event.preventDefault();
      if (busy) return;
      void execute(async () => {
        const targets = subscriptions.filter((sub) => sub.group === editingGroup.oldName);
        for (const sub of targets) await api.updateSubscription({ id: sub.id, group: editingGroup.name.trim() });
        setEditingGroup(null);
        notify("\u5206\u7EC4\u5DF2\u66F4\u65B0");
      });
    }, children: [
      /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("div", { children: [
        /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("strong", { children: "\u7F16\u8F91\u5206\u7EC4" }),
        /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("button", { type: "button", "aria-label": "\u5173\u95ED\u5206\u7EC4\u7F16\u8F91", onClick: () => setEditingGroup(null), children: /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(X, { size: 16 }) })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("p", { children: "\u4FEE\u6539\u5206\u7EC4\u540D\u4F1A\u79FB\u52A8\u8BE5\u5206\u7EC4\u4E2D\u7684\u5168\u90E8\u8BA2\u9605\u6E90\u3002\u7559\u7A7A\u53EF\u53D6\u6D88\u5206\u7EC4\uFF0C\u8BA2\u9605\u6E90\u4F1A\u4FDD\u7559\u3002" }),
      /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("label", { children: [
        "\u5206\u7EC4\u540D\u79F0",
        /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("input", { autoFocus: true, "aria-label": "\u5206\u7EC4\u540D\u79F0", value: editingGroup.name, onChange: (event) => setEditingGroup({ ...editingGroup, name: event.target.value }) })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("div", { className: "qrs-subscription-editor-actions", children: [
        /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("button", { type: "button", onClick: () => setEditingGroup(null), children: "\u53D6\u6D88" }),
        /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("button", { type: "submit", disabled: busy || editingGroup.name.trim() === editingGroup.oldName, children: "\u4FDD\u5B58\u5206\u7EC4" })
      ] })
    ] }) })
  ] });
}

// src/client/PromptManager.jsx
var import_react9 = require("react");

// src/client/quick-prompts.js
var KEY = "qrs.quick-prompts.v1";
var DEFAULT_PROMPTS = [
  { id: "summary", title: "\u6982\u62EC\u8981\u70B9", body: "\u8BF7\u7528\u4E09\u70B9\u6982\u62EC\u8FD9\u7BC7\u6587\u7AE0\u7684\u6838\u5FC3\u89C2\u70B9\uFF0C\u5E76\u533A\u5206\u4E8B\u5B9E\u4E0E\u4F5C\u8005\u5224\u65AD\u3002" },
  { id: "translate", title: "\u7FFB\u8BD1\u5168\u6587", body: "\u8BF7\u5C06\u8FD9\u7BC7\u6587\u7AE0\u5168\u6587\u7FFB\u8BD1\u6210\u4E2D\u6587\uFF0C\u4FDD\u7559\u539F\u6587\u7ED3\u6784\u3002" },
  { id: "explain", title: "\u89E3\u91CA\u9009\u6BB5", body: "\u8BF7\u7ED3\u5408\u4E0A\u4E0B\u6587\u89E3\u91CA\u6211\u9009\u4E2D\u7684\u8FD9\u6BB5\u8BDD\uFF0C\u7528\u901A\u4FD7\u7684\u4E2D\u6587\u8BF4\u660E\u3002" },
  { id: "question", title: "\u8FFD\u95EE\u8BC1\u636E", body: "\u8FD9\u7BC7\u6587\u7AE0\u7684\u4E3B\u8981\u7ED3\u8BBA\u6709\u54EA\u4E9B\u8BC1\u636E\u652F\u6301\uFF1F\u54EA\u4E9B\u5730\u65B9\u8FD8\u9700\u8981\u6838\u5B9E\uFF1F" }
];
function readQuickPrompts() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    if (Array.isArray(saved)) return saved.filter((item) => item && typeof item.id === "string" && typeof item.title === "string" && typeof item.body === "string").slice(0, 20);
  } catch {
  }
  return DEFAULT_PROMPTS;
}
function saveQuickPrompts(items) {
  localStorage.setItem(KEY, JSON.stringify(items));
  window.dispatchEvent(new Event("qrs-prompts-changed"));
}
function scopedQuickPrompts(items, selection = "") {
  const scoped = {
    summary: { title: "\u6982\u62EC\u9009\u6BB5", body: "\u8BF7\u7528\u4E09\u70B9\u6982\u62EC\u9009\u4E2D\u6BB5\u843D\u7684\u6838\u5FC3\u89C2\u70B9\uFF0C\u5E76\u533A\u5206\u4E8B\u5B9E\u4E0E\u4F5C\u8005\u5224\u65AD\u3002\u53EA\u5904\u7406\u9009\u6BB5\uFF0C\u6587\u7AE0\u4EC5\u4F5C\u80CC\u666F\u3002" },
    translate: { title: "\u7FFB\u8BD1\u9009\u6BB5", body: "\u8BF7\u53EA\u5C06\u9009\u4E2D\u6BB5\u843D\u7FFB\u8BD1\u6210\u4E2D\u6587\uFF0C\u4FDD\u7559\u539F\u610F\u548C\u7ED3\u6784\u3002\u6587\u7AE0\u4EC5\u4F5C\u80CC\u666F\uFF0C\u4E0D\u7FFB\u8BD1\u5168\u6587\u3002" },
    explain: { title: "\u89E3\u91CA\u9009\u6BB5", body: "\u8BF7\u7ED3\u5408\u6587\u7AE0\u80CC\u666F\uFF0C\u7528\u901A\u4FD7\u7684\u4E2D\u6587\u89E3\u91CA\u9009\u4E2D\u6BB5\u843D\u3002\u53EA\u89E3\u91CA\u9009\u6BB5\u3002" },
    question: { title: "\u8FFD\u95EE\u8BC1\u636E", body: "\u9009\u4E2D\u6BB5\u843D\u7684\u7ED3\u8BBA\u6709\u54EA\u4E9B\u8BC1\u636E\u652F\u6301\uFF1F\u54EA\u4E9B\u5730\u65B9\u8FD8\u9700\u8981\u6838\u5B9E\uFF1F\u6587\u7AE0\u4EC5\u4F5C\u80CC\u666F\uFF0C\u805A\u7126\u9009\u6BB5\u3002" }
  };
  return items.map((item) => {
    const original = DEFAULT_PROMPTS.find((prompt) => prompt.id === item.id);
    if (!original || original.body !== item.body) return item;
    if (selection.trim()) return { ...item, ...scoped[item.id] };
    if (item.id === "explain") return { ...item, title: "\u89E3\u91CA\u6587\u7AE0", body: "\u8BF7\u7528\u901A\u4FD7\u7684\u4E2D\u6587\u89E3\u91CA\u8FD9\u7BC7\u6587\u7AE0\u7684\u6838\u5FC3\u89C2\u70B9\u3002" };
    return item;
  });
}

// src/client/PromptManager.jsx
var import_jsx_runtime8 = require("react/jsx-runtime");
function PromptManager({ notify, startAdding = false }) {
  const [items, setItems] = (0, import_react9.useState)(readQuickPrompts);
  const [editing, setEditing] = (0, import_react9.useState)(() => startAdding && readQuickPrompts().length < 20 ? { title: "", body: "" } : null);
  const save = () => {
    const title = editing.title.trim();
    const body = editing.body.trim();
    if (!title || !body) return;
    const next = editing.id ? items.map((item) => item.id === editing.id ? { id: item.id, title, body } : item) : [...items, { id: crypto.randomUUID(), title, body }];
    saveQuickPrompts(next);
    setItems(next);
    setEditing(null);
    notify("\u5FEB\u6377\u63D0\u793A\u8BCD\u5DF2\u4FDD\u5B58");
  };
  return /* @__PURE__ */ (0, import_jsx_runtime8.jsxs)("div", { className: "qrs-prompt-manager", children: [
    /* @__PURE__ */ (0, import_jsx_runtime8.jsxs)("div", { className: "qrs-settings-card-head qrs-settings-source-head", children: [
      /* @__PURE__ */ (0, import_jsx_runtime8.jsxs)("div", { children: [
        /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("h3", { children: "\u5FEB\u6377\u63D0\u793A\u8BCD" }),
        /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("p", { children: "\u663E\u793A\u5728\u4F34\u8BFB\u8F93\u5165\u6846\u4E0A\u65B9\uFF0C\u70B9\u51FB\u540E\u76F4\u63A5\u53D1\u9001\u3002\u8F93\u5165\u6846\u5DF2\u6709\u8349\u7A3F\u65F6\u4F1A\u4FDD\u7559\u8349\u7A3F\u3002" })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime8.jsxs)("button", { type: "button", className: "qrs-prompt-add", disabled: items.length >= 20, onClick: () => setEditing({ title: "", body: "" }), children: [
        /* @__PURE__ */ (0, import_jsx_runtime8.jsx)(Plus, { size: 15 }),
        "\u65B0\u589E"
      ] })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime8.jsxs)("div", { className: "qrs-prompt-list", children: [
      items.map((item) => /* @__PURE__ */ (0, import_jsx_runtime8.jsxs)("div", { className: "qrs-prompt-row", children: [
        /* @__PURE__ */ (0, import_jsx_runtime8.jsxs)("div", { children: [
          /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("strong", { children: item.title }),
          /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("span", { children: item.body })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("button", { type: "button", "aria-label": `\u7F16\u8F91 ${item.title}`, onClick: () => setEditing(item), children: /* @__PURE__ */ (0, import_jsx_runtime8.jsx)(Pencil, { size: 15 }) }),
        /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("button", { type: "button", "aria-label": `\u5220\u9664 ${item.title}`, onClick: () => {
          const next = items.filter((prompt) => prompt.id !== item.id);
          saveQuickPrompts(next);
          setItems(next);
          notify("\u63D0\u793A\u8BCD\u5DF2\u5220\u9664");
        }, children: /* @__PURE__ */ (0, import_jsx_runtime8.jsx)(Trash, { size: 15 }) })
      ] }, item.id)),
      !items.length && /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("p", { children: "\u8FD8\u6CA1\u6709\u5FEB\u6377\u63D0\u793A\u8BCD\u3002" })
    ] }),
    editing && /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("div", { className: "qrs-subscription-editor-backdrop", onClick: () => setEditing(null), children: /* @__PURE__ */ (0, import_jsx_runtime8.jsxs)("form", { className: "qrs-subscription-editor", role: "dialog", "aria-modal": "true", "aria-label": editing.id ? "\u7F16\u8F91\u63D0\u793A\u8BCD" : "\u65B0\u589E\u63D0\u793A\u8BCD", onClick: (event) => event.stopPropagation(), onKeyDown: (event) => {
      if (event.key === "Escape") {
        event.stopPropagation();
        setEditing(null);
      }
    }, onSubmit: (event) => {
      event.preventDefault();
      save();
    }, children: [
      /* @__PURE__ */ (0, import_jsx_runtime8.jsxs)("div", { children: [
        /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("strong", { children: editing.id ? "\u7F16\u8F91\u63D0\u793A\u8BCD" : "\u65B0\u589E\u63D0\u793A\u8BCD" }),
        /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("button", { type: "button", "aria-label": "\u5173\u95ED", onClick: () => setEditing(null), children: /* @__PURE__ */ (0, import_jsx_runtime8.jsx)(X, { size: 16 }) })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime8.jsxs)("label", { children: [
        "\u540D\u79F0",
        /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("input", { autoFocus: true, maxLength: 60, value: editing.title, onChange: (event) => setEditing({ ...editing, title: event.target.value }) })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime8.jsxs)("label", { children: [
        "\u63D0\u793A\u8BCD",
        /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("textarea", { rows: 5, maxLength: 5e3, value: editing.body, onChange: (event) => setEditing({ ...editing, body: event.target.value }) })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime8.jsxs)("div", { className: "qrs-subscription-editor-actions", children: [
        /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("button", { type: "button", onClick: () => setEditing(null), children: "\u53D6\u6D88" }),
        /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("button", { type: "submit", disabled: !editing.title.trim() || !editing.body.trim(), children: "\u4FDD\u5B58" })
      ] })
    ] }) })
  ] });
}

// src/client/SettingsPage.jsx
var import_jsx_runtime9 = require("react/jsx-runtime");
var TABS = [["reading", "\u9605\u8BFB\u4F53\u9A8C", BookOpen], ["sources", "\u8BA2\u9605\u7BA1\u7406", Rss], ["notes", "\u7B14\u8BB0", NotebookPen], ["prompts", "\u5FEB\u6377\u63D0\u793A\u8BCD", Sparkles], ["about", "\u5173\u4E8E", Info]];
var EMPTY_NOTE_SETTINGS = { markdownFolder: "", flomo: { configured: false } };
function SettingsPage({ api, onClose, notify, initialTab = "reading", startAddingPrompt = false }) {
  const [tab, setTab] = (0, import_react10.useState)(initialTab);
  const [settings, setSettings] = (0, import_react10.useState)(null);
  const [subscriptions, setSubscriptions] = (0, import_react10.useState)([]);
  const [message, setMessage] = (0, import_react10.useState)("");
  const [saving, setSaving] = (0, import_react10.useState)(false);
  const [showImport, setShowImport] = (0, import_react10.useState)(false);
  const [noteSettings, setNoteSettings] = (0, import_react10.useState)(EMPTY_NOTE_SETTINGS);
  const [noteDraft, setNoteDraft] = (0, import_react10.useState)({ markdownFolder: "", flomoUrl: "" });
  const [noteSaving, setNoteSaving] = (0, import_react10.useState)(false);
  const [checkingFolder, setCheckingFolder] = (0, import_react10.useState)(false);
  (0, import_react10.useEffect)(() => {
    let cancelled = false;
    const noteRequest = typeof api.getNoteSettings === "function" ? api.getNoteSettings().catch(() => ({ settings: EMPTY_NOTE_SETTINGS })) : Promise.resolve({ settings: EMPTY_NOTE_SETTINGS });
    void Promise.all([api.getSettings(), api.listSubscriptions(), noteRequest]).then(([preferences, feeds, notes]) => {
      if (cancelled) return;
      setSettings(preferences.settings);
      setSubscriptions(feeds.subscriptions);
      setNoteSettings(notes.settings ?? EMPTY_NOTE_SETTINGS);
      setNoteDraft({ markdownFolder: notes.settings?.markdownFolder ?? "", flomoUrl: "" });
    }).catch((error) => {
      if (!cancelled) setMessage(`\u8BFB\u53D6\u8BBE\u7F6E\u5931\u8D25\uFF1A${error?.message ?? String(error)}`);
    });
    return () => {
      cancelled = true;
    };
  }, [api]);
  (0, import_react10.useEffect)(() => {
    const onKey = (event) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  const change = (patch) => setSettings((previous) => ({ ...previous, ...patch }));
  const reloadSubscriptions = async () => {
    const list = await api.listSubscriptions();
    setSubscriptions(list.subscriptions);
  };
  const save = async () => {
    setSaving(true);
    try {
      const result = await api.saveSettings(settings);
      setSettings(result.settings);
      window.dispatchEvent(new Event("qrs-settings-changed"));
      setMessage("\u8BBE\u7F6E\u5DF2\u4FDD\u5B58");
    } catch (error) {
      setMessage(`\u4FDD\u5B58\u5931\u8D25\uFF1A${error?.message ?? String(error)}`);
    } finally {
      setSaving(false);
    }
  };
  const applyNoteSettings = (next) => {
    setNoteSettings(next);
    setNoteDraft({ markdownFolder: next.markdownFolder ?? "", flomoUrl: "" });
    window.dispatchEvent(new window.Event("qrs-note-settings-changed"));
  };
  const saveNotes = async () => {
    const patch = {};
    const folder = noteDraft.markdownFolder.trim();
    if (folder !== (noteSettings.markdownFolder ?? "")) patch.markdownFolder = folder;
    const flomo = noteDraft.flomoUrl.trim();
    if (flomo !== "") patch.flomoUrl = flomo;
    if (Object.keys(patch).length === 0) {
      setMessage("\u7B14\u8BB0\u8BBE\u7F6E\u6CA1\u6709\u53D8\u5316");
      return;
    }
    setNoteSaving(true);
    try {
      const result = await api.updateNoteSettings(patch);
      applyNoteSettings(result.settings);
      setMessage("\u7B14\u8BB0\u8BBE\u7F6E\u5DF2\u4FDD\u5B58");
    } catch (error) {
      setMessage(`\u4FDD\u5B58\u7B14\u8BB0\u8BBE\u7F6E\u5931\u8D25\uFF1A${error?.message ?? String(error)}`);
    } finally {
      setNoteSaving(false);
    }
  };
  const clearNoteSetting = async (patch, text) => {
    setNoteSaving(true);
    try {
      const result = await api.updateNoteSettings(patch);
      applyNoteSettings(result.settings);
      setMessage(text);
    } catch (error) {
      setMessage(`\u6E05\u9664\u7B14\u8BB0\u8BBE\u7F6E\u5931\u8D25\uFF1A${error?.message ?? String(error)}`);
    } finally {
      setNoteSaving(false);
    }
  };
  const checkNoteFolder = async () => {
    const folder = noteDraft.markdownFolder.trim();
    if (folder === "") {
      setMessage("\u8BF7\u5148\u586B\u5199 Markdown \u7B14\u8BB0\u76EE\u5F55");
      return;
    }
    setCheckingFolder(true);
    try {
      const result = await api.checkNoteFolder(folder);
      setMessage(result.ok ? `\u76EE\u5F55\u53EF\u7528\uFF1A${result.path}` : `\u76EE\u5F55\u4E0D\u53EF\u7528\uFF1A${result.message}`);
    } catch (error) {
      setMessage(`\u68C0\u67E5\u76EE\u5F55\u5931\u8D25\uFF1A${error?.message ?? String(error)}`);
    } finally {
      setCheckingFolder(false);
    }
  };
  const exportOpml = async () => {
    try {
      const result = await api.opmlExport();
      const url = URL.createObjectURL(new Blob([result.xml], { type: "text/xml" }));
      const link = document.createElement("a");
      link.href = url;
      link.download = "dsh-rss-reader-subscriptions.opml";
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1e3);
    } catch (error) {
      setMessage(`\u5BFC\u51FA\u5931\u8D25\uFF1A${error?.message ?? String(error)}`);
    }
  };
  return /* @__PURE__ */ (0, import_jsx_runtime9.jsx)("div", { className: "qrs-settings-backdrop", onClick: onClose, children: /* @__PURE__ */ (0, import_jsx_runtime9.jsxs)("section", { className: "qrs-settings-page", role: "dialog", "aria-modal": "true", "aria-label": "DSH RSS Reader \u8BBE\u7F6E", onClick: (event) => event.stopPropagation(), children: [
    /* @__PURE__ */ (0, import_jsx_runtime9.jsxs)("header", { className: "qrs-settings-head", children: [
      /* @__PURE__ */ (0, import_jsx_runtime9.jsxs)("div", { children: [
        /* @__PURE__ */ (0, import_jsx_runtime9.jsx)("span", { children: "DSH RSS READER" }),
        /* @__PURE__ */ (0, import_jsx_runtime9.jsx)("strong", { children: "\u63D2\u4EF6\u8BBE\u7F6E" })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime9.jsx)("button", { type: "button", className: "qrs-icon", title: "\u5173\u95ED\u8BBE\u7F6E", "aria-label": "\u5173\u95ED\u8BBE\u7F6E", onClick: onClose, children: /* @__PURE__ */ (0, import_jsx_runtime9.jsx)(Icon2, { name: "x" }) })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime9.jsxs)("div", { className: "qrs-settings-body", children: [
      /* @__PURE__ */ (0, import_jsx_runtime9.jsxs)("nav", { className: "qrs-settings-tabs", "aria-label": "\u8BBE\u7F6E\u5206\u7C7B", children: [
        /* @__PURE__ */ (0, import_jsx_runtime9.jsx)("span", { className: "qrs-settings-nav-caption", children: "\u8BBE\u7F6E" }),
        [...TABS.slice(0, -1), TABS.at(-1)].map(([key, label, TabIcon]) => /* @__PURE__ */ (0, import_jsx_runtime9.jsxs)("button", { type: "button", "aria-current": tab === key ? "page" : void 0, onClick: () => setTab(key), children: [
          /* @__PURE__ */ (0, import_jsx_runtime9.jsx)(TabIcon, { size: 17, strokeWidth: 1.8 }),
          label
        ] }, key))
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime9.jsxs)("main", { className: "qrs-settings-content", children: [
        !settings && /* @__PURE__ */ (0, import_jsx_runtime9.jsx)("p", { role: "status", children: message || "\u6B63\u5728\u52A0\u8F7D\u8BBE\u7F6E\u2026" }),
        settings && tab === "reading" && /* @__PURE__ */ (0, import_jsx_runtime9.jsxs)("section", { "aria-label": "\u9605\u8BFB\u8BBE\u7F6E", children: [
          /* @__PURE__ */ (0, import_jsx_runtime9.jsxs)("div", { className: "qrs-settings-intro", children: [
            /* @__PURE__ */ (0, import_jsx_runtime9.jsx)("h2", { children: "\u9605\u8BFB\u4F53\u9A8C" }),
            /* @__PURE__ */ (0, import_jsx_runtime9.jsx)("p", { children: "\u8BA9\u6587\u7AE0\u4EE5\u4F60\u559C\u6B22\u7684\u8282\u594F\u548C\u6837\u5F0F\u5448\u73B0\u3002" })
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime9.jsxs)("div", { className: "qrs-settings-card qrs-settings-reading-card", children: [
            /* @__PURE__ */ (0, import_jsx_runtime9.jsxs)("div", { className: "qrs-settings-card-head", children: [
              /* @__PURE__ */ (0, import_jsx_runtime9.jsx)("h3", { children: "\u6587\u7AE0\u5916\u89C2" }),
              /* @__PURE__ */ (0, import_jsx_runtime9.jsx)("p", { children: "\u5B57\u4F53\u3001\u7248\u5FC3\u4E0E\u989C\u8272\u53EA\u5F71\u54CD\u9605\u8BFB\u89C6\u56FE\uFF1B\u5217\u8868\u5BC6\u5EA6\u63A7\u5236\u8BA2\u9605\u6E90\u680F\u548C\u6587\u7AE0\u5217\u8868\u3002" })
            ] }),
            /* @__PURE__ */ (0, import_jsx_runtime9.jsx)(ReadingControls, { settings, onChange: change, variant: "page" })
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime9.jsxs)("div", { className: "qrs-settings-card qrs-settings-toggle-row", children: [
            /* @__PURE__ */ (0, import_jsx_runtime9.jsxs)("div", { children: [
              /* @__PURE__ */ (0, import_jsx_runtime9.jsx)("h3", { children: "AI \u8865\u5168\u9605\u8BFB\u7248\u672C" }),
              /* @__PURE__ */ (0, import_jsx_runtime9.jsx)("p", { children: "\u6587\u7AE0\u7F3A\u5C11\u8BD1\u6587\u6216 AI \u89E3\u8BFB\u65F6\uFF0C\u7528 Harness \u5F53\u524D\u6A21\u578B\u8865\u5168\uFF1B\u89E3\u8BFB\u7248\u4F1A\u628A\u539F\u6587\u91CD\u65B0\u8BB2\u6210\u66F4\u901A\u4FD7\u6613\u61C2\u7684\u4E2D\u6587\uFF0C\u5E2E\u52A9\u8BFB\u8005\u771F\u6B63\u8BFB\u61C2\u3002" })
            ] }),
            /* @__PURE__ */ (0, import_jsx_runtime9.jsxs)("label", { className: "qrs-switch", children: [
              /* @__PURE__ */ (0, import_jsx_runtime9.jsx)("input", { type: "checkbox", "aria-label": "AI \u8865\u5168\u9605\u8BFB\u7248\u672C", checked: settings.aiAssist !== false, onChange: (event) => change({ aiAssist: event.target.checked }) }),
              /* @__PURE__ */ (0, import_jsx_runtime9.jsx)("span", { "aria-hidden": "true" })
            ] })
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime9.jsx)("p", { className: "qrs-settings-hint", children: "AI \u4F34\u8BFB\u4F7F\u7528 Harness \u7684\u539F\u751F\u5BF9\u8BDD\u4E0E\u9ED8\u8BA4\u5DE5\u4F5C\u533A\u3002\u6A21\u578B\u53EF\u5728\u53F3\u4FA7\u5BF9\u8BDD\u6846\u4E2D\u5207\u6362\u3002" })
        ] }),
        settings && tab === "sources" && /* @__PURE__ */ (0, import_jsx_runtime9.jsxs)("section", { "aria-label": "\u8BA2\u9605\u8BBE\u7F6E", children: [
          /* @__PURE__ */ (0, import_jsx_runtime9.jsxs)("div", { className: "qrs-settings-intro", children: [
            /* @__PURE__ */ (0, import_jsx_runtime9.jsx)("h2", { children: "\u8BA2\u9605\u7BA1\u7406" }),
            /* @__PURE__ */ (0, import_jsx_runtime9.jsx)("p", { children: "\u6574\u7406\u4E2A\u4EBA\u8BA2\u9605\u6E90\uFF0C\u6216\u8FC1\u79FB\u73B0\u6709 OPML \u6E05\u5355\u3002" })
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime9.jsxs)("div", { className: "qrs-settings-card qrs-settings-sources-card", children: [
            /* @__PURE__ */ (0, import_jsx_runtime9.jsxs)("div", { className: "qrs-settings-card-head qrs-settings-source-head", children: [
              /* @__PURE__ */ (0, import_jsx_runtime9.jsxs)("div", { children: [
                /* @__PURE__ */ (0, import_jsx_runtime9.jsx)("h3", { children: "\u6211\u7684\u8BA2\u9605" }),
                /* @__PURE__ */ (0, import_jsx_runtime9.jsxs)("p", { children: [
                  subscriptions.length,
                  " \u4E2A\u8BA2\u9605\u6E90"
                ] })
              ] }),
              /* @__PURE__ */ (0, import_jsx_runtime9.jsxs)("div", { className: "qrs-settings-source-actions", children: [
                /* @__PURE__ */ (0, import_jsx_runtime9.jsxs)("button", { type: "button", onClick: () => setShowImport((current) => !current), "aria-expanded": showImport, children: [
                  /* @__PURE__ */ (0, import_jsx_runtime9.jsx)(Upload, { size: 15 }),
                  "\u5BFC\u5165 OPML"
                ] }),
                /* @__PURE__ */ (0, import_jsx_runtime9.jsxs)("button", { type: "button", onClick: () => void exportOpml(), children: [
                  /* @__PURE__ */ (0, import_jsx_runtime9.jsx)(Download, { size: 15 }),
                  "\u5BFC\u51FA"
                ] })
              ] })
            ] }),
            showImport && /* @__PURE__ */ (0, import_jsx_runtime9.jsx)("div", { className: "qrs-settings-import", children: /* @__PURE__ */ (0, import_jsx_runtime9.jsx)(OpmlImport, { api, onDone: async () => {
              await reloadSubscriptions();
              setShowImport(false);
            } }) }),
            /* @__PURE__ */ (0, import_jsx_runtime9.jsx)(SubscriptionManager, { api, subscriptions, onChange: setSubscriptions, notify: (text, isError) => {
              setMessage(text);
              if (isError) notify(text, true);
            } })
          ] }),
          settings && /* @__PURE__ */ (0, import_jsx_runtime9.jsxs)("div", { className: "qrs-settings-card qrs-feed-network-card", children: [
            /* @__PURE__ */ (0, import_jsx_runtime9.jsxs)("div", { className: "qrs-settings-card-head", children: [
              /* @__PURE__ */ (0, import_jsx_runtime9.jsx)("h3", { children: "\u8BA2\u9605\u66F4\u65B0\u7F51\u7EDC" }),
              /* @__PURE__ */ (0, import_jsx_runtime9.jsx)("p", { children: "\u53EA\u63A7\u5236 RSS \u8BA2\u9605\u65B0\u589E\u3001\u5237\u65B0\u548C\u8FDC\u7A0B OPML \u83B7\u53D6\uFF0C\u4E0D\u6539\u53D8 AI \u6216\u5176\u4ED6\u63D2\u4EF6\u7684\u7F51\u7EDC\u3002" })
            ] }),
            /* @__PURE__ */ (0, import_jsx_runtime9.jsxs)("div", { className: "qrs-feed-proxy-fields", children: [
              /* @__PURE__ */ (0, import_jsx_runtime9.jsx)("label", { htmlFor: "qrs-feed-proxy-mode", children: "\u8BA2\u9605\u62C9\u53D6\u4EE3\u7406" }),
              /* @__PURE__ */ (0, import_jsx_runtime9.jsx)(
                "select",
                {
                  id: "qrs-feed-proxy-mode",
                  "aria-label": "\u8BA2\u9605\u62C9\u53D6\u4EE3\u7406",
                  value: settings.feedProxyMode ?? "inherit",
                  onChange: (event) => change({ feedProxyMode: event.target.value }),
                  children: [
                    ["inherit", "\u8DDF\u968F DSH\uFF08\u9ED8\u8BA4\uFF09"],
                    ["direct", "\u4E0D\u4F7F\u7528\u4EE3\u7406\uFF08\u76F4\u8FDE\uFF09"],
                    ["custom", "\u81EA\u5B9A\u4E49 HTTP \u4EE3\u7406"],
                    ["system", "\u4F7F\u7528\u7CFB\u7EDF\u4EE3\u7406\uFF08Windows\uFF09"]
                  ].filter(([value]) => FEED_PROXY_MODES.includes(value)).map(([value, label]) => /* @__PURE__ */ (0, import_jsx_runtime9.jsx)("option", { value, children: label }, value))
                }
              ),
              settings.feedProxyMode === "custom" && /* @__PURE__ */ (0, import_jsx_runtime9.jsxs)("div", { className: "qrs-feed-proxy-url", children: [
                /* @__PURE__ */ (0, import_jsx_runtime9.jsx)("label", { htmlFor: "qrs-feed-proxy-url", children: "\u4EE3\u7406\u5730\u5740" }),
                /* @__PURE__ */ (0, import_jsx_runtime9.jsx)(
                  "input",
                  {
                    id: "qrs-feed-proxy-url",
                    type: "url",
                    "aria-label": "\u8BA2\u9605\u4EE3\u7406\u5730\u5740",
                    placeholder: "http://127.0.0.1:7897",
                    value: settings.feedProxyUrl ?? "",
                    onChange: (event) => change({ feedProxyUrl: event.target.value }),
                    spellCheck: "false"
                  }
                )
              ] }),
              /* @__PURE__ */ (0, import_jsx_runtime9.jsxs)("p", { className: "qrs-settings-hint qrs-feed-proxy-hint", children: [
                settings.feedProxyMode === "custom" ? "\u4EC5\u652F\u6301 HTTP/HTTPS \u4EE3\u7406\u5730\u5740\uFF0C\u4E0D\u63A5\u53D7\u7528\u6237\u540D\u6216\u5BC6\u7801\u3002\u9700\u8981\u8D70\u672C\u673A\u4EE3\u7406\u5DE5\u5177\u65F6\uFF0C\u586B\u5199\u5B83\u63D0\u4F9B\u7684 HTTP \u7AEF\u53E3\u3002" : settings.feedProxyMode === "direct" ? "RSS \u540E\u53F0\u8BF7\u6C42\u5C06\u76F4\u63A5\u8FDE\u63A5\uFF0C\u5373\u4F7F DSH \u542F\u52A8\u4E86\u73AF\u5883\u4EE3\u7406\u4E5F\u4E0D\u4F7F\u7528\u3002" : settings.feedProxyMode === "system" ? "\u8BFB\u53D6 Windows \u5F53\u524D\u7528\u6237\u7684\u624B\u52A8\u7CFB\u7EDF\u4EE3\u7406\uFF0C\u5E76\u6309\u7CFB\u7EDF\u4EE3\u7406\u7ED5\u8FC7\u5217\u8868\u8F6C\u53D1 RSS \u62C9\u53D6\u3002\u7CFB\u7EDF\u4EE3\u7406\u5173\u95ED\u65F6\u76F4\u8FDE\uFF1BPAC \u81EA\u52A8\u914D\u7F6E\u6216 SOCKS \u6682\u4E0D\u652F\u6301\uFF0C\u4F1A\u660E\u786E\u63D0\u793A\u3002" : "\u6CBF\u7528 DSH \u7684\u542F\u52A8\u73AF\u5883\u6216 ~/.dsh/.env \u4E2D\u7684\u4EE3\u7406\u8BBE\u7F6E\uFF1B\u6CA1\u6709\u914D\u7F6E\u65F6\u76F4\u8FDE\u3002DSH \u4E0D\u4F1A\u81EA\u52A8\u8BFB\u53D6\u7CFB\u7EDF\u6216\u6D4F\u89C8\u5668\u4EE3\u7406\u3002",
                "\u6B63\u6587\u56FE\u7247\u548C\u56FE\u6807\u4ECD\u7531\u6D4F\u89C8\u5668\u7F51\u7EDC\u52A0\u8F7D\u3002"
              ] })
            ] })
          ] }),
          settings && /* @__PURE__ */ (0, import_jsx_runtime9.jsxs)("div", { className: "qrs-settings-card qrs-refresh-card", children: [
            /* @__PURE__ */ (0, import_jsx_runtime9.jsxs)("div", { className: "qrs-settings-card-head qrs-settings-toggle-row", children: [
              /* @__PURE__ */ (0, import_jsx_runtime9.jsxs)("div", { children: [
                /* @__PURE__ */ (0, import_jsx_runtime9.jsx)("h3", { children: "\u540E\u53F0\u81EA\u52A8\u5237\u65B0" }),
                /* @__PURE__ */ (0, import_jsx_runtime9.jsx)("p", { children: "DSH \u8FD0\u884C\u671F\u95F4\u7531 Host \u5B9A\u65F6\u68C0\u67E5\u8BA2\u9605\u6E90\u5E76\u62C9\u53D6\u65B0\u6587\u7AE0\uFF1B\u5173\u95ED\u540E\u53EA\u5728\u624B\u52A8\u5237\u65B0\u6216\u6253\u5F00\u9605\u8BFB\u5668\u65F6\u66F4\u65B0\u3002" })
              ] }),
              /* @__PURE__ */ (0, import_jsx_runtime9.jsxs)("label", { className: "qrs-switch", children: [
                /* @__PURE__ */ (0, import_jsx_runtime9.jsx)("input", { type: "checkbox", "aria-label": "\u540E\u53F0\u81EA\u52A8\u5237\u65B0", checked: settings.backgroundRefresh !== false, onChange: (event) => change({ backgroundRefresh: event.target.checked }) }),
                /* @__PURE__ */ (0, import_jsx_runtime9.jsx)("span", { "aria-hidden": "true" })
              ] })
            ] }),
            /* @__PURE__ */ (0, import_jsx_runtime9.jsxs)("div", { className: "qrs-feed-proxy-fields qrs-refresh-fields", children: [
              /* @__PURE__ */ (0, import_jsx_runtime9.jsx)("label", { htmlFor: "qrs-refresh-interval", children: "\u68C0\u67E5\u95F4\u9694" }),
              /* @__PURE__ */ (0, import_jsx_runtime9.jsx)(
                "select",
                {
                  id: "qrs-refresh-interval",
                  "aria-label": "\u540E\u53F0\u5237\u65B0\u95F4\u9694",
                  disabled: settings.backgroundRefresh === false,
                  value: settings.refreshIntervalMinutes ?? 30,
                  onChange: (event) => change({ refreshIntervalMinutes: Number(event.target.value) }),
                  children: REFRESH_INTERVAL_OPTIONS.map(([value, label]) => /* @__PURE__ */ (0, import_jsx_runtime9.jsx)("option", { value, children: label }, value))
                }
              ),
              /* @__PURE__ */ (0, import_jsx_runtime9.jsxs)("p", { className: "qrs-settings-hint qrs-feed-proxy-hint", children: [
                "\u6BCF\u4E2A\u8BA2\u9605\u6E90\u6309\u6B64\u95F4\u9694\u5230\u671F\u540E\u624D\u4F1A\u88AB\u62C9\u53D6\uFF1B\u5931\u8D25\u7684\u6E90\u4F1A\u81EA\u52A8\u9000\u907F\uFF08\u95F4\u9694\u9010\u6B21\u7FFB\u500D\uFF0C\u6700\u591A 8 \u500D\uFF09\uFF0C\u652F\u6301 ETag / Last-Modified \u7684\u6E90\u547D\u4E2D 304 \u65F6\u4E0D\u91CD\u65B0\u89E3\u6790\u3002",
                settings.backgroundRefresh === false ? " \u540E\u53F0\u81EA\u52A8\u5237\u65B0\u5DF2\u5173\u95ED\u3002" : ""
              ] })
            ] })
          ] })
        ] }),
        settings && tab === "notes" && /* @__PURE__ */ (0, import_jsx_runtime9.jsxs)("section", { "aria-label": "\u7B14\u8BB0\u8BBE\u7F6E", children: [
          /* @__PURE__ */ (0, import_jsx_runtime9.jsxs)("div", { className: "qrs-settings-intro", children: [
            /* @__PURE__ */ (0, import_jsx_runtime9.jsx)("h2", { children: "\u4FDD\u5B58\u5230\u7B14\u8BB0" }),
            /* @__PURE__ */ (0, import_jsx_runtime9.jsx)("p", { children: "\u5728\u6587\u7AE0\u9875\u4E3B\u52A8\u70B9\u4E00\u6B21\uFF0C\u4FDD\u5B58\u5230\u672C\u673A Markdown \u76EE\u5F55\u6216 flomo\uFF1B\u6536\u85CF\u4E0D\u4F1A\u81EA\u52A8\u53D1\u9001\u3002" })
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime9.jsxs)("div", { className: "qrs-settings-card qrs-note-card", children: [
            /* @__PURE__ */ (0, import_jsx_runtime9.jsxs)("div", { className: "qrs-note-head", children: [
              /* @__PURE__ */ (0, import_jsx_runtime9.jsxs)("div", { className: "qrs-settings-card-head", children: [
                /* @__PURE__ */ (0, import_jsx_runtime9.jsx)("h3", { children: "Markdown \u7B14\u8BB0\uFF08Obsidian \u7B49\uFF09" }),
                /* @__PURE__ */ (0, import_jsx_runtime9.jsx)("p", { children: "\u628A\u5B8C\u6574\u6587\u7AE0\u5199\u6210 Markdown \u6587\u4EF6\uFF0C\u53EF\u76F4\u63A5\u4FDD\u5B58\u8FDB Obsidian \u5E93\u3002" })
              ] }),
              /* @__PURE__ */ (0, import_jsx_runtime9.jsx)("span", { className: `qrs-note-state${noteSettings.markdownFolder ? " is-set" : ""}`, children: noteSettings.markdownFolder ? "\u5DF2\u914D\u7F6E" : "\u672A\u914D\u7F6E" })
            ] }),
            /* @__PURE__ */ (0, import_jsx_runtime9.jsxs)("div", { className: "qrs-note-field", children: [
              /* @__PURE__ */ (0, import_jsx_runtime9.jsx)("label", { htmlFor: "qrs-note-folder", children: "\u5E93\u5185\u76EE\u5F55\uFF08DSH \u4E3B\u673A\u7EDD\u5BF9\u8DEF\u5F84\uFF09" }),
              /* @__PURE__ */ (0, import_jsx_runtime9.jsxs)("div", { className: "qrs-note-row", children: [
                /* @__PURE__ */ (0, import_jsx_runtime9.jsx)(
                  "input",
                  {
                    id: "qrs-note-folder",
                    type: "text",
                    "aria-label": "Markdown \u7B14\u8BB0\u76EE\u5F55",
                    placeholder: "D:\\Notes\\\u6211\u7684\u5E93\\RSS",
                    value: noteDraft.markdownFolder,
                    spellCheck: "false",
                    onChange: (event) => setNoteDraft((previous) => ({ ...previous, markdownFolder: event.target.value }))
                  }
                ),
                /* @__PURE__ */ (0, import_jsx_runtime9.jsx)("button", { type: "button", disabled: checkingFolder || noteSaving, onClick: () => void checkNoteFolder(), children: checkingFolder ? "\u68C0\u67E5\u4E2D\u2026" : "\u68C0\u67E5\u76EE\u5F55" }),
                noteSettings.markdownFolder && /* @__PURE__ */ (0, import_jsx_runtime9.jsx)("button", { type: "button", className: "qrs-note-clear", disabled: noteSaving, onClick: () => void clearNoteSetting({ markdownFolder: "" }, "\u5DF2\u6E05\u9664 Markdown \u7B14\u8BB0\u76EE\u5F55"), children: "\u6E05\u9664" })
              ] })
            ] }),
            /* @__PURE__ */ (0, import_jsx_runtime9.jsx)("p", { className: "qrs-settings-hint", children: "\u76EE\u5F55\u5FC5\u987B\u5DF2\u7ECF\u5B58\u5728\uFF0C\u4E0D\u4F1A\u81EA\u52A8\u521B\u5EFA\u3002\u9996\u7248\u4E0D\u4F1A\u5F39\u51FA\u6587\u4EF6\u5939\u9009\u62E9\u5668\uFF0C\u8BF7\u586B\u5199 Obsidian \u5E93\u5185\u7684\u7EDD\u5BF9\u8DEF\u5F84\uFF1BDSH \u4E3B\u673A\u9700\u8981\u80FD\u8BBF\u95EE\u5B83\u3002" })
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime9.jsxs)("div", { className: "qrs-settings-card qrs-note-card", children: [
            /* @__PURE__ */ (0, import_jsx_runtime9.jsxs)("div", { className: "qrs-note-head", children: [
              /* @__PURE__ */ (0, import_jsx_runtime9.jsxs)("div", { className: "qrs-settings-card-head", children: [
                /* @__PURE__ */ (0, import_jsx_runtime9.jsx)("h3", { children: "flomo" }),
                /* @__PURE__ */ (0, import_jsx_runtime9.jsx)("p", { children: "\u5411 flomo \u53D1\u9001\u6807\u9898\u3001\u6765\u6E90\u3001\u539F\u6587\u94FE\u63A5\u548C\u5F53\u524D\u9605\u8BFB\u7248\u672C\u7684\u77ED\u6458\u5F55\u3002" })
              ] }),
              /* @__PURE__ */ (0, import_jsx_runtime9.jsx)("span", { className: `qrs-note-state${noteSettings.flomo?.configured ? " is-set" : ""}`, children: noteSettings.flomo?.configured ? "\u5DF2\u914D\u7F6E" : "\u672A\u914D\u7F6E" })
            ] }),
            /* @__PURE__ */ (0, import_jsx_runtime9.jsxs)("div", { className: "qrs-note-field", children: [
              /* @__PURE__ */ (0, import_jsx_runtime9.jsx)("label", { htmlFor: "qrs-note-flomo", children: "Incoming Webhook \u5199\u5165\u5730\u5740" }),
              /* @__PURE__ */ (0, import_jsx_runtime9.jsxs)("div", { className: "qrs-note-row", children: [
                /* @__PURE__ */ (0, import_jsx_runtime9.jsx)(
                  "input",
                  {
                    id: "qrs-note-flomo",
                    type: "password",
                    "aria-label": "flomo \u5199\u5165\u5730\u5740",
                    autoComplete: "off",
                    spellCheck: "false",
                    placeholder: noteSettings.flomo?.configured ? "\u5DF2\u914D\u7F6E\uFF1B\u7C98\u8D34\u65B0\u5730\u5740\u53EF\u66FF\u6362" : "https://flomoapp.com/iwh/\u2026",
                    value: noteDraft.flomoUrl,
                    onChange: (event) => setNoteDraft((previous) => ({ ...previous, flomoUrl: event.target.value }))
                  }
                ),
                noteSettings.flomo?.configured && /* @__PURE__ */ (0, import_jsx_runtime9.jsx)("button", { type: "button", className: "qrs-note-clear", disabled: noteSaving, onClick: () => void clearNoteSetting({ flomoUrl: null }, "\u5DF2\u6E05\u9664 flomo \u914D\u7F6E"), children: "\u6E05\u9664\u914D\u7F6E" })
              ] })
            ] }),
            /* @__PURE__ */ (0, import_jsx_runtime9.jsxs)("p", { className: "qrs-settings-hint", children: [
              "\u5199\u5165\u5730\u5740\u662F\u51ED\u636E\uFF0C\u4FDD\u5B58\u540E\u4E0D\u518D\u663E\u793A\u3002\u4EC5 Pro / Max \u4F1A\u5458\u53EF\u7528\uFF0C\u5355\u6761\u6700\u591A 64,000 \u5B57\u8282\u3001\u6BCF\u65E5\u6700\u591A 100 \u6761\uFF1B\u53D1\u9001\u65F6\u5185\u5BB9\u4F1A\u4EA4\u7ED9 flomo\u3002 ",
              /* @__PURE__ */ (0, import_jsx_runtime9.jsx)("a", { href: "https://help.flomoapp.com/advance/api.html", target: "_blank", rel: "noopener noreferrer", children: "\u5982\u4F55\u83B7\u53D6\u5199\u5165\u5730\u5740" })
            ] })
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime9.jsx)("p", { className: "qrs-settings-hint", children: "\u201C\u590D\u5236 Markdown\u201D\u59CB\u7EC8\u53EF\u7528\uFF0C\u4E0D\u9700\u8981\u914D\u7F6E\uFF0C\u9002\u5408\u7C98\u8D34\u5230\u5176\u4ED6\u7B14\u8BB0\u5E94\u7528\u3002\u6240\u6709\u76EE\u6807\u53EA\u5728\u6587\u7AE0\u9875\u624B\u52A8\u89E6\u53D1\uFF0C\u4FDD\u5B58\u4E0D\u4F1A\u8C03\u7528 AI \u751F\u6210\u7248\u672C\u3002" })
        ] }),
        tab === "prompts" && /* @__PURE__ */ (0, import_jsx_runtime9.jsxs)("section", { "aria-label": "\u5FEB\u6377\u63D0\u793A\u8BCD\u8BBE\u7F6E", children: [
          /* @__PURE__ */ (0, import_jsx_runtime9.jsxs)("div", { className: "qrs-settings-intro", children: [
            /* @__PURE__ */ (0, import_jsx_runtime9.jsx)("h2", { children: "\u5FEB\u6377\u63D0\u793A\u8BCD" }),
            /* @__PURE__ */ (0, import_jsx_runtime9.jsx)("p", { children: "\u628A\u5E38\u7528\u7684\u9605\u8BFB\u63D0\u95EE\u653E\u5728\u624B\u8FB9\u3002" })
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime9.jsx)("div", { className: "qrs-settings-card", children: /* @__PURE__ */ (0, import_jsx_runtime9.jsx)(PromptManager, { notify: setMessage, startAdding: startAddingPrompt }) })
        ] }),
        tab === "about" && /* @__PURE__ */ (0, import_jsx_runtime9.jsxs)("section", { "aria-label": "\u5173\u4E8E DSH RSS Reader", children: [
          /* @__PURE__ */ (0, import_jsx_runtime9.jsxs)("div", { className: "qrs-settings-intro", children: [
            /* @__PURE__ */ (0, import_jsx_runtime9.jsx)("h2", { children: "\u5173\u4E8E DSH RSS Reader" }),
            /* @__PURE__ */ (0, import_jsx_runtime9.jsx)("p", { children: "\u4E3A DeepSeek Harness \u6253\u9020\u7684\u5B89\u9759\u9605\u8BFB\u7A7A\u95F4\u3002" })
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime9.jsxs)("div", { className: "qrs-settings-card qrs-settings-about-card", children: [
            /* @__PURE__ */ (0, import_jsx_runtime9.jsxs)("div", { className: "qrs-settings-about-brand", children: [
              /* @__PURE__ */ (0, import_jsx_runtime9.jsx)("span", { children: "R" }),
              /* @__PURE__ */ (0, import_jsx_runtime9.jsxs)("div", { children: [
                /* @__PURE__ */ (0, import_jsx_runtime9.jsx)("h3", { children: "DSH RSS Reader" }),
                /* @__PURE__ */ (0, import_jsx_runtime9.jsxs)("p", { children: [
                  "\u7248\u672C ",
                  package_default.version,
                  " \xB7 GPL-3.0-only"
                ] })
              ] })
            ] }),
            /* @__PURE__ */ (0, import_jsx_runtime9.jsx)("p", { children: "\u9605\u8BFB\u81EA\u5DF1\u7684 RSS / Atom \u8BA2\u9605\uFF0C\u5E76\u7528 Harness \u539F\u751F AI \u5BF9\u8BDD\u4F34\u8BFB\u3002\u9605\u8BFB\u6570\u636E\u4FDD\u5B58\u5728\u672C\u673A Harness \u76EE\u5F55\u3002" })
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime9.jsxs)("div", { className: "qrs-settings-card", children: [
            /* @__PURE__ */ (0, import_jsx_runtime9.jsx)("div", { className: "qrs-settings-card-head", children: /* @__PURE__ */ (0, import_jsx_runtime9.jsx)("h3", { children: "\u5F00\u6E90\u8BB8\u53EF" }) }),
            /* @__PURE__ */ (0, import_jsx_runtime9.jsx)("p", { children: "DSH RSS Reader \u4EE5 GPL-3.0-only \u53D1\u5E03\uFF0C\u57FA\u4E8E\u4E0A\u6E38\u5F00\u6E90\u9879\u76EE\u4FEE\u6539\u3002\u5B8C\u6574\u7684\u8BB8\u53EF\u6587\u672C\u4E0E\u4FEE\u6539\u58F0\u660E\u89C1\u9879\u76EE\u4ED3\u5E93\u4E2D\u7684 LICENSE \u4E0E NOTICE\u3002" })
          ] })
        ] })
      ] })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime9.jsxs)("footer", { className: "qrs-settings-footer", children: [
      /* @__PURE__ */ (0, import_jsx_runtime9.jsx)("span", { role: "status", children: message }),
      tab === "notes" ? /* @__PURE__ */ (0, import_jsx_runtime9.jsx)("button", { type: "button", disabled: noteSaving || !settings, onClick: () => void saveNotes(), children: noteSaving ? "\u4FDD\u5B58\u4E2D\u2026" : "\u4FDD\u5B58\u8BBE\u7F6E" }) : tab === "reading" || tab === "sources" ? /* @__PURE__ */ (0, import_jsx_runtime9.jsx)("button", { type: "button", disabled: !settings || saving, onClick: () => void save(), children: saving ? "\u4FDD\u5B58\u4E2D\u2026" : "\u4FDD\u5B58\u8BBE\u7F6E" }) : null
    ] })
  ] }) });
}

// src/client/reading-version.js
var ORDER = ["original", "translation", "rewrite"];
function resolveReadingVersion(preferred, article) {
  const readable = (kind) => kind === "original" ? Boolean(article?.html?.trim()) : article?.versions?.[kind]?.available === true && Boolean(article.versions[kind].markdown?.trim());
  const candidates = [preferred, ...ORDER.filter((kind) => kind !== preferred && kind !== "original"), "original"];
  return candidates.find((kind) => ORDER.includes(kind) && readable(kind)) ?? "original";
}

// src/client/Discover.jsx
var import_react11 = require("react");

// src/data/recommended-feeds.json
var recommended_feeds_default = {
  title: "\u7CBE\u9009\u63A8\u8350\u6E90",
  curatedAt: "2026-12-29",
  verifiedAt: "2026-12-29",
  cutoff: "2026-09-29",
  note: "40 \u4E2A\u77E5\u540D\u5A92\u4F53\u4E0E\u673A\u6784\u7684\u5B98\u65B9 RSS/Atom \u6E90\uFF1B2026-12-29 \u5B9E\u6D4B\uFF0C\u6700\u65B0\u6587\u7AE0\u5747\u5728\u8FD1 3 \u4E2A\u6708\u5185\u3002",
  items: [
    {
      id: "rec-01",
      name: "\u5C11\u6570\u6D3E",
      url: "https://sspai.com/feed",
      site: "https://sspai.com",
      category: "\u4E2D\u6587\u79D1\u6280",
      tags: [
        "\u79D1\u6280",
        "\u6570\u5B57\u751F\u6D3B"
      ]
    },
    {
      id: "rec-02",
      name: "\u7231\u8303\u513F",
      url: "https://www.ifanr.com/feed",
      site: "https://www.ifanr.com",
      category: "\u4E2D\u6587\u79D1\u6280",
      tags: [
        "\u79D1\u6280"
      ]
    },
    {
      id: "rec-03",
      name: "\u864E\u55C5",
      url: "https://www.huxiu.com/rss/0.xml",
      site: "https://www.huxiu.com",
      category: "\u4E2D\u6587\u79D1\u6280",
      tags: [
        "\u79D1\u6280",
        "\u5546\u4E1A"
      ]
    },
    {
      id: "rec-04",
      name: "\u91CF\u5B50\u4F4D",
      url: "https://www.qbitai.com/feed",
      site: "https://www.qbitai.com",
      category: "\u4E2D\u6587\u79D1\u6280",
      tags: [
        "AI"
      ]
    },
    {
      id: "rec-05",
      name: "InfoQ \u4E2D\u6587",
      url: "https://www.infoq.cn/feed",
      site: "https://www.infoq.cn",
      category: "\u4E2D\u6587\u79D1\u6280",
      tags: [
        "\u5F00\u53D1"
      ]
    },
    {
      id: "rec-06",
      name: "Solidot",
      url: "https://www.solidot.org/index.rss",
      site: "https://www.solidot.org",
      category: "\u4E2D\u6587\u79D1\u6280",
      tags: [
        "\u79D1\u6280"
      ]
    },
    {
      id: "rec-07",
      name: "\u6708\u5149\u535A\u5BA2",
      url: "https://www.williamlong.info/feed/",
      site: "https://www.williamlong.info",
      category: "\u4E2D\u6587\u79D1\u6280",
      tags: [
        "\u79D1\u6280",
        "\u4E92\u8054\u7F51"
      ]
    },
    {
      id: "rec-08",
      name: "\u962E\u4E00\u5CF0\u7684\u7F51\u7EDC\u65E5\u5FD7",
      url: "https://www.ruanyifeng.com/blog/atom.xml",
      site: "https://www.ruanyifeng.com",
      category: "\u4E2D\u6587\u79D1\u6280",
      tags: [
        "\u5F00\u53D1"
      ]
    },
    {
      id: "rec-09",
      name: "\u5F20\u946B\u65ED-\u946B\u7A7A\u95F4-\u946B\u751F\u6D3B",
      url: "https://www.zhangxinxu.com/wordpress/feed/",
      site: "https://www.zhangxinxu.com",
      category: "\u4E2D\u6587\u79D1\u6280",
      tags: [
        "\u5F00\u53D1",
        "\u524D\u7AEF"
      ]
    },
    {
      id: "rec-10",
      name: "\u4E91\u98CE\u7684 BLOG",
      url: "https://blog.codingnow.com/atom.xml",
      site: "https://blog.codingnow.com",
      category: "\u4E2D\u6587\u79D1\u6280",
      tags: [
        "\u5F00\u53D1"
      ]
    },
    {
      id: "rec-11",
      name: "Phodal",
      url: "https://www.phodal.com/blog/feeds/rss/",
      site: "https://www.phodal.com",
      category: "\u4E2D\u6587\u79D1\u6280",
      tags: [
        "\u5F00\u53D1"
      ]
    },
    {
      id: "rec-12",
      name: "\u7F8E\u56E2\u6280\u672F\u56E2\u961F",
      url: "https://tech.meituan.com/feed/",
      site: "https://tech.meituan.com",
      category: "\u4E2D\u6587\u79D1\u6280",
      tags: [
        "\u5F00\u53D1"
      ]
    },
    {
      id: "rec-13",
      name: "Hacker News",
      url: "https://news.ycombinator.com/rss",
      site: "https://news.ycombinator.com",
      category: "\u82F1\u6587\u79D1\u6280",
      tags: [
        "\u79D1\u6280"
      ]
    },
    {
      id: "rec-14",
      name: "Ars Technica",
      url: "https://feeds.arstechnica.com/arstechnica/index",
      site: "https://feeds.arstechnica.com",
      category: "\u82F1\u6587\u79D1\u6280",
      tags: [
        "\u79D1\u6280"
      ]
    },
    {
      id: "rec-15",
      name: "The Verge",
      url: "https://www.theverge.com/rss/index.xml",
      site: "https://www.theverge.com",
      category: "\u82F1\u6587\u79D1\u6280",
      tags: [
        "\u79D1\u6280"
      ]
    },
    {
      id: "rec-16",
      name: "Wired",
      url: "https://www.wired.com/feed/rss",
      site: "https://www.wired.com",
      category: "\u82F1\u6587\u79D1\u6280",
      tags: [
        "\u79D1\u6280"
      ]
    },
    {
      id: "rec-17",
      name: "MIT Technology Review",
      url: "https://www.technologyreview.com/feed/",
      site: "https://www.technologyreview.com",
      category: "\u82F1\u6587\u79D1\u6280",
      tags: [
        "\u79D1\u6280",
        "AI"
      ]
    },
    {
      id: "rec-18",
      name: "IEEE Spectrum",
      url: "https://spectrum.ieee.org/feeds/feed.rss",
      site: "https://spectrum.ieee.org",
      category: "\u82F1\u6587\u79D1\u6280",
      tags: [
        "\u79D1\u6280"
      ]
    },
    {
      id: "rec-19",
      name: "TechCrunch",
      url: "https://techcrunch.com/feed/",
      site: "https://techcrunch.com",
      category: "\u82F1\u6587\u79D1\u6280",
      tags: [
        "\u79D1\u6280",
        "\u5546\u4E1A"
      ]
    },
    {
      id: "rec-20",
      name: "Stratechery",
      url: "https://stratechery.com/feed/",
      site: "https://stratechery.com",
      category: "\u82F1\u6587\u79D1\u6280",
      tags: [
        "\u79D1\u6280",
        "\u5546\u4E1A"
      ]
    },
    {
      id: "rec-21",
      name: "Daring Fireball",
      url: "https://daringfireball.net/feeds/main",
      site: "https://daringfireball.net",
      category: "\u82F1\u6587\u79D1\u6280",
      tags: [
        "\u79D1\u6280"
      ]
    },
    {
      id: "rec-22",
      name: "Simon Willison",
      url: "https://simonwillison.net/atom/everything/",
      site: "https://simonwillison.net",
      category: "\u82F1\u6587\u79D1\u6280",
      tags: [
        "\u5F00\u53D1",
        "AI"
      ]
    },
    {
      id: "rec-23",
      name: "Martin Fowler",
      url: "https://martinfowler.com/feed.atom",
      site: "https://martinfowler.com",
      category: "\u82F1\u6587\u79D1\u6280",
      tags: [
        "\u5F00\u53D1"
      ]
    },
    {
      id: "rec-24",
      name: "Coding Horror",
      url: "https://blog.codinghorror.com/rss/",
      site: "https://blog.codinghorror.com",
      category: "\u82F1\u6587\u79D1\u6280",
      tags: [
        "\u5F00\u53D1"
      ]
    },
    {
      id: "rec-25",
      name: "FT\u4E2D\u6587\u7F51",
      url: "https://www.ftchinese.com/rss/news",
      site: "https://www.ftchinese.com",
      category: "\u8D22\u7ECF",
      tags: [
        "\u8D22\u7ECF"
      ]
    },
    {
      id: "rec-26",
      name: "The Economist",
      url: "https://www.economist.com/finance-and-economics/rss.xml",
      site: "https://www.economist.com",
      category: "\u8D22\u7ECF",
      tags: [
        "\u8D22\u7ECF",
        "\u7ECF\u6D4E"
      ]
    },
    {
      id: "rec-27",
      name: "Federal Reserve",
      url: "https://www.federalreserve.gov/feeds/press_all.xml",
      site: "https://www.federalreserve.gov",
      category: "\u8D22\u7ECF",
      tags: [
        "\u7ECF\u6D4E",
        "\u592E\u884C"
      ]
    },
    {
      id: "rec-28",
      name: "ECB",
      url: "https://www.ecb.europa.eu/rss/press.html",
      site: "https://www.ecb.europa.eu",
      category: "\u8D22\u7ECF",
      tags: [
        "\u7ECF\u6D4E",
        "\u592E\u884C"
      ]
    },
    {
      id: "rec-29",
      name: "Liberty Street Economics",
      url: "https://libertystreeteconomics.newyorkfed.org/feed/",
      site: "https://libertystreeteconomics.newyorkfed.org",
      category: "\u8D22\u7ECF",
      tags: [
        "\u7ECF\u6D4E"
      ]
    },
    {
      id: "rec-30",
      name: "Marginal Revolution",
      url: "https://marginalrevolution.com/feed",
      site: "https://marginalrevolution.com",
      category: "\u8D22\u7ECF",
      tags: [
        "\u7ECF\u6D4E"
      ]
    },
    {
      id: "rec-31",
      name: "Calculated Risk",
      url: "https://calculatedrisk.substack.com/feed",
      site: "https://calculatedrisk.substack.com",
      category: "\u8D22\u7ECF",
      tags: [
        "\u7ECF\u6D4E",
        "\u623F\u5730\u4EA7"
      ]
    },
    {
      id: "rec-32",
      name: "\u7EBD\u7EA6\u65F6\u62A5\u4E2D\u6587\u7F51",
      url: "https://cn.nytimes.com/rss/",
      site: "https://cn.nytimes.com",
      category: "\u793E\u4F1A\u6587\u5316",
      tags: [
        "\u793E\u4F1A",
        "\u56FD\u9645"
      ]
    },
    {
      id: "rec-33",
      name: "BBC \u4E2D\u6587",
      url: "https://feeds.bbci.co.uk/zhongwen/simp/rss.xml",
      site: "https://feeds.bbci.co.uk",
      category: "\u793E\u4F1A\u6587\u5316",
      tags: [
        "\u793E\u4F1A",
        "\u56FD\u9645"
      ]
    },
    {
      id: "rec-34",
      name: "The Atlantic",
      url: "https://www.theatlantic.com/feed/all/",
      site: "https://www.theatlantic.com",
      category: "\u793E\u4F1A\u6587\u5316",
      tags: [
        "\u793E\u4F1A",
        "\u6587\u5316"
      ]
    },
    {
      id: "rec-35",
      name: "The New Yorker",
      url: "https://www.newyorker.com/feed/everything",
      site: "https://www.newyorker.com",
      category: "\u793E\u4F1A\u6587\u5316",
      tags: [
        "\u6587\u5316"
      ]
    },
    {
      id: "rec-36",
      name: "Aeon",
      url: "https://aeon.co/feed.rss",
      site: "https://aeon.co",
      category: "\u793E\u4F1A\u6587\u5316",
      tags: [
        "\u601D\u60F3",
        "\u6587\u5316"
      ]
    },
    {
      id: "rec-37",
      name: "Foreign Affairs",
      url: "https://www.foreignaffairs.com/rss.xml",
      site: "https://www.foreignaffairs.com",
      category: "\u793E\u4F1A\u6587\u5316",
      tags: [
        "\u56FD\u9645"
      ]
    },
    {
      id: "rec-38",
      name: "Our World in Data",
      url: "https://ourworldindata.org/atom.xml",
      site: "https://ourworldindata.org",
      category: "\u793E\u4F1A\u6587\u5316",
      tags: [
        "\u6570\u636E",
        "\u793E\u4F1A"
      ]
    },
    {
      id: "rec-39",
      name: "The Marginalian",
      url: "https://www.themarginalian.org/feed/",
      site: "https://www.themarginalian.org",
      category: "\u793E\u4F1A\u6587\u5316",
      tags: [
        "\u601D\u60F3",
        "\u6587\u5316"
      ]
    },
    {
      id: "rec-40",
      name: "\u7AEF\u4F20\u5A92",
      url: "https://theinitium.com/feed/",
      site: "https://theinitium.com",
      category: "\u793E\u4F1A\u6587\u5316",
      tags: [
        "\u793E\u4F1A",
        "\u56FD\u9645"
      ]
    }
  ]
};

// src/client/Discover.jsx
var import_jsx_runtime10 = require("react/jsx-runtime");
var catalog = recommended_feeds_default.items.map((entry) => ({ ...entry, category: entry.category ?? "\u7CBE\u9009\u63A8\u8350" }));
var topics = [...new Set(recommended_feeds_default.items.flatMap((entry) => entry.tags ?? []))].sort();
function feedHost(url) {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}
function Discover({ api, onClose, onAdded, onRead }) {
  const [query, setQuery] = (0, import_react11.useState)("");
  const [topic, setTopic] = (0, import_react11.useState)("");
  const [limit, setLimit] = (0, import_react11.useState)(40);
  const [subscribed, setSubscribed] = (0, import_react11.useState)([]);
  const [busy, setBusy] = (0, import_react11.useState)("");
  const [message, setMessage] = (0, import_react11.useState)("");
  const [url, setUrl] = (0, import_react11.useState)("");
  (0, import_react11.useEffect)(() => setLimit(40), [query, topic]);
  (0, import_react11.useEffect)(() => {
    void api.listSubscriptions().then((result) => setSubscribed(result.subscriptions)).catch((error) => setMessage(error.message));
  }, [api]);
  (0, import_react11.useEffect)(() => {
    const closeOnEscape = (event) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [onClose]);
  const visible = (0, import_react11.useMemo)(() => {
    const needle = query.trim().toLocaleLowerCase();
    return catalog.filter((entry) => (!topic || entry.tags?.includes(topic)) && `${entry.name} ${entry.url} ${(entry.tags ?? []).join(" ")}`.toLocaleLowerCase().includes(needle));
  }, [query, topic]);
  const add = async (entry) => {
    setBusy(entry.url);
    setMessage("");
    try {
      const result = await api.addSubscription({ name: entry.name, url: entry.url, group: entry.category });
      setSubscribed((current) => [...current, result]);
      setMessage(result.lastError ? `\u5DF2\u6DFB\u52A0\uFF0C\u9996\u6B21\u83B7\u53D6\u5931\u8D25\uFF1A${result.lastError}` : `\u5DF2\u8BA2\u9605 ${entry.name}`);
      await onAdded();
    } catch (error) {
      setMessage(error?.message ?? String(error));
    } finally {
      setBusy("");
    }
  };
  const addUrl = async (event) => {
    event.preventDefault();
    const value = url.trim();
    if (!/^https?:\/\//i.test(value)) {
      setMessage("\u8BF7\u8F93\u5165 http(s) \u5F00\u5934\u7684 RSS / Atom \u5730\u5740");
      return;
    }
    setBusy(value);
    setMessage("");
    try {
      const result = await api.addSubscription({ url: value });
      setSubscribed((current) => [...current, result]);
      setUrl("");
      setMessage(result.lastError ? `\u5DF2\u6DFB\u52A0\uFF0C\u9996\u6B21\u83B7\u53D6\u5931\u8D25\uFF1A${result.lastError}` : `\u5DF2\u8BA2\u9605 ${result.name}`);
      await onAdded();
    } catch (error) {
      setMessage(error?.message ?? String(error));
    } finally {
      setBusy("");
    }
  };
  return /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("div", { className: "qmrss-dialog-backdrop", onMouseDown: (event) => {
    if (event.target === event.currentTarget) onClose();
  }, children: /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("div", { className: "qmrss-dialog qrs-discover", role: "dialog", "aria-modal": "true", "aria-label": "\u63A2\u7D22\u8BA2\u9605", children: [
    /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("header", { className: "qrs-discover-head", children: [
      /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("div", { children: [
        /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("h3", { children: "\u63A2\u7D22\u8BA2\u9605" }),
        /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("p", { children: "\u4ECE\u7CBE\u9009\u7684\u77E5\u540D\u5A92\u4F53\u3001\u673A\u6784\u4E0E\u6280\u672F\u535A\u5BA2\u4E2D\u53D1\u73B0\u5185\u5BB9\uFF0C\u6216\u76F4\u63A5\u8F93\u5165 RSS \u5730\u5740\u3002" })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("button", { type: "button", className: "qrs-icon", "aria-label": "\u5173\u95ED\u63A2\u7D22", title: "\u5173\u95ED", onClick: onClose, children: /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(Icon2, { name: "x" }) })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("div", { className: "qrs-discover-filters", children: [
      /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("form", { onSubmit: addUrl, style: { display: "flex", gap: 8, paddingBottom: 8 }, children: [
        /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("label", { className: "qrs-discover-search", style: { flex: 1 }, children: [
          /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(Icon2, { name: "rss" }),
          /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("input", { "aria-label": "RSS \u5730\u5740", placeholder: "\u76F4\u63A5\u8F93\u5165 RSS / Atom \u5730\u5740\u2026", value: url, onChange: (event) => setUrl(event.target.value) })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("button", { type: "submit", className: "qrs-discover-add", disabled: Boolean(busy) || !url.trim(), children: busy === url.trim() ? "\u6DFB\u52A0\u4E2D\u2026" : "\u6DFB\u52A0" })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("label", { className: "qrs-discover-search", children: [
        /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(Icon2, { name: "search" }),
        /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("input", { autoFocus: true, "aria-label": "\u641C\u7D22\u63A8\u8350\u6E90", placeholder: "\u641C\u7D22\u540D\u79F0\u3001\u6807\u7B7E\u6216\u5730\u5740", value: query, onChange: (event) => setQuery(event.target.value) })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("div", { className: "qrs-discover-filter-line", children: [
        /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("span", { children: [
          visible.length,
          " \u4E2A\u7ED3\u679C"
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("select", { "aria-label": "\u4E3B\u9898\u6807\u7B7E", value: topic, onChange: (event) => setTopic(event.target.value), children: [
          /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("option", { value: "", children: "\u5168\u90E8\u4E3B\u9898" }),
          topics.map((tag) => /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("option", { children: tag }, tag))
        ] })
      ] })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("div", { className: "qrs-discover-results", children: [
      visible.slice(0, limit).map((entry, index) => {
        const subscription = subscribed.find((sub) => sub.url === entry.url);
        return /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("div", { className: "qrs-discover-row", children: [
          /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("span", { className: "qrs-discover-avatar", "aria-hidden": "true", children: entry.name.slice(0, 1) }),
          /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("div", { className: "qrs-discover-info", children: [
            /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("strong", { children: entry.name }),
            /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("span", { title: entry.url, children: [
              feedHost(entry.url),
              /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("span", { className: "qrs-discover-dot", children: " \xB7 " }),
              entry.category
            ] })
          ] }),
          subscription ? /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("div", { className: "qrs-discover-actions", children: [
            /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("button", { type: "button", className: "qrs-discover-read", "aria-label": `\u9605\u8BFB ${entry.name}`, onClick: () => onRead(`feed:${subscription.id}`), children: "\u9605\u8BFB" }),
            /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("span", { className: "qrs-discover-subscribed", children: "\u5DF2\u8BA2\u9605" })
          ] }) : /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("button", { type: "button", className: "qrs-discover-add", disabled: Boolean(busy), "aria-label": `\u8BA2\u9605 ${entry.name}`, onClick: () => void add(entry), children: busy === entry.url ? "\u6DFB\u52A0\u4E2D\u2026" : /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)(import_jsx_runtime10.Fragment, { children: [
            /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(Icon2, { name: "plus" }),
            "\u8BA2\u9605"
          ] }) })
        ] }, `${entry.url}:${index}`);
      }),
      visible.length > limit && /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("button", { type: "button", className: "qrs-discover-more", onClick: () => setLimit((current) => current + 40), children: "\u663E\u793A\u66F4\u591A" }),
      !visible.length && /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("div", { className: "qrs-discover-empty", children: "\u6CA1\u6709\u627E\u5230\u5339\u914D\u7684\u63A8\u8350\u6E90" })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("footer", { className: "qrs-discover-foot", children: [
      message && /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("div", { className: "qrs-discover-message", role: "status", children: message }),
      /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("span", { children: [
        "\u7CBE\u9009\u6E90\u6765\u81EA\u5404\u5A92\u4F53\u4E0E\u673A\u6784\u7684\u5B98\u65B9 RSS \xB7 \u6700\u8FD1\u6821\u9A8C ",
        recommended_feeds_default.verifiedAt
      ] })
    ] })
  ] }) });
}

// src/client/VideoPlayer.jsx
var import_react12 = require("react");

// src/video.js
function youtubeEmbedUrl(value) {
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || url.username || url.password) return null;
    const host2 = url.hostname.toLowerCase();
    let id;
    if (host2 === "youtu.be") id = url.pathname.slice(1);
    else if (["youtube.com", "www.youtube.com", "m.youtube.com", "www.youtube-nocookie.com"].includes(host2)) {
      if (url.pathname === "/watch") id = url.searchParams.get("v");
      else {
        const match = /^\/(?:embed|shorts|live)\/([^/]+)\/?$/.exec(url.pathname);
        id = match?.[1];
      }
    }
    return /^[A-Za-z0-9_-]{11}$/.test(id ?? "") ? `https://www.youtube-nocookie.com/embed/${id}` : null;
  } catch {
    return null;
  }
}
function bilibiliEmbedUrl(value) {
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || url.username || url.password) return null;
    if (!["bilibili.com", "www.bilibili.com", "m.bilibili.com"].includes(url.hostname.toLowerCase())) return null;
    const bvid = /^\/video\/(BV[0-9A-Za-z]{10})\/?$/.exec(url.pathname)?.[1];
    if (!bvid) return null;
    const part = parseInt(url.searchParams.get("p") || "1", 10);
    return `https://player.bilibili.com/player.html?isOutside=true&bvid=${bvid}&p=${part > 0 ? part : 1}&autoplay=0&high_quality=1&danmaku=0`;
  } catch {
    return null;
  }
}
function articleVideoEmbed(article) {
  return youtubeEmbedUrl(article?.videoUrl) ?? youtubeEmbedUrl(article?.url) ?? bilibiliEmbedUrl(article?.videoUrl) ?? bilibiliEmbedUrl(article?.url);
}
var isBilibiliEmbed = (embed) => typeof embed === "string" && embed.startsWith("https://player.bilibili.com/");
function articleAudioUrl(article) {
  const value = typeof article?.audio === "string" ? article.audio : article?.audio?.url;
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || url.username || url.password) return null;
    const type = article?.audio?.type?.toLowerCase();
    return !type || type.startsWith("audio/") ? url.href : null;
  } catch {
    return null;
  }
}

// src/client/VideoPlayer.jsx
var import_jsx_runtime11 = require("react/jsx-runtime");
function VideoPlayer({ embed, playerUrl }) {
  return isBilibiliEmbed(embed) ? /* @__PURE__ */ (0, import_jsx_runtime11.jsx)(BilibiliPlayer, { embed }) : /* @__PURE__ */ (0, import_jsx_runtime11.jsx)(YouTubePlayer, { embed, playerUrl });
}
function BilibiliPlayer({ embed }) {
  const params = new URL(embed).searchParams;
  const part = Number(params.get("p")) || 1;
  const watchUrl = `https://www.bilibili.com/video/${params.get("bvid")}/${part > 1 ? `?p=${part}` : ""}`;
  return /* @__PURE__ */ (0, import_jsx_runtime11.jsxs)("div", { style: { marginBottom: 26 }, children: [
    /* @__PURE__ */ (0, import_jsx_runtime11.jsx)("iframe", { className: "qrs-video-frame", src: embed, title: "\u54D4\u54E9\u54D4\u54E9\u89C6\u9891\u64AD\u653E\u5668", loading: "lazy", sandbox: "allow-scripts allow-same-origin allow-presentation allow-popups", referrerPolicy: "strict-origin-when-cross-origin", allowFullScreen: true, style: { marginBottom: 8 } }),
    /* @__PURE__ */ (0, import_jsx_runtime11.jsxs)("a", { className: "qmrss-btn", href: watchUrl, target: "_blank", rel: "noopener noreferrer", children: [
      /* @__PURE__ */ (0, import_jsx_runtime11.jsx)(Icon2, { name: "external-link", size: 16 }),
      "\u5728 B \u7AD9\u6253\u5F00"
    ] })
  ] });
}
function YouTubePlayer({ embed, playerUrl }) {
  const bridge = typeof window !== "undefined" ? window.dshDesktop?.browser : void 0;
  const [lease, setLease] = (0, import_react12.useState)(null);
  const [error, setError] = (0, import_react12.useState)("");
  const watchUrl = `https://www.youtube.com/watch?v=${new URL(embed).pathname.split("/").pop()}`;
  const openYouTube = () => window.open(watchUrl, "_blank", "noopener,noreferrer");
  const view = (0, import_react12.useRef)(null);
  const loaded = (0, import_react12.useRef)(false);
  const userAgent = typeof navigator !== "undefined" ? navigator.userAgent.replace(/\sElectron\/\S+/g, "").replace(/\sDeepSeek[\w-]*\/\S+/g, "") : void 0;
  (0, import_react12.useEffect)(() => {
    if (!bridge || !playerUrl) return;
    let cancelled = false;
    let acquired;
    let unsubscribe;
    void bridge.acquire("dsh-rss-reader:youtube").then((value) => {
      acquired = value;
      if (cancelled) {
        void bridge.release(value.lease);
        return;
      }
      unsubscribe = bridge.onOpenRequested(value.lease, openYouTube);
      setLease(value);
    }).catch((e) => setError(e.message));
    return () => {
      cancelled = true;
      unsubscribe?.();
      if (acquired) void bridge.release(acquired.lease);
    };
  }, [bridge, playerUrl]);
  (0, import_react12.useEffect)(() => {
    const element = view.current;
    if (!element || !lease) return;
    loaded.current = false;
    const ready = () => {
      if (loaded.current) return;
      loaded.current = true;
      element.setUserAgent(userAgent);
      void element.loadURL(playerUrl, { userAgent }).catch((e) => setError(e.message));
    };
    element.addEventListener("dom-ready", ready);
    return () => element.removeEventListener("dom-ready", ready);
  }, [lease, playerUrl]);
  const externalLink = /* @__PURE__ */ (0, import_jsx_runtime11.jsxs)("a", { className: "qmrss-btn", href: watchUrl, target: "_blank", rel: "noopener noreferrer", children: [
    /* @__PURE__ */ (0, import_jsx_runtime11.jsx)(Icon2, { name: "external-link", size: 16 }),
    "\u5728 YouTube \u6253\u5F00"
  ] });
  if (!bridge || !playerUrl || error) return /* @__PURE__ */ (0, import_jsx_runtime11.jsxs)("div", { style: { marginBottom: 26 }, children: [
    /* @__PURE__ */ (0, import_jsx_runtime11.jsx)("iframe", { className: "qrs-video-frame", src: playerUrl || embed, title: "YouTube \u89C6\u9891\u64AD\u653E\u5668", loading: "lazy", sandbox: "allow-scripts allow-same-origin allow-presentation", allow: "autoplay; encrypted-media; picture-in-picture; fullscreen", allowFullScreen: true, referrerPolicy: "strict-origin-when-cross-origin" }),
    error && /* @__PURE__ */ (0, import_jsx_runtime11.jsx)("div", { role: "alert", children: "\u64AD\u653E\u5668\u6682\u4E0D\u53EF\u7528" }),
    externalLink
  ] });
  return /* @__PURE__ */ (0, import_jsx_runtime11.jsxs)("div", { style: { marginBottom: 26 }, children: [
    lease ? /* @__PURE__ */ (0, import_jsx_runtime11.jsx)("webview", { ref: view, className: "qrs-video-frame", style: { marginBottom: 8 }, src: `about:blank#${lease.lease}`, partition: lease.partition, allowpopups: "true", useragent: userAgent, title: "YouTube \u89C6\u9891\u64AD\u653E\u5668" }) : /* @__PURE__ */ (0, import_jsx_runtime11.jsx)("div", { role: "status", children: "\u6B63\u5728\u52A0\u8F7D\u64AD\u653E\u5668\u2026" }),
    externalLink
  ] });
}

// src/client/MediaDock.jsx
var import_react13 = require("react");
var import_jsx_runtime12 = require("react/jsx-runtime");
function MediaDock({ episode }) {
  const audio = (0, import_react13.useRef)();
  const [error, setError] = (0, import_react13.useState)("");
  (0, import_react13.useEffect)(() => {
    setError("");
    if (!episode || !navigator.mediaSession) return;
    const session = navigator.mediaSession;
    if (typeof MediaMetadata !== "undefined") session.metadata = new MediaMetadata({ title: episode.titleZh || episode.title, artist: episode.author || episode.channelName || "DSH RSS Reader" });
    const handlers = {
      play: () => {
        void audio.current?.play().catch(() => setError("\u64AD\u653E\u5931\u8D25\uFF0C\u8BF7\u91CD\u8BD5\u6216\u6253\u5F00\u539F\u6587"));
      },
      pause: () => audio.current?.pause(),
      seekbackward: () => {
        if (audio.current) audio.current.currentTime = Math.max(0, audio.current.currentTime - 15);
      },
      seekforward: () => {
        if (audio.current && Number.isFinite(audio.current.duration)) audio.current.currentTime = Math.min(audio.current.duration, audio.current.currentTime + 15);
      }
    };
    for (const [name, handler] of Object.entries(handlers)) {
      try {
        session.setActionHandler(name, handler);
      } catch {
      }
    }
    return () => {
      session.metadata = null;
      for (const name of Object.keys(handlers)) {
        try {
          session.setActionHandler(name, null);
        } catch {
        }
      }
    };
  }, [episode]);
  if (!episode) return null;
  return /* @__PURE__ */ (0, import_jsx_runtime12.jsxs)("div", { className: "qrs-article-audio", "aria-label": "\u6587\u7AE0\u97F3\u9891", style: { margin: "0 0 26px" }, children: [
    /* @__PURE__ */ (0, import_jsx_runtime12.jsx)("audio", { ref: audio, controls: true, preload: "metadata", src: episode.audio, style: { display: "block", width: "100%" }, "aria-label": `${episode.titleZh || episode.title} \u97F3\u9891`, onError: () => setError("\u97F3\u9891\u6682\u4E0D\u53EF\u7528\uFF0C\u8BF7\u91CD\u8BD5\u6216\u6253\u5F00\u539F\u6587") }),
    error && /* @__PURE__ */ (0, import_jsx_runtime12.jsxs)("div", { role: "alert", style: { marginTop: 8 }, children: [
      error,
      " ",
      /* @__PURE__ */ (0, import_jsx_runtime12.jsx)("button", { type: "button", className: "qmrss-btn", onClick: () => {
        setError("");
        audio.current?.load();
      }, children: "\u91CD\u8BD5\u97F3\u9891" }),
      episode.url && /* @__PURE__ */ (0, import_jsx_runtime12.jsx)("a", { className: "qmrss-btn", href: episode.url, target: "_blank", rel: "noopener noreferrer", children: "\u6253\u5F00\u539F\u6587" })
    ] })
  ] });
}

// src/client/selection.js
function selectedPassage(root, selection = window.getSelection()) {
  if (!root || !selection?.rangeCount || selection.isCollapsed) return null;
  const range = selection.getRangeAt(0);
  if (!root.contains(range.startContainer) || !root.contains(range.endContainer)) return null;
  const quote = selection.toString().trim();
  if (!quote || quote.length > 6e3) return null;
  const before = range.cloneRange();
  before.selectNodeContents(root);
  before.setEnd(range.startContainer, range.startOffset);
  const offset = before.toString().length;
  return { quote, prefix: root.textContent.slice(Math.max(0, offset - 40), offset), suffix: root.textContent.slice(offset + selection.toString().length, offset + selection.toString().length + 40) };
}
function quoteRange(root, note) {
  const text = root.textContent;
  let start = text.indexOf(note.quote);
  if (start < 0 || !note.quote) return null;
  if (note.prefix) {
    const anchored = text.indexOf(note.prefix + note.quote);
    if (anchored >= 0) start = anchored + note.prefix.length;
  }
  const end = start + note.quote.length;
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let offset = 0, node, range = document.createRange(), begun = false;
  while (node = walker.nextNode()) {
    const next = offset + node.length;
    if (!begun && start < next) {
      range.setStart(node, start - offset);
      begun = true;
    }
    if (begun && end <= next) {
      range.setEnd(node, end - offset);
      return range;
    }
    offset = next;
  }
  return null;
}

// src/client/AskArticle.jsx
var import_react14 = require("react");
var import_react_dom = require("react-dom");

// src/client/companion-copy.js
var messages = {
  zh: {
    passage: "\u672C\u6B21\u5904\u7406\u7684\u9009\u6BB5",
    selected: "\u5DF2\u9009\u5185\u5BB9",
    characters: "\u5B57",
    scope: "\u4EC5\u5904\u7406\u9009\u6BB5",
    syncing: "\u6B63\u5728\u540C\u6B65\u2026",
    remove: "\u79FB\u9664\u9009\u6BB5",
    removeHint: "\u79FB\u9664\u9009\u6BB5\uFF0C\u8FD4\u56DE\u6587\u7AE0\u95EE\u7B54",
    expand: "\u5C55\u5F00",
    collapse: "\u6536\u8D77",
    background: "\u53C2\u8003\u6587\u7AE0",
    article: "\u5F53\u524D\u6587\u7AE0"
  },
  en: {
    passage: "Passage to process",
    selected: "Selected passage",
    characters: "characters",
    scope: "Selection only",
    syncing: "Syncing\u2026",
    remove: "Remove selection",
    removeHint: "Remove selection and return to article questions",
    expand: "Expand",
    collapse: "Collapse",
    background: "Article background",
    article: "Current article"
  }
};
function companionCopy(language = globalThis.document?.documentElement?.lang || "zh") {
  return messages[language.toLowerCase().split("-")[0]] || messages.zh;
}

// src/client/AskArticle.jsx
var import_jsx_runtime13 = require("react/jsx-runtime");
function AskArticle({ api, context, onClose, onManagePrompts, onClearSelection, SessionProvider, renderSlot }) {
  const copy = companionCopy();
  const [workspaceId, setWorkspaceId] = (0, import_react14.useState)(() => api.defaultChatWorkspace?.());
  const [chat, setChat] = (0, import_react14.useState)(null);
  const [error, setError] = (0, import_react14.useState)("");
  const [actionError, setActionError] = (0, import_react14.useState)("");
  const [busy, setBusy] = (0, import_react14.useState)(true);
  const [attached, setAttached] = (0, import_react14.useState)("");
  const [attachedVersion, setAttachedVersion] = (0, import_react14.useState)(context.version);
  const [prompts, setPrompts] = (0, import_react14.useState)(readQuickPrompts);
  const [promptMount, setPromptMount] = (0, import_react14.useState)(null);
  const [quoteMount, setQuoteMount] = (0, import_react14.useState)(null);
  const [expandedQuote, setExpandedQuote] = (0, import_react14.useState)(false);
  const [emptyConversation, setEmptyConversation] = (0, import_react14.useState)(false);
  const [sendingPrompt, setSendingPrompt] = (0, import_react14.useState)(false);
  const chatRoot = (0, import_react14.useRef)(null);
  const sending = (0, import_react14.useRef)(false);
  const owned = (0, import_react14.useRef)(null);
  const generation = (0, import_react14.useRef)(0);
  const started = (0, import_react14.useRef)(false);
  const bindingQueue = (0, import_react14.useRef)(Promise.resolve());
  const bindContext = (request) => {
    const pending = bindingQueue.current.catch(() => {
    }).then(() => api.setReadingContext(request));
    bindingQueue.current = pending;
    return pending;
  };
  const contextKey = [context.key, context.version, context.selection || "", context.quoteId || ""].join("|");
  (0, import_react14.useEffect)(() => {
    if (workspaceId) return;
    return api.watchChatWorkspaces?.(() => setWorkspaceId(api.defaultChatWorkspace?.()));
  }, [api, workspaceId]);
  (0, import_react14.useEffect)(() => () => {
    generation.current += 1;
    owned.current?.release();
  }, []);
  (0, import_react14.useEffect)(() => {
    const reload = () => setPrompts(readQuickPrompts());
    window.addEventListener("qrs-prompts-changed", reload);
    return () => window.removeEventListener("qrs-prompts-changed", reload);
  }, []);
  (0, import_react14.useEffect)(() => {
    setActionError("");
    setExpandedQuote(false);
  }, [contextKey]);
  (0, import_react14.useEffect)(() => {
    if (!chat || !SessionProvider) return;
    const root = chatRoot.current;
    if (!root) return;
    const mount = document.createElement("div");
    mount.className = "qrs-companion-prompt-anchor";
    const quote = document.createElement("div");
    quote.className = "qrs-companion-quote-anchor";
    let placed = false;
    let quotePlaced = false;
    const place = () => {
      const seat = root.querySelector("[data-composer-seat]");
      if (seat?.parentNode) {
        if (mount.nextSibling !== seat) seat.parentNode.insertBefore(mount, seat);
        if (!placed) {
          placed = true;
          setPromptMount(mount);
        }
      }
      const card = root.querySelector("[data-composer-card]");
      if (card && quote.parentNode !== card) card.insertBefore(quote, card.firstChild);
      if (card && !quotePlaced) {
        quotePlaced = true;
        setQuoteMount(quote);
      }
      setEmptyConversation(root.querySelector("[data-content-phase]")?.getAttribute("data-content-phase") === "hero");
    };
    const observer = new MutationObserver(place);
    observer.observe(root, { childList: true, subtree: true, attributes: true, attributeFilter: ["data-content-phase"] });
    place();
    return () => {
      observer.disconnect();
      mount.remove();
      quote.remove();
      setPromptMount(null);
      setQuoteMount(null);
      setEmptyConversation(false);
    };
  }, [chat, SessionProvider]);
  (0, import_react14.useEffect)(() => {
    const card = quoteMount?.parentElement;
    if (!card) return;
    card.inert = attached !== contextKey || Boolean(error);
    return () => {
      card.inert = false;
    };
  }, [quoteMount, attached, contextKey, error]);
  async function start(fresh = false) {
    if (!workspaceId) return;
    const current = ++generation.current;
    setBusy(true);
    setError("");
    setActionError("");
    let acquired;
    try {
      const saved = fresh ? null : localStorage.getItem(`qrs.chat.${workspaceId}.${context.key}`);
      try {
        acquired = await api.openChat({ workspaceId, sessionId: saved || void 0 });
      } catch (cause) {
        if (!saved) throw cause;
        localStorage.removeItem(`qrs.chat.${workspaceId}.${context.key}`);
        acquired = await api.openChat({ workspaceId });
      }
      if (current !== generation.current) {
        acquired.release();
        return;
      }
      const binding = await bindContext({ sessionId: acquired.sessionId, ...context });
      if (current !== generation.current) {
        acquired.release();
        return;
      }
      owned.current?.release();
      owned.current = acquired;
      setChat(acquired);
      setAttached(contextKey);
      setAttachedVersion(binding?.version ?? context.version);
      localStorage.setItem(`qrs.chat.${workspaceId}.${context.key}`, acquired.sessionId);
      acquired = null;
    } catch (cause) {
      acquired?.release();
      setError(cause?.message ?? String(cause));
    } finally {
      if (current === generation.current) setBusy(false);
    }
  }
  (0, import_react14.useEffect)(() => {
    if (!workspaceId || started.current) return;
    started.current = true;
    void start();
  }, [workspaceId]);
  (0, import_react14.useEffect)(() => {
    if (!chat || attached === contextKey) return;
    let stale = false;
    setError("");
    bindContext({ sessionId: chat.sessionId, ...context }).then((binding) => {
      if (!stale) {
        setAttached(contextKey);
        setAttachedVersion(binding?.version ?? context.version);
      }
    }).catch((cause) => {
      if (!stale) setError(cause?.message ?? String(cause));
    });
    return () => {
      stale = true;
    };
  }, [chat, contextKey]);
  async function sendQuickPrompt(item) {
    if (sending.current || !chat || attached !== contextKey) return;
    sending.current = true;
    setSendingPrompt(true);
    setActionError("");
    try {
      await chat.sendPrompt(item.body);
    } catch (cause) {
      setActionError(cause?.message?.includes("\u5DF2\u6709\u8349\u7A3F") ? "\u8F93\u5165\u6846\u5DF2\u6709\u8349\u7A3F\uFF0C\u5148\u53D1\u9001\u6216\u6E05\u7A7A\u540E\u518D\u4F7F\u7528\u5FEB\u6377\u63D0\u793A\u8BCD\u3002" : `\u5FEB\u6377\u53D1\u9001\u5931\u8D25\uFF1A${cause?.message ?? String(cause)}`);
    } finally {
      setSendingPrompt(false);
      sending.current = false;
    }
  }
  return /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("aside", { className: "qrs-companion", "aria-label": "AI \u4F34\u8BFB", children: [
    /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("header", { className: "qrs-companion-header", children: [
      /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("strong", { children: "AI \u4F34\u8BFB" }),
      /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("button", { className: "qrs-icon", title: "\u65B0\u4F34\u8BFB\u5BF9\u8BDD", "aria-label": "\u65B0\u4F34\u8BFB\u5BF9\u8BDD", onClick: () => void start(true), disabled: busy || !workspaceId, children: /* @__PURE__ */ (0, import_jsx_runtime13.jsx)(Icon2, { name: "plus" }) }),
      /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("button", { className: "qrs-icon", title: "\u5173\u95ED\u4F34\u8BFB", "aria-label": "\u5173\u95ED\u4F34\u8BFB", onClick: onClose, children: /* @__PURE__ */ (0, import_jsx_runtime13.jsx)(Icon2, { name: "x" }) })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("div", { className: "qrs-companion-context", children: [
      /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("strong", { children: context.title }),
      /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("small", { children: [
        { original: "\u539F\u6587", translation: "\u8BD1\u6587", rewrite: "AI \u89E3\u8BFB" }[attached === contextKey ? attachedVersion : context.version],
        attached === contextKey && attachedVersion !== context.version ? "\u53EF\u7528\uFF0C\u5F53\u524D\u7248\u672C\u6682\u7F3A" : "",
        " \xB7 ",
        context.selection ? copy.background : copy.article
      ] })
    ] }),
    error && /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("div", { className: "qrs-companion-error", role: "alert", children: [
      /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("strong", { children: error.includes("\u6CA1\u6709\u53EF\u7528\u6B63\u6587") ? "\u6682\u65F6\u65E0\u6CD5\u4F34\u8BFB\u8FD9\u7BC7\u6587\u7AE0" : "\u4F34\u8BFB\u8FDE\u63A5\u672A\u5B8C\u6210" }),
      /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("p", { children: error.includes("\u6CA1\u6709\u53EF\u7528\u6B63\u6587") ? "\u8FD9\u7BC7\u6587\u7AE0\u76EE\u524D\u6CA1\u6709\u53EF\u5F15\u7528\u7684\u6B63\u6587\u3002\u4F60\u53EF\u4EE5\u7A0D\u540E\u518D\u8BD5\uFF0C\u6216\u5148\u9605\u8BFB\u5176\u4ED6\u6587\u7AE0\u3002" : error }),
      /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("button", { type: "button", onClick: () => void start(), children: "\u91CD\u65B0\u8FDE\u63A5" })
    ] }),
    actionError && /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("div", { className: "qrs-companion-notice", role: "status", children: [
      /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("span", { children: actionError }),
      /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("button", { type: "button", "aria-label": "\u5173\u95ED\u63D0\u793A", onClick: () => setActionError(""), children: /* @__PURE__ */ (0, import_jsx_runtime13.jsx)(Icon2, { name: "x", size: 13 }) })
    ] }),
    !chat && !error && /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("div", { className: "qrs-companion-loading", role: "status", children: workspaceId ? "\u6B63\u5728\u6253\u5F00\u5BF9\u8BDD\u2026" : "\u6B63\u5728\u8FDE\u63A5\u9ED8\u8BA4\u5DE5\u4F5C\u533A\u2026" }),
    chat && SessionProvider && /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("div", { className: "qrs-native-chat", ref: chatRoot, children: [
      /* @__PURE__ */ (0, import_jsx_runtime13.jsx)(SessionProvider, { session: chat.reference, children: renderSlot("dsh-rss-reader.chat", {}) }),
      emptyConversation && attached === contextKey && !error && /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("div", { className: "qrs-companion-opening", "aria-label": "\u5F00\u59CB\u4F34\u8BFB", children: [
        /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("div", { className: "qrs-companion-book", "aria-hidden": "true", children: /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("svg", { viewBox: "0 0 112 88", fill: "none", children: [
          /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("path", { d: "M56 72c-10-7-21-10-37-9V19c16-1 27 2 37 9 10-7 21-10 37-9v44c-16-1-27 2-37 9Z" }),
          /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("path", { d: "M56 28v44M25 29c9 .3 17 2.5 24 6M25 38c9 .3 17 2.5 24 6M63 35c7-3.5 15-5.7 24-6M63 44c7-3.5 15-5.7 24-6" }),
          /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("path", { d: "M11 68c18-3 33 0 45 9 12-9 27-12 45-9" }),
          /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("circle", { cx: "77", cy: "13", r: "2.5", className: "qrs-companion-book-spark" }),
          /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("path", { d: "M77 3v4M77 19v4M67 13h4M83 13h4", className: "qrs-companion-book-spark" })
        ] }) }),
        /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("span", { className: "qrs-companion-opening-label", children: "\u4E0E\u6587\u7AE0\u5BF9\u5750\u7247\u523B" }),
        /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("h2", { children: "\u597D\u5947\uFF0C\u4ECE\u8FD9\u4E00\u9875\u5F00\u59CB\u3002" }),
        /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("p", { children: [
          "\u4E00\u4E2A\u7EC6\u8282\uFF0C\u4E00\u5904\u7591\u95EE\uFF0C\u6216\u4E00\u53E5\u4E0D\u540C\u610F\u7684\u8BDD\u3002",
          /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("br", {}),
          "\u5199\u4E0B\u6765\uFF0C\u6211\u4EEC\u63A5\u7740\u8BFB\u3002"
        ] })
      ] })
    ] }),
    quoteMount && context.selection && (0, import_react_dom.createPortal)(/* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("section", { className: "qrs-companion-quote", "aria-label": copy.passage, "aria-busy": attached !== contextKey, children: [
      /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("div", { className: "qrs-companion-quote-heading", children: [
        /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("strong", { children: [
          copy.selected,
          " \xB7 ",
          Array.from(context.selection).length,
          " ",
          copy.characters
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("span", { children: attached === contextKey ? copy.scope : copy.syncing }),
        /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("button", { type: "button", "aria-label": copy.remove, title: copy.removeHint, disabled: sendingPrompt || !onClearSelection, onClick: onClearSelection, children: /* @__PURE__ */ (0, import_jsx_runtime13.jsx)(Icon2, { name: "x", size: 14 }) })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("blockquote", { className: expandedQuote ? "is-expanded" : "", children: context.selection }),
      context.selection.length > 100 && /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("button", { type: "button", className: "qrs-companion-quote-expand", "aria-expanded": expandedQuote, onClick: () => setExpandedQuote((value) => !value), children: expandedQuote ? copy.collapse : copy.expand })
    ] }), quoteMount),
    promptMount && (0, import_react_dom.createPortal)(/* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("div", { className: "qrs-companion-prompt-strip", role: "group", "aria-label": "\u5FEB\u6377\u63D0\u793A\u8BCD", children: [
      /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("div", { className: "qrs-companion-prompt-scroll", children: scopedQuickPrompts(prompts, context.selection).map((item) => /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("button", { type: "button", className: "qrs-companion-prompt-ghost", title: item.body, "aria-label": `\u76F4\u63A5\u53D1\u9001\uFF1A${item.title}`, disabled: sendingPrompt || attached !== contextKey, onClick: () => void sendQuickPrompt(item), children: item.title }, item.id)) }),
      /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("button", { type: "button", className: "qrs-companion-add-prompt", "aria-label": "\u65B0\u589E\u5FEB\u6377\u63D0\u793A\u8BCD", title: "\u65B0\u589E\u5FEB\u6377\u63D0\u793A\u8BCD", onClick: onManagePrompts, children: /* @__PURE__ */ (0, import_jsx_runtime13.jsx)(Icon2, { name: "plus", size: 14 }) })
    ] }), promptMount)
  ] });
}

// src/client/SourceContextMenu.jsx
var import_react15 = require("react");
var import_jsx_runtime14 = require("react/jsx-runtime");
var MENU_ITEMS = [
  ["properties", "\u8BA2\u9605\u6E90\u5C5E\u6027"],
  ["unfollow", "\u53D6\u6D88\u5173\u6CE8"],
  ["rename", "\u91CD\u547D\u540D\u8BA2\u9605\u6E90"],
  ["move", "\u79FB\u52A8\u5230\u6587\u4EF6\u5939"],
  ["manage", "\u7BA1\u7406\u8BA2\u9605\u6E90"]
];
function SourceContextMenu({ menuRef, channel, x, y, onProperties, onUnfollow, onRename, onMove, onManage }) {
  const [position, setPosition] = (0, import_react15.useState)({ left: x, top: y });
  (0, import_react15.useLayoutEffect)(() => {
    const rect = menuRef.current?.getBoundingClientRect();
    const width = rect?.width || 210;
    const height = rect?.height || 196;
    const margin = 8;
    setPosition({
      left: Math.max(margin, Math.min(x, window.innerWidth - width - margin)),
      top: Math.max(margin, Math.min(y, window.innerHeight - height - margin))
    });
  }, [menuRef, x, y]);
  const handlers = { properties: onProperties, unfollow: onUnfollow, rename: onRename, move: onMove, manage: onManage };
  return /* @__PURE__ */ (0, import_jsx_runtime14.jsx)(
    "div",
    {
      ref: menuRef,
      className: "qrs-menu qrs-context-menu",
      role: "menu",
      "aria-label": `${channel.name} \u7684\u64CD\u4F5C`,
      style: { left: position.left, top: position.top },
      children: MENU_ITEMS.map(([kind, label]) => /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("button", { type: "button", role: "menuitem", onClick: handlers[kind], children: label }, kind))
    }
  );
}
function Modal2({ label, onClose, onSubmit, children }) {
  const ref = (0, import_react15.useRef)(null);
  const pressedBackdrop = (0, import_react15.useRef)(null);
  (0, import_react15.useEffect)(() => {
    const previous = document.activeElement;
    const first = ref.current?.querySelector("input:not([disabled]), textarea:not([disabled]), select:not([disabled])") ?? ref.current?.querySelector("button");
    first?.focus?.();
    return () => {
      if (previous?.isConnected) previous.focus?.();
    };
  }, []);
  const Tag = onSubmit ? "form" : "div";
  return /* @__PURE__ */ (0, import_jsx_runtime14.jsx)(
    "div",
    {
      className: "qrs-subscription-editor-backdrop",
      onMouseDown: (event) => {
        pressedBackdrop.current = event.target === event.currentTarget;
      },
      onClick: (event) => {
        if (event.target !== event.currentTarget) return;
        const fromBackdrop = pressedBackdrop.current;
        pressedBackdrop.current = null;
        if (fromBackdrop === false) return;
        onClose();
      },
      children: /* @__PURE__ */ (0, import_jsx_runtime14.jsx)(
        Tag,
        {
          ref,
          className: "qrs-subscription-editor",
          role: "dialog",
          "aria-modal": "true",
          "aria-label": label,
          onSubmit,
          onKeyDown: (event) => {
            if (event.key === "Escape") {
              event.preventDefault();
              event.stopPropagation();
              onClose();
            }
          },
          children
        }
      )
    }
  );
}
function timestamp(value) {
  if (!value) return "\u672A\u8BB0\u5F55";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "\u672A\u8BB0\u5F55";
  return date.toLocaleString("zh-CN", { hour12: false });
}
function SourcePropertiesDialog({ subscription, channel, onClose, onSubmit }) {
  const currentUrl = subscription.url ?? "";
  const [url, setUrl] = (0, import_react15.useState)(currentUrl);
  const [headers, setHeaders] = (0, import_react15.useState)(subscription.requestHeaders ?? "");
  const [busy, setBusy] = (0, import_react15.useState)(false);
  const [error, setError] = (0, import_react15.useState)("");
  const trimmed = url.trim();
  const headersChanged = headers.trim() !== (subscription.requestHeaders ?? "").trim();
  const canSubmit = !busy && trimmed !== "" && (trimmed !== currentUrl || headersChanged) && typeof onSubmit === "function";
  const status = subscription.lastError ? `\u83B7\u53D6\u5931\u8D25\uFF1A${subscription.lastError}` : subscription.lastFetchedAt ? "\u6B63\u5E38" : "\u5C1A\u672A\u6293\u53D6";
  const count = Number.isFinite(subscription.entryCount) ? subscription.entryCount : void 0;
  const submit = async (event) => {
    event.preventDefault();
    if (!canSubmit) return;
    setBusy(true);
    setError("");
    try {
      await onSubmit(trimmed, headers.trim());
    } catch (cause) {
      setError(`\u4FEE\u6539\u8BA2\u9605\u5730\u5740\u5931\u8D25\uFF1A${cause?.message ?? String(cause)}`);
      setBusy(false);
    }
  };
  return /* @__PURE__ */ (0, import_jsx_runtime14.jsxs)(Modal2, { label: "\u8BA2\u9605\u6E90\u5C5E\u6027", onClose, onSubmit: submit, children: [
    /* @__PURE__ */ (0, import_jsx_runtime14.jsxs)("div", { children: [
      /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("strong", { children: "\u8BA2\u9605\u6E90\u5C5E\u6027" }),
      /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("button", { type: "button", "aria-label": "\u5173\u95ED\u8BA2\u9605\u6E90\u5C5E\u6027", onClick: onClose, children: /* @__PURE__ */ (0, import_jsx_runtime14.jsx)(Icon2, { name: "x", size: 16 }) })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime14.jsxs)("label", { children: [
      "\u8BA2\u9605\u5730\u5740",
      /* @__PURE__ */ (0, import_jsx_runtime14.jsx)(
        "input",
        {
          autoFocus: true,
          "aria-label": "\u8BA2\u9605\u5730\u5740",
          inputMode: "url",
          spellCheck: false,
          autoComplete: "off",
          placeholder: "https://\u2026",
          value: url,
          disabled: busy,
          onChange: (event) => {
            setUrl(event.target.value);
            if (error) setError("");
          }
        }
      )
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("p", { children: "\u4FDD\u5B58\u540E\u4F1A\u7ACB\u5373\u4ECE\u65B0\u5730\u5740\u91CD\u65B0\u6293\u53D6\uFF0C\u539F\u5730\u5740\u7684\u6761\u76EE\u5217\u8868\u5C06\u88AB\u66FF\u6362\u3002" }),
    /* @__PURE__ */ (0, import_jsx_runtime14.jsxs)("details", { className: "qrs-source-advanced", children: [
      /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("summary", { children: "\u9AD8\u7EA7\uFF1A\u81EA\u5B9A\u4E49\u8BF7\u6C42\u5934\uFF08\u53EF\u9009\uFF09" }),
      /* @__PURE__ */ (0, import_jsx_runtime14.jsxs)("p", { children: [
        "\u7528\u4E8E\u9700\u8981\u6D4F\u89C8\u5668\u9A8C\u8BC1\u7684\u6E90\uFF08\u5982 WSJ \u4E2D\u6587\u7F51\uFF09\u3002\u6BCF\u884C\u4E00\u4E2A ",
        /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("code", { children: "Name: value" }),
        "\uFF0C\u4F8B\u5982 ",
        /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("code", { children: "Cookie: datadome=..." }),
        "\u3002Cookie \u4EC5\u4FDD\u5B58\u5728\u672C\u673A\uFF0C\u8FC7\u671F\u540E\u9700\u8981\u66F4\u65B0\u3002"
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime14.jsx)(
        "textarea",
        {
          "aria-label": "\u81EA\u5B9A\u4E49\u8BF7\u6C42\u5934",
          rows: 3,
          spellCheck: false,
          placeholder: "Cookie: datadome=...",
          value: headers,
          disabled: busy,
          onChange: (event) => {
            setHeaders(event.target.value);
            if (error) setError("");
          }
        }
      )
    ] }),
    error && /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("p", { role: "alert", className: "qrs-source-dialog-error", children: error }),
    /* @__PURE__ */ (0, import_jsx_runtime14.jsxs)("dl", { className: "qrs-source-properties", children: [
      /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("dt", { children: "\u540D\u79F0" }),
      /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("dd", { children: subscription.name }),
      /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("dt", { children: "\u5206\u7EC4" }),
      /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("dd", { children: subscription.group || "\u672A\u5206\u7EC4" }),
      /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("dt", { children: "\u6DFB\u52A0\u65F6\u95F4" }),
      /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("dd", { children: timestamp(subscription.addedAt) }),
      /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("dt", { children: "\u6700\u8FD1\u6293\u53D6" }),
      /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("dd", { children: timestamp(subscription.lastFetchedAt) }),
      /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("dt", { children: "\u6293\u53D6\u72B6\u6001" }),
      /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("dd", { className: subscription.lastError ? "is-error" : void 0, children: status }),
      /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("dt", { children: "\u6587\u7AE0\u6570\u91CF" }),
      /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("dd", { children: count === void 0 ? "\u672A\u8BB0\u5F55" : `${count} \u7BC7${Number.isFinite(channel?.unread) ? `\uFF08${channel.unread} \u7BC7\u672A\u8BFB\uFF09` : ""}` })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime14.jsxs)("div", { className: "qrs-subscription-editor-actions", children: [
      /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("button", { type: "button", onClick: onClose, disabled: busy, children: "\u53D6\u6D88" }),
      /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("button", { type: "submit", disabled: !canSubmit, children: busy ? "\u4FDD\u5B58\u4E2D\u2026" : "\u4FDD\u5B58\u66F4\u6539" })
    ] })
  ] });
}
function RenameSubscriptionDialog({ subscription, onClose, onSubmit }) {
  const [name, setName] = (0, import_react15.useState)(subscription.name ?? "");
  const [busy, setBusy] = (0, import_react15.useState)(false);
  const [error, setError] = (0, import_react15.useState)("");
  const trimmed = name.trim();
  const submit = async (event) => {
    event.preventDefault();
    if (busy || !trimmed) return;
    setBusy(true);
    setError("");
    try {
      await onSubmit(trimmed);
    } catch (cause) {
      setError(`\u91CD\u547D\u540D\u5931\u8D25\uFF1A${cause?.message ?? String(cause)}`);
      setBusy(false);
    }
  };
  return /* @__PURE__ */ (0, import_jsx_runtime14.jsxs)(Modal2, { label: "\u91CD\u547D\u540D\u8BA2\u9605\u6E90", onClose, onSubmit: submit, children: [
    /* @__PURE__ */ (0, import_jsx_runtime14.jsxs)("div", { children: [
      /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("strong", { children: "\u91CD\u547D\u540D\u8BA2\u9605\u6E90" }),
      /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("button", { type: "button", "aria-label": "\u5173\u95ED\u91CD\u547D\u540D", onClick: onClose, children: /* @__PURE__ */ (0, import_jsx_runtime14.jsx)(Icon2, { name: "x", size: 16 }) })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("p", { children: "\u53EA\u4FEE\u6539\u663E\u793A\u540D\u79F0\uFF0C\u8BA2\u9605\u5730\u5740\u548C\u5206\u7EC4\u4FDD\u6301\u4E0D\u53D8\u3002" }),
    /* @__PURE__ */ (0, import_jsx_runtime14.jsxs)("label", { children: [
      "\u8BA2\u9605\u6E90\u540D\u79F0",
      /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("input", { autoFocus: true, "aria-label": "\u8BA2\u9605\u6E90\u540D\u79F0", value: name, disabled: busy, onChange: (event) => setName(event.target.value) })
    ] }),
    error && /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("p", { role: "alert", className: "qrs-source-dialog-error", children: error }),
    /* @__PURE__ */ (0, import_jsx_runtime14.jsxs)("div", { className: "qrs-subscription-editor-actions", children: [
      /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("button", { type: "button", onClick: onClose, disabled: busy, children: "\u53D6\u6D88" }),
      /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("button", { type: "submit", disabled: busy || !trimmed || trimmed === subscription.name, children: busy ? "\u4FDD\u5B58\u4E2D\u2026" : "\u4FDD\u5B58\u540D\u79F0" })
    ] })
  ] });
}
function MoveSubscriptionDialog({ subscription, folders, onClose, onSubmit }) {
  const groups = [...new Set((folders ?? []).filter(Boolean))];
  let newFolderValue = "__qrs_new_folder__";
  while (groups.includes(newFolderValue)) newFolderValue += "_";
  const current = subscription.group ?? "";
  const [target, setTarget] = (0, import_react15.useState)(current);
  const [newName, setNewName] = (0, import_react15.useState)("");
  const [busy, setBusy] = (0, import_react15.useState)(false);
  const [error, setError] = (0, import_react15.useState)("");
  const creating = target === newFolderValue;
  const resolved = creating ? newName.trim() : target;
  const duplicate = creating && resolved !== "" && groups.includes(resolved);
  const unchanged = !creating && resolved === current;
  const canSubmit = !busy && !unchanged && (creating ? resolved !== "" && !duplicate : true);
  const submit = async (event) => {
    event.preventDefault();
    if (!canSubmit) return;
    setBusy(true);
    setError("");
    try {
      await onSubmit(resolved);
    } catch (cause) {
      setError(`\u79FB\u52A8\u5931\u8D25\uFF1A${cause?.message ?? String(cause)}`);
      setBusy(false);
    }
  };
  return /* @__PURE__ */ (0, import_jsx_runtime14.jsxs)(Modal2, { label: "\u79FB\u52A8\u5230\u6587\u4EF6\u5939", onClose, onSubmit: submit, children: [
    /* @__PURE__ */ (0, import_jsx_runtime14.jsxs)("div", { children: [
      /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("strong", { children: "\u79FB\u52A8\u5230\u6587\u4EF6\u5939" }),
      /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("button", { type: "button", "aria-label": "\u5173\u95ED\u79FB\u52A8", onClick: onClose, children: /* @__PURE__ */ (0, import_jsx_runtime14.jsx)(Icon2, { name: "x", size: 16 }) })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime14.jsxs)("p", { children: [
      "\u5C06\u201C",
      subscription.name,
      "\u201D\u79FB\u52A8\u5230\uFF1A"
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime14.jsxs)("label", { children: [
      "\u76EE\u6807\u6587\u4EF6\u5939",
      /* @__PURE__ */ (0, import_jsx_runtime14.jsxs)("select", { autoFocus: true, "aria-label": "\u76EE\u6807\u6587\u4EF6\u5939", value: target, disabled: busy, onChange: (event) => {
        setTarget(event.target.value);
        setError("");
      }, children: [
        /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("option", { value: "", children: "\u672A\u5206\u7EC4" }),
        groups.map((group) => /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("option", { value: group, children: group }, group)),
        /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("option", { value: newFolderValue, children: "\u65B0\u5EFA\u6587\u4EF6\u5939\u2026" })
      ] })
    ] }),
    creating && /* @__PURE__ */ (0, import_jsx_runtime14.jsxs)("label", { children: [
      "\u65B0\u6587\u4EF6\u5939\u540D\u79F0",
      /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("input", { autoFocus: true, "aria-label": "\u65B0\u6587\u4EF6\u5939\u540D\u79F0", value: newName, disabled: busy, onChange: (event) => {
        setNewName(event.target.value);
        setError("");
      } })
    ] }),
    duplicate && /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("p", { role: "alert", className: "qrs-source-dialog-error", children: "\u8BE5\u6587\u4EF6\u5939\u5DF2\u5B58\u5728\uFF0C\u8BF7\u76F4\u63A5\u9009\u62E9\u5B83\u3002" }),
    error && /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("p", { role: "alert", className: "qrs-source-dialog-error", children: error }),
    /* @__PURE__ */ (0, import_jsx_runtime14.jsxs)("div", { className: "qrs-subscription-editor-actions", children: [
      /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("button", { type: "button", onClick: onClose, disabled: busy, children: "\u53D6\u6D88" }),
      /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("button", { type: "submit", disabled: !canSubmit, children: busy ? "\u6B63\u5728\u79FB\u52A8\u2026" : "\u79FB\u52A8\u5230\u6B64\u5904" })
    ] })
  ] });
}
function UnfollowSubscriptionDialog({ subscription, onClose, onConfirm }) {
  const [busy, setBusy] = (0, import_react15.useState)(false);
  const [error, setError] = (0, import_react15.useState)("");
  const confirm = async () => {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await onConfirm();
    } catch (cause) {
      setError(`\u53D6\u6D88\u5173\u6CE8\u5931\u8D25\uFF1A${cause?.message ?? String(cause)}`);
      setBusy(false);
    }
  };
  return /* @__PURE__ */ (0, import_jsx_runtime14.jsxs)(Modal2, { label: "\u53D6\u6D88\u5173\u6CE8", onClose, children: [
    /* @__PURE__ */ (0, import_jsx_runtime14.jsxs)("div", { children: [
      /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("strong", { children: "\u53D6\u6D88\u5173\u6CE8" }),
      /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("button", { type: "button", "aria-label": "\u5173\u95ED\u53D6\u6D88\u5173\u6CE8", onClick: onClose, children: /* @__PURE__ */ (0, import_jsx_runtime14.jsx)(Icon2, { name: "x", size: 16 }) })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime14.jsxs)("p", { children: [
      "\u786E\u5B9A\u53D6\u6D88\u5173\u6CE8\u201C",
      subscription.name,
      "\u201D\uFF1F\u8BE5\u8BA2\u9605\u6E90\u4F1A\u4ECE\u8BA2\u9605\u5217\u8868\u4E2D\u79FB\u9664\u3002"
    ] }),
    error && /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("p", { role: "alert", className: "qrs-source-dialog-error", children: error }),
    /* @__PURE__ */ (0, import_jsx_runtime14.jsxs)("div", { className: "qrs-subscription-editor-actions", children: [
      /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("button", { type: "button", onClick: onClose, disabled: busy, children: "\u53D6\u6D88" }),
      /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("button", { type: "button", className: "danger qrs-source-danger", onClick: () => void confirm(), disabled: busy, children: busy ? "\u6B63\u5728\u53D6\u6D88\u2026" : "\u786E\u8BA4\u53D6\u6D88\u5173\u6CE8" })
    ] })
  ] });
}

// src/client/print-article.js
function printArticle({ title, html, url, version }, hostDocument = document) {
  const frame = hostDocument.createElement("iframe");
  frame.title = "\u6587\u7AE0\u6253\u5370\u9884\u89C8";
  frame.style.cssText = "position:fixed;width:1px;height:1px;left:-10000px;border:0";
  hostDocument.body.appendChild(frame);
  const doc = frame.contentDocument;
  const win = frame.contentWindow;
  if (!doc || !win) {
    frame.remove();
    throw new Error("\u5F53\u524D\u73AF\u5883\u65E0\u6CD5\u521B\u5EFA\u6253\u5370\u6587\u6863");
  }
  doc.title = title || "RSS \u6587\u7AE0";
  const style = doc.createElement("style");
  style.textContent = "@page{margin:20mm}body{font:16px/1.8 serif;color:#111;background:#fff;max-width:44em;margin:auto}img{max-width:100%;height:auto}pre{white-space:pre-wrap;overflow-wrap:anywhere}h1{font-size:26px}a{overflow-wrap:anywhere}iframe,audio,video,button{display:none}";
  doc.head.appendChild(style);
  const heading = doc.createElement("h1");
  heading.textContent = title;
  doc.body.appendChild(heading);
  const meta = doc.createElement("p");
  meta.textContent = `\u9605\u8BFB\u7248\u672C\uFF1A${version}`;
  doc.body.appendChild(meta);
  try {
    const source = new URL(url);
    if (["http:", "https:"].includes(source.protocol)) {
      const link = doc.createElement("a");
      link.href = source.href;
      link.textContent = source.href;
      doc.body.appendChild(link);
    }
  } catch {
  }
  const body = doc.createElement("article");
  body.innerHTML = sanitizeHtml(html, { baseUrl: url });
  doc.body.appendChild(body);
  let timer;
  const dispose = () => {
    clearTimeout(timer);
    frame.remove();
  };
  win.addEventListener("afterprint", dispose, { once: true });
  timer = setTimeout(dispose, 12e4);
  win.focus();
  try {
    win.print();
  } catch (error) {
    dispose();
    throw error;
  }
  return dispose;
}

// src/client/refinements.css
var refinements_default = `
/* The article list remains available while a native Harness conversation is open. */
.qrs-workarea.has-companion > .qrs-layout {
  grid-template-columns: min(var(--qrs-list-width), 38%) 1px minmax(0, 1fr);
}
.qrs-workarea.has-companion > .qrs-layout > .qrs-sidebar { display: flex; }
.qrs-workarea.has-companion > .qrs-layout > .qrs-resize { display: block; }
.qrs-workarea.has-companion .qrs-article { padding-inline: clamp(18px, 3%, 36px); }
.qrs-root .qrs-channel { gap: 9px; }
.qrs-channel-mark { display: inline-flex; align-items: center; justify-content: center; flex-shrink: 0; color: var(--qrs-muted); border-radius: 7px; }
.qrs-channel-mark.curated { color: var(--qrs-fg); }
.qrs-channel-mark.all { color: var(--qrs-fg); }
.qrs-channel-mark.favorites { color: var(--qrs-fg); }
.qrs-root .qrs-filters .qrs-settings-button { width: 30px; height: 30px; padding: 6px; margin-left: auto; border-radius: 7px; color: var(--qrs-muted); }
.qrs-root .qrs-filters .qrs-settings-button:hover { background: var(--qrs-hover); color: var(--qrs-fg); }
.qrs-root .qrs-filters .qrs-settings-button svg { width: 17px; height: 17px; }

/* Keep the reading measure stable while an article is fetched. */
.qrs-article-loading { animation: qrs-skeleton-enter .16s ease .14s both; }
.qrs-skeleton-toolbar { gap: 11px; }
.qrs-skeleton-toolbar .qrs-skeleton-pill { width: 94px; height: 26px; border-radius: 999px; margin-right: 6px; }
.qrs-skeleton-icon { width: 28px; height: 28px; border-radius: 7px; }
.qrs-article-skeleton { padding-top: 34px; }
.qrs-skeleton { background: color-mix(in srgb, var(--qrs-fg) 8%, var(--qrs-bg)); background-image: linear-gradient(100deg, transparent 18%, color-mix(in srgb, var(--qrs-bg) 65%, transparent) 50%, transparent 82%); background-size: 200% 100%; animation: qrs-skeleton-shimmer 1.7s ease-in-out infinite; }
.qrs-skeleton-meta { width: 132px; height: 15px; border-radius: 5px; margin-bottom: 28px; }
.qrs-skeleton-title { width: 82%; height: 29px; border-radius: 6px; margin-bottom: 14px; }
.qrs-skeleton-title.short { width: 56%; margin-bottom: 50px; }
.qrs-skeleton-paragraph { display: grid; gap: 19px; margin-bottom: 51px; }
.qrs-skeleton-paragraph .qrs-skeleton { height: 14px; border-radius: 5px; }
.qrs-skeleton-paragraph .qrs-skeleton:nth-child(2) { width: 93%; }
.qrs-skeleton-paragraph .qrs-skeleton:last-child { width: 67%; }
@keyframes qrs-skeleton-enter { from { opacity: 0; } to { opacity: 1; } }
@keyframes qrs-skeleton-shimmer { from { background-position: 200% 0; } to { background-position: -200% 0; } }
@media (prefers-reduced-motion: reduce) { .qrs-article-loading { animation: none; } .qrs-skeleton { animation: none; background-image: none; } }
.qrs-article-load-error { display: grid; justify-items: start; gap: 9px; width: min(100% - 48px, 480px); margin: clamp(60px, 12vh, 140px) auto; color: var(--qrs-muted); }
.qrs-article-load-error h2 { margin: 7px 0 0; color: var(--qrs-fg); font-size: 19px; }
.qrs-article-load-error p { margin: 0 0 9px; font-size: 13px; }
.qrs-article-load-error button { min-height: 36px; padding: 0 13px; border: 1px solid color-mix(in srgb, var(--qrs-fg) 18%, var(--qrs-bg)); border-radius: 8px; background: transparent; color: var(--qrs-fg); font: inherit; font-size: 12px; cursor: pointer; }
.qrs-article-load-error button:hover { background: color-mix(in srgb, var(--qrs-fg) 5%, var(--qrs-bg)); }

/* Reading surfaces keep their paper/dark theme through hover and selection. */
.qrs-root button.qrs-entry:hover,
.qrs-root .qrs-filters button:hover,
.qrs-root .qrs-icon:hover { background: color-mix(in srgb, var(--qrs-fg) 5%, var(--qrs-bg)); color: var(--qrs-fg); }
.qrs-root button.qrs-entry.qrs-selected { background: color-mix(in srgb, var(--qrs-fg) 8%, var(--qrs-bg)); box-shadow: inset 2px 0 0 color-mix(in srgb, var(--qrs-fg) 58%, var(--qrs-bg)); }
.qrs-root .qrs-filters button[aria-pressed=true] { background: color-mix(in srgb, var(--qrs-fg) 8%, var(--qrs-bg)); }
.qrs-prose::selection, .qrs-prose *::selection, ::highlight(qrs-reading-selection) { background: color-mix(in srgb, var(--qrs-fg) 17%, var(--qrs-bg)); color: var(--qrs-fg); }

/* Searchable, anchored channel switcher. */
.qrs-channel-backdrop { align-items: initial; justify-content: initial; padding: 0; background: transparent; }
.qrs-channel-picker {
  position: absolute; width: min(480px, calc(100vw - 24px)); max-height: min(560px, calc(100vh - 24px));
  padding: 0; gap: 0; border: 1px solid color-mix(in srgb, var(--qrs-fg) 11%, var(--qrs-bg)); border-radius: 12px;
  background: var(--qrs-bg); color: var(--qrs-fg); box-shadow: 0 14px 42px rgba(0,0,0,.13), 0 1px 2px rgba(0,0,0,.04);
}
.qrs-channel-heading { display: flex; align-items: center; justify-content: space-between; padding: 16px 17px 8px; }
.qrs-channel-heading > div { display: flex; flex-direction: column; gap: 2px; }
.qrs-channel-heading strong { font-size: 15px; letter-spacing: -.015em; }
.qrs-channel-heading small { color: var(--qrs-muted); font-size: 11px; }
.qrs-channel-heading .qrs-icon { width: 28px; height: 28px; }
.qrs-channel-top { height: 46px; min-height: 46px; margin: 10px 16px 10px; padding: 0 14px; gap: 10px; border: 1px solid color-mix(in srgb, var(--qrs-fg) 13%, var(--qrs-bg)); border-radius: 9px; color: var(--qrs-muted); background: color-mix(in srgb, var(--qrs-fg) 2%, var(--qrs-bg)); }
.qrs-channel-top:focus-within { border-color: color-mix(in srgb, var(--qrs-fg) 33%, var(--qrs-bg)); box-shadow: none; }
.qrs-root .qrs-channel-top input[type=search] { flex: 1; width: 100%; height: 100%; padding: 0; min-width: 0; border: 0 !important; border-radius: 0; background: transparent !important; color: var(--qrs-fg); outline: 0 !important; box-shadow: none !important; appearance: none; font-size: 13px; }
.qrs-root .qrs-channel-top input[type=search]:focus { border: 0 !important; outline: 0 !important; box-shadow: none !important; }
.qrs-channel-options { padding: 2px 10px 8px; }
.qrs-channel-section { padding: 14px 11px 6px; color: var(--qrs-muted); font-size: 11px; letter-spacing: .02em; }
.qrs-channel-option-wrap { border-radius: 8px; }
.qrs-channel-option { min-height: 50px; padding: 9px 10px; gap: 9px; border-radius: 8px; }
.qrs-channel-option[aria-current=true] { background: color-mix(in srgb, var(--qrs-fg) 8%, var(--qrs-bg)); }
.qrs-channel-option:hover { background: color-mix(in srgb, var(--qrs-fg) 5%, var(--qrs-bg)); }
.qrs-channel-option[aria-current=true]:hover { background: color-mix(in srgb, var(--qrs-fg) 11%, var(--qrs-bg)); }
.qrs-channel-option:focus-visible { outline: 1px solid color-mix(in srgb, var(--qrs-fg) 40%, var(--qrs-bg)); outline-offset: -2px; }
.qrs-channel-option .qrs-channel-mark { background: transparent; }
.qrs-channel-name { font-size: 13px; font-weight: 520; }
.qrs-channel-subtitle { font-size: 11px; }
.qrs-channel-footer { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 9px 14px; border-top: 1px solid color-mix(in srgb, var(--qrs-fg) 9%, var(--qrs-bg)); background: color-mix(in srgb, var(--qrs-fg) 2%, var(--qrs-bg)); }
.qrs-channel-manage, .qrs-channel-close { height: 30px; margin: 0; border: 0; background: transparent; padding: 0 8px; font-size: 12px; border-radius: 7px; }
.qrs-channel-manage:hover, .qrs-channel-close:hover { background: color-mix(in srgb, var(--qrs-fg) 7%, var(--qrs-bg)); }
.qrs-channel-manage svg:last-child { transform: rotate(-90deg); margin-left: 4px; }

/* A wide drag target with a hairline instead of a heavy panel border. */
.qrs-workarea .qrs-companion-divider { position: relative; width: 8px; flex-basis: 8px; background: transparent; }
.qrs-workarea .qrs-companion-divider::after { content: ''; position: absolute; top: 0; bottom: 0; left: calc(50% - .5px); width: 1px; background: color-mix(in srgb, var(--qrs-fg) 12%, var(--qrs-bg)); pointer-events: none; }
.qrs-workarea .qrs-companion-divider:hover,
.qrs-workarea .qrs-companion-divider:focus-visible,
.qrs-workarea .qrs-companion-divider[data-dragging=true] { background: transparent; outline: none; }
.qrs-workarea .qrs-companion-divider:hover::after,
.qrs-workarea .qrs-companion-divider:focus-visible::after,
.qrs-workarea .qrs-companion-divider[data-dragging=true]::after { width: 2px; background: color-mix(in srgb, var(--qrs-fg) 34%, var(--qrs-bg)); }

/* Reading theme also colors the embedded Harness conversation. Host controls stay native. */
.qrs-companion { background: var(--qrs-bg); color: var(--qrs-fg); }
.qrs-root[data-reading-theme]:not([data-reading-theme=auto]) .qrs-companion {
  --dsw-alias-bg-base: var(--qrs-chat-bg);
  --dsw-alias-bg-layer-1: color-mix(in srgb, var(--qrs-chat-fg) 3%, var(--qrs-chat-bg));
  --dsw-alias-bg-layer-2: color-mix(in srgb, var(--qrs-chat-fg) 6%, var(--qrs-chat-bg));
  --dsw-alias-bg-overlay: color-mix(in srgb, var(--qrs-chat-fg) 8%, var(--qrs-chat-bg));
  --dsw-alias-label-primary: var(--qrs-chat-fg);
  --dsw-alias-label-secondary: color-mix(in srgb, var(--qrs-chat-fg) 67%, var(--qrs-chat-bg));
  --dsw-alias-border-l1: color-mix(in srgb, var(--qrs-chat-fg) 12%, var(--qrs-chat-bg));
  --dsw-alias-border-l2: color-mix(in srgb, var(--qrs-chat-fg) 20%, var(--qrs-chat-bg));
  --dsw-alias-brand-primary: var(--qrs-chat-fg);
}
.qrs-companion-header { min-height: 52px; padding: 9px 14px; border-bottom: 1px solid color-mix(in srgb, var(--qrs-fg) 10%, var(--qrs-bg)); }
.qrs-companion-header strong { color: var(--qrs-fg); font-size: 14px; }
.qrs-companion-context { padding: 11px 16px; border-bottom-color: color-mix(in srgb, var(--qrs-fg) 9%, var(--qrs-bg)); color: var(--qrs-muted); }
.qrs-companion-context strong { color: var(--qrs-fg); font-size: 12px; }
.qrs-companion-prompt-anchor { min-width: 0; width: 100%; flex: none; }
.qrs-companion-prompt-strip { display: flex; align-items: center; gap: 5px; min-width: 0; width: 100%; padding: 7px 14px 8px; white-space: nowrap; color: var(--qrs-fg); }
.qrs-companion-prompt-scroll { display: flex; align-items: center; gap: 5px; min-width: 0; flex: 1; overflow-x: auto; overflow-y: hidden; overscroll-behavior-inline: contain; scrollbar-width: none; }
.qrs-companion-prompt-scroll::-webkit-scrollbar { display: none; }
.qrs-native-chat .qrs-companion-prompt-strip button { appearance: none; display: inline-flex; align-items: center; justify-content: center; flex: none; min-height: 34px; padding: 0 11px; border: 0; border-radius: 8px; background: transparent; box-shadow: none; color: var(--qrs-muted); font: inherit; font-size: 12px; font-weight: 500; line-height: 1; white-space: nowrap; cursor: pointer; transition: background-color .14s ease, color .14s ease; }
.qrs-native-chat .qrs-companion-prompt-strip .qrs-companion-prompt-ghost { background: color-mix(in srgb, var(--qrs-fg) 5%, var(--qrs-bg)); color: var(--qrs-fg); }
.qrs-native-chat .qrs-companion-prompt-strip button:hover:not(:disabled) { background: color-mix(in srgb, var(--qrs-fg) 7%, var(--qrs-bg)); color: var(--qrs-fg); }
.qrs-native-chat .qrs-companion-prompt-strip button:active:not(:disabled) { background: color-mix(in srgb, var(--qrs-fg) 11%, var(--qrs-bg)); }
.qrs-native-chat .qrs-companion-prompt-strip button:focus-visible { outline: 1px solid color-mix(in srgb, var(--qrs-fg) 45%, var(--qrs-bg)); outline-offset: -1px; }
.qrs-native-chat .qrs-companion-prompt-strip button:disabled { opacity: .45; cursor: not-allowed; }
.qrs-native-chat .qrs-companion-prompt-strip .qrs-companion-add-prompt { width: 32px; padding: 0; }
.qrs-companion-error { margin: 20px 16px; padding: 18px; border: 1px solid var(--qrs-border); border-radius: 12px; background: var(--qrs-bg-2); color: var(--qrs-fg); }
.qrs-companion-error strong { display: block; font-size: 13px; font-weight: 600; }
.qrs-companion-error p { margin: 7px 0 14px; color: var(--qrs-muted); font-size: 12px; line-height: 1.6; }
.qrs-companion-error button { margin: 0; min-height: 32px; padding: 0 11px; border: 1px solid var(--qrs-border); border-radius: 7px; background: var(--qrs-bg); color: var(--qrs-fg); font: inherit; font-size: 12px; cursor: pointer; }
.qrs-companion-error button:hover { background: var(--qrs-hover); }
.qrs-companion-notice { display: flex; align-items: center; justify-content: space-between; gap: 10px; margin: 10px 16px 0; padding: 9px 11px; border-radius: 8px; background: var(--qrs-bg-2); color: var(--qrs-muted); font-size: 11px; line-height: 1.5; }
.qrs-companion-notice button { display: grid; place-items: center; flex: none; width: 24px; height: 24px; border: 0; border-radius: 5px; background: transparent; color: inherit; cursor: pointer; }
.qrs-companion-notice button:hover { background: var(--qrs-hover); color: var(--qrs-fg); }
.qrs-native-chat { position: relative; }
.qrs-native-chat [data-conversation-scroll] :has(> [data-chat-flow]) { padding-inline: 16px; }
.qrs-companion-opening { position: absolute; inset: 0 0 172px; z-index: 2; display: flex; flex-direction: column; align-items: center; justify-content: center; min-height: 0; padding: 18px 24px 0; overflow: hidden; text-align: center; pointer-events: none; color: var(--qrs-fg); }
.qrs-companion-book { width: 112px; height: 88px; margin-bottom: 22px; color: color-mix(in srgb, var(--qrs-fg) 42%, var(--qrs-bg)); }
.qrs-companion-book svg { display: block; width: 100%; height: 100%; stroke: currentColor; stroke-width: 1.35; stroke-linecap: round; stroke-linejoin: round; }
.qrs-companion-book-spark { color: color-mix(in srgb, #ad7e49 68%, var(--qrs-fg)); stroke: currentColor; }
.qrs-companion-opening-label { color: color-mix(in srgb, #ad7e49 54%, var(--qrs-muted)); font-size: 11px; font-weight: 600; letter-spacing: .12em; }
.qrs-companion-opening h2 { margin: 10px 0 0; color: var(--qrs-fg); font-family: 'Songti SC', 'STSong', 'Noto Serif CJK SC', serif; font-size: clamp(20px, 2vw, 26px); font-weight: 600; line-height: 1.5; letter-spacing: .045em; }
.qrs-companion-opening p { margin: 14px 0 0; color: var(--qrs-muted); font-size: 12px; line-height: 1.9; letter-spacing: .015em; }
@media (max-height: 660px) { .qrs-companion-book { width: 80px; height: 63px; margin-bottom: 10px; } .qrs-companion-opening p { margin-top: 6px; } }
/* Harness centers a blank-session Hero. Embedded reading keeps its native composer at the same bottom position as an active conversation. */
.qrs-native-chat [data-content-phase="hero"] [data-conversation-scroll] { justify-content: flex-end; }
.qrs-native-chat [data-content-phase="hero"] [data-composer-seat] { position: sticky; bottom: 0; z-index: 7; background: var(--qrs-bg); }
.qrs-native-chat [data-content-phase="hero"] [class*="composerHero"] { padding-bottom: 0; }
.qrs-native-chat [data-content-phase="hero"] [class*="composerHero"] > :first-child,
.qrs-native-chat [data-content-phase="hero"] [class*="heroWorkspaceRow"] { display: none; }
.qrs-discover-actions { display: flex; align-items: center; flex: none; gap: 8px; }
.qrs-discover-read { min-height: 32px; padding: 0 11px; border: 0; border-radius: 7px; background: transparent; color: var(--qrs-fg); font: inherit; font-size: 12px; font-weight: 600; cursor: pointer; }
.qrs-discover-read:hover { background: var(--qrs-hover); }
.qrs-discover-subscribed { color: var(--qrs-muted); font-size: 11px; white-space: nowrap; }

/* The subscription library uses the active reading palette, including focus and hover states. */
.qrs-root .qmrss-dialog.qrs-discover {
  --qrs-discover-tint: color-mix(in srgb, var(--qrs-fg) 3%, var(--qrs-bg));
  --qrs-discover-hover: color-mix(in srgb, var(--qrs-fg) 5%, var(--qrs-bg));
  background: var(--qrs-bg); color: var(--qrs-fg);
  border: 1px solid color-mix(in srgb, var(--qrs-fg) 12%, var(--qrs-bg));
  box-shadow: 0 18px 55px rgba(0,0,0,.16), 0 1px 2px rgba(0,0,0,.05);
}
.qrs-discover-head p, .qrs-discover-info > span, .qrs-discover-filter-line, .qrs-discover-foot { color: var(--qrs-muted); }
.qrs-root .qrs-discover-search { height: 44px; background: var(--qrs-discover-tint); border: 1px solid color-mix(in srgb, var(--qrs-fg) 12%, var(--qrs-bg)); color: var(--qrs-muted); transition: border-color .14s ease, background-color .14s ease; }
.qrs-root .qrs-discover-search:focus-within { border-color: color-mix(in srgb, var(--qrs-fg) 45%, var(--qrs-bg)); background: var(--qrs-bg); box-shadow: none; outline: none; }
.qrs-root .qmrss-dialog .qrs-discover-search input, .qrs-root .qmrss-dialog .qrs-discover-search input:focus-visible { min-width: 0; height: 100%; padding: 0; border: 0 !important; border-radius: 0; background: transparent !important; box-shadow: none !important; outline: none !important; color: var(--qrs-fg); }
.qrs-root .qmrss-dialog .qrs-discover-search input::placeholder { color: var(--qrs-muted); opacity: .8; }
.qrs-root .qrs-discover-categories button { min-height: 34px; color: var(--qrs-muted); }
.qrs-root .qrs-discover-categories button:hover { background: var(--qrs-discover-hover); color: var(--qrs-fg); }
.qrs-root .qrs-discover-categories button.active, .qrs-root .qrs-discover-categories button.active:hover { background: color-mix(in srgb, var(--qrs-fg) 8%, var(--qrs-bg)); color: var(--qrs-fg); }
.qrs-root .qmrss-dialog .qrs-discover-filter-line select { min-height: 32px; color: var(--qrs-fg); }
.qrs-root .qmrss-dialog .qrs-discover-filter-line select:hover:not(:disabled) { background: var(--qrs-discover-hover); }
.qrs-root .qrs-discover-row { border-bottom: 1px solid color-mix(in srgb, var(--qrs-fg) 9%, var(--qrs-bg)); transition: background-color .14s ease; }
.qrs-root .qrs-discover-row:hover, .qrs-root .qrs-discover-row:focus-within { background: var(--qrs-discover-tint); }
.qrs-root .qrs-discover-avatar { background: color-mix(in srgb, var(--qrs-fg) 6%, var(--qrs-bg)); color: var(--qrs-muted); }
.qrs-root .qrs-discover-add { min-height: 34px; border-color: color-mix(in srgb, var(--qrs-fg) 16%, var(--qrs-bg)); color: var(--qrs-fg); }
.qrs-root .qrs-discover-add:hover:not(:disabled), .qrs-root .qrs-discover-read:hover { background: var(--qrs-discover-hover); }
.qrs-root .qrs-discover-foot { border-top: 1px solid color-mix(in srgb, var(--qrs-fg) 10%, var(--qrs-bg)); background: var(--qrs-discover-tint); }
.qrs-root .qrs-discover-results { scrollbar-width: thin; scrollbar-color: color-mix(in srgb, var(--qrs-fg) 20%, transparent) transparent; }
.qrs-root .qrs-discover-results::-webkit-scrollbar { width: 6px; }
.qrs-root .qrs-discover-results::-webkit-scrollbar-thumb { border-radius: 99px; background: color-mix(in srgb, var(--qrs-fg) 20%, transparent); }
@media (prefers-reduced-motion: reduce) { .qrs-native-chat .qrs-companion-prompt-strip button, .qrs-root .qrs-discover-row, .qrs-root .qrs-discover-search { transition: none; } }
.qrs-native-chat :is(textarea,[contenteditable=true],[role=textbox]) { color: var(--qrs-fg); }
.qrs-native-chat button[aria-label="\u53D1\u9001\u6D88\u606F"] { background: var(--qrs-fg); color: var(--qrs-bg); }
.qrs-native-chat button[aria-label="\u53D1\u9001\u6D88\u606F"]:hover { background: color-mix(in srgb, var(--qrs-fg) 83%, var(--qrs-bg)); color: var(--qrs-bg); }

.qrs-root :is(.qrs-list, .qrs-reader, .qrs-channel-options, .qrs-settings-content, .qrs-native-chat, .qrs-native-chat *) { scrollbar-width: thin; scrollbar-color: color-mix(in srgb, var(--qrs-fg) 18%, transparent) transparent; }
.qrs-root :is(.qrs-list, .qrs-reader, .qrs-channel-options, .qrs-settings-content, .qrs-native-chat, .qrs-native-chat *)::-webkit-scrollbar { width: 6px; height: 6px; }
.qrs-root :is(.qrs-list, .qrs-reader, .qrs-channel-options, .qrs-settings-content, .qrs-native-chat, .qrs-native-chat *)::-webkit-scrollbar-thumb { border-radius: 99px; background: color-mix(in srgb, var(--qrs-fg) 18%, transparent); }
.qrs-root :is(.qrs-list, .qrs-reader, .qrs-channel-options, .qrs-settings-content, .qrs-native-chat, .qrs-native-chat *)::-webkit-scrollbar-thumb:hover { background: color-mix(in srgb, var(--qrs-fg) 31%, transparent); }
.qrs-root :is(.qrs-list, .qrs-reader, .qrs-channel-options, .qrs-settings-content, .qrs-native-chat, .qrs-native-chat *)::-webkit-scrollbar-track { background: transparent; }

/* A quiet, host-themed settings workspace with a stable side navigation. */
.qrs-settings-backdrop { background: rgba(17,17,17,.38); }
.qrs-settings-page { width: min(980px, 100%); height: min(810px, 100%); border-radius: 16px; background: var(--dsw-alias-bg-base); box-shadow: 0 22px 70px rgba(0,0,0,.20); }
.qrs-settings-head { flex: none; padding: 20px 24px; border-bottom: 1px solid var(--qrs-border); }
.qrs-settings-head > div { display: flex; align-items: center; gap: 12px; }
.qrs-settings-head span { padding-right: 12px; border-right: 1px solid var(--qrs-border); font-size: 10px; font-weight: 700; letter-spacing: .18em; color: var(--qrs-muted); }
.qrs-settings-head strong { font-size: 17px; letter-spacing: -.025em; }
.qrs-settings-body { display: grid; grid-template-columns: 190px minmax(0,1fr); flex: 1; min-height: 0; }
.qrs-settings-tabs { display: flex; flex-direction: column; align-items: stretch; gap: 3px; padding: 23px 12px; border: 0; border-right: 1px solid var(--qrs-border); background: var(--dsw-alias-bg-layer-1); }
.qrs-settings-nav-caption { padding: 0 11px 10px; color: var(--qrs-muted); font-size: 11px; }
.qrs-settings-tabs button { display: flex; align-items: center; gap: 10px; padding: 10px 11px; font-size: 13px; text-align: left; border-radius: 8px; }
.qrs-settings-tabs button:hover { background: var(--qrs-hover); color: var(--qrs-fg); }
.qrs-settings-tabs button[aria-current=page] { background: var(--dsw-alias-bg-base); color: var(--qrs-fg); box-shadow: 0 0 0 1px var(--qrs-border); font-weight: 600; }
.qrs-settings-content { min-width: 0; padding: 30px clamp(22px, 4%, 42px) 40px; background: var(--dsw-alias-bg-base); }
.qrs-settings-content section { gap: 18px; }
.qrs-settings-intro { margin-bottom: 7px; }
.qrs-settings-intro h2 { margin: 0 0 4px; font-size: 24px; font-weight: 650; letter-spacing: -.035em; }
.qrs-settings-intro p { margin: 0; color: var(--qrs-muted); font-size: 13px; }
.qrs-settings-card { padding: 20px; border: 1px solid var(--qrs-border); border-radius: 12px; background: var(--dsw-alias-bg-base); }
.qrs-settings-card-head { margin-bottom: 18px; }
.qrs-settings-content .qrs-settings-card h3 { margin: 0; font-size: 14px; font-weight: 620; letter-spacing: -.01em; }
.qrs-settings-card-head p, .qrs-settings-hint { margin: 4px 0 0; color: var(--qrs-muted); font-size: 12px; line-height: 1.6; }
.qrs-settings-reading-card .qrs-reading-settings-fields { max-width: none; gap: 0; }
.qrs-settings-reading-card .qrs-reading-setting { display: grid; grid-template-columns: 110px minmax(0,1fr) 58px; align-items: center; gap: 10px; min-height: 56px; padding: 10px 0; border-bottom: 1px solid var(--qrs-border); font-size: 12px; }
.qrs-settings-reading-card .qrs-reading-setting > span:first-child { color: var(--qrs-muted); }
.qrs-settings-reading-card .qrs-reading-setting select { grid-column: 2 / 4; height: 34px; max-width: 300px; padding: 0 10px; border: 1px solid var(--qrs-border); border-radius: 7px; background: var(--qrs-bg); color: var(--qrs-fg); font: inherit; }
.qrs-settings-reading-card .qrs-reading-setting output { grid-column: 3; grid-row: 1; text-align: right; font-size: 11px; color: var(--qrs-muted); }
.qrs-settings-reading-card .qrs-reading-setting input[type=range] { grid-column: 2; grid-row: 1; accent-color: var(--qrs-fg); }
.qrs-settings-reading-card .qrs-reading-setting-check { border: 0; }
.qrs-settings-reading-card .qrs-reading-reset { margin-top: 13px; padding: 5px 0; border: 0; background: none; color: var(--qrs-muted); font-size: 12px; cursor: pointer; }
.qrs-settings-reading-card .qrs-reading-reset:hover { color: var(--qrs-fg); }
.qrs-segmented { display: inline-flex; align-items: center; gap: 2px; padding: 3px; border: 1px solid var(--qrs-border); border-radius: 8px; background: var(--qrs-bg-2); width: max-content; max-width: 100%; }
.qrs-segmented button, .qrs-settings-content .qrs-segmented button { min-width: 37px; height: 28px; padding: 0 10px; border: 0; border-radius: 5px; background: transparent; color: var(--qrs-muted); font: inherit; font-size: 11px; cursor: pointer; white-space: nowrap; }
.qrs-segmented button[aria-pressed=true], .qrs-settings-content .qrs-segmented button[aria-pressed=true] { background: var(--dsw-alias-bg-base); color: var(--qrs-fg); box-shadow: 0 1px 3px rgba(0,0,0,.08); font-weight: 600; }
.qrs-settings-reading-card .qrs-segmented { grid-column: 2 / 4; }
.qrs-settings-reading-card .qrs-theme-setting { display: block; padding: 18px 0; }
.qrs-settings-reading-card .qrs-theme-setting > span { display: block; margin-bottom: 12px; }
.qrs-theme-options { display: grid; grid-template-columns: repeat(7,minmax(0,1fr)); gap: 8px; }
.qrs-theme-options button { display: flex; flex-direction: column; align-items: stretch; gap: 6px; min-width: 0; padding: 5px; border: 1px solid var(--qrs-border); border-radius: 8px; background: transparent; color: var(--qrs-muted); font: inherit; font-size: 10px; text-align: center; cursor: pointer; }
.qrs-theme-options button[aria-pressed=true] { border-color: var(--qrs-fg); color: var(--qrs-fg); }
.qrs-theme-swatch { display: grid; place-items: center; height: 44px; border-radius: 5px; font-family: Georgia,serif; font-size: 15px; }
.qrs-theme-swatch-auto { background: var(--dsw-alias-bg-layer-2); color: var(--qrs-fg); }
.qrs-switch { position: relative; display: inline-flex; align-items: center; cursor: pointer; }
.qrs-switch input { position: absolute; opacity: 0; width: 1px; height: 1px; }
.qrs-switch span { display: block; width: 34px; height: 20px; border-radius: 999px; background: var(--qrs-border-strong); transition: background .15s; }
.qrs-switch span::after { content: ''; display: block; width: 16px; height: 16px; margin: 2px; border-radius: 50%; background: white; box-shadow: 0 1px 2px rgba(0,0,0,.18); transition: transform .15s; }
.qrs-switch input:checked + span { background: var(--qrs-fg); }
.qrs-switch input:checked + span::after { transform: translateX(14px); }
.qrs-switch input:focus-visible + span { outline: 1px solid var(--qrs-accent); outline-offset: 2px; }
.qrs-settings-toggle-row { display: flex; align-items: center; justify-content: space-between; gap: 20px; }
.qrs-settings-toggle-row p { margin: 4px 0 0; color: var(--qrs-muted); font-size: 12px; }
.qrs-note-card + .qrs-note-card { margin-top: 14px; }
.qrs-note-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 14px; }
.qrs-note-head .qrs-settings-card-head { margin-bottom: 12px; }
.qrs-note-state { flex: none; padding: 2px 9px; border: 1px solid var(--qrs-border); border-radius: 999px; color: var(--qrs-muted); font-size: 11px; line-height: 1.7; }
.qrs-note-state.is-set { color: var(--qrs-accent); border-color: color-mix(in srgb, var(--qrs-accent) 35%, var(--qrs-border)); }
.qrs-note-field { display: grid; gap: 6px; margin-top: 6px; }
.qrs-note-field label { color: var(--qrs-muted); font-size: 12px; }
.qrs-note-row { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.qrs-note-row input { flex: 1 1 240px; min-width: 0; height: 36px; padding: 0 10px; border: 1px solid var(--qrs-border); border-radius: 7px; background: var(--qrs-bg); color: var(--qrs-fg); font: inherit; font-size: 12px; }
.qrs-note-row input:focus { outline: 1px solid var(--qrs-accent); }
.qrs-settings-content .qrs-note-row button { flex: none; height: 34px; padding: 0 11px; border: 1px solid var(--qrs-border); border-radius: 7px; background: transparent; color: var(--qrs-fg); font: inherit; font-size: 12px; cursor: pointer; }
.qrs-settings-content .qrs-note-row button:hover { background: var(--qrs-hover); }
.qrs-settings-content .qrs-note-row button:disabled { opacity: .55; cursor: default; }
.qrs-settings-content .qrs-note-row button.qrs-note-clear { color: var(--qrs-muted); border-color: transparent; }
.qrs-settings-hint a { color: var(--qrs-accent); }
.qrs-settings-url { display: grid; grid-template-columns: 90px minmax(0,1fr); align-items: center; gap: 10px; color: var(--qrs-muted); font-size: 12px; }
.qrs-settings-url input { height: 38px; min-width: 0; padding: 0 11px; border: 1px solid var(--qrs-border); border-radius: 7px; background: var(--qrs-bg); color: var(--qrs-fg); font: inherit; font-size: 12px; }
.qrs-settings-url input:focus { outline: 1px solid var(--qrs-accent); }
.qrs-settings-source-head { display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; }
.qrs-settings-source-actions { display: flex; gap: 6px; flex-wrap: wrap; justify-content: flex-end; }
.qrs-settings-source-actions button { display: inline-flex; align-items: center; gap: 5px; height: 32px; padding: 0 9px; border: 1px solid var(--qrs-border); border-radius: 7px; background: transparent; color: var(--qrs-fg); font: inherit; font-size: 11px; cursor: pointer; }
.qrs-settings-source-actions button:hover { background: var(--qrs-hover); }
.qrs-settings-import { padding: 15px; margin-bottom: 14px; border: 1px solid var(--qrs-border); border-radius: 9px; background: var(--qrs-bg-2); }
.qrs-settings-content .qrs-opml-import { display: grid; gap: 9px; border: 0; padding: 0; }
.qrs-opml-import legend { padding: 0 0 8px; font-size: 12px; font-weight: 600; }
.qrs-opml-import input, .qrs-opml-import textarea { width: 100%; min-width: 0; padding: 8px 10px; border: 1px solid var(--qrs-border); border-radius: 7px; background: var(--qrs-bg); color: var(--qrs-fg); font: inherit; font-size: 12px; }
.qrs-opml-import input[type=file] { border-style: dashed; }
.qrs-opml-import .qmrss-btn { width: max-content; }
.qrs-opml-results { max-height: 200px; overflow: auto; }
.qrs-opml-results label { display: block; padding: 5px; font-size: 12px; }
.qrs-settings-about-brand { display: flex; gap: 14px; align-items: center; }
.qrs-settings-about-brand > span { display: grid; place-items: center; width: 44px; height: 44px; border-radius: 12px; background: var(--qrs-fg); color: var(--qrs-bg); font-size: 21px; font-family: Georgia,serif; }
.qrs-settings-about-brand p, .qrs-settings-about-card > p { margin: 4px 0 0; font-size: 12px; color: var(--qrs-muted); }
.qrs-settings-links { display: grid; grid-template-columns: repeat(2,minmax(0,1fr)); gap: 8px; }
.qrs-settings-links a { display: flex; justify-content: space-between; align-items: center; gap: 8px; padding: 10px 11px; border: 1px solid var(--qrs-border); border-radius: 8px; color: var(--qrs-fg); font-size: 12px; text-decoration: none; }
.qrs-settings-links a:hover { background: var(--qrs-hover); text-decoration: none; }
.qrs-settings-support { display: grid; grid-template-columns: repeat(2,minmax(0,1fr)); gap: 12px; margin: 0; }
.qrs-settings-support > div { min-width: 0; }
.qrs-settings-support p { margin: 4px 0 15px; color: var(--qrs-muted); font-size: 12px; }
.qrs-settings-support img { width: 140px; height: 140px; border: 1px solid var(--qrs-border); border-radius: 8px; background: white; }
.qrs-settings-footer { flex: none; min-height: 62px; padding: 12px 23px; background: var(--dsw-alias-bg-base); }
.qrs-settings-footer button { min-width: 86px; height: 34px; background: var(--qrs-fg); color: var(--qrs-bg); font-size: 12px; }

/* Manage feeds as a searchable list, with actions only where they are useful. */
.qrs-subscriptions { display: block !important; }
.qrs-subscriptions-toolbar { display: flex; gap: 8px; align-items: center; justify-content: space-between; }
.qrs-subscriptions-search { display: flex; align-items: center; gap: 8px; flex: 1; min-width: 0; height: 42px; padding: 0 12px; border: 1px solid var(--qrs-border); border-radius: 8px; color: var(--qrs-muted); }
.qrs-subscriptions-search:focus-within { border-color: color-mix(in srgb, var(--qrs-fg) 34%, var(--qrs-border)); }
.qrs-subscriptions-search input { min-width: 0; flex: 1; height: 100%; border: 0; outline: 0; background: transparent; color: var(--qrs-fg); font: inherit; font-size: 12px; }
.qrs-root .qrs-settings-page .qrs-subscriptions-search input:focus-visible { outline: none; box-shadow: none; border: 0; }
.qrs-subscriptions-selection { display: flex; justify-content: space-between; align-items: center; padding: 8px 0 4px; color: var(--qrs-muted); font-size: 11px; }
.qrs-subscriptions-selection button { border: 0; background: transparent; color: var(--qrs-muted); padding: 3px 0; font: inherit; cursor: pointer; }
.qrs-subscriptions-selection button:hover { color: var(--qrs-fg); }
.qrs-subscriptions-list { max-height: 310px; overflow-y: auto; }
.qrs-subscription-row { display: flex; align-items: center; gap: 10px; min-height: 64px; padding: 8px 2px; border-bottom: 1px solid var(--qrs-border); }
.qrs-subscription-row input[type=checkbox] { accent-color: var(--qrs-fg); }
.qrs-subscription-avatar { flex: 0 0 31px; width: 31px; height: 31px; display: grid; place-items: center; border-radius: 8px; background: var(--qrs-bg-2); font-size: 13px; font-weight: 600; }
.qrs-subscription-copy { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 3px; }
.qrs-subscription-copy strong { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 12px; font-weight: 600; }
.qrs-subscription-copy > span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--qrs-muted); font-size: 11px; }
.qrs-subscription-copy small { color: var(--dsw-alias-state-error-primary); font-size: 11px; }
.qrs-subscription-actions { display: flex; gap: 2px; }
.qrs-subscription-actions button, .qrs-subscription-editor > div:first-child button { display: grid; place-items: center; width: 29px; height: 29px; padding: 0; border: 0; border-radius: 6px; background: transparent; color: var(--qrs-muted); cursor: pointer; }
.qrs-subscription-actions button:hover, .qrs-subscription-editor > div:first-child button:hover { background: var(--qrs-hover); color: var(--qrs-fg); }
.qrs-subscriptions-empty { padding: 36px 8px; color: var(--qrs-muted); text-align: center; font-size: 12px; }
.qrs-subscriptions-batch { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; padding: 10px; margin: 8px 0; border: 1px solid var(--qrs-border); border-radius: 8px; background: var(--qrs-bg-2); }
.qrs-subscriptions-batch strong { margin-right: 4px; font-size: 11px; }
.qrs-subscriptions-batch label { display: flex; align-items: center; gap: 5px; min-width: 150px; flex: 1; padding: 0 7px; border: 1px solid var(--qrs-border); border-radius: 6px; background: var(--qrs-bg); }
.qrs-subscriptions-batch input { width: 100%; height: 28px; border: 0; outline: 0; background: transparent; color: var(--qrs-fg); font-size: 11px; }
.qrs-subscriptions-batch button, .qrs-subscriptions-confirm button, .qrs-subscription-editor-actions button { display: inline-flex; align-items: center; gap: 4px; min-height: 28px; padding: 0 8px; border: 1px solid var(--qrs-border); border-radius: 6px; background: var(--qrs-bg); color: var(--qrs-fg); font: inherit; font-size: 11px; cursor: pointer; }
.qrs-subscriptions-batch button.danger, .qrs-subscriptions-confirm button.danger { color: var(--dsw-alias-state-error-primary); }
.qrs-subscriptions-batch button.icon { width: 28px; justify-content: center; padding: 0; }
.qrs-subscriptions-confirm { display: flex; align-items: center; flex-wrap: wrap; gap: 8px; padding: 10px; border: 1px solid var(--qrs-border); border-radius: 7px; font-size: 11px; }
.qrs-subscription-editor-backdrop { position: fixed; inset: 0; z-index: 70; display: grid; place-items: center; padding: 20px; background: rgba(0,0,0,.35); }
.qrs-subscription-editor { display: grid; gap: 16px; width: min(430px, 100%); max-height: min(600px,90vh); overflow: auto; padding: 22px; border: 1px solid var(--qrs-border); border-radius: 13px; background: var(--dsw-alias-bg-base); box-shadow: 0 18px 54px rgba(0,0,0,.17); color: var(--qrs-fg); }
.qrs-subscription-editor > div:first-child { display: flex; align-items: center; justify-content: space-between; font-size: 13px; }
.qrs-subscription-editor label { display: grid; gap: 4px; color: var(--qrs-muted); font-size: 11px; }
.qrs-subscription-editor input, .qrs-subscription-editor textarea { width: 100%; min-height: 42px; padding: 10px 12px; border: 1px solid var(--qrs-border); border-radius: 8px; background: var(--dsw-alias-bg-base); color: var(--dsw-alias-label-primary); font: inherit; font-size: 13px; }
.qrs-root .qrs-subscription-editor :is(input,textarea):focus-visible { outline: 0; box-shadow: none; border-color: var(--dsw-alias-label-secondary); }
.qrs-subscription-editor textarea { resize: vertical; line-height: 1.5; }
.qrs-subscription-editor p { margin: 0; color: var(--qrs-muted); font-size: 12px; line-height: 1.5; }
.qrs-subscription-editor-actions { display: flex; justify-content: flex-end; gap: 6px; }
.qrs-subscription-editor-actions button:last-child { background: var(--qrs-fg); color: var(--qrs-bg); }
.qrs-subscription-editor-actions button { min-height: 36px; padding: 0 13px; }
.qrs-group-manager { margin-top: 20px; }
.qrs-group-heading { display: flex; justify-content: space-between; padding: 0 2px 8px; font-size: 12px; }
.qrs-group-heading span, .qrs-group-row small { color: var(--qrs-muted); font-size: 11px; }
.qrs-group-row { display: flex; align-items: center; gap: 9px; min-height: 40px; border-top: 1px solid var(--qrs-border); color: var(--qrs-fg); font-size: 12px; }
.qrs-group-row span { flex: 1; }
.qrs-group-row button, .qrs-prompt-row button { display: grid; place-items: center; width: 32px; height: 32px; border: 0; border-radius: 7px; background: transparent; color: var(--qrs-muted); cursor: pointer; }
.qrs-group-row button:hover, .qrs-prompt-row button:hover { background: var(--qrs-hover); color: var(--qrs-fg); }
.qrs-prompt-add { display: inline-flex; align-items: center; gap: 5px; height: 36px; padding: 0 12px; border: 1px solid var(--qrs-border); border-radius: 8px; background: transparent; color: var(--qrs-fg); font: inherit; font-size: 12px; cursor: pointer; }
.qrs-prompt-add:hover { background: var(--qrs-hover); }
.qrs-prompt-row { display: flex; align-items: center; gap: 3px; min-height: 58px; border-top: 1px solid var(--qrs-border); }
.qrs-prompt-row > div { display: grid; gap: 4px; flex: 1; min-width: 0; }
.qrs-prompt-row strong { font-size: 12px; }
.qrs-prompt-row span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--qrs-muted); font-size: 11px; }

@container (max-width: 820px) {
  .qrs-workarea.has-companion { flex-direction: column; }
  .qrs-workarea.has-companion > .qrs-layout { flex: 1; min-height: 220px; grid-template-columns: min(var(--qrs-list-width), 38%) 1px minmax(0,1fr); }
  .qrs-workarea.has-companion .qrs-companion-divider { flex: 0 0 8px; width: 100%; cursor: row-resize; }
  .qrs-workarea.has-companion .qrs-companion-divider::after { top: calc(50% - .5px); bottom: auto; left: 0; right: 0; width: 100%; height: 1px; }
  .qrs-workarea.has-companion .qrs-companion-divider:hover::after,
  .qrs-workarea.has-companion .qrs-companion-divider:focus-visible::after,
  .qrs-workarea.has-companion .qrs-companion-divider[data-dragging=true]::after { width: 100%; height: 2px; }
  .qrs-workarea.has-companion .qrs-companion { width: 100%; flex: 0 0 var(--qrs-companion-width,44%); min-height: 170px; }
  .qrs-settings-page { width: min(900px,100%); }
}
@container (max-width: 700px) {
  .qrs-settings-body { grid-template-columns: 1fr; grid-template-rows: auto minmax(0,1fr); }
  .qrs-settings-tabs { flex-direction: row; gap: 4px; padding: 8px 12px; border-right: 0; border-bottom: 1px solid var(--qrs-border); overflow-x: auto; }
  .qrs-settings-nav-caption { display: none; }
  .qrs-settings-tabs button { white-space: nowrap; padding: 8px; }
  .qrs-settings-content { padding: 22px; }
  .qrs-theme-options { grid-template-columns: repeat(4,minmax(0,1fr)); }
}
@container (max-width: 460px) {
  .qrs-workarea.has-companion > .qrs-layout { grid-template-columns: minmax(0,1fr); }
  .qrs-workarea.has-companion > .qrs-layout > .qrs-sidebar, .qrs-workarea.has-companion > .qrs-layout > .qrs-resize { display: none; }
  .qrs-settings-page { border-radius: 0; height: 100%; }
  .qrs-settings-head { padding: 14px 16px; }
  .qrs-settings-content { padding: 18px 16px; }
  .qrs-settings-reading-card .qrs-reading-setting { grid-template-columns: 80px minmax(0,1fr) 48px; }
  .qrs-settings-source-head, .qrs-subscriptions-toolbar { flex-direction: column; align-items: stretch; }
  .qrs-settings-source-actions { justify-content: flex-start; }
  .qrs-settings-support { grid-template-columns: 1fr; }
}
.qrs-podscribe{flex:1;min-height:0;display:flex;flex-direction:column;padding:0 18px 14px;color:var(--qrs-fg)}
.qrs-podscribe-search{display:flex;align-items:center;gap:8px;border:1px solid var(--qrs-border);border-radius:7px;padding:5px 8px;background:var(--qrs-bg)}
.qrs-podscribe-search input{flex:1;min-width:0;border:0;outline:0;background:transparent;color:inherit;font:inherit}
.qrs-podscribe-search:focus-within{outline:1px solid var(--qrs-accent);outline-offset:1px}
.qrs-podscribe-search button,.qrs-podscribe-row button,.qrs-podscribe-next{border:0;border-radius:5px;padding:6px 10px;background:var(--qrs-hover);color:var(--qrs-fg);cursor:pointer}
.qrs-podscribe-search button:disabled,.qrs-podscribe-row button:disabled{opacity:.5;cursor:default}
.qrs-podscribe-hint{font-size:12px;color:var(--qrs-muted);line-height:1.5}
.qrs-podscribe-error{font-size:12px;color:var(--dsw-alias-state-error-primary)}
.qrs-podscribe-list{overflow:auto;flex:1;min-height:0}
.qrs-podscribe-list h4{margin:12px 0}
.qrs-podscribe-row{display:flex;align-items:center;gap:12px;padding:10px 2px;border-bottom:1px solid var(--qrs-border)}
.qrs-podscribe-row>div,.qrs-podscribe-row>span{min-width:0;flex:1}
.qrs-podscribe-row strong,.qrs-podscribe-row small{display:block}
.qrs-podscribe-row strong{font-size:13px;line-height:1.4}
.qrs-podscribe-row small{font-size:11px;color:var(--qrs-muted);margin-top:3px}
.qrs-podscribe-show{width:100%;text-align:left;background:transparent;color:var(--qrs-fg);border:0;cursor:pointer}
.qrs-podscribe-show:hover{background:var(--qrs-hover)}
.qrs-podscribe-show img{width:36px;height:36px;object-fit:cover;border-radius:5px}
.qrs-podscribe-back{align-self:flex-start;border:0;background:transparent;color:var(--qrs-muted);cursor:pointer;padding:5px 0}
.qrs-podscribe-next{display:block;margin:12px auto}

/* The selected passage belongs inside the native composer card, separate from its draft. */
.qrs-companion-quote-anchor { flex: none; min-width: 0; width: 100%; }
.qrs-companion-quote-anchor:empty { display: none; }
.qrs-companion-quote { margin: 12px 14px 4px; padding: 9px 11px; border: 0; border-radius: 8px; background: color-mix(in srgb, var(--qrs-fg) 5%, var(--qrs-bg)); color: var(--qrs-fg); }
.qrs-companion-quote-heading { display: flex; align-items: center; gap: 8px; min-width: 0; font-size: 11px; line-height: 1.5; }
.qrs-companion-quote-heading strong { font-weight: 500; }
.qrs-companion-quote-heading span { margin-left: auto; color: var(--qrs-muted); font-size: 10px; }
.qrs-companion-quote-heading button { display: grid; place-items: center; flex: none; width: 30px; height: 30px; padding: 0; }
.qrs-native-chat .qrs-companion-quote button { appearance: none; border: 0; border-radius: 6px; background: transparent; color: var(--qrs-muted); box-shadow: none; font: inherit; cursor: pointer; }
.qrs-native-chat .qrs-companion-quote button:hover:not(:disabled) { background: color-mix(in srgb, var(--qrs-fg) 7%, var(--qrs-bg)); color: var(--qrs-fg); }
.qrs-native-chat .qrs-companion-quote button:active:not(:disabled) { background: color-mix(in srgb, var(--qrs-fg) 11%, var(--qrs-bg)); }
.qrs-native-chat .qrs-companion-quote button:focus-visible { outline: 1px solid color-mix(in srgb, var(--qrs-fg) 45%, var(--qrs-bg)); outline-offset: -1px; }
.qrs-native-chat .qrs-companion-quote button:disabled { opacity: .45; cursor: not-allowed; }
.qrs-companion-quote blockquote { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; overflow: hidden; margin: 3px 0 0; padding: 0; border: 0; color: var(--qrs-fg); font-size: 12px; line-height: 1.65; white-space: pre-wrap; overflow-wrap: anywhere; }
.qrs-companion-quote blockquote.is-expanded { display: block; max-height: 160px; overflow-y: auto; }
.qrs-native-chat .qrs-companion-quote .qrs-companion-quote-expand { min-height: 28px; margin: 3px 0 -3px; padding: 0 4px; font-size: 11px; }

/* Link collection keeps the existing reader palette and list density. */
.qrs-collection-panel{display:flex;flex-direction:column;gap:12px;padding:14px 16px;height:100%;min-height:0;box-sizing:border-box}
.qrs-collection-heading{display:flex;align-items:center;justify-content:space-between;gap:8px}
.qrs-collection-heading h2{font-size:16px;margin:0}
.qrs-collection-disclosure,.qrs-original-title{font-size:12px;line-height:1.6;color:var(--qrs-muted);margin:0}
.qrs-collection-submit{display:flex;align-items:center;gap:6px}
.qrs-collection-submit input{min-width:0;flex:1;min-height:42px;box-sizing:border-box;border:1px solid var(--qrs-border);border-radius:6px;background:var(--qrs-bg);color:var(--qrs-fg);padding:8px 10px;font:inherit;font-size:13px}
.qrs-collection-submit input:focus-visible{outline:1px solid var(--qrs-accent);outline-offset:2px}
.qrs-collection-button{min-height:40px;border:1px solid var(--qrs-border);border-radius:6px;padding:8px 12px;background:var(--qrs-bg);color:var(--qrs-fg);font:inherit;cursor:pointer}
.qrs-collection-button:disabled{opacity:.5;cursor:default}
.qrs-collection-toggle{display:flex;align-items:center;gap:8px;margin:14px 0}
.qrs-collection-jobs{flex:1;min-height:0;overflow:auto}
.qrs-collection-job{display:flex;align-items:center;gap:8px;padding:13px 0;border-bottom:1px solid var(--qrs-border);width:auto;text-align:left;background:transparent}
.qrs-collection-job>div:first-child{min-width:0;flex:1}
.qrs-collection-job h3{margin:0 0 6px;font-size:15px;font-weight:550;line-height:1.5;overflow-wrap:anywhere}
.qrs-collection-job small{color:var(--qrs-muted);font-size:12px}
.qrs-collection-job-actions{display:flex;gap:2px}
.qrs-collection-error{font-size:12px;color:var(--dsw-alias-state-error-primary);overflow-wrap:anywhere}
.qrs-root .qrs-link-menu{position:fixed;right:auto;z-index:120;min-width:215px}
.qrs-original-title{margin:-12px 0 22px}

/* Labs follows Obsidian's setting rows: information left, controls right. */
.qrs-settings-content section.qrs-lab-settings { display:block; }
.qrs-lab-settings .qrs-settings-intro { margin-bottom: 12px; }
.qrs-lab-settings .qrs-settings-intro h2 { font-size: 20px; }
.qrs-lab-rows { max-width: 840px; }
.qrs-lab-row { display:flex; align-items:center; justify-content:space-between; gap:24px; padding:16px 0; border-bottom:1px solid var(--qrs-border); }
.qrs-lab-info { flex:1; min-width:0; }
.qrs-lab-info h3 { margin:0; font-size:14px; font-weight:600; }
.qrs-lab-info p { margin:6px 0 0; color:var(--qrs-muted); font-size:12px; line-height:1.65; }
.qrs-lab-controls { display:flex; align-items:center; gap:8px; flex:0 1 370px; min-width:0; }
.qrs-lab-controls input { width:100%; min-width:0; height:42px; box-sizing:border-box; padding:0 12px; border:1px solid var(--qrs-border); border-radius:6px; background:var(--qrs-bg); color:var(--qrs-fg); font:inherit; font-size:13px; }
.qrs-lab-controls input:focus-visible { outline:1px solid var(--qrs-accent); outline-offset:2px; }
.qrs-lab-row .qrs-collection-button { flex-shrink:0; white-space:nowrap; font-size:13px; min-height:42px; }
.qrs-lab-switch { min-width:44px; min-height:44px; justify-content:center; flex-shrink:0; }
.qrs-lab-switch:has(input:disabled) { opacity:.45; cursor:default; }
.qrs-lab-note { color:var(--qrs-muted); font-size:12px; line-height:1.6; margin:16px 0; }
@media(max-width:760px) {
  .qrs-lab-row { gap:12px; flex-wrap:wrap; }
  .qrs-lab-controls { flex-basis:100%; }
}
`;

// src/client/reader-redesign.css
var reader_redesign_default = `/* RSS Reader 0.2.0 \u2014 persistent sources, a shared toolbar and a paper-like
   reading card. All selectors stay inside .qrs-root; reading themes continue
   to supply --qrs-bg and --qrs-fg. */

.qrs-root {
  --qrs-surface: var(--qrs-bg);
  --qrs-canvas: color-mix(in srgb, var(--qrs-fg) 2.5%, var(--qrs-bg));
  --qrs-surface-muted: color-mix(in srgb, var(--qrs-fg) 4%, var(--qrs-bg));
  --qrs-hover-soft: color-mix(in srgb, var(--qrs-fg) 5%, transparent);
  --qrs-selected: color-mix(in srgb, var(--qrs-accent) 11%, var(--qrs-bg));
  --qrs-accent-ink: color-mix(in srgb, var(--qrs-accent) 76%, var(--qrs-fg));
  --qrs-border-subtle: color-mix(in srgb, var(--qrs-fg) 10%, transparent);
  --qrs-source-width: 224px;
  background: var(--qrs-canvas);
}

/* ---- workspace ---------------------------------------------------------- */
.qrs-workarea { display: flex; flex-direction: row; flex: 1; min-height: 0; min-width: 0; width: 100%; }
.qrs-main { flex: 1; min-width: 0; min-height: 0; display: flex; flex-direction: column; background: var(--qrs-canvas); }
.qrs-main > .qrs-layout { flex: 1; min-height: 0; }
.qrs-main > .qrs-layout > .qrs-sidebar { background: var(--qrs-bg); }
.qrs-workarea.has-companion > .qrs-sources { display: none; }
.qrs-workarea.has-companion .qrs-layout { grid-template-columns: min(var(--qrs-list-width), 38%) 1px minmax(0, 1fr); }
.qrs-workarea.has-companion .qrs-reader { display: block; }
.qrs-workarea.has-companion .qrs-article { padding-inline: clamp(20px, 3vw, 38px); }

/* ---- subscription tree -------------------------------------------------- */
.qrs-root .qrs-sources {
  width: var(--qrs-source-width); flex: 0 0 var(--qrs-source-width); min-width: 0; min-height: 0;
  display: flex; flex-direction: column; background: var(--qrs-bg);
  border-right: 1px solid var(--qrs-border-subtle);
}
.qrs-sources-head { display: flex; align-items: center; gap: 8px; min-height: 56px; padding: 10px 8px 8px 17px; flex: none; }
.qrs-sources-title { flex: 1; min-width: 0; font-size: 15px; font-weight: 680; letter-spacing: -.015em; color: var(--qrs-fg); }
.qrs-sources-actions { display: flex; align-items: center; gap: 1px; }
.qrs-root .qrs-sources-actions .qrs-icon { width: 30px; height: 30px; padding: 7px; border-radius: 8px; }
.qrs-root .qrs-sources-actions .qrs-icon svg { width: 16px; height: 16px; }
.qrs-root .qrs-sources-actions .qrs-source-filter.is-on { background: var(--qrs-selected); color: var(--qrs-accent); }
.qrs-root .qrs-sources-actions .qrs-source-filter:hover { color: var(--qrs-fg); }
.qrs-root .qrs-sources-actions .qrs-source-filter.is-on:hover { color: var(--qrs-accent); }
.qrs-sources-scroll { flex: 1; min-height: 0; overflow-y: auto; overscroll-behavior: contain; padding: 4px 10px 20px; scrollbar-width: thin; scrollbar-color: color-mix(in srgb, var(--qrs-fg) 18%, transparent) transparent; }
.qrs-sources-scroll::-webkit-scrollbar { width: 6px; }
.qrs-sources-scroll::-webkit-scrollbar-thumb { border-radius: 99px; background: color-mix(in srgb, var(--qrs-fg) 18%, transparent); }
.qrs-sources-scroll::-webkit-scrollbar-track { background: transparent; }
.qrs-root .qrs-source-row {
  flex: 1; min-width: 0; width: 100%; min-height: 36px; display: flex; align-items: center; gap: 9px;
  padding: 6px 9px; border: 0; border-radius: 9px; background: transparent; color: var(--qrs-muted);
  font: inherit; font-size: 13px; font-weight: 500; text-align: left; cursor: pointer;
}
.qrs-root .qrs-source-row.is-feed { min-height: 34px; padding-left: 6px; }
.qrs-root .qrs-source-row:hover { background: var(--qrs-hover-soft); color: var(--qrs-fg); }
.qrs-root .qrs-source-row.is-active { background: var(--qrs-selected); color: var(--qrs-accent-ink); font-weight: 680; }
.qrs-root .qrs-source-row.is-active:hover { background: color-mix(in srgb, var(--qrs-accent) 15%, var(--qrs-bg)); }
.qrs-source-name { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.qrs-source-count { flex: none; min-width: 19px; text-align: right; font-size: 11.5px; font-weight: 500; font-variant-numeric: tabular-nums; color: var(--qrs-muted); }
.qrs-source-count.has-unread { color: var(--qrs-fg); font-weight: 680; }
.qrs-source-row.is-active .qrs-source-count.has-unread { color: inherit; }
.qrs-source-error { flex: none; display: inline-flex; color: var(--dsw-alias-state-error-primary); }
.qrs-source-group-row { display: flex; align-items: center; }
.qrs-source-disclosure { flex: 0 0 20px; width: 20px; height: 34px; display: grid; place-items: center; border: 0; border-radius: 7px; background: transparent; color: var(--qrs-muted); cursor: pointer; }
.qrs-source-disclosure:hover { background: var(--qrs-hover-soft); color: var(--qrs-fg); }
.qrs-source-disclosure svg { transition: transform .16s ease; }
.qrs-source-disclosure[aria-expanded=false] svg { transform: rotate(-90deg); }
.qrs-source-group-row .qrs-source-row { padding-left: 3px; }
.qrs-source-children { margin-left: 17px; padding-left: 7px; border-left: 1px solid var(--qrs-border-subtle); }
.qrs-source-caption { padding: 14px 9px 5px; color: var(--qrs-muted); font-size: 11px; font-weight: 600; letter-spacing: .04em; }
.qrs-sources-empty { padding: 24px 8px; color: var(--qrs-muted); font-size: 12px; line-height: 1.9; text-align: center; }
@media (prefers-reduced-motion: reduce) { .qrs-source-disclosure svg { transition: none; } }

/* Two-column mode gives the source tree its own resizable width. */
.qrs-source-resize { position: relative; flex: 0 0 8px; width: 8px; align-self: stretch; background: transparent; cursor: col-resize; touch-action: none; z-index: 4; }
.qrs-source-resize::after { content: ''; position: absolute; top: 0; bottom: 0; left: calc(50% - .5px); width: 1px; background: color-mix(in srgb, var(--qrs-fg) 12%, var(--qrs-bg)); pointer-events: none; }
.qrs-source-resize:hover::after, .qrs-source-resize:focus-visible::after, .qrs-source-resize[data-dragging=true]::after { width: 2px; background: color-mix(in srgb, var(--qrs-fg) 34%, var(--qrs-bg)); }
.qrs-source-resize:focus-visible { outline: none; }
.qrs-source-resize[data-dragging=true]::before { content: attr(data-width); position: absolute; top: 14px; left: 50%; transform: translateX(-50%); padding: 4px 8px; border-radius: 7px; background: var(--qrs-fg); color: var(--qrs-bg); font: 600 11px/1.4 system-ui, sans-serif; white-space: nowrap; pointer-events: none; z-index: 8; box-shadow: 0 4px 12px rgba(0,0,0,.16); }
.qrs-workarea > .qrs-sources:has(+ .qrs-source-resize) { border-right-color: transparent; }
.qrs-workarea.has-companion > .qrs-source-resize, .qrs-root.qrs-focus .qrs-source-resize { display: none; }

/* Source identity: publisher icon first, then a stable initial, then a kind glyph. */
.qrs-channel-mark { overflow: hidden; border-radius: 7px; }
.qrs-source-image img { display: block; width: 100%; height: 100%; object-fit: cover; border-radius: 7px; }
.qrs-source-letter { display: inline-flex; align-items: center; justify-content: center; border-radius: 7px; font-size: .62em; font-weight: 700; letter-spacing: 0; background: color-mix(in srgb, hsl(var(--qrs-source-hue) 62% 48%) 17%, var(--qrs-bg)); color: color-mix(in srgb, hsl(var(--qrs-source-hue) 58% 36%) 70%, var(--qrs-fg)); }
.qrs-root .qrs-source-row.is-active .qrs-channel-mark:not(.qrs-source-image):not(.qrs-source-letter) { color: var(--qrs-accent); }

/* ---- top toolbar -------------------------------------------------------- */
.qrs-root .qrs-topbar {
  flex: none; min-height: 56px; display: flex; align-items: center; flex-wrap: wrap; gap: 6px;
  padding: 8px 16px 8px 18px; background: var(--qrs-bg); border-bottom: 1px solid var(--qrs-border-subtle);
  position: relative; z-index: 6;
}
.qrs-root .qrs-topbar-channel { flex: 0 1 auto; max-width: min(360px, 48%); height: 36px; gap: 8px; padding: 5px 9px 5px 6px; border-radius: 9px; font-size: 15px; }
.qrs-root .qrs-topbar-channel:hover { color: var(--qrs-fg); background: var(--qrs-hover-soft); }
.qrs-topbar-channel .qrs-channel-label { flex: 0 1 auto; min-width: 0; font-size: 15px; font-weight: 680; letter-spacing: -.015em; }
.qrs-topbar-channel .qrs-channel-label + svg { color: var(--qrs-muted); }
.qrs-topbar-right { position: relative; display: flex; align-items: center; gap: 3px; margin-left: auto; }
.qrs-root .qrs-topbar-right .qrs-icon { width: 34px; height: 34px; padding: 8px; border-radius: 9px; }
.qrs-root .qrs-topbar-right .qrs-icon svg { width: 18px; height: 18px; }
.qrs-root .qrs-icon:disabled { opacity: .36; cursor: default; background: transparent; }
.qrs-root .qrs-mark-all-read:not(:disabled) { color: var(--qrs-accent-ink); }
.qrs-root .qrs-layout-toggle { display: none; }
.qrs-filter-tabs { display: inline-flex; align-items: center; gap: 2px; margin-right: 5px; padding: 3px; border: 1px solid var(--qrs-border-subtle); border-radius: 10px; background: var(--qrs-surface-muted); }
.qrs-root .qrs-filter-tabs button { display: inline-flex; align-items: center; gap: 7px; min-height: 29px; padding: 0 10px; border: 0; border-radius: 7px; background: transparent; color: var(--qrs-muted); font: inherit; font-size: 12px; font-weight: 500; white-space: nowrap; cursor: pointer; }
.qrs-root .qrs-filter-tabs button:hover { color: var(--qrs-fg); background: var(--qrs-hover-soft); }
.qrs-root .qrs-filter-tabs button[aria-pressed=true] { color: var(--qrs-fg); font-weight: 680; background: var(--qrs-surface); box-shadow: 0 1px 3px rgba(0, 0, 0, .09), 0 0 0 1px rgba(0, 0, 0, .025); }
.qrs-filter-count { color: var(--qrs-muted); font-size: 11px; font-weight: 500; font-variant-numeric: tabular-nums; }
.qrs-root .qrs-filter-tabs button[aria-pressed=true] .qrs-filter-count { color: var(--qrs-fg); }
.qrs-topbar-search { flex: 0 0 100%; display: flex; align-items: center; gap: 8px; height: 38px; margin: 1px 0 2px; padding: 0 11px; border: 1px solid var(--qrs-border-subtle); border-radius: 9px; color: var(--qrs-muted); background: var(--qrs-surface-muted); }
.qrs-topbar-search.is-hidden { display: none; }
.qrs-topbar-search:focus-within { border-color: color-mix(in srgb, var(--qrs-fg) 28%, var(--qrs-bg)); }
.qrs-root .qrs-topbar-search input[type=search] { flex: 1; min-width: 0; width: 100%; height: 100%; margin: 0; padding: 0; border: 0 !important; border-radius: 0; outline: 0 !important; box-shadow: none !important; background: transparent !important; color: var(--qrs-fg); appearance: none; font: inherit; font-size: 13px; }
.qrs-root .qrs-topbar-search input[type=search]:focus-visible { outline: 0; }
.qrs-library-menu { top: 40px; right: 0; min-width: 198px; }

/* ---- article list ------------------------------------------------------- */
.qrs-root button.qrs-entry { margin: 0 8px; width: calc(100% - 16px); padding: 15px 14px 16px 16px; column-gap: 12px; border-radius: 11px; transition: background-color .13s ease; }
.qrs-root button.qrs-entry::after { left: 14px; right: 13px; background: var(--qrs-border-subtle); opacity: 1; }
.qrs-root button.qrs-entry:hover { background: var(--qrs-hover-soft); }
.qrs-root button.qrs-entry.qrs-selected { background: var(--qrs-selected); box-shadow: none; }
.qrs-root button.qrs-entry.qrs-selected:hover { background: color-mix(in srgb, var(--qrs-accent) 14%, var(--qrs-bg)); }
.qrs-unread-dot, .qrs-read-dot { left: 7px; margin-top: 9px; }
.qrs-entry-meta { color: var(--qrs-muted); font-size: 11.5px; }
/* 500, not 550: CJK fallback fonts that only ship 400/700 would snap 550 to bold. */
.qrs-source-name { font-weight: 500; }
.qrs-entry h3 { font-size: 15.5px; font-weight: 650; line-height: 23px; letter-spacing: -.008em; }
.qrs-entry.qrs-read h3 { font-weight: 430; opacity: .72; }
.qrs-entry.qrs-read .qrs-summary { color: var(--qrs-muted); }
.qrs-summary { margin-top: 5px; font-size: 13px; line-height: 20px; }
.qrs-entry-thumb { width: 68px; height: 68px; margin-top: 6px; border-radius: 10px; background: var(--qrs-surface-muted); }
.qrs-empty { color: var(--qrs-muted); }
@media (prefers-reduced-motion: reduce) { .qrs-root button.qrs-entry { transition: none; } }

/* ---- reading canvas and card -------------------------------------------- */
.qrs-root .qrs-reader { background: var(--qrs-canvas); }
.qrs-reader-toolbar { min-height: 42px; padding: 6px clamp(20px, 3.2cqw, 34px); gap: 5px; background: var(--qrs-canvas); z-index: 4; }
.qrs-root .qrs-reader-toolbar .qrs-icon { width: 32px; height: 32px; }
.qrs-root .qrs-back-list { display: inline-flex; align-items: center; gap: 6px; height: 32px; padding: 0 10px 0 8px; border: 1px solid var(--qrs-border-subtle); border-radius: 8px; background: var(--qrs-bg); color: var(--qrs-fg); font: inherit; font-size: 12px; font-weight: 600; white-space: nowrap; cursor: pointer; }
.qrs-root .qrs-back-list:hover { background: var(--qrs-hover-soft); }
.qrs-reader-position { margin-left: 3px; color: var(--qrs-muted); font-size: 11px; font-variant-numeric: tabular-nums; }
.qrs-version-switch { height: 29px; border-color: var(--qrs-border-subtle); background: var(--qrs-bg); box-shadow: 0 1px 1px rgba(0,0,0,.02); }
.qrs-version-switch span { color: var(--qrs-muted); }
.qrs-root .qrs-reader { scrollbar-color: color-mix(in srgb, var(--qrs-fg) 18%, transparent) transparent; }
.qrs-root .qrs-article.qrs-article-card {
  width: calc(100% - 36px); max-width: var(--qrs-article-width); margin: 18px auto 48px;
  padding: 38px clamp(26px, 4.6cqw, 54px) 64px; background: var(--qrs-bg);
  border: 1px solid var(--qrs-border-subtle); border-radius: 18px;
  box-shadow: 0 1px 2px rgba(0, 0, 0, .025), 0 16px 38px rgba(0, 0, 0, .035);
}
.qrs-article-card .qrs-article-head { display: flex; flex-wrap: wrap; align-items: center; gap: 7px 12px; margin: 0 0 21px; color: var(--qrs-muted); font-size: 12px; line-height: 1.6; }
.qrs-article-source { display: inline-flex; align-items: center; gap: 7px; min-width: 0; max-width: min(100%, 280px); color: var(--qrs-fg); font-weight: 600; }
.qrs-article-source > span:last-child { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.qrs-article-source .qrs-channel-mark { color: var(--qrs-muted); }
.qrs-article-head time { color: var(--qrs-muted); white-space: nowrap; font-variant-numeric: tabular-nums; }
.qrs-article-author { color: var(--qrs-muted); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; max-width: 180px; }
.qrs-root .qrs-article-head .qrs-mode-chip { margin-left: auto; padding: 2px 8px; border: 0; border-radius: 6px; background: var(--qrs-surface-muted); color: var(--qrs-muted); font-size: 11px; font-weight: 500; white-space: nowrap; }
.qrs-root .qrs-article.qrs-article-card h1 { margin: 0 0 21px; color: var(--qrs-fg); font-family: system-ui, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif; font-size: clamp(30px, 2.8cqw, 38px); font-weight: 700; line-height: 1.32; letter-spacing: -.03em; text-wrap: balance; }
.qrs-root .qrs-article h1 a { color: inherit; text-decoration: none; }
.qrs-root .qrs-article h1 a:hover { text-decoration: underline; text-decoration-thickness: .05em; text-underline-offset: .14em; }
.qrs-article-actions { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 8px; margin: 0 0 30px; padding: 0 0 18px; border-bottom: 1px solid var(--qrs-border-subtle); }
.qrs-article-actions .qrs-actions { position: relative; display: flex; align-items: center; gap: 4px; margin-left: 0; }
.qrs-root .qrs-article-actions .qrs-icon { width: 36px; height: 36px; padding: 8px; border-radius: 9px; }
.qrs-root .qrs-article-actions .qrs-icon svg { width: 19px; height: 19px; }
.qrs-root .qrs-article-actions .qrs-icon:hover { background: var(--qrs-hover-soft); }
.qrs-root .qrs-actions .qrs-icon.is-active svg { fill: currentColor; }
.qrs-article-card .qrs-missing { background: var(--qrs-surface-muted); border-color: var(--qrs-border-subtle); border-radius: 12px; }
.qrs-article-skeleton.qrs-article-card { box-shadow: none; }
.qrs-article-load-error { margin-top: 46px; padding: 28px; border: 1px solid var(--qrs-border-subtle); border-radius: 16px; background: var(--qrs-bg); }
.qrs-welcome { width: min(calc(100% - 36px), 540px); margin: clamp(32px, 9vh, 112px) auto 48px; padding: 38px clamp(26px, 4cqw, 44px) 40px; border: 1px solid var(--qrs-border-subtle); border-radius: 18px; background: var(--qrs-bg); box-shadow: 0 16px 38px rgba(0, 0, 0, .03); }
.qrs-welcome-brand { color: var(--qrs-accent-ink); font-size: 10px; letter-spacing: .18em; margin-bottom: 20px; }
.qrs-welcome h2 { font-family: system-ui, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif; font-size: clamp(24px, 2.8cqw, 34px); font-weight: 680; line-height: 1.35; letter-spacing: -.035em; margin-bottom: 12px; }
.qrs-welcome-intro { max-width: 34em; font-size: 13px; line-height: 1.9; }
.qrs-welcome-keys { margin-top: 30px; padding-top: 18px; border-top: 1px solid var(--qrs-border-subtle); gap: 10px 18px; font-size: 10px; }
.qrs-welcome-keys kbd { padding: 2px 5px; border: 1px solid var(--qrs-border-subtle); border-radius: 4px; background: var(--qrs-surface-muted); }
@media (prefers-reduced-motion: reduce) { .qrs-version-switch, .qrs-root .qrs-icon { transition: none; } }

/* Subscription network preference lives beside feed management. */
.qrs-feed-network-card { margin-top: 2px; }
.qrs-feed-proxy-fields { display: grid; gap: 9px; max-width: 560px; }
.qrs-feed-proxy-fields > label, .qrs-feed-proxy-url label { color: var(--qrs-muted); font-size: 12px; font-weight: 500; }
.qrs-root .qrs-feed-proxy-fields select, .qrs-root .qrs-feed-proxy-url input { width: 100%; min-width: 0; height: 38px; box-sizing: border-box; padding: 0 10px; border: 1px solid var(--qrs-border); border-radius: 8px; background: var(--qrs-bg); color: var(--qrs-fg); font: inherit; font-size: 12px; }
.qrs-root .qrs-feed-proxy-fields select:focus-visible, .qrs-root .qrs-feed-proxy-url input:focus-visible { outline: 1px solid var(--qrs-accent); outline-offset: 1px; }
.qrs-root .qrs-feed-proxy-url input::placeholder { color: var(--qrs-muted); opacity: .72; }
.qrs-feed-proxy-url { display: grid; gap: 6px; }
.qrs-feed-proxy-hint { margin: 2px 0 0 !important; max-width: 46em; }

/* ---- menus and responsive composition ----------------------------------- */
.qrs-menu { padding: 6px; border-radius: 12px; border-color: var(--qrs-border-subtle); box-shadow: 0 12px 32px rgba(0, 0, 0, .14), 0 1px 2px rgba(0, 0, 0, .04); }
.qrs-menu button { min-height: 34px; padding: 7px 10px; border-radius: 7px; font-size: 12.5px; }
.qrs-root .qrs-menu button:hover { background: var(--qrs-hover-soft); }
.qrs-note-split { display: inline-flex; align-items: center; position: relative; }
.qrs-root .qrs-note-split .qrs-note-arrow { width: 20px; height: 28px; padding: 3px; margin-left: -3px; color: var(--qrs-muted); }
.qrs-root .qrs-note-split .qrs-note-arrow:hover { color: var(--qrs-fg); }
.qrs-root .qrs-note-split button:disabled { opacity: .5; cursor: default; }
.qrs-note-menu { top: 34px; left: 0; right: auto; min-width: 252px; }
.qrs-menu-label { padding: 6px 10px 3px; color: var(--qrs-muted); font-size: 10.5px; font-weight: 600; letter-spacing: .04em; }
.qrs-menu-hint { margin-left: auto; color: var(--qrs-muted); font-size: 11px; }
.qrs-note-menu .qrs-menu-check { margin-left: auto; color: var(--qrs-accent); }

@container (min-width: 1180px) {
  .qrs-workarea:not(.has-companion) > .qrs-main > .qrs-layout { grid-template-columns: min(var(--qrs-list-width), calc(100cqw - 224px - 520px)) 1px minmax(0, 1fr); }
  .qrs-root .qrs-layout-toggle { display: inline-flex; }

  /* Two columns mean the subscription tree plus one reading flow: the article
     list and the article card take turns in the right-hand pane. */
  .qrs-root.qrs-columns-2:not(.qrs-focus) .qrs-workarea:not(.has-companion) > .qrs-sources { display: flex; }
  .qrs-root.qrs-columns-2 .qrs-workarea:not(.has-companion) > .qrs-main > .qrs-layout { grid-template-columns: minmax(0, 1fr); }
  /* In a two-column flow the list or article fills the available pane instead
     of staying inside the narrower card/list measure. */
  .qrs-root.qrs-columns-2.qrs-two-col-list .qrs-workarea:not(.has-companion) > .qrs-main > .qrs-layout > .qrs-sidebar { box-sizing: border-box; width: 100%; max-width: none; margin: 0; padding-inline: clamp(8px, 2.3cqw, 28px); }
  .qrs-root.qrs-columns-2.qrs-two-col-reader .qrs-workarea:not(.has-companion) > .qrs-main > .qrs-layout > .qrs-reader > .qrs-article.qrs-article-card { box-sizing: border-box; width: 100%; max-width: none; margin-inline: 0; padding-inline: clamp(28px, 5cqw, 76px); }
  .qrs-root.qrs-columns-2.qrs-two-col-list .qrs-workarea:not(.has-companion) .qrs-layout > .qrs-reader,
  .qrs-root.qrs-columns-2.qrs-two-col-list .qrs-workarea:not(.has-companion) .qrs-layout > .qrs-resize { display: none; }
  .qrs-root.qrs-columns-2.qrs-two-col-reader .qrs-workarea:not(.has-companion) .qrs-layout > .qrs-sidebar,
  .qrs-root.qrs-columns-2.qrs-two-col-reader .qrs-workarea:not(.has-companion) .qrs-layout > .qrs-resize { display: none; }
  .qrs-root.qrs-columns-2.qrs-two-col-list .qrs-workarea:not(.has-companion) .qrs-layout > .qrs-sidebar { display: flex; }
  .qrs-root.qrs-columns-2 .qrs-workarea.has-companion > .qrs-main > .qrs-layout { grid-template-columns: minmax(0, 1fr); }
  .qrs-root.qrs-columns-2 .qrs-workarea.has-companion > .qrs-main > .qrs-layout > .qrs-reader > .qrs-article.qrs-article-card { box-sizing: border-box; width: 100%; max-width: none; margin-inline: 0; padding-inline: clamp(28px, 5cqw, 64px); }
  .qrs-root.qrs-columns-2 .qrs-workarea.has-companion .qrs-layout > .qrs-sidebar,
  .qrs-root.qrs-columns-2 .qrs-workarea.has-companion .qrs-layout > .qrs-resize { display: none; }
}
@container (max-width: 1179px) {
  .qrs-root .qrs-sources { display: none; }
  .qrs-root .qrs-source-resize { display: none; }
  .qrs-workarea:not(.has-companion) > .qrs-main > .qrs-layout { grid-template-columns: min(var(--qrs-list-width), calc(100cqw - 460px)) 1px minmax(0, 1fr); }
}
@container (max-width: 820px) {
  .qrs-workarea.has-companion { flex-direction: column; }
  .qrs-workarea.has-companion > .qrs-main { flex: 1; min-height: 220px; }
  .qrs-workarea.has-companion .qrs-layout { flex: 1; min-height: 220px; grid-template-columns: min(var(--qrs-list-width), 38%) 1px minmax(0, 1fr); }
}
@container (max-width: 700px) {
  .qrs-root .qrs-topbar { min-height: 52px; padding: 7px 10px 7px 12px; gap: 4px; }
  .qrs-root .qrs-topbar-channel { max-width: 44%; padding-left: 4px; }
  .qrs-topbar-right { gap: 1px; }
  .qrs-filter-tabs { margin-right: 2px; }
  .qrs-root .qrs-filter-tabs button { padding: 0 8px; gap: 4px; }
  .qrs-root .qrs-filter-tabs button .qrs-filter-count { display: none; }
  .qrs-root .qrs-topbar-right .qrs-icon { width: 30px; height: 30px; padding: 7px; }
  .qrs-root .qrs-topbar-right .qrs-icon svg { width: 16px; height: 16px; }
  .qrs-root .qrs-workarea:not(.has-companion) > .qrs-main > .qrs-layout { grid-template-columns: min(220px, 42cqw) 1px minmax(0, 1fr); }
  .qrs-root .qrs-workarea.has-companion .qrs-layout { grid-template-columns: min(200px, 38%) 1px minmax(0, 1fr); }
  .qrs-root.qrs-columns-2 .qrs-workarea:not(.has-companion) > .qrs-main > .qrs-layout > .qrs-sidebar { padding-inline: 8px; }
  .qrs-root.qrs-columns-2 .qrs-workarea:not(.has-companion) > .qrs-main > .qrs-layout > .qrs-reader > .qrs-article.qrs-article-card,
  .qrs-root.qrs-columns-2 .qrs-workarea.has-companion > .qrs-main > .qrs-layout > .qrs-reader > .qrs-article.qrs-article-card { width: calc(100% - 16px); margin: 10px auto 30px; padding: 24px 18px 38px; }
  .qrs-root .qrs-article.qrs-article-card { width: calc(100% - 20px); margin: 10px auto 30px; padding: 26px 20px 44px; border-radius: 14px; }
  .qrs-root .qrs-article.qrs-article-card h1 { font-size: clamp(27px, 5.4cqw, 34px); }
  .qrs-reader-toolbar { padding: 5px 12px; }
  .qrs-reader-position { display: none; }
  .qrs-root .qrs-welcome { width: calc(100% - 24px); margin-top: 28px; padding: 28px 22px 30px; }
}
@container (max-width: 460px) {
  .qrs-root .qrs-workarea:not(.has-companion) > .qrs-main > .qrs-layout, .qrs-root .qrs-workarea.has-companion .qrs-layout { grid-template-columns: minmax(0, 1fr); }
  .qrs-root .qrs-workarea.has-companion .qrs-layout > .qrs-sidebar, .qrs-root .qrs-workarea.has-companion .qrs-layout > .qrs-resize { display: none; }
  .qrs-root .qrs-article.qrs-article-card { width: calc(100% - 16px); padding: 24px 18px 40px; }
  .qrs-root .qrs-reader-toolbar { min-height: 38px; }
  .qrs-root .qrs-topbar-channel { max-width: 40%; }
  .qrs-root .qrs-topbar-right .qrs-icon:not([aria-label="\u5237\u65B0"]) { flex: none; }
}
`;

// src/client/reader-typography.css
var reader_typography_default = `/* One typography layer for every RSS/Atom article body. Article HTML keeps its
   original structure (including figures, tables and details); these rules give
   that structure consistent rhythm in every reading theme. Modeled on DSH's
   Markdown baseline and the email reader's mailbody rules, without replacing
   the existing sanitized HTML renderer or selection/companion behavior. */

.qrs-root .qrs-article-card .qrs-prose {
  color: var(--qrs-fg);
  font-family: var(--qrs-font-family);
  font-size: var(--qrs-font-size);
  font-weight: 400;
  font-synthesis-weight: none;
  line-height: var(--qrs-line-height);
  letter-spacing: .005em;
  overflow-wrap: anywhere;
  word-break: normal;
  text-rendering: optimizeLegibility;
  -webkit-user-select: text;
  user-select: text;
}

/* Paragraphs and headings -------------------------------------------------- */
.qrs-root .qrs-prose p { margin: 0 0 1.08em; }
.qrs-root .qrs-prose > p:first-child,
.qrs-root .qrs-prose > :is(h1, h2, h3, h4, h5, h6, ul, ol, blockquote, pre, figure, table):first-child { margin-top: 0; }
.qrs-root .qrs-prose > :last-child,
.qrs-root .qrs-prose > :last-child > :last-child { margin-bottom: 0; }
.qrs-root .qrs-prose :is(h1, h2, h3, h4, h5, h6) {
  color: var(--qrs-fg);
  font-family: var(--qrs-font-family);
  font-weight: 650;
  line-height: 1.42;
  letter-spacing: -.012em;
  margin: 1.65em 0 .62em;
  text-wrap: pretty;
}
.qrs-root .qrs-prose h1 { font-size: 1.62em; line-height: 1.35; letter-spacing: -.018em; }
.qrs-root .qrs-prose h2 { font-size: 1.42em; line-height: 1.4; letter-spacing: -.015em; }
.qrs-root .qrs-prose h3 { font-size: 1.2em; }
.qrs-root .qrs-prose h4 { font-size: 1.08em; margin-top: 1.5em; }
.qrs-root .qrs-prose h5, .qrs-root .qrs-prose h6 { font-size: 1em; margin-top: 1.4em; color: var(--qrs-fg); }
.qrs-root .qrs-prose h6 { color: var(--qrs-muted); }
.qrs-root .qrs-prose :is(h1, h2, h3, h4, h5, h6) a { color: inherit; text-decoration: none; }
.qrs-root .qrs-prose :is(h1, h2, h3, h4, h5, h6) a:hover { text-decoration: underline; }

/* Inline semantics --------------------------------------------------------- */
.qrs-root .qrs-prose a {
  color: var(--qrs-accent-ink);
  text-decoration: underline;
  text-decoration-color: color-mix(in srgb, var(--qrs-accent-ink) 55%, var(--qrs-bg));
  text-decoration-thickness: .06em;
  text-underline-offset: .18em;
  transition: text-decoration-color .14s ease;
}
.qrs-root .qrs-prose a:hover { text-decoration-color: currentColor; }
.qrs-root .qrs-prose strong, .qrs-root .qrs-prose b { font-weight: 650; color: var(--qrs-fg); }
.qrs-root .qrs-prose em, .qrs-root .qrs-prose i { font-style: italic; }
.qrs-root .qrs-prose :is(del, s, strike) { color: var(--qrs-muted); text-decoration-thickness: 1px; }
.qrs-root .qrs-prose small { font-size: .88em; color: var(--qrs-muted); }
.qrs-root .qrs-prose mark { padding: .05em .22em; border-radius: 4px; background: color-mix(in srgb, var(--qrs-accent) 22%, var(--qrs-bg)); color: var(--qrs-fg); }
.qrs-root .qrs-prose abbr[title] { text-decoration: underline dotted var(--qrs-muted); text-underline-offset: .18em; }
.qrs-root .qrs-prose :is(sup, sub) { position: relative; font-size: .72em; line-height: 0; vertical-align: baseline; }
.qrs-root .qrs-prose sup { top: -.48em; }
.qrs-root .qrs-prose sub { bottom: -.22em; }
.qrs-root .qrs-prose br { line-height: inherit; }

/* Lists -------------------------------------------------------------------- */
.qrs-root .qrs-prose :is(ul, ol) { margin: 0 0 1.1em; padding-left: 1.55em; }
.qrs-root .qrs-prose li { margin: .28em 0; padding-left: .14em; }
.qrs-root .qrs-prose li::marker { color: var(--qrs-muted); font-weight: 500; }
.qrs-root .qrs-prose ul ul { list-style-type: circle; }
.qrs-root .qrs-prose ul ul ul { list-style-type: square; }
.qrs-root .qrs-prose ol ol { list-style-type: lower-alpha; }
.qrs-root .qrs-prose li > :is(ul, ol) { margin: .28em 0 .16em; }
.qrs-root .qrs-prose li > p { margin: .38em 0; }
.qrs-root .qrs-prose li > :first-child { margin-top: 0; }
.qrs-root .qrs-prose li > :last-child { margin-bottom: 0; }

/* Quotes ------------------------------------------------------------------- */
.qrs-root .qrs-prose blockquote {
  margin: 1.5em 0;
  padding: .8em 1.1em .8em 1.15em;
  border: 0;
  border-left: 3px solid color-mix(in srgb, var(--qrs-accent) 52%, var(--qrs-border-subtle));
  border-radius: 0 10px 10px 0;
  background: var(--qrs-surface-muted);
  color: color-mix(in srgb, var(--qrs-fg) 88%, var(--qrs-bg));
}
.qrs-root .qrs-prose blockquote p { margin: 0 0 .75em; }
.qrs-root .qrs-prose blockquote blockquote { margin: 1em 0; border-left-color: var(--qrs-border-strong); background: transparent; padding-left: .9em; }
.qrs-root .qrs-prose blockquote :is(h1, h2, h3, h4, h5, h6):first-child { margin-top: 0; }

/* Code and keyboard input -------------------------------------------------- */
.qrs-root .qrs-prose code {
  font-family: ui-monospace, "SFMono-Regular", "Cascadia Code", Menlo, Consolas, monospace;
  font-size: .84em;
  padding: .1em .36em;
  border: 1px solid var(--qrs-border-subtle);
  border-radius: 5px;
  background: var(--qrs-surface-muted);
  color: var(--qrs-fg);
  overflow-wrap: anywhere;
}
.qrs-root .qrs-prose pre {
  margin: 1.55em 0;
  padding: 1em 1.15em;
  overflow-x: auto;
  overscroll-behavior-x: contain;
  border: 1px solid var(--qrs-border-subtle);
  border-radius: 10px;
  background: var(--qrs-surface-muted);
  color: var(--qrs-fg);
  font-family: ui-monospace, "SFMono-Regular", "Cascadia Code", Menlo, Consolas, monospace;
  font-size: .82em;
  line-height: 1.68;
  tab-size: 4;
  white-space: pre;
  scrollbar-width: thin;
  scrollbar-color: color-mix(in srgb, var(--qrs-fg) 20%, transparent) transparent;
}
.qrs-root .qrs-prose pre code { display: inline; padding: 0; border: 0; border-radius: 0; background: transparent; font-size: inherit; color: inherit; white-space: inherit; overflow-wrap: normal; }
.qrs-root .qrs-prose pre :is(code, span) { font-size: inherit; }
.qrs-root .qrs-prose kbd {
  display: inline-block;
  padding: .12em .46em;
  border: 1px solid var(--qrs-border-strong);
  border-bottom-width: 2px;
  border-radius: 5px;
  background: var(--qrs-bg);
  color: var(--qrs-fg);
  font-family: ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace;
  font-size: .8em;
  line-height: 1.4;
  white-space: nowrap;
}

/* Tables ------------------------------------------------------------------- */
.qrs-root .qrs-prose table {
  display: block;
  width: max-content;
  max-width: 100%;
  margin: 1.5em 0;
  overflow-x: auto;
  border-collapse: collapse;
  border-spacing: 0;
  border: 1px solid var(--qrs-border-subtle);
  border-radius: 10px;
  font-size: .84em;
  line-height: 1.6;
  font-variant-numeric: tabular-nums;
}
.qrs-root .qrs-prose :is(th, td) { padding: .62em .82em; border: 0; border-bottom: 1px solid var(--qrs-border-subtle); text-align: left; vertical-align: top; }
.qrs-root .qrs-prose th { color: var(--qrs-fg); font-weight: 650; background: var(--qrs-surface-muted); white-space: nowrap; }
.qrs-root .qrs-prose thead th { border-bottom-color: var(--qrs-border-strong); }
.qrs-root .qrs-prose tbody tr:last-child td, .qrs-root .qrs-prose tr:last-child th { border-bottom: 0; }
.qrs-root .qrs-prose :is(th, td) :is(p, ul, ol, blockquote, pre) { margin-top: 0; margin-bottom: .45em; }
.qrs-root .qrs-prose :is(th, td) > :last-child { margin-bottom: 0; }

/* Media, figures and small blocks ----------------------------------------- */
.qrs-root .qrs-prose img {
  display: block;
  max-width: 100%;
  height: auto;
  margin: 1.55em auto;
  border-radius: 12px;
}
.qrs-root .qrs-prose :is(p, a) > img:only-child { margin: 1.35em auto; }
.qrs-root .qrs-prose figure { margin: 1.75em 0; }
.qrs-root .qrs-prose figure img { margin: 0 auto; }
.qrs-root .qrs-prose figcaption {
  margin-top: .7em;
  color: var(--qrs-muted);
  font-family: system-ui, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif;
  font-size: .7em;
  line-height: 1.65;
  letter-spacing: 0;
  text-align: center;
}
.qrs-root .qrs-prose hr { height: 1px; margin: 2em auto; border: 0; background: var(--qrs-border-subtle); }
.qrs-root .qrs-prose details { margin: 1.25em 0; padding: .78em 1em; border: 1px solid var(--qrs-border-subtle); border-radius: 9px; background: var(--qrs-surface-muted); }
.qrs-root .qrs-prose summary { cursor: pointer; color: var(--qrs-fg); font-weight: 600; line-height: 1.6; }
.qrs-root .qrs-prose details[open] summary { margin-bottom: .55em; }
.qrs-root .qrs-prose :is(video, iframe) { max-width: 100%; border-radius: 10px; }
.qrs-root[data-images=false] .qrs-prose img { display: none; }

@media (prefers-reduced-motion: reduce) { .qrs-root .qrs-prose a { transition: none; } }
`;

// src/client/list-density.css
var list_density_default = "/* List density for the source tree and the article list. `comfortable` is the\n   default scan size; `compact` restores the previous tighter metrics. Article\n   body typography (reader-typography.css) is intentionally untouched. */\n\n/* ---- subscription tree ---- */\n.qrs-root[data-density='comfortable'] .qrs-source-row { min-height: 40px; padding: 7px 10px; font-size: 14px; }\n.qrs-root[data-density='comfortable'] .qrs-source-row.is-feed { min-height: 38px; }\n.qrs-root[data-density='comfortable'] .qrs-source-count { min-width: 21px; font-size: 12.5px; }\n.qrs-root[data-density='comfortable'] .qrs-source-caption { padding: 16px 9px 6px; font-size: 12px; letter-spacing: .03em; }\n.qrs-root[data-density='comfortable'] .qrs-sources-empty { font-size: 12.5px; }\n\n/* ---- article list ---- */\n.qrs-root[data-density='comfortable'] button.qrs-entry { padding: 17px 14px 18px 17px; }\n.qrs-root[data-density='comfortable'] button.qrs-entry::after { left: 17px; }\n.qrs-root[data-density='comfortable'] .qrs-unread-dot, .qrs-root[data-density='comfortable'] .qrs-read-dot { left: 8px; margin-top: 10px; }\n.qrs-root[data-density='comfortable'] .qrs-entry-meta { font-size: 12.5px; line-height: 17px; }\n.qrs-root[data-density='comfortable'] .qrs-entry-title { margin-top: 6px; }\n.qrs-root[data-density='comfortable'] .qrs-entry h3 { font-size: 16.5px; line-height: 25px; }\n.qrs-root[data-density='comfortable'] .qrs-summary { margin-top: 6px; font-size: 14px; line-height: 21px; }\n";

// src/client/ReaderPage.jsx
var import_jsx_runtime15 = require("react/jsx-runtime");
var PANEL_CSS = `
.qrs-root{--qrs-bg:var(--dsw-alias-bg-base);--qrs-bg-2:var(--dsw-alias-bg-layer-1);--qrs-fg:var(--dsw-alias-label-primary);--qrs-muted:var(--dsw-alias-label-secondary);--qrs-faint:var(--dsw-alias-label-secondary);--qrs-border:var(--dsw-alias-border-l1);--qrs-border-strong:var(--dsw-alias-border-l2);--qrs-hover:var(--dsw-alias-bg-overlay);--qrs-accent:var(--dsw-alias-brand-primary);--qrs-font-size:19px;--qrs-line-height:1.9;--qrs-article-width:804px;--qrs-list-width:300px;display:flex;flex-direction:column;height:100%;min-width:0;padding:0;color:var(--qrs-fg);background:var(--qrs-bg);outline:none;container-type:inline-size}
.qrs-root{min-height:0;overflow:hidden}.qrs-root button,.qrs-root input,.qrs-root select,.qrs-root textarea{-webkit-app-region:no-drag}.qrs-root :focus-visible{outline:1px solid var(--qrs-accent);outline-offset:2px}.qrs-root *{box-sizing:border-box}
.qrs-workarea{display:flex;flex:1;min-height:0;min-width:0}.qrs-workarea>.qrs-layout{min-width:0}.qrs-workarea.has-companion>.qrs-layout{grid-template-columns:minmax(0,1fr)}.qrs-workarea.has-companion>.qrs-layout>.qrs-sidebar,.qrs-workarea.has-companion>.qrs-layout>.qrs-resize{display:none}.qrs-workarea.has-companion .qrs-reader{display:block}.qrs-companion-divider{flex:0 0 6px;cursor:col-resize;touch-action:none;background:var(--qrs-border);z-index:4}.qrs-companion-divider:hover,.qrs-companion-divider:focus-visible,.qrs-companion-divider[data-dragging=true]{background:var(--qrs-accent)}.qrs-companion{width:var(--qrs-companion-width,44%);flex:0 0 var(--qrs-companion-width,44%);min-width:0;max-width:none;display:flex;flex-direction:column;min-height:0;background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary)}.qrs-companion-header{display:flex;align-items:center;gap:8px;padding:8px 12px;flex-shrink:0}.qrs-companion-header strong{flex:1}.qrs-companion-context{padding:8px 12px;border-bottom:1px solid var(--qrs-border);font-size:12px;flex-shrink:0}.qrs-companion-context strong,.qrs-companion-context small{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.qrs-companion-context blockquote{max-height:70px;overflow:auto;margin:6px 0;white-space:pre-wrap}.qrs-companion-loading,.qrs-companion-error{padding:16px;font-size:13px;color:var(--dsw-alias-label-secondary)}.qrs-companion-error{color:var(--dsw-alias-state-error-primary)}.qrs-companion-error button{margin-left:8px}.qrs-native-chat{flex:1;min-height:0;display:flex;flex-direction:column;overflow:hidden}.qrs-native-chat>[data-conversation-content]{flex:1;min-height:0}@container (max-width:700px){.qrs-workarea.has-companion{flex-direction:column}.qrs-workarea.has-companion>.qrs-layout{flex:1;min-height:180px}.qrs-companion-divider{flex-basis:6px;width:100%;cursor:row-resize}.qrs-companion{width:100%;flex:0 0 var(--qrs-companion-width,50%);min-width:0;max-width:none;min-height:180px}}

.qrs-visually-hidden{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0}
.qrs-layout{flex:1;min-height:0;display:grid;grid-template-columns:min(var(--qrs-list-width),calc(100cqw - 330px)) 1px minmax(0,1fr)}
.qrs-sidebar{min-width:0;min-height:0;display:flex;flex-direction:column;background:var(--qrs-bg-2)}
.qrs-sidebar-toolbar{display:flex;align-items:center;gap:2px;height:44px;flex-shrink:0;padding:5px 8px 5px 12px}
.qrs-root .qrs-channel{min-width:0;flex:1;display:flex;align-items:center;justify-content:flex-start;gap:7px;padding:4px 0;height:32px;border:0;background:transparent;color:var(--qrs-fg);font:inherit;font-size:13px;font-weight:600;cursor:pointer}
.qrs-root .qrs-channel:hover{color:var(--qrs-accent)}
.qrs-channel-label{min-width:0;flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;text-align:left}
.qrs-channel-label + svg{flex:0 0 auto;color:var(--qrs-muted)}
.qrs-filters{display:flex;gap:4px;align-items:center;padding:0 12px 8px}
.qrs-root .qrs-filters button{height:26px;padding:2px 10px;font:inherit;font-size:11px;color:var(--qrs-muted);background:transparent;border:0;border-radius:5px;cursor:pointer}
.qrs-root .qrs-filters button[aria-pressed=true]{background:var(--qrs-hover);color:var(--qrs-fg)}
.qrs-filters .qrs-settings-button{margin-left:auto;width:26px;height:26px;padding:4px;display:inline-flex;align-items:center;justify-content:center}
.qrs-search-box{padding:0 12px 10px}
.qrs-search-box input{width:100%;height:30px;font:inherit;font-size:12px;color:var(--qrs-fg);background:var(--qrs-bg);border:.5px solid var(--qrs-border-strong);border-radius:6px;padding:0 9px}
.qrs-search-box.is-hidden{display:none}
.qrs-status{padding:8px 12px;font-size:12px;color:var(--qrs-muted);line-height:1.6}
.qrs-status:empty{display:none}
.qrs-status.is-error{color:var(--dsw-alias-state-error-primary)}
.qrs-list{flex:1;min-height:0;overflow:auto;overscroll-behavior:contain}
.qrs-root button.qrs-entry{position:relative;display:grid;grid-template-columns:minmax(0,1fr) auto;column-gap:12px;align-items:start;width:100%;text-align:left;height:auto;white-space:normal;border:0;border-radius:0;background:transparent;color:var(--qrs-fg);padding:12px 16px 13px 22px;cursor:pointer;font:inherit}
.qrs-root button.qrs-entry:not(:has(.qrs-entry-thumb)){grid-template-columns:minmax(0,1fr)}
.qrs-root button.qrs-entry::after{content:'';position:absolute;bottom:0;left:22px;right:16px;height:1px;background:var(--qrs-border);opacity:.6}
.qrs-root button.qrs-entry:hover{background:var(--qrs-hover)}
.qrs-root button.qrs-entry.qrs-selected{background:var(--qrs-hover);box-shadow:inset 2px 0 0 var(--qrs-accent)}
.qrs-entry-copy{display:contents}
.qrs-entry-meta{grid-column:1 / -1;display:flex;align-items:center;gap:8px;min-width:0;color:var(--qrs-muted);font-size:12px;line-height:16px}
.qrs-source-name{overflow:hidden;white-space:nowrap;text-overflow:ellipsis;flex:1;font-weight:500}
.qrs-date{order:1;margin-left:auto;color:var(--qrs-faint);font-variant-numeric:tabular-nums;white-space:nowrap}
.qrs-entry-title{grid-column:1;min-width:0;display:flex;align-items:baseline;gap:6px;margin-top:5px}
.qrs-unread-dot,.qrs-read-dot{flex-shrink:0;width:6px;height:6px;border-radius:50%;background:var(--qrs-accent);position:absolute;left:9px;margin-top:8px}
.qrs-read-dot{background:transparent}
.qrs-entry h3{margin:0;font-size:15px;font-weight:600;line-height:22px;color:var(--qrs-fg);overflow-wrap:anywhere;flex:1;overflow:hidden;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2}
.qrs-entry.qrs-no-summary h3{-webkit-line-clamp:3}
.qrs-entry.qrs-read h3{font-weight:400;opacity:.78}
.qrs-entry.qrs-read .qrs-summary{color:var(--qrs-faint)}
.qrs-bookmarked{display:inline-flex;align-items:center;color:var(--qrs-muted)}
.qrs-bookmarked svg{width:12px;height:12px;fill:currentColor}
.qrs-summary{grid-column:1;min-width:0;margin:4px 0 0;color:var(--qrs-muted);font-size:13px;line-height:20px;overflow:hidden;overflow-wrap:anywhere;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2}
.qrs-entry-thumb{grid-column:2;grid-row:2 / span 2;margin-top:7px;width:64px;height:64px;overflow:hidden;border-radius:6px;background:var(--qrs-border)}
.qrs-entry-thumb img{width:100%;height:100%;display:block;object-fit:cover}
.qrs-empty{padding:30px 20px;text-align:center;color:var(--qrs-muted);line-height:1.8;font-size:13px}
.qrs-empty button{margin-top:10px}
.qrs-root .qrs-more{display:block;margin:16px auto 24px;padding:6px 14px;font:inherit;font-size:12px;color:var(--qrs-muted);background:transparent;border:.5px solid var(--qrs-border-strong);border-radius:6px;cursor:pointer}
.qrs-root .qrs-more:hover{background:var(--qrs-hover)}
.qrs-resize{position:relative;background:var(--qrs-border);z-index:4;cursor:col-resize;touch-action:none}
.qrs-resize::after{content:'';position:absolute;left:-4px;top:0;bottom:0;width:9px}
.qrs-resize:hover{background:var(--qrs-border-strong)}
.qrs-reader{min-width:0;min-height:0;overflow:auto;overscroll-behavior:contain;position:relative;outline:none;background:var(--qrs-bg)}
.qrs-reader-toolbar{display:flex;align-items:center;gap:6px;height:44px;padding:5px 12px;position:sticky;top:0;background:var(--qrs-bg);z-index:3}
.qrs-version-switch{display:inline-flex;align-items:center;gap:3px;height:30px;padding:0 7px;border:1px solid var(--qrs-border);border-radius:999px;background:var(--qrs-bg-2);color:var(--qrs-muted);font-size:12px;white-space:nowrap}.qrs-version-switch span{font-size:11px}.qrs-root .qrs-mode-select{appearance:none;border:0;background:transparent;width:auto;max-width:110px;padding:3px 1px;height:26px;font:inherit;font-size:12px;color:var(--qrs-fg);cursor:pointer;outline:none}.qrs-version-switch:focus-within{outline:1px solid var(--qrs-accent);outline-offset:1px}
.qrs-root .qrs-mode-select:disabled{opacity:.6;cursor:default}
.qrs-reader-nav{display:flex;gap:0;margin-left:10px}
.qrs-actions{display:flex;align-items:center;gap:2px;margin-left:auto;position:relative}
.qrs-root .qrs-icon{display:inline-flex;flex-shrink:0;align-items:center;justify-content:center;width:32px;height:32px;padding:7px;border:0;border-radius:5px;background:transparent;color:var(--qrs-muted);cursor:pointer}
.qrs-root .qrs-icon:hover{color:var(--qrs-fg);background:var(--qrs-hover)}
.qrs-root .qrs-icon svg{width:17px;height:17px}
.qrs-root .qrs-icon.is-active svg{fill:currentColor}
.qrs-root .qrs-icon.is-loading svg{animation:qrs-spin 1.2s linear infinite}
@keyframes qrs-spin{to{transform:rotate(360deg)}}
.qrs-root.qrs-focus .qrs-layout{grid-template-columns:minmax(0,1fr)}
.qrs-root.qrs-focus .qrs-sidebar,.qrs-root.qrs-focus .qrs-resize{display:none}
.qrs-article{max-width:var(--qrs-article-width);margin:0 auto;padding:30px clamp(24px,5%,60px) 90px}
.qrs-article-head{display:flex;flex-wrap:wrap;align-items:center;gap:4px 10px;margin-bottom:14px;color:var(--qrs-muted);font-size:12px;line-height:1.6}
.qrs-article-head .qrs-mode-chip{padding:1px 7px;border:.5px solid var(--qrs-border-strong);border-radius:999px;font-size:11px}
.qrs-article h1{font-size:clamp(24px,2.5cqw,32px);line-height:1.5;letter-spacing:-.025em;margin:0 0 26px;overflow-wrap:anywhere;font-weight:600;text-wrap:balance;font-family:var(--qrs-font-family)}
.qrs-article h1 a{color:inherit;text-decoration:none}
.qrs-article h1 a:hover{text-decoration:underline;text-underline-offset:.15em}
.qrs-video-frame{display:block;width:100%;aspect-ratio:16/9;min-height:200px;margin:0 0 26px;border:0;border-radius:8px;background:#000}
/* Electron's internal iframe needs flex layout to fill the webview. */
webview.qrs-video-frame{display:flex}
.qrs-missing{margin-top:24px;padding:22px;border:1px dashed var(--qrs-border-strong);border-radius:10px;text-align:center;color:var(--qrs-muted);font-size:13px;line-height:1.8}
.qrs-welcome{width:min(100%,440px);margin:clamp(48px,14vh,160px) auto 48px;padding:0 28px;text-align:left}
.qrs-welcome-brand{font-size:10px;font-weight:600;letter-spacing:.2em;color:var(--qrs-faint);margin-bottom:28px}
.qrs-welcome h2{font-family:var(--qrs-font-family);font-size:clamp(25px,3vw,34px);font-weight:400;letter-spacing:.02em;line-height:1.5;margin:0 0 12px;color:var(--qrs-fg)}
.qrs-welcome-intro{font-size:13px;line-height:1.8;color:var(--qrs-muted);margin:0}
.qrs-welcome-keys{display:flex;flex-wrap:wrap;gap:18px;margin-top:44px;color:var(--qrs-faint);font-size:10px}
.qrs-welcome-keys > span{display:flex;align-items:center;gap:5px}
.qrs-welcome-keys kbd{font:inherit;font-size:10px}
.qrs-toast{position:fixed;left:50%;bottom:28px;transform:translateX(-50%);background:var(--dsw-alias-bg-overlay);border:.5px solid var(--dsw-alias-border-l2);color:var(--dsw-alias-label-primary);border-radius:10px;padding:8px 16px;font-size:13px;box-shadow:0 8px 24px rgba(0,0,0,.18);z-index:60}
.qrs-toast.is-error{color:var(--dsw-alias-state-error-primary)}
.qrs-backdrop{position:fixed;inset:0;background:rgba(0,0,0,.28);display:flex;align-items:center;justify-content:center;z-index:50}
.qrs-menu{position:absolute;top:36px;right:0;min-width:210px;padding:5px;background:var(--dsw-alias-bg-overlay);border:.5px solid var(--dsw-alias-border-l2);border-radius:10px;box-shadow:0 10px 30px rgba(0,0,0,.22);z-index:20;display:flex;flex-direction:column}
.qrs-menu button{display:flex;align-items:center;gap:9px;padding:7px 10px;font:inherit;font-size:13px;text-align:left;color:var(--qrs-fg);background:transparent;border:0;border-radius:6px;cursor:pointer}
.qrs-menu button:hover{background:var(--qrs-hover)}
.qrs-menu hr{margin:5px 4px;border:0;border-top:.5px solid var(--qrs-border)}
.qrs-context-menu{position:fixed;top:auto;right:auto;min-width:210px;z-index:60}
.qrs-source-properties{display:grid;grid-template-columns:max-content minmax(0,1fr);gap:9px 16px;margin:0;font-size:12px;line-height:1.55}
.qrs-source-properties dt{color:var(--qrs-muted)}
.qrs-source-properties dd{margin:0;min-width:0;overflow-wrap:anywhere}
.qrs-source-properties .is-error{color:var(--dsw-alias-state-error-primary)}
.qrs-source-advanced{font-size:12px}
.qrs-source-advanced summary{cursor:pointer;color:var(--qrs-muted);font-size:12px;line-height:1.5}
.qrs-source-advanced[open] summary{margin-bottom:8px}
.qrs-source-advanced p{margin:0 0 8px}
.qrs-source-advanced code{font-size:11px;overflow-wrap:anywhere}
.qrs-source-dialog-error,.qrs-dialog-error{margin:0;color:var(--dsw-alias-state-error-primary);font-size:12px;line-height:1.55}
.qrs-subscription-editor-actions button.qrs-source-danger{background:var(--dsw-alias-state-error-primary);color:#fff}
.qrs-modal-backdrop{position:fixed;inset:0;background:rgba(0,0,0,.35);display:flex;align-items:center;justify-content:center;z-index:55}
.qrs-modal{width:min(480px,92vw);max-height:86vh;display:flex;flex-direction:column;gap:10px;padding:18px;background:var(--dsw-alias-bg-overlay);border:.5px solid var(--dsw-alias-border-l2);border-radius:14px;color:var(--dsw-alias-label-primary);overflow:auto}
.qrs-modal.is-wide{width:min(620px,94vw)}
.qrs-modal h2{margin:0;font-size:15px}
.qrs-modal input[type=text],.qrs-modal input[type=url],.qrs-modal input:not([type]),.qrs-modal select,.qrs-modal textarea{width:100%;font:inherit;font-size:13px;color:var(--dsw-alias-label-primary);background:var(--dsw-alias-bg-base);border:.5px solid var(--dsw-alias-border-l2);border-radius:8px;padding:7px 10px}
.qrs-modal-head{display:flex;align-items:center;justify-content:space-between}
.qrs-modal-body{display:flex;flex-direction:column;gap:10px}
.qrs-modal-actions{display:flex;justify-content:flex-end;gap:8px}
.qrs-modal-actions button,.qrs-modal-row button,.qrs-modal-body button{padding:6px 12px;font:inherit;font-size:13px;color:var(--dsw-alias-label-primary);background:var(--dsw-alias-bg-layer-2);border:.5px solid var(--dsw-alias-border-l2);border-radius:8px;cursor:pointer}
.qrs-modal-row{display:flex;gap:8px;flex-wrap:wrap}
.qrs-modal-note{margin:0;font-size:12px;color:var(--dsw-alias-label-secondary)}
.qrs-settings-backdrop{position:fixed;inset:0;z-index:60;display:flex;align-items:center;justify-content:center;padding:24px;background:rgba(0,0,0,.32)}
.qrs-settings-page{width:min(820px,100%);height:min(780px,100%);min-height:0;display:flex;flex-direction:column;border:1px solid var(--qrs-border);border-radius:14px;background:var(--dsw-alias-bg-overlay);color:var(--qrs-fg);box-shadow:0 18px 48px rgba(0,0,0,.2);overflow:hidden}
.qrs-settings-head{display:flex;align-items:center;justify-content:space-between;padding:16px 20px 10px}.qrs-settings-head>div{display:flex;align-items:baseline;gap:9px}.qrs-settings-head strong{font-size:18px}.qrs-settings-head span{font-size:12px;color:var(--qrs-muted)}
.qrs-settings-tabs{display:flex;gap:4px;padding:0 16px 10px;border-bottom:1px solid var(--qrs-border)}.qrs-settings-tabs button{border:0;border-radius:7px;background:transparent;color:var(--qrs-muted);padding:7px 14px;font:inherit;cursor:pointer}.qrs-settings-tabs button[aria-current=page]{background:var(--qrs-bg-2);color:var(--qrs-fg);font-weight:600}
.qrs-settings-content{flex:1;min-height:0;overflow:auto;padding:18px 22px}.qrs-settings-content section{display:flex;flex-direction:column;gap:14px}.qrs-settings-content h3{font-size:14px;margin:8px 0 0}.qrs-settings-content p{line-height:1.6}.qrs-settings-content .qrs-reading-settings-fields{max-width:500px}.qrs-settings-content .qrs-reading-setting{grid-template-columns:110px minmax(0,1fr) 54px}.qrs-settings-content .qrs-reading-reset{max-width:500px;margin-top:0}.qrs-settings-content .qrs-field{max-width:560px}.qrs-settings-content .qrs-field input[type=url]{width:100%;padding:8px 10px;border:1px solid var(--qrs-border);border-radius:7px;background:var(--qrs-bg);color:var(--qrs-fg);font:inherit}.qrs-settings-ai{margin-top:8px}
.qrs-settings-content .qrs-modal-row button{border:1px solid var(--qrs-border);border-radius:7px;background:var(--qrs-bg-2);color:var(--qrs-fg);padding:6px 10px;font:inherit;cursor:pointer}.qrs-settings-content .qrs-modal-row{display:flex;gap:8px}
.qrs-settings-footer{display:flex;justify-content:space-between;align-items:center;gap:12px;min-height:55px;padding:10px 20px;border-top:1px solid var(--qrs-border);font-size:12px;color:var(--qrs-muted)}.qrs-settings-footer button{border:0;border-radius:7px;background:var(--qrs-accent);color:white;padding:7px 14px;font:inherit;cursor:pointer}.qrs-settings-footer button:disabled{opacity:.5;cursor:default}
@container (max-width:560px){.qrs-settings-backdrop{padding:0}.qrs-settings-page{width:100%;height:100%;border-radius:0}.qrs-settings-content{padding:16px}.qrs-settings-content .qrs-reading-setting{grid-template-columns:80px minmax(0,1fr) 50px}}
.qrs-field{display:flex;flex-direction:column;gap:5px;font-size:12px;color:var(--dsw-alias-label-secondary)}
.qrs-field-check{flex-direction:row;align-items:center;gap:8px}
.qrs-reading-settings{position:absolute;z-index:5;top:100%;right:12px;max-height:calc(100vh - 180px);overflow:auto;width:300px;max-width:calc(100vw - 32px);padding:14px;border:.5px solid var(--dsw-alias-border-l2);border-radius:10px;background:var(--dsw-alias-bg-overlay);color:var(--dsw-alias-label-primary);box-shadow:0 10px 30px rgba(0,0,0,.22)}
.qrs-reading-settings-head{display:flex;align-items:center;justify-content:space-between;margin-bottom:12px}
.qrs-reading-settings-head strong{font-size:14px}
.qrs-reading-settings-head button{padding:4px 10px;font:inherit;font-size:12px;background:var(--dsw-alias-bg-layer-2);border:.5px solid var(--dsw-alias-border-l2);border-radius:7px;color:inherit;cursor:pointer}
.qrs-reading-settings-fields{display:grid;gap:12px}
.qrs-reading-setting{display:grid;grid-template-columns:72px minmax(0,1fr) 54px;align-items:center;gap:8px;color:var(--dsw-alias-label-secondary);font-size:12px}
.qrs-reading-setting select,.qrs-reading-setting input{grid-column:2/-1;min-width:0;font:inherit;font-size:12px;color:inherit;background:var(--dsw-alias-bg-base);border:.5px solid var(--dsw-alias-border-l2);border-radius:7px;padding:5px 8px}
.qrs-reading-setting select{width:100%;height:32px;appearance:auto}.qrs-reading-setting output{white-space:nowrap;grid-column:3;grid-row:1;color:var(--dsw-alias-label-primary);font-variant-numeric:tabular-nums}
.qrs-reading-setting input[type=range]{grid-row:2;padding:0;border:0;background:transparent}
.qrs-reading-setting-check{grid-template-columns:84px auto}
.qrs-reading-setting-check input{grid-column:2;justify-self:start}
.qrs-reading-reset{width:100%;margin-top:14px;padding:6px;font:inherit;font-size:12px;color:var(--dsw-alias-label-secondary);background:var(--dsw-alias-bg-layer-2);border:.5px solid var(--dsw-alias-border-l2);border-radius:7px;cursor:pointer}
.qrs-channel-backdrop{position:fixed;inset:0;z-index:58;background:rgba(0,0,0,.28);display:flex;align-items:flex-start;justify-content:center;padding-top:12vh}
.qrs-channel-picker{width:min(430px,92vw);max-height:520px;display:flex;flex-direction:column;padding:8px;border:.5px solid var(--dsw-alias-border-l2);border-radius:12px;background:var(--dsw-alias-bg-overlay);color:var(--dsw-alias-label-primary);box-shadow:0 14px 40px rgba(0,0,0,.28);overflow:hidden}
.qrs-channel-top{display:flex;gap:6px;align-items:center;margin-bottom:8px}
.qrs-channel-top input[type=search]{flex:1;height:36px;font:inherit;font-size:13px;color:inherit;background:var(--dsw-alias-bg-base);border:.5px solid var(--dsw-alias-border-l2);border-radius:8px;padding:0 10px}
.qrs-channel-manage{display:inline-flex;align-items:center;gap:6px;height:36px;padding:0 10px;font:inherit;font-size:12px;color:inherit;background:transparent;border:.5px solid var(--dsw-alias-border-l2);border-radius:8px;cursor:pointer;white-space:nowrap}
.qrs-channel-options{overflow-y:auto;overscroll-behavior:contain;min-height:0}
.qrs-channel-section{padding:14px 10px 5px;color:var(--dsw-alias-label-secondary);font-size:11px}
.qrs-channel-option-wrap{display:flex;align-items:center;border-radius:6px}
.qrs-channel-option{display:flex;align-items:center;gap:9px;min-width:0;flex:1;padding:7px 10px;min-height:36px;text-align:left;border:0;border-radius:6px;background:transparent;color:inherit;font:inherit;cursor:pointer}
.qrs-channel-option:hover{background:var(--dsw-alias-bg-layer-2)}
.qrs-channel-copy{flex:1;min-width:0;display:flex;flex-direction:column;gap:2px}
.qrs-channel-name{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:13px}
.qrs-channel-subtitle{color:var(--dsw-alias-label-secondary);font-size:11px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.qrs-channel-check{display:flex;flex-shrink:0;color:var(--dsw-alias-brand-primary)}
.qrs-channel-empty{padding:22px 12px;color:var(--dsw-alias-label-secondary);text-align:center;font-size:13px}
.qrs-channel-close{align-self:flex-end;margin-top:6px;padding:5px 12px;font:inherit;font-size:12px;color:inherit;background:transparent;border:.5px solid var(--dsw-alias-border-l2);border-radius:7px;cursor:pointer}
.qmrss-btn{font:inherit;font-size:13px;color:var(--dsw-alias-label-primary);background:var(--dsw-alias-bg-layer-2);border:.5px solid var(--dsw-alias-border-l2);border-radius:8px;padding:5px 10px;cursor:pointer;display:inline-flex;align-items:center;gap:5px;text-decoration:none}
.qmrss-btn:hover{background:var(--dsw-alias-bg-overlay)}
.qmrss-btn:disabled{opacity:.5;cursor:default}
.qmrss-row{display:flex;gap:8px;justify-content:flex-end;flex-wrap:wrap}
.qmrss-empty{padding:14px 6px;color:var(--dsw-alias-label-secondary);text-align:center;font-size:13px;line-height:1.7}
.qmrss-dialog-backdrop{position:fixed;inset:0;background:rgba(0,0,0,.35);display:flex;align-items:center;justify-content:center;z-index:57}
.qmrss-dialog{background:var(--dsw-alias-bg-overlay);border:.5px solid var(--dsw-alias-border-l2);border-radius:14px;padding:18px;width:min(480px,92vw);max-height:86vh;overflow-y:auto;display:flex;flex-direction:column;gap:10px;color:var(--dsw-alias-label-primary)}
.qmrss-dialog h3{margin:0;font-size:15px}
.qmrss-dialog input,.qmrss-dialog select,.qmrss-dialog textarea{width:100%;font:inherit;font-size:13px;color:var(--dsw-alias-label-primary);background:var(--dsw-alias-bg-base);border:.5px solid var(--dsw-alias-border-l2);border-radius:8px;padding:7px 10px}
.qmrss-dialog fieldset{border:.5px solid var(--dsw-alias-border-l1);border-radius:10px;padding:10px;display:grid;gap:8px}
.qmrss-dialog.qrs-discover{width:min(720px,calc(100vw - 32px));height:min(740px,calc(100vh - 56px));max-height:none;padding:0;gap:0;overflow:hidden;border-radius:16px;box-shadow:0 18px 56px rgba(0,0,0,.18)}
.qrs-discover-head{display:flex;align-items:flex-start;justify-content:space-between;gap:16px;padding:23px 26px 16px;flex:none}
.qrs-discover-head h3{font-size:19px;line-height:1.4;font-weight:650}
.qrs-discover-head p{margin:4px 0 0;color:var(--dsw-alias-label-secondary);font-size:12px}
.qrs-discover-head .qrs-icon{margin:-4px -6px 0 0;flex:none}
.qrs-discover-filters{padding:0 26px 8px;flex:none}
.qrs-discover-search{display:flex;align-items:center;gap:9px;height:40px;padding:0 12px;background:var(--dsw-alias-bg-layer-2);border:1px solid transparent;border-radius:9px;color:var(--dsw-alias-label-secondary)}
.qrs-discover-search:focus-within{border-color:var(--dsw-alias-brand-primary)}
.qrs-discover-search svg{width:16px;height:16px;flex:none}
.qmrss-dialog .qrs-discover-search input{min-width:0;width:100%;height:100%;padding:0;border:0;background:transparent;outline:0;font-size:13px}
.qrs-discover-categories{display:flex;gap:6px;align-items:center;overflow-x:auto;padding:14px 0 10px}
.qrs-discover-categories button{white-space:nowrap;border:0;border-radius:7px;padding:6px 11px;background:transparent;color:var(--dsw-alias-label-secondary);font:inherit;font-size:13px;cursor:pointer}
.qrs-discover-categories button:hover{background:var(--dsw-alias-bg-layer-2)}
.qrs-discover-categories button.active{background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary);font-weight:600}
.qrs-discover-filter-line{height:30px;display:flex;justify-content:space-between;align-items:center;color:var(--dsw-alias-label-tertiary,var(--dsw-alias-label-secondary));font-size:12px}
.qmrss-dialog .qrs-discover-filter-line select{width:auto;max-width:180px;padding:3px 24px 3px 8px;font-size:12px;border:0;background:transparent;cursor:pointer}
.qrs-discover-filter-line select:disabled{opacity:.45;cursor:default}
.qrs-discover-results{overflow-y:auto;min-height:0;flex:1;padding:0 26px}
.qrs-discover-row{display:flex;align-items:center;gap:12px;min-height:68px;border-bottom:.5px solid var(--dsw-alias-border-l1)}
.qrs-discover-avatar{display:grid;place-items:center;width:36px;height:36px;flex:none;border-radius:9px;background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-secondary);font-size:15px;font-weight:600}
.qrs-discover-info{display:flex;flex:1;min-width:0;flex-direction:column;gap:3px}
.qrs-discover-info strong{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:13px;font-weight:600}
.qrs-discover-info>span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--dsw-alias-label-secondary);font-size:11px}
.qrs-discover-dot{padding:0 2px}
.qrs-discover-add{display:inline-flex;align-items:center;justify-content:center;gap:4px;flex:none;min-width:72px;height:30px;padding:0 10px;border:.5px solid var(--dsw-alias-border-l2);border-radius:7px;background:transparent;color:var(--dsw-alias-label-primary);font:inherit;font-size:12px;cursor:pointer}
.qrs-discover-add:hover:not(:disabled){background:var(--dsw-alias-bg-layer-2)}
.qrs-discover-add:disabled{opacity:.5;cursor:default}
.qrs-discover-add svg{width:13px;height:13px}
.qrs-discover-more{display:block;margin:14px auto 18px;padding:6px 14px;border:0;background:transparent;color:var(--dsw-alias-brand-primary);font:inherit;font-size:12px;cursor:pointer}
.qrs-discover-empty{padding:72px 10px;text-align:center;color:var(--dsw-alias-label-secondary);font-size:13px}
.qrs-discover-foot{flex:none;display:flex;flex-wrap:wrap;gap:4px 12px;justify-content:space-between;border-top:.5px solid var(--dsw-alias-border-l1);padding:10px 26px 14px;color:var(--dsw-alias-label-secondary);font-size:11px;line-height:1.5}
.qrs-discover-foot a{color:inherit;text-decoration:underline;text-underline-offset:2px}
.qrs-discover-message{width:100%;padding:4px 0;color:var(--dsw-alias-label-primary);font-size:12px}
@media (max-width:600px){.qmrss-dialog.qrs-discover{height:calc(100vh - 30px)}.qrs-discover-head{padding:18px 18px 13px}.qrs-discover-filters{padding:0 18px 6px}.qrs-discover-results{padding:0 18px}.qrs-discover-foot{padding:10px 18px}.qrs-discover-avatar{width:32px;height:32px}.qrs-discover-row{gap:9px}}
.qmrss-article{font-size:15px;line-height:1.8}
.qmrss-article h1{font-size:20px;margin:.2em 0 .6em}
.qmrss-article p{margin:.7em 0}
.qmrss-article a{color:var(--dsw-alias-brand-primary)}
.qrs-root{position:relative}.qrs-root[data-titlebar=true]{padding-top:40px}.qrs-root[data-titlebar=true]::before{content:"";position:absolute;top:0;left:0;right:0;height:38px;-webkit-app-region:drag}.qrs-reading-settings{flex-shrink:0}.qrs-reading-setting select{color:var(--dsw-alias-label-primary);padding-right:22px}.qrs-reading-setting input[type=range]{width:100%;height:20px}.qrs-reader-toolbar{height:auto;min-height:44px;flex-wrap:wrap}.qrs-reader-nav{margin-left:0}.qrs-mode-select{flex-shrink:0}
@container (max-width:700px){.qrs-layout{grid-template-columns:min(240px,42cqw) 1px minmax(0,1fr)}.qrs-article{padding:20px 18px 70px}.qrs-actions{margin-left:0}.qrs-reading-settings{position:fixed;right:12px;top:70px}.qrs-entry-thumb{width:44px;height:44px}.qrs-root button.qrs-entry{padding:10px 10px 10px 18px}.qrs-reader-toolbar{gap:2px;padding:4px}.qrs-root .qrs-icon{width:28px;height:28px;padding:5px}}
@container (max-width:460px){.qrs-layout{grid-template-columns:minmax(0,1fr)}.qrs-reader{display:none}.qrs-root.qrs-focus .qrs-reader{display:block}.qrs-resize{display:none}}

`;
var VERSION_LABELS = { original: "\u539F\u6587", translation: "\u8BD1\u6587", rewrite: "AI \u89E3\u8BFB" };
var FALLBACK_READING = { ...READING_DEFAULTS };
var SOURCE_WIDTH_MIN = 240;
var SOURCE_WIDTH_MAX = 400;
var SOURCE_WIDTH_DEFAULT = 288;
function initialSourceWidth() {
  const saved = Number(localStorage.getItem("qrs.sourceWidth"));
  return Number.isFinite(saved) && saved >= SOURCE_WIDTH_MIN && saved <= SOURCE_WIDTH_MAX ? Math.round(saved) : SOURCE_WIDTH_DEFAULT;
}
var stylesReady = false;
function ensureStyles() {
  if (stylesReady) return;
  stylesReady = true;
  const style = document.createElement("style");
  style.dataset.plugin = "dsh-rss-reader";
  style.textContent = PANEL_CSS + refinements_default + reader_redesign_default + reader_typography_default + list_density_default;
  document.head.appendChild(style);
}
function ReaderIcon({ size = 18, active = false }) {
  return /* @__PURE__ */ (0, import_jsx_runtime15.jsx)("span", { style: { color: active ? "var(--dsw-alias-brand-primary)" : "inherit", display: "inline-flex", alignItems: "center" }, children: /* @__PURE__ */ (0, import_jsx_runtime15.jsx)(Icon2, { name: "rss", size, strokeWidth: 1.8 }) });
}
function formatDate(value) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return `${date.getFullYear()}/${date.getMonth() + 1}/${date.getDate()}`;
}
function formatRelativeDate(value) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const elapsed = Date.now() - date.getTime();
  if (elapsed >= 0 && elapsed < 6e4) return "\u521A\u521A";
  if (elapsed >= 0 && elapsed < 36e5) return `${Math.floor(elapsed / 6e4)} \u5206\u949F\u524D`;
  if (elapsed >= 0 && elapsed < 864e5) return `${Math.floor(elapsed / 36e5)} \u5C0F\u65F6\u524D`;
  if (elapsed >= 0 && elapsed < 7 * 864e5) return `${Math.floor(elapsed / 864e5)} \u5929\u524D`;
  return `${date.getFullYear()} \u5E74 ${date.getMonth() + 1} \u6708 ${date.getDate()} \u65E5`;
}
function ReaderPage({ api, SessionProvider, renderSlot }) {
  const [channels, setChannels] = (0, import_react16.useState)([]);
  const [channel, setChannel] = (0, import_react16.useState)(() => {
    const saved = localStorage.getItem("qrs.channel");
    if (!saved || saved === "feeds:all" || saved === "collection" || saved === "podscribe" || saved === "qiaomu" || saved.startsWith("qiaomu:")) return "all";
    return saved;
  });
  const [filter, setFilter] = (0, import_react16.useState)("all");
  const [query, setQuery] = (0, import_react16.useState)("");
  const [searchOpen, setSearchOpen] = (0, import_react16.useState)(false);
  const [page, setPage] = (0, import_react16.useState)({ entries: [], hasMore: false, nextCursor: void 0 });
  const [loading, setLoading] = (0, import_react16.useState)(true);
  const [loadingMore, setLoadingMore] = (0, import_react16.useState)(false);
  const [pageError, setPageError] = (0, import_react16.useState)("");
  const [refreshing, setRefreshing] = (0, import_react16.useState)(false);
  const [selected, setSelected] = (0, import_react16.useState)(void 0);
  const [toast, setToast] = (0, import_react16.useState)(void 0);
  const [dialog, setDialog] = (0, import_react16.useState)(void 0);
  const [settingsEntry, setSettingsEntry] = (0, import_react16.useState)({ tab: "reading", addPrompt: false });
  const [pickerOpen, setPickerOpen] = (0, import_react16.useState)(false);
  const [pickerAnchor, setPickerAnchor] = (0, import_react16.useState)(null);
  const [menu, setMenu] = (0, import_react16.useState)(null);
  const [sourceDialog, setSourceDialog] = (0, import_react16.useState)(null);
  const [noteSettings, setNoteSettings] = (0, import_react16.useState)({ markdownFolder: "", flomo: { configured: false } });
  const [noteBusy, setNoteBusy] = (0, import_react16.useState)(false);
  const [lastNoteTarget, setLastNoteTarget] = (0, import_react16.useState)(() => {
    try {
      const saved = localStorage.getItem("qrs.noteTarget.last");
      return ["markdown-folder", "flomo"].includes(saved) ? saved : "";
    } catch {
      return "";
    }
  });
  const menuRef = (0, import_react16.useRef)(null);
  const noteSplitRef = (0, import_react16.useRef)(null);
  (0, import_react16.useEffect)(() => {
    if (dialog) {
      setPickerOpen(false);
      setMenu(null);
    }
  }, [dialog]);
  (0, import_react16.useEffect)(() => {
    if (!menu) return void 0;
    const trigger = menu.trigger;
    const dismiss = () => setMenu(null);
    const onPointerDown = (event) => {
      const target = event.target;
      if (!target || typeof target !== "object") return;
      if (menuRef.current?.contains(target) || trigger?.contains?.(target)) return;
      dismiss();
    };
    const onKeyDown = (event) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      event.stopPropagation();
      dismiss();
      trigger?.focus?.();
    };
    document.addEventListener("pointerdown", onPointerDown, true);
    document.addEventListener("keydown", onKeyDown, true);
    document.addEventListener("scroll", dismiss, true);
    window.addEventListener("blur", dismiss);
    window.addEventListener("resize", dismiss);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown, true);
      document.removeEventListener("keydown", onKeyDown, true);
      document.removeEventListener("scroll", dismiss, true);
      window.removeEventListener("blur", dismiss);
      window.removeEventListener("resize", dismiss);
    };
  }, [menu]);
  const toggleMenu = (kind, event) => {
    const trigger = event.currentTarget;
    setMenu((current) => current?.kind === kind ? null : { kind, trigger });
  };
  const refreshNoteSettings = async () => {
    if (typeof api.getNoteSettings !== "function") return;
    try {
      const result = await api.getNoteSettings();
      if (result?.settings) setNoteSettings(result.settings);
    } catch {
    }
  };
  (0, import_react16.useEffect)(() => {
    void refreshNoteSettings();
    const reload = () => {
      void refreshNoteSettings();
    };
    window.addEventListener("qrs-note-settings-changed", reload);
    return () => window.removeEventListener("qrs-note-settings-changed", reload);
  }, [api]);
  const openPicker = (event) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const width = Math.min(480, window.innerWidth - 24);
    const left = Math.max(12, Math.min(rect.left, window.innerWidth - width - 12));
    const top = Math.max(12, Math.min(rect.bottom + 8, window.innerHeight - 580));
    setPickerAnchor({ left, top });
    setPickerOpen(true);
  };
  const [appearanceOpen, setAppearanceOpen] = (0, import_react16.useState)(false);
  const [columns, setColumns] = (0, import_react16.useState)(() => localStorage.getItem("qrs.columns") === "2" ? 2 : 3);
  const [showTwoColList, setShowTwoColList] = (0, import_react16.useState)(false);
  const [markingAll, setMarkingAll] = (0, import_react16.useState)(false);
  const [focused, setFocused] = (0, import_react16.useState)(false);
  const [reading, setReading] = (0, import_react16.useState)(FALLBACK_READING);
  const [listWidth, setListWidth] = (0, import_react16.useState)(() => Number(localStorage.getItem("qrs.listWidth")) || 320);
  const [sourceWidth, setSourceWidth] = (0, import_react16.useState)(initialSourceWidth);
  const [askContext, setAskContext] = (0, import_react16.useState)(null);
  const activeChannelRef = (0, import_react16.useRef)(channel);
  activeChannelRef.current = channel;
  const automaticRefresh = (0, import_react16.useRef)(/* @__PURE__ */ new Map());
  const silentReloadRef = (0, import_react16.useRef)(null);
  const refreshBusyRef = (0, import_react16.useRef)(false);
  refreshBusyRef.current = refreshing;
  const [passage, setPassage] = (0, import_react16.useState)(null);
  const selectionSerial = (0, import_react16.useRef)(0);
  const proseRef = (0, import_react16.useRef)();
  const rootRef = (0, import_react16.useRef)();
  const workareaRef = (0, import_react16.useRef)();
  const companionDrag = (0, import_react16.useRef)(false);
  const sourceDrag = (0, import_react16.useRef)(false);
  const sourceWidthRef = (0, import_react16.useRef)(sourceWidth);
  const [companionWidth, setCompanionWidth] = (0, import_react16.useState)(() => {
    const saved = Number(localStorage.getItem("qrs.companionWidth"));
    return Number.isFinite(saved) && saved >= 25 && saved <= 75 ? saved : 44;
  });
  const companionWidthRef = (0, import_react16.useRef)(companionWidth);
  (0, import_react16.useEffect)(() => {
    const root = rootRef.current;
    if (!root) return;
    const update = () => {
      const r = root.getBoundingClientRect();
      root.dataset.titlebar = String(window.location.protocol === "dsh-app:" && /Mac/.test(navigator.platform) && r.left < 110 && r.top < 45);
    };
    update();
    if (!globalThis.ResizeObserver) return;
    const observer = new ResizeObserver(update);
    observer.observe(root);
    return () => observer.disconnect();
  }, []);
  (0, import_react16.useEffect)(() => {
    const record = selected?.article;
    if (record) localStorage.setItem("qrs.view." + channel, JSON.stringify({ key: record.key, active: selected.active }));
  }, [selected?.article?.key, selected?.active, channel]);
  (0, import_react16.useEffect)(() => {
    setPassage(null);
  }, [selected?.article?.key]);
  (0, import_react16.useEffect)(() => {
    const highlights = globalThis.CSS?.highlights;
    const HighlightType = globalThis.Highlight;
    if (!highlights || !HighlightType) return;
    const range = passage && proseRef.current ? quoteRange(proseRef.current, passage) : null;
    if (range) highlights.set("qrs-reading-selection", new HighlightType(range));
    else highlights.delete("qrs-reading-selection");
    return () => highlights.delete("qrs-reading-selection");
  }, [passage, selected?.article?.key, selected?.active]);
  const toastTimer = (0, import_react16.useRef)();
  const pageRequest = (0, import_react16.useRef)(0);
  const articleRequest = (0, import_react16.useRef)(0);
  const searchInput = (0, import_react16.useRef)();
  const listRef = (0, import_react16.useRef)();
  const listWindow = (0, import_react16.useRef)(new ListWindow(130));
  const listRaf = (0, import_react16.useRef)(0);
  const [listRange, setListRange] = (0, import_react16.useState)({ start: 0, end: 0, before: 0, after: 0 });
  const syncListWindow = (0, import_react16.useCallback)(() => {
    const element = listRef.current;
    if (!element) return;
    const count = listWindow.current.ids.length;
    if (!element.clientHeight) {
      setListRange((previous) => previous.start === 0 && previous.end === count ? previous : { start: 0, end: count, before: 0, after: 0 });
      return;
    }
    const next = listWindow.current.range(element.scrollTop, element.clientHeight);
    setListRange((previous) => previous.start === next.start && previous.end === next.end && Math.abs(previous.before - next.before) < 1 && Math.abs(previous.after - next.after) < 1 ? previous : next);
  }, []);
  const scheduleListSync = (0, import_react16.useCallback)(() => {
    if (listRaf.current) return;
    const schedule = typeof requestAnimationFrame === "function" ? requestAnimationFrame : (callback) => setTimeout(callback, 16);
    listRaf.current = schedule(() => {
      listRaf.current = 0;
      syncListWindow();
    });
  }, [syncListWindow]);
  const measureRow = (0, import_react16.useCallback)((key, element) => {
    if (!element) return;
    if (listWindow.current.measure(key, element.getBoundingClientRect().height)) scheduleListSync();
  }, [scheduleListSync]);
  (0, import_react16.useEffect)(() => () => {
    if (listRaf.current) {
      if (typeof cancelAnimationFrame === "function") cancelAnimationFrame(listRaf.current);
      else clearTimeout(listRaf.current);
    }
    listRaf.current = 0;
  }, []);
  const notify = (message, isError = false) => {
    setToast({ message, isError });
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(void 0), isError ? 4200 : 2400);
  };
  const run = async (promise, { errorPrefix = "\u64CD\u4F5C\u5931\u8D25" } = {}) => {
    try {
      return await promise;
    } catch (error) {
      notify(`${errorPrefix}\uFF1A${error?.message ?? String(error)}`, true);
      return void 0;
    }
  };
  const applyReading = async (patch) => {
    const next = { ...reading, ...patch };
    setReading(next);
    await run(api.saveSettings(patch), { errorPrefix: "\u4FDD\u5B58\u9605\u8BFB\u8BBE\u7F6E\u5931\u8D25" });
  };
  (0, import_react16.useEffect)(() => {
    void api.getSettings().then((result) => setReading({ ...FALLBACK_READING, ...result.settings })).catch(() => {
    });
    const reload = () => {
      void api.getSettings().then((result) => setReading({ ...FALLBACK_READING, ...result.settings })).catch(() => {
      });
    };
    window.addEventListener("qrs-settings-changed", reload);
    return () => window.removeEventListener("qrs-settings-changed", reload);
  }, [api]);
  const loadChannels = async () => {
    const data = await run(api.listChannels(), { errorPrefix: "\u8BFB\u53D6\u9891\u9053\u5931\u8D25" });
    if (data) {
      setChannels(data.channels);
      const active2 = activeChannelRef.current;
      if (data.channels.length > 0 && active2 !== "all" && !data.channels.some((item) => item.key === active2)) setChannel("all");
    }
    return data?.channels ?? [];
  };
  const loadPage = async (cursor, replace = true) => {
    const request = ++pageRequest.current;
    if (replace) setLoading(true);
    else setLoadingMore(true);
    setPageError("");
    try {
      const data = await api.listEntries({ channel, filter, search: query || void 0, cursor });
      if (request !== pageRequest.current) return;
      if (!data || !Array.isArray(data.entries)) throw new Error("\u9605\u8BFB\u670D\u52A1\u8FD4\u56DE\u4E86\u65E0\u6548\u7684\u6587\u7AE0\u5217\u8868");
      setPage((previous) => replace ? data : {
        entries: [...previous.entries, ...data.entries.filter((entry) => !previous.entries.some((seen) => seen.key === entry.key))],
        hasMore: data.hasMore,
        nextCursor: data.nextCursor
      });
    } catch (error) {
      if (request === pageRequest.current) setPageError(error?.message ?? String(error));
    } finally {
      if (request === pageRequest.current) {
        setLoading(false);
        setLoadingMore(false);
      }
    }
  };
  (0, import_react16.useEffect)(() => {
    let cancelled = false;
    void (async () => {
      ensureStyles();
      const loaded = await loadChannels();
      if (cancelled) return;
      if (!loaded.some((item) => item.total > 0)) {
        setRefreshing(true);
        await run(api.refresh(void 0), { errorPrefix: "\u9996\u6B21\u5237\u65B0\u5931\u8D25" });
        setRefreshing(false);
        await loadChannels();
        if (!cancelled) await loadPage(void 0, true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);
  (0, import_react16.useEffect)(() => {
    localStorage.setItem("qrs.channel", channel);
    setPage({ entries: [], hasMore: false, nextCursor: void 0 });
    void loadPage(void 0, true);
  }, [channel, filter, query]);
  (0, import_react16.useEffect)(() => {
    const entry = channels.find((item) => item.key === channel);
    if (!entry || channel === "favorites" || entry.total > 0 && channel === "all") return;
    const last = automaticRefresh.current.get(channel) ?? 0;
    if (Date.now() - last < (entry.total > 0 ? 15 * 6e4 : 6e4)) return;
    automaticRefresh.current.set(channel, Date.now());
    let cancelled = false;
    setRefreshing(true);
    void api.refresh(channel).then((outcome) => {
      if (cancelled || activeChannelRef.current !== channel) return;
      return Promise.all([loadChannels(), loadPage(void 0, true)]).then(() => {
        if (outcome?.error) setPageError(outcome.error);
        if (!cancelled && activeChannelRef.current === channel) return reloadOpenArticle();
      });
    }).catch((error) => {
      if (!cancelled && activeChannelRef.current === channel) setPageError(error?.message ?? String(error));
    }).finally(() => setRefreshing(false));
    return () => {
      cancelled = true;
    };
  }, [channel, channels]);
  const openArticle = async (key, restoreVersion) => {
    const request = ++articleRequest.current;
    setShowTwoColList(false);
    setSelected({ loading: true, key });
    setPassage(null);
    if (document.querySelector(".qrs-root")?.clientWidth > 0 && document.querySelector(".qrs-root").clientWidth < 460) setFocused(true);
    const data = await run(api.getArticle(key), { errorPrefix: "\u8BFB\u53D6\u6B63\u6587\u5931\u8D25" });
    if (request !== articleRequest.current) return;
    if (!data) {
      setSelected({ error: true, key });
      return;
    }
    const requestedVersion = restoreVersion || reading.defaultVersion;
    setSelected({ ...data, article: { ...data.article, read: true }, requestedVersion, active: resolveReadingVersion(requestedVersion, data) });
    document.querySelector(".qrs-reader")?.scrollTo?.({ top: 0 });
    if (data.article?.read === false) {
      void api.setRead([key], true).then(() => loadChannels()).catch((e) => notify(e.message, true));
      setPage((previous) => ({ ...previous, entries: previous.entries.map((entry) => entry.key === key ? { ...entry, read: true } : entry) }));
    }
  };
  const reloadOpenArticle = async () => {
    const key = selected?.article?.key;
    if (!key) return;
    const data = await run(api.getArticle(key), { errorPrefix: "\u91CD\u65B0\u8BFB\u53D6\u6587\u7AE0\u5931\u8D25" });
    if (!data) return;
    setSelected((previous) => {
      if (previous?.article?.key !== key) return previous;
      return {
        ...data,
        requestedVersion: previous.requestedVersion,
        active: resolveReadingVersion(previous.requestedVersion, data),
        article: { ...data.article, read: true }
      };
    });
  };
  silentReloadRef.current = async () => {
    await loadChannels();
    await loadPage(void 0, true);
    await reloadOpenArticle();
  };
  (0, import_react16.useEffect)(() => {
    try {
      const saved = JSON.parse(localStorage.getItem("qrs.view." + channel) || "null");
      if (saved?.key) void openArticle(saved.key, saved.active);
    } catch {
    }
  }, []);
  (0, import_react16.useEffect)(() => {
    const tick = () => {
      if (typeof document !== "undefined" && document.visibilityState === "hidden") return;
      if (refreshBusyRef.current) return;
      const reload = silentReloadRef.current;
      if (typeof reload === "function") void reload().catch(() => {
      });
    };
    const timer = setInterval(tick, 5 * 6e4);
    const onVisible = () => {
      if (typeof document !== "undefined" && document.visibilityState === "visible") tick();
    };
    if (typeof document !== "undefined") document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(timer);
      if (typeof document !== "undefined") document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);
  const refresh = async (target) => {
    setRefreshing(true);
    const outcome = await run(api.refresh(target), { errorPrefix: "\u5237\u65B0\u5931\u8D25" });
    setRefreshing(false);
    if (outcome) {
      const bits = [];
      if (outcome.feeds !== void 0) bits.push(`\u8BA2\u9605\u6E90 ${outcome.feeds} \u4E2A`);
      notify(bits.length > 0 ? `\u5DF2\u5237\u65B0\uFF1A${bits.join("\uFF0C")}` : "\u5DF2\u5237\u65B0");
    }
    await Promise.all([loadChannels(), loadPage(void 0, true)]);
    await reloadOpenArticle();
  };
  const toggleFavorite = async (key, favorite) => {
    const result = await run(api.setFavorite(key, !favorite), { errorPrefix: "\u6536\u85CF\u5931\u8D25" });
    if (!result) return;
    setPage((previous) => ({ ...previous, entries: previous.entries.map((entry) => entry.key === key ? { ...entry, favorite: !favorite } : entry) }));
    if (selected?.article?.key === key) setSelected((current) => ({ ...current, article: { ...current.article, favorite: !favorite } }));
    if (channel === "favorites" || filter === "favorites") await loadPage(void 0, true);
    await loadChannels();
  };
  const setRead = async (key, read) => {
    const result = await run(api.setRead([key], read), { errorPrefix: "\u6807\u8BB0\u5931\u8D25" });
    if (!result) return;
    setPage((previous) => ({ ...previous, entries: previous.entries.map((entry) => entry.key === key ? { ...entry, read } : entry) }));
    if (selected?.article?.key === key) setSelected((current) => ({ ...current, article: { ...current.article, read } }));
    await loadChannels();
  };
  const toggleColumns = () => {
    setShowTwoColList(false);
    setColumns((previous) => {
      const next = previous === 3 ? 2 : 3;
      localStorage.setItem("qrs.columns", String(next));
      return next;
    });
  };
  const clampSourceWidth = (0, import_react16.useCallback)((value) => {
    const available = rootRef.current?.clientWidth || 1400;
    const maximum = Math.min(SOURCE_WIDTH_MAX, Math.max(SOURCE_WIDTH_MIN, available - 520));
    return Math.round(Math.min(Math.max(value, SOURCE_WIDTH_MIN), maximum));
  }, []);
  const setSourceWidthBy = (value, persist = true) => {
    const next = clampSourceWidth(value);
    sourceWidthRef.current = next;
    setSourceWidth(next);
    if (persist) localStorage.setItem("qrs.sourceWidth", String(next));
  };
  const startSourceDrag = (event) => {
    if (columns !== 2) return;
    event.preventDefault();
    sourceDrag.current = true;
    try {
      event.currentTarget.setPointerCapture?.(event.pointerId);
    } catch {
    }
    event.currentTarget.dataset.dragging = "true";
  };
  const moveSourceDrag = (event) => {
    if (!sourceDrag.current) return;
    const rect = workareaRef.current?.getBoundingClientRect();
    if (!rect) return;
    setSourceWidthBy(event.clientX - rect.left, false);
  };
  const finishSourceDrag = (event) => {
    if (!sourceDrag.current) return;
    sourceDrag.current = false;
    event.currentTarget.dataset.dragging = "false";
    localStorage.setItem("qrs.sourceWidth", String(sourceWidthRef.current));
  };
  const onSourceResizeKey = (event) => {
    const step = event.shiftKey ? 24 : 8;
    let next;
    if (event.key === "ArrowLeft" || event.key === "ArrowDown") next = sourceWidthRef.current - step;
    else if (event.key === "ArrowRight" || event.key === "ArrowUp") next = sourceWidthRef.current + step;
    else if (event.key === "Home") next = SOURCE_WIDTH_MIN;
    else if (event.key === "End") next = SOURCE_WIDTH_MAX;
    else return;
    event.preventDefault();
    setSourceWidthBy(next);
  };
  const markAllRead = async () => {
    if (markingAll) return;
    setMarkingAll(true);
    const result = await run(api.markAllRead(channel), { errorPrefix: "\u5168\u90E8\u6807\u8BB0\u4E3A\u5DF2\u8BFB\u5931\u8D25" });
    setMarkingAll(false);
    if (!result) return;
    setPage((previous) => ({ ...previous, entries: previous.entries.map((entry) => ({ ...entry, read: true })) }));
    setSelected((current) => current?.article ? { ...current, article: { ...current.article, read: true } } : current);
    await loadChannels();
    if (filter === "unread") await loadPage(void 0, true);
    notify(result.count > 0 ? `\u5DF2\u5C06 ${result.count} \u7BC7\u6587\u7AE0\u6807\u8BB0\u4E3A\u5DF2\u8BFB` : "\u8FD9\u4E2A\u9891\u9053\u6CA1\u6709\u672A\u8BFB\u6587\u7AE0");
  };
  const generate = async (kind) => {
    const key = selected?.article?.key;
    if (!key) return;
    setSelected((current) => ({ ...current, generating: kind }));
    const version = await run(api.generateVersion(key, kind), { errorPrefix: "\u751F\u6210\u5931\u8D25" });
    setSelected((current) => {
      if (current?.article?.key !== key) return current;
      return { ...current, generating: void 0, ...version ? {
        active: kind,
        requestedVersion: kind,
        versions: { ...current.versions, [kind]: { ...version, available: true } }
      } : {} };
    });
    if (version) notify("\u5DF2\u8F7D\u5165 Harness \u751F\u6210\u7248\u672C");
  };
  const navigate = (direction) => {
    const index = page.entries.findIndex((entry) => entry.key === selected?.article?.key);
    const target = page.entries[index < 0 ? 0 : index + direction];
    if (target) void openArticle(target.key);
  };
  const startDrag = (event) => {
    event.preventDefault();
    const startX = event.clientX;
    let width = listWidth;
    const move = (moveEvent) => {
      width = Math.round(Math.min(Math.max(startX === 0 ? 300 : listWidth + moveEvent.clientX - startX, 220), 520));
      setListWidth(width);
    };
    const up = () => {
      localStorage.setItem("qrs.listWidth", String(width));
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  };
  (0, import_react16.useEffect)(() => {
    const onKey = (event) => {
      if (dialog || sourceDialog || pickerOpen || askContext || appearanceOpen || menu || event.ctrlKey || event.metaKey || event.altKey) return;
      if (event.target?.closest?.('input,textarea,select,[contenteditable="true"]')) return;
      if (event.key === "j" || event.key === "k") {
        event.preventDefault();
        navigate(event.key === "j" ? 1 : -1);
      } else if (event.key === "[" || event.key === "f") {
        event.preventDefault();
        setFocused((current) => !current);
      } else if (event.key === "/") {
        event.preventDefault();
        setSearchOpen(true);
        setTimeout(() => searchInput.current?.focus(), 0);
      } else if (event.key === "Escape") {
        setFocused(false);
        setSearchOpen(false);
        setQuery("");
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [dialog, sourceDialog, pickerOpen, askContext, appearanceOpen, menu, page.entries, selected?.article?.key]);
  const activeArticle = selected && !selected.loading ? selected : void 0;
  const twoColListVisible = columns === 2 && (showTwoColList || !selected);
  const versions = activeArticle?.versions;
  const active = activeArticle?.active ?? "original";
  const audioUrl = articleAudioUrl(activeArticle?.article);
  const videoEmbed = audioUrl ? null : articleVideoEmbed(activeArticle?.article);
  const currentChannel = channels.find((item) => item.key === channel);
  const favoritesView = channel === "favorites";
  const channelNames = (0, import_react16.useMemo)(() => new Map(channels.map((item) => [item.key, item.name])), [channels]);
  const visibleEntries = page.entries;
  const listKeys = (0, import_react16.useMemo)(() => visibleEntries.map((entry) => entry.key), [visibleEntries]);
  (0, import_react16.useEffect)(() => {
    listWindow.current.setItems(listKeys);
    syncListWindow();
  }, [listKeys, syncListWindow]);
  (0, import_react16.useEffect)(() => {
    const element = listRef.current;
    if (!element || !globalThis.ResizeObserver) return;
    const observer = new ResizeObserver(() => syncListWindow());
    observer.observe(element);
    return () => observer.disconnect();
  }, [syncListWindow]);
  (0, import_react16.useEffect)(() => {
    const key = selected?.article?.key;
    const element = listRef.current;
    if (!key || !element) return;
    const index = listWindow.current.position(key);
    if (index === void 0) return;
    const range = listWindow.current.range(element.scrollTop, element.clientHeight);
    if (index >= range.start && index < range.end) return;
    element.scrollTop = Math.max(0, listWindow.current.offset(index) - element.clientHeight / 3);
    syncListWindow();
  }, [selected?.article?.key, syncListWindow]);
  const bodyHtml = (0, import_react16.useMemo)(() => {
    if (!activeArticle) return "";
    if (active === "original") return activeArticle.html ?? "";
    const markdown = versions?.[active]?.markdown;
    return markdown ? markdownToHtml(markdown) : "";
  }, [activeArticle, active, versions]);
  (0, import_react16.useEffect)(() => {
    if (askContext && activeArticle?.article) setAskContext((previous) => ({ ...previous, key: activeArticle.article.key, title: activeArticle.article.titleZh || activeArticle.article.title, version: active, selection: previous.key === activeArticle.article.key && previous.version === active ? previous.selection : "", quoteId: previous.key === activeArticle.article.key && previous.version === active ? previous.quoteId : void 0 }));
  }, [activeArticle?.article?.key, active]);
  const noteTargetAvailable = (target) => target === "markdown-folder" ? Boolean(noteSettings.markdownFolder) : target === "flomo" ? Boolean(noteSettings.flomo?.configured) : false;
  const effectiveLastNoteTarget = lastNoteTarget && noteTargetAvailable(lastNoteTarget) ? lastNoteTarget : "";
  const noteTargetLabel = effectiveLastNoteTarget === "markdown-folder" ? "Markdown \u6587\u4EF6\u5939" : "flomo";
  const lastNoteActionLabel = effectiveLastNoteTarget === "flomo" ? "\u53D1\u9001\u5230 flomo" : "\u4FDD\u5B58\u5230 Markdown \u6587\u4EF6\u5939";
  const rememberNoteTarget = (target) => {
    if (!["markdown-folder", "flomo"].includes(target)) return;
    setLastNoteTarget(target);
    try {
      localStorage.setItem("qrs.noteTarget.last", target);
    } catch {
    }
  };
  const openNoteSettings = () => {
    setMenu(null);
    setSettingsEntry({ tab: "notes", addPrompt: false });
    setDialog("settings");
  };
  const saveToNote = async (target) => {
    if (!activeArticle || noteBusy) return;
    setMenu(null);
    setNoteBusy(true);
    try {
      if (target === "clipboard") {
        const result = await api.renderArticleNote(activeArticle.article.key, active);
        if (!navigator.clipboard?.writeText) throw new Error("\u5F53\u524D\u73AF\u5883\u4E0D\u652F\u6301\u5199\u5165\u526A\u8D34\u677F");
        await navigator.clipboard.writeText(result.markdown);
        notify("\u5DF2\u590D\u5236 Markdown");
      } else {
        const result = await api.saveArticleNote({ key: activeArticle.article.key, version: active, target });
        if (target === "markdown-folder") {
          notify(result.alreadyExists ? `\u6587\u4EF6\u5DF2\u5B58\u5728\uFF0C\u672A\u8986\u76D6\uFF1A${result.fileName}` : `\u5DF2\u4FDD\u5B58\u5230 Markdown \u6587\u4EF6\u5939\uFF1A${result.fileName}`);
        } else notify("\u5DF2\u53D1\u9001\u5230 flomo");
        rememberNoteTarget(target);
      }
    } catch (error) {
      notify(`${target === "clipboard" ? "\u590D\u5236 Markdown \u5931\u8D25" : "\u4FDD\u5B58\u5230\u7B14\u8BB0\u5931\u8D25"}\uFF1A${error?.message ?? String(error)}`, true);
    } finally {
      setNoteBusy(false);
    }
  };
  const chooseNoteTarget = (target) => {
    if (noteBusy) return;
    if (target !== "clipboard" && !noteTargetAvailable(target)) {
      openNoteSettings();
      return;
    }
    void saveToNote(target);
  };
  const openNoteMenu = (event) => {
    if (noteBusy) return;
    void refreshNoteSettings();
    const trigger = event?.currentTarget ?? noteSplitRef.current;
    setMenu((current) => current?.kind === "article" ? null : { kind: "article", trigger });
  };
  const saveToLastNote = () => {
    if (noteBusy) return;
    if (!effectiveLastNoteTarget) {
      openNoteMenu();
      return;
    }
    void saveToNote(effectiveLastNoteTarget);
  };
  const articleListHidden = Boolean(selected && (askContext || focused || columns === 2 && !showTwoColList));
  const returnToList = () => {
    setMenu(null);
    if (askContext) {
      setAskContext(null);
      setPassage(null);
    }
    setFocused(false);
    setShowTwoColList(true);
    setTimeout(() => listRef.current?.querySelector(".qrs-selected")?.focus?.({ preventScroll: true }), 0);
  };
  const openCompanion = (quote = "") => {
    if (!activeArticle) return;
    setFocused(false);
    setAskContext({ key: activeArticle.article.key, title: activeArticle.article.titleZh || activeArticle.article.title, version: active, selection: quote, quoteId: quote ? ++selectionSerial.current : void 0 });
  };
  const selectChannel = (key) => {
    if (key === channel) {
      if (articleListHidden) returnToList();
      return;
    }
    articleRequest.current++;
    setShowTwoColList(true);
    setAskContext(null);
    setFocused(false);
    setSelected(void 0);
    setPassage(null);
    setQuery("");
    setMenu(null);
    setChannel(key);
  };
  const changeFilter = (value) => {
    setFilter(value);
    if (columns === 2) setShowTwoColList(true);
  };
  const changeQuery = (value) => {
    setQuery(value);
    if (columns === 2) setShowTwoColList(true);
  };
  const captureSelection = () => {
    const found = selectedPassage(proseRef.current);
    if (found?.quote === passage?.quote) return;
    setPassage(found);
    if (found) openCompanion(found.quote);
  };
  const theme = reading.readingTheme && reading.readingTheme !== "auto" ? reading.readingTheme : null;
  const THEME_COLORS = { light: ["#ffffff", "#202124"], paper: ["#f5efdf", "#40382e"], sage: ["#e8eee3", "#29382c"], mist: ["#e7edf2", "#293741"], dark: ["#252525", "#dedede"], black: ["#090909", "#cccccc"] };
  const articleSource = activeArticle ? channels.find((item) => item.key === activeArticle.article.channelKey) ?? channels.find((item) => item.kind === "feed" && item.name === activeArticle.article.channelName) ?? { key: activeArticle.article.channelKey || "feed:article", name: activeArticle.article.channelName ?? "" } : void 0;
  const sourceIdOf = (channel2) => channel2?.key?.startsWith("feed:") ? channel2.key.slice("feed:".length) : void 0;
  const sourceFolders = [...new Set(channels.filter((item) => item.kind === "aggregate" && item.key.startsWith("group:")).map((item) => item.name).filter(Boolean))].sort((left, right) => left.localeCompare(right, "zh-CN"));
  const openSourceMenu = (channel2, event) => {
    if (channel2?.kind !== "feed" || !sourceIdOf(channel2)) return;
    event.preventDefault();
    const rect = event.currentTarget?.getBoundingClientRect?.();
    let x = event.clientX;
    let y = event.clientY;
    if (!Number.isFinite(x) || !Number.isFinite(y) || x === 0 && y === 0) {
      x = (rect?.left ?? 0) + 16;
      y = (rect?.bottom ?? 0) + 4;
    }
    setMenu({ kind: "source", channel: channel2, x, y, trigger: event.currentTarget });
  };
  const openSourceProperties = async (channel2) => {
    setMenu(null);
    try {
      const data = await api.listSubscriptions();
      const subscription = (data?.subscriptions ?? []).find((item) => item.id === sourceIdOf(channel2));
      if (!subscription) {
        notify("\u8BA2\u9605\u6E90\u5DF2\u4E0D\u5B58\u5728\uFF0C\u8BF7\u5237\u65B0\u540E\u91CD\u8BD5", true);
        await loadChannels();
        return;
      }
      setSourceDialog({ kind: "properties", subscription, channel: channel2 });
    } catch (error) {
      notify(`\u8BFB\u53D6\u8BA2\u9605\u6E90\u5C5E\u6027\u5931\u8D25\uFF1A${error?.message ?? String(error)}`, true);
    }
  };
  const openSourceDialog = (kind, channel2) => {
    setMenu(null);
    setSourceDialog({
      kind,
      channel: channel2,
      subscription: { id: sourceIdOf(channel2), name: channel2.name, url: channel2.url, group: channel2.group }
    });
  };
  const renameSource = async (name) => {
    const subscription = sourceDialog?.subscription;
    if (!subscription) return;
    await api.updateSubscription({ id: subscription.id, name });
    setSourceDialog(null);
    await Promise.all([loadChannels(), loadPage(void 0, true)]);
    await reloadOpenArticle();
    notify("\u8BA2\u9605\u6E90\u5DF2\u91CD\u547D\u540D");
  };
  const moveSource = async (group) => {
    const subscription = sourceDialog?.subscription;
    if (!subscription) return;
    await api.updateSubscription({ id: subscription.id, group });
    setSourceDialog(null);
    await Promise.all([loadChannels(), loadPage(void 0, true)]);
    await reloadOpenArticle();
    notify(group ? `\u5DF2\u79FB\u52A8\u5230\u6587\u4EF6\u5939\u300C${group}\u300D` : "\u5DF2\u79FB\u51FA\u6587\u4EF6\u5939");
  };
  const changeSourceUrl = async (url, requestHeaders) => {
    const subscription = sourceDialog?.subscription;
    if (!subscription) return;
    const channelKey = sourceDialog.channel?.key;
    const urlChanged = url !== subscription.url;
    await api.updateSubscription({ id: subscription.id, url, requestHeaders });
    const opened = selected?.article;
    const wasArticle = urlChanged && Boolean(opened) && (opened.channelKey === channelKey || opened.channelKey === subscription.name || opened.channelKey === sourceDialog.channel?.name || opened.channelName === subscription.name || opened.channelName === sourceDialog.channel?.name);
    setSourceDialog(null);
    if (wasArticle) {
      const oldKey = opened.key;
      articleRequest.current += 1;
      setAskContext(null);
      setFocused(false);
      setSelected(void 0);
      setPassage(null);
      try {
        for (let index = localStorage.length - 1; index >= 0; index -= 1) {
          const storageKey = localStorage.key(index);
          if (!storageKey?.startsWith("qrs.view.")) continue;
          let saved;
          try {
            saved = JSON.parse(localStorage.getItem(storageKey) || "null");
          } catch {
            continue;
          }
          if (saved?.key === oldKey) localStorage.removeItem(storageKey);
        }
      } catch {
      }
    }
    await loadChannels();
    await loadPage(void 0, true);
    notify(urlChanged ? "\u8BA2\u9605\u5730\u5740\u5DF2\u66F4\u65B0" : "\u8BA2\u9605\u8BBE\u7F6E\u5DF2\u66F4\u65B0");
  };
  const unfollowSource = async () => {
    const subscription = sourceDialog?.subscription;
    if (!subscription) return;
    const removed = await api.removeSubscription(subscription.id);
    if (removed === false) throw new Error("\u8BA2\u9605\u6E90\u5DF2\u4E0D\u5B58\u5728");
    const wasCurrent = activeChannelRef.current === sourceDialog.channel.key;
    const wasArticle = selected?.article?.channelKey === sourceDialog.channel.key || selected?.article?.channelName === sourceDialog.channel.name;
    setSourceDialog(null);
    if (wasCurrent) {
      articleRequest.current += 1;
      setAskContext(null);
      setFocused(false);
      setSelected(void 0);
      setPassage(null);
      setChannel("all");
      await loadChannels();
    } else if (wasArticle) {
      articleRequest.current += 1;
      setAskContext(null);
      setSelected(void 0);
      setPassage(null);
      await Promise.all([loadChannels(), loadPage(void 0, true)]);
    } else {
      await Promise.all([loadChannels(), loadPage(void 0, true)]);
    }
    notify("\u5DF2\u53D6\u6D88\u5173\u6CE8");
  };
  return /* @__PURE__ */ (0, import_jsx_runtime15.jsxs)(
    "div",
    {
      ref: rootRef,
      className: `qrs-root${focused ? " qrs-focus" : ""}${columns === 2 ? ` qrs-columns-2 qrs-two-col-${twoColListVisible ? "list" : "reader"}` : ""}`,
      tabIndex: 0,
      "data-columns": columns,
      "data-images": String(reading.showImages !== false),
      "data-reading-theme": theme ?? "auto",
      "data-density": reading.density === "compact" ? "compact" : "comfortable",
      style: {
        "--qrs-list-width": `${listWidth}px`,
        "--qrs-source-width": `${columns === 2 ? sourceWidth : 224}px`,
        "--qrs-font-size": `${reading.fontSize}px`,
        "--qrs-line-height": reading.lineHeight,
        "--qrs-article-width": `${reading.fontSize * reading.textWidth + 120}px`,
        "--qrs-font-family": fontStack(reading),
        ...theme ? { "--qrs-bg": THEME_COLORS[theme][0], "--qrs-bg-2": THEME_COLORS[theme][0], "--qrs-fg": THEME_COLORS[theme][1], "--qrs-chat-bg": THEME_COLORS[theme][0], "--qrs-chat-fg": THEME_COLORS[theme][1] } : {}
      },
      children: [
        /* @__PURE__ */ (0, import_jsx_runtime15.jsxs)("div", { ref: workareaRef, style: { "--qrs-companion-width": `${companionWidth}%` }, className: `qrs-workarea${askContext ? " has-companion" : ""}`, children: [
          /* @__PURE__ */ (0, import_jsx_runtime15.jsx)(
            SourceNav,
            {
              channels,
              current: channel,
              onSelect: selectChannel,
              onAdd: () => setDialog("add"),
              onDiscover: () => setDialog("discover"),
              onManage: () => {
                setSettingsEntry({ tab: "sources", addPrompt: false });
                setDialog("settings");
              },
              onFeedContextMenu: openSourceMenu
            }
          ),
          columns === 2 && /* @__PURE__ */ (0, import_jsx_runtime15.jsx)(
            "div",
            {
              className: "qrs-source-resize",
              role: "separator",
              "aria-orientation": "vertical",
              "aria-label": "\u8C03\u6574\u8BA2\u9605\u6E90\u680F\u5BBD\u5EA6",
              "aria-valuemin": SOURCE_WIDTH_MIN,
              "aria-valuemax": SOURCE_WIDTH_MAX,
              "aria-valuenow": sourceWidth,
              title: `\u8BA2\u9605\u6E90\u680F\u5BBD\u5EA6 ${sourceWidth}px\uFF0C\u62D6\u52A8\u8C03\u6574\uFF0C\u53CC\u51FB\u6062\u590D\u9ED8\u8BA4`,
              tabIndex: 0,
              "data-width": `${sourceWidth}px`,
              onPointerDown: startSourceDrag,
              onPointerMove: moveSourceDrag,
              onPointerUp: finishSourceDrag,
              onPointerCancel: finishSourceDrag,
              onKeyDown: onSourceResizeKey,
              onDoubleClick: () => setSourceWidthBy(SOURCE_WIDTH_DEFAULT)
            }
          ),
          /* @__PURE__ */ (0, import_jsx_runtime15.jsxs)("div", { className: "qrs-main", children: [
            /* @__PURE__ */ (0, import_jsx_runtime15.jsxs)("header", { className: "qrs-topbar", "aria-label": "\u9605\u8BFB\u5DE5\u5177\u680F", children: [
              /* @__PURE__ */ (0, import_jsx_runtime15.jsxs)("button", { type: "button", className: "qrs-channel qrs-topbar-channel", "aria-haspopup": "dialog", "aria-expanded": pickerOpen, onClick: openPicker, children: [
                /* @__PURE__ */ (0, import_jsx_runtime15.jsx)(ChannelMark, { channel: currentChannel ?? { key: "all", name: "\u5168\u90E8\u8BA2\u9605" }, size: 24 }),
                /* @__PURE__ */ (0, import_jsx_runtime15.jsx)("span", { className: "qrs-channel-label", children: currentChannel?.name ?? "\u5168\u90E8\u8BA2\u9605" }),
                /* @__PURE__ */ (0, import_jsx_runtime15.jsx)(Icon2, { name: "chevron-down", size: 14 })
              ] }),
              /* @__PURE__ */ (0, import_jsx_runtime15.jsxs)("div", { className: "qrs-topbar-right", children: [
                /* @__PURE__ */ (0, import_jsx_runtime15.jsx)(
                  "button",
                  {
                    type: "button",
                    className: `qrs-icon qrs-mark-all-read${markingAll ? " is-loading" : ""}`,
                    disabled: markingAll || !currentChannel?.unread,
                    title: markingAll ? "\u6B63\u5728\u5168\u90E8\u6807\u8BB0\u4E3A\u5DF2\u8BFB" : currentChannel?.unread ? `\u5C06\u300C${currentChannel?.name ?? "\u5F53\u524D\u9891\u9053"}\u300D\u7684 ${currentChannel.unread} \u7BC7\u672A\u8BFB\u6587\u7AE0\u5168\u90E8\u6807\u4E3A\u5DF2\u8BFB` : "\u8FD9\u4E2A\u9891\u9053\u6CA1\u6709\u672A\u8BFB\u6587\u7AE0",
                    "aria-label": "\u5168\u90E8\u6807\u8BB0\u4E3A\u5DF2\u8BFB",
                    "aria-busy": markingAll,
                    onClick: () => void markAllRead(),
                    children: /* @__PURE__ */ (0, import_jsx_runtime15.jsx)(Icon2, { name: markingAll ? "refresh-cw" : "check-check" })
                  }
                ),
                !favoritesView && /* @__PURE__ */ (0, import_jsx_runtime15.jsx)("div", { className: "qrs-filter-tabs", role: "group", "aria-label": "\u6587\u7AE0\u7B5B\u9009", children: [["all", "\u5168\u90E8"], ["unread", "\u672A\u8BFB"], ["favorites", "\u6536\u85CF"]].map(([value, label]) => {
                  const count = value === "all" ? currentChannel?.articleCount : value === "unread" ? currentChannel?.unread : currentChannel?.favoriteCount;
                  return /* @__PURE__ */ (0, import_jsx_runtime15.jsxs)("button", { type: "button", "data-filter": value, "aria-pressed": filter === value, onClick: () => changeFilter(value), children: [
                    /* @__PURE__ */ (0, import_jsx_runtime15.jsx)("span", { children: label }),
                    Number.isFinite(count) && /* @__PURE__ */ (0, import_jsx_runtime15.jsx)("span", { className: "qrs-filter-count", children: count })
                  ] }, value);
                }) }),
                /* @__PURE__ */ (0, import_jsx_runtime15.jsx)(
                  "button",
                  {
                    type: "button",
                    className: "qrs-icon",
                    title: "\u641C\u7D22",
                    "aria-label": "\u641C\u7D22",
                    "aria-expanded": searchOpen,
                    onClick: () => {
                      if (searchOpen) setQuery("");
                      setSearchOpen((open) => !open);
                      setTimeout(() => searchInput.current?.focus(), 0);
                    },
                    children: /* @__PURE__ */ (0, import_jsx_runtime15.jsx)(Icon2, { name: "search" })
                  }
                ),
                !favoritesView && /* @__PURE__ */ (0, import_jsx_runtime15.jsx)("button", { type: "button", className: `qrs-icon${refreshing ? " is-loading" : ""}`, title: refreshing ? "\u6B63\u5728\u5237\u65B0" : "\u5237\u65B0", "aria-label": "\u5237\u65B0", "aria-busy": refreshing, onClick: () => void refresh(channel), children: /* @__PURE__ */ (0, import_jsx_runtime15.jsx)(Icon2, { name: "refresh-cw" }) }),
                /* @__PURE__ */ (0, import_jsx_runtime15.jsx)(
                  "button",
                  {
                    type: "button",
                    className: "qrs-icon qrs-layout-toggle",
                    title: columns === 2 ? "\u5207\u6362\u4E3A\u4E09\u680F\u663E\u793A\uFF08\u663E\u793A\u6587\u7AE0\u5217\u8868\uFF09" : "\u5207\u6362\u4E3A\u4E24\u680F\u663E\u793A\uFF08\u9690\u85CF\u6587\u7AE0\u5217\u8868\uFF09",
                    "aria-label": columns === 2 ? "\u5207\u6362\u4E3A\u4E09\u680F\u663E\u793A" : "\u5207\u6362\u4E3A\u4E24\u680F\u663E\u793A",
                    onClick: toggleColumns,
                    children: /* @__PURE__ */ (0, import_jsx_runtime15.jsx)(Icon2, { name: columns === 2 ? "columns-3" : "columns-2" })
                  }
                ),
                /* @__PURE__ */ (0, import_jsx_runtime15.jsx)(
                  "button",
                  {
                    type: "button",
                    className: "qrs-icon",
                    title: "\u8BA2\u9605\u4E0E\u8BBE\u7F6E",
                    "aria-label": "\u8BA2\u9605\u4E0E\u8BBE\u7F6E",
                    "aria-haspopup": "menu",
                    "aria-expanded": menu?.kind === "library",
                    onClick: (event) => toggleMenu("library", event),
                    children: /* @__PURE__ */ (0, import_jsx_runtime15.jsx)(Icon2, { name: "ellipsis" })
                  }
                ),
                menu?.kind === "library" && /* @__PURE__ */ (0, import_jsx_runtime15.jsxs)("div", { ref: menuRef, className: "qrs-menu qrs-library-menu", role: "menu", children: [
                  /* @__PURE__ */ (0, import_jsx_runtime15.jsxs)("button", { type: "button", onClick: () => {
                    setMenu(null);
                    setDialog("add");
                  }, children: [
                    /* @__PURE__ */ (0, import_jsx_runtime15.jsx)(Icon2, { name: "plus", size: 15 }),
                    "\u6DFB\u52A0\u8BA2\u9605"
                  ] }),
                  /* @__PURE__ */ (0, import_jsx_runtime15.jsxs)("button", { type: "button", onClick: () => {
                    setMenu(null);
                    setDialog("discover");
                  }, children: [
                    /* @__PURE__ */ (0, import_jsx_runtime15.jsx)(Icon2, { name: "newspaper", size: 15 }),
                    "\u63A2\u7D22\u8BA2\u9605"
                  ] }),
                  /* @__PURE__ */ (0, import_jsx_runtime15.jsxs)("button", { type: "button", onClick: () => {
                    setMenu(null);
                    setSettingsEntry({ tab: "sources", addPrompt: false });
                    setDialog("settings");
                  }, children: [
                    /* @__PURE__ */ (0, import_jsx_runtime15.jsx)(Icon2, { name: "rss", size: 15 }),
                    "\u7BA1\u7406\u8BA2\u9605"
                  ] }),
                  /* @__PURE__ */ (0, import_jsx_runtime15.jsx)("hr", {}),
                  /* @__PURE__ */ (0, import_jsx_runtime15.jsxs)("button", { type: "button", onClick: () => {
                    setMenu(null);
                    setSettingsEntry({ tab: "reading", addPrompt: false });
                    setDialog("settings");
                  }, children: [
                    /* @__PURE__ */ (0, import_jsx_runtime15.jsx)(Icon2, { name: "settings", size: 15 }),
                    "\u63D2\u4EF6\u8BBE\u7F6E"
                  ] })
                ] })
              ] }),
              /* @__PURE__ */ (0, import_jsx_runtime15.jsxs)("div", { className: `qrs-topbar-search${searchOpen ? "" : " is-hidden"}`, children: [
                /* @__PURE__ */ (0, import_jsx_runtime15.jsx)(Icon2, { name: "search", size: 16 }),
                /* @__PURE__ */ (0, import_jsx_runtime15.jsx)(
                  "input",
                  {
                    ref: searchInput,
                    type: "search",
                    "aria-label": "\u641C\u7D22\u6587\u7AE0",
                    placeholder: favoritesView ? "\u641C\u7D22\u6211\u7684\u6536\u85CF\u2026" : "\u641C\u7D22\u5F53\u524D\u9891\u9053\u7684\u6587\u7AE0\u2026",
                    value: query,
                    onChange: (event) => changeQuery(event.target.value),
                    onKeyDown: (event) => {
                      if (event.key === "Escape") {
                        event.stopPropagation();
                        setSearchOpen(false);
                        setQuery("");
                      }
                    }
                  }
                )
              ] })
            ] }),
            /* @__PURE__ */ (0, import_jsx_runtime15.jsxs)("div", { className: "qrs-layout", children: [
              /* @__PURE__ */ (0, import_jsx_runtime15.jsxs)("aside", { className: "qrs-sidebar", "aria-label": "\u6587\u7AE0\u5217\u8868", children: [
                /* @__PURE__ */ (0, import_jsx_runtime15.jsx)("div", { className: `qrs-status${pageError ? " is-error" : ""}`, role: "status", "aria-live": "polite", children: pageError ? pageError : "" }),
                /* @__PURE__ */ (0, import_jsx_runtime15.jsxs)("div", { className: "qrs-list", ref: listRef, onScroll: scheduleListSync, children: [
                  pageError && /* @__PURE__ */ (0, import_jsx_runtime15.jsx)("div", { className: "qrs-empty", children: /* @__PURE__ */ (0, import_jsx_runtime15.jsx)("button", { type: "button", onClick: () => void loadPage(void 0, true), children: "\u91CD\u8BD5" }) }),
                  !pageError && loading && page.entries.length === 0 && /* @__PURE__ */ (0, import_jsx_runtime15.jsx)("div", { className: "qrs-empty", children: "\u6B63\u5728\u52A0\u8F7D\u2026" }),
                  !pageError && !loading && page.entries.length === 0 && /* @__PURE__ */ (0, import_jsx_runtime15.jsx)("div", { className: "qrs-empty", children: favoritesView || filter === "favorites" ? "\u8FD8\u6CA1\u6709\u6536\u85CF\u7684\u6587\u7AE0" : filter === "unread" ? "\u6CA1\u6709\u672A\u8BFB\u6587\u7AE0" : refreshing ? "\u6B63\u5728\u83B7\u53D6\u8FD9\u4E2A\u9891\u9053\u7684\u6587\u7AE0\u2026" : "\u8FD9\u4E2A\u9891\u9053\u6682\u65E0\u6587\u7AE0\uFF0C\u7A0D\u540E\u4F1A\u81EA\u52A8\u5C1D\u8BD5\u66F4\u65B0\u3002" }),
                  listRange.before > 0 && /* @__PURE__ */ (0, import_jsx_runtime15.jsx)("div", { "aria-hidden": "true", style: { height: `${listRange.before}px` } }),
                  visibleEntries.slice(listRange.start, listRange.end).map((entry) => /* @__PURE__ */ (0, import_jsx_runtime15.jsxs)(
                    "button",
                    {
                      type: "button",
                      className: `qrs-entry${selected?.article?.key === entry.key ? " qrs-selected" : ""}${entry.read ? " qrs-read" : ""}${entry.summary ? "" : " qrs-no-summary"}`,
                      "aria-pressed": selected?.article?.key === entry.key,
                      onClick: () => void openArticle(entry.key),
                      ref: (element) => measureRow(entry.key, element),
                      children: [
                        /* @__PURE__ */ (0, import_jsx_runtime15.jsxs)("span", { className: "qrs-entry-copy", children: [
                          /* @__PURE__ */ (0, import_jsx_runtime15.jsxs)("span", { className: "qrs-entry-meta", children: [
                            /* @__PURE__ */ (0, import_jsx_runtime15.jsx)("span", { className: "qrs-source-name", children: entry.channelName || channelNames.get(entry.channelKey) || currentChannel?.name }),
                            /* @__PURE__ */ (0, import_jsx_runtime15.jsx)("span", { className: "qrs-date", children: formatDate(entry.publishedAt) })
                          ] }),
                          /* @__PURE__ */ (0, import_jsx_runtime15.jsxs)("span", { className: "qrs-entry-title", children: [
                            /* @__PURE__ */ (0, import_jsx_runtime15.jsx)("span", { className: entry.read ? "qrs-read-dot" : "qrs-unread-dot", "aria-hidden": "true" }),
                            /* @__PURE__ */ (0, import_jsx_runtime15.jsx)("span", { className: "qrs-visually-hidden", children: entry.read ? "\u5DF2\u8BFB" : "\u672A\u8BFB" }),
                            /* @__PURE__ */ (0, import_jsx_runtime15.jsx)("h3", { children: entry.titleZh ?? entry.title }),
                            entry.favorite && /* @__PURE__ */ (0, import_jsx_runtime15.jsx)("span", { className: "qrs-bookmarked", children: /* @__PURE__ */ (0, import_jsx_runtime15.jsx)(Icon2, { name: "bookmark", size: 12 }) })
                          ] }),
                          entry.summary && /* @__PURE__ */ (0, import_jsx_runtime15.jsx)("p", { className: "qrs-summary", children: entry.summary })
                        ] }),
                        entry.image && /* @__PURE__ */ (0, import_jsx_runtime15.jsx)("span", { className: "qrs-entry-thumb", children: /* @__PURE__ */ (0, import_jsx_runtime15.jsx)("img", { src: entry.image, alt: "", loading: "lazy", referrerPolicy: "no-referrer" }) })
                      ]
                    },
                    entry.key
                  )),
                  listRange.after > 0 && /* @__PURE__ */ (0, import_jsx_runtime15.jsx)("div", { "aria-hidden": "true", style: { height: `${listRange.after}px` } }),
                  page.hasMore && page.nextCursor && /* @__PURE__ */ (0, import_jsx_runtime15.jsx)("button", { type: "button", className: "qrs-more", disabled: loadingMore, onClick: () => void loadPage(page.nextCursor, false), children: loadingMore ? "\u52A0\u8F7D\u4E2D\u2026" : "\u52A0\u8F7D\u66F4\u65E9\u6587\u7AE0" })
                ] })
              ] }),
              /* @__PURE__ */ (0, import_jsx_runtime15.jsx)(
                "div",
                {
                  className: "qrs-resize",
                  role: "separator",
                  "aria-orientation": "vertical",
                  onPointerDown: startDrag,
                  onDoubleClick: () => {
                    setListWidth(300);
                    localStorage.setItem("qrs.listWidth", "300");
                  }
                }
              ),
              /* @__PURE__ */ (0, import_jsx_runtime15.jsx)("section", { className: "qrs-reader", tabIndex: 0, children: selected?.loading ? /* @__PURE__ */ (0, import_jsx_runtime15.jsxs)("div", { className: "qrs-article-loading", role: "status", "aria-label": "\u6B63\u5728\u52A0\u8F7D\u6587\u7AE0", children: [
                /* @__PURE__ */ (0, import_jsx_runtime15.jsxs)("div", { className: "qrs-reader-toolbar qrs-skeleton-toolbar", "aria-hidden": "true", children: [
                  /* @__PURE__ */ (0, import_jsx_runtime15.jsx)("span", { className: "qrs-skeleton qrs-skeleton-icon" }),
                  /* @__PURE__ */ (0, import_jsx_runtime15.jsx)("span", { className: "qrs-skeleton qrs-skeleton-pill" }),
                  /* @__PURE__ */ (0, import_jsx_runtime15.jsx)("span", { className: "qrs-skeleton qrs-skeleton-icon" }),
                  /* @__PURE__ */ (0, import_jsx_runtime15.jsx)("span", { className: "qrs-skeleton qrs-skeleton-icon" })
                ] }),
                /* @__PURE__ */ (0, import_jsx_runtime15.jsxs)("div", { className: "qrs-article qrs-article-card qrs-article-skeleton", "aria-hidden": "true", children: [
                  /* @__PURE__ */ (0, import_jsx_runtime15.jsx)("div", { className: "qrs-skeleton qrs-skeleton-meta" }),
                  /* @__PURE__ */ (0, import_jsx_runtime15.jsx)("div", { className: "qrs-skeleton qrs-skeleton-title" }),
                  /* @__PURE__ */ (0, import_jsx_runtime15.jsx)("div", { className: "qrs-skeleton qrs-skeleton-title short" }),
                  /* @__PURE__ */ (0, import_jsx_runtime15.jsxs)("div", { className: "qrs-skeleton-paragraph", children: [
                    /* @__PURE__ */ (0, import_jsx_runtime15.jsx)("div", { className: "qrs-skeleton" }),
                    /* @__PURE__ */ (0, import_jsx_runtime15.jsx)("div", { className: "qrs-skeleton" }),
                    /* @__PURE__ */ (0, import_jsx_runtime15.jsx)("div", { className: "qrs-skeleton" })
                  ] }),
                  /* @__PURE__ */ (0, import_jsx_runtime15.jsxs)("div", { className: "qrs-skeleton-paragraph", children: [
                    /* @__PURE__ */ (0, import_jsx_runtime15.jsx)("div", { className: "qrs-skeleton" }),
                    /* @__PURE__ */ (0, import_jsx_runtime15.jsx)("div", { className: "qrs-skeleton" }),
                    /* @__PURE__ */ (0, import_jsx_runtime15.jsx)("div", { className: "qrs-skeleton" })
                  ] }),
                  /* @__PURE__ */ (0, import_jsx_runtime15.jsxs)("div", { className: "qrs-skeleton-paragraph", children: [
                    /* @__PURE__ */ (0, import_jsx_runtime15.jsx)("div", { className: "qrs-skeleton" }),
                    /* @__PURE__ */ (0, import_jsx_runtime15.jsx)("div", { className: "qrs-skeleton" })
                  ] })
                ] }),
                /* @__PURE__ */ (0, import_jsx_runtime15.jsx)("span", { className: "qrs-visually-hidden", children: "\u6B63\u5728\u52A0\u8F7D\u6587\u7AE0\u2026" })
              ] }) : selected?.error ? /* @__PURE__ */ (0, import_jsx_runtime15.jsxs)("div", { className: "qrs-article-load-error", role: "alert", children: [
                /* @__PURE__ */ (0, import_jsx_runtime15.jsx)(Icon2, { name: "file-check", size: 22 }),
                /* @__PURE__ */ (0, import_jsx_runtime15.jsx)("h2", { children: "\u6587\u7AE0\u6682\u65F6\u65E0\u6CD5\u6253\u5F00" }),
                /* @__PURE__ */ (0, import_jsx_runtime15.jsx)("p", { children: "\u8BF7\u91CD\u8BD5\u8BFB\u53D6\u8FD9\u7BC7\u6587\u7AE0\u3002" }),
                /* @__PURE__ */ (0, import_jsx_runtime15.jsx)("button", { type: "button", onClick: () => void openArticle(selected.key), children: "\u91CD\u65B0\u52A0\u8F7D" })
              ] }) : !activeArticle ? /* @__PURE__ */ (0, import_jsx_runtime15.jsxs)("div", { className: "qrs-welcome", children: [
                /* @__PURE__ */ (0, import_jsx_runtime15.jsx)("div", { className: "qrs-welcome-brand", children: "RSS READER" }),
                /* @__PURE__ */ (0, import_jsx_runtime15.jsx)("h2", { children: "\u628A\u60F3\u8BFB\u7684\u6587\u7AE0\uFF0C\u7559\u5728\u8FD9\u91CC\u6162\u6162\u8BFB\u3002" }),
                /* @__PURE__ */ (0, import_jsx_runtime15.jsx)("p", { className: "qrs-welcome-intro", children: "\u4ECE\u5DE6\u4FA7\u9009\u62E9\u8BA2\u9605\u6E90\u6216\u6587\u7AE0\u3002\u9700\u8981\u8BD1\u6587\u3001AI \u89E3\u8BFB\u6216\u63D0\u95EE\u65F6\uFF0CHarness \u5C31\u5728\u65C1\u8FB9\u3002" }),
                /* @__PURE__ */ (0, import_jsx_runtime15.jsx)("div", { className: "qrs-welcome-keys", children: [["J / K", "\u4E0A\u4E00\u7BC7 / \u4E0B\u4E00\u7BC7"], ["[", "\u4E13\u6CE8\u9605\u8BFB"], ["/", "\u641C\u7D22\u6587\u7AE0"]].map(([key, label]) => /* @__PURE__ */ (0, import_jsx_runtime15.jsxs)("span", { children: [
                  /* @__PURE__ */ (0, import_jsx_runtime15.jsx)("kbd", { children: key }),
                  /* @__PURE__ */ (0, import_jsx_runtime15.jsx)("span", { children: label })
                ] }, key)) })
              ] }) : /* @__PURE__ */ (0, import_jsx_runtime15.jsxs)(import_jsx_runtime15.Fragment, { children: [
                /* @__PURE__ */ (0, import_jsx_runtime15.jsxs)("div", { className: "qrs-reader-toolbar", children: [
                  articleListHidden ? /* @__PURE__ */ (0, import_jsx_runtime15.jsxs)("button", { type: "button", className: "qrs-back-list", title: "\u8FD4\u56DE\u6587\u7AE0\u5217\u8868", "aria-label": "\u8FD4\u56DE\u5217\u8868", onClick: returnToList, children: [
                    /* @__PURE__ */ (0, import_jsx_runtime15.jsx)(Icon2, { name: "arrow-left", size: 16 }),
                    /* @__PURE__ */ (0, import_jsx_runtime15.jsx)("span", { children: "\u8FD4\u56DE\u5217\u8868" })
                  ] }) : /* @__PURE__ */ (0, import_jsx_runtime15.jsx)("button", { type: "button", className: "qrs-icon", title: "\u4E13\u6CE8\u9605\u8BFB", "aria-label": "\u4E13\u6CE8\u9605\u8BFB", onClick: () => setFocused(true), children: /* @__PURE__ */ (0, import_jsx_runtime15.jsx)(Icon2, { name: "panel-left-close" }) }),
                  /* @__PURE__ */ (0, import_jsx_runtime15.jsx)("label", { className: "qrs-visually-hidden", htmlFor: "qrs-mode", children: "\u9605\u8BFB\u7248\u672C" }),
                  /* @__PURE__ */ (0, import_jsx_runtime15.jsxs)("div", { className: "qrs-version-switch", children: [
                    /* @__PURE__ */ (0, import_jsx_runtime15.jsx)("span", { "aria-hidden": "true", children: "\u7248\u672C" }),
                    /* @__PURE__ */ (0, import_jsx_runtime15.jsx)("select", { id: "qrs-mode", className: "qrs-mode-select", value: active, onChange: (event) => {
                      const value = event.target.value;
                      setPassage(null);
                      setSelected((current) => ({ ...current, active: value, requestedVersion: value }));
                    }, children: ["original", "translation", "rewrite"].map((kind) => {
                      const available = kind === "original" || versions?.[kind]?.available;
                      return /* @__PURE__ */ (0, import_jsx_runtime15.jsxs)("option", { value: kind, children: [
                        VERSION_LABELS[kind],
                        available ? "" : "\uFF08\u7F3A\u5931\uFF09"
                      ] }, kind);
                    }) }),
                    /* @__PURE__ */ (0, import_jsx_runtime15.jsx)(Icon2, { name: "chevron-down", size: 12 })
                  ] }),
                  /* @__PURE__ */ (0, import_jsx_runtime15.jsxs)("div", { className: "qrs-reader-nav", children: [
                    /* @__PURE__ */ (0, import_jsx_runtime15.jsx)("button", { type: "button", className: "qrs-icon", title: "\u4E0A\u4E00\u7BC7", "aria-label": "\u4E0A\u4E00\u7BC7", onClick: () => navigate(-1), children: /* @__PURE__ */ (0, import_jsx_runtime15.jsx)(Icon2, { name: "chevron-up" }) }),
                    /* @__PURE__ */ (0, import_jsx_runtime15.jsx)("button", { type: "button", className: "qrs-icon", title: "\u4E0B\u4E00\u7BC7", "aria-label": "\u4E0B\u4E00\u7BC7", onClick: () => navigate(1), children: /* @__PURE__ */ (0, import_jsx_runtime15.jsx)(Icon2, { name: "chevron-down" }) })
                  ] }),
                  /* @__PURE__ */ (0, import_jsx_runtime15.jsxs)("span", { className: "qrs-reader-position", "aria-hidden": "true", children: [
                    page.entries.findIndex((entry) => entry.key === activeArticle.article.key) + 1,
                    " / ",
                    page.entries.length
                  ] })
                ] }),
                /* @__PURE__ */ (0, import_jsx_runtime15.jsxs)("article", { className: "qrs-article qrs-article-card", children: [
                  /* @__PURE__ */ (0, import_jsx_runtime15.jsxs)("header", { className: "qrs-article-head", children: [
                    activeArticle.article.channelName && /* @__PURE__ */ (0, import_jsx_runtime15.jsxs)("span", { className: "qrs-article-source", children: [
                      /* @__PURE__ */ (0, import_jsx_runtime15.jsx)(ChannelMark, { channel: articleSource, size: 24 }),
                      /* @__PURE__ */ (0, import_jsx_runtime15.jsx)("span", { children: activeArticle.article.channelName })
                    ] }),
                    activeArticle.article.publishedAt && /* @__PURE__ */ (0, import_jsx_runtime15.jsx)("time", { dateTime: activeArticle.article.publishedAt, title: new Date(activeArticle.article.publishedAt).toLocaleString("zh-CN"), children: formatRelativeDate(activeArticle.article.publishedAt) }),
                    activeArticle.article.author && /* @__PURE__ */ (0, import_jsx_runtime15.jsx)("span", { className: "qrs-article-author", children: activeArticle.article.author }),
                    /* @__PURE__ */ (0, import_jsx_runtime15.jsx)("span", { className: "qrs-mode-chip", children: VERSION_LABELS[active] })
                  ] }),
                  /* @__PURE__ */ (0, import_jsx_runtime15.jsx)("h1", { children: activeArticle.article.url ? /* @__PURE__ */ (0, import_jsx_runtime15.jsx)("a", { href: activeArticle.article.url, target: "_blank", rel: "noopener noreferrer", children: activeArticle.article.titleZh ?? activeArticle.article.title }) : activeArticle.article.titleZh ?? activeArticle.article.title }),
                  /* @__PURE__ */ (0, import_jsx_runtime15.jsxs)("div", { className: "qrs-article-actions", children: [
                    /* @__PURE__ */ (0, import_jsx_runtime15.jsxs)("div", { className: "qrs-actions qrs-actions-primary", children: [
                      /* @__PURE__ */ (0, import_jsx_runtime15.jsx)(
                        "button",
                        {
                          type: "button",
                          className: `qrs-icon${activeArticle.article.favorite ? " is-active" : ""}`,
                          title: activeArticle.article.favorite ? "\u53D6\u6D88\u6536\u85CF" : "\u6536\u85CF",
                          "aria-label": "\u6536\u85CF",
                          "aria-pressed": Boolean(activeArticle.article.favorite),
                          onClick: () => void toggleFavorite(activeArticle.article.key, activeArticle.article.favorite),
                          children: /* @__PURE__ */ (0, import_jsx_runtime15.jsx)(Icon2, { name: "bookmark" })
                        }
                      ),
                      /* @__PURE__ */ (0, import_jsx_runtime15.jsxs)("div", { className: "qrs-note-split", ref: noteSplitRef, children: [
                        /* @__PURE__ */ (0, import_jsx_runtime15.jsx)(
                          "button",
                          {
                            type: "button",
                            className: `qrs-icon qrs-note-main${noteBusy ? " is-loading" : ""}`,
                            disabled: noteBusy,
                            "aria-busy": noteBusy,
                            title: noteBusy ? "\u6B63\u5728\u4FDD\u5B58\u2026" : effectiveLastNoteTarget ? lastNoteActionLabel : "\u4FDD\u5B58\u5230\u7B14\u8BB0\uFF08\u9009\u62E9\u76EE\u6807\uFF09",
                            "aria-label": noteBusy ? "\u6B63\u5728\u4FDD\u5B58\u5230\u7B14\u8BB0" : effectiveLastNoteTarget ? lastNoteActionLabel : "\u4FDD\u5B58\u5230\u7B14\u8BB0",
                            onClick: saveToLastNote,
                            children: /* @__PURE__ */ (0, import_jsx_runtime15.jsx)(Icon2, { name: "notebook-pen" })
                          }
                        ),
                        /* @__PURE__ */ (0, import_jsx_runtime15.jsx)(
                          "button",
                          {
                            type: "button",
                            className: "qrs-icon qrs-note-arrow",
                            title: "\u9009\u62E9\u7B14\u8BB0\u76EE\u6807\u548C\u5176\u4ED6\u64CD\u4F5C",
                            "aria-label": "\u9009\u62E9\u7B14\u8BB0\u76EE\u6807\u548C\u5176\u4ED6\u64CD\u4F5C",
                            "aria-haspopup": "menu",
                            "aria-expanded": menu?.kind === "article",
                            disabled: noteBusy,
                            onClick: openNoteMenu,
                            children: /* @__PURE__ */ (0, import_jsx_runtime15.jsx)(Icon2, { name: "chevron-down", size: 13 })
                          }
                        ),
                        menu?.kind === "article" && /* @__PURE__ */ (0, import_jsx_runtime15.jsxs)("div", { ref: menuRef, className: "qrs-menu qrs-note-menu", role: "menu", "aria-label": "\u7B14\u8BB0\u4E0E\u66F4\u591A\u64CD\u4F5C", children: [
                          /* @__PURE__ */ (0, import_jsx_runtime15.jsx)("div", { className: "qrs-menu-label", children: "\u4FDD\u5B58\u5230\u7B14\u8BB0" }),
                          /* @__PURE__ */ (0, import_jsx_runtime15.jsxs)("button", { type: "button", role: "menuitem", disabled: noteBusy, onClick: () => chooseNoteTarget("markdown-folder"), children: [
                            /* @__PURE__ */ (0, import_jsx_runtime15.jsx)(Icon2, { name: "folder", size: 15 }),
                            /* @__PURE__ */ (0, import_jsx_runtime15.jsx)("span", { children: "Markdown \u6587\u4EF6\u5939" }),
                            !noteTargetAvailable("markdown-folder") && /* @__PURE__ */ (0, import_jsx_runtime15.jsx)("span", { className: "qrs-menu-hint", children: "\u9700\u914D\u7F6E" }),
                            effectiveLastNoteTarget === "markdown-folder" && /* @__PURE__ */ (0, import_jsx_runtime15.jsx)(Icon2, { name: "check-check", size: 14, className: "qrs-menu-check" })
                          ] }),
                          /* @__PURE__ */ (0, import_jsx_runtime15.jsxs)("button", { type: "button", role: "menuitem", disabled: noteBusy, onClick: () => chooseNoteTarget("flomo"), children: [
                            /* @__PURE__ */ (0, import_jsx_runtime15.jsx)(Icon2, { name: "message-circle", size: 15 }),
                            /* @__PURE__ */ (0, import_jsx_runtime15.jsx)("span", { children: "flomo" }),
                            !noteTargetAvailable("flomo") && /* @__PURE__ */ (0, import_jsx_runtime15.jsx)("span", { className: "qrs-menu-hint", children: "\u9700\u914D\u7F6E" }),
                            effectiveLastNoteTarget === "flomo" && /* @__PURE__ */ (0, import_jsx_runtime15.jsx)(Icon2, { name: "check-check", size: 14, className: "qrs-menu-check" })
                          ] }),
                          /* @__PURE__ */ (0, import_jsx_runtime15.jsxs)("button", { type: "button", role: "menuitem", disabled: noteBusy, onClick: () => chooseNoteTarget("clipboard"), children: [
                            /* @__PURE__ */ (0, import_jsx_runtime15.jsx)(Icon2, { name: "file-plus", size: 15 }),
                            "\u590D\u5236 Markdown"
                          ] }),
                          /* @__PURE__ */ (0, import_jsx_runtime15.jsxs)("button", { type: "button", role: "menuitem", disabled: noteBusy, onClick: openNoteSettings, children: [
                            /* @__PURE__ */ (0, import_jsx_runtime15.jsx)(Icon2, { name: "notebook-pen", size: 15 }),
                            "\u7B14\u8BB0\u8BBE\u7F6E\u2026"
                          ] }),
                          /* @__PURE__ */ (0, import_jsx_runtime15.jsx)("hr", {}),
                          /* @__PURE__ */ (0, import_jsx_runtime15.jsx)("div", { className: "qrs-menu-label", children: "\u66F4\u591A\u64CD\u4F5C" }),
                          /* @__PURE__ */ (0, import_jsx_runtime15.jsxs)("button", { type: "button", role: "menuitem", onClick: () => {
                            setMenu(null);
                            setAppearanceOpen(true);
                          }, children: [
                            /* @__PURE__ */ (0, import_jsx_runtime15.jsx)(Icon2, { name: "type", size: 15 }),
                            "\u9605\u8BFB\u8BBE\u7F6E"
                          ] }),
                          /* @__PURE__ */ (0, import_jsx_runtime15.jsxs)("button", { type: "button", role: "menuitem", onClick: () => {
                            setMenu(null);
                            openCompanion(passage?.quote ?? "");
                          }, children: [
                            /* @__PURE__ */ (0, import_jsx_runtime15.jsx)(Icon2, { name: "wand-sparkles", size: 15 }),
                            "\u95EE AI"
                          ] }),
                          activeArticle.article.url && /* @__PURE__ */ (0, import_jsx_runtime15.jsxs)("button", { type: "button", role: "menuitem", onClick: () => {
                            setMenu(null);
                            window.open(activeArticle.article.url, "_blank", "noopener,noreferrer");
                          }, children: [
                            /* @__PURE__ */ (0, import_jsx_runtime15.jsx)(Icon2, { name: "globe", size: 15 }),
                            "\u6253\u5F00\u539F\u6587"
                          ] }),
                          /* @__PURE__ */ (0, import_jsx_runtime15.jsxs)("button", { type: "button", role: "menuitem", onClick: () => {
                            setMenu(null);
                            try {
                              printArticle({ title: activeArticle.article.title, url: activeArticle.article.url, version: VERSION_LABELS[active], html: bodyHtml });
                            } catch (error) {
                              notify(`\u6253\u5370\u5931\u8D25\uFF1A${error?.message ?? String(error)}`, true);
                            }
                          }, children: [
                            /* @__PURE__ */ (0, import_jsx_runtime15.jsx)(Icon2, { name: "file-check", size: 15 }),
                            "\u6253\u5370 / \u5B58\u4E3A PDF"
                          ] }),
                          /* @__PURE__ */ (0, import_jsx_runtime15.jsxs)("button", { type: "button", role: "menuitem", onClick: () => {
                            setMenu(null);
                            void openArticle(activeArticle.article.key);
                          }, children: [
                            /* @__PURE__ */ (0, import_jsx_runtime15.jsx)(Icon2, { name: "refresh-cw", size: 15 }),
                            "\u91CD\u65B0\u52A0\u8F7D\u6587\u7AE0"
                          ] }),
                          /* @__PURE__ */ (0, import_jsx_runtime15.jsxs)("button", { type: "button", role: "menuitem", onClick: () => {
                            setMenu(null);
                            setSettingsEntry({ tab: "reading", addPrompt: false });
                            setDialog("settings");
                          }, children: [
                            /* @__PURE__ */ (0, import_jsx_runtime15.jsx)(Icon2, { name: "settings", size: 15 }),
                            "\u63D2\u4EF6\u8BBE\u7F6E"
                          ] })
                        ] })
                      ] }),
                      /* @__PURE__ */ (0, import_jsx_runtime15.jsx)("button", { type: "button", className: "qrs-icon", title: activeArticle.article.read ? "\u6807\u8BB0\u672A\u8BFB" : "\u6807\u8BB0\u5DF2\u8BFB", "aria-label": "\u6807\u8BB0\u5DF2\u8BFB\u72B6\u6001", "aria-pressed": Boolean(activeArticle.article.read), onClick: () => void setRead(activeArticle.article.key, !activeArticle.article.read), children: /* @__PURE__ */ (0, import_jsx_runtime15.jsx)(Icon2, { name: activeArticle.article.read ? "circle-check" : "circle" }) }),
                      /* @__PURE__ */ (0, import_jsx_runtime15.jsx)("button", { type: "button", className: "qrs-icon", title: "AI \u4F34\u8BFB", "aria-label": "AI \u4F34\u8BFB", onClick: () => openCompanion(passage?.quote ?? ""), children: /* @__PURE__ */ (0, import_jsx_runtime15.jsx)(Icon2, { name: "wand-sparkles" }) })
                    ] }),
                    /* @__PURE__ */ (0, import_jsx_runtime15.jsxs)("div", { className: "qrs-actions qrs-actions-secondary", children: [
                      activeArticle.article.url && /* @__PURE__ */ (0, import_jsx_runtime15.jsx)(
                        "button",
                        {
                          type: "button",
                          className: "qrs-icon",
                          title: "\u6253\u5F00\u539F\u6587",
                          "aria-label": "\u6253\u5F00\u539F\u6587",
                          onClick: () => window.open(activeArticle.article.url, "_blank", "noopener,noreferrer"),
                          children: /* @__PURE__ */ (0, import_jsx_runtime15.jsx)(Icon2, { name: "globe" })
                        }
                      ),
                      appearanceOpen && /* @__PURE__ */ (0, import_jsx_runtime15.jsx)(ReadingAppearance, { settings: reading, onChange: applyReading, onClose: () => setAppearanceOpen(false) })
                    ] })
                  ] }),
                  audioUrl && /* @__PURE__ */ (0, import_jsx_runtime15.jsx)(MediaDock, { episode: { ...activeArticle.article, audio: audioUrl } }, activeArticle.article.key),
                  videoEmbed && /* @__PURE__ */ (0, import_jsx_runtime15.jsx)(VideoPlayer, { embed: videoEmbed, playerUrl: activeArticle.videoPlayerUrl }, videoEmbed),
                  bodyHtml ? /* @__PURE__ */ (0, import_jsx_runtime15.jsx)("div", { ref: proseRef, className: "qrs-prose", onMouseUp: captureSelection, onKeyUp: captureSelection, dangerouslySetInnerHTML: { __html: sanitizeHtml(bodyHtml, { baseUrl: activeArticle.article.url }) } }) : /* @__PURE__ */ (0, import_jsx_runtime15.jsxs)("div", { className: "qrs-missing", children: [
                    "\u8FD9\u4E2A\u7248\u672C\u8FD8\u6CA1\u6709\u5185\u5BB9\u3002",
                    active !== "original" && /* @__PURE__ */ (0, import_jsx_runtime15.jsxs)(import_jsx_runtime15.Fragment, { children: [
                      /* @__PURE__ */ (0, import_jsx_runtime15.jsx)("br", {}),
                      /* @__PURE__ */ (0, import_jsx_runtime15.jsx)(
                        "button",
                        {
                          type: "button",
                          className: "qrs-more",
                          style: { display: "inline-block" },
                          disabled: selected?.generating === active,
                          onClick: () => void generate(active),
                          children: selected?.generating === active ? "\u751F\u6210\u4E2D\u2026" : active === "rewrite" ? "\u7528 Harness \u9ED8\u8BA4\u6A21\u578B\u751F\u6210\u4E00\u7BC7\u66F4\u901A\u4FD7\u6613\u61C2\u7684\u6587\u7AE0" : "\u7528 Harness \u9ED8\u8BA4\u6A21\u578B\u751F\u6210\u8BD1\u6587"
                        }
                      )
                    ] })
                  ] })
                ] })
              ] }) })
            ] })
          ] }),
          askContext && /* @__PURE__ */ (0, import_jsx_runtime15.jsx)(
            "div",
            {
              className: "qrs-companion-divider",
              role: "separator",
              "aria-label": "\u8C03\u6574\u6587\u7AE0\u4E0E\u4F34\u8BFB\u5BBD\u5EA6",
              "aria-orientation": "vertical",
              "aria-valuemin": 25,
              "aria-valuemax": 75,
              "aria-valuenow": companionWidth,
              tabIndex: 0,
              onPointerDown: (event) => {
                event.preventDefault();
                companionDrag.current = true;
                event.currentTarget.setPointerCapture(event.pointerId);
                event.currentTarget.dataset.dragging = "true";
              },
              onPointerMove: (event) => {
                if (!companionDrag.current) return;
                const area = workareaRef.current;
                const rect = area?.getBoundingClientRect();
                if (!rect) return;
                const vertical = getComputedStyle(area).flexDirection === "column";
                const total = vertical ? rect.height : rect.width;
                const span = vertical ? rect.bottom - event.clientY : rect.right - event.clientX;
                const minimum = Math.min(320, total * 0.3);
                const amount = Math.max(minimum, Math.min(span, total - minimum));
                companionWidthRef.current = Math.round(amount / total * 100);
                setCompanionWidth(companionWidthRef.current);
              },
              onPointerUp: (event) => {
                companionDrag.current = false;
                event.currentTarget.dataset.dragging = "false";
                localStorage.setItem("qrs.companionWidth", String(companionWidthRef.current));
              },
              onPointerCancel: (event) => {
                companionDrag.current = false;
                event.currentTarget.dataset.dragging = "false";
              },
              onKeyDown: (event) => {
                const step = event.shiftKey ? 10 : 2;
                if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(event.key)) {
                  event.preventDefault();
                  const next = Math.max(25, Math.min(75, companionWidth + (["ArrowLeft", "ArrowUp"].includes(event.key) ? step : -step)));
                  companionWidthRef.current = next;
                  setCompanionWidth(next);
                  localStorage.setItem("qrs.companionWidth", String(next));
                }
              },
              onDoubleClick: () => {
                companionWidthRef.current = 44;
                setCompanionWidth(44);
                localStorage.setItem("qrs.companionWidth", "44");
              }
            }
          ),
          askContext && /* @__PURE__ */ (0, import_jsx_runtime15.jsx)(AskArticle, { api, context: askContext, onClearSelection: () => {
            setPassage(null);
            window.getSelection()?.removeAllRanges();
            setAskContext((previous) => previous ? { ...previous, selection: "", quoteId: void 0 } : previous);
          }, SessionProvider, renderSlot, onClose: () => setAskContext(null), onManagePrompts: () => {
            setSettingsEntry({ tab: "prompts", addPrompt: true });
            setDialog("settings");
          } })
        ] }),
        pickerOpen && !dialog && /* @__PURE__ */ (0, import_jsx_runtime15.jsx)(
          ChannelPicker,
          {
            channels,
            current: channel,
            anchor: pickerAnchor,
            onClose: () => setPickerOpen(false),
            onSelect: selectChannel,
            onManage: () => {
              setPickerOpen(false);
              setSettingsEntry({ tab: "sources", addPrompt: false });
              setDialog("settings");
            }
          }
        ),
        menu?.kind === "source" && /* @__PURE__ */ (0, import_jsx_runtime15.jsx)(
          SourceContextMenu,
          {
            menuRef,
            channel: menu.channel,
            x: menu.x,
            y: menu.y,
            onProperties: () => void openSourceProperties(menu.channel),
            onUnfollow: () => openSourceDialog("unfollow", menu.channel),
            onRename: () => openSourceDialog("rename", menu.channel),
            onMove: () => openSourceDialog("move", menu.channel),
            onManage: () => {
              setMenu(null);
              setSettingsEntry({ tab: "sources", addPrompt: false });
              setDialog("settings");
            }
          }
        ),
        sourceDialog?.kind === "properties" && /* @__PURE__ */ (0, import_jsx_runtime15.jsx)(SourcePropertiesDialog, { subscription: sourceDialog.subscription, channel: sourceDialog.channel, onClose: () => setSourceDialog(null), onSubmit: changeSourceUrl }),
        sourceDialog?.kind === "rename" && /* @__PURE__ */ (0, import_jsx_runtime15.jsx)(RenameSubscriptionDialog, { subscription: sourceDialog.subscription, onClose: () => setSourceDialog(null), onSubmit: renameSource }),
        sourceDialog?.kind === "move" && /* @__PURE__ */ (0, import_jsx_runtime15.jsx)(MoveSubscriptionDialog, { subscription: sourceDialog.subscription, folders: sourceFolders, onClose: () => setSourceDialog(null), onSubmit: moveSource }),
        sourceDialog?.kind === "unfollow" && /* @__PURE__ */ (0, import_jsx_runtime15.jsx)(UnfollowSubscriptionDialog, { subscription: sourceDialog.subscription, onClose: () => setSourceDialog(null), onConfirm: unfollowSource }),
        dialog === "discover" && /* @__PURE__ */ (0, import_jsx_runtime15.jsx)(Discover, { api, onClose: () => setDialog(void 0), onAdded: loadChannels, onRead: (key) => {
          setDialog(void 0);
          selectChannel(key);
        } }),
        dialog === "add" && /* @__PURE__ */ (0, import_jsx_runtime15.jsx)(AddFeedDialog, { api, onClose: () => setDialog(void 0), onDone: async () => {
          await loadChannels();
          await loadPage(void 0, true);
        }, notify }),
        dialog === "settings" && /* @__PURE__ */ (0, import_jsx_runtime15.jsx)(SettingsPage, { api, initialTab: settingsEntry.tab, startAddingPrompt: settingsEntry.addPrompt, onClose: () => {
          setDialog(void 0);
          setSettingsEntry({ tab: "reading", addPrompt: false });
          void loadChannels();
          void refreshNoteSettings();
        }, notify }),
        toast && /* @__PURE__ */ (0, import_jsx_runtime15.jsx)("div", { role: "status", "aria-live": "polite", className: `qrs-toast${toast.isError ? " is-error" : ""}`, children: toast.message })
      ]
    }
  );
}

// src/client/ReaderBoundary.jsx
var import_react17 = require("react");
var import_jsx_runtime16 = require("react/jsx-runtime");
var ReaderBoundary = class extends import_react17.Component {
  state = { error: null, attempt: 0 };
  static getDerivedStateFromError(error) {
    return { error: error instanceof Error ? error.message : String(error) };
  }
  render() {
    if (this.state.error) return /* @__PURE__ */ (0, import_jsx_runtime16.jsxs)("div", { role: "alert", style: { padding: 24, color: "var(--dsw-alias-label-primary)" }, children: [
      /* @__PURE__ */ (0, import_jsx_runtime16.jsx)("h2", { children: "DSH RSS Reader \u9875\u9762\u52A0\u8F7D\u5931\u8D25" }),
      /* @__PURE__ */ (0, import_jsx_runtime16.jsx)("p", { style: { whiteSpace: "pre-wrap" }, children: this.state.error }),
      /* @__PURE__ */ (0, import_jsx_runtime16.jsx)("button", { type: "button", onClick: () => this.setState((state) => ({ error: null, attempt: state.attempt + 1 })), children: "\u91CD\u65B0\u6253\u5F00\u9605\u8BFB\u5668" })
    ] });
    return /* @__PURE__ */ (0, import_jsx_runtime16.jsx)(ReaderPage, { ...this.props }, this.state.attempt);
  }
};
function ReaderPanel(props) {
  return /* @__PURE__ */ (0, import_jsx_runtime16.jsx)(ReaderBoundary, { ...props });
}

// src/client/index.jsx
var PLUGIN_ID = "dsh-rss-reader";
var PANEL_ID = "dsh-rss-reader";
var codec = () => ({
  mode: "strict",
  typeSymbol: `${PLUGIN_ID}#json`,
  create: () => ({ parse: (value) => value, safeParse: (value) => ({ success: true, data: value }) })
});
function method(method2, params = true) {
  return {
    id: `${PLUGIN_ID}#rss/${method2}`,
    service: "rss",
    namespace: "rss",
    method: method2,
    invocation: { kind: "direct" },
    ...params ? { parameters: [{ name: "request", wire: "request", source: "json", codec: codec() }] } : { parameters: [] },
    result: { mode: "src-json" },
    cancellation: { parameter: "signal" }
  };
}
var TYPERT_REMOTE = {
  package: PLUGIN_ID,
  descriptors: [
    method("listChannels", false),
    method("listEntries"),
    method("searchArticles"),
    method("getArticle"),
    method("getVersionContent"),
    method("generateVersion"),
    method("refresh"),
    method("listSubscriptions", false),
    method("addSubscription"),
    method("removeSubscription"),
    method("updateSubscription"),
    method("opmlPreview"),
    method("opmlImport"),
    method("opmlExport", false),
    method("setRead"),
    method("markAllRead"),
    method("setFavorite"),
    method("getSettings", false),
    method("saveSettings"),
    method("getNoteSettings", false),
    method("updateNoteSettings"),
    method("checkNoteFolder"),
    method("renderArticleNote"),
    method("saveArticleNote"),
    ...["prepareChat", "setReadingContext"].map((name) => method(name))
  ]
};
var inject = ["slots", "layout", "remote"];
async function apply(ctx) {
  try {
    await ctx.remote.$mount(TYPERT_REMOTE);
  } catch (error) {
    ctx.logger?.error?.("dsh-rss-reader: failed to mount the rss Remote namespace: %o", error);
    throw error;
  }
  ctx.inject(["remote:rss"], (child) => registerReader(child));
}
var SHARED_READS = /* @__PURE__ */ new Set([
  "listChannels",
  "listEntries",
  "getArticle",
  "listSubscriptions",
  "getSettings",
  "getNoteSettings"
]);
function registerReader(ctx) {
  const call = async (name, ...args) => {
    const namespace = ctx.remote.rss;
    if (!namespace || typeof namespace[name] !== "function") {
      throw new Error("dsh-rss-reader \u9605\u8BFB\u670D\u52A1\u672A\u5C31\u7EEA\uFF0C\u8BF7\u7A0D\u540E\u91CD\u8BD5");
    }
    const result = await namespace[name](...args);
    if (result.ok) return result.value;
    throw result.error;
  };
  const api = {
    ...nativeChatBridge(ctx),
    ...shareRequests({
      prepareChat: (params) => call("prepareChat", params),
      setReadingContext: (params) => call("setReadingContext", params),
      listChannels: () => call("listChannels"),
      listEntries: (params) => call("listEntries", params),
      getArticle: (key) => call("getArticle", { key }),
      generateVersion: (key, kind) => call("generateVersion", { key, kind }),
      refresh: (channel) => call("refresh", { channel }),
      addSubscription: (params) => call("addSubscription", params),
      removeSubscription: (id) => call("removeSubscription", { id }),
      listSubscriptions: () => call("listSubscriptions"),
      updateSubscription: (params) => call("updateSubscription", params),
      opmlPreview: (params) => call("opmlPreview", params),
      opmlImport: (xml, urls) => call("opmlImport", { xml, urls }),
      opmlExport: () => call("opmlExport"),
      setRead: (keys, read) => call("setRead", { keys, read }),
      markAllRead: (channel) => call("markAllRead", { channel }),
      setFavorite: (key, favorite) => call("setFavorite", { key, favorite }),
      getSettings: () => call("getSettings"),
      saveSettings: (patch) => call("saveSettings", { patch }),
      getNoteSettings: () => call("getNoteSettings"),
      updateNoteSettings: (patch) => call("updateNoteSettings", { patch }),
      checkNoteFolder: (folderPath) => call("checkNoteFolder", { path: folderPath }),
      renderArticleNote: (key, version) => call("renderArticleNote", { key, version }),
      saveArticleNote: (params) => call("saveArticleNote", params)
    }, SHARED_READS)
  };
  ctx.slots.inject("main", () => ctx.slots.register({
    name: "main",
    key: PANEL_ID,
    children: { "dsh-rss-reader.chat": { kind: "single", scope: "session" } },
    inject: () => ({ api })
  }, ReaderPanel));
  ctx.slots.inject("dsh-rss-reader.chat", () => ctx.slots.register({ name: "dsh-rss-reader.chat" }, NativeConversation));
  ctx.slots.inject("sidebar.panellist", () => ctx.slots.register({
    name: "sidebar.panellist",
    id: PANEL_ID,
    order: 15,
    label: "RSS Reader"
  }, ReaderIcon));
}

		return module.exports;
	}
});

