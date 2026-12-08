"use strict";
// Application foundation: translations, local storage, market catalog and shared UI state.
// Shared renderer globals: declared once here (this script loads first) so the
// modules below never depend on bindings from later scripts.
const desktopBridge = window.veluneDesktop;
const appRootElement = document.querySelector("#app");
const resizeRootElement = document.querySelector("#windowResizeRoot");
if (!appRootElement) {
  throw new Error("Missing #app root");
}
if (!resizeRootElement) {
  throw new Error("Missing #windowResizeRoot root");
}
function formatAdaptiveNumber(t) {
  const e = Number(String(t).replace(/,/g, ""));
  const n = a => Math.max(0, 7 - Math.trunc(Math.abs(a)).toLocaleString("en-US", {
    useGrouping: false
  }).length);
  const i = Number(e.toLocaleString("en-US", {
    maximumFractionDigits: n(e),
    useGrouping: false
  }));
  const r = n(i);
  return e.toLocaleString("en-US", {
    minimumFractionDigits: r,
    maximumFractionDigits: r,
    useGrouping: String(t).includes(",")
  });
}

function flattenObjectToDottedMap(t, e) {
  if (t === null || ["string", "number", "boolean"].includes(typeof t)) {
    return {
      [e]: t
    };
  } else if (!t || typeof t != "object") {
    return {};
  } else {
    return Object.assign({}, ...Object.entries(t).filter(([n]) => n !== "version").map(([n, i]) => flattenObjectToDottedMap(i, `${e}.${n}`)));
  }
}
function translateStructureWithDictionary(t, e, n) {
  if (t === null || typeof t != "object") {
    if (n in e) {
      return e[n];
    } else {
      return t;
    }
  } else if (Array.isArray(t)) {
    return t.map((i, r) => translateStructureWithDictionary(i, e, `${n}.${r}`));
  } else {
    return Object.fromEntries(Object.entries(t).map(([i, r]) => [i, translateStructureWithDictionary(r, e, `${n}.${i}`)]));
  }
}

function toBoolean(t) {
  return !!t;
}
const FAVORITE_SORT_ITEM_SELECTOR = "[data-market-favorite-sort-item]";
const FAVORITE_SORT_STATUS_SELECTOR = "[data-market-favorite-sort-status]";
const DRAG_START_THRESHOLD_PX = 5;
const DRAG_GHOST_MAX_SIZE_PX = 36;
const EDGE_SCROLL_STEP_PX = 13;
function clampNumber(t, e, n) {
  return Math.min(n, Math.max(e, t));
}
function normalizeDatasetMarketId(t) {
  const e = String(t.dataset.marketId || "").trim();
  if (/^index:/i.test(e)) {
    return e.toLowerCase();
  } else {
    return e.toUpperCase();
  }
}
class MarketSearchList {
  host;
  onCommit;
  itemSelector;
  statusSelector;
  axis;
  ghostClassName;
  onSettled;
  pointerId = null;
  sourceItem = null;
  ghost = null;
  originalOrder = [];
  startClientX = 0;
  startClientY = 0;
  pointerOffsetX = 0;
  pointerOffsetY = 0;
  lastClientX = 0;
  lastClientY = 0;
  dragging = false;
  suppressNextClick = false;
  autoScrollFrame = null;
  constructor(e) {
    this.host = e.host;
    this.onCommit = e.onCommit;
    this.itemSelector = e.itemSelector || FAVORITE_SORT_ITEM_SELECTOR;
    this.statusSelector = e.statusSelector || FAVORITE_SORT_STATUS_SELECTOR;
    this.axis = e.axis || "x";
    this.ghostClassName = e.ghostClassName || "trading-market-favorite-ticker-drag-ghost";
    this.onSettled = e.onSettled;
    this.host.addEventListener("pointerdown", this.handlePointerDown);
    this.host.addEventListener("pointermove", this.handlePointerMove);
    this.host.addEventListener("pointerup", this.handlePointerUp);
    this.host.addEventListener("pointercancel", this.handlePointerCancel);
    this.host.addEventListener("lostpointercapture", this.handleLostPointerCapture);
    this.host.addEventListener("click", this.handleClickCapture, true);
    this.host.addEventListener("keydown", this.handleKeyDown);
    this.host.ownerDocument?.addEventListener("keydown", this.handleGlobalKeyDown);
    this.host.ownerDocument?.addEventListener("pointerup", this.handlePointerUp);
    this.host.ownerDocument?.addEventListener("pointercancel", this.handlePointerCancel);
  }
  cancel() {
    if (this.pointerId !== null) {
      this.finish(false);
    }
  }
  get isInteracting() {
    return this.pointerId !== null;
  }
  destroy() {
    this.cancel();
    this.stopAutoScroll();
    this.host.removeEventListener("pointerdown", this.handlePointerDown);
    this.host.removeEventListener("pointermove", this.handlePointerMove);
    this.host.removeEventListener("pointerup", this.handlePointerUp);
    this.host.removeEventListener("pointercancel", this.handlePointerCancel);
    this.host.removeEventListener("lostpointercapture", this.handleLostPointerCapture);
    this.host.removeEventListener("click", this.handleClickCapture, true);
    this.host.removeEventListener("keydown", this.handleKeyDown);
    this.host.ownerDocument?.removeEventListener("keydown", this.handleGlobalKeyDown);
    this.host.ownerDocument?.removeEventListener("pointerup", this.handlePointerUp);
    this.host.ownerDocument?.removeEventListener("pointercancel", this.handlePointerCancel);
  }
  items() {
    return Array.from(this.host.querySelectorAll(this.itemSelector));
  }
  orderedMarketIds() {
    return this.items().map(normalizeDatasetMarketId).filter(Boolean);
  }
  itemFromEvent(e) {
    if (e.target instanceof Element && e.target.closest("[data-market-favorite-sort-ignore]")) {
      return null;
    }
    const n = e.target instanceof Element ? e.target.closest(this.itemSelector) : null;
    if (n && this.host.contains(n)) {
      return n;
    } else {
      return null;
    }
  }
  handlePointerDown = e => {
    if (e.button !== 0 || this.pointerId !== null) {
      return;
    }
    const n = this.itemFromEvent(e);
    if (!n || n.matches(":disabled")) {
      return;
    }
    const i = n.getBoundingClientRect();
    this.pointerId = e.pointerId;
    this.sourceItem = n;
    this.originalOrder = this.orderedMarketIds();
    this.startClientX = e.clientX;
    this.startClientY = e.clientY;
    this.lastClientX = e.clientX;
    this.lastClientY = e.clientY;
    this.pointerOffsetX = e.clientX - i.left;
    this.pointerOffsetY = e.clientY - i.top;
  };
  handlePointerMove = e => {
    if (e.pointerId === this.pointerId && !!this.sourceItem) {
      this.lastClientX = e.clientX;
      this.lastClientY = e.clientY;
      if (!this.dragging) {
        if (Math.hypot(e.clientX - this.startClientX, e.clientY - this.startClientY) < DRAG_START_THRESHOLD_PX) {
          return;
        }
        this.beginDrag();
      }
      e.preventDefault();
      this.positionGhost(e.clientX, e.clientY);
      this.reorderAt(this.axis === "y" ? e.clientY : e.clientX);
      this.startAutoScroll();
    }
  };
  handlePointerUp = e => {
    if (e.pointerId === this.pointerId) {
      this.finish(this.dragging);
    }
  };
  handlePointerCancel = e => {
    if (e.pointerId === this.pointerId) {
      this.finish(false);
    }
  };
  handleLostPointerCapture = e => {
    if (e.pointerId === this.pointerId) {
      this.finish(false);
    }
  };
  handleClickCapture = e => {
    if (this.suppressNextClick) {
      this.suppressNextClick = false;
      e.preventDefault();
      e.stopImmediatePropagation();
    }
  };
  handleKeyDown = e => {
    if (e.key === "Escape" && this.isInteracting) {
      e.preventDefault();
      this.cancel();
      return;
    }
    const n = this.axis === "y" ? "ArrowUp" : "ArrowLeft";
    const i = this.axis === "y" ? "ArrowDown" : "ArrowRight";
    if (!e.altKey || e.key !== n && e.key !== i) {
      return;
    }
    const r = this.itemFromEvent(e);
    if (!r || r.matches(":disabled")) {
      return;
    }
    const a = this.items();
    const o = a.indexOf(r);
    const s = o + (e.key === n ? -1 : 1);
    if (o < 0 || s < 0 || s >= a.length) {
      return;
    }
    e.preventDefault();
    const c = this.itemRects(a);
    const d = a[s];
    this.host.insertBefore(r, s < o ? d : d.nextElementSibling);
    this.animateReorder(c);
    this.syncItemPositions();
    this.onCommit(this.orderedMarketIds());
    (this.axis === "y" && r.querySelector("button") || r).focus({
      preventScroll: true
    });
    this.announce(`${this.itemName(r)}已移动到第${s + 1}位`);
  };
  handleGlobalKeyDown = e => {
    if (e.key === "Escape" && this.isInteracting) {
      e.preventDefault();
      this.cancel();
    }
  };
  beginDrag() {
    if (!this.sourceItem) {
      return;
    }
    const e = this.sourceItem.getBoundingClientRect();
    this.dragging = true;
    if (this.pointerId !== null) {
      this.host.setPointerCapture?.(this.pointerId);
    }
    this.host.classList.add("sorting");
    this.sourceItem.setAttribute("aria-grabbed", "true");
    this.ghost = this.createGhost(this.sourceItem, e);
    this.sourceItem.classList.add("sorting");
    this.positionGhost(this.lastClientX, this.lastClientY);
    this.announce(`正在移动${this.itemName(this.sourceItem)}`);
  }
  createGhost(e, n) {
    const i = e.cloneNode(true);
    i.removeAttribute("id");
    i.removeAttribute("data-market-action");
    i.removeAttribute("data-market-id");
    i.removeAttribute("data-market-favorite-sort-item");
    i.removeAttribute("data-watchlist-sort-item");
    i.removeAttribute("data-watchlist-row");
    i.removeAttribute("aria-current");
    i.removeAttribute("aria-busy");
    i.removeAttribute("aria-grabbed");
    i.classList.remove("sorting", "selected");
    i.classList.add(this.ghostClassName);
    if (this.axis === "y") {
      i.classList.add("trading-watchlist");
    }
    i.setAttribute("aria-hidden", "true");
    i.setAttribute("tabindex", "-1");
    const r = [e, ...e.querySelectorAll("*")];
    const a = [i, ...i.querySelectorAll("*")];
    r.forEach((o, s) => {
      const c = a[s];
      if (!c) {
        return;
      }
      const d = window.getComputedStyle(o);
      c.style.color = d.color;
      if (s === 0) {
        const u = d.getPropertyValue(this.axis === "y" ? "--surface-primary" : "--trading-market-selected-background").trim() || "#fff";
        c.style.setProperty("background-color", u, "important");
        c.style.setProperty("opacity", "1", "important");
        c.style.borderColor = d.borderColor;
      }
    });
    Object.assign(i.style, {
      width: `${n.width}px`,
      minWidth: `${n.width}px`,
      maxWidth: `${n.width}px`,
      height: `${n.height}px`
    });
    document.body.append(i);
    return i;
  }
  positionGhost(e, n) {
    if (this.ghost) {
      this.ghost.style.left = `${e - this.pointerOffsetX}px`;
      this.ghost.style.top = `${n - this.pointerOffsetY}px`;
    }
  }
  reorderAt(e) {
    if (!this.sourceItem) {
      return;
    }
    const n = this.items();
    const i = this.itemRects(n);
    const r = n.find(a => a !== this.sourceItem && e < (this.axis === "y" ? a.getBoundingClientRect().top + a.getBoundingClientRect().height / 2 : a.getBoundingClientRect().left + a.getBoundingClientRect().width / 2)) ?? null;
    if (r !== this.sourceItem.nextElementSibling) {
      if (!!r || this.sourceItem !== n.at(-1)) {
        this.host.insertBefore(this.sourceItem, r);
        this.animateReorder(i);
        this.syncItemPositions();
      }
    }
  }
  itemRects(e = this.items()) {
    return new Map(e.map(n => [n, n.getBoundingClientRect()]));
  }
  animateReorder(e) {
    if (!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
      e.forEach((i, r) => {
        if (r === this.sourceItem) {
          return;
        }
        const a = r.getBoundingClientRect();
        const o = this.axis === "y" ? i.top - a.top : i.left - a.left;
        if (o) {
          r.animate([{
            transform: `translate${this.axis.toUpperCase()}(${o}px)`
          }, {
            transform: `translate${this.axis.toUpperCase()}(0)`
          }], {
            duration: 150,
            easing: "cubic-bezier(0.2, 0.8, 0.2, 1)"
          });
        }
      });
    }
  }
  autoScrollStep() {
    if (!this.dragging) {
      this.stopAutoScroll();
      return;
    }
    const e = this.host.getBoundingClientRect();
    const n = this.axis === "y";
    const i = n ? e.top : e.left;
    const r = n ? e.bottom : e.right;
    const a = n ? this.lastClientY : this.lastClientX;
    const o = Math.min(DRAG_GHOST_MAX_SIZE_PX, (n ? e.height : e.width) / 4);
    let s = 0;
    if (a < i + o) {
      s = -EDGE_SCROLL_STEP_PX * clampNumber((i + o - a) / o, 0, 1);
    } else if (a > r - o) {
      s = EDGE_SCROLL_STEP_PX * clampNumber((a - (r - o)) / o, 0, 1);
    }
    const c = Math.max(0, n ? this.host.scrollHeight - this.host.clientHeight : this.host.scrollWidth - this.host.clientWidth);
    const d = n ? this.host.scrollTop : this.host.scrollLeft;
    const u = clampNumber(d + s, 0, c);
    if (s && u !== d) {
      if (n) {
        this.host.scrollTop = u;
      } else {
        this.host.scrollLeft = u;
      }
      this.reorderAt(a);
    }
    this.autoScrollFrame = window.requestAnimationFrame(() => this.autoScrollStep());
  }
  startAutoScroll() {
    if (this.autoScrollFrame === null) {
      this.autoScrollFrame = window.requestAnimationFrame(() => this.autoScrollStep());
    }
  }
  stopAutoScroll() {
    if (this.autoScrollFrame !== null) {
      window.cancelAnimationFrame(this.autoScrollFrame);
      this.autoScrollFrame = null;
    }
  }
  restoreOriginalOrder() {
    const e = new Map(this.items().map(i => [normalizeDatasetMarketId(i), i]));
    const n = this.host.querySelector(this.statusSelector);
    this.originalOrder.forEach(i => {
      const r = e.get(i);
      if (r) {
        this.host.insertBefore(r, n);
      }
    });
  }
  finish(e) {
    const n = this.sourceItem;
    const i = this.pointerId;
    const r = this.dragging;
    const a = n ? this.itemName(n) : "交易对";
    this.pointerId = null;
    this.dragging = false;
    this.stopAutoScroll();
    if (!e && r) {
      this.restoreOriginalOrder();
    }
    this.ghost?.remove();
    this.ghost = null;
    this.host.classList.remove("sorting");
    n?.classList.remove("sorting");
    n?.removeAttribute("aria-grabbed");
    if (i !== null && this.host.hasPointerCapture?.(i)) {
      this.host.releasePointerCapture(i);
    }
    this.sourceItem = null;
    this.originalOrder = [];
    this.syncItemPositions();
    if (e && r) {
      const o = this.orderedMarketIds();
      this.onCommit(o);
      const s = n ? this.items().indexOf(n) + 1 : 0;
      this.announce(`${a}已移动到第${s}位`);
    } else if (r) {
      this.announce(`已取消移动${a}`);
    }
    if (r) {
      this.suppressNextClick = true;
      window.setTimeout(() => {
        this.suppressNextClick = false;
      }, 0);
    }
    this.onSettled?.();
  }
  syncItemPositions() {
    const e = this.items();
    e.forEach((n, i) => {
      n.setAttribute("aria-posinset", String(i + 1));
      n.setAttribute("aria-setsize", String(e.length));
    });
  }
  itemName(e) {
    return e.querySelector("strong, .trading-watchlist-pair > span")?.textContent?.trim() || "交易对";
  }
  announce(e) {
    const n = this.host.querySelector(this.statusSelector);
    if (n) {
      n.textContent = e;
    }
  }
}
const PRICE_FLASH_DURATION_MS = 800;
function parseNullableNumber(t) {
  const e = t.replaceAll(",", "").trim();
  if (!e) {
    return null;
  }
  const n = Number(e);
  if (Number.isFinite(n)) {
    return n;
  } else {
    return null;
  }
}
class MarketRowPool {
  prices = new Map();
  paint(e, n, i) {
    const r = parseNullableNumber(i);
    const a = this.prices.get(n);
    const o = performance.now();
    const s = a != null && a.value != null && r != null && a.value !== r;
    const c = a?.element !== e;
    if (e.textContent !== i) {
      e.textContent = i;
    }
    if (!a) {
      this.prices.set(n, {
        value: r,
        element: e,
        direction: null,
        changedAt: 0,
        animation: null
      });
      return;
    }
    if (s || c || r === null) {
      a.animation?.cancel();
      a.animation = null;
    }
    if (s) {
      a.direction = r > a.value ? "up" : "down";
      a.changedAt = o;
    } else if (r === null || a.value === null) {
      a.direction = null;
    }
    a.value = r;
    a.element = e;
    const d = o - a.changedAt;
    if ((s || c) && a.direction && d < PRICE_FLASH_DURATION_MS) {
      const u = `var(--trading-price-flash-${a.direction})`;
      a.animation = e.animate([{
        color: u,
        offset: 0
      }, {
        color: u,
        offset: 1
      }], {
        duration: PRICE_FLASH_DURATION_MS,
        easing: "linear"
      });
      a.animation.currentTime = d;
    }
  }
  retain(e) {
    const n = new Set(e);
    for (const [i, r] of this.prices) {
      if (!n.has(i)) {
        r.animation?.cancel();
        this.prices.delete(i);
      }
    }
  }
  clear() {
    this.retain([]);
  }
}
const EN_STRINGS_CORE = Object.freeze({
  关闭: "Close",
  "，24小时涨幅": "24 hours to increase.",
  "，价格": "Price",
  "；拖动调整顺序，Alt+左右键可移动": "; drag to adjust order, Alt+ left/ right key moves",
  "；拖动调整顺序，Alt+左右键可移动\"": ";stows reordering, Alt+ left and right keys move\"",
  "\" aria-label=\"展开": "\"aria-label=\"",
  "1 个": "1",
  "15分": "15 minutes",
  "1日": "1 January",
  "1时": "1 p.m.",
  "1周": "1 week",
  "24H涨幅": "24H increase",
  "4时": "4 a.m.",
  "5分": "Five minutes.",
  白天模式: "Day mode",
  百分比坐标: "Percentage Coordinates",
  保持绘图模式: "Keep Drawing Mode",
  保存: "Save",
  背景颜色: "Background Colour",
  "本窗口的手动绘图及历史记录都将被永久删除，其他窗口不受影响。此操作无法撤销。": "The manual drawings and history of this session will be permanently deleted. Other sessions are unaffected. This cannot be undone.",
  币安: "Binance",
  边框颜色: "Border Colour",
  编辑: "Edit",
  标记: "Tags",
  表格: "Table",
  不复权: "Unadjusted",
  布林带: "Bollinger Bands",
  部分: "Part",
  参数: "Parameters",
  测量: "Measurement",
  策略: "Strategy",
  撤销绘图: "Undo Drawing",
  成交量: "Volume",
  成交量分布: "Trade distribution",
  持仓: "Positions",
  触发: "Trigger",
  窗口控制: "Window Control",
  垂直辅助线: "Vertical Guide",
  垂直线: "Vertical Line",
  次: "Number of times",
  从不询问: "Never ask",
  打开: "Open",
  大: "Large",
  "大，默认字号加二号": "Big, default number two.",
  大小: "Size",
  大宗商品: "Large commodities",
  单窗: "Single Window",
  当前: "Current",
  当前持仓: "Current positions",
  当前委托: "Open orders",
  当前K线数据: "Current K-line Data",
  到: "To",
  的: "",
  等: "",
  低: "Low",
  点击重试: "Click to retry",
  点线: "Node",
  调整: "Adjustment",
  订单显示: "Order Display",
  对数坐标: "Logarithmic Coordinates",
  多: "Long",
  多空指标: "Quantity indicator",
  多头: "Long",
  多头仓位: "Long position",
  二: "Two.",
  放大: "Zoom in.",
  斐波那契回撤: "Fibonacci retracement",
  斐波那契螺旋: "Fibonacci spiral",
  斐波那契速度阻力扇: "Fibonacci speed resistance fan",
  斐波那契通道: "Fibonacci channel",
  斐波那契楔形: "Fibonacci wedge",
  分: "min",
  分类: "Classification",
  分屏: "Pane",
  复权: "Adjusted",
  副图: "Indicator pane",
  副图指标: "Indicator pane indicators",
  "副图指标\">": "\"Synthetic indicator\"",
  高: "High",
  个: "individual",
  更多: "Long",
  工作区写入: "Workspace Writing",
  固定: "Fixed",
  固定范围成交量: "Fixed range volume",
  固定在开始菜单: "Fixed to start menu",
  固定在桌面任务栏: "Fixed to the desktop taskbar",
  关闭: "Close",
  关闭到后台: "Close to backstage.",
  关闭设置: "Close Settings",
  关闭文本输入: "Close Text Input",
  光标: "Cursor",
  合约: "Contract",
  和: "and",
  红涨绿跌: "Red up, green down",
  后复权: "Post-adjusted",
  画布: "Painter",
  画线工具: "Drawing tools",
  恢复: "Restore",
  恢复默认: "Restore Default",
  恢复默认文本样式: "Restore Default Text Styles",
  回归趋势: "Return trends",
  窗口: "Session",
  绘图: "Drawing",
  绘图选项: "Drawing Options",
  技术指标: "Technical indicators",
  加粗: "Bold",
  加密货币: "Crypto",
  价格: "Price",
  价格标签: "Price Tag",
  价格范围: "Price range",
  价格投影: "Price projection",
  价格线: "Price Line",
  箭头: "Arrow",
  箭头标记: "Arrow Tag",
  江恩箱: "Gann box",
  交: "Cross",
  交易对: "Symbol",
  行情分析: "Market panel",
  行情工作区: "Market work area",
  结束: "End",
  仅不受信命令询问: "Ask only without letter command",
  九宫格: "Nine palaces.",
  矩形: "Rectangle",
  开: "Open",
  开机启动: "Launch at startup",
  开始: "Start",
  可见范围成交量分布: "Visible range volume distribution",
  空: "Short",
  空头: "Short",
  空头仓位: "Short position",
  空心: "Empty",
  快速测量: "Quick Measurement",
  类型: "Type",
  两列三行: "Two rows, three rows",
  两列四行: "Two rows, four rows",
  亮色: "Light colour",
  量: "Volume",
  六: "Six.",
  路: "Road",
  路径: "Path",
  旅行: "Travel",
  绿涨红跌: "Green up, red down",
  锚定文本: "anchor Text",
  美股: "United States share",
  美国线: "American Line",
  名称: "Name",
  模拟触发: "Simulate Trigger",
  默认: "Default",
  默认字号: "Default character",
  内容: "Contents",
  年: "Year",
  平均: "Average",
  平均趋向指标: "Average trend indicator",
  平均真实波幅: "Average real band",
  平均K线: "K-line average",
  平台: "Platform",
  平行通道: "Parallel Channels",
  评论: "Comments",
  其他: "Other",
  旗帜: "Flag",
  前: "Front",
  前复权: "Former right of reinstatement",
  强平: "Jianping",
  强平价格: "Prices are flat.",
  切换至: "Switch to",
  清空: "Clear",
  清空本窗口所有绘图: "Empty all drawings of this session",
  "清空本窗口所有绘图？": "Empty all drawings of this session?",
  "请输入内容…": "Please enter the contents...",
  曲线: "Curve",
  趋势角度: "Trend angle",
  趋势线: "Trend line",
  趋势线工具: "Trend line tool",
  取消: "Cancel",
  取消收藏: "Remove from favorites",
  全部: "All",
  确定: "Confirm",
  确认清空: "Confirm clear",
  人: "People",
  日: "Day",
  日期范围: "Date Range",
  日期和价格范围: "Date and price range",
  三: "III",
  三角形: "Triangle",
  三角形态: "Triangular",
  三列: "3 columns",
  三列两行: "3 columns, 2 rows",
  三驱形态: "Three-exposure form",
  三行: "3 rows",
  删除: "Delete",
  上二下三: "Top, two, three.",
  上三下四: "Top three and four.",
  上下间距: "Top-down spacing",
  上下双窗: "2 panes, vertical",
  上涨: "Rise",
  上主双辅: "Main chart with 2 panes below",
  上主四辅: "Main chart with 4 panes below",
  设置: "Settings",
  设置分类: "Settings categories",
  射线: "Ray",
  失败: "Failed",
  十字线: "Crosshair",
  时: "Time",
  时间: "Time",
  实时价格: "Real-time prices",
  实时交易行情: "Real-time quotes",
  实线: "Solid",
  实心: "Solid",
  视: "View",
  收: "Close",
  收藏: "Favorites",
  收藏币种实时行情: "Watchlist real-time quotes",
  收盘价线: "Close price line",
  收起左侧栏: "Collapse left panel",
  收起K线画布: "Collapse chart canvas",
  输入: "Input",
  数: "Number",
  数据: "Data",
  双曲线: "Hyperbola",
  水平辅助线: "Horizontal Guide",
  水平射线: "Horizontal ray",
  水平线: "Horizontal Line",
  顺势指标: "Performance indicators",
  四: "Four.",
  四宫格: "Four palaces.",
  四列: "Four rows.",
  四列两行: "Four rows, two rows",
  四行: "Four rows.",
  搜索: "Search",
  搜索交易对: "Search transaction pair",
  随机震荡指标: "Random concussion indicator",
  随机指标: "Random indicator",
  缩小: "Zoom Out",
  锁定: "Lock",
  锁定全部绘图: "Lock All Drawings",
  天: "Jesus.",
  添加: "Add",
  添加收藏: "Add Collection",
  添加收藏交易对: "Add Collection Transaction Match",
  通用设置: "Universal Settings",
  头肩形态: "Head shoulder form",
  图: "Figure",
  图表背景: "Chart Background",
  图表操作: "Chart Operations",
  图表排列: "Chart Arrange",
  图表设置: "Chart Settings",
  图表设置分类: "Chart Settings Category",
  图片: "Picture",
  拖动可排序: "Drag to Sort",
  椭圆: "Ellipse",
  完成: "Completed",
  完全访问: "Full access",
  位: "bits",
  文: "Man",
  文本: "Text",
  文本输入: "Text Input",
  文本颜色: "Text Colour",
  文字: "Text",
  五: "Five.",
  下跌: "Down",
  显示: "Show",
  显示边框: "Show Borders",
  显示影线: "Show Shadow Lines",
  现货: "Cash",
  "线宽\"": "\"Windwire\"",
  相对强弱指标: "Relative strength and weakness indicators",
  向上箭头: "Up Arrow",
  向下箭头: "Arrow Down",
  像素: "Pixels",
  小: "Small",
  "小，默认字号减一号": "Small, default number minus one.",
  小时: "Hours",
  新增周期: "Add cycle",
  信息线: "Infoline",
  行情: "Behave.",
  行情分类: "Line Classification",
  行情加载失败: "Line Load Failed",
  "行情加载失败，点击重试": "Line loading failed, click to try again",
  修改: "Modify",
  修改将在保存后应用到图表: "Changes will be applied to charts after saving",
  虚线: "Fold Line",
  需要: "Yes.",
  需要时询问: "Ask when needed",
  旋转矩形: "Rotate Rectangle",
  选择: "Selection",
  选择分屏布局: "Select Screen Layout",
  选择交易品种: "Select the traded species",
  选择界面语言: "Select Interface Language",
  选择线宽: "Select the width of the line",
  选择颜色: "Select Color",
  选择样式: "Select Style",
  选择指标并调整参数与显示: "Select indicators and adjust parameters and displays",
  延长线: "Extension Line",
  颜色: "Colours",
  夜间模式: "Night Mode",
  一: "One.",
  移出: "Remove",
  移除: "Remove",
  移动平均线: "Move the average line",
  已: "Already",
  已添加: "Added",
  已添加项: "Added",
  隐藏全部绘图: "Hide All Drawings",
  应用标题栏: "Apply Title Bar",
  荧光笔: "Fluorescent pen",
  影线颜色: "Shadow-line colour",
  永续: "Eternal",
  永续合约: "The contract is to last forever.",
  永续合约币种: "The money of the contract.",
  "永续与现货没有除权事件，三种模式会保持原始真实价格。": "There are no dividend adjustments for perpetual or spot markets, so all three modes keep the original real price.",
  语言: "Languages",
  预测: "Projections",
  月: "Month",
  涨跌颜色: "Colors Up and Down",
  涨幅: "Increase",
  账户: "Account",
  账户持仓与委托线: "Position and order lines",
  折线: "Line",
  振幅: "Amplitude",
  正在: "Ongoing",
  正在加载: "Loading",
  "正在加载实时行情…": "Loading Real Time Line...",
  止损: "Stopping losses",
  止盈: "Stop",
  止盈止损: "Stopping of traffic and loss",
  只读: "Read-only",
  指标: "Indicators",
  指标列表: "List of indicators",
  指数平滑异同移动平均线: "Index smoothing to moving average lines",
  指数移动平均线: "Index moving average line",
  置顶: "Top",
  中: "Medium",
  "中，默认字号加一号": "Medium, default number plus one",
  重试: "Try again",
  重做绘图: "Redo Drawing",
  周: "Week",
  周期: "Cycle",
  周期单位: "Periodic unit",
  周期数值: "Periodic value [p]",
  主题外观: "Theme Appearance",
  主图: "Main Chart",
  主图样式: "Main Chart Style",
  主图指标: "Main chart indicators",
  "主图指标\">": "Main map indicator\"",
  主图指标数据: "Main chart indicator data",
  注释: "Comment",
  柱子颜色: "Column Colour",
  字体大小: "Font Size",
  自定义: "Custom",
  自定义K线周期: "Customize K-line cycle",
  最大: "Max",
  最大化: "Maximize",
  最多: "Most",
  "最多 9 窗 · 各窗可独立选择品种与周期": "Up to 9 windows . Windows can independently choose the variety and cycle",
  最小: "Min",
  最小化: "Minimize",
  最新: "Recent",
  最新价: "The latest price.",
  左侧栏: "Left Bar",
  左右双窗: "Two windows, right and left.",
  左主六辅: "Master Six, left side.",
  左主三辅: "Master Sanjoo.",
  左主双辅: "Left-hand double.",
  左主四辅: "The left side.",
  左主五辅: "The left master, five.",
  坐标选择: "Coordinate Selection",
  "策略绘图": "Strategy drawing",
  "aria-label=\"切换至": "Aria-label= \"toggle to",
  "aria-label=\"删除": "Aria-label=\"Delete",
  "aria-label=\"设置\"": "Aria-label=set",
  "aria-label=\"显示": "Aria-label=\"Show",
  "aria-label=\"选择": "Aria-label= \"Selection\"",
  "aria-label=\"移除": "Aria-label= \"Remove",
  "aria-roledescription=\"可拖动交易对\"": "Aria-roledescription= \"Trackable transaction pairs\"",
  "K 线。": "K Line.",
  K线: "Line K",
  K线绘图工具: "K-line Drawing Tool",
  K线绘图画布: "K-line canvas",
  K线结束倒计时: "K-line end in countdown.",
  K线缩放: "K-line Zoom",
  K线图: "K-line",
  "K线图（HLC）": "Line K (HLC)",
  K线形态: "K-line form",
  K线阳柱: "K-ray-Pilk",
  K线周期: "K-line cycle",
  "K线周期\">": "\"K-line cycle\"",
  "placeholder=\"请输入": "Placeholder= \"Please enter",
  TD序列: "TD Series",
  "title=\"设置\"": "title= \"Setting\""
});
const EN_STRINGS_MARKET = Object.freeze({
  更多周期: "More timeframes",
  指数: "Indices",
  最新价: "Last price",
  "24H涨幅": "24h change",
  拖动调整: "Drag to reorder ",
  "更改样式、图标颜色、开盘时间、工具栏等": "Customize chart style, colors, session hours and toolbars",
  指数移动平均线: "Exponential Moving Average",
  指数平滑异同移动平均线: "Moving Average Convergence Divergence",
  收起K线画布: "Hide chart",
  排序: " sort order",
  从: "From "
});
const EN_STRINGS_CHART = Object.freeze({
  指标设置: "Indicator settings",
  隐藏数据标注: "Hide data annotations",
  "隐藏主图左上角的行情数据和指标数值。": "Hide market data and indicator values in the upper-left corner of the main chart.",
  恢复默认: "Restore defaults",
  美股: "US stocks",
  加密货币: "Crypto",
  实时行情: "Live market",
  K线: "Chart",
  收藏: "Favorite",
  副图指标: "Pane indicators",
  趋势线: "Trend line",
  图片: "Image",
  强平价格: "Liquidation price",
  当前持仓: "Current positions",
  天: "days"
});
const ZHTW_STRINGS_CORE = Object.freeze({
  "，24小时涨幅": "，24小時漲幅",
  "，价格": "，價格",
  "；拖动调整顺序，Alt+左右键可移动": "；拖動調整順序，Alt+左右鍵可移動",
  "；拖动调整顺序，Alt+左右键可移动\"": "；拖動調整順序，Alt+左右鍵可移動\"",
  "\" aria-label=\"展开": "\" aria-label=\"展開",
  "1 个": "1 個",
  "15分": "15分",
  "1日": "1日",
  "1时": "1時",
  "1周": "1周",
  "24H涨幅": "24H漲幅",
  "4时": "4時",
  "5分": "5分",
  白天模式: "白天模式",
  百分比坐标: "百分比座標",
  保持绘图模式: "保持繪圖模式",
  保存: "儲存",
  背景颜色: "背景顏色",
  "本窗口的手动绘图及历史记录都将被永久删除，其他窗口不受影响。此操作无法撤销。": "本窗口的手動繪圖、策略繪圖及歷史記錄都將被永久刪除，其他窗口不受影響。此操作無法撤銷。",
  币安: "幣安",
  边框颜色: "邊框顏色",
  编辑: "編輯",
  标记: "標記",
  表格: "表格",
  不复权: "不復權",
  布林带: "布林帶",
  部分: "部分",
  参数: "引數",
  测量: "測量",
  策略: "策略",
  撤销绘图: "撤銷繪圖",
  成交量: "成交量",
  成交量分布: "成交量分佈",
  持仓: "持倉",
  触发: "觸發",
  窗口控制: "視窗控制",
  垂直辅助线: "垂直輔助線",
  垂直线: "垂直線",
  次: "次",
  从不询问: "從不詢問",
  打开: "開啟",
  大: "大",
  "大，默认字号加二号": "大，預設字號加二號",
  大小: "大小",
  大宗商品: "大宗商品",
  单窗: "單窗",
  当前: "當前",
  当前持仓: "當前持倉",
  当前委托: "當前委託",
  当前K线数据: "當前K線資料",
  到: "到",
  的: "的",
  等: "等",
  低: "低",
  点击重试: "點選重試",
  点线: "點線",
  调整: "調整",
  订单显示: "訂單顯示",
  对数坐标: "對數座標",
  多: "多",
  多空指标: "多空指標",
  多头: "多頭",
  多头仓位: "多頭倉位",
  二: "二",
  放大: "放大",
  斐波那契回撤: "斐波那契回撤",
  斐波那契螺旋: "斐波那契螺旋",
  斐波那契速度阻力扇: "斐波那契速度阻力扇",
  斐波那契通道: "斐波那契通道",
  斐波那契楔形: "斐波那契楔形",
  分: "分",
  分类: "分類",
  分屏: "分屏",
  复权: "復權",
  副图: "副圖",
  副图指标: "副圖指標",
  "副图指标\">": "副圖指標\">",
  高: "高",
  个: "個",
  更多: "更多",
  工作区写入: "工作區寫入",
  固定: "固定",
  固定范围成交量: "固定範圍成交量",
  固定在开始菜单: "固定在開始選單",
  固定在桌面任务栏: "固定在桌面工作列",
  关闭: "關閉",
  关闭到后台: "關閉到後臺",
  关闭设置: "關閉設定",
  关闭文本输入: "關閉文字輸入",
  光标: "游標",
  合约: "合約",
  和: "和",
  红涨绿跌: "紅漲綠跌",
  后复权: "後復權",
  画布: "畫布",
  画线工具: "畫線工具",
  恢复: "恢復",
  恢复默认: "恢復預設",
  恢复默认文本样式: "恢復預設文字樣式",
  回归趋势: "迴歸趨勢",
  窗口: "會話",
  绘图: "繪圖",
  绘图选项: "繪圖選項",
  技术指标: "技術指標",
  加粗: "加粗",
  加密货币: "加密貨幣",
  价格: "價格",
  价格标签: "價格標籤",
  价格范围: "價格範圍",
  价格投影: "價格投影",
  价格线: "價格線",
  箭头: "箭頭",
  箭头标记: "箭頭標記",
  江恩箱: "江恩箱",
  交: "交",
  交易对: "交易對",
  行情分析: "行情面板",
  行情工作区: "行情工作區",
  结束: "結束",
  仅不受信命令询问: "僅不受信命令詢問",
  九宫格: "九宮格",
  矩形: "矩形",
  开: "開",
  开机启动: "開機啟動",
  开始: "開始",
  可见范围成交量分布: "可見範圍成交量分佈",
  空: "空",
  空头: "空頭",
  空头仓位: "空頭倉位",
  空心: "空心",
  快速测量: "快速測量",
  类型: "型別",
  两列三行: "兩列三行",
  两列四行: "兩列四行",
  亮色: "亮色",
  量: "量",
  六: "六",
  路: "路",
  路径: "路徑",
  旅行: "旅行",
  绿涨红跌: "綠漲紅跌",
  锚定文本: "錨定文字",
  美股: "美股",
  美国线: "美國線",
  名称: "名稱",
  模拟触发: "模擬觸發",
  默认: "預設",
  默认字号: "預設字號",
  内容: "內容",
  年: "年",
  平均: "平均",
  平均趋向指标: "平均趨向指標",
  平均真实波幅: "平均真實波幅",
  平均K线: "平均K線",
  平台: "平臺",
  平行通道: "平行通道",
  评论: "評論",
  其他: "其他",
  旗帜: "旗幟",
  前: "前",
  前复权: "前復權",
  强平: "強平",
  强平价格: "強平價格",
  切换至: "切換至",
  清空: "清空",
  清空本窗口所有绘图: "清空本會話所有繪圖",
  "清空本窗口所有绘图？": "清空本會話所有繪圖？",
  "请输入内容…": "請輸入內容…",
  曲线: "曲線",
  趋势角度: "趨勢角度",
  趋势线: "趨勢線",
  趋势线工具: "趨勢線工具",
  取消: "取消",
  取消收藏: "取消收藏",
  全部: "全部",
  确定: "確定",
  确认清空: "確認清空",
  人: "人",
  日: "日",
  日期范围: "日期範圍",
  日期和价格范围: "日期和價格範圍",
  三: "三",
  三角形: "三角形",
  三角形态: "三角形態",
  三列: "三列",
  三列两行: "三列兩行",
  三驱形态: "三驅形態",
  三行: "三行",
  删除: "刪除",
  上二下三: "上二下三",
  上三下四: "上三下四",
  上下间距: "上下間距",
  上下双窗: "上下雙窗",
  上涨: "上漲",
  上主双辅: "上主雙輔",
  上主四辅: "上主四輔",
  设置: "設定",
  设置分类: "設定分類",
  射线: "射線",
  失败: "失敗",
  十字线: "十字線",
  时: "時",
  时间: "時間",
  实时价格: "實時價格",
  实时交易行情: "實時交易行情",
  实线: "實線",
  实心: "實心",
  视: "視",
  收: "收",
  收藏: "收藏",
  收藏币种实时行情: "收藏幣種實時行情",
  收盘价线: "收盤價線",
  收起左侧栏: "收起左側欄",
  收起K线画布: "收起K線畫布",
  输入: "輸入",
  数: "數",
  数据: "資料",
  双曲线: "雙曲線",
  水平辅助线: "水平輔助線",
  水平射线: "水平射線",
  水平线: "水平線",
  顺势指标: "順勢指標",
  四: "四",
  四宫格: "四宮格",
  四列: "四列",
  四列两行: "四列兩行",
  四行: "四行",
  搜索: "搜尋",
  搜索交易对: "搜尋交易對",
  随机震荡指标: "隨機震盪指標",
  随机指标: "隨機指標",
  缩小: "縮小",
  锁定: "鎖定",
  锁定全部绘图: "鎖定全部繪圖",
  天: "天",
  添加: "新增",
  添加收藏: "新增收藏",
  添加收藏交易对: "新增收藏交易對",
  通用设置: "通用設定",
  头肩形态: "頭肩形態",
  图: "圖",
  图表背景: "圖表背景",
  图表操作: "圖表操作",
  图表排列: "圖表排列",
  图表设置: "圖表設定",
  图表设置分类: "圖表設定分類",
  图片: "圖片",
  拖动可排序: "拖動可排序",
  椭圆: "橢圓",
  完成: "完成",
  完全访问: "完全訪問",
  位: "位",
  文: "文",
  文本: "文字",
  文本输入: "文字輸入",
  文本颜色: "文字顏色",
  文字: "文字",
  五: "五",
  下跌: "下跌",
  显示: "顯示",
  显示边框: "顯示邊框",
  显示影线: "顯示影線",
  现货: "現貨",
  "线宽\"": "線寬\"",
  相对强弱指标: "相對強弱指標",
  向上箭头: "向上箭頭",
  向下箭头: "向下箭頭",
  像素: "畫素",
  小: "小",
  "小，默认字号减一号": "小，預設字號減一號",
  小时: "小時",
  新增周期: "新增週期",
  信息线: "資訊線",
  行情: "行情",
  行情分类: "行情分類",
  行情加载失败: "行情載入失敗",
  "行情加载失败，点击重试": "行情載入失敗，點選重試",
  修改: "修改",
  修改将在保存后应用到图表: "修改將在儲存後應用到圖表",
  虚线: "虛線",
  需要: "需要",
  需要时询问: "需要時詢問",
  旋转矩形: "旋轉矩形",
  选择: "選擇",
  选择分屏布局: "選擇分屏佈局",
  选择交易品种: "選擇交易品種",
  选择界面语言: "選擇介面語言",
  选择线宽: "選擇線寬",
  选择颜色: "選擇顏色",
  选择样式: "選擇樣式",
  选择指标并调整参数与显示: "選擇指標並調整引數與顯示",
  延长线: "延長線",
  颜色: "顏色",
  夜间模式: "夜間模式",
  一: "一",
  移出: "移出",
  移除: "移除",
  移动平均线: "移動平均線",
  已: "已",
  已添加: "已新增",
  已添加项: "已新增項",
  隐藏全部绘图: "隱藏全部繪圖",
  应用标题栏: "應用標題欄",
  荧光笔: "熒光筆",
  影线颜色: "影線顏色",
  永续: "永續",
  永续合约: "永續合約",
  永续合约币种: "永續合約幣種",
  "永续与现货没有除权事件，三种模式会保持原始真实价格。": "永續與現貨沒有除權事件，三種模式會保持原始真實價格。",
  语言: "語言",
  预测: "預測",
  月: "月",
  涨跌颜色: "漲跌顏色",
  涨幅: "漲幅",
  账户: "賬戶",
  账户持仓与委托线: "賬戶持倉與委託線",
  折线: "折線",
  振幅: "振幅",
  正在: "正在",
  正在加载: "正在載入",
  "正在加载实时行情…": "正在載入實時行情…",
  止损: "止損",
  止盈: "止盈",
  止盈止损: "止盈止損",
  只读: "只讀",
  指标: "指標",
  指标列表: "指標列表",
  指数平滑异同移动平均线: "指數平滑異同移動平均線",
  指数移动平均线: "指數移動平均線",
  置顶: "置頂",
  中: "中",
  "中，默认字号加一号": "中，預設字號加一號",
  重试: "重試",
  重做绘图: "重做繪圖",
  周: "周",
  周期: "週期",
  周期单位: "週期單位",
  周期数值: "週期數值",
  主题外观: "主題外觀",
  主图: "主圖",
  主图样式: "主圖樣式",
  主图指标: "主圖指標",
  "主图指标\">": "主圖指標\">",
  主图指标数据: "主圖指標資料",
  注释: "註釋",
  柱子颜色: "柱子顏色",
  字体大小: "字型大小",
  自定义: "自定義",
  自定义K线周期: "自定義K線週期",
  最大: "最大",
  最大化: "最大化",
  最多: "最多",
  "最多 9 窗 · 各窗可独立选择品种与周期": "最多 9 窗 · 各窗可獨立選擇品種與週期",
  最小: "最小",
  最小化: "最小化",
  最新: "最新",
  最新价: "最新價",
  左侧栏: "左側欄",
  左右双窗: "左右雙窗",
  左主六辅: "左主六輔",
  左主三辅: "左主三輔",
  左主双辅: "左主雙輔",
  左主四辅: "左主四輔",
  左主五辅: "左主五輔",
  坐标选择: "座標選擇",
  "策略绘图": "策略繪圖",
  "aria-label=\"切换至": "aria-label=\"切換至",
  "aria-label=\"删除": "aria-label=\"刪除",
  "aria-label=\"设置\"": "aria-label=\"設定\"",
  "aria-label=\"显示": "aria-label=\"顯示",
  "aria-label=\"选择": "aria-label=\"選擇",
  "aria-label=\"移除": "aria-label=\"移除",
  "aria-roledescription=\"可拖动交易对\"": "aria-roledescription=\"可拖動交易對\"",
  "K 线。": "K 線。",
  K线: "K線",
  K线绘图工具: "K線繪圖工具",
  K线绘图画布: "K線繪圖畫布",
  K线结束倒计时: "K線結束倒計時",
  K线缩放: "K線縮放",
  K线图: "K線圖",
  "K线图（HLC）": "K線圖（HLC）",
  K线形态: "K線形態",
  K线阳柱: "K線陽柱",
  K线周期: "K線週期",
  "K线周期\">": "K線週期\">",
  "placeholder=\"请输入": "placeholder=\"請輸入",
  TD序列: "TD序列",
  "title=\"设置\"": "title=\"設定\""
});
const EN_GLOSSARY_TERMS = Object.freeze({
  线: "LINES",
  通道: "CHANNELS",
  分叉线: "PITCHFORKS",
  斐波那契: "FIBONACCI",
  江恩: "GANN",
  形态: "PATTERNS",
  艾略特波浪: "ELLIOTT WAVES",
  循环: "CYCLES",
  预测: "PROJECTION",
  基于成交量: "VOLUME-BASED",
  测量: "MEASUREMENT",
  更多: "MORE",
  笔刷: "BRUSHES",
  箭头: "ARROWS",
  形状: "SHAPES",
  文本和笔记: "TEXT & NOTES",
  内容: "CONTENT",
  视图与历史: "VIEW & HISTORY",
  表情符号: "EMOJIS",
  贴纸: "STICKERS",
  图标: "ICONS"
});
const ZH_DRAWING_TERMS = Object.freeze({
  设置: "Settings",
  通用设置: "General",
  语言: "Language",
  主题外观: "Theme",
  字体大小: "Font size",
  选择界面语言: "Select interface language",
  图表设置: "Chart settings",
  指标设置: "Indicator settings",
  周期设置: "Timeframe settings",
  交易对: "Symbol",
  收藏: "Favorites",
  取消收藏: "Remove from favorites",
  展开: "Open",
  趋势线: "Trend line",
  水平线: "Horizontal line",
  垂直线: "Vertical line",
  射线: "Ray",
  平行通道: "Parallel channel",
  回归通道: "Regression channel",
  安德鲁音叉: "Andrews pitchfork",
  斐波那契回撤: "Fibonacci retracement",
  斐波那契扩展: "Fibonacci extension",
  矩形: "Rectangle",
  椭圆: "Ellipse",
  圆: "Circle",
  三角形: "Triangle",
  箭头: "Arrow",
  笔刷: "Brush",
  文本: "Text",
  笔记: "Note",
  标注: "Annotation",
  测量: "Measure",
  预测: "Projection",
  投影: "Projection",
  价格区间: "Price range",
  时间区间: "Time range",
  日期区间: "Date range",
  十字线: "Crosshair",
  路径: "Path",
  图像: "Image",
  表情符号: "Emoji",
  贴纸: "Sticker",
  图标: "Icon",
  绘图: "Drawing",
  删除: "Delete",
  锁定: "Lock",
  隐藏: "Hide",
  显示: "Show",
  颜色: "Color",
  文本颜色: "Text color",
  背景颜色: "Background color",
  主图: "Main chart",
  副图: "Indicator pane",
  分屏: "Chart pane",
  指标: "Indicator",
  图表: "Chart"
});
function translateTermToEnglish(t) {
  if (!new RegExp("\\p{Script=Han}", "u").test(t)) {
    return t;
  }
  if (Object.hasOwn(ZH_DRAWING_TERMS, t)) {
    return ZH_DRAWING_TERMS[t];
  }
  let e;
  if (e = /^计算周期 (\w+)$/.exec(t)) {
    return `Calculation timeframe ${e[1]}`;
  }
  if (e = /^低周期覆盖 (\d+)\/(\d+)$/.exec(t)) {
    return `Lower-timeframe coverage ${e[1]}/${e[2]}`;
  }
  if (e = /^已确定 (\d+) \/ 5 段$/.exec(t)) {
    return `${e[1]} of 5 segments set`;
  }
  if (e = /^(启用档位|档位颜色|档位|最小周期|最大周期) (\d+)$/.exec(t)) {
    return `${{
      启用档位: "Enable level",
      档位颜色: "Level color",
      档位: "Level",
      最小周期: "Minimum interval",
      最大周期: "Maximum interval"
    }[e[1]]} ${e[2]}`;
  }
  if (e = /^(价格|时间) #(\d+)$/.exec(t)) {
    return `${e[1] === "价格" ? "Price" : "Time"} #${e[2]}`;
  }
  if (e = /^(收藏|取消收藏|展开)(.+)$/.exec(t)) {
    const n = ZH_DRAWING_TERMS[e[2]];
    if (n) {
      if (e[1] === "展开") {
        return `Open ${n}`;
      } else {
        return `${e[1] === "收藏" ? "Add" : "Remove"} ${n} ${e[1] === "收藏" ? "to" : "from"} favorites`;
      }
    }
  }
  if ((e = /^(.+)输入$/.exec(t)) && ZH_DRAWING_TERMS[e[1]]) {
    return `Edit ${ZH_DRAWING_TERMS[e[1]]}`;
  } else if (e = /^(颜色|文本颜色|背景颜色) (#[\da-f]+)$/i.exec(t)) {
    return `${{
      颜色: "Color",
      文本颜色: "Text color",
      背景颜色: "Background color"
    }[e[1]]} ${e[2]}`;
  } else if (e = /^(\d+) 像素$/.exec(t)) {
    return `${e[1]} px`;
  } else if (e = /^依次点击图表设置 (\d+) 个端点；完成后可拖动端点调整$/.exec(t)) {
    return `Click the chart to set ${e[1]} ${e[1] === "1" ? "point" : "points"}; drag the points to adjust after drawing`;
  } else if (e = /^已设置 (\d+)(?:\/(\d+))? 个端点$/.exec(t)) {
    if (e[2]) {
      return `${e[1]} of ${e[2]} points set`;
    } else {
      return `${e[1]} ${e[1] === "1" ? "point" : "points"} set`;
    }
  } else if (e = /^第 (\d+) 个端点已设置（共 (\d+) 个）$/.exec(t)) {
    return `Point ${e[1]} of ${e[2]} set`;
  } else if (e = /^移动鼠标选择第 (\d+) 个端点，再次点击继续$/.exec(t)) {
    return `Move to point ${e[1]} and click to continue`;
  } else if (e = /^已取消第 (\d+) 个端点，前 (\d+) 个端点已保留$/.exec(t)) {
    return `Point ${e[1]} removed; ${e[2]} ${e[2] === "1" ? "point" : "points"} retained`;
  } else if (e = /^清空(.+)的所有绘图？$/.exec(t)) {
    return `Remove all drawings from ${translatePaneLabelToEnglish(e[1])}?`;
  } else if (e = /^(.+)的手动绘图及历史记录都将被永久删除，其他分屏不受影响。此操作无法撤销。$/.exec(t)) {
    return `All manual drawings, strategy drawings, and drawing history in ${translatePaneLabelToEnglish(e[1])} will be permanently deleted. Other chart panes will not be affected. This cannot be undone.`;
  } else if (e = /^([\d.]+)(天|小时|分钟|秒)$/.exec(t)) {
    return `${e[1]}${{
      天: "d",
      小时: "h",
      分钟: "m",
      秒: "s"
    }[e[2]]}`;
  } else if (e = /^([\d,—]+)根K线 \((.+)\), 距离: ([\d,]+) px$/.exec(t)) {
    return `${e[1]} bars (${e[2]}), Distance: ${e[3]} px`;
  } else {
    return null;
  }
}
function translatePaneLabelToEnglish(t) {
  return t.replace(/^副图\s*/, "indicator pane ").replace(/^分屏\s*/, "chart pane ").replace(/^主图$/, "the main chart");
}
function translateTextToEnglish(t, e = false) {
  const n = String(t);
  const i = n.trim();
  const r = e ? EN_GLOSSARY_TERMS[i] : translateTermToEnglish(i);
  if (r != null) {
    return n.replace(i, () => r);
  }
  if (i.includes(" · ")) {
    const a = i.split(" · ").map(translateTermToEnglish);
    if (a.every(o => o != null)) {
      return n.replace(i, () => a.join(" · "));
    }
  }
  return null;
}
const LANGUAGE_STORAGE_KEY = "Velune.appearance.language";
const SUPPORTED_LANGUAGES = Object.freeze(["en", "zh-CN", "zh-TW"]);
const EN_STRINGS_UI = Object.freeze({
  周期设置: "Timeframe settings",
  关闭指标设置: "Close indicator settings",
  隐藏绘图: "Hide drawings",
  隐藏画线: "Hide drawings",
  隐藏手动画线: "Hide manual drawings",
  "仅影响当前窗口，隐藏不会删除画线。": "Applies only to this sidepane. Hiding preserves your drawings.",
  确定: "Confirm",
  确认: "Confirm",
  取消: "Cancel",
  关闭: "Close",
  保存: "Save",
  删除: "Delete",
  编辑: "Edit",
  添加: "Add",
  移除: "Remove",
  完成: "Done",
  重试: "Retry",
  搜索: "Search",
  清空: "Clear",
  放大: "Zoom in",
  "框选放大（点击起点和终点，或拖动框选）": "Zoom area (click two points or drag a rectangle)",
  "快速测量（Shift + 点击或拖动）": "Measure (Shift + click or drag)",
  "重置图表（Alt + R）": "Reset chart (Alt + R)",
  重置图表: "Reset chart",
  "锁定 K 线": "Lock candles",
  "开启后，价格随可见 K 线自动适配；关闭后可自由上下拖动。": "When enabled, prices auto-fit visible candles. Turn off to drag vertically.",
  "恢复默认缩放并回到最新 K 线。": "Restore the default zoom and return to the latest candle.",
  自动适配价格: "Auto scale",
  "默认以鼠标位置缩放；滚轮或键盘加减键缩放时，价格轴随可见 K 线自动适配，完整显示最高价和最低价。手动调轴后，下次缩放或双击价格轴会恢复自动适配，不影响成交量等副图。": "Zoom follows the cursor by default. Wheel and keyboard plus/minus zoom automatically fit the visible candle highs and lows. After a manual price adjustment, zoom again or double-click the price axis to restore auto scale. Volume and other indicator axes are unaffected.",
  主图价格坐标: "Main chart price scale",
  主图: "Main",
  "K 线图表": "Price chart",
  "隐藏字号调节（移出图表后重新进入可恢复）": "Hide text size controls (leave and re-enter the chart to restore)",
  "以光标位置缩放 K 线（Ctrl + 滚轮始终聚焦光标）": "Zoom at cursor (Ctrl + wheel always focuses the cursor)",
  "以最右侧位置缩放 K 线（Ctrl + 滚轮聚焦光标）": "Zoom at right edge (Ctrl + wheel focuses the cursor)",
  缩小: "Zoom out",
  "文字标注字号调节": "Adjust annotation text size",
  拖动可移动字号工具栏: "Drag to move the text size toolbar",
  缩小当前图表全部标注文字: "Decrease all annotation text on the current chart",
  放大当前图表全部标注文字: "Increase all annotation text on the current chart",
  当前图表全部标注文字: "All annotation text on the current chart",
  设置: "Settings",
  设置分类: "Settings categories",
  通用设置: "General",
  固定在桌面任务栏: "Pin to taskbar",
  固定在开始菜单: "Pin to Start menu",
  开机启动: "Launch at startup",
  主题外观: "Appearance",
  白天模式: "Light",
  夜间模式: "Dark",
  字体大小: "Font size",
  小: "Small",
  默认: "Default",
  中: "Medium",
  大: "Large",
  语言: "Language",
  简体中文: "Simplified Chinese",
  选择界面语言: "Select interface language",
  账户: "Account",
  历史记录: "History",
  持仓: "Positions",
  当前委托: "Open orders",
  空: "Short",
  多: "Long",
  永续: "Perpetual",
  行情分析: "Market panel",
  策略: "Strategies",
  指标: "Indicators",
  布林带: "Bollinger Bands",
  均线: "Moving Averages",
  交易对: "Trading pair",
  周期: "Interval",
  行情: "Market",
  现货: "Spot",
  合约: "Futures",
  止盈: "Take profit",
  止损: "Stop loss",
  价格: "Price",
  时间: "Time",
  名称: "Name",
  类型: "Type",
  操作: "Actions",
  全部: "All",
  失败: "Failed",
  年: "year",
  月: "month",
  日: "day",
  开始: "Start",
  开: "Open",
  高: "High",
  低: "Low",
  收: "Close",
  涨幅: "Change",
  振幅: "Amplitude",
  币安: "Binance",
  "1日": "1 day",
  "5分": "5 min",
  "15分": "15 min",
  请输入: "Enter ",
  在: "at",
  实时: "Real-time",
  "主题；切换主题后可分别设置另一套颜色。": " theme; switch themes to configure a separate color set.",
  "XABCD 形态": "XABCD pattern",
  "ABCD 形态": "ABCD pattern",
  项: "items",
  展开: "Expand",
  图表: "Chart",
  "（拖动调整顺序）": " (drag to reorder)",
  窗布局: "Pane layout"
});
const ZHTW_STRINGS_EXTRA = Object.freeze({
  周期设置: "週期設定",
  指标设置: "指標設定",
  关闭指标设置: "關閉指標設定",
  设置: "設定",
  数据: "資料",
  信息: "資訊",
  默认: "預設",
  加载: "載入",
  保存: "儲存",
  账户: "帳戶",
  搜索: "搜尋",
  删除: "刪除",
  添加: "新增",
  点击: "點擊",
  后台: "背景",
  应用: "應用程式",
  鼠标: "滑鼠"
});
const HAN_SCRIPT_REGEX = new RegExp("\\p{Script=Han}", "u");
const ASCII_LETTER_REGEX = /[A-Za-z]/u;
const ZH_DURATION_REGEX = /^(\s*)(\d+)\s*(秒|分|时|日|周|月|年)(\s*)$/u;
const ZH_DURATION_UNIT_MAP = Object.freeze({
  秒: "S",
  分: "M",
  时: "H",
  日: "D",
  周: "W",
  月: "MO",
  年: "Y"
});
const I18N_TEXT_ATTRIBUTES = Object.freeze(["aria-label", "title", "placeholder"]);
const I18N_OWNED_SELECTOR = "[data-i18n-owned]";
const I18N_SKIP_SELECTORS = ["[data-i18n-skip]", "[contenteditable='true']", "textarea", "pre", "code", ".sidepane-row-title", ".row-name-text"].join(",");
let currentLanguageCode = "zh-CN";
let simplifiedCharMapOverride = null; // Reserved for a Chinese-variant pack; always null in this build.
let traditionalCharSetOverride = null; // Reserved for a Chinese-variant pack; always null in this build.
let englishReverseDictCache = null;
let i18nDomObserver = null;
const translationResultCache = new Map();
const textNodeSourceCache = new WeakMap();
const elementI18nStateCache = new WeakMap();
function sortEntriesByKeyLengthDesc(t) {
  return Object.entries(t).sort(([e], [n]) => n.length - e.length);
}
const EN_LOOKUP_TABLE = sortEntriesByKeyLengthDesc({
  ...EN_STRINGS_CORE,
  ...EN_STRINGS_UI,
  ...EN_STRINGS_MARKET,
  ...EN_STRINGS_CHART
}).filter(([t]) => !/\b(?:aria-[\w-]+|data-[\w-]+|class|role|title|style)=|<\/?[a-z][^>]*>/iu.test(t));
const EN_STRINGS = Object.freeze({
  ...EN_STRINGS_CORE,
  ...EN_STRINGS_UI,
  ...EN_STRINGS_MARKET,
  ...EN_STRINGS_CHART
});
const ZHTW_LOOKUP_TABLE = sortEntriesByKeyLengthDesc({
  ...ZHTW_STRINGS_CORE,
  ...ZHTW_STRINGS_EXTRA
});
const ZHTW_STRINGS = Object.freeze({
  ...ZHTW_STRINGS_CORE,
  ...ZHTW_STRINGS_EXTRA
});
function invertTranslationMap(t) {
  const e = {};
  for (const [n, i] of Object.entries(t)) {
    if (HAN_SCRIPT_REGEX.test(i) && !e[i]) {
      e[i] = n;
    }
  }
  return e;
}
const ZHTW_CHAR_LOOKUP_TABLE = sortEntriesByKeyLengthDesc({
  ...invertTranslationMap(ZHTW_STRINGS_CORE),
  ...invertTranslationMap(ZHTW_STRINGS_EXTRA)
});
function isSupportedLanguage(t) {
  return SUPPORTED_LANGUAGES.includes(t);
}
function normalizeLanguageCode(t) {
  if (isSupportedLanguage(t)) {
    return t;
  } else {
    return "zh-CN";
  }
}
function readStoredLanguage(t = globalThis.localStorage) {
  try {
    const e = t?.getItem?.(LANGUAGE_STORAGE_KEY);
    if (isSupportedLanguage(e)) {
      return e;
    } else {
      return null;
    }
  } catch {
    return null;
  }
}
function resolveStoredLanguage(t = globalThis.localStorage) {
  return readStoredLanguage(t) || "zh-CN";
}
function toLocaleTag(t = currentLanguageCode) {
  const e = normalizeLanguageCode(t);
  if (e === "en") {
    return "en-US";
  } else {
    return e;
  }
}
function getLanguageOptions() {
  return [{
    value: "en",
    label: "English"
  }, {
    value: "zh-CN",
    label: "简体中文"
  }, {
    value: "zh-TW",
    label: "繁體中文"
  }];
}
function applyReplacementPairs(t, e) {
  let n = t;
  for (const [i, r] of e) {
    if (n.includes(i)) {
      n = n.split(i).join(r);
    }
  }
  return n;
}
function convertCharsWithSimplifiedTable(t) {
  if (!simplifiedCharMapOverride) {
    return t;
  }
  let e = "";
  for (const n of t) {
    e += simplifiedCharMapOverride.get(n) || n;
  }
  return e;
}
function convertTextWithTraditionalTable(t) {
  if (!traditionalCharSetOverride || !Array.from(t).some(i => traditionalCharSetOverride.has(i))) {
    return t;
  }
  const e = applyReplacementPairs(t, ZHTW_CHAR_LOOKUP_TABLE);
  let n = "";
  for (const i of e) {
    n += traditionalCharSetOverride.get(i) || i;
  }
  return n;
}
function replaceWholeTermInText(t, e) {
  const n = t.trim();
  const i = e[n];
  if (!i) {
    return null;
  }
  const r = t.indexOf(n);
  return `${t.slice(0, r)}${i}${t.slice(r + n.length)}`;
}
function getEnglishReverseDictionary() {
  if (englishReverseDictCache) {
    return englishReverseDictCache;
  }
  const t = Object.create(null);
  for (const e of [EN_STRINGS_UI, EN_STRINGS_MARKET, EN_STRINGS_CHART]) {
    for (const [n, i] of Object.entries(e)) {
      const r = replaceWholeTermInText(n, ZHTW_STRINGS) ?? convertCharsWithSimplifiedTable(applyReplacementPairs(n, ZHTW_LOOKUP_TABLE));
      t[r] = i;
    }
  }
  englishReverseDictCache = t;
  return t;
}
function translateToLanguage(t, e = currentLanguageCode) {
  const n = String(t ?? "");
  if (!n || !HAN_SCRIPT_REGEX.test(n)) {
    return n;
  }
  const i = normalizeLanguageCode(e);
  const r = convertTextWithTraditionalTable(n);
  if (i === "zh-CN") {
    return r;
  }
  const a = `${i}\0${n}`;
  const o = translationResultCache.get(a);
  if (o !== undefined) {
    return o;
  }
  const c = (i === "en" ? replaceWholeTermInText(n, EN_STRINGS) ?? replaceWholeTermInText(n, getEnglishReverseDictionary()) : null) ?? replaceWholeTermInText(r, i === "zh-TW" ? ZHTW_STRINGS : EN_STRINGS) ?? (i === "zh-TW" ? convertCharsWithSimplifiedTable(applyReplacementPairs(r, ZHTW_LOOKUP_TABLE)) : applyReplacementPairs(r, EN_LOOKUP_TABLE));
  if (translationResultCache.size >= 6000) {
    translationResultCache.clear();
  }
  translationResultCache.set(a, c);
  return c;
}
function translateWithEnglishFallback(t, e = currentLanguageCode, n = false) {
  const i = String(t ?? "");
  if (HAN_SCRIPT_REGEX.test(i)) {
    if (normalizeLanguageCode(e) !== "en") {
      return translateToLanguage(i, e);
    } else {
      return translateTextToEnglish(convertTextWithTraditionalTable(i), n) ?? translateToLanguage(i, e);
    }
  } else {
    return i;
  }
}
function translateSingleLine(t, e = currentLanguageCode) {
  const n = String(t ?? "");
  const i = normalizeLanguageCode(e);
  const r = convertTextWithTraditionalTable(n);
  if (i !== "en") {
    return translateToLanguage(r, i);
  }
  const a = ZH_DURATION_REGEX.exec(r);
  if (a) {
    return `${a[1]}${a[2]}${ZH_DURATION_UNIT_MAP[a[3]]}${a[4]}`;
  } else {
    return translateToLanguage(r, i);
  }
}

function shouldSkipI18nNode(t) {
  const e = t.nodeType === Node.ELEMENT_NODE ? t : t.parentElement;
  if (e?.closest?.(I18N_OWNED_SELECTOR)) {
    return false;
  } else {
    return !!e?.closest?.(I18N_SKIP_SELECTORS);
  }
}
function isI18nSkippedElement(t) {
  if (t?.closest?.(I18N_OWNED_SELECTOR)) {
    return false;
  } else if (t?.matches?.("textarea")) {
    return !!t.closest?.("[data-i18n-skip]");
  } else {
    return shouldSkipI18nNode(t);
  }
}
function collectTextNodes(t) {
  const e = [];
  const n = document.createTreeWalker(t, NodeFilter.SHOW_TEXT);
  let i = n.nextNode();
  while (i) {
    const r = i.parentElement;
    if (String(i.nodeValue ?? "").replace(/\s+/g, " ").trim() && !r?.closest?.("[aria-hidden=\"true\"]")) {
      e.push(i);
    }
    if (e.length > 1) {
      break;
    }
    i = n.nextNode();
  }
  return e;
}
function refreshButtonTextNodes(t, e) {
  const n = t.parentElement?.closest?.("button");
  if (!n) {
    return;
  }
  const i = collectTextNodes(n);
  const r = e === "en" && !n.hasAttribute("data-i18n-wrap") && i.length === 1 && ASCII_LETTER_REGEX.test(String(i[0].nodeValue ?? ""));
  n.toggleAttribute("data-i18n-single-line", r);
}
function translateTextNode(t, e) {
  if (shouldSkipI18nNode(t)) {
    return;
  }
  const n = String(t.nodeValue ?? "");
  const i = textNodeSourceCache.get(t);
  const r = !i || n !== i.rendered ? n : i.source;
  const a = t.parentElement?.closest?.("[data-i18n-drawing]") ? translateWithEnglishFallback(r, e, !!t.parentElement.closest("[data-i18n-drawing-section]")) : t.parentElement?.closest?.("[data-i18n-trading-period-label]") ? translateSingleLine(r, e) : translateToLanguage(r, e);
  textNodeSourceCache.set(t, {
    source: r,
    rendered: a
  });
  if (a !== n) {
    t.nodeValue = a;
  }
  refreshButtonTextNodes(t, e);
}
function translateDomElement(t, e) {
  if (isI18nSkippedElement(t)) {
    return;
  }
  let n = elementI18nStateCache.get(t);
  if (!n) {
    n = new Map();
    elementI18nStateCache.set(t, n);
  }
  for (const i of I18N_TEXT_ATTRIBUTES) {
    const r = t.getAttribute(i);
    if (!r) {
      continue;
    }
    const a = n.get(i);
    const o = !a || r !== a.rendered ? r : a.source;
    const s = t.closest?.("[data-i18n-drawing]") ? translateWithEnglishFallback(o, e) : translateToLanguage(o, e);
    n.set(i, {
      source: o,
      rendered: s
    });
    if (s !== r) {
      t.setAttribute(i, s);
    }
  }
}
function translateDomTree(t, e = currentLanguageCode) {
  if (!t || typeof document === "undefined") {
    return;
  }
  const n = normalizeLanguageCode(e);
  if (t.nodeType === Node.TEXT_NODE) {
    translateTextNode(t, n);
    return;
  }
  if (t.nodeType === Node.ELEMENT_NODE) {
    translateDomElement(t, n);
  }
  const i = document.createTreeWalker(t, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
  let r = i.nextNode();
  while (r) {
    if (r.nodeType === Node.TEXT_NODE) {
      translateTextNode(r, n);
    } else {
      translateDomElement(r, n);
    }
    r = i.nextNode();
  }
}
function applyLanguage(t, {
  persist: e = false,
  root: n = null
} = {}) {
  const i = normalizeLanguageCode(t);
  currentLanguageCode = i;
  if (typeof document !== "undefined") {
    document.documentElement.lang = toLocaleTag(i);
    document.documentElement.dataset.language = i;
    translateDomTree(n || document.querySelector("#app"), i);
  }
  if (e) {
    try {
      globalThis.localStorage?.setItem?.(LANGUAGE_STORAGE_KEY, i);
    } catch {}
  }
  return i;
}
function observeDomForI18n(t) {
  i18nDomObserver?.disconnect?.();
  i18nDomObserver = null;
  if (!t || typeof MutationObserver === "undefined") {
    return () => {};
  } else {
    i18nDomObserver = new MutationObserver(e => {
      for (const n of e) {
        if (n.type === "characterData") {
          translateDomTree(n.target, currentLanguageCode);
        }
        for (const i of n.addedNodes) {
          translateDomTree(i, currentLanguageCode);
        }
        if (n.type === "attributes") {
          translateDomTree(n.target, currentLanguageCode);
        }
      }
    });
    i18nDomObserver.observe(t, {
      subtree: true,
      childList: true,
      characterData: true,
      attributes: true,
      attributeFilter: I18N_TEXT_ATTRIBUTES
    });
    return () => {
      i18nDomObserver?.disconnect?.();
      i18nDomObserver = null;
    };
  }
}
class WatchlistQuoteScheduler {
  indices = [];
  loading = false;
  failed = false;
  active = false;
  started = false;
  disposed = false;
  timer = null;
  onChange;
  constructor(e) {
    this.onChange = e;
    document.addEventListener("visibilitychange", this.visibilityChanged);
  }
  start() {
    if (!this.started && !this.disposed) {
      this.started = true;
      this.schedule();
      queueMicrotask(() => {
        if (!document.hidden) {
          this.refresh();
        }
      });
    }
  }
  schedule() {
    if (this.timer !== null) {
      window.clearInterval(this.timer);
    }
    this.timer = window.setInterval(() => {
      if (!document.hidden) {
        this.refresh();
      }
    }, this.active ? 60000 : 300000);
  }
  setActive(e) {
    if (this.active !== e && !this.disposed) {
      this.active = e;
      if (this.started) {
        this.schedule();
      }
    }
  }
  visibilityChanged = () => {
    if (this.started && !document.hidden) {
      this.refresh();
    }
  };
  async refresh() {
    if (!this.loading && !this.disposed) {
      this.loading = true;
      try {
        const e = await window.veluneDesktop?.getPublicMarketIndices?.();
        if (!e || !Array.isArray(e.indices) || !e.indices.length) {
          throw Error("Index service unavailable");
        }
        if (this.disposed) {
          return;
        }
        this.indices = e.indices;
        this.failed = false;
      } catch {
        this.failed = true;
        this.indices = this.indices.map(e => ({
          ...e,
          status: e.value === null ? "error" : "stale"
        }));
      } finally {
        this.loading = false;
        if (!this.disposed) {
          this.onChange();
        }
      }
    }
  }
  destroy() {
    this.disposed = true;
    this.active = false;
    if (this.timer !== null) {
      window.clearInterval(this.timer);
    }
    document.removeEventListener("visibilitychange", this.visibilityChanged);
  }
}
const isFearGreedIndexId = t => t.id === "alternative:fng" || t.id === "index:fear-greed";
const localizeText = (t, e) => toLocaleTag() === "en-US" ? e : translateToLanguage(t);
const formatDisplayValue = t => {
  if (toLocaleTag() !== "en-US") {
    return translateToLanguage(t.name);
  }
  const e = t.enName || translateToLanguage(t.name);
  if (new RegExp("\\p{Script=Han}", "u").test(e)) {
    if (new RegExp("\\p{Script=Han}", "u").test(t.code)) {
      return t.id;
    } else {
      return t.code;
    }
  } else {
    return e;
  }
};
const formatNullableNumber = t => t.value === null ? "--" : t.value.toLocaleString(toLocaleTag(), {
  maximumFractionDigits: 12
});
const formatLargeMarketValue = t => {
  if (t.value === null) {
    return "--";
  }
  const e = Math.abs(t.value);
  if (e > 0 && e < 0.0001) {
    return t.value.toExponential(2);
  } else if (e >= 10000) {
    return t.value.toLocaleString(toLocaleTag(), {
      notation: "compact",
      maximumSignificantDigits: 5
    });
  } else {
    return t.value.toLocaleString(toLocaleTag(), {
      maximumFractionDigits: isFearGreedIndexId(t) ? 0 : 4,
      maximumSignificantDigits: 6
    });
  }
};
const formatChangePercentText = t => t.changePercent === null ? "--" : `${t.changePercent >= 0 ? "+" : ""}${t.changePercent.toFixed(2)}%`;
const formatDateTimeLocale = t => t ? new Date(t).toLocaleString(toLocaleTag(), {
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false
}) : localizeText("暂无数据", "No data");
const describeRefreshIntervalName = t => {
  const e = {
    60000: ["每分钟", "Every minute"],
    3600000: ["每时", "Hourly"],
    86400000: ["每日", "Daily"],
    604800000: ["每周", "Weekly"]
  }[t.intervalMs];
  if (e) {
    return localizeText(e[0], e[1]);
  } else {
    return "";
  }
};
const formatDataSourceTimestamp = t => t.updatedAt ? `${localizeText("数据时间", "Data time")} ${formatDateTimeLocale(t.updatedAt)}` : `${localizeText("获取时间", "Fetched")} ${formatDateTimeLocale(t.fetchedAt ?? null)}`;
const getDayChangeFootnoteText = () => localizeText("涨跌幅为24小时口径。", "Changes cover 24 hours.");
const MAX_WATCHLIST_GROUP_NAME_LENGTH = 5;
const DEFAULT_FAVORITE_SYMBOLS = ["BTC", "ETH", "ZEC", "BNB", "SNDK", "MU", "SKHYNIX", "XAU"].map(t => ({
  id: `BINANCE:FUTURES:${t}USDT`,
  provider: "binance",
  symbol: `${t}USDT`,
  baseAsset: t,
  quoteAsset: "USDT",
  displaySymbol: `${t}/USDT`,
  description: `${t}/USDT 币安永续合约`,
  venue: "币安",
  assetClass: t === "XAU" ? "commodity" : ["SNDK", "MU", "SKHYNIX"].includes(t) ? "stock" : "crypto",
  marketType: "perpetual",
  tag: "永续"
}));
const PUBLIC_MARKET_PROVIDERS = new Set(["gate", "bybit", "okx", "yahoo", "eastmoney", "fred"]);
const MARKET_FILTER_COUNTRIES = ["all", "US", "CN", "HK", "KR", "JP", "DE", "NL", "FR", "CH", "GB", "EU", "GLOBAL"];
const MARKET_FILTER_SOURCES = ["all", "binance", "gate", "bybit", "okx", "yahoo", "eastmoney", "fred"];
const MARKET_FILTER_TYPES = ["all", "spot", "swap", "stock", "etf", "index", "futures", "forex", "bond", "economic", "reit"];
const MARKET_FILTER_EXCHANGES = ["all", "Binance", "Gate", "Bybit", "OKX", "NASDAQ", "NYSE", "NYSEArca", "AMEX", "CBOE", "OTC", "TXSE", "SSE", "SZSE", "BSE", "HKEX", "KRX", "KOSDAQ", "TSE", "XETRA", "Euronext", "LSE", "SIX", "CME", "COMEX", "NYMEX", "CBOT", "ICE", "FRED", "GLOBAL"];
const PUBLIC_MARKETS = (() => {
  const rows = [];
  const add = (provider, symbol, display, name, options = {}) => rows.push({
    id: `${provider.toUpperCase()}:${symbol}`,
    provider,
    symbol,
    baseAsset: options.baseAsset || display,
    quoteAsset: options.quoteAsset || "",
    displaySymbol: display,
    description: name,
    venue: options.exchange || options.venue || provider,
    exchange: options.exchange || options.venue || provider,
    country: options.country || "GLOBAL",
    source: provider,
    assetClass: options.assetClass || "stock",
    type: options.type || "stock",
    tag: options.tag || "",
    currency: options.currency || "",
    marketType: "global",
    markPrice: 0,
    changePercent: 0,
    volume24h: 0,
    quoteAvailable: false
  });
  const crypto = (provider, symbol, base, quote, exchange) => add(provider, symbol, `${base}/${quote}`, `${base}/${quote} ${exchange} 现货`, {
    baseAsset: base,
    quoteAsset: quote,
    assetClass: "crypto",
    type: "spot",
    tag: "现货",
    exchange,
    country: "GLOBAL",
    currency: quote
  });
  const stock = (provider, symbol, display, name, country, exchange, tag = "股票", assetClass = "stock", type = "stock", currency = "") => add(provider, symbol, display, name, {
    country,
    exchange,
    tag,
    assetClass,
    type,
    currency
  });
  const etf = (provider, symbol, display, name, country, exchange, currency = "") => stock(provider, symbol, display, name, country, exchange, "ETF", "etf", "etf", currency);
  const index = (provider, symbol, display, name, country, exchange, currency = "") => add(provider, symbol, display, name, {
    country,
    exchange,
    tag: "指数",
    assetClass: "index",
    type: "index",
    currency
  });
  const future = (provider, symbol, display, name, country, exchange, currency = "USD") => add(provider, symbol, display, name, {
    country,
    exchange,
    tag: "期货",
    assetClass: "futures",
    type: "futures",
    currency
  });
  const fx = (provider, symbol, display, name) => add(provider, symbol, display, name, {
    country: "GLOBAL",
    exchange: "GLOBAL",
    tag: "外汇",
    assetClass: "forex",
    type: "forex",
    currency: "USD"
  });
  const fred = (symbol, display, name, country, type, tag) => add("fred", symbol, display, name, {
    country,
    exchange: "FRED",
    tag,
    assetClass: type === "bond" ? "bond" : "economy",
    type,
    currency: ""
  });
  for (const [symbol, base, quote] of [["BTC_USDT", "BTC", "USDT"], ["ETH_USDT", "ETH", "USDT"], ["SOL_USDT", "SOL", "USDT"], ["BNB_USDT", "BNB", "USDT"], ["XRP_USDT", "XRP", "USDT"], ["DOGE_USDT", "DOGE", "USDT"], ["ADA_USDT", "ADA", "USDT"], ["AVAX_USDT", "AVAX", "USDT"]]) {
    crypto("gate", symbol, base, quote, "Gate");
  }
  for (const [symbol, base] of [["BTCUSDT", "BTC"], ["ETHUSDT", "ETH"], ["SOLUSDT", "SOL"], ["XRPUSDT", "XRP"], ["DOGEUSDT", "DOGE"], ["TONUSDT", "TON"]]) {
    crypto("bybit", symbol, base, "USDT", "Bybit");
  }
  for (const [symbol, base] of [["BTC-USDT", "BTC"], ["ETH-USDT", "ETH"], ["SOL-USDT", "SOL"], ["XRP-USDT", "XRP"], ["DOGE-USDT", "DOGE"], ["TON-USDT", "TON"]]) {
    crypto("okx", symbol, base, "USDT", "OKX");
  }
  for (const [symbol, display, name, exchange] of [["AAPL", "AAPL", "苹果", "NASDAQ"], ["MSFT", "MSFT", "微软", "NASDAQ"], ["NVDA", "NVDA", "英伟达", "NASDAQ"], ["TSLA", "TSLA", "特斯拉", "NASDAQ"], ["AMZN", "AMZN", "亚马逊", "NASDAQ"], ["GOOGL", "GOOGL", "谷歌", "NASDAQ"], ["META", "META", "Meta", "NASDAQ"], ["AVGO", "AVGO", "博通", "NASDAQ"], ["INTC", "INTC", "英特尔", "NASDAQ"], ["AMD", "AMD", "AMD", "NASDAQ"], ["MU", "MU", "美光内存", "NASDAQ"], ["TSM", "TSM", "台积电", "NYSE"]]) {
    stock("yahoo", symbol, display, `${name} ${symbol}`, "US", exchange, "股票", "stock", "stock", "USD");
  }
  for (const [symbol, display, name, exchange] of [["PLD", "PLD", "安博", "NYSE"], ["AMT", "AMT", "美国电塔", "NYSE"], ["EQIX", "EQIX", "Equinix", "NASDAQ"], ["O", "O", "Realty Income", "NYSE"], ["SPG", "SPG", "西蒙地产", "NYSE"], ["VICI", "VICI", "VICI Properties", "NYSE"], ["WELL", "WELL", "Welltower", "NYSE"], ["DLR", "DLR", "Digital Realty", "NYSE"]]) {
    stock("yahoo", symbol, display, `${name} ${symbol}`, "US", exchange, "REIT", "stock", "reit", "USD");
  }
  for (const [symbol, display, name, exchange] of [["SPY", "SPY", "SPDR S&P 500 ETF", "NYSEArca"], ["QQQ", "QQQ", "Invesco QQQ", "NASDAQ"], ["SMH", "SMH", "VanEck Semiconductor ETF", "NASDAQ"], ["SOXX", "SOXX", "iShares Semiconductor ETF", "NASDAQ"], ["SOXL", "SOXL", "Direxion Semiconductor Bull 3X", "NYSEArca"], ["SOXS", "SOXS", "Direxion Semiconductor Bear 3X", "NYSEArca"], ["TQQQ", "TQQQ", "ProShares UltraPro QQQ", "NASDAQ"], ["IWM", "IWM", "iShares Russell 2000 ETF", "NYSEArca"], ["GLD", "GLD", "SPDR Gold Shares", "NYSEArca"], ["TLT", "TLT", "iShares 20+ Year Treasury Bond ETF", "NASDAQ"], ["DRAM", "DRAM", "Roundhill Memory ETF", "CBOE"]]) {
    etf("yahoo", symbol, display, `${name} ${symbol}`, "US", exchange, "USD");
  }
  for (const [symbol, display, name, exchange] of [["600519.SH", "贵州茅台 600519", "贵州茅台", "SSE"], ["601318.SH", "中国平安 601318", "中国平安", "SSE"], ["600036.SH", "招商银行 600036", "招商银行", "SSE"], ["000001.SZ", "平安银行 000001", "平安银行", "SZSE"], ["000858.SZ", "五粮液 000858", "五粮液", "SZSE"], ["002594.SZ", "比亚迪 002594", "比亚迪", "SZSE"], ["300750.SZ", "宁德时代 300750", "宁德时代", "SZSE"], ["688981.SH", "中芯国际 688981", "中芯国际", "SSE"]]) {
    stock("eastmoney", symbol, display, name, "CN", exchange, "A股", "a-share", "stock", "CNY");
  }
  for (const [symbol, display, name, exchange] of [["510300.SH", "沪深300ETF 510300", "华泰柏瑞沪深300ETF", "SSE"], ["510500.SH", "中证500ETF 510500", "南方中证500ETF", "SSE"], ["588000.SH", "科创50ETF 588000", "华夏科创50ETF", "SSE"], ["159915.SZ", "创业板ETF 159915", "易方达创业板ETF", "SZSE"], ["512880.SH", "证券ETF 512880", "国泰中证全指证券公司ETF", "SSE"]]) {
    etf("eastmoney", symbol, display, `${name} ${symbol}`, "CN", exchange, "CNY");
  }
  for (const [symbol, display, name, exchange] of [["000001.SH", "上证指数", "上证综合指数", "SSE"], ["399001.SZ", "深证成指", "深证成份指数", "SZSE"], ["399006.SZ", "创业板指", "创业板指数", "SZSE"], ["000300.SH", "沪深300", "沪深300指数", "SSE"], ["000688.SH", "科创50", "上证科创板50成份指数", "SSE"]]) {
    index("eastmoney", symbol, display, name, "CN", exchange, "CNY");
  }
  add("eastmoney", "020812.SH", "26贴债31 020812", "26贴债31", {
    country: "CN",
    exchange: "SSE",
    tag: "国债",
    assetClass: "bond",
    type: "bond",
    currency: "CNY"
  });
  for (const [symbol, display, name, exchange] of [["0700.HK", "腾讯控股 0700", "腾讯控股", "HKEX"], ["9988.HK", "阿里巴巴 9988", "阿里巴巴", "HKEX"], ["3690.HK", "美团 3690", "美团", "HKEX"], ["1810.HK", "小米集团 1810", "小米集团", "HKEX"], ["2318.HK", "中国平安 2318", "中国平安", "HKEX"], ["1299.HK", "友邦保险 1299", "友邦保险", "HKEX"], ["0005.HK", "汇丰控股 0005", "汇丰控股", "HKEX"], ["0388.HK", "香港交易所 0388", "香港交易所", "HKEX"], ["9618.HK", "京东集团 9618", "京东集团", "HKEX"], ["1211.HK", "比亚迪股份 1211", "比亚迪股份", "HKEX"]]) {
    stock("yahoo", symbol, display, name, "HK", exchange, "港股", "stock", "stock", "HKD");
  }
  etf("yahoo", "2800.HK", "盈富基金 2800", "盈富基金 2800", "HK", "HKEX", "HKD");
  stock("yahoo", "0823.HK", "领展房产基金 0823", "领展房产基金", "HK", "HKEX", "REIT", "stock", "reit", "HKD");
  stock("yahoo", "0778.HK", "置富产业信托 0778", "置富产业信托", "HK", "HKEX", "REIT", "stock", "reit", "HKD");
  for (const [symbol, display, name, exchange] of [["005930.KS", "三星电子 005930", "三星电子", "KRX"], ["000660.KS", "SK海力士 000660", "SK海力士", "KRX"], ["373220.KS", "LG新能源 373220", "LG新能源", "KRX"], ["207940.KS", "三星生物 207940", "三星生物", "KRX"], ["005380.KS", "现代汽车 005380", "现代汽车", "KRX"], ["035420.KS", "NAVER 035420", "NAVER", "KRX"], ["051910.KS", "LG化学 051910", "LG化学", "KRX"], ["068270.KS", "赛尔群 068270", "赛尔群", "KRX"]]) {
    stock("yahoo", symbol, display, name, "KR", exchange, "韩股", "stock", "stock", "KRW");
  }
  etf("yahoo", "069500.KS", "KODEX 200 069500", "KODEX 200", "KR", "KRX", "KRW");
  for (const [symbol, display, name, exchange] of [["7203.T", "丰田汽车 7203", "丰田汽车", "TSE"], ["6758.T", "索尼 6758", "索尼", "TSE"], ["9984.T", "软银集团 9984", "软银集团", "TSE"], ["8306.T", "三菱UFJ 8306", "三菱UFJ金融", "TSE"], ["6861.T", "基恩士 6861", "基恩士", "TSE"], ["9432.T", "NTT 9432", "NTT", "TSE"], ["7974.T", "任天堂 7974", "任天堂", "TSE"], ["8035.T", "东京电子 8035", "东京电子", "TSE"]]) {
    stock("yahoo", symbol, display, name, "JP", exchange, "日股", "stock", "stock", "JPY");
  }
  etf("yahoo", "1306.T", "TOPIX ETF 1306", "TOPIX ETF", "JP", "TSE", "JPY");
  for (const [symbol, display, name, country, exchange] of [["SAP.DE", "SAP SAP", "SAP", "DE", "XETRA"], ["SIE.DE", "Siemens SIE", "西门子", "DE", "XETRA"], ["ASML.AS", "ASML ASML", "阿斯麦", "NL", "Euronext"], ["MC.PA", "LVMH MC", "路威酩轩", "FR", "Euronext"], ["NESN.SW", "Nestle NESN", "雀巢", "CH", "SIX"], ["SHEL.L", "Shell SHEL", "壳牌", "GB", "LSE"], ["AZN.L", "AstraZeneca AZN", "阿斯利康", "GB", "LSE"]]) {
    stock("yahoo", symbol, display, name, country, exchange, "欧股", "stock", "stock", "EUR");
  }
  for (const [symbol, display, name, country, exchange] of [["^GSPC", "SPX", "标普500指数 标普 SPX", "US", "NASDAQ"], ["^IXIC", "IXIC", "纳斯达克综合指数 纳指 IXIC", "US", "NASDAQ"], ["^DJI", "DJI", "道琼斯工业指数 道指 DJI", "US", "NYSE"], ["^RUT", "RUT", "罗素2000指数 罗素 RUT", "US", "NYSE"], ["^VIX", "VIX", "恐慌指数 VIX", "US", "CBOE"], ["^N225", "N225", "日经225指数 日经 日指 N225", "JP", "TSE"], ["^HSI", "HSI", "恒生指数 恒指 HSI", "HK", "HKEX"], ["^KS11", "KOSPI", "韩国综合指数 韩指 KOSPI", "KR", "KRX"], ["^STOXX50E", "SX5E", "欧洲斯托克50指数 欧指 SX5E", "EU", "Euronext"], ["^FTSE", "FTSE", "英国富时100指数 富时 FTSE", "GB", "LSE"], ["^GDAXI", "DAX", "德国DAX指数 德指 DAX", "DE", "XETRA"], ["DX-Y.NYB", "DXY", "美元指数 美指 DXY", "GLOBAL", "GLOBAL"], ["^NDX", "NDX", "纳斯达克100指数 纳指100 NDX", "US", "NASDAQ"], ["^SOX", "SOX", "费城半导体指数 半导体 SOX", "US", "NASDAQ"], ["^SP400", "SP400", "标普中盘400指数 SP400", "US", "NYSE"], ["^SP600", "SP600", "标普小盘600指数 SP600", "US", "NYSE"], ["^TNX", "TNX", "10年期美债收益率 TNX", "US", "CBOE"], ["^TYX", "TYX", "30年期美债收益率 TYX", "US", "CBOE"], ["^FVX", "FVX", "5年期美债收益率 FVX", "US", "CBOE"], ["^IRX", "IRX", "13周美债收益率 IRX", "US", "CBOE"], ["^MOVE", "MOVE", "美债波动率指数 MOVE", "US", "CBOE"]]) {
    index("yahoo", symbol, display, name, country, exchange, "USD");
  }
  for (const [symbol, display, name, country, exchange] of [["ES=F", "ES", "E-mini 标普500期货", "US", "CME"], ["NQ=F", "NQ", "E-mini 纳斯达克100期货", "US", "CME"], ["YM=F", "YM", "E-mini 道琼斯期货", "US", "CBOT"], ["RTY=F", "RTY", "E-mini 罗素2000期货", "US", "CME"], ["EMD=F", "EMD", "E-mini 标普中盘400期货", "US", "CME"], ["NKD=F", "NKD", "日经225美元期货", "US", "CME"], ["MES=F", "MES", "微型标普500期货", "US", "CME"], ["MNQ=F", "MNQ", "微型纳斯达克100期货", "US", "CME"], ["M2K=F", "M2K", "微型罗素2000期货", "US", "CME"], ["MYM=F", "MYM", "微型道琼斯期货", "US", "CBOT"], ["GC=F", "GC", "黄金期货", "US", "COMEX"], ["SI=F", "SI", "白银期货", "US", "COMEX"], ["HG=F", "HG", "铜期货", "US", "COMEX"], ["PL=F", "PL", "铂金期货", "US", "COMEX"], ["PA=F", "PA", "钯金期货", "US", "COMEX"], ["MGC=F", "MGC", "微型黄金期货", "US", "COMEX"], ["SIL=F", "SIL", "微型白银期货", "US", "COMEX"], ["CL=F", "CL", "WTI原油期货", "US", "NYMEX"], ["BZ=F", "BZ", "布伦特原油期货", "US", "NYMEX"], ["NG=F", "NG", "天然气期货", "US", "NYMEX"], ["RB=F", "RB", "RBOB汽油期货", "US", "NYMEX"], ["HO=F", "HO", "取暖油期货", "US", "NYMEX"], ["MCL=F", "MCL", "微型WTI原油期货", "US", "NYMEX"], ["MNG=F", "MNG", "微型天然气期货", "US", "NYMEX"], ["ZC=F", "ZC", "玉米期货", "US", "CBOT"], ["ZS=F", "ZS", "大豆期货", "US", "CBOT"], ["ZW=F", "ZW", "小麦期货", "US", "CBOT"], ["ZM=F", "ZM", "豆粕期货", "US", "CBOT"], ["ZL=F", "ZL", "豆油期货", "US", "CBOT"], ["KE=F", "KE", "堪萨斯小麦期货", "US", "CBOT"], ["LE=F", "LE", "活牛期货", "US", "CME"], ["HE=F", "HE", "瘦肉猪期货", "US", "CME"], ["KC=F", "KC", "咖啡期货", "US", "ICE"], ["SB=F", "SB", "原糖期货", "US", "ICE"], ["CT=F", "CT", "棉花期货", "US", "ICE"], ["CC=F", "CC", "可可期货", "US", "ICE"], ["OJ=F", "OJ", "橙汁期货", "US", "ICE"], ["ZN=F", "ZN", "10年期美债期货", "US", "CBOT"], ["ZF=F", "ZF", "5年期美债期货", "US", "CBOT"], ["ZT=F", "ZT", "2年期美债期货", "US", "CBOT"], ["ZB=F", "ZB", "30年期美债期货", "US", "CBOT"], ["UB=F", "UB", "超长期美债期货", "US", "CBOT"], ["ZQ=F", "ZQ", "30天联邦基金利率期货", "US", "CBOT"], ["6E=F", "6E", "欧元期货", "US", "CME"], ["6J=F", "6J", "日元期货", "US", "CME"], ["6B=F", "6B", "英镑期货", "US", "CME"], ["6A=F", "6A", "澳元期货", "US", "CME"], ["6C=F", "6C", "加元期货", "US", "CME"], ["6S=F", "6S", "瑞郎期货", "US", "CME"], ["6N=F", "6N", "纽元期货", "US", "CME"], ["6M=F", "6M", "墨西哥比索期货", "US", "CME"]]) {
    future("yahoo", symbol, display, name, country, exchange, "USD");
  }
  for (const [symbol, display, name] of [["EURUSD=X", "EUR/USD", "欧元/美元"], ["USDJPY=X", "USD/JPY", "美元/日元"], ["GBPUSD=X", "GBP/USD", "英镑/美元"], ["AUDUSD=X", "AUD/USD", "澳元/美元"], ["USDCAD=X", "USD/CAD", "美元/加元"], ["USDCHF=X", "USD/CHF", "美元/瑞郎"], ["NZDUSD=X", "NZD/USD", "纽元/美元"], ["EURGBP=X", "EUR/GBP", "欧元/英镑"], ["EURJPY=X", "EUR/JPY", "欧元/日元"], ["GBPJPY=X", "GBP/JPY", "英镑/日元"], ["EURCHF=X", "EUR/CHF", "欧元/瑞郎"], ["EURAUD=X", "EUR/AUD", "欧元/澳元"], ["EURCAD=X", "EUR/CAD", "欧元/加元"], ["EURNZD=X", "EUR/NZD", "欧元/纽元"], ["GBPCHF=X", "GBP/CHF", "英镑/瑞郎"], ["GBPAUD=X", "GBP/AUD", "英镑/澳元"], ["GBPCAD=X", "GBP/CAD", "英镑/加元"], ["GBPNZD=X", "GBP/NZD", "英镑/纽元"], ["AUDJPY=X", "AUD/JPY", "澳元/日元"], ["AUDCAD=X", "AUD/CAD", "澳元/加元"], ["AUDCHF=X", "AUD/CHF", "澳元/瑞郎"], ["AUDNZD=X", "AUD/NZD", "澳元/纽元"], ["CADJPY=X", "CAD/JPY", "加元/日元"], ["CADCHF=X", "CAD/CHF", "加元/瑞郎"], ["NZDJPY=X", "NZD/JPY", "纽元/日元"], ["NZDCHF=X", "NZD/CHF", "纽元/瑞郎"], ["NZDCAD=X", "NZD/CAD", "纽元/加元"], ["CHFJPY=X", "CHF/JPY", "瑞郎/日元"], ["USDCNH=X", "USD/CNH", "美元/离岸人民币"], ["USDHKD=X", "USD/HKD", "美元/港币"], ["USDSGD=X", "USD/SGD", "美元/新加坡元"], ["USDINR=X", "USD/INR", "美元/印度卢比"], ["USDKRW=X", "USD/KRW", "美元/韩元"], ["USDTWD=X", "USD/TWD", "美元/台币"], ["USDMXN=X", "USD/MXN", "美元/墨西哥比索"], ["USDZAR=X", "USD/ZAR", "美元/南非兰特"], ["USDTRY=X", "USD/TRY", "美元/土耳其里拉"], ["USDBRL=X", "USD/BRL", "美元/巴西雷亚尔"], ["USDPLN=X", "USD/PLN", "美元/波兰兹罗提"], ["USDSEK=X", "USD/SEK", "美元/瑞典克朗"], ["USDNOK=X", "USD/NOK", "美元/挪威克朗"], ["USDDKK=X", "USD/DKK", "美元/丹麦克朗"], ["USDILS=X", "USD/ILS", "美元/以色列谢克尔"], ["USDCLP=X", "USD/CLP", "美元/智利比索"], ["USDCOP=X", "USD/COP", "美元/哥伦比亚比索"]]) {
    fx("yahoo", symbol, display, name);
  }
  for (const [symbol, display, name, exchange] of [["TLT", "TLT", "iShares 20+年国债ETF", "NASDAQ"], ["IEF", "IEF", "iShares 7-10年国债ETF", "NASDAQ"], ["SHY", "SHY", "iShares 1-3年国债ETF", "NASDAQ"], ["LQD", "LQD", "iShares 投资级公司债ETF", "NYSEArca"], ["HYG", "HYG", "iShares 高收益公司债ETF", "NYSEArca"], ["JNK", "JNK", "SPDR 高收益债ETF", "NYSEArca"], ["EMB", "EMB", "iShares 新兴市场债ETF", "NYSEArca"], ["BND", "BND", "Vanguard 全债ETF", "NASDAQ"], ["AGG", "AGG", "iShares 核心债券ETF", "NYSEArca"], ["TIP", "TIP", "iShares 抗通胀债ETF", "NYSEArca"], ["GOVT", "GOVT", "iShares 美国国债ETF", "NASDAQ"], ["MUB", "MUB", "iShares 市政债ETF", "NYSEArca"], ["VCIT", "VCIT", "Vanguard 中期公司债ETF", "NASDAQ"], ["VCSH", "VCSH", "Vanguard 短期公司债ETF", "NASDAQ"], ["IGIB", "IGIB", "iShares 中期投资级债ETF", "NASDAQ"], ["SJNK", "SJNK", "SPDR 短期高收益债ETF", "NYSEArca"], ["USHY", "USHY", "iShares 美元高收益债ETF", "NYSEArca"], ["BIL", "BIL", "SPDR 1-3月国库券ETF", "NYSEArca"], ["SHV", "SHV", "iShares 短期国债ETF", "NASDAQ"], ["FLOT", "FLOT", "iShares 浮动利率债ETF", "NYSEArca"]]) {
    add("yahoo", symbol, display, name, {
      country: "US",
      exchange,
      tag: "债券",
      assetClass: "bond",
      type: "bond",
      currency: "USD"
    });
  }
  for (const [symbol, display, name] of [["DGS1MO", "US 1M", "美国1个月国债收益率"], ["DGS3MO", "US 3M", "美国3个月国债收益率"], ["DGS6MO", "US 6M", "美国6个月国债收益率"], ["DGS1", "US 1Y", "美国1年国债收益率"], ["DGS2", "US 2Y", "美国2年国债收益率"], ["DGS3", "US 3Y", "美国3年国债收益率"], ["DGS5", "US 5Y", "美国5年国债收益率"], ["DGS7", "US 7Y", "美国7年国债收益率"], ["DGS10", "US 10Y", "美国10年国债收益率"], ["DGS20", "US 20Y", "美国20年国债收益率"], ["DGS30", "US 30Y", "美国30年国债收益率"], ["IRLTLT01CNM156N", "CN 10Y", "中国10年期国债收益率"], ["IRLTLT01JPM156N", "JP 10Y", "日本10年期国债收益率"], ["IRLTLT01DEM156N", "DE 10Y", "德国10年期国债收益率"]]) {
    fred(symbol, display, name, symbol.startsWith("IRLTLT01CN") ? "CN" : symbol.startsWith("IRLTLT01JP") ? "JP" : symbol.startsWith("IRLTLT01DE") ? "DE" : "US", "bond", "收益率");
  }
  for (const [symbol, display, name] of [["T10YIE", "T10YIE", "10年期通胀预期"], ["DFII10", "DFII10", "10年期实际收益率"], ["SOFR", "SOFR", "担保隔夜融资利率"], ["IORB", "IORB", "准备金余额利率"], ["NFCI", "NFCI", "芝加哥联储金融条件指数"], ["WALCL", "WALCL", "美联储总资产"], ["BAMLH0A0HYM2", "HY OAS", "美国高收益债期权调整利差"], ["BAMLH0A3HYC", "CCC OAS", "美国CCC高收益债利差"], ["T10Y2Y", "10Y-2Y", "10年-2年美债利差"], ["DFF", "DFF", "联邦基金有效利率"]]) {
    fred(symbol, display, name, "US", "economic", "经济");
  }
  for (const [symbol, display, name] of [["CPIAUCSL", "CPI", "美国消费者物价指数"], ["CPILFESL", "Core CPI", "美国核心消费者物价指数"], ["PCEPI", "PCE", "美国PCE物价指数"], ["PCEPILFE", "Core PCE", "美国核心PCE物价指数"], ["PPIFIS", "PPI", "美国生产者物价指数"], ["CPIENGSL", "CPI Energy", "美国能源CPI"], ["CUSR0000SAH1", "CPI Shelter", "美国住房CPI"], ["UNRATE", "UNRATE", "美国失业率"], ["U6RATE", "U6", "美国U6失业率"], ["PAYEMS", "NFP", "美国非农就业人数"], ["ICSA", "Initial Claims", "美国初请失业金人数"], ["CCSA", "Continuing Claims", "美国续请失业金人数"], ["JTSJOL", "JOLTS", "美国职位空缺"], ["CIVPART", "Participation", "美国劳动参与率"], ["AWHMAN", "Avg Weekly Hours", "美国制造业平均周工时"], ["GDP", "GDP", "美国名义GDP"], ["GDPC1", "Real GDP", "美国实际GDP"], ["GDPPOT", "Potential GDP", "美国潜在GDP"], ["A191RL1Q225SBEA", "GDP Growth", "美国实际GDP环比折年率"], ["M1SL", "M1", "美国M1货币供应"], ["M2SL", "M2", "美国M2货币供应"], ["RRPONTSYD", "ON RRP", "美联储隔夜逆回购"], ["TOTBKCR", "Bank Credit", "美国银行信贷总额"], ["HOUST", "Housing Starts", "美国新屋开工"], ["CSUSHPINSA", "Case-Shiller", "标普Case-Shiller房价指数"], ["MSPUS", "Median Home Price", "美国房价中位数"], ["MORTGAGE30US", "30Y Mortgage", "美国30年固定房贷利率"], ["UMCSENT", "Consumer Sentiment", "密歇根消费者信心指数"], ["VIXCLS", "VIX", "CBOE波动率指数"], ["DTWEXBGS", "Broad Dollar", "美元广义贸易加权指数"], ["DCOILWTICO", "WTI Spot", "WTI原油现货价格"], ["GASREGW", "Gasoline", "美国常规汽油零售价"], ["GOLDAMGBD228NLBM", "Gold AM", "伦敦金定盘价"], ["BOPGSTB", "Trade Balance", "美国商品贸易差额"], ["IMPGS", "Imports", "美国商品进口"], ["EXPGS", "Exports", "美国商品出口"], ["FYFSD", "Federal Surplus", "美国联邦财政收支"], ["GFDEBTN", "Federal Debt", "美国联邦债务总额"], ["USREC", "Recession", "美国经济衰退指标"], ["INDPRO", "Industrial Production", "美国工业生产指数"], ["RSAFS", "Retail Sales", "美国零售销售"], ["DGORDER", "Durable Goods", "美国耐用品订单"]]) {
    fred(symbol, display, name, "US", "economic", "经济");
  }
  return rows;
})();
function marketFilterSelect(key, label, values) {
  return `<label class="trading-market-filter"><span>${label}</span><select data-market-filter="${key}">${values.map(v => `<option value="${v}">${v === "all" ? "全部" : v}</option>`).join("")}</select></label>`;
}
const DEFAULT_WATCHLIST_GROUPS = [{
  id: "watchlist",
  name: "自选"
}, {
  id: "tradfi",
  name: "传统金融"
}, {
  id: "indices",
  name: "指数"
}];
function getWatchlistStorageKey() {
  return "Velune.watchlists.v1";
}
const WATCHLIST_STORAGE_LEGACY_KEY = "Velune.trading-market.watchlists.v1";
function validateWatchlistGroupName(t, e) {
  const n = t.trim();
  if (n) {
    if (Array.from(n).length > MAX_WATCHLIST_GROUP_NAME_LENGTH) {
      return "分组名称最多5个字";
    } else if (/[\r\n\u0000-\u001f]/u.test(n)) {
      return "分组名称不能包含换行或控制字符";
    } else if (e.some(i => i.name.toLowerCase() === n.toLowerCase())) {
      return "分组名称已存在";
    } else {
      return "";
    }
  } else {
    return "请输入分组名称";
  }
}
class WatchlistStore {
  groups = DEFAULT_WATCHLIST_GROUPS.map(e => ({
    ...e,
    markets: []
  }));
  activeGroupId = "watchlist";
  expanded = true;
  key;
  storage;
  normalizeRecords;
  constructor(e, n, i) {
    this.storage = e;
    this.key = getWatchlistStorageKey(n);
    this.normalizeRecords = i;
    try {
      let raw = e.getItem(this.key);
      if (raw === null) {
        const legacyRaw = e.getItem(WATCHLIST_STORAGE_LEGACY_KEY);
        if (legacyRaw !== null) {
          raw = legacyRaw;
          try {
            e.setItem(this.key, legacyRaw);
          } catch {}
        }
      }
      const r = JSON.parse(raw || "null");
      if (!r || r.version !== 1 || !Array.isArray(r.groups)) {
        return;
      }
      for (const a of r.groups) {
        if (!a || typeof a.id != "string" || typeof a.name != "string") {
          continue;
        }
        const o = this.groups.find(s => s.id === a.id);
        if (o) {
          if (o.id === "watchlist") {
            o.markets = i(a.markets);
          }
        } else if (a.id === "contracts" || a.id === "spot") {
          const s = i(a.markets);
          if (s.length) {
            let c = `custom-legacy-${a.id}`;
            while (this.groups.some(h => h.id === c) || r.groups.some(h => h?.id === c)) {
              c += "-migrated";
            }
            let d = a.id === "contracts" ? "原合约" : "原现货";
            let u = 1;
            while (this.groups.some(h => h.name === d) || r.groups.some(h => typeof h?.id == "string" && h.id.startsWith("custom-") && h.name === d)) {
              d = `${a.id === "contracts" ? "原合约" : "原现货"}${u++}`;
            }
            this.groups.push({
              id: c,
              name: d,
              markets: s
            });
            if (r.activeGroupId === a.id) {
              this.activeGroupId = c;
            }
          }
        } else if (a.id.startsWith("custom-") && !this.groups.some(s => s.id === a.id) && !validateWatchlistGroupName(a.name, [])) {
          let s = a.name.trim();
          const c = s;
          let d = 1;
          while (validateWatchlistGroupName(s, this.groups)) {
            const u = String(d++);
            s = `${Array.from(c).slice(0, MAX_WATCHLIST_GROUP_NAME_LENGTH - u.length).join("")}${u}`;
          }
          this.groups.push({
            id: a.id,
            name: s,
            markets: i(a.markets)
          });
        }
      }
      if (this.groups.some(a => a.id === r.activeGroupId)) {
        this.activeGroupId = r.activeGroupId;
      }
      this.expanded = r.expanded !== false;
    } catch {}
  }
  get activeGroup() {
    return this.groups.find(e => e.id === this.activeGroupId) || this.groups[0];
  }
  get fixedGroup() {
    return this.activeGroupId === "tradfi" || this.activeGroupId === "indices";
  }
  updateTradFiMarkets(e) {
    this.groups.find(n => n.id === "tradfi").markets = e.filter(n => n.provider === "binance" && n.marketType === "perpetual" && n.assetClass !== "crypto");
  }
  save() {
    try {
      this.storage.setItem(this.key, JSON.stringify({
        version: 1,
        groups: this.groups.map(e => e.id === "tradfi" || e.id === "indices" ? {
          ...e,
          markets: []
        } : e),
        activeGroupId: this.activeGroupId,
        expanded: this.expanded
      }));
    } catch {}
  }
  selectGroup(e) {
    if (this.groups.some(n => n.id === e)) {
      this.activeGroupId = e;
      this.save();
      return true;
    } else {
      return false;
    }
  }
  addGroup(e) {
    const n = validateWatchlistGroupName(e, this.groups);
    if (n) {
      return {
        error: n
      };
    }
    const i = {
      id: `custom-${crypto.randomUUID()}`,
      name: e.trim(),
      markets: []
    };
    this.groups.push(i);
    this.activeGroupId = i.id;
    this.save();
    return {
      group: i,
      error: ""
    };
  }
  has(e) {
    return this.activeGroup.markets.some(n => n.id === e);
  }
  removeGroup(e) {
    if (!e.startsWith("custom-") || !this.groups.some(n => n.id === e)) {
      return false;
    } else {
      this.groups = this.groups.filter(n => n.id !== e);
      if (this.activeGroupId === e) {
        this.activeGroupId = "watchlist";
      }
      this.save();
      return true;
    }
  }
  addMarkets(e) {
    if (this.fixedGroup) {
      return;
    }
    const n = new Set(this.activeGroup.markets.map(i => i.id));
    for (const i of this.normalizeRecords(e)) {
      if (!n.has(i.id)) {
        this.activeGroup.markets.push(i);
        n.add(i.id);
      }
    }
    this.save();
  }
  setMembership(e, n) {
    if (this.fixedGroup) {
      return;
    }
    const i = this.activeGroup;
    if (n) {
      const r = this.normalizeRecords([e])[0];
      if (!r || this.has(r.id)) {
        return;
      }
      i.markets.push(r);
    } else {
      i.markets = i.markets.filter(r => r.id !== e.id);
    }
    this.save();
  }
  replaceGroupMarkets(e, n) {
    const i = this.groups.find(o => o.id === e);
    if (!i || i.id === "tradfi" || i.id === "indices") {
      return false;
    }
    const r = this.normalizeRecords(n);
    const a = JSON.stringify(i.markets) !== JSON.stringify(r);
    if (a) {
      i.markets = r;
      this.save();
    }
    return a;
  }
  move(e, n, i) {
    if (this.fixedGroup) {
      return false;
    }
    const r = this.activeGroup.markets;
    const a = r.find(c => c.id === e);
    if (!a || e === n || !r.some(c => c.id === n)) {
      return false;
    }
    const o = r.filter(c => c.id !== e);
    const s = o.findIndex(c => c.id === n);
    o.splice(s + Number(i), 0, a);
    this.activeGroup.markets = o;
    this.save();
    return true;
  }
  reorder(e) {
    if (this.fixedGroup) {
      return;
    }
    const n = new Map(this.activeGroup.markets.map(a => [a.id, a]));
    const i = [...new Set(e)].flatMap(a => n.has(a) ? [n.get(a)] : []);
    const r = new Set(i.map(a => a.id));
    this.activeGroup.markets = [...i, ...this.activeGroup.markets.filter(a => !r.has(a.id))];
    this.save();
  }
}
const escapeAttributeText = t => t.replace(/[&<>"']/g, e => ({
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  "\"": "&quot;",
  "'": "&#39;"
})[e]);
const CHEVRON_DOWN_SVG = "<svg viewBox=\"0 0 12 8\" aria-hidden=\"true\"><path d=\"m1 1 5 5 5-5\"/></svg>";
const CLOSE_X_SVG = "<svg viewBox=\"0 0 12 12\" aria-hidden=\"true\"><path d=\"m3 3 6 6m0-6-6 6\"/></svg>";
class MarketBrowserPanel {
  options;
  host = null;
  toggle = null;
  dialog = null;
  bindings = null;
  rowSizeObserver = null;
  indexLanguageObserver = null;
  sorter = null;
  sort = null;
  deferredRender = false;
  menuCloseTimer = null;
  indices;
  recommendationSelections = new Map();
  priceFlash = new MarketRowPool();
  constructor(e) {
    this.options = e;
    this.indices = new WatchlistQuoteScheduler(() => {
      this.options.onIndicesChange?.(this.indices.indices);
      this.refresh();
    });
  }
  attach(e = document) {
    const n = e.querySelector("[data-watchlist-host]");
    const i = e.querySelector("[data-watchlist-toggle]");
    if (n === this.host && i === this.toggle) {
      return;
    }
    this.rowSizeObserver?.disconnect();
    this.indexLanguageObserver?.disconnect();
    this.closeMenu();
    this.bindings?.abort();
    this.sorter?.destroy();
    this.sorter = null;
    if (!n) {
      this.priceFlash.clear();
    }
    this.host = n;
    if (n) {
      this.indexLanguageObserver = new MutationObserver(() => {
        if (this.options.store.activeGroupId === "indices") {
          this.refresh();
        }
      });
      this.indexLanguageObserver.observe(document.documentElement, {
        attributes: true,
        attributeFilter: ["data-language"]
      });
    }
    if (n) {
      this.indices.start();
    }
    this.toggle = i;
    this.bindings = new AbortController();
    const {
      signal: r
    } = this.bindings;
    i?.addEventListener("click", () => {
      this.setExpanded(!this.options.store.expanded);
    }, {
      signal: r
    });
    n?.addEventListener("click", this.handleClick, {
      signal: r
    });
    n?.addEventListener("keydown", this.handleKeyDown, {
      signal: r
    });
    document.addEventListener("pointerover", this.handleGroupPointerOver, {
      signal: r
    });
    n?.addEventListener("pointerout", this.handleGroupPointerOut, {
      signal: r
    });
    n?.addEventListener("change", this.handleRecommendationChange, {
      signal: r
    });
    window.addEventListener("resize", () => this.closeMenu(), {
      signal: r
    });
    document.addEventListener("pointerdown", a => {
      if (a.target instanceof Node && !this.host?.querySelector("[data-watchlist-groups]")?.contains(a.target)) {
        this.closeMenu();
      }
    }, {
      signal: r,
      capture: true
    });
    this.refresh();
  }
  setExpanded(e) {
    if (this.options.store.expanded !== e) {
      this.options.store.expanded = e;
      this.options.store.save();
      this.refresh();
      this.options.onChange();
    }
  }
  indexById(e) {
    return this.indices.indices.find(n => n.id === e);
  }
  get indexCatalogue() {
    return this.indices.indices;
  }
  ensureIndexCatalogue() {
    this.indices.start();
    if (!this.indices.indices.length) {
      this.indices.refresh();
    }
  }
  refresh() {
    const {
      store: e
    } = this.options;
    const n = e.activeGroupId === "indices";
    this.indices.setActive(!!this.host && (!!e.expanded && !!n || !!this.options.hasIndexFavorites?.()));
    if (this.toggle) {
      this.toggle.innerHTML = `${e.expanded ? "收起自选" : "展开自选"}${CHEVRON_DOWN_SVG}`;
      this.toggle.setAttribute("aria-expanded", String(e.expanded));
    }
    if (!this.host) {
      return;
    }
    const i = !!this.host.querySelector("[data-watchlist-menu]:popover-open");
    const r = this.menuCloseTimer !== null;
    this.closeMenu();
    this.host.hidden = !e.expanded;
    if (!e.expanded) {
      this.priceFlash.clear();
      return;
    }
    if (this.sorter?.isInteracting) {
      this.deferredRender = true;
      return;
    }
    const a = this.host.querySelector("[data-watchlist-rows]")?.scrollTop || 0;
    const o = e.activeGroup;
    const s = e.groups.filter(u => u.id === "watchlist" || u.id.startsWith("custom-"));
    const c = e.fixedGroup ? e.groups[0] : o;
    this.sorter?.destroy();
    this.sorter = null;
    this.deferredRender = false;
    this.host.innerHTML = `
      <nav class="trading-watchlist-tabs" aria-label="自选分组">
        <div class="trading-watchlist-groups" data-watchlist-groups>
          <button type="button" data-watchlist-action="group" data-group-id="${escapeAttributeText(c.id)}" aria-pressed="${o.id === c.id}">${escapeAttributeText(c.name)}</button>
          ${s.length > 1 ? `<button type="button" data-watchlist-action="menu" aria-label="选择自选分组" aria-haspopup="menu" aria-expanded="false">${CHEVRON_DOWN_SVG}</button>
            <div class="trading-watchlist-menu" data-watchlist-menu role="menu" aria-label="自选分组" popover="manual" hidden>${s.map(u => `<div class="trading-watchlist-menu-row" role="none"><button type="button" role="menuitemradio" aria-checked="${o.id === u.id}" data-watchlist-action="group" data-group-id="${escapeAttributeText(u.id)}">${escapeAttributeText(u.name)}</button>${u.id.startsWith("custom-") ? `<button type="button" class="trading-watchlist-remove-group" role="menuitem" data-watchlist-action="remove-group" data-group-id="${escapeAttributeText(u.id)}" aria-label="删除分组 ${escapeAttributeText(u.name)}" title="删除分组">${CLOSE_X_SVG}</button>` : ""}</div>`).join("")}</div>` : ""}
        </div>
        ${e.groups.slice(1, 3).map(u => `<button type="button" data-watchlist-action="group" data-group-id="${escapeAttributeText(u.id)}" aria-pressed="${o.id === u.id}">${escapeAttributeText(u.name)}</button>`).join("")}
        ${e.fixedGroup ? "" : "<button type=\"button\" class=\"trading-watchlist-add-group\" data-watchlist-action=\"new-group\" aria-label=\"新建分组\" title=\"新建分组\">＋</button>"}
        ${e.fixedGroup ? "" : "<button type=\"button\" class=\"trading-watchlist-add\" data-watchlist-action=\"add\">添加</button>"}
      </nav>
      <div class="trading-watchlist-head">
        <span>名称</span>
        <button type="button" data-i18n-wrap data-watchlist-action="sort-price" aria-label="按${n ? "最新指数" : "最新价"}排序" title="按${n ? "最新指数" : "最新价"}排序">${n ? "最新指数" : "最新价"}<span aria-hidden="true">${this.sort?.column === "price" ? this.sort.direction === 1 ? "↑" : "↓" : "↕"}</span></button>
        <button type="button" data-i18n-wrap data-watchlist-action="sort-change" aria-label="按24H涨幅排序" title="按24H涨幅排序">24H涨幅<span aria-hidden="true">${this.sort?.column === "change" ? this.sort.direction === 1 ? "↑" : "↓" : "↕"}</span></button>
      </div>
      <div class="trading-watchlist-rows" data-watchlist-rows role="list" aria-label="${escapeAttributeText(o.name)}交易对">
        ${(n ? this.renderIndices() : this.sortedMarkets().map(u => this.renderRow(u)).join("")) || this.renderEmpty()}
        <span class="trading-watchlist-sort-status" data-watchlist-sort-status role="status" aria-live="polite"></span>
      </div>`;
    const d = this.host.querySelector("[data-watchlist-rows]");
    this.measureRowLayout();
    this.paintQuotes();
    if (d) {
      d.scrollTop = a;
    }
    if (i) {
      this.openMenu(false);
      if (r) {
        this.scheduleMenuClose();
      }
    }
    if (d && !e.fixedGroup) {
      this.sorter = new MarketSearchList({
        host: d,
        axis: "y",
        itemSelector: "[data-watchlist-sort-item]",
        statusSelector: "[data-watchlist-sort-status]",
        ghostClassName: "trading-watchlist-drag-ghost",
        onCommit: u => {
          e.reorder(u);
          this.sort = null;
          this.host?.querySelectorAll(".trading-watchlist-head button span").forEach(h => {
            h.textContent = "↕";
          });
          this.options.onReorder?.([...e.activeGroup.markets]);
        },
        onSettled: () => {
          window.setTimeout(() => {
            if (this.deferredRender) {
              this.refresh();
            }
          }, 0);
        }
      });
    }
  }
  measureRowLayout() {
    this.rowSizeObserver?.disconnect();
    this.rowSizeObserver = null;
    const e = this.host;
    const n = e?.querySelector(".trading-watchlist-row");
    const i = e?.querySelector(".trading-watchlist-tabs");
    const r = e?.querySelector(".trading-watchlist-head");
    if (!e || !n || !i || !r) {
      return;
    }
    const a = () => {
      const o = n.getBoundingClientRect().height;
      if (o <= 0) {
        return;
      }
      const s = i.getBoundingClientRect().height + r.getBoundingClientRect().height;
      e.style.setProperty("--watchlist-row-height", `${o}px`);
      e.style.setProperty("--watchlist-heading-height", `${s}px`);
    };
    a();
    this.rowSizeObserver = new ResizeObserver(a);
    for (const o of [n, i, r]) {
      this.rowSizeObserver.observe(o);
    }
  }
  renderEmpty() {
    const {
      store: e
    } = this.options;
    if (e.activeGroupId === "indices") {
      if (this.indices.failed) {
        return "<div class=\"trading-watchlist-empty\" role=\"status\">指数暂不可用，稍后自动重试</div>";
      } else {
        return "";
      }
    }
    if (e.activeGroupId === "tradfi") {
      const i = this.options.tradFiState();
      if (i === "loading") {
        return "";
      } else {
        return `<div class="trading-watchlist-empty" role="status">${i === "error" ? "传统金融合约加载失败<button type=\"button\" data-watchlist-action=\"retry\">重试</button>" : "暂无可交易的传统金融合约"}</div>`;
      }
    }
    if (e.activeGroupId.startsWith("custom-")) {
      return "<div class=\"trading-watchlist-empty trading-watchlist-empty-custom\" role=\"status\">点击右上角\"添加\"增加</div>";
    }
    const n = this.selectedRecommendations();
    return `<div class="trading-watchlist-recommendations" aria-label="推荐交易对">
      <div class="trading-watchlist-recommendation-grid">${DEFAULT_FAVORITE_SYMBOLS.map(i => `<label class="trading-watchlist-recommendation" title="${escapeAttributeText(`${i.displaySymbol} ${i.venue} ${i.tag}`)}">
        <input type="checkbox" data-watchlist-recommendation="${escapeAttributeText(i.id)}" aria-label="添加 ${escapeAttributeText(i.displaySymbol)}" ${n.has(i.id) ? "checked" : ""}>
        <span><strong>${escapeAttributeText(i.displaySymbol)}</strong><small>${escapeAttributeText(`${i.venue} USDT永续`)}</small></span>
      </label>`).join("")}</div>
      <button type="button" class="trading-watchlist-add-recommended" data-i18n-wrap data-watchlist-action="add-recommended" ${n.size ? "" : "disabled"}>一键添加到${escapeAttributeText(e.activeGroup.name)}</button>
    </div>`;
  }
  selectedRecommendations() {
    const e = this.options.store.activeGroupId;
    if (!this.recommendationSelections.has(e)) {
      this.recommendationSelections.set(e, new Set(DEFAULT_FAVORITE_SYMBOLS.map(n => n.id)));
    }
    return this.recommendationSelections.get(e);
  }
  handleRecommendationChange = e => {
    const n = e.target;
    if (!(n instanceof HTMLInputElement) || !n.dataset.watchlistRecommendation) {
      return;
    }
    const i = this.selectedRecommendations();
    if (n.checked) {
      i.add(n.dataset.watchlistRecommendation);
    } else {
      i.delete(n.dataset.watchlistRecommendation);
    }
    const r = this.host?.querySelector("[data-watchlist-action=\"add-recommended\"]");
    if (r) {
      r.disabled = !i.size;
    }
  };
  renderIndices() {
    const e = [...this.indices.indices];
    if (this.sort) {
      const {
        column: n,
        direction: i
      } = this.sort;
      const r = a => n === "price" ? a.value : a.changePercent;
      e.sort((a, o) => (a.priority ?? Infinity) - (o.priority ?? Infinity) || +(r(a) === null) - +(r(o) === null) || i * ((r(a) || 0) - (r(o) || 0)));
    }
    return e.map(n => `<div class="trading-watchlist-row trading-index-row" data-watchlist-index="${escapeAttributeText(n.id)}" role="listitem">
      <button type="button" class="trading-watchlist-select" data-watchlist-action="index-detail" data-index-id="${escapeAttributeText(n.id)}" aria-label="${escapeAttributeText(formatDisplayValue(n))} ${localizeText("指数详情", "Index details")}" title="${escapeAttributeText(formatDisplayValue(n))}
${escapeAttributeText(formatDataSourceTimestamp(n))}
${escapeAttributeText(getDayChangeFootnoteText())}"></button>
      <span class="trading-watchlist-pair"><span>${escapeAttributeText(formatDisplayValue(n))}</span>${describeRefreshIntervalName(n) ? `<small><span>${describeRefreshIntervalName(n)}</span></small>` : ""}</span>
      <span class="trading-watchlist-price" data-watchlist-price title="${formatNullableNumber(n)}">${formatLargeMarketValue(n)}</span>
      <span class="trading-watchlist-change ${n.changePercent === null ? "" : n.changePercent >= 0 ? "positive" : "negative"}">${formatChangePercentText(n)}</span>
    </div>`).join("");
  }
  sortedMarkets() {
    const e = this.options.store.activeGroup.markets.filter(toBoolean).map(this.options.resolveMarket);
    if (this.sort) {
      const {
        column: n,
        direction: i
      } = this.sort;
      e.sort((r, a) => Number(a.quoteAvailable) - Number(r.quoteAvailable) || i * (n === "price" ? r.markPrice - a.markPrice : r.changePercent - a.changePercent));
    }
    return e;
  }
  renderRow(e) {
    const n = escapeAttributeText(e.id);
    const i = !this.options.store.fixedGroup;
    return `<div class="trading-watchlist-row" data-watchlist-row="${n}" data-market-id="${n}" ${i ? "data-watchlist-sort-item" : ""} role="listitem">
      ${i ? `<button type="button" class="trading-watchlist-drag" data-watchlist-drag aria-label="拖动调整 ${escapeAttributeText(e.displaySymbol)} 顺序，Alt+上下键可移动" title="拖动调整顺序，Alt+上下键可移动">⠿</button>` : ""}
      <button type="button" class="trading-watchlist-select" data-watchlist-action="select" data-market-id="${n}" aria-current="${e.id === this.options.selectedMarketId()}" aria-label="切换至 ${escapeAttributeText(`${e.displaySymbol} ${e.venue} ${e.tag}`)}" title="${escapeAttributeText(`${e.displaySymbol} ${e.venue} ${e.tag}`)}"></button>
      <span class="trading-watchlist-pair"><span>${escapeAttributeText(e.displaySymbol)}</span><small>${escapeAttributeText(`${e.venue} ${e.tag}`)}</small></span>
      <span class="trading-watchlist-price" data-watchlist-price>${e.quoteAvailable ? escapeAttributeText(this.options.formatPrice(e.markPrice)) : "--"}</span>
      <span class="trading-watchlist-change ${e.quoteAvailable ? e.changePercent >= 0 ? "positive" : "negative" : ""}" data-watchlist-change>${e.quoteAvailable ? `${e.changePercent.toFixed(2)}%` : "--"}</span>
      ${i ? `<button type="button" class="trading-watchlist-remove" data-market-favorite-sort-ignore data-watchlist-action="remove" data-market-id="${n}" aria-label="从${escapeAttributeText(this.options.store.activeGroup.name)}移除 ${escapeAttributeText(e.displaySymbol)}" title="从当前分组移除"><svg viewBox="0 0 12 12" aria-hidden="true"><path d="m3 3 6 6m0-6-6 6"/></svg></button>` : ""}
    </div>`;
  }
  paintQuotes() {
    if (!this.host || this.host.hidden) {
      return;
    }
    if (this.options.store.activeGroupId === "indices") {
      const n = new Map(this.indices.indices.map(i => [i.id, i]));
      this.host.querySelectorAll("[data-watchlist-index]").forEach(i => {
        const r = n.get(i.dataset.watchlistIndex || "");
        const a = i.querySelector("[data-watchlist-price]");
        if (r && a) {
          this.priceFlash.paint(a, r.id, formatLargeMarketValue(r));
        }
      });
      this.priceFlash.retain(n.keys());
      return;
    }
    const e = new Map(this.sortedMarkets().map(n => [n.id, n]));
    this.host.querySelectorAll("[data-watchlist-row]").forEach(n => {
      const i = e.get(n.dataset.watchlistRow || "");
      if (!i) {
        return;
      }
      const r = n.querySelector("[data-watchlist-price]");
      const a = n.querySelector("[data-watchlist-change]");
      this.priceFlash.paint(r, i.id, i.quoteAvailable ? this.options.formatPrice(i.markPrice) : "--");
      a.textContent = i.quoteAvailable ? `${i.changePercent.toFixed(2)}%` : "--";
      a.classList.toggle("positive", i.quoteAvailable && i.changePercent >= 0);
      a.classList.toggle("negative", i.quoteAvailable && i.changePercent < 0);
      n.querySelector("[data-watchlist-action=select]")?.setAttribute("aria-current", String(i.id === this.options.selectedMarketId()));
    });
    this.priceFlash.retain(e.keys());
  }
  cancelMenuClose() {
    if (this.menuCloseTimer !== null) {
      window.clearTimeout(this.menuCloseTimer);
    }
    this.menuCloseTimer = null;
  }
  scheduleMenuClose() {
    this.cancelMenuClose();
    this.menuCloseTimer = window.setTimeout(() => {
      this.menuCloseTimer = null;
      if (!this.host?.querySelector("[data-watchlist-menu]")?.contains(document.activeElement)) {
        this.closeMenu();
      }
    }, 200);
  }
  handleGroupPointerOver = e => {
    if (e.pointerType !== "mouse" || !(e.target instanceof Element)) {
      return;
    }
    const n = e.target.closest("[data-watchlist-groups]");
    if (!n || !this.host?.contains(n)) {
      if (this.menuCloseTimer === null && this.host?.querySelector("[data-watchlist-menu]:popover-open")) {
        this.scheduleMenuClose();
      }
      return;
    }
    this.cancelMenuClose();
    if (!(e.relatedTarget instanceof Node) || !n.contains(e.relatedTarget)) {
      this.openMenu(false);
    }
  };
  handleGroupPointerOut = e => {
    if (e.pointerType !== "mouse" || !(e.target instanceof Element)) {
      return;
    }
    const n = e.target.closest("[data-watchlist-groups]");
    if (!!n && (!(e.relatedTarget instanceof Node) || !n.contains(e.relatedTarget))) {
      this.scheduleMenuClose();
    }
  };
  closeMenu() {
    this.cancelMenuClose();
    const e = this.host?.querySelector("[data-watchlist-menu]");
    if (e) {
      if (e.matches(":popover-open")) {
        e.hidePopover();
      }
      e.hidden = true;
    }
    this.host?.querySelector("[data-watchlist-action=menu]")?.setAttribute("aria-expanded", "false");
  }
  openMenu(e = true) {
    this.cancelMenuClose();
    const n = this.host?.querySelector("[data-watchlist-menu]");
    const i = this.host?.querySelector("[data-watchlist-groups]");
    if (!n || !i) {
      return;
    }
    const r = i.getBoundingClientRect();
    n.hidden = false;
    n.showPopover();
    const a = n.getBoundingClientRect().height;
    const o = n.getBoundingClientRect().width;
    n.style.left = `${Math.max(8, Math.min(r.left, innerWidth - o - 8))}px`;
    n.style.top = `${Math.max(8, Math.min(r.bottom + 5, innerHeight - a - 8))}px`;
    this.host?.querySelector("[data-watchlist-action=\"menu\"]")?.setAttribute("aria-expanded", "true");
    if (e) {
      n.querySelector("[aria-checked=\"true\"], [role=\"menuitemradio\"]")?.focus();
    }
  }
  handleClick = e => {
    const n = e.target.closest("[data-watchlist-action]");
    if (!n) {
      return;
    }
    const i = n.dataset.watchlistAction;
    const {
      store: r
    } = this.options;
    if (i === "index-detail") {
      const a = this.indices.indices.find(o => o.id === n.dataset.indexId);
      if (a) {
        this.options.selectIndex(a);
      }
    } else if (i === "menu") {
      if (this.host.querySelector("[data-watchlist-menu]").hidden || e.detail > 0) {
        this.openMenu();
      } else {
        this.closeMenu();
      }
    } else if (i === "group") {
      this.closeMenu();
      r.selectGroup(n.dataset.groupId || "");
      this.sort = null;
      this.refresh();
      this.options.onChange();
    } else if (i === "remove-group") {
      const a = n.dataset.groupId || "";
      if (!r.removeGroup(a)) {
        return;
      }
      this.recommendationSelections.delete(a);
      this.sort = null;
      this.refresh();
      this.options.onChange();
      (this.host?.querySelector("[data-watchlist-menu]:popover-open [aria-checked=\"true\"]") || this.host?.querySelector("[data-watchlist-groups] > [data-group-id]"))?.focus();
    } else if (i === "add-recommended" && !r.fixedGroup) {
      const a = DEFAULT_FAVORITE_SYMBOLS.filter(s => this.selectedRecommendations().has(s.id));
      const o = new Set(r.activeGroup.markets.map(s => s.id));
      r.addMarkets(a);
      a.filter(s => !o.has(s.id)).forEach(s => this.options.onMembershipChange?.(s, true));
      this.refresh();
      this.options.onChange();
      this.host?.querySelector("[data-watchlist-action=\"add\"]")?.focus();
    } else if (i === "retry") {
      this.options.retryTradFi();
    } else if (i === "new-group" && !r.fixedGroup) {
      this.openGroupDialog();
    } else if (i === "add") {
      this.options.openPicker();
    } else if (i === "sort-price" || i === "sort-change") {
      const a = i === "sort-price" ? "price" : "change";
      this.sort = this.sort?.column === a ? this.sort.direction === 1 ? {
        column: a,
        direction: -1
      } : null : {
        column: a,
        direction: 1
      };
      this.refresh();
    } else {
      const a = r.activeGroup.markets.find(o => o.id === n.dataset.marketId);
      if (!a) {
        return;
      }
      if (i === "remove") {
        r.setMembership(a, false);
        this.options.onMembershipChange?.(a, false);
        this.refresh();
        this.options.onChange();
      } else if (i === "select") {
        this.options.selectMarket(this.options.resolveMarket(a));
      }
    }
  };
  handleKeyDown = e => {
    if (e.key === "Escape") {
      this.closeMenu();
      this.host?.querySelector("[data-watchlist-action=menu]")?.focus();
    }
    const n = e.target;
    const i = n.closest("[data-watchlist-menu]");
    if (i && ["ArrowDown", "ArrowUp", "Home", "End"].includes(e.key)) {
      e.preventDefault();
      const r = Array.from(i.querySelectorAll("button"));
      const a = r.indexOf(n);
      r[e.key === "Home" ? 0 : e.key === "End" ? r.length - 1 : (a + (e.key === "ArrowDown" ? 1 : -1) + r.length) % r.length]?.focus();
    }
  };
  openGroupDialog() {
    if (this.dialog) {
      return;
    }
    this.closeMenu();
    const e = document.createElement("dialog");
    e.className = "trading-watchlist-dialog";
    e.setAttribute("aria-labelledby", "trading-watchlist-dialog-title");
    e.innerHTML = `<form novalidate>
      <header><h2 id="trading-watchlist-dialog-title">新建分组</h2><button type="button" data-watchlist-close aria-label="关闭">×</button></header>
      <div class="trading-watchlist-dialog-body"><label class="trading-watchlist-name"><input data-watchlist-name aria-label="分组名称" aria-describedby="trading-watchlist-name-error" placeholder="请输入分组名称" autocomplete="off" autofocus><span data-watchlist-count>0/${MAX_WATCHLIST_GROUP_NAME_LENGTH}</span></label><p id="trading-watchlist-name-error" role="alert"></p></div>
      <footer><button type="button" data-watchlist-close>取消</button><button type="submit" class="primary" disabled>确定</button></footer>
    </form>`;
    this.dialog = e;
    document.body.append(e);
    const n = e.querySelector("input");
    const i = e.querySelector("[type=submit]");
    const r = e.querySelector("[role=alert]");
    const a = () => {
      if (!n.matches(":focus")) {
        n.focus();
      }
      if (Array.from(n.value).length > MAX_WATCHLIST_GROUP_NAME_LENGTH) {
        n.value = Array.from(n.value).slice(0, MAX_WATCHLIST_GROUP_NAME_LENGTH).join("");
      }
      e.querySelector("[data-watchlist-count]").textContent = `${Array.from(n.value).length}/${MAX_WATCHLIST_GROUP_NAME_LENGTH}`;
      const o = validateWatchlistGroupName(n.value, this.options.store.groups);
      r.textContent = n.value ? o : "";
      n.setAttribute("aria-invalid", String(!!n.value && !!o));
      i.disabled = !!o;
    };
    n.addEventListener("input", o => {
      if (!o.isComposing) {
        a();
      }
    });
    n.addEventListener("compositionend", a);
    e.querySelectorAll("[data-watchlist-close]").forEach(o => o.addEventListener("click", () => e.close()));
    e.querySelector("form").addEventListener("submit", o => {
      o.preventDefault();
      const s = this.options.store.addGroup(n.value);
      if (s.error) {
        r.textContent = s.error;
        return;
      }
      this.sort = null;
      this.refresh();
      this.options.onChange();
      e.close();
    });
    e.addEventListener("close", () => {
      e.remove();
      this.dialog = null;
      this.host?.querySelector("[data-watchlist-action=new-group]")?.focus();
    }, {
      once: true
    });
    e.showModal();
  }
  destroy() {
    this.rowSizeObserver?.disconnect();
    this.indexLanguageObserver?.disconnect();
    this.indexLanguageObserver = null;
    this.rowSizeObserver = null;
    this.priceFlash.clear();
    this.closeMenu();
    this.indices.destroy();
    this.sorter?.destroy();
    this.sorter = null;
    this.deferredRender = false;
    this.bindings?.abort();
    this.dialog?.remove();
    this.dialog = null;
    this.host = null;
    this.toggle = null;
  }
}
const renderGateHolders = new Set();
let deferredRenderCallback = null;
function retainRenderGate(t) {
  renderGateHolders.add(t);
}
function releaseRenderGate(t) {
  renderGateHolders.delete(t);
  if (renderGateHolders.size || !deferredRenderCallback) {
    return;
  }
  const e = deferredRenderCallback;
  deferredRenderCallback = null;
  e();
}
function deferRenderWhileLocked(t) {
  if (renderGateHolders.size) {
    deferredRenderCallback = t;
    return true;
  } else {
    return false;
  }
}

const ERROR_STATUS_KEYS = ["status", "statusCode", "status_code", "httpStatus", "httpStatusCode", "http_status_code", "code", "errorCode", "error_code"];
const ERROR_MESSAGE_KEYS = ["message", "reason", "detail", "details", "additionalDetails", "additional_details", "code", "errorCode", "error_code", "category", "errorClass", "name", "type", "statusText", "status_text", "error", "lastError", "last_error", "errorMessage", "error_message", "cause", "response", "veluneErrorInfo", "velune_error_info", "responseStreamDisconnected", "response_stream_disconnected", "httpConnectionFailed", "http_connection_failed"];
function parseUpstreamErrorStatus(t) {
  const e = new Set();
  const n = new Set();
  const i = new Set();
  let r;
  const a = (o, s = 0) => {
    if (o != null && !(s > 6)) {
      if (typeof o == "string") {
        const c = o.trim();
        if (!c) {
          return;
        }
        if (c.length < 32000 && c.startsWith("{")) {
          try {
            a(JSON.parse(c), s + 1);
            return;
          } catch {}
        }
        e.add(c);
        return;
      }
      if (typeof o == "object" && !i.has(o)) {
        i.add(o);
        if (o.retryable === false) {
          r = false;
        } else if (o.retryable === true && r !== false) {
          r = true;
        }
        for (const c of ERROR_STATUS_KEYS) {
          const d = o[c];
          if (typeof d == "number" && Number.isInteger(d) || typeof d == "string" && /^[45]\d{2}$/.test(d.trim())) {
            const u = Number(d);
            if (u >= 400 && u <= 599) {
              n.add(u);
            }
          }
        }
        for (const c of ERROR_MESSAGE_KEYS) {
          a(o[c], s + 1);
        }
      }
    }
  };
  a(t);
  for (const o of e) {
    for (const s of o.matchAll(/\b(?:HTTP(?:\/\d(?:\.\d)?)?(?:\s+status(?:\s+code)?)?|(?:unexpected\s+)?status(?:[\s_-]+code)?|MODEL_HTTP_)\s*[:=]?\s*([45]\d{2})(?![\w]|[.,]\d)/gi)) {
      n.add(Number(s[1]));
    }
  }
  return {
    detail: [...e].join(" "),
    statuses: [...n],
    retryable: r
  };
}

const BINANCE_LOGO_BASE_URL = "https://bin.bnbstatic.com/static/assets/logos";
const HYPERLIQUID_COIN_BASE_URL = "https://app.hyperliquid.xyz/coins";
const NON_CRYPTO_ASSET_CLASSES = new Set(["commodity", "etf", "stock", "preipo", "index", "forex", "a-share"]);
function escapeHtmlBasic(t) {
  return t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/\"/g, "&quot;").replace(/'/g, "&#039;");
}
function getAssetGlyph(t) {
  const e = t.trim().toUpperCase();
  if (e === "BTC") {
    return "₿";
  } else {
    return e.slice(0, 2);
  }
}
function buildBinanceLogoUrl(t) {
  return `${BINANCE_LOGO_BASE_URL}/${encodeURIComponent(t.trim().toUpperCase())}.png`;
}
function buildHyperliquidLogoUrl(t) {
  return `${HYPERLIQUID_COIN_BASE_URL}/${encodeURIComponent(t.trim().toUpperCase())}.svg`;
}
function normalizeAssetClass(t) {
  const e = String(t || "").trim().toLowerCase();
  if (e === "crypto" || NON_CRYPTO_ASSET_CLASSES.has(e)) {
    return e;
  } else {
    return null;
  }
}
function extractLogoFallbackChar(t, e) {
  const n = String(t || "").trim();
  return Array.from(n).find(r => /[\p{L}\p{N}]/u.test(r)) || e.trim().toUpperCase().slice(0, 1) || "A";
}
function classifyAssetKindForLogo(t, e) {
  const n = t.trim().toUpperCase();
  if (n === "XAU" || n === "XAG" || n === "XAUT") {
    return "commodity";
  }
  if (n === "OPENAI" || n === "ANTHROPIC") {
    return "preipo";
  }
  const i = normalizeAssetClass(e);
  if (i && i !== "crypto") {
    return i;
  } else {
    return null;
  }
}
function renderLocalAssetMark(t, e) {
  const n = t.trim().toUpperCase();
  const i = n === "SNDK" || n === "SNDKB" ? "S" : n === "XAU" || n === "XAUT" ? "Au" : n === "XAG" ? "Ag" : n.slice(0, 2) || "TF";
  const r = e === "commodity" ? "<path d=\"M5 10h14l-2 3H7zM4 14h16l-2 4H6z\"/><path d=\"M8 7h8\"/>" : e === "preipo" ? "<path d=\"m12 4 4 5-2 9H10L8 9z\"/><path d=\"m9 13-3 3m9-3 3 3\"/>" : e === "forex" ? "<path d=\"M5 8h12l-3-3m5 11H7l3 3\"/>" : "<path d=\"M4 17 9 12l3 2 5-7 3 2\"/><circle cx=\"9\" cy=\"12\" r=\"1\"/><circle cx=\"17\" cy=\"7\" r=\"1\"/>";
  const a = n.replace(/[^A-Z0-9_-]/g, "").toLowerCase();
  return `<span class="trading-market-asset-mark asset-class-${e} asset-symbol-${a}" data-market-logo-local="${e}" data-market-logo-glyph="${escapeHtmlBasic(i)}">
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">${r}</svg>
    <b>${escapeHtmlBasic(i)}</b>
  </span>`;
}
function renderAShareAssetMark(t, e) {
  const n = extractLogoFallbackChar(e, t);
  return `<span class="trading-market-asset-mark asset-class-a-share" data-market-logo-local="a-share" data-market-logo-glyph="${escapeHtmlBasic(n)}">
    <b>${escapeHtmlBasic(n)}</b>
  </span>`;
}
function renderAssetLogo(t, e = "binance", n = false, i, r = "") {
  const a = t.trim().toUpperCase();
  const o = normalizeAssetClass(i);
  const s = o === "a-share";
  const c = !s && e === "binance" ? classifyAssetKindForLogo(a, i) : null;
  return `
    <span class="trading-market-asset-logo provider-${e}${s ? " asset-class-a-share" : ""}${o === "index" ? " asset-class-index" : ""}${n ? " current" : ""}" data-market-logo-shell aria-hidden="true">
      ${s ? renderAShareAssetMark(a, r) : c ? renderLocalAssetMark(a, c) : `<span data-market-logo-fallback>${escapeHtmlBasic(getAssetGlyph(a))}</span>`}
      ${e === "binance" && !c ? `<img
        src="${escapeHtmlBasic(buildBinanceLogoUrl(a))}"
        alt=""
        loading="${n ? "eager" : "lazy"}"
        decoding="async"
        referrerpolicy="no-referrer"
        data-market-logo
        data-market-logo-asset="${escapeHtmlBasic(a)}"
        data-market-logo-stage="binance"
      />` : ""}
    </span>
  `;
}

const RESOLUTION_TO_TV_CODE = {
  "1m": "1",
  "5m": "5",
  "15m": "15",
  "1h": "60",
  "4h": "240",
  "1d": "1D",
  "1w": "1W"
};
const findResolutionByTvCode = t => Object.keys(RESOLUTION_TO_TV_CODE).find(e => RESOLUTION_TO_TV_CODE[e] === t);
async function fetchIndexChart(t, e, n) {
  const i = await window.veluneDesktop?.getIndexChart?.({
    indexId: t,
    ...(e ? {
      period: e
    } : {}),
    ...(n ? {
      before: n
    } : {})
  });
  if (!i || i.indexId !== t || e && i.period !== e) {
    throw Error("INDEX_CHART_UNAVAILABLE");
  }
  return i;
}
const INDEX_ID_PATTERN = /^index:[a-z0-9][a-z0-9-]{0,79}$/;
const normalizeMarketIdCase = t => /^index:/i.test(t) ? t.toLowerCase() : t.toUpperCase();
const toFiniteNumberOrNull = t => typeof t == "number" && Number.isFinite(t) ? t : null;
function validateIndexDescriptor(t) {
  if (!t || typeof t != "object") {
    return null;
  }
  const e = t;
  if (!INDEX_ID_PATTERN.test(e.id) || typeof e.name != "string" || typeof e.code != "string") {
    return null;
  } else {
    return {
      id: e.id,
      name: e.name.slice(0, 160),
      enName: String(e.enName || e.code).slice(0, 160),
      code: e.code.slice(0, 80),
      description: "",
      intervalMs: toFiniteNumberOrNull(e.intervalMs) || 0,
      value: toFiniteNumberOrNull(e.value),
      changePercent: toFiniteNumberOrNull(e.changePercent),
      change24H: toFiniteNumberOrNull(e.change24H),
      updatedAt: toFiniteNumberOrNull(e.updatedAt),
      fetchedAt: toFiniteNumberOrNull(e.fetchedAt),
      status: e.status === "ready" ? "ready" : e.value == null ? "error" : "stale",
      series: []
    };
  }
}
class IndexFavoritesStore {
  records = new Map();
  order = [];
  key;
  storage;
  constructor(e) {
    this.storage = e;
    this.key = "Velune.index-favorites.v1";
    try {
      let raw = e.getItem(this.key);
      if (raw === null) {
        const legacyRaw = e.getItem("Velune.trading.index-favorites.v1");
        if (legacyRaw !== null) {
          raw = legacyRaw;
          try {
            e.setItem(this.key, legacyRaw);
          } catch {}
        }
      }
      const i = JSON.parse(raw || "{}");
      for (const r of (Array.isArray(i.indices) ? i.indices : []).slice(0, 200)) {
        const a = validateIndexDescriptor(r);
        if (a) {
          a.status = a.value == null ? "error" : "stale";
          this.records.set(a.id, a);
        }
      }
      this.order = Array.isArray(i.order) ? i.order.filter(r => typeof r == "string").map(normalizeMarketIdCase).slice(0, 400) : [];
    } catch {}
  }
  get(e) {
    return this.records.get(normalizeMarketIdCase(e));
  }
  values() {
    return [...this.records.values()];
  }
  add(e) {
    const n = validateIndexDescriptor(e);
    if (n) {
      this.records.set(n.id, n);
      this.save();
    }
  }
  refresh(e) {
    let n = false;
    for (const i of e) {
      if (this.records.has(i.id)) {
        const r = validateIndexDescriptor(i);
        if (r) {
          this.records.set(r.id, r);
          n = true;
        }
      }
    }
    if (n) {
      this.save();
    }
    return n;
  }
  remove(e) {
    const n = normalizeMarketIdCase(e);
    this.records.delete(n);
    this.order = this.order.filter(i => i !== n);
    this.save();
  }
  reorder(e) {
    this.order = [...new Set(e.map(normalizeMarketIdCase))];
    this.save();
  }
  sort(e) {
    const n = new Map(e.map(r => [r.id, r]));
    return [...new Set([...this.order, ...n.keys()])].flatMap(r => n.has(r) ? [n.get(r)] : []);
  }
  save() {
    try {
      this.storage.setItem(this.key, JSON.stringify({
        indices: this.values(),
        order: this.order
      }));
    } catch {}
  }
}
const GRAYSCALE_PALETTE = ["#ffffff", "#dadada", "#bdbdbd", "#9e9e9e", "#808080", "#606060", "#434343", "#2b2b2b", "#111111", "#000000", "#f23645", "#ff9800", "#ffeb3b", "#4caf50", "#089981", "#00bcd4", "#2962ff", "#673ab7", "#9c27b0", "#e91e63", "#ffcdd2", "#ffe0b2", "#fff9c4", "#c8e6c9", "#b2dfdb", "#b2ebf2", "#bbdefb", "#d1c4e9", "#e1bee7", "#f8bbd0", "#ef9a9a", "#ffcc80", "#fff59d", "#a5d6a7", "#80cbc4", "#80deea", "#90caf9", "#b39ddb", "#ce93d8", "#f48fb1", "#e57373", "#ffb74d", "#fff176", "#81c784", "#4db6ac", "#4dd0e1", "#64b5f6", "#9575cd", "#ba68c8", "#f06292", "#ef5350", "#ffa726", "#ffee58", "#66bb6a", "#26a69a", "#26c6da", "#42a5f5", "#7e57c2", "#ab47bc", "#ec407a", "#b71c1c", "#f57c00", "#fbc02d", "#388e3c", "#00695c", "#0097a7", "#1e40d9", "#512da8", "#7b1fa2", "#c2185b", "#801922", "#e65100", "#ff8f00", "#1b5e20", "#003d33", "#006064", "#12349e", "#311b92", "#4a148c", "#880e4f"];
const CUSTOM_COLORS_STORAGE_KEY = "Velune.custom-colors.v1";
function normalizeHexColor(t) {
  if (typeof t == "string" && /^#[\da-f]{6}(?:[\da-f]{2})?$/i.test(t)) {
    return t.toLowerCase();
  } else {
    return undefined;
  }
}
function parseHexColorWithOpacity(t) {
  const e = normalizeHexColor(t) ?? "#2962ff";
  return {
    hex: e.slice(0, 7),
    opacity: e.length === 9 ? Math.round(parseInt(e.slice(7), 16) / 255 * 100) : 100
  };
}
function withHexOpacity(t, e) {
  const n = Math.max(0, Math.min(100, Number.isFinite(e) ? e : 100));
  return t.slice(0, 7) + (n === 100 ? "" : Math.round(n * 255 / 100).toString(16).padStart(2, "0"));
}
function hslToHexColor(t, e, n) {
  const i = r => {
    const a = (r + t / 60) % 6;
    return Math.round((n - n * e * Math.max(0, Math.min(a, 4 - a, 1))) * 255).toString(16).padStart(2, "0");
  };
  return `#${i(5)}${i(3)}${i(1)}`;
}
function hexToHsvColor(t) {
  const [e, n, i] = [1, 3, 5].map(c => parseInt(t.slice(c, c + 2), 16) / 255);
  const r = Math.max(e, n, i);
  const a = Math.min(e, n, i);
  const o = r - a;
  return {
    h: (o === 0 ? 0 : r === e ? ((n - i) / o + 6) % 6 : r === n ? (i - e) / o + 2 : (e - n) / o + 4) * 60,
    s: r === 0 ? 0 : o / r,
    v: r
  };
}
function sanitizeColorPalette(t) {
  if (Array.isArray(t)) {
    return [...new Set(t.map(normalizeHexColor).filter(e => !!e).map(e => e.slice(0, 7)))].slice(-30);
  } else {
    return [];
  }
}
function renderColorPickerInput(t, e) {
  const n = normalizeHexColor(t) ?? "#2962ff";
  return `<input type="text" data-color-picker-input readonly role="button" aria-haspopup="dialog" aria-expanded="false" ${e} value="${n}" style="--color-value:${n}"/>`;
}
const globalThisRef = globalThis;
const colorPickerState = globalThisRef.__VeluneColorPicker ??= {
  active: null,
  installed: false
};
function dismissColorPickerIfOutside(t) {
  if (!t || colorPickerState.active && t.contains(colorPickerState.active.anchor)) {
    colorPickerState.active?.close();
  }
}
function openColorPicker(t) {
  const {
    anchor: e,
    onChange: n
  } = t;
  if (colorPickerState.active?.anchor === e) {
    colorPickerState.active.close(true);
    return;
  }
  colorPickerState.active?.close();
  const i = parseHexColorWithOpacity(t.value);
  let r = i.hex;
  let a = i.opacity;
  let o = hexToHsvColor(r);
  let s = [];
  try {
    s = sanitizeColorPalette(JSON.parse(localStorage.getItem(CUSTOM_COLORS_STORAGE_KEY) ?? "[]"));
  } catch {}
  const c = document.createElement("div");
  c.className = "Velune-color-picker";
  c.popover = "manual";
  c.dataset.i18nDrawing = "";
  c.setAttribute("role", "dialog");
  c.setAttribute("aria-label", "选择颜色");
  c.innerHTML = `<div data-color-palette-view>
    <div class="Velune-color-grid" data-color-presets></div>
    <div class="Velune-color-custom"><div class="Velune-color-grid" data-color-custom></div><button type="button" class="Velune-color-add" data-color-add title="添加自定义颜色" aria-label="添加自定义颜色">＋</button></div>
    <label class="Velune-color-opacity-label" for="Velune-color-opacity">不透明度</label>
    <div class="Velune-color-opacity"><input id="Velune-color-opacity" data-color-opacity type="range" min="0" max="100" aria-label="不透明度"><label><input data-color-percent type="number" min="0" max="100" aria-label="不透明度百分比"><span>%</span></label></div>
  </div><div data-color-custom-view hidden>
    <div class="Velune-color-custom-header"><span data-color-preview></span><input data-color-hex aria-label="十六进制颜色" maxlength="7" spellcheck="false"><button type="button" data-color-save>增加</button></div>
    <div class="Velune-color-editor"><div class="Velune-color-plane" data-color-plane tabindex="0" role="slider" aria-label="饱和度和明度"><i></i></div><input class="Velune-color-hue" data-color-hue type="range" min="0" max="360" step="1" aria-label="色相"></div>
    <button class="Velune-color-back" type="button" data-color-back>返回色板</button>
  </div>`;
  (e.closest("dialog") ?? document.body).append(c);
  c.showPopover();
  e.setAttribute("aria-expanded", "true");
  const d = U => c.querySelector(U);
  const u = d("[data-color-palette-view]");
  const h = d("[data-color-custom-view]");
  if (t.line) {
    const U = t.line;
    const G = document.createElement("div");
    G.className = "Velune-color-line-controls";
    G.innerHTML = `<span>厚度</span><div role="group" aria-label="选择线宽">${[1, 2, 3, 4].map(B => `<button type="button" data-color-line-width="${B}" aria-label="${B}px" aria-pressed="${B === U.width}"><i style="border-top-width:${B}px"></i></button>`).join("")}</div><span>线条样式</span><div role="group" aria-label="选择样式">${["solid", "dashed", "dotted"].map((B, F) => `<button type="button" data-color-line-style="${B}" aria-label="${["实线", "短虚线", "点虚线"][F]}" aria-pressed="${B === U.style}"><i style="border-top-style:${B}"></i></button>`).join("")}</div>`;
    u.append(G);
    G.addEventListener("click", B => {
      const F = B.target.closest("button");
      if (F?.dataset.colorLineWidth) {
        U.width = Number(F.dataset.colorLineWidth);
      } else if (F?.dataset.colorLineStyle) {
        U.style = F.dataset.colorLineStyle;
      } else {
        return;
      }
      G.querySelectorAll("[data-color-line-width]").forEach(N => N.setAttribute("aria-pressed", String(Number(N.dataset.colorLineWidth) === U.width)));
      G.querySelectorAll("[data-color-line-style]").forEach(N => N.setAttribute("aria-pressed", String(N.dataset.colorLineStyle === U.style)));
      U.onChange(U.width, U.style);
    });
  }
  const p = d("[data-color-plane]");
  const f = d("[data-color-hue]");
  const m = d("[data-color-hex]");
  const g = d("[data-color-opacity]");
  const _ = d("[data-color-percent]");
  const y = U => U.map(G => `<button type="button" data-color-swatch="${G}" aria-label="${G}" title="${G}" aria-pressed="false" style="--swatch:${G}"></button>`).join("");
  d("[data-color-presets]").innerHTML = y(GRAYSCALE_PALETTE);
  const w = () => {
    d("[data-color-custom]").innerHTML = y(s);
  };
  const b = () => {
    if (!e.isConnected || !e.checkVisibility()) {
      O();
      return;
    }
    const U = e.getBoundingClientRect();
    const G = c.getBoundingClientRect();
    const B = document.documentElement.clientWidth;
    const F = document.documentElement.clientHeight;
    c.style.left = `${Math.max(8, Math.min(U.left - 12, B - G.width - 8))}px`;
    const N = U.bottom + 6;
    c.style.top = `${Math.max(8, Math.min(N + G.height <= F - 8 ? N : U.top - G.height - 6, F - G.height - 8))}px`;
  };
  const S = () => {
    g.value = _.value = String(a);
    c.style.setProperty("--color-value", r);
    c.querySelectorAll("[data-color-swatch]").forEach(U => U.setAttribute("aria-pressed", String(U.dataset.colorSwatch === r)));
    m.value = r;
    m.setAttribute("aria-invalid", "false");
    d("[data-color-save]").disabled = false;
    d("[data-color-preview]").style.background = r;
    p.style.setProperty("--hue", hslToHexColor(o.h, 1, 1));
    p.style.setProperty("--saturation", `${o.s * 100}%`);
    p.style.setProperty("--brightness", `${(1 - o.v) * 100}%`);
    p.setAttribute("aria-valuetext", `${Math.round(o.s * 100)}%, ${Math.round(o.v * 100)}%`);
    f.value = String(o.h);
  };
  let M = r;
  const T = () => {
    M = r;
    S();
    n(withHexOpacity(r, a));
  };
  const I = U => {
    u.hidden = U;
    h.hidden = !U;
    if (U) {
      o = hexToHsvColor(r);
      S();
      m.focus();
      m.select();
    } else {
      r = M;
      o = hexToHsvColor(r);
      S();
      d("[data-color-add]").focus();
    }
    b();
  };
  c.addEventListener("pointerdown", U => U.stopPropagation());
  c.addEventListener("click", U => {
    U.stopPropagation();
    const G = U.target.closest("button");
    if (G?.dataset.colorSwatch) {
      r = G.dataset.colorSwatch;
      o = hexToHsvColor(r);
      T();
    }
    if (G?.hasAttribute("data-color-add")) {
      I(true);
    }
    if (G?.hasAttribute("data-color-back")) {
      I(false);
    }
    if (G?.hasAttribute("data-color-save")) {
      s = sanitizeColorPalette([...s.filter(B => B !== r), r]);
      try {
        localStorage.setItem(CUSTOM_COLORS_STORAGE_KEY, JSON.stringify(s));
      } catch {}
      w();
      T();
      I(false);
    }
  });
  for (const U of [g, _]) {
    U.addEventListener("input", () => {
      if (U.value !== "" && !!Number.isFinite(U.valueAsNumber)) {
        a = Math.round(Math.max(0, Math.min(100, U.valueAsNumber)));
        T();
      }
    });
  }
  _.addEventListener("blur", S);
  m.addEventListener("input", () => {
    const U = normalizeHexColor(m.value);
    d("[data-color-save]").disabled = !U;
    m.setAttribute("aria-invalid", String(!U));
    if (U) {
      r = U;
      o = hexToHsvColor(r);
      S();
    }
  });
  f.addEventListener("input", () => {
    o.h = f.valueAsNumber;
    r = hslToHexColor(o.h, o.s, o.v);
    S();
  });
  const P = U => {
    const G = p.getBoundingClientRect();
    o.s = Math.max(0, Math.min(1, (U.clientX - G.left) / G.width));
    o.v = 1 - Math.max(0, Math.min(1, (U.clientY - G.top) / G.height));
    r = hslToHexColor(o.h, o.s, o.v);
    S();
  };
  p.addEventListener("pointerdown", U => {
    U.preventDefault();
    p.focus();
    p.setPointerCapture(U.pointerId);
    P(U);
  });
  p.addEventListener("pointermove", U => {
    if (p.hasPointerCapture(U.pointerId)) {
      P(U);
    }
  });
  p.addEventListener("keydown", U => {
    if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(U.key)) {
      U.preventDefault();
      o.s = Math.max(0, Math.min(1, o.s + (U.key === "ArrowRight" ? 0.01 : U.key === "ArrowLeft" ? -0.01 : 0)));
      o.v = Math.max(0, Math.min(1, o.v + (U.key === "ArrowUp" ? 0.01 : U.key === "ArrowDown" ? -0.01 : 0)));
      r = hslToHexColor(o.h, o.s, o.v);
      S();
    }
  });
  const E = U => {
    if (U.target instanceof Node && !c.contains(U.target) && !e.contains(U.target)) {
      O();
    }
  };
  const R = U => {
    if (U.key === "Escape") {
      U.preventDefault();
      U.stopImmediatePropagation();
      if (h.hidden) {
        O(true);
      } else {
        I(false);
      }
    }
    if (U.key === "Enter" && U.target === m) {
      U.preventDefault();
      d("[data-color-save]").click();
    }
  };
  let L = 0;
  const D = () => {
    b();
    if (c.isConnected) {
      L = requestAnimationFrame(D);
    }
  };
  const O = (U = false) => {
    cancelAnimationFrame(L);
    document.removeEventListener("pointerdown", E, true);
    document.removeEventListener("keydown", R, true);
    c.remove();
    e.setAttribute("aria-expanded", "false");
    if (colorPickerState.active?.anchor === e) {
      colorPickerState.active = null;
    }
    t.onClose?.();
    if (U && e.isConnected) {
      e.focus({
        preventScroll: true
      });
    }
  };
  colorPickerState.active = {
    anchor: e,
    close: O
  };
  document.addEventListener("pointerdown", E, true);
  document.addEventListener("keydown", R, true);
  w();
  S();
  translateDomTree(c);
  b();
  d(`[data-color-swatch="${r}"]`)?.focus({
    preventScroll: true
  });
  L = requestAnimationFrame(D);
}
if (typeof document !== "undefined" && !colorPickerState.installed) {
  colorPickerState.installed = true;
  const t = e => {
    const n = e.target;
    if (!!(n instanceof HTMLInputElement) && !!n.hasAttribute("data-color-picker-input") && !n.disabled && (!(e instanceof KeyboardEvent) || !!["Enter", " "].includes(e.key))) {
      e.preventDefault();
      e.stopPropagation();
      openColorPicker({
        anchor: n,
        value: n.value,
        onChange: i => {
          n.value = i;
          n.style.setProperty("--color-value", i);
          n.dispatchEvent(new Event("input", {
            bubbles: true
          }));
          n.dispatchEvent(new Event("change", {
            bubbles: true
          }));
        }
      });
    }
  };
  document.addEventListener("click", t, true);
  document.addEventListener("keydown", t, true);
}
function countMissedIntervals(t, e, n, i = Date.now()) {
  if (t == null) {
    return 2;
  }
  const r = Number(e);
  const a = r > 0 ? Math.ceil(Math.max(0, i - Number(t)) / r) + 2 : 499;
  return Math.max(2, Math.min(n === "spot" ? 1000 : 499, a));
}

function formatIndexTimestamp(t, e) {
  const n = String(e || "").trim();
  const i = new Date(t * 1000);
  const r = i.getUTCHours();
  const a = i.getUTCMinutes();
  const o = i.getUTCDate();
  const s = i.getUTCMonth() + 1;
  const c = p => String(p).padStart(2, "0");
  const d = `${c(r)}:${c(a)}`;
  const u = `${c(s)}/${c(o)}`;
  if (n === "1" || n === "5") {
    if (a !== 0) {
      return null;
    } else if (r === 0) {
      return u;
    } else {
      return d;
    }
  }
  if (n === "15") {
    if (a !== 0 || r % 6 !== 0) {
      return null;
    } else if (r === 0) {
      return u;
    } else {
      return d;
    }
  }
  if (n === "60") {
    if (a !== 0 || r % 12 !== 0) {
      return null;
    } else if (r === 0) {
      return u;
    } else {
      return d;
    }
  }
  if (n === "240") {
    if (a === 0 && r === 0) {
      return u;
    } else {
      return null;
    }
  }
  if (n === "1D") {
    if (o === 1) {
      return `${i.getUTCFullYear()}/${c(s)}`;
    } else {
      return null;
    }
  }
  const h = /^(\d+)M$/.exec(n);
  if (h) {
    if (Number(h[1]) % 12 === 0) {
      if (s === 1 && o === 1) {
        return String(i.getUTCFullYear());
      } else {
        return null;
      }
    } else if (o === 1) {
      return `${i.getUTCFullYear()}/${c(s)}`;
    } else {
      return null;
    }
  } else {
    return null;
  }
}
async function fetchVolumeHistory(t, e, n) {
  const i = new Map();
  let r = t.end * 1000 - 1;
  const a = parsePeriodToSeconds(t.resolution);
  if (!(a > 0) || !Number.isFinite(t.start) || !Number.isFinite(t.end) || t.end <= t.start) {
    return [];
  }
  for (let o = 0; o < 60 && r >= t.start * 1000; o++) {
    n.throwIfAborted();
    const s = Math.min(1000, Math.ceil((r / 1000 - t.start) / a) + 2);
    const c = await e(s, r);
    n.throwIfAborted();
    const d = c.filter(h => Number.isFinite(h.time) && h.time * 1000 <= r);
    if (!d.length) {
      break;
    }
    for (const h of d) {
      if (h.time >= t.start && h.time < t.end) {
        i.set(h.time, h);
      }
    }
    const u = Math.min(...d.map(h => h.time));
    if (u <= t.start || i.size >= VOLUME_HISTORY_MAX_POINTS) {
      break;
    }
    r = u * 1000 - 1;
  }
  return [...i.values()].sort((o, s) => o.time - s.time);
}
const VOLUME_HISTORY_MAX_POINTS = 50000;
function parsePeriodToSeconds(t) {
  const e = /^(\d+)([SDWM]?)$/.exec(t.toUpperCase());
  if (e) {
    return Number(e[1]) * ({
      S: 1,
      D: 86400,
      W: 604800,
      M: 2592000,
      "": 60
    }[e[2]] ?? 0);
  } else {
    return 0;
  }
}
function addMonthsToTimestamp(t, e) {
  const n = /^(\d+)M$/.exec(e);
  if (n) {
    const i = new Date(t * 1000);
    i.setUTCMonth(i.getUTCMonth() + Number(n[1]));
    return i.getTime() / 1000;
  }
  return t + parsePeriodToSeconds(e);
}
function pickVolumeResolution(t, e, n, i) {
  const r = parsePeriodToSeconds(e);
  const a = t === "fixed-range-volume";
  const o = a ? ["1", "5", "15", "30", "60", "240", "1D"] : ["1", "3", "5", "15", "30", "60", "240", "1D"];
  if (a && (r < 60 || n <= 300)) {
    return "1S";
  } else if (i) {
    return ["1D", "240", "60", "30", "15", "5", "1"].find(s => parsePeriodToSeconds(s) < r) ?? "1";
  } else {
    return o.find(s => Math.ceil(n / parsePeriodToSeconds(s)) < 5000) ?? "1D";
  }
}
function mergeCandleSeries(t, e, n, i = 0) {
  const r = [...new Map(e.filter(c => [c.time, c.open, c.high, c.low, c.close, c.volume].every(Number.isFinite) && c.high >= c.low && c.volume >= 0).map(c => [c.time, c])).values()].sort((c, d) => c.time - d.time);
  const a = [];
  let o = 0;
  let s = 0;
  for (const c of t) {
    const d = addMonthsToTimestamp(c.time, n);
    while (o < r.length && r[o].time < c.time) {
      o++;
    }
    const u = [];
    while (o < r.length && r[o].time < d) {
      u.push(r[o++]);
    }
    const h = u.reduce((m, g) => m + g.volume, 0);
    const p = Math.max(i * 0.51, Math.abs(c.close) * 1e-9, 1e-10);
    if (u.length > 0 && Number.isFinite(c.volume) && Math.abs(h - c.volume) <= Math.max(1e-8, Math.abs(c.volume) * 0.00001) && Math.abs(Math.max(...u.map(m => m.high)) - c.high) <= p && Math.abs(Math.min(...u.map(m => m.low)) - c.low) <= p && Math.abs(u[0].open - c.open) <= p && Math.abs(u.at(-1).close - c.close) <= p) {
      a.push(...u);
      s++;
    } else {
      a.push(c);
    }
  }
  return {
    candles: a,
    covered: s,
    total: t.length
  };
}
class VolumeHistoryCache {
  entries = new Map();
  context = "";
  disposed = false;
  wake;
  wakeAt = Infinity;
  loader;
  changed;
  now;
  constructor(e, n, i = () => Date.now()) {
    this.loader = e;
    this.changed = n;
    this.now = i;
  }
  useContext(e) {
    if (e !== this.context) {
      this.context = e;
      for (const n of this.entries.values()) {
        n.controller?.abort();
      }
      this.entries.clear();
      clearTimeout(this.wake);
      this.wake = undefined;
      this.wakeAt = Infinity;
    }
  }
  get(e, n, i, r, a = true) {
    const o = this.now();
    const s = e.end * 1000 > o;
    const c = `${e.market}|${i}|${e.resolution}|${e.start}|${s ? "live" : e.end}`;
    let d = this.entries.get(c);
    const u = parsePeriodToSeconds(e.resolution);
    if (!d && a && !this.disposed && (d = {
      request: e,
      updated: 0,
      live: s
    }, this.entries.set(c, d), this.entries.size > 24)) {
      const f = this.entries.keys().next().value;
      this.entries.get(f)?.controller?.abort();
      this.entries.delete(f);
    }
    if (d && a && !d.controller && !this.disposed && [...this.entries.values()].filter(f => f.controller).length < 2 && (d.updated === 0 || o - d.updated >= (d.error ? 60000 : s ? 5000 : Infinity))) {
      const f = new AbortController();
      d.controller = f;
      d.request = e;
      const m = d;
      const g = d.result?.candles.length && s ? Math.max(e.start, Math.min(n.at(-1)?.time ?? e.start, d.result.candles.at(-1).time)) : e.start;
      const _ = {
        ...e,
        start: g,
        end: Math.min(e.end, o / 1000 + 1)
      };
      const y = Math.ceil((_.end - _.start) / u);
      (u > 0 && y > 0 && y <= VOLUME_HISTORY_MAX_POINTS ? Promise.resolve().then(() => this.loader(_, f.signal)) : Promise.reject(new Error("VOLUME_HISTORY_RANGE_UNAVAILABLE"))).then(b => {
        if (f.signal.aborted || this.disposed || this.entries.get(c) !== m) {
          return;
        }
        const S = m.result?.candles.filter(T => T.time < _.start) ?? [];
        const M = [...new Map([...S, ...b.candles].filter(T => T.time >= e.start && T.time < _.end).map(T => [T.time, T])).values()].sort((T, I) => T.time - I.time);
        m.result = {
          candles: M,
          tickSize: b.tickSize ?? m.result?.tickSize
        };
        m.error = M.length ? undefined : "VOLUME_HISTORY_UNAVAILABLE";
      }).catch(b => {
        if (!f.signal.aborted) {
          m.error = String(b);
        }
      }).finally(() => {
        if (!f.signal.aborted && !this.disposed && this.entries.get(c) === m) {
          m.controller = undefined;
          m.updated = this.now();
          this.changed();
          if (s || m.error) {
            this.scheduleWake(m.error ? 60000 : 5000);
          }
        }
      });
    }
    const h = d?.result?.tickSize ?? r;
    const p = mergeCandleSeries(n, d?.result?.candles ?? [], i, h);
    return {
      ...p,
      tickSize: h,
      resolution: e.resolution,
      state: p.covered === n.length && n.length > 0 ? "lower" : p.covered ? "mixed" : d?.controller ? "loading" : "chart"
    };
  }
  scheduleWake(e) {
    const n = this.now() + e;
    if (this.wake === undefined || !(this.wakeAt <= n)) {
      clearTimeout(this.wake);
      this.wakeAt = n;
      this.wake = setTimeout(() => {
        this.wake = undefined;
        this.wakeAt = Infinity;
        if (!this.disposed) {
          this.changed();
        }
      }, e);
    }
  }
  destroy() {
    this.disposed = true;
    for (const e of this.entries.values()) {
      e.controller?.abort();
    }
    this.entries.clear();
    clearTimeout(this.wake);
  }
}
const INDICATOR_THEME_COLORS = {
  blue: ["#2568c4", "#62a5ff"],
  yellow: ["#986800", "#ffc342"],
  purple: ["#9956b3", "#dd90ed"],
  green: ["#168572", "#42d4b0"],
  red: ["#ce4053", "#fa8190"],
  teal: ["#1fc5a7", "#40d9bd"],
  orange: ["#ffb400", "#ffc342"],
  bar: ["#2eb35b", "#2eb35b"],
  vpvr: ["#5b95e5", "#5b95e5"]
};
const INDICATOR_SERIES_COLOR_KEYS = {
  "main:ma": {
    short: "blue",
    medium: "yellow",
    long: "purple",
    extraLong: "green",
    ultraLong: "red"
  },
  "main:ema": {
    short: "blue",
    medium: "yellow",
    long: "purple",
    extraLong: "green",
    ultraLong: "red"
  },
  "main:boll": {
    upper: "blue",
    middle: "yellow",
    lower: "purple"
  },
  "main:td": {
    buy: "green",
    sell: "red"
  },
  "main:bbi": {
    bbi: "blue"
  },
  "main:vpvr": {
    volume: "vpvr",
    poc: "vpvr"
  },
  "sub:volume": {
    volume: "bar",
    ma5: "teal",
    ma10: "orange"
  },
  "sub:macd": {
    histogram: "bar",
    dif: "teal",
    dea: "orange"
  },
  "sub:rsi": {
    rsi: "blue"
  },
  "sub:obv": {
    obv: "blue"
  },
  "sub:kdj": {
    k: "blue",
    d: "yellow",
    j: "purple"
  },
  "sub:adx": {
    positiveDi: "blue",
    negativeDi: "yellow",
    adx: "purple"
  }
};
function resolveIndicatorSeriesColor(t, e) {
  const n = /^indicator\.([^.]+)\.series\.([^.]+)\.color$/.exec(t);
  const i = n && INDICATOR_SERIES_COLOR_KEYS[n[1]]?.[n[2]];
  if (i) {
    return INDICATOR_THEME_COLORS[i][e ? 1 : 0];
  } else {
    return null;
  }
}

function createChartEngine(t, e, n) {
  const i = new Bge(t, new Oge(n ?? {}));
  if (e) {
    i.setMarkers(e);
  }
  return i;
}
const BASE_SERIES_DEFAULT_OPTIONS = {
  ...PG,
  ...Che
};
function isValidOhlcCandle(t) {
  return !!t && !!Number.isFinite(t.time) && !!Number.isFinite(t.high) && !!Number.isFinite(t.low);
}
function computeCandleIndexRange(t, e) {
  if (!t.length || !e || !Number.isFinite(e.from) || !Number.isFinite(e.to)) {
    return null;
  }
  const n = Math.min(e.from, e.to);
  const i = Math.max(e.from, e.to);
  const r = Math.max(0, Math.ceil(n - 0.5));
  const a = Math.min(t.length - 1, Math.floor(i + 0.5));
  if (r > a) {
    return null;
  }
  let o = null;
  let s = null;
  for (let c = r; c <= a; c += 1) {
    const d = t[c];
    if (isValidOhlcCandle(d)) {
      if (!o || d.high > o.high) {
        o = d;
      }
      if (!s || d.low < s.low) {
        s = d;
      }
    }
  }
  if (o && s) {
    return {
      high: o,
      low: s
    };
  } else {
    return null;
  }
}
function decideLabelSide(t, e, n) {
  const r = t + 4 + n <= e;
  const a = t - 4 - n >= 0;
  if (t <= e / 2) {
    if (r) {
      return "right";
    }
    if (a) {
      return "left";
    }
  } else {
    if (a) {
      return "left";
    }
    if (r) {
      return "right";
    }
  }
  if (t <= e / 2) {
    return "right";
  } else {
    return "left";
  }
}
function clampNumberBounded(t, e, n) {
  return Math.min(Math.max(t, e), Math.max(e, n));
}
class DrawingLabelOverlay {
  options;
  layer;
  highLabel;
  lowLabel;
  animationFrame = null;
  destroyed = false;
  constructor(e) {
    this.options = e;
    const n = e.root.ownerDocument;
    this.layer = n.createElement("div");
    this.layer.className = "trading-market-extrema-layer";
    this.layer.dataset.marketExtremaLayer = "";
    this.layer.setAttribute("aria-hidden", "true");
    this.highLabel = n.createElement("span");
    this.highLabel.className = "trading-market-extrema-label high";
    this.highLabel.dataset.marketExtrema = "high";
    this.highLabel.hidden = true;
    this.lowLabel = n.createElement("span");
    this.lowLabel.className = "trading-market-extrema-label low";
    this.lowLabel.dataset.marketExtrema = "low";
    this.lowLabel.hidden = true;
    this.layer.append(this.highLabel, this.lowLabel);
    e.root.append(this.layer);
  }
  schedule() {
    if (this.destroyed || this.animationFrame !== null) {
      return;
    }
    const e = this.options.root.ownerDocument.defaultView;
    if (e) {
      this.animationFrame = e.requestAnimationFrame(() => {
        this.animationFrame = null;
        this.update();
      });
    }
  }
  update() {
    if (this.destroyed) {
      return;
    }
    const e = this.options.getChart();
    const n = this.options.getSeries();
    if (!e || !n) {
      this.clear();
      return;
    }
    const i = computeCandleIndexRange(this.options.getCandles(), e.timeScale().getVisibleLogicalRange());
    if (!i) {
      this.clear();
      return;
    }
    const r = Math.max(e.timeScale().width(), 1);
    const a = Math.max(e.panes()[0]?.getHeight() ?? 1, 1);
    this.paintLabel(this.highLabel, i.high, "high", r, a, e, n);
    this.paintLabel(this.lowLabel, i.low, "low", r, a, e, n);
  }
  clear() {
    this.highLabel.hidden = true;
    this.lowLabel.hidden = true;
  }
  destroy() {
    if (this.destroyed) {
      return;
    }
    this.destroyed = true;
    const e = this.options.root.ownerDocument.defaultView;
    if (this.animationFrame !== null && e) {
      e.cancelAnimationFrame(this.animationFrame);
    }
    this.animationFrame = null;
    this.layer.remove();
  }
  paintLabel(e, n, i, r, a, o, s) {
    const c = i === "high" ? n.high : n.low;
    const d = Number(o.timeScale().timeToCoordinate(n.time + (this.options.timeOffsetSeconds ?? 0)));
    const u = Number(s.priceToCoordinate(c));
    if (!Number.isFinite(d) || !Number.isFinite(u) || d < 0 || d > r) {
      e.hidden = true;
      return;
    }
    const h = this.options.formatPrice(c);
    const p = Math.max(46, h.length * 7 + 22);
    const f = decideLabelSide(d, r, p);
    const m = f === "right" ? `← ${h}` : `${h} →`;
    if (e.textContent !== m) {
      e.textContent = m;
    }
    e.hidden &&= false;
    if (e.dataset.side !== f) {
      e.dataset.side = f;
    }
    const g = clampNumberBounded(d + (f === "right" ? 4 : -4), 2, r - 2);
    e.style.left = `${g}px`;
    e.style.maxWidth = `${Math.max(0, f === "right" ? r - g - 2 : g - 2)}px`;
    e.style.transform = `translate(${f === "right" ? "0" : "-100%"}, -50%)`;
    e.style.top = `${clampNumberBounded(u, 38, a - 10)}px`;
  }
}
const DRAWING_VISIBILITY_STORAGE_PREFIX = "Velune.drawing-visibility.v1.";
const DRAWING_VISIBILITY_LEGACY_PREFIX = "Velune.trading-market.drawing-visibility.v1.";
const DRAWING_VISIBILITY_EVENT_NAME = "Velune-drawing-visibility-changed";
function stripSplitPaneSuffix(t) {
  return t.replace(/::split-pane:\d+$/, "");
}
function buildDrawingIdentityKey(t) {
  return JSON.stringify([t.symbol, t.drawingScope || "main", t.id]);
}
class DrawingVisibilityStore {
  session;
  state;
  onChange;
  constructor(e, n) {
    this.session = e.trim() || "velune-unassigned";
    this.state = this.read();
    this.onChange = n;
    window.addEventListener(DRAWING_VISIBILITY_EVENT_NAME, this.receive);
  }
  readSession(e) {
    try {
      let raw = window.localStorage.getItem(DRAWING_VISIBILITY_STORAGE_PREFIX + encodeURIComponent(e));
      if (raw === null) {
        const legacyRaw = window.localStorage.getItem(DRAWING_VISIBILITY_LEGACY_PREFIX + encodeURIComponent(e));
        if (legacyRaw !== null) {
          raw = legacyRaw;
          try {
            window.localStorage.setItem(DRAWING_VISIBILITY_STORAGE_PREFIX + encodeURIComponent(e), legacyRaw);
          } catch {}
        }
      }
      const n = JSON.parse(raw || "{}");
      return {
        strategyHidden: n.strategyHidden === true,
        manualHidden: n.manualHidden === true,
        hidden: Array.isArray(n.hidden) ? [...new Set(n.hidden.filter(i => typeof i == "string"))] : []
      };
    } catch {
      return {
        strategyHidden: false,
        manualHidden: false,
        hidden: []
      };
    }
  }
  read() {
    const e = this.readSession(this.session);
    const n = this.readSession(stripSplitPaneSuffix(this.session));
    return {
      ...e,
      strategyHidden: n.strategyHidden,
      manualHidden: n.manualHidden
    };
  }
  save() {
    try {
      window.localStorage.setItem(DRAWING_VISIBILITY_STORAGE_PREFIX + encodeURIComponent(this.session), JSON.stringify(this.state));
      const e = stripSplitPaneSuffix(this.session);
      if (e !== this.session) {
        window.localStorage.setItem(DRAWING_VISIBILITY_STORAGE_PREFIX + encodeURIComponent(e), JSON.stringify({
          ...this.readSession(e),
          ...this.layers()
        }));
      }
    } catch {}
    window.dispatchEvent(new CustomEvent(DRAWING_VISIBILITY_EVENT_NAME, {
      detail: {
        session: this.session,
        state: this.state
      }
    }));
  }
  receive = e => {
    const n = e.detail;
    if (stripSplitPaneSuffix(n.session) === stripSplitPaneSuffix(this.session)) {
      this.state = {
        strategyHidden: n.state.strategyHidden,
        manualHidden: n.state.manualHidden,
        hidden: n.session === this.session ? [...n.state.hidden] : this.state.hidden
      };
      this.onChange();
    }
  };
  get strategyHidden() {
    return this.state.strategyHidden;
  }
  get manualHidden() {
    return this.state.manualHidden;
  }
  layers() {
    return {
      strategyHidden: this.strategyHidden,
      manualHidden: this.manualHidden
    };
  }
  setLayers(e) {
    const n = {
      ...this.layers(),
      ...e
    };
    if (n.strategyHidden !== this.strategyHidden || n.manualHidden !== this.manualHidden) {
      this.state = {
        ...this.state,
        ...n
      };
      this.save();
    }
  }
  toggleAi() {
    this.setLayers({
      strategyHidden: !this.strategyHidden
    });
  }
  isHidden(e) {
    return this.state.hidden.includes(buildDrawingIdentityKey(e));
  }
  toggle(e) {
    const n = buildDrawingIdentityKey(e);
    const i = this.isHidden(e);
    this.state.hidden = this.state.hidden.filter(r => r !== n);
    if (!i) {
      this.state.hidden.push(n);
    }
    this.save();
  }
  latestHidden(e) {
    const n = new Map(e.map(i => [buildDrawingIdentityKey(i), i]));
    for (let i = this.state.hidden.length - 1; i >= 0; i--) {
      const r = n.get(this.state.hidden[i]);
      if (r) {
        return r;
      }
    }
  }
  switchSession(e, n) {
    e = e.trim() || "velune-unassigned";
    if (e !== this.session) {
      this.session = e;
      if (n) {
        this.save();
      } else {
        this.state = this.read();
      }
    }
  }
  destroy() {
    window.removeEventListener(DRAWING_VISIBILITY_EVENT_NAME, this.receive);
  }
}
class DeferredCancel {
  frame = null;
  pending = null;
  paint;
  constructor(e) {
    this.paint = e;
  }
  schedule = e => {
    this.pending = {
      value: e
    };
    if (this.frame === null) {
      this.frame = window.requestAnimationFrame(() => {
        this.frame = null;
        const n = this.pending;
        this.pending = null;
        if (n) {
          this.paint(n.value);
        }
      });
    }
  };
  cancel() {
    if (this.frame !== null) {
      window.cancelAnimationFrame(this.frame);
    }
    this.frame = null;
    this.pending = null;
  }
}
const seriesSourceCache = new WeakMap();
function getCachedSeriesBySource(t, e) {
  const n = seriesSourceCache.get(t);
  if (n?.source === e) {
    return n;
  } else {
    return undefined;
  }
}
class IndicatorCalculationCache {
  source = [];
  times = [];
  input = [];
  entries = new Map();
  revision = 0;
  changedFrom = 0;
  update(e, n) {
    let i = 0;
    while (i < e.length && i < this.input.length && Object.is(e[i], this.input[i]) && n[i]?.time === this.times[i]) {
      i++;
    }
    this.changedFrom = i;
    this.source = n;
    this.revision++;
    for (const [r, a] of this.entries) {
      if (a.revision < this.revision - 1) {
        this.entries.delete(r);
      }
    }
    this.input.length = this.times.length = e.length;
    for (let r = i; r < e.length; r++) {
      this.input[r] = e[r];
      this.times[r] = n[r]?.time;
    }
  }
  entry(e) {
    let n = this.entries.get(e);
    if (!n) {
      n = {
        revision: 0,
        values: [],
        sums: []
      };
      this.entries.set(e, n);
    }
    const i = n.revision === this.revision ? this.input.length : n.revision === this.revision - 1 ? this.changedFrom : 0;
    n.values.length = n.sums.length = this.input.length;
    n.revision = this.revision;
    seriesSourceCache.set(n.values, {
      source: this.source,
      revision: this.revision,
      from: this.changedFrom
    });
    return {
      entry: n,
      from: i
    };
  }
  sma(e, n = false) {
    const {
      entry: i,
      from: r
    } = this.entry(`sma:${e}:${n}`);
    const {
      values: a,
      sums: o
    } = i;
    for (let s = r; s < this.input.length; s++) {
      a[s] = Number.NaN;
      if (e <= 0 || s < e - 1) {
        continue;
      }
      let c = 0;
      if (!n && s > e - 1) {
        c = o[s - 1] + (this.input[s] - this.input[s - e]);
      } else {
        for (let d = s - e + 1; d <= s; d++) {
          c += n && !Number.isFinite(this.input[d]) ? Number.NaN : this.input[d];
        }
      }
      o[s] = c;
      a[s] = c / e;
    }
    return a;
  }
  ema(e, n = false) {
    const {
      entry: i,
      from: r
    } = this.entry(`ema:${e}:${n}`);
    const {
      values: a
    } = i;
    const o = n ? this.input.findIndex(Number.isFinite) : 0;
    const s = o + e - 1;
    const c = 2 / (e + 1);
    for (let d = r; d < this.input.length; d++) {
      a[d] = Number.NaN;
      if (!(o < 0) && !(e <= 0) && !(d < s)) {
        if (d === s) {
          let u = 0;
          for (let h = o; h <= s; h++) {
            u += n && !Number.isFinite(this.input[h]) ? Number.NaN : this.input[h];
          }
          a[d] = u / e;
        } else if (!n || Number.isFinite(this.input[d])) {
          a[d] = this.input[d] * c + a[d - 1] * (1 - c);
        }
      }
    }
    return a;
  }
  boll(e, n, i = false) {
    const r = this.sma(e, i);
    const a = this.entry(`boll-upper:${e}:${n}:${i}`);
    const o = this.entry(`boll-lower:${e}:${n}:${i}`);
    for (let s = a.from; s < this.input.length; s++) {
      let c = 0;
      for (let u = Math.max(0, s - e + 1); u <= s; u++) {
        c += (this.input[u] - r[s]) ** 2;
      }
      const d = Math.sqrt(c / e) * n;
      a.entry.values[s] = r[s] + d;
      o.entry.values[s] = r[s] - d;
    }
    return {
      upper: a.entry.values,
      middle: r,
      lower: o.entry.values
    };
  }
  bbi(e, n = false) {
    const i = e.map(o => this.sma(o, n));
    const {
      entry: r,
      from: a
    } = this.entry(`bbi:${e.join(",")}:${n}`);
    for (let o = a; o < this.input.length; o++) {
      let s = 0;
      for (const c of i) {
        const d = c[o];
        s += Number.isFinite(d) ? d : Number.NaN;
      }
      r.values[o] = s / i.length;
    }
    return r.values;
  }
}
class HollowHistogramSeries {
  data = null;
  renderer() {
    return this;
  }
  update(e) {
    this.data = e;
  }
  defaultOptions() {
    return {
      ...BASE_SERIES_DEFAULT_OPTIONS
    };
  }
  priceValueBuilder(e) {
    return [0, e.value];
  }
  isWhitespace(e) {
    return !("value" in e) || !Number.isFinite(e.value);
  }
  draw(...[e, n]) {
    const i = this.data;
    if (!i?.visibleRange) {
      return;
    }
    const r = n(0);
    if (r === null || !Number.isFinite(r)) {
      return;
    }
    const {
      from: a,
      to: o
    } = i.visibleRange;
    e.useBitmapCoordinateSpace(({
      context: s,
      horizontalPixelRatio: c,
      verticalPixelRatio: d
    }) => {
      const u = i.barSpacing * (i.conflationFactor || 1) * c;
      const h = u <= 1 ? 0 : Math.max(1, Math.floor(c));
      const p = Math.max(1, Math.round(u) - h);
      const f = Math.max(1, Math.round(c));
      const m = Math.max(1, Math.round(d));
      const g = Math.round(r * d);
      s.save();
      for (let _ = Math.max(0, a); _ < Math.min(o, i.bars.length); _++) {
        const y = i.bars[_];
        const w = n(y.originalData.value);
        if (w === null || !Number.isFinite(w)) {
          continue;
        }
        const b = Math.round(w * d);
        const S = Math.round(y.x * c) - Math.floor(p / 2);
        const M = Math.min(b, g);
        const T = Math.max(m, Math.abs(b - g) + 1);
        s.fillStyle = y.barColor;
        if (p <= f * 2 || T <= m * 2) {
          s.fillRect(S, M, p, T);
        } else {
          s.fillRect(S, M, p, m);
          s.fillRect(S, M + T - m, p, m);
          s.fillRect(S, M + m, f, T - m * 2);
          s.fillRect(S + p - f, M + m, f, T - m * 2);
        }
      }
      s.restore();
    });
  }
  destroy() {
    this.data = null;
  }
}
function renderVeluneSelect(t) {
  const e = t.options.find(d => d.value === t.value) || t.options.find(d => !d.disabled) || t.options[0] || {
    value: t.value,
    label: t.value
  };
  const n = ["velune-select", t.className, t.disabled ? "disabled" : ""].filter(Boolean).join(" ");
  const i = Object.entries(t.inputAttributes || {}).map(([d, u]) => u === false ? "" : u === true ? escapeHtmlWithBackticks(d) : `${escapeHtmlWithBackticks(d)}="${escapeHtmlWithBackticks(u)}"`).filter(Boolean).join(" ");
  const r = `${t.id}-trigger`;
  const a = `${t.id}-menu`;
  const o = `${t.id}-label`;
  const s = `${t.id}-value`;
  const c = t.translateLabels === false ? " data-i18n-skip translate=\"no\"" : "";
  return `
    <span class="${n}" data-velune-select>
      <input type="hidden" value="${escapeHtmlWithBackticks(e.value)}" ${i} />
      <span id="${escapeHtmlWithBackticks(o)}" class="velune-select-sr-label">${escapeHtmlText(t.ariaLabel)}</span>
      <button
        type="button"
        id="${escapeHtmlWithBackticks(r)}"
        class="velune-select-trigger"
        data-velune-select-trigger
        aria-labelledby="${escapeHtmlWithBackticks(o)} ${escapeHtmlWithBackticks(s)}"
        aria-haspopup="listbox"
        aria-expanded="false"
        aria-controls="${escapeHtmlWithBackticks(a)}"
        ${t.disabled ? "disabled" : ""}
      >
        <span id="${escapeHtmlWithBackticks(s)}" data-velune-select-label${c}>${escapeHtmlText(e.label)}</span>
        <svg viewBox="0 0 16 16" aria-hidden="true" focusable="false"><path d="m4 6 4 4 4-4" /></svg>
      </button>
      <span
        id="${escapeHtmlWithBackticks(a)}"
        class="velune-select-menu"
        data-velune-select-menu
        role="listbox"
        aria-labelledby="${escapeHtmlWithBackticks(o)}"
        hidden
      >
        ${t.options.map(d => {
    const u = d.value === e.value;
    return `
            <button
              type="button"
              class="velune-select-option ${u ? "selected" : ""}"
              data-velune-select-value="${escapeHtmlWithBackticks(d.value)}"
              data-velune-select-option-label="${escapeHtmlWithBackticks(d.label)}"${c}
              role="option"
              aria-selected="${u ? "true" : "false"}"
              tabindex="-1"
              ${d.disabled ? "disabled" : ""}
            >${escapeHtmlText(d.label)}</button>
          `;
  }).join("")}
      </span>
    </span>
  `;
}
function bindVeluneSelectBehavior(t) {
  const e = [...t.querySelectorAll("[data-velune-select]")];
  if (!e.length) {
    return;
  }
  const n = h => h.querySelector("[data-velune-select-trigger]");
  const i = h => h.querySelector("[data-velune-select-menu]");
  const r = h => [...h.querySelectorAll("[data-velune-select-value]")];
  const a = h => [...h.querySelectorAll("[data-velune-select-value]:not(:disabled)")];
  const o = (h, p = false) => {
    const f = n(h);
    const m = i(h);
    h.classList.remove("open", "opens-above");
    f?.setAttribute("aria-expanded", "false");
    if (m) {
      m.hidden = true;
    }
    if (p) {
      f?.focus();
    }
  };
  const s = (h = null) => {
    e.forEach(p => {
      if (p !== h) {
        o(p);
      }
    });
  };
  const c = (h, p) => {
    const f = a(h);
    (p === "first" ? f[0] : p === "last" ? f.at(-1) : f.find(g => g.getAttribute("aria-selected") === "true") || f[0])?.focus();
  };
  const d = (h, p) => {
    const f = n(h);
    const m = i(h);
    if (!f || !m || f.disabled) {
      return;
    }
    s(h);
    h.classList.add("open");
    f.setAttribute("aria-expanded", "true");
    m.hidden = false;
    const g = f.getBoundingClientRect();
    const _ = m.getBoundingClientRect().height;
    let y = 0;
    let w = window.innerHeight;
    let b = h.parentElement;
    while (b) {
      const T = getComputedStyle(b);
      if (["auto", "scroll", "hidden", "clip"].includes(T.overflowY)) {
        const I = b.getBoundingClientRect();
        y = Math.max(y, I.top);
        w = Math.min(w, I.bottom);
      }
      b = b.parentElement;
    }
    const S = g.top - y;
    const M = w - g.bottom;
    h.classList.toggle("opens-above", M < _ + 6 && S > M);
    if (p) {
      window.requestAnimationFrame(() => {
        if (h.isConnected) {
          c(h, p);
        }
      });
    }
  };
  const u = (h, p) => {
    const f = h.querySelector("input[type=\"hidden\"]");
    const m = h.querySelector("[data-velune-select-label]");
    const g = p.dataset.VeluneSelectValue;
    if (!f || g === undefined || p.disabled) {
      return;
    }
    const _ = p.dataset.VeluneSelectOptionLabel || p.textContent?.trim() || g;
    f.value = g;
    if (m) {
      m.textContent = _;
    }
    r(h).forEach(y => {
      const w = y === p;
      y.classList.toggle("selected", w);
      y.setAttribute("aria-selected", w ? "true" : "false");
    });
    o(h, true);
    f.dispatchEvent(new Event("change", {
      bubbles: true
    }));
  };
  e.forEach(h => {
    const p = n(h);
    const f = i(h);
    if (!!p && !!f) {
      p.addEventListener("click", () => {
        if (h.classList.contains("open")) {
          o(h);
        } else {
          d(h);
        }
      });
      p.addEventListener("keydown", m => {
        if (m.key === "ArrowDown" || m.key === "ArrowUp" || m.key === "Home" || m.key === "End") {
          m.preventDefault();
          const g = m.key === "ArrowUp" || m.key === "End" ? "last" : m.key === "Home" ? "first" : "selected";
          d(h, g);
        } else if (m.key === "Escape" && h.classList.contains("open")) {
          m.preventDefault();
          o(h);
        }
      });
      f.addEventListener("mousedown", m => {
        const g = m.target?.closest("[data-velune-select-value]");
        if (!!g && !g.disabled && !!h.contains(g)) {
          m.preventDefault();
        }
      });
      f.addEventListener("click", m => {
        const g = m.target?.closest("[data-velune-select-value]");
        if (g && h.contains(g)) {
          u(h, g);
        }
      });
      f.addEventListener("keydown", m => {
        const g = a(h);
        const _ = m.target?.closest("[data-velune-select-value]");
        const y = _ ? g.indexOf(_) : -1;
        if (m.key === "Escape") {
          m.preventDefault();
          o(h, true);
        } else if (m.key === "Tab") {
          o(h);
        } else if (m.key === "Enter" || m.key === " ") {
          if (!_) {
            return;
          }
          m.preventDefault();
          u(h, _);
        } else if (["ArrowDown", "ArrowUp", "Home", "End"].includes(m.key)) {
          m.preventDefault();
          const w = m.key === "Home" ? 0 : m.key === "End" ? g.length - 1 : m.key === "ArrowDown" ? (y + 1 + g.length) % g.length : (y - 1 + g.length) % g.length;
          g[w]?.focus();
        }
      });
      h.addEventListener("focusout", () => {
        queueMicrotask(() => {
          if (h.isConnected && !h.contains(document.activeElement)) {
            o(h);
          }
        });
      });
    }
  });
  t.addEventListener("click", h => {
    const p = h.target;
    if (!(p instanceof Element) || !p.closest("[data-velune-select]")) {
      s();
    }
  });
}
function escapeHtmlText(t) {
  return String(t ?? "").replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll("\"", "&quot;").replaceAll("'", "&#39;");
}
function escapeHtmlWithBackticks(t) {
  return escapeHtmlText(t).replaceAll("`", "&#96;");
}
const seriesDataCache = new WeakMap();
const seriesIncrementalState = new WeakMap();
function runWithBatchedUpdates(t, e) {
  const n = t;
  if (n?.VeluneBatchUpdates) {
    return n.VeluneBatchUpdates(e);
  } else {
    return e();
  }
}
function isCandleShallowEqual(t, e) {
  if (t === e) {
    return true;
  }
  for (const n in t) {
    if (n !== "_internal_originalTime" && !Object.is(t[n], e[n])) {
      return false;
    }
  }
  for (const n in e) {
    if (n !== "_internal_originalTime" && !(n in t)) {
      return false;
    }
  }
  return true;
}
function omitInternalTimeField(t) {
  const {
    _internal_originalTime: e,
    ...n
  } = t;
  return n;
}
function updateCachedSeries(t, e, n, i) {
  const r = seriesDataCache.get(t);
  const a = e.map((o, s) => {
    const c = r?.[s];
    const d = o.time + n;
    if (c?.time === d && c.color === undefined && c.borderColor === undefined && c.wickColor === undefined && (i ? c.value === o.close && c.open === undefined : c.open === o.open && c.high === o.high && c.low === o.low && c.close === o.close && c.value === undefined)) {
      return c;
    } else if (i) {
      return {
        time: d,
        value: o.close
      };
    } else {
      return {
        time: d,
        open: o.open,
        high: o.high,
        low: o.low,
        close: o.close
      };
    }
  });
  resetSeriesCache(t, a);
}
function applySeriesUpdates(t, e, n) {
  if (!t) {
    return;
  }
  const i = seriesDataCache.get(t);
  resetSeriesCache(t, e.map((r, a) => {
    const o = r.time + n;
    const s = i?.[a];
    if (s?.time === o && s.value === undefined) {
      return s;
    } else {
      return {
        time: o
      };
    }
  }));
}
function appendSeriesIncrementally(t, e, n, i, r) {
  const a = !r && getCachedSeriesBySource(n, e);
  const o = seriesIncrementalState.get(t);
  if (a && o?.values === n && o.revision === a.revision - 1 && o.offset === i && n.length >= o.length && a.from >= o.length - 1) {
    const d = seriesDataCache.get(t)?.at(-1);
    let u = false;
    for (let h = a.from; d && h < e.length; h++) {
      if (e[h].time + i === d.time && !Number.isFinite(n[h])) {
        u = true;
      }
    }
    if (!u) {
      for (let h = a.from; h < n.length; h++) {
        if (Number.isFinite(n[h]) && e[h]) {
          updateLastCandleIfChanged(t, {
            time: e[h].time + i,
            value: n[h]
          });
        }
      }
      seriesIncrementalState.set(t, {
        values: n,
        revision: a.revision,
        length: n.length,
        offset: i
      });
      return;
    }
  }
  const s = seriesDataCache.get(t);
  const c = [];
  for (let d = 0; d < n.length; d++) {
    const u = n[d];
    const h = e[d];
    if (!Number.isFinite(u) || !h) {
      continue;
    }
    const p = h.time + i;
    const f = r?.[d];
    const m = s?.[c.length];
    c.push(m && m.time === p && m.value === u && m.color === f ? m : {
      time: p,
      value: u,
      ...(f ? {
        color: f
      } : {})
    });
  }
  resetSeriesCache(t, c);
  if (a) {
    seriesIncrementalState.set(t, {
      values: n,
      revision: a.revision,
      length: n.length,
      offset: i
    });
  }
}
function resetSeriesCache(t, e) {
  if (!t) {
    return;
  }
  seriesIncrementalState.delete(t);
  const n = seriesDataCache.get(t);
  let i = 0;
  if (n) {
    while (i < n.length && i < e.length && isCandleShallowEqual(n[i], e[i])) {
      i++;
    }
    if (i === n.length && i === e.length) {
      return;
    }
  }
  const r = n?.at(-1);
  if (n && r && typeof r.time == "number" && e.length >= n.length && i >= n.length - 1 && e[n.length - 1].time === r.time) {
    for (let o = i; o < e.length; o++) {
      const s = omitInternalTimeField(e[o]);
      t.update({
        ...s
      });
      n[o] = s;
    }
  } else {
    const o = e.map(omitInternalTimeField);
    t.setData(o.map(s => ({
      ...s
    })));
    seriesDataCache.set(t, o);
  }
}
function updateLastCandleIfChanged(t, e) {
  const n = seriesDataCache.get(t);
  const i = n?.at(-1);
  if (i && i.time === e.time && isCandleShallowEqual(i, e)) {
    return;
  }
  const r = omitInternalTimeField(e);
  t.update({
    ...r
  });
  if (n) {
    if (i?.time === e.time) {
      n[n.length - 1] = r;
    } else if (!i || e.time > i.time) {
      n.push(r);
    } else {
      seriesDataCache.delete(t);
    }
  }
}
function binarySearchCandleIndex(t, e) {
  if (!Number.isFinite(e)) {
    return -1;
  }
  let n = 0;
  let i = t.length - 1;
  while (n <= i) {
    const r = n + i >>> 1;
    const a = t[r].time;
    if (a === e) {
      return r;
    }
    if (a < e) {
      n = r + 1;
    } else {
      i = r - 1;
    }
  }
  return -1;
}
const namedCacheRegistry = new WeakMap();
function getOrCreateNamedCache(t, e, n) {
  let i = namedCacheRegistry.get(t);
  if (!i) {
    namedCacheRegistry.set(t, i = new Map());
  }
  let r = i.get(e);
  if (!r) {
    i.set(e, r = new Map());
  }
  const a = new Set(n.map(s => s.id));
  for (const [s, c] of r) {
    if (!a.has(s)) {
      c.element.remove();
      r.delete(s);
    }
  }
  for (const s of n) {
    let c = r.get(s.id);
    if (!c) {
      const d = t.ownerDocument.createElement("div");
      d.className = "trading-market-main-indicator-legend";
      d.setAttribute(e, s.id);
      const u = t.ownerDocument.createElement("strong");
      d.append(u);
      r.set(s.id, c = {
        element: d,
        title: u,
        values: []
      });
    }
    for (c.title.textContent !== s.title && (c.title.textContent = s.title); c.values.length > s.items.length;) {
      c.values.pop().remove();
    }
    s.items.forEach((d, u) => {
      let h = c.values[u];
      if (!h) {
        h = t.ownerDocument.createElement("span");
        c.values.push(h);
        c.element.append(h);
      }
      if (h.textContent !== d.text) {
        h.textContent = d.text;
      }
      if (h.style.getPropertyValue("--main-indicator-series-color") !== d.color) {
        h.style.setProperty("--main-indicator-series-color", d.color);
      }
    });
  }
  let o = t.firstElementChild;
  for (const s of n) {
    const c = r.get(s.id).element;
    if (c !== o) {
      t.insertBefore(c, o);
    }
    o = c.nextElementSibling;
  }
}
const isRangeMeasureTool = t => ["price-range", "date-range", "date-price-range"].includes(t);
const bk = t => t.textBackgroundColor ?? "#2962ff26";
function formatDurationChinese(t) {
  let e = Math.abs(Math.round(t));
  const n = [];
  for (const [i, r] of [[86400, "天"], [3600, "小时"], [60, "分钟"], [1, "秒"]]) {
    const a = Math.floor(e / i);
    if (a) {
      n.push(translateWithEnglishFallback(`${a}${r}`));
    }
    e %= i;
  }
  return n.join(" ") || translateWithEnglishFallback("0秒");
}
const bh = (t, e) => (Math.abs(t) < 10 ** -e * 0.5 ? 0 : t).toLocaleString("en-US", {
  minimumFractionDigits: e,
  maximumFractionDigits: e
}).replace("-", "−");
function describeCandleWindow(t) {
  const {
    start: e,
    end: n,
    candles: i
  } = t;
  const r = Math.max(0, Math.min(12, t.precision ?? 2));
  const a = t.minMove && t.minMove > 0 ? t.minMove : 10 ** -r;
  const o = n.price - e.price;
  const s = e.price === 0 ? null : o / e.price * 100;
  let c = 0;
  for (const u of i) {
    if (u.time >= Math.min(e.time, n.time) && u.time <= Math.max(e.time, n.time) && Number.isFinite(u.volume) && u.volume > 0) {
      c += u.volume;
    }
  }
  const d = c >= 1000000000 ? `${bh(c / 1000000000, 2)}B` : c >= 1000000 ? `${bh(c / 1000000, 2)}M` : c >= 1000 ? `${bh(c / 1000, 2)}K` : bh(c, 0);
  return {
    delta: o,
    percent: s,
    ticks: Math.round(o / a),
    volume: c,
    priceText: `${bh(o, r)} (${s === null ? "—" : bh(s, 2)}%) ${bh(Math.round(o / a), 0)}`,
    dateText: `${translateWithEnglishFallback(`${t.bars === null ? "—" : Math.round(Math.abs(t.bars))}根K线`)}, ${formatDurationChinese(n.time - e.time)}`,
    volumeText: `${translateWithEnglishFallback("成交量")} ${d}`
  };
}
let fy;
const U1 = t => t.replace(/[&<>"']/g, e => ({
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  "\"": "&quot;",
  "'": "&#39;"
})[e]);
function renderCandleTooltip(t, e, n, i, r, a) {
  const o = e[0];
  const s = e[1] ?? o;
  if (!o) {
    return {
      body: "",
      hit: "",
      handles: ""
    };
  }
  const c = Math.min(o.x, s.x);
  const d = Math.max(o.x, s.x);
  const u = Math.min(o.y, s.y);
  const h = Math.max(o.y, s.y);
  const p = (o.x + s.x) / 2;
  const f = (o.y + s.y) / 2;
  const m = t.color ?? "#2962ff";
  const g = t.lineWidth ?? 2;
  const _ = t.lineStyle === "dashed" ? "7 5" : t.lineStyle === "dotted" ? "2 4" : "";
  const y = t.tool !== "date-range";
  const w = t.tool !== "price-range";
  let b = "";
  if (t.tool === "price-range") {
    b += `M${c},${u} H${d} M${c},${h} H${d} `;
  }
  if (t.tool === "date-range") {
    b += `M${c},${u} V${h} M${d},${u} V${h} `;
  }
  if (y) {
    const B = Math.sign(s.y - o.y) || 1;
    const F = Math.min(12, Math.abs(s.y - o.y) / 3);
    b += `M${p},${o.y} V${s.y} M${p - F},${s.y - B * F} L${p},${s.y} L${p + F},${s.y - B * F} `;
  }
  if (w) {
    const B = Math.sign(s.x - o.x) || 1;
    const F = Math.min(12, Math.abs(s.x - o.x) / 3);
    b += `M${o.x},${f} H${s.x} M${s.x - B * F},${f - F} L${s.x},${f} L${s.x - B * F},${f + F}`;
  }
  let S = `<rect data-range-fill x="${c}" y="${u}" width="${d - c}" height="${h - u}" fill="${U1(bk(t))}"/><path data-range-arrows d="${b}" fill="none" stroke="${U1(m)}" stroke-width="${g}" stroke-dasharray="${_}" stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>`;
  const M = [...(y ? [i.priceText] : []), ...(w ? [i.dateText, i.volumeText] : [])];
  const T = t.fontSize ?? 14;
  if (fy === undefined && typeof document !== "undefined") {
    fy = document.createElement("canvas").getContext("2d");
  }
  if (fy) {
    fy.font = `${t.bold ? 700 : 400} ${T}px "Segoe UI", "Microsoft YaHei", sans-serif`;
  }
  const I = Math.ceil(Math.max(...M.map(B => fy?.measureText(B).width ?? Array.from(B).length * T * 0.65))) + 24;
  const P = T + 9;
  const E = M.length * P + 10;
  const R = Math.min(1, Math.max(1, n.width - 12) / I, Math.max(1, n.height - 12) / E);
  const L = Math.max(6, Math.min(p - I * R / 2, n.width - I * R - 6));
  const D = y && s.y < o.y ? u - E * R - 10 : h + 10;
  const O = Math.max(6, Math.min(D, n.height - E * R - 6));
  S += `<g class="trading-range-card" data-range-card data-i18n-skip transform="translate(${L} ${O}) scale(${R})"><rect width="${I}" height="${E}" rx="4"/>${M.map((B, F) => `<text x="${I / 2}" y="${5 + P * (F + 0.5)}" text-anchor="middle" dominant-baseline="central" fill="${t.textColor ? U1(t.textColor) : "currentColor"}" font-size="${T}" font-weight="${t.bold ? 700 : 400}" font-style="${t.italic ? "italic" : "normal"}">${U1(B)}</text>`).join("")}</g>`;
  const U = `<rect class="trading-drawing-hit-target area" x="${c}" y="${u}" width="${Math.max(1, d - c)}" height="${Math.max(1, h - u)}"/><path class="trading-drawing-hit-target" d="${b}"/>`;
  const G = r || a ? (a ? [o] : [o, s]).map((B, F) => `<circle class="trading-drawing-handle" data-range-handle data-drawing-handle-index="${F}" cx="${B.x}" cy="${B.y}" r="6" fill="var(--trading-market-panel)" style="stroke:#2962ff" stroke-width="1.5" vector-effect="non-scaling-stroke"/>`).join("") : "";
  return {
    body: S,
    hit: U,
    handles: G
  };
}
const Tj = {
  handleScroll: {
    mouseWheel: true,
    pressedMouseMove: true,
    horzTouchDrag: true,
    vertTouchDrag: true
  },
  handleScale: {
    axisPressedMouseMove: {
      time: true,
      price: true
    },
    axisDoubleClickReset: {
      time: true,
      price: true
    },
    mouseWheel: true,
    pinch: true
  },
  kineticScroll: {
    mouse: false,
    touch: false
  }
};
function canZoomPriceScale(t, e, n = 1, i) {
  if (!t || !Number.isFinite(e) || e <= 0 || e === 1 || !Number.isFinite(n) || i === 0) {
    return false;
  }
  const r = t.timeScale();
  const a = r.getVisibleLogicalRange();
  const o = r.width();
  if (!a || ![a.from, a.to, o].every(Number.isFinite) || a.to <= a.from || o <= 0) {
    return false;
  }
  const s = r.options();
  const c = i && Number.isFinite(i) ? Math.max(4, i * 1.25 - 1) : Infinity;
  const d = Math.min(c, Math.max(1, o / s.minBarSpacing - 1));
  const u = Math.min(d, Math.max(4, o / (s.maxBarSpacing || o / 2) - 1));
  const h = Math.min(d, Math.max(u, (a.to - a.from) * e));
  const p = Math.max(0, Math.min(1, n));
  let f = a.from + (a.to - a.from - h) * p;
  if (i && Number.isFinite(i)) {
    const m = Math.min(i - 1, h * 0.8);
    f = Math.max(m - h, Math.min(i - 1 - m, f));
  }
  if (Math.abs(f - a.from) > 0.000001 || Math.abs(f + h - a.to) > 0.000001) {
    r.setVisibleLogicalRange({
      from: f,
      to: f + h
    });
  }
  return true;
}
function collectManualPriceRanges(t) {
  return t?.panes().flatMap(e => {
    const n = t.priceScale("right", e.paneIndex());
    const i = n.options().autoScale || n.options().mode === 1 ? null : n.getVisibleRange();
    if (i) {
      return [{
        scale: n,
        range: i,
        mode: n.options().mode
      }];
    } else {
      return [];
    }
  }) ?? [];
}
function applyManualPriceRanges(t) {
  for (const {
    scale: e,
    range: n,
    mode: i
  } of t) {
    if (e.options().mode === i) {
      e.setVisibleRange(n);
    }
  }
}
const r_e = t => t();
function isValidManualPriceRange(t, e, n, i) {
  if (![n, i].every(Number.isFinite) || n >= i || e.options().mode !== 1) {
    return false;
  }
  const r = t.getSeries().filter(c => (c.options().priceScaleId ?? "right") === "right").map(c => ({
    series: c,
    provider: c.options().autoscaleInfoProvider
  }));
  const a = r.find(({
    series: c
  }) => c.options().visible !== false && c.coordinateToPrice(0) !== null)?.series;
  if (!a) {
    return false;
  }
  const o = e.options().autoScale;
  let s = false;
  try {
    for (const {
      series: d
    } of r) {
      d.applyOptions({
        autoscaleInfoProvider: () => ({
          priceRange: {
            minValue: n,
            maxValue: i
          }
        })
      });
    }
    e.applyOptions({
      mode: 1,
      autoScale: true
    });
    const c = a.coordinateToPrice(0);
    s = c !== null && Number.isFinite(c);
  } finally {
    e.setAutoScale(s ? false : o);
    for (const {
      series: c,
      provider: d
    } of r) {
      c.applyOptions({
        autoscaleInfoProvider: d ?? r_e
      });
    }
  }
  return s;
}
