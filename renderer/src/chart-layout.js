"use strict";
// Chart pane layout: symbol/period controls, split panes and market data binding.
class SplitChartPane {
  host;
  paneIndex;
  loadCandles;
  mainIndicators;
  chartElement;
  viewportElement;
  ohlcElement;
  ohlcTimeElement;
  ohlcValueElements;
  hoveredOhlcSourceTime = null;
  indicatorLegendLayer;
  mainIndicatorLegendElement;
  crosshairFrame = new DeferredCancel(e => this.paintCrosshair(e));
  volumeProfileLayer;
  loadingElement;
  errorElement;
  symbolTrigger;
  symbolMenu;
  symbolSearch;
  symbolList;
  periodTrigger;
  periodMenu;
  chart = null;
  chartNavigation = null;
  series = null;
  extremaOverlay = null;
  tdMarkers = null;
  mainIndicatorSeries = new Map();
  mainIndicatorValues = new Map();
  mainCalculationCache = new IndicatorCalculationCache();
  volumeCalculationCache = new IndicatorCalculationCache();
  tdIndicatorDirections = [];
  drawingStorageSessionId;
  indicatorPanes = new Map();
  rebuildingIndicatorPanes = false;
  drawingController = null;
  resizeObserver = null;
  refreshTimer = null;
  volumeProfileSnapshot;
  volumeProfileSnapshotCandleCount = 0;
  loadGeneration = 0;
  destroyed = false;
  candles = [];
  market;
  interval;
  loadedMarketId = "";
  loadedInterval = "";
  markets;
  periods;
  settings;
  sharedPriceScaleMode;
  sharedAutoScale;
  themeName;
  indicatorSettings;
  activeMainIndicators;
  activeIndicators;
  onSelectionChange;
  onIndicatorSelectionChange;
  onOpenIndicatorEditor;
  onOpenGlobalSettings;
  onOpenSplitLayouts;
  constructor(e) {
    this.host = e.host;
    this.drawingStorageSessionId = e.drawing.storageSessionId;
    this.paneIndex = e.paneIndex;
    this.market = e.market;
    this.interval = e.interval;
    this.mainIndicators = e.mainIndicators;
    this.indicatorSettings = vq(e.indicatorSettings);
    this.activeMainIndicators = [...e.indicatorSelection.main];
    this.activeIndicators = [...e.indicatorSelection.sub];
    this.markets = e.markets;
    this.periods = e.periods;
    this.settings = cloneChartSettings(e.settings);
    this.sharedPriceScaleMode = e.settings.priceScaleMode;
    this.sharedAutoScale = e.settings.autoScale;
    this.themeName = e.themeName;
    this.loadCandles = e.loadCandles;
    this.onSelectionChange = e.onSelectionChange;
    this.onIndicatorSelectionChange = e.onIndicatorSelectionChange;
    this.onOpenIndicatorEditor = e.onOpenIndicatorEditor;
    this.onOpenGlobalSettings = e.onOpenGlobalSettings;
    this.onOpenSplitLayouts = e.onOpenSplitLayouts;
    this.host.innerHTML = this.render();
    this.chartElement = this.requireElement("[data-split-chart]");
    this.viewportElement = this.requireElement("[data-split-viewport]");
    this.ohlcElement = this.requireElement("[data-split-ohlc]");
    this.ohlcTimeElement = this.requireElement("[data-split-ohlc-time]");
    this.ohlcValueElements = Array.from(this.ohlcElement.querySelectorAll("[data-split-ohlc-value]"));
    this.indicatorLegendLayer = this.requireElement("[data-split-indicator-legends]");
    this.mainIndicatorLegendElement = this.requireElement("[data-split-main-indicator-legends]");
    this.volumeProfileLayer = this.requireElement("[data-split-volume-profile-layer]");
    this.loadingElement = this.requireElement("[data-split-loading]");
    this.errorElement = this.requireElement("[data-split-error]");
    this.symbolTrigger = this.requireElement("[data-split-symbol-trigger]");
    this.symbolMenu = this.requireElement("[data-split-symbol-menu]");
    this.symbolSearch = this.requireElement("[data-split-symbol-search]");
    this.symbolList = this.requireElement("[data-split-symbol-list]");
    this.periodTrigger = this.requireElement("[data-split-period-trigger]");
    this.periodMenu = this.requireElement("[data-split-period-menu]");
    this.bindEvents();
    this.createChart();
    const n = this.requireElement("[data-drawing-layer]");
    this.drawingController = new DrawingController({
      host: this.host,
      controlsHost: e.drawing.controlsHost,
      chartElement: this.chartElement,
      overlay: n,
      getNavigation: () => this.chartNavigation,
      getChart: () => this.chart,
      getCandleSeries: () => this.series,
      getMagnetIndicatorSeries: () => this.activeMainIndicators.flatMap(i => this.mainIndicatorSeries.get(i) ?? []),
      getSymbol: () => this.market.id,
      getInterval: () => this.interval,
      getCandles: () => this.candles,
      volumeFutures: () => this.market.marketType === "perpetual" || this.market.assetClass === "commodity",
      loadVolumeHistory: e.loadVolumeHistory ? (i, r) => e.loadVolumeHistory(this.market, i, r) : undefined,
      timeOffsetSeconds: Pa,
      storageSessionId: e.drawing.storageSessionId,
      bindControlEvents: false,
      controlActive: false,
      clearScopeLabel: `分屏 ${this.paneIndex + 1}`,
      resolveControlTarget: e.drawing.resolveControlTarget,
      onSharedToolStateChanged: e.drawing.onSharedToolStateChanged,
      onSurfaceFocus: e.drawing.onSurfaceFocus,
      onDrawingStateChanged: e.drawing.onDrawingStateChanged
    });
    this.drawingController.setUserDrawingEnabled(this.settings.drawingToolsEnabled);
    this.reload(true);
  }
  requireElement(e) {
    const n = this.host.querySelector(e);
    if (!n) {
      throw new Error(`Trading split pane element missing: ${e}`);
    }
    return n;
  }
  render() {
    const e = this.periods.map(r => `
      <button
        type="button"
        data-split-action="interval"
        data-split-interval="${nn(r.resolution)}"
        data-i18n-trading-period-label
        class="${r.resolution === this.interval ? "active" : ""}"
        aria-pressed="${r.resolution === this.interval}"
      >${nn(r.label)}</button>
    `).join("");
    const n = this.mainIndicators.map(r => {
      const a = this.activeMainIndicators.includes(r.id);
      return `
        <button
          type="button"
          data-split-action="main-indicator"
          data-split-main-indicator="${r.id}"
          class="${a ? "active" : ""}"
          aria-pressed="${a}"
          title="${nn(r.name)} (${nn(r.parameters)})"
        >${nn(r.label)}</button>
      `;
    }).join("");
    const i = SUB_INDICATOR_CATALOG.filter(r => !k0e.has(r.id)).map(r => {
      const a = this.activeIndicators.includes(r.id);
      return `
          <button
            type="button"
            data-split-action="indicator"
            data-split-indicator="${r.id}"
            class="${a ? "active" : ""}"
            aria-pressed="${a}"
            title="${nn(r.name)}${r.parameters ? ` (${nn(r.parameters)})` : ""}"
          >${nn(r.label)}</button>
        `;
    }).join("");
    return `
      <section class="trading-market-split-pane-inner" aria-label="分屏图表 ${this.paneIndex + 1}">
        <header class="trading-market-overview trading-market-split-toolbar">
          <div class="trading-market-symbol-wrap trading-market-split-symbol-wrap">
            <button
              type="button"
              class="trading-market-symbol trading-market-split-symbol-trigger"
              data-split-action="toggle-symbols"
              data-split-symbol-trigger
              aria-label="图表 ${this.paneIndex + 1} 交易品种"
              aria-haspopup="dialog"
              aria-expanded="false"
            >
              <span data-split-symbol-logo>${renderAssetLogo(this.market.baseAsset, this.market.provider, true, this.market.assetClass, this.market.displaySymbol)}</span>
              <strong data-split-symbol-label><span data-split-symbol-base>${nn(this.market.baseAsset)}</span><span data-split-symbol-quote>${this.market.quoteAsset ? `/${nn(this.market.quoteAsset)}` : ""}</span></strong>
              <span class="trading-market-venue" data-split-symbol-venue>${nn(this.market.venue)}</span>
              <span class="trading-market-contract-tag" data-split-symbol-tag>${this.marketTag(this.market)}</span>
              <svg viewBox="0 0 12 8" aria-hidden="true"><path d="m1 1 5 5 5-5"/></svg>
            </button>
            <div class="trading-market-picker trading-market-split-symbol-menu" data-split-symbol-menu role="dialog" aria-label="选择交易品种" hidden>
              <label class="trading-market-picker-search">
                <svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="8.5" cy="8.5" r="5.5"/><path d="m12.7 12.7 4.1 4.1"/></svg>
                <input
                  type="search"
                  data-split-symbol-search
                  aria-label="搜索交易对"
                  aria-controls="trading-market-split-list-${this.paneIndex}"
                  placeholder="搜索交易对"
                  autocomplete="off"
                  spellcheck="false"
                />
              </label>
              <div class="trading-market-picker-head" aria-hidden="true">
                <span>名称</span><span>平台</span><span>最新价</span><span>24H涨幅</span>
              </div>
              <div
                class="trading-market-list"
                id="trading-market-split-list-${this.paneIndex}"
                data-split-symbol-list
                role="listbox"
                aria-label="交易品种搜索结果"
              ></div>
            </div>
          </div>
          <div class="trading-market-chart-actions trading-market-split-chart-actions" role="group" aria-label="图表 ${this.paneIndex + 1} 操作">
            <button
              type="button"
              class="trading-market-chart-action"
              data-split-action="open-chart-settings"
              aria-label="图表 ${this.paneIndex + 1} 设置"
              aria-haspopup="dialog"
              aria-expanded="false"
              title="设置"
            >
              <svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="3"/><path d="M10 2.2v2M10 15.8v2M2.2 10h2M15.8 10h2M4.5 4.5l1.4 1.4M14.1 14.1l1.4 1.4M15.5 4.5l-1.4 1.4M5.9 14.1l-1.4 1.4"/></svg>
            </button>
            <button
              type="button"
              class="trading-market-chart-action"
              data-split-action="open-split-layouts"
              aria-label="图表 ${this.paneIndex + 1} 选择分屏布局"
              aria-haspopup="dialog"
              aria-expanded="false"
              title="分屏"
            >
              <svg viewBox="0 0 20 20" aria-hidden="true"><rect x="2.5" y="3" width="15" height="14" rx="1.5"/><path d="M10 3v14"/></svg>
            </button>
          </div>
          <div class="trading-market-period-controls trading-market-split-period-controls">
            <button
              type="button"
              class="trading-market-period-trigger trading-market-split-period-trigger"
              data-split-action="toggle-periods"
              data-split-period-trigger
              aria-haspopup="listbox"
              aria-expanded="false"
            >
              周期设置
              <svg viewBox="0 0 12 8" aria-hidden="true"><path d="m1 1 5 5 5-5"/></svg>
            </button>
            <div class="trading-market-split-period-menu" data-split-period-menu role="listbox" aria-label="图表 ${this.paneIndex + 1} 周期设置" hidden>${e}</div>
            <div class="trading-market-times trading-market-split-times" aria-label="图表 ${this.paneIndex + 1} K线周期">${e}</div>
          </div>
        </header>
        <div class="trading-market-split-viewport" data-split-viewport>
          <div class="trading-market-split-chart" data-split-chart></div>
          <svg
            class="trading-market-volume-profile-layer"
            data-split-volume-profile-layer
            role="img"
            aria-label="分屏 ${this.paneIndex + 1} 可见范围成交量分布"
            hidden
          ></svg>
          ${k5()}
          <div class="trading-market-indicator-legends-layer" data-split-indicator-legends aria-hidden="true"></div>
          <div
            class="trading-market-main-indicator-legends"
            data-split-main-indicator-legends
            aria-label="分屏 ${this.paneIndex + 1} 主图指标数据"
          ></div>
          <div class="trading-market-ohlc trading-market-split-ohlc" data-split-ohlc aria-label="当前K线数据" hidden>
            <time data-split-ohlc-time></time>
            <span class="trading-market-ohlc-item"><span>开</span><b data-split-ohlc-value="open"></b></span>
            <span class="trading-market-ohlc-item"><span>高</span><b data-split-ohlc-value="high"></b></span>
            <span class="trading-market-ohlc-item"><span>低</span><b data-split-ohlc-value="low"></b></span>
            <span class="trading-market-ohlc-item"><span>收</span><b data-split-ohlc-value="close"></b></span>
            <span class="trading-market-ohlc-item"><span>涨幅</span><b data-split-ohlc-value="change"></b></span>
            <span class="trading-market-ohlc-item"><span>振幅</span><b data-split-ohlc-value="amplitude"></b></span>
          </div>
          <div class="trading-market-split-loading" data-split-loading><span></span><em>加载行情</em></div>
          <button type="button" class="trading-market-split-error" data-split-error hidden>重试</button>
        </div>
        <footer class="trading-market-indicator-bar" aria-label="分屏 ${this.paneIndex + 1} 技术指标">
          <button
            type="button"
            class="trading-market-indicator-heading"
            data-split-action="open-indicator-editor"
            data-split-indicator-editor-trigger
            aria-haspopup="dialog"
            aria-expanded="false"
          >
            指标设置
            <svg viewBox="0 0 12 8" aria-hidden="true"><path d="m1 1 5 5 5-5"/></svg>
          </button>
          <div class="trading-market-main-indicators" aria-label="分屏 ${this.paneIndex + 1} 主图指标">
            ${n}
          </div>
          <div class="trading-market-indicators" aria-label="分屏 ${this.paneIndex + 1} 副图指标">
            ${i}
          </div>
        </footer>
      </section>
    `;
  }
  marketTag(e) {
    return nn(e.tag);
  }
  bindEvents() {
    this.host.addEventListener("click", this.handleToolbarClick);
    this.symbolSearch.addEventListener("input", this.handleSymbolSearchInput);
    this.errorElement.addEventListener("click", this.handleRetry);
    this.chartElement.addEventListener("wheel", this.handleWheel, {
      passive: true,
      capture: true
    });
    this.viewportElement.addEventListener("pointerleave", this.handleViewportLeave);
    document.addEventListener("pointerdown", this.handleOutsidePointerDown);
    document.addEventListener("keydown", this.handleKeyDown);
  }
  handleToolbarClick = e => {
    const n = e.target instanceof Element ? e.target.closest("[data-split-action]") : null;
    if (!n || !this.host.contains(n)) {
      return;
    }
    e.stopPropagation();
    const i = n.dataset.splitAction;
    if (i === "toggle-symbols") {
      this.setSymbolMenuOpen(this.symbolMenu.hidden);
      return;
    }
    if (i === "toggle-periods") {
      this.setPeriodMenuOpen(this.periodMenu.hidden);
      return;
    }
    if (i === "open-chart-settings") {
      this.closeMenus();
      this.onOpenGlobalSettings?.(n);
      return;
    }
    if (i === "open-split-layouts") {
      this.closeMenus();
      this.onOpenSplitLayouts?.(n);
      return;
    }
    if (i === "open-indicator-editor") {
      this.closeMenus();
      this.onOpenIndicatorEditor?.();
      return;
    }
    if (i === "main-indicator") {
      const r = n.dataset.splitMainIndicator;
      if (!r || !this.mainIndicators.some(a => a.id === r)) {
        return;
      }
      this.activeMainIndicators = this.activeMainIndicators.includes(r) ? this.activeMainIndicators.filter(a => a !== r) : [...this.activeMainIndicators, r];
      this.updateIndicatorButtons();
      this.updateMainIndicatorData();
      this.notifyIndicatorSelectionChange();
      return;
    }
    if (i === "indicator") {
      const r = n.dataset.splitIndicator;
      if (!r || !SUB_INDICATOR_CATALOG.some(a => a.id === r)) {
        return;
      }
      this.activeIndicators = this.activeIndicators.includes(r) ? this.activeIndicators.filter(a => a !== r) : [...this.activeIndicators, r];
      this.updateIndicatorButtons();
      this.rebuildIndicatorPanes();
      this.updateIndicatorData();
      this.notifyIndicatorSelectionChange();
      return;
    }
    if (i === "symbol") {
      const r = String(n.dataset.splitMarketId || "");
      const a = this.markets.find(o => o.id === r);
      this.setSymbolMenuOpen(false);
      if (!a || a.id === this.market.id) {
        return;
      }
      this.invalidateVolumeProfileSnapshot();
      this.market = a;
      this.updateToolbarState();
      this.drawingController?.redraw();
      this.notifySelectionChange();
      this.reload(true);
      return;
    }
    if (i === "interval") {
      const r = String(n.dataset.splitInterval || "");
      this.setPeriodMenuOpen(false);
      if (!this.periods.some(a => a.resolution === r) || r === this.interval) {
        return;
      }
      this.invalidateVolumeProfileSnapshot();
      this.interval = r;
      this.updateToolbarState();
      this.drawingController?.redraw();
      this.notifySelectionChange();
      this.reload(true);
    }
  };
  handleOutsidePointerDown = e => {
    if (!(e.target instanceof Node) || !this.host.contains(e.target)) {
      this.closeMenus();
    }
  };
  handleViewportLeave = () => {
    this.crosshairFrame.cancel();
    this.hoveredOhlcSourceTime = null;
    this.renderLatestOhlc();
  };
  handleKeyDown = e => {
    if (e.key === "Escape") {
      this.closeMenus();
    }
  };
  handleSymbolSearchInput = () => {
    this.renderSymbolResults();
  };
  setSymbolMenuOpen(e) {
    this.symbolMenu.hidden = !e;
    this.symbolTrigger.setAttribute("aria-expanded", String(e));
    if (e) {
      this.setPeriodMenuOpen(false);
      this.symbolSearch.value = "";
      this.renderSymbolResults();
      this.positionSymbolMenu();
      window.requestAnimationFrame(() => {
        if (!this.destroyed && !this.symbolMenu.hidden) {
          this.symbolSearch.focus();
        }
      });
    } else {
      this.symbolPriceFlash.clear();
      this.symbolList.replaceChildren();
    }
  }
  positionSymbolMenu() {
    if (this.symbolMenu.hidden) {
      return;
    }
    const e = this.host.getBoundingClientRect();
    const n = this.symbolTrigger.getBoundingClientRect();
    const i = Math.max(96, Math.floor(e.bottom - n.bottom - 3));
    this.symbolMenu.style.maxHeight = `${i}px`;
  }
  symbolPriceFlash = new MarketRowPool();
  renderSymbolResults() {
    const e = C0e(this.markets, this.symbolSearch.value, this.market.id);
    this.symbolPriceFlash.retain(e.map(n => n.id));
    if (!e.length) {
      this.symbolList.innerHTML = "<p class=\"trading-market-list-empty\">未找到匹配品种</p>";
      return;
    }
    this.symbolList.innerHTML = e.map(n => {
      const i = n.id === this.market.id;
      const r = n.quoteAvailable && n.markPrice > 0;
      const a = r ? n.changePercent >= 0 ? "positive" : "negative" : "";
      const o = r ? T0e(n.markPrice) : "--";
      const s = r ? `${n.changePercent >= 0 ? "+" : ""}${n.changePercent.toFixed(2)}%` : "--";
      return `
        <div class="trading-market-row${i ? " selected" : ""}" role="option" aria-selected="${i}">
          <button
            type="button"
            class="trading-market-row-select"
            data-split-action="symbol"
            data-split-market-id="${nn(n.id)}"
            aria-label="选择 ${nn(n.displaySymbol)} ${nn(n.tag)}"
          ></button>
          <span class="trading-market-row-pair">
            ${renderAssetLogo(n.baseAsset, n.provider, false, n.assetClass, n.displaySymbol)}
            <strong title="${nn(n.displaySymbol)}">${nn(n.displaySymbol)}</strong>
            ${n.assetClass === "a-share" ? `<small class="trading-market-row-code" title="股票代码">${nn(n.symbol.split(".", 1)[0])}</small>` : ""}
            <span class="trading-market-contract-tag">${this.marketTag(n)}</span>
          </span>
          <span class="trading-market-row-venue" title="${nn(n.venue)}">${nn(n.venue)}</span>
          <b data-split-price="${nn(n.id)}">${o}</b>
          <em class="${a}">${s}</em>
        </div>
      `;
    }).join("");
    this.symbolList.querySelectorAll("[data-split-price]").forEach(n => {
      this.symbolPriceFlash.paint(n, n.dataset.splitPrice, n.textContent || "--");
    });
  }
  setPeriodMenuOpen(e) {
    this.periodMenu.hidden = !e;
    this.periodTrigger.classList.toggle("active", e);
    this.periodTrigger.setAttribute("aria-expanded", String(e));
    if (e) {
      this.setSymbolMenuOpen(false);
    }
  }
  closeMenus() {
    this.setSymbolMenuOpen(false);
    this.setPeriodMenuOpen(false);
  }
  updateToolbarState() {
    const e = this.host.querySelector("[data-split-symbol-base]");
    const n = this.host.querySelector("[data-split-symbol-quote]");
    const i = this.host.querySelector("[data-split-symbol-venue]");
    const r = this.host.querySelector("[data-split-symbol-tag]");
    const a = this.host.querySelector("[data-split-symbol-logo]");
    if (e) {
      e.textContent = this.market.baseAsset;
    }
    if (n) {
      n.textContent = this.market.quoteAsset ? `/${this.market.quoteAsset}` : "";
    }
    if (i) {
      i.textContent = this.market.venue;
    }
    if (r) {
      r.textContent = this.market.tag;
    }
    if (a) {
      a.innerHTML = renderAssetLogo(this.market.baseAsset, this.market.provider, true, this.market.assetClass, this.market.displaySymbol);
    }
    if (!this.symbolMenu.hidden) {
      this.renderSymbolResults();
    }
    this.host.querySelectorAll("[data-split-interval]").forEach(o => {
      const s = o.dataset.splitInterval === this.interval;
      o.classList.toggle("active", s);
      o.setAttribute("aria-pressed", String(s));
    });
  }
  notifySelectionChange() {
    this.onSelectionChange?.({
      marketId: this.market.id,
      interval: this.interval,
      market: {
        ...this.market
      }
    });
  }
  notifyIndicatorSelectionChange() {
    this.onIndicatorSelectionChange?.({
      main: [...this.activeMainIndicators],
      sub: [...this.activeIndicators]
    });
  }
  updateIndicatorButtons() {
    this.host.querySelectorAll("[data-split-main-indicator]").forEach(e => {
      const n = this.activeMainIndicators.includes(e.dataset.splitMainIndicator);
      e.classList.toggle("active", n);
      e.setAttribute("aria-pressed", String(n));
    });
    this.host.querySelectorAll("[data-split-indicator]").forEach(e => {
      const n = this.activeIndicators.includes(e.dataset.splitIndicator);
      e.classList.toggle("active", n);
      e.setAttribute("aria-pressed", String(n));
    });
  }
  handleRetry = () => {
    this.reload(true);
  };
  handleWheel = e => {
    this.trackVolumeProfileThroughWheelScale();
  };
  createChart() {
    const e = this.settings.themes[this.themeName];
    this.chart = oj(this.chartElement, {
      width: Math.max(this.chartElement.clientWidth, 1),
      height: Math.max(this.chartElement.clientHeight, 1),
      layout: {
        background: {
          type: c_.Solid,
          color: e.backgroundColor
        },
        textColor: this.themeName === "dark" ? "#dfe1e3" : "#172033",
        fontSize: 11,
        fontFamily: "\"Segoe UI\", \"Microsoft YaHei\", Arial, sans-serif",
        panes: {
          enableResize: true,
          separatorColor: this.themeName === "dark" ? "#1a2437" : "#e3e8ef",
          separatorHoverColor: this.themeName === "dark" ? "#30486d" : "#b9cbea"
        },
        attributionLogo: false
      },
      grid: {
        vertLines: {
          visible: e.verticalGridVisible,
          color: e.verticalGridColor
        },
        horzLines: {
          visible: e.horizontalGridVisible,
          color: e.horizontalGridColor
        }
      },
      crosshair: {
        mode: dk.Normal,
        vertLine: {
          color: e.crosshairColor,
          style: oa.Dashed,
          labelBackgroundColor: e.crosshairColor
        },
        horzLine: {
          color: e.crosshairColor,
          style: oa.Dashed,
          labelBackgroundColor: e.crosshairColor
        }
      },
      rightPriceScale: {
        mode: T$(this.settings),
        autoScale: true,
        borderColor: this.themeName === "dark" ? "#1a2437" : "#e3e8ef",
        textColor: this.themeName === "dark" ? "#dfe1e3" : "#172033",
        scaleMargins: {
          top: this.settings.verticalPaddingPercent / 100,
          bottom: this.settings.verticalPaddingPercent / 100
        }
      },
      timeScale: {
        visible: true,
        borderColor: this.themeName === "dark" ? "#1a2437" : "#e3e8ef",
        timeVisible: true,
        secondsVisible: false,
        tickMarkFormatter: n => formatIndexTimestamp(Number(n), this.interval),
        rightBarStaysOnScroll: this.settings.scaleAnchor === "right"
      },
      ...Tj
    });
    this.addSeries();
    this.extremaOverlay?.destroy();
    this.extremaOverlay = new DrawingLabelOverlay({
      root: this.viewportElement,
      chartElement: this.chartElement,
      getChart: () => this.chart,
      getSeries: () => this.series,
      getCandles: () => this.candles,
      formatPrice: Sh,
      timeOffsetSeconds: Pa
    });
    this.createMainIndicatorSeries();
    this.rebuildIndicatorPanes();
    this.chart.subscribeCrosshairMove(this.crosshairFrame.schedule);
    this.chartNavigation = new ChartNavigation(this.chartElement, () => this.chart, () => {
      if (!this.rebuildingIndicatorPanes) {
        this.renderVolumeProfile(false);
        this.drawingController?.redraw();
        this.extremaOverlay?.update();
      }
    }, {
      onFocus: () => this.drawingController?.focusPane(0),
      getCandles: () => this.candles,
      getScaleAnchor: () => this.settings.scaleAnchor,
      getAutoScale: () => this.settings.autoScale,
      onAutoScaleChange: n => {
        this.settings.autoScale = n;
      },
      onPriceModeChange: n => {
        this.applySettings({
          ...this.settings,
          priceScaleMode: n
        }, this.themeName);
      }
    });
    this.resizeObserver = new ResizeObserver(() => {
      this.chart?.applyOptions({
        width: Math.max(this.chartElement.clientWidth, 1),
        height: Math.max(this.chartElement.clientHeight, 1)
      });
      this.positionSymbolMenu();
      window.requestAnimationFrame(() => {
        this.positionIndicatorLegends();
        this.chartNavigation?.schedule();
      });
    });
    this.resizeObserver.observe(this.chartElement);
  }
  addSeries() {
    if (!this.chart) {
      return;
    }
    const e = {
      priceLineVisible: this.settings.showPriceLine,
      lastValueVisible: this.settings.showPriceLabel
    };
    const n = gq(this.settings);
    if (n === "bars") {
      this.series = this.chart.addSeries(dj, {
        ...e,
        upColor: this.settings.risingColor,
        downColor: this.settings.fallingColor,
        openVisible: true,
        thinBars: true
      });
    } else if (n === "line") {
      this.series = this.chart.addSeries(Hl, {
        ...e,
        color: this.settings.risingColor,
        lineWidth: 2,
        crosshairMarkerVisible: true
      });
    } else {
      this.series = this.chart.addSeries(Wy, {
        ...e,
        upColor: this.settings.hollowRising ? "rgba(0,0,0,0)" : this.settings.risingColor,
        downColor: this.settings.fallingColor,
        borderVisible: this.settings.showCandleBorder,
        borderUpColor: this.settings.risingColor,
        borderDownColor: this.settings.fallingColor,
        wickVisible: this.settings.showWicks,
        wickUpColor: this.settings.risingColor,
        wickDownColor: this.settings.fallingColor
      });
    }
    this.tdMarkers = null;
  }
  rebuildSeries() {
    if (this.chart) {
      if (this.series) {
        this.chart.removeSeries(this.series);
      }
      this.series = null;
      this.tdMarkers = null;
      this.addSeries();
      this.updateData();
    }
  }
  createMainIndicatorSeries() {
    if (!this.chart) {
      return;
    }
    const e = (i, r = 2) => this.chart?.addSeries(Hl, {
      color: i,
      lineWidth: r,
      priceLineVisible: false,
      lastValueVisible: false,
      crosshairMarkerVisible: false,
      title: ""
    });
    const n = (i, r) => {
      const a = this.indicatorSettings[buildIndicatorScopeKey("main", i)];
      return r.map((o, s) => e(a?.series[o]?.color ?? ["#d1ab2e", "#2dccac", "#c935cc", "#5b95e5", "#f59e0b"][s] ?? "#5b95e5", a?.series[o]?.lineWidth ?? (s === 1 ? 2 : 1))).filter(Boolean);
    };
    this.mainIndicatorSeries.set("ma", n("ma", ["short", "medium", "long", "extraLong", "ultraLong"]));
    this.mainIndicatorSeries.set("ema", n("ema", ["short", "medium", "long", "extraLong", "ultraLong"]));
    this.mainIndicatorSeries.set("boll", n("boll", ["upper", "middle", "lower"]));
    this.mainIndicatorSeries.set("bbi", n("bbi", ["bbi"]));
  }
  applyMainIndicatorSeriesOptions() {
    Object.entries({
      ma: ["short", "medium", "long", "extraLong", "ultraLong"],
      ema: ["short", "medium", "long", "extraLong", "ultraLong"],
      boll: ["upper", "middle", "lower"],
      bbi: ["bbi"]
    }).forEach(([n, i]) => {
      const r = n;
      const a = this.indicatorSettings[buildIndicatorScopeKey("main", r)];
      this.mainIndicatorSeries.get(r)?.forEach((o, s) => {
        const c = a?.series[i[s]];
        if (c) {
          o.applyOptions({
            color: c.color,
            lineWidth: c.lineWidth
          });
        }
      });
    });
  }
  renderVolumeProfile(e = false) {
    if (!this.chart || !this.series || !this.activeMainIndicators.includes("vpvr")) {
      this.invalidateVolumeProfileSnapshot();
      Pk(this.volumeProfileLayer);
      return;
    }
    const n = this.indicatorSettings[buildIndicatorScopeKey("main", "vpvr")];
    const i = this.chart.timeScale().getVisibleLogicalRange();
    const r = i ? Math.max(0, Math.floor(Number(i.from))) : 0;
    const a = i ? Math.min(this.candles.length - 1, Math.ceil(Number(i.to))) : this.candles.length - 1;
    const o = a >= r ? this.candles.slice(r, a + 1) : [];
    if (e || this.volumeProfileSnapshot === undefined) {
      this.volumeProfileSnapshot = $5(o, n?.parameters[0] ?? 96);
      this.volumeProfileSnapshotCandleCount = o.length;
    }
    const s = Math.max(this.chart.timeScale().width(), 1);
    const c = Math.max(this.chart.panes()[0]?.getHeight() ?? 1, 1);
    AK(this.volumeProfileLayer, {
      candles: o,
      profile: this.volumeProfileSnapshot,
      sourceCandleCount: this.volumeProfileSnapshotCandleCount,
      rowCount: n?.parameters[0] ?? 96,
      plotWidth: s,
      paneHeight: c,
      priceToCoordinate: d => {
        const u = Number(this.series?.priceToCoordinate(d));
        if (Number.isFinite(u)) {
          return u;
        } else {
          return null;
        }
      },
      barColor: n?.series.volume?.color ?? "#5b95e5",
      pocColor: n?.series.poc?.color ?? "#5b95e5",
      showBars: n?.series.volume?.visible !== false,
      showPoc: n?.series.poc?.visible !== false
    });
  }
  invalidateVolumeProfileSnapshot() {
    this.volumeProfileSnapshot = undefined;
    this.volumeProfileSnapshotCandleCount = 0;
  }
  trackVolumeProfileThroughWheelScale() {
    if (!!this.chart && !!this.activeMainIndicators.includes("vpvr")) {
      this.chartNavigation?.schedule(MK);
    }
  }
  setMainIndicatorSeriesData(e, n) {
    const i = {
      ma: ["short", "medium", "long", "extraLong", "ultraLong"],
      ema: ["short", "medium", "long", "extraLong", "ultraLong"],
      boll: ["upper", "middle", "lower"],
      bbi: ["bbi"]
    };
    const r = this.indicatorSettings[buildIndicatorScopeKey("main", e)];
    this.mainIndicatorSeries.get(e)?.forEach((a, o) => {
      const s = i[e]?.[o];
      if (!this.activeMainIndicators.includes(e) || s && r?.series[s]?.visible === false) {
        resetSeriesCache(a, []);
        return;
      }
      appendSeriesIncrementally(a, this.candles, n[o] ?? [], Pa);
    });
  }
  updateMainIndicatorData(e = false) {
    const n = this.candles.map(g => g.close);
    const i = this.mainCalculationCache;
    i.update(n, this.candles);
    const r = g => this.indicatorSettings[buildIndicatorScopeKey("main", g)];
    const a = (g, _) => {
      this.mainIndicatorValues.set(g, _);
      this.setMainIndicatorSeriesData(g, _);
    };
    const o = r("ma");
    a("ma", this.activeMainIndicators.includes("ma") ? o.parameters.map(g => i.sma(g, true)) : []);
    const s = r("ema");
    a("ema", this.activeMainIndicators.includes("ema") ? s.parameters.map(g => i.ema(g, true)) : []);
    const c = r("boll");
    const d = this.activeMainIndicators.includes("boll") ? i.boll(c.parameters[0], c.parameters[1], true) : null;
    a("boll", d ? [d.upper, d.middle, d.lower] : []);
    const u = r("bbi");
    a("bbi", this.activeMainIndicators.includes("bbi") ? [i.bbi(u.parameters, true)] : []);
    const h = r("td");
    const p = this.activeMainIndicators.includes("td") ? E0e(this.candles, h.parameters[0]) : [];
    const f = new Array(this.candles.length).fill(Number.NaN);
    this.tdIndicatorDirections = new Array(this.candles.length).fill(null);
    p.forEach(g => {
      f[g.index] = g.count;
      this.tdIndicatorDirections[g.index] = g.direction;
    });
    this.mainIndicatorValues.set("td", p.length ? [f] : []);
    const m = p.flatMap(g => {
      const _ = h.series[g.direction];
      if (_?.visible === false || !this.candles[g.index]) {
        return [];
      } else {
        return [{
          time: this.candles[g.index].time + Pa,
          position: g.direction === "buy" ? "belowBar" : "aboveBar",
          color: _?.color ?? (g.direction === "buy" ? "#16a873" : "#ef5350"),
          shape: "circle",
          text: String(g.count),
          size: 0.7
        }];
      }
    });
    if (m.length) {
      if (this.tdMarkers) {
        this.tdMarkers.setMarkers(m);
      } else if (this.series) {
        this.tdMarkers = createChartEngine(this.series, m, {
          autoScale: true,
          zOrder: "aboveSeries"
        });
      }
    } else {
      this.tdMarkers?.detach();
      this.tdMarkers = null;
    }
    this.updateMainIndicatorLegends();
    this.renderVolumeProfile(e);
  }
  paintCrosshair(e) {
    if (!this.destroyed) {
      if (typeof e?.time == "number" && Number.isFinite(e.time)) {
        const n = e.time - Pa;
        const i = this.candles[binarySearchCandleIndex(this.candles, n)];
        if (i) {
          this.hoveredOhlcSourceTime = n;
          this.renderOhlc(i, e.time);
        }
      }
      this.updateMainIndicatorLegends(e?.time);
      this.updateIndicatorLegends(e?.seriesData);
    }
  }
  updateMainIndicatorLegends(e) {
    const n = [];
    if (!this.activeMainIndicators.length || !this.candles.length) {
      getOrCreateNamedCache(this.mainIndicatorLegendElement, "data-split-main-indicator-legend", n);
      return;
    }
    let i = this.candles.length - 1;
    if (typeof e == "number" && Number.isFinite(e)) {
      const o = binarySearchCandleIndex(this.candles, e - Pa);
      if (o >= 0) {
        i = o;
      }
    }
    const r = (o, s) => this.mainIndicatorValues.get(o)?.[s]?.[i] ?? Number.NaN;
    const a = (o, s, c) => {
      if (c.length) {
        n.push({
          id: o,
          title: s,
          items: c.map(d => ({
            text: `${d.label}:${Number.isFinite(d.value) ? Sh(d.value) : "--"}`,
            color: d.color
          }))
        });
      }
    };
    this.activeMainIndicators.forEach(o => {
      const s = this.indicatorSettings[buildIndicatorScopeKey("main", o)];
      if (o === "ma" || o === "ema") {
        const c = o.toUpperCase();
        a(o, c, ["short", "medium", "long", "extraLong", "ultraLong"].flatMap((d, u) => s.series[d]?.visible === false ? [] : [{
          label: `${c}(${s.parameters[u]})`,
          value: r(o, u),
          color: s.series[d]?.color ?? "#5b95e5"
        }]));
      } else if (o === "boll") {
        a(o, `BOLL(${s.parameters.join(",")})`, [["middle", "BOLL", 1], ["upper", "UB", 0], ["lower", "LB", 2]].flatMap(([c, d, u]) => s.series[String(c)]?.visible === false ? [] : [{
          label: String(d),
          value: r(o, Number(u)),
          color: s.series[String(c)]?.color ?? "#5b95e5"
        }]));
      } else if (o === "bbi") {
        if (s.series.bbi?.visible !== false) {
          a(o, "BBI", [{
            label: `BBI(${s.parameters.join(",")})`,
            value: r(o, 0),
            color: s.series.bbi?.color ?? "#5b95e5"
          }]);
        }
      } else {
        if (o === "vpvr") {
          return;
        }
        {
          const c = this.tdIndicatorDirections[i];
          const d = c ? s.series[c] : null;
          if (d?.visible !== false) {
            a(o, `TD(${s.parameters[0]})`, [{
              label: "TD",
              value: r(o, 0),
              color: d?.color ?? "#5b95e5"
            }]);
          }
        }
      }
    });
    getOrCreateNamedCache(this.mainIndicatorLegendElement, "data-split-main-indicator-legend", n);
  }
  rebuildIndicatorPanes() {
    if (!this.chart) {
      return;
    }
    const e = this.chart.timeScale().getVisibleLogicalRange();
    this.rebuildingIndicatorPanes = true;
    try {
      this.indicatorPanes.forEach(r => {
        a5(this.chart, r);
        r.series.forEach(a => this.chart?.removeSeries(a.api));
      });
      const n = this.chart.panes();
      for (let r = n.length - 1; r >= 1; r -= 1) {
        this.chart.removePane(r);
      }
      this.indicatorPanes.clear();
      this.indicatorLegendLayer.replaceChildren();
      const i = this.activeIndicators.filter(r => {
        const a = this.indicatorSettings[buildIndicatorScopeKey("sub", r)];
        return a && Object.values(a.series).some(o => o.visible);
      });
      this.chart.panes()[0]?.setStretchFactor(i.length ? 3 : 1);
      i.forEach(r => this.createIndicatorPane(r));
      if (e) {
        this.chart.timeScale().setVisibleLogicalRange(e);
      }
    } finally {
      this.rebuildingIndicatorPanes = false;
    }
    window.requestAnimationFrame(() => {
      this.positionIndicatorLegends();
      this.renderVolumeProfile(false);
      this.drawingController?.redraw();
    });
  }
  createIndicatorPane(e) {
    const n = this.chart;
    if (!n) {
      return;
    }
    const i = this.indicatorSettings[buildIndicatorScopeKey("sub", e)];
    if (!i) {
      return;
    }
    const r = Sb(e, this.candles, i.parameters);
    const a = r.series.filter(c => i.series[c.key]?.visible !== false);
    if (!a.length) {
      return;
    }
    const o = n.addPane(false);
    o.setStretchFactor(1);
    const s = {
      id: e,
      pane: o,
      legend: null,
      series: [],
    };
    a.forEach(c => {
      const d = i.series[c.key];
      const u = {
        priceLineVisible: false,
        lastValueVisible: false,
        title: "",
        priceFormat: c.priceFormat === "volume" ? {
          type: "volume"
        } : {
          type: "price",
          precision: 2,
          minMove: 0.01
        }
      };
      const h = c.type === "histogram" ? d?.histogramStyle === "hollow" ? n.addCustomSeries(new HollowHistogramSeries(), {
        ...u,
        color: d?.color ?? c.color
      }, o.paneIndex()) : o.addSeries(_L, {
        ...u,
        color: d?.color ?? c.color,
        base: c.baseValue ?? 0
      }) : o.addSeries(Hl, {
        ...u,
        color: d?.color ?? c.color,
        lineWidth: d?.lineWidth ?? 2,
        crosshairMarkerVisible: false
      });
      s.series.push({
        key: c.key,
        api: h,
        label: c.label,
        latestValue: Number.NaN
      });
    });
    s.series[0]?.api?.priceScale()?.applyOptions({
      mode: Eo.Normal,
      invertScale: false,
      autoScale: true,
      borderColor: this.themeName === "dark" ? "#1a2437" : "#e3e8ef",
      textColor: this.themeName === "dark" ? "#dfe1e3" : "#172033",
      scaleMargins: {
        top: 0.22,
        bottom: 0.12
      }
    });
    r.referenceLines?.forEach(c => {
      s.series[0]?.api?.createPriceLine({
        price: c.value,
        color: c.color,
        lineWidth: 1,
        lineStyle: oa.Dashed,
        axisLabelVisible: false,
        title: ""
      });
    });
    s.legend = this.createIndicatorLegend(r, i);
    this.indicatorPanes.set(e, s);
  }
  createIndicatorLegend(e, n) {
    const i = document.createElement("div");
    i.className = "trading-market-indicator-legend";
    const r = document.createElement("strong");
    r.textContent = `${e.definition.label}${n.parameters.length ? ` (${n.parameters.join(",")})` : ""}`;
    i.append(r);
    e.series.filter(a => n.series[a.key]?.visible !== false).forEach(a => {
      const o = document.createElement("span");
      o.style.setProperty("--indicator-series-color", n.series[a.key]?.color ?? a.color);
      o.textContent = `${a.label}: --`;
      i.append(o);
    });
    this.indicatorLegendLayer.append(i);
    return i;
  }
  positionIndicatorLegends() {
    const e = this.viewportElement.getBoundingClientRect();
    this.indicatorPanes.forEach(n => {
      const i = n.pane?.getHTMLElement?.();
      if (!i || !n.legend) {
        return;
      }
      const r = i.getBoundingClientRect();
      n.legend.style.top = `${Math.max(r.top - e.top + 7, 0)}px`;
    });
  }
  updateIndicatorData() {
    this.activeIndicators.forEach(e => {
      const n = this.indicatorPanes.get(e);
      const i = this.indicatorSettings[buildIndicatorScopeKey("sub", e)];
      if (!n || !i) {
        return;
      }
      Sb(e, this.candles, i.parameters, this.volumeCalculationCache).series.forEach(a => {
        const o = n.series.find(s => s.key === a.key);
        if (o) {
          appendSeriesIncrementally(o.api, this.candles, a.values, Pa, a.colors);
          o.latestValue = Number.NaN;
          for (let s = a.values.length - 1; s >= 0; s -= 1) {
            if (Number.isFinite(a.values[s])) {
              o.latestValue = a.values[s];
              break;
            }
          }
        }
      });
    });
    this.updateIndicatorLegends();
  }
  updateIndicatorLegends(e) {
    this.indicatorPanes.forEach(n => {
      const i = n.legend?.querySelectorAll("span");
      n.series.forEach((r, a) => {
        const o = e?.get(r.api);
        const s = Number(o?.value ?? o?.high ?? r.latestValue);
        const c = i?.[a];
        const d = `${r.label}: ${P0e(s, n.id)}`;
        if (c && c.textContent !== d) {
          c.textContent = d;
        }
      });
    });
  }
  updateIndicatorSettings(e) {
    this.indicatorSettings = vq(e);
    this.applyMainIndicatorSeriesOptions();
    this.rebuildIndicatorPanes();
    this.updateMainIndicatorData(true);
    this.updateIndicatorData();
  }
  activateIndicator(e, n) {
    if (e === "main") {
      const i = n;
      if (!this.mainIndicators.some(r => r.id === i)) {
        return;
      }
      if (!this.activeMainIndicators.includes(i)) {
        this.activeMainIndicators.push(i);
      }
      this.updateMainIndicatorData();
    } else {
      const i = n;
      if (!SUB_INDICATOR_CATALOG.some(r => r.id === i)) {
        return;
      }
      if (!this.activeIndicators.includes(i)) {
        this.activeIndicators.push(i);
      }
      this.rebuildIndicatorPanes();
      this.updateIndicatorData();
    }
    this.updateIndicatorButtons();
    this.notifyIndicatorSelectionChange();
  }
  setIndicatorEditorActive(e) {
    const n = this.host.querySelector("[data-split-indicator-editor-trigger]");
    n?.classList.toggle("active", e);
    n?.setAttribute("aria-expanded", String(e));
  }
  updateSettings(e, n, i = true) {
    const r = !i || e.priceScaleMode === this.sharedPriceScaleMode ? this.settings.priceScaleMode : e.priceScaleMode;
    this.sharedPriceScaleMode = e.priceScaleMode;
    const a = !i || e.autoScale === this.sharedAutoScale ? this.settings.autoScale : e.autoScale;
    this.sharedAutoScale = e.autoScale;
    this.applySettings({
      ...e,
      priceScaleMode: r,
      autoScale: a
    }, n);
  }
  applySettings(e, n) {
    if (e.autoScale !== this.settings.autoScale) {
      this.chart?.priceScale("right", 0).setAutoScale(e.autoScale);
    }
    const r = collectManualPriceRanges(this.chart);
    const a = e.chartStyle !== this.settings.chartStyle;
    const o = this.chart?.priceScale("right", 0).options().mode !== T$(e);
    this.settings = cloneChartSettings(e);
    this.themeName = n;
    const s = e.themes[n];
    this.chart?.applyOptions({
      layout: {
        background: {
          type: c_.Solid,
          color: s.backgroundColor
        },
        textColor: n === "dark" ? "#dfe1e3" : "#172033",
        panes: {
          enableResize: true,
          separatorColor: n === "dark" ? "#1a2437" : "#e3e8ef",
          separatorHoverColor: n === "dark" ? "#30486d" : "#b9cbea"
        }
      },
      grid: {
        vertLines: {
          visible: s.verticalGridVisible,
          color: s.verticalGridColor
        },
        horzLines: {
          visible: s.horizontalGridVisible,
          color: s.horizontalGridColor
        }
      },
      crosshair: {
        vertLine: {
          color: s.crosshairColor,
          labelBackgroundColor: s.crosshairColor
        },
        horzLine: {
          color: s.crosshairColor,
          labelBackgroundColor: s.crosshairColor
        }
      },
      rightPriceScale: {
        borderColor: n === "dark" ? "#1a2437" : "#e3e8ef",
        textColor: n === "dark" ? "#dfe1e3" : "#172033"
      },
      timeScale: {
        visible: true,
        borderColor: n === "dark" ? "#1a2437" : "#e3e8ef",
        rightBarStaysOnScroll: e.scaleAnchor === "right"
      }
    });
    this.chart?.priceScale("right", 0).applyOptions({
      ...(o ? {
        mode: T$(e),
        autoScale: true
      } : {}),
      scaleMargins: {
        top: e.verticalPaddingPercent / 100,
        bottom: e.verticalPaddingPercent / 100
      }
    });
    this.indicatorPanes.forEach(c => {
      c.series[0]?.api?.priceScale()?.applyOptions({
        borderColor: n === "dark" ? "#1a2437" : "#e3e8ef",
        textColor: n === "dark" ? "#dfe1e3" : "#172033"
      });
    });
    this.applyMainIndicatorSeriesOptions();
    if (a) {
      this.rebuildSeries();
    } else {
      const c = gq(e);
      if (c === "candles") {
        this.series?.applyOptions({
          upColor: e.hollowRising ? "rgba(0,0,0,0)" : e.risingColor,
          downColor: e.fallingColor,
          borderVisible: e.showCandleBorder,
          borderUpColor: e.risingColor,
          borderDownColor: e.fallingColor,
          wickVisible: e.showWicks,
          wickUpColor: e.risingColor,
          wickDownColor: e.fallingColor,
          priceLineVisible: e.showPriceLine,
          lastValueVisible: e.showPriceLabel
        });
      } else if (c === "bars") {
        this.series?.applyOptions({
          upColor: e.risingColor,
          downColor: e.fallingColor,
          priceLineVisible: e.showPriceLine,
          lastValueVisible: e.showPriceLabel
        });
      } else {
        this.series?.applyOptions({
          color: e.risingColor,
          priceLineVisible: e.showPriceLine,
          lastValueVisible: e.showPriceLabel
        });
      }
      this.updateData();
    }
    this.drawingController?.setUserDrawingEnabled(e.drawingToolsEnabled);
    applyManualPriceRanges(r);
    this.chartNavigation?.schedule();
    this.drawingController?.redraw();
  }
  getChartNavigation() {
    return this.chartNavigation;
  }
  getDrawingController() {
    return this.drawingController;
  }
  applyLivePrice(e, n, i, r) {
    if (this.destroyed || this.market.provider !== "binance" || this.market.id !== e || this.loadedMarketId !== this.market.id || this.loadedInterval !== this.interval || !this.candles.length || !Number.isFinite(r) || r <= 0) {
      return false;
    }
    const a = this.candles;
    const o = mergeLivePriceIntoCandles({
      candles: this.candles,
      sourceCandles: [],
      source: {
        targetMs: r,
        sourceInterval: null,
        sourceMs: null
      }
    }, n, i);
    if (o.candles.at(-1)) {
      this.candles = o.candles;
      this.updateData(a);
      this.renderLatestOhlc();
      this.drawingController?.redraw();
      return true;
    } else {
      return false;
    }
  }
  updateDrawingStorageSession(e, n = "") {
    if (n) {
    }
    this.drawingStorageSessionId = e;
    this.drawingController?.switchStorageSession(e, {
      migrateFromSessionId: n || undefined
    });
  }
  updateMarkets(e) {
    this.markets = e;
    const n = e.find(i => i.id === this.market.id);
    if (n) {
      this.market = n;
    }
    if (!this.symbolMenu.hidden) {
      this.renderSymbolResults();
    }
  }
  async reload(e) {
    if (e) {
      }
    if (e) {
      this.chartNavigation?.cancelGesture();
    }
    if (e) {
      this.invalidateVolumeProfileSnapshot();
    }
    const n = ++this.loadGeneration;
    const i = this.market;
    const r = this.interval;
    if (this.refreshTimer !== null) {
      window.clearTimeout(this.refreshTimer);
    }
    this.refreshTimer = null;
    const a = e || this.candles.length === 0;
    this.loadingElement.hidden = !a;
    this.errorElement.hidden = true;
    try {
      const o = await this.loadCandles(i, r);
      if (this.destroyed || n !== this.loadGeneration) {
        return false;
      }
      if (!o.length) {
        throw new Error("暂无行情");
      }
      const s = this.candles;
      this.candles = o;
      this.loadedMarketId = i.id;
      this.loadedInterval = r;
      this.updateData(s);
      if (e) {
        this.chart?.panes().forEach(c => this.chart?.priceScale("right", c.paneIndex()).setAutoScale(true));
        this.chart?.timeScale().fitContent();
      }
      this.renderLatestOhlc();
      window.requestAnimationFrame(() => {
        this.drawingController?.redraw();
        this.extremaOverlay?.update();
      });
      return true;
    } catch {
      if (!this.destroyed && n === this.loadGeneration) {
        if (a || this.candles.length === 0) {
          this.errorElement.hidden = false;
        }
      }
      return false;
    } finally {
      if (!this.destroyed && n === this.loadGeneration) {
        this.loadingElement.hidden = true;
        this.scheduleRefresh();
      }
    }
  }
  updateData(e = []) {
    if (!this.series || !this.candles.length) {
      return;
    }
    const n = _q(this.candles, this.settings);
    const i = e.length ? _q(e, this.settings) : [];
    let r = 0;
    while (r < i.length && r < n.length && I0e(i[r], n[r])) {
      r += 1;
    }
    if (r === i.length && r === n.length) {
      return;
    }
    const a = i.length > 0 && r >= i.length - 1 && n.length >= i.length;
    runWithBatchedUpdates(this.chart, () => {
      if (a) {
        n.slice(r).forEach(o => this.series?.update(o));
      } else {
        this.series.setData(n);
      }
      this.updateMainIndicatorData();
      this.updateIndicatorData();
    });
    this.extremaOverlay?.schedule();
  }
  renderOhlc(e, n) {
    const i = e.close - e.open;
    const r = e.open ? i / e.open * 100 : 0;
    const a = e.open ? (e.high - e.low) / e.open * 100 : 0;
    const o = i >= 0 ? "positive" : "negative";
    const s = [Sh(e.open), Sh(e.high), Sh(e.low), Sh(e.close), `${r.toFixed(2)}%(${Sh(i)})`, `${a.toFixed(2)}%`];
    this.ohlcElement.hidden &&= false;
    const c = M0e(n);
    if (this.ohlcTimeElement.textContent !== c) {
      this.ohlcTimeElement.textContent = c;
    }
    this.ohlcValueElements.forEach((d, u) => {
      const h = s[u] || "";
      if (d.textContent !== h) {
        d.textContent = h;
      }
      d.classList.toggle("positive", o === "positive");
      d.classList.toggle("negative", o === "negative");
    });
  }
  renderLatestOhlc() {
    if (this.hoveredOhlcSourceTime !== null) {
      const n = this.candles.find(i => i.time === this.hoveredOhlcSourceTime);
      if (n) {
        this.renderOhlc(n, n.time + Pa);
        return;
      }
      this.hoveredOhlcSourceTime = null;
    }
    const e = this.candles.at(-1);
    if (e) {
      this.renderOhlc(e, e.time + Pa);
    }
  }
  scheduleRefresh() {
    if (this.refreshTimer !== null) {
      window.clearTimeout(this.refreshTimer);
    }
    this.refreshTimer = window.setTimeout(() => {
      this.reload(false);
    }, S0e);
  }
  destroy() {
    if (!this.destroyed) {
      this.symbolPriceFlash.clear();
      this.destroyed = true;
      this.crosshairFrame.cancel();
      this.loadGeneration += 1;
      if (this.refreshTimer !== null) {
        window.clearTimeout(this.refreshTimer);
      }
      this.resizeObserver?.disconnect();
      this.host.removeEventListener("click", this.handleToolbarClick);
      this.symbolSearch.removeEventListener("input", this.handleSymbolSearchInput);
      this.errorElement.removeEventListener("click", this.handleRetry);
      this.chartElement.removeEventListener("wheel", this.handleWheel, {
        capture: true
      });
      this.viewportElement.removeEventListener("pointerleave", this.handleViewportLeave);
      document.removeEventListener("pointerdown", this.handleOutsidePointerDown);
      document.removeEventListener("keydown", this.handleKeyDown);
      this.drawingController?.destroy();
      this.drawingController = null;
      this.extremaOverlay?.destroy();
      this.extremaOverlay = null;
      this.chartNavigation?.destroy();
      this.chartNavigation = null;
      this.chart?.remove();
      this.chart = null;
      this.host.replaceChildren();
    }
  }
}

function resolveMarketLocaleCode() {
  const t = toLocaleTag();
  if (t === "zh-CN" || t === "zh-TW") {
    return t;
  } else {
    return "en";
  }
}
function unsubscribeBinanceStreamById(t) {
  if (t) {
    window.veluneDesktop?.unsubscribeBinanceMarketStreams?.({
      subscriptionId: t
    }).catch(() => {});
  }
}
const DEFAULT_MARKET_SYMBOL = "BTCUSDT";
const DEFAULT_PERIOD_RESOLUTION = "60";
const USDT_QUOTE_SUFFIX = "USDT";
const DEFAULT_VENUE_NAME = "币安";
const DEFAULT_PRICE_FORMAT = {
  type: "price",
  precision: 2,
  minMove: 0.01
};
const UI_FONT_STACK = "\"Segoe UI\", \"Microsoft YaHei\", Arial, sans-serif";
const PERIODS_STORAGE_KEY = "Velune.market-periods.v1";
const PERIODS_STORAGE_LEGACY_KEY = "Velune.trading-market.periods.v1";
const FAVORITE_SYMBOLS_STORAGE_KEY = "Velune.favorite-symbols.v1";
const FAVORITE_RECORDS_STORAGE_KEY = "Velune.favorite-records.v1";
const FAVORITE_SYMBOLS_LEGACY_KEY = "Velune.trading-market.favorites.v1";
const FAVORITE_RECORDS_LEGACY_KEY = "Velune.trading-market.favorite-records.v1";
const DRAWING_WORKSPACE_STORAGE_PREFIX = "Velune.last-drawing-workspace.v1.";
const DRAWING_WORKSPACE_LEGACY_PREFIX = "Velune.trading-market.last-drawing-workspace.v1.";
const INDICATOR_SETTINGS_KEY = "Velune.indicator-settings.v4";
const INDICATOR_SETTINGS_LEGACY_V3_KEY = "Velune.trading-market.indicator-settings.v3";
const INDICATOR_SETTINGS_LEGACY_V2_KEY = "Velune.trading-market.indicator-settings.v2";
const INDICATOR_SETTINGS_LEGACY_V1_KEY = "Velune.trading-market.indicator-settings.v1";
function buildSplitPaneStorageKey(t, e) {
  return `${t.trim() || "velune-unassigned"}::split-pane:${Math.max(1, Math.trunc(e))}`;
}

const MAX_FAVORITE_ITEMS = 500;
// Maximum symbols shown in the title-bar favorite ticker strip.
const MAX_FAVORITE_TICKERS = 20;
const DEFAULT_PERP_SEED_SYMBOLS = ["BTCUSDT", "ETHUSDT"];
// Deferred repaint delay when the tab is hidden (falls back to a timer).
const BACKGROUND_REPAINT_DELAY_MS = 1000;
// Live-chart full repaint throttle: at most one full refresh per second.
const LIVE_CHART_FULL_REFRESH_INTERVAL_MS = 1000;
// A quote counts as fresh within 10s of receipt (used for staleness checks).
const QUOTE_FRESHNESS_WINDOW_MS = 10000;
// Live-price cache entries older than 2 minutes are treated as stale.
const LIVE_PRICE_STALENESS_MS = 120000;
// Favorite-ticker REST fallback poll cadence while sockets are quiet.
const FAVORITE_FALLBACK_POLL_INTERVAL_MS = 1000;
// Abort a hanging fallback quote request after 8s.
const FALLBACK_REQUEST_TIMEOUT_MS = 8000;
// A socket feed is "quiet" after 3s without an update (fallback takes over).
const SOCKET_QUIET_THRESHOLD_MS = 3000;
// How many quiet symbols each fallback round-robin pass covers.
const FALLBACK_BATCH_SIZE = 4;
// Wait before re-establishing ticker sockets after a stream failure.
const TICKER_RECONNECT_DELAY_MS = 1500;
const SOCKET_RECONNECT_DELAY_MS = 1500;
const DEFAULT_RETRY_DELAY_MS = 60000;
// Extra jitter buffer added on top of the reported rate-limit cooldown.
const RATE_LIMIT_RETRY_JITTER_MS = 500;
// Cooldown before allowing another history backfill after a load finishes.
const HISTORY_RELOAD_COOLDOWN_MS = 1800;
const BINANCE_COMPOSITE_ID_PATTERN = /^BINANCE:(FUTURES|SPOT):([A-Z0-9_\p{Script=Han}]{2,40})$/u;
const BINANCE_SYMBOL_PATTERN = /^[A-Z0-9_\p{Script=Han}]{2,40}$/u;
const BINANCE_UNAVAILABLE_ERROR_CODES = new Set(["BINANCE_MARKET_SYMBOL_INVALID", "BINANCE_MARKET_SYMBOL_UNAVAILABLE"]);
const BINANCE_UNAVAILABLE_MESSAGE = "该交易对已下架或不受 Binance 支持";
const rateLimitResetAtByMarket = new Map([["futures", 0], ["spot", 0]]);
function normalizeBinanceMarketType(t) {
  if (String(t || "").toLowerCase() === "spot") {
    return "spot";
  } else {
    return "futures";
  }
}
function readRateLimitCooldownMs(t = Date.now(), e) {
  if (e != null) {
    return Math.max(0, Number(rateLimitResetAtByMarket.get(normalizeBinanceMarketType(e)) || 0) - t);
  } else {
    return Math.max(0, ...[...Rk.values()].map(n => n - t));
  }
}
function recordRateLimitCooldown(t, e) {
  const n = Number(t);
  const i = Number.isFinite(n) && n > 0 ? Math.ceil(n) : DEFAULT_RETRY_DELAY_MS;
  const r = normalizeBinanceMarketType(e);
  rateLimitResetAtByMarket.set(r, Math.max(Number(rateLimitResetAtByMarket.get(r) || 0), Date.now() + i));
  return i;
}
function formatRateLimitRetryMessage(t, e) {
  return `${e?.origin === "local_budget" ? "客户端行情请求正在排队" : "Binance 行情请求频率受限"}，约 ${Math.max(1, Math.ceil(t / 1000))} 秒后自动重试`;
}
function readRetryAfterMs(t) {
  const e = Number(t?.retryAfterMs);
  return Number.isFinite(e) && e > 0 ? e : e;
}
function normalizeBinanceSymbol(t) {
  const e = String(t || "").trim().toUpperCase();
  if (BINANCE_SYMBOL_PATTERN.test(e)) {
    return e;
  } else {
    return null;
  }
}
function createBinanceSymbolError(t = BINANCE_UNAVAILABLE_MESSAGE) {
  const e = new Error(t);
  e.name = "BinanceMarketSymbolError";
  e.code = "BINANCE_MARKET_SYMBOL_INVALID";
  return e;
}
function isBinanceSymbolUnavailableError(t) {
  const e = t;
  const n = String(e?.code || "").trim().toUpperCase();
  if (BINANCE_UNAVAILABLE_ERROR_CODES.has(n)) {
    return true;
  }
  const i = String(e?.message || t || "");
  return /(?:invalid|unknown)\s+(?:binance\s+)?symbol|binance[^\n]*symbol[^\n]*(?:invalid|unavailable)|交易对已下架|不受\s*binance\s*支持/iu.test(i);
}
function buildUnavailableSymbolFallback(t, e) {
  if (t === "binance" && isBinanceSymbolUnavailableError(e)) {
    return {
      message: `${BINANCE_UNAVAILABLE_MESSAGE}，点击返回 BTC/USDT`,
      action: "open-default-market",
      ariaLabel: `${BINANCE_UNAVAILABLE_MESSAGE}，点击加载 BTC/USDT 永续合约`
    };
  } else {
    return {
      message: `${String(e?.message || "行情加载失败").trim()} 点击重试`,
      action: "retry",
      ariaLabel: ""
    };
  }
}

const MARKET_CATEGORIES = [{
  id: "all",
  label: "全部"
}, {
  id: "stock",
  label: "股票"
}, {
  id: "fund",
  label: "基金"
}, {
  id: "futures",
  label: "期货"
}, {
  id: "forex",
  label: "外汇"
}, {
  id: "crypto",
  label: "加密货币"
}, {
  id: "index",
  label: "指数"
}, {
  id: "bond",
  label: "债券"
}, {
  id: "economy",
  label: "经济"
}, {
  id: "options",
  label: "期权"
}];
const MARKET_FILTER_DEFAULT_LIMIT = 30;
function passesMarketCategoryFilter(t, e) {
  if (t === "all") {
    return true;
  }
  if (t === "stock") {
    return e === "stock" || e === "a-share";
  }
  if (t === "fund") {
    return e === "etf";
  }
  if (t === "futures") {
    return e === "futures";
  }
  if (t === "forex") {
    return e === "forex";
  }
  if (t === "crypto") {
    return e === "crypto";
  }
  if (t === "index") {
    return e === "index";
  }
  if (t === "bond") {
    return e === "bond";
  }
  if (t === "economy") {
    return e === "economy";
  }
  if (t === "options") {
    return e === "option";
  }
  return e === t;
}
function normalizeAssetClassName(t, e = "stock") {
  const n = String(t || "").trim().toLowerCase();
  if (["crypto", "commodity", "etf", "stock", "preipo", "index", "forex", "a-share", "futures", "bond", "economy", "reit"].includes(n)) {
    return n;
  } else {
    return e;
  }
}
function resolveChineseExchangeLabel(t) {
  const e = String(t || "").replace(/[\r\n\0]+/g, " ").trim();
  const n = e.toUpperCase();
  if (n === "SH" || n === "SSE" || e.includes("上海")) {
    return "上交所";
  } else if (n === "SZ" || n === "SZSE" || e.includes("深圳")) {
    return "深交所";
  } else if (n === "BJ" || n === "BSE" || e.includes("北京")) {
    return "北交所";
  } else {
    return e.slice(0, 80) || "A股市场";
  }
}
function readUnderlyingSubTypeList(t) {
  if (Array.isArray(t.underlyingSubType)) {
    return t.underlyingSubType;
  } else if (t.underlyingSubType) {
    return [t.underlyingSubType];
  } else {
    return [];
  }
}
function classifyUnderlyingAssetType(t) {
  const e = String(t.underlyingType || "").trim().toUpperCase();
  const n = readUnderlyingSubTypeList(t).map(i => String(i).trim().toUpperCase());
  if (n.includes("ETF")) {
    return "etf";
  } else if (n.some(i => i === "PRE-IPO" || i === "PRE_IPO" || i === "PREMARKET")) {
    return "preipo";
  } else if (e === "COMMODITY") {
    return "commodity";
  } else if (e === "ETF") {
    return "etf";
  } else if (e === "PREMARKET" || e === "PRE_IPO" || e === "PRE-IPO") {
    return "preipo";
  } else if (e === "INDEX") {
    return "index";
  } else if (e === "FOREX" || e === "FX") {
    return "forex";
  } else if (String(t.contractType || "").toUpperCase() === "TRADIFI_PERPETUAL") {
    return "stock";
  } else {
    return "crypto";
  }
}
function getCacheEntryByUpperKey(t, e) {
  const n = String(t || "").trim().toUpperCase();
  if (!n) {
    return null;
  }
  const i = e.get(n);
  if (i) {
    return i;
  }
  const r = /[BT]$/.test(n) ? n.slice(0, -1) : "";
  return r && e.get(r) || null;
}
function isTradfiPerpetualContract(t) {
  const e = readUnderlyingSubTypeList(t);
  return String(t.contractType || "").toUpperCase() === "TRADIFI_PERPETUAL" || e.some(n => String(n).trim().toLowerCase() === "tradfi");
}
const DEFAULT_TIMEFRAMES = [{
  amount: 1,
  unit: "w"
}, {
  amount: 1,
  unit: "d"
}, {
  amount: 5,
  unit: "m"
}, {
  amount: 15,
  unit: "m"
}, {
  amount: 1,
  unit: "h"
}, {
  amount: 4,
  unit: "h"
}];
const DIVERGENCE_EXCLUDED_INDICATORS = new Set(["momentum", "roc", "obv", "mfi", "willr"]);
const MAIN_INDICATOR_CATALOG = [{
  id: "ma",
  label: "MA",
  name: "移动平均线",
  parameters: "5,10,20,30,60"
}, {
  id: "ema",
  label: "EMA",
  name: "指数移动平均线",
  parameters: "5,10,20,30,60"
}, {
  id: "boll",
  label: "BOLL",
  name: "布林带",
  parameters: "20,2"
}, {
  id: "td",
  label: "TD",
  name: "TD序列",
  parameters: "9"
}, {
  id: "bbi",
  label: "BBI",
  name: "多空指标",
  parameters: "3,6,12,24"
}, {
  id: "vpvr",
  label: "VPVR",
  name: "可见范围成交量分布",
  parameters: "96"
}];
const defineIndicatorParameter = (t, e, n = {}) => ({
  label: t,
  defaultValue: e,
  min: n.min ?? 1,
  max: n.max ?? 500,
  step: n.step ?? 1
});
const INDICATOR_CATALOG = [{
  scope: "main",
  id: "ma",
  label: "MA",
  name: "移动平均线",
  description: "用五个不同周期的简单移动平均线观察价格趋势、支撑阻力与均线排列。",
  parameters: [defineIndicatorParameter("短周期", 5), defineIndicatorParameter("中周期", 10), defineIndicatorParameter("长周期", 20), defineIndicatorParameter("超长周期", 30), defineIndicatorParameter("极长周期", 60)],
  display: [{
    key: "short",
    label: "短周期均线",
    color: "#d1ab2e",
    defaultLineWidth: 1
  }, {
    key: "medium",
    label: "中周期均线",
    color: "#2dccac",
    defaultLineWidth: 2
  }, {
    key: "long",
    label: "长周期均线",
    color: "#c935cc",
    defaultLineWidth: 1
  }, {
    key: "extraLong",
    label: "超长周期均线",
    color: "#5b95e5",
    defaultLineWidth: 1
  }, {
    key: "ultraLong",
    label: "极长周期均线",
    color: "#f59e0b",
    defaultLineWidth: 1
  }]
}, {
  scope: "main",
  id: "ema",
  label: "EMA",
  name: "指数移动平均线",
  description: "对近期价格赋予更高权重的移动平均线，用于更灵敏地识别趋势变化。",
  parameters: [defineIndicatorParameter("短周期", 5), defineIndicatorParameter("中周期", 10), defineIndicatorParameter("长周期", 20), defineIndicatorParameter("超长周期", 30), defineIndicatorParameter("极长周期", 60)],
  display: [{
    key: "short",
    label: "短周期均线",
    color: "#d1ab2e",
    defaultLineWidth: 1
  }, {
    key: "medium",
    label: "中周期均线",
    color: "#2dccac",
    defaultLineWidth: 2
  }, {
    key: "long",
    label: "长周期均线",
    color: "#c935cc",
    defaultLineWidth: 1
  }, {
    key: "extraLong",
    label: "超长周期均线",
    color: "#5b95e5",
    defaultLineWidth: 1
  }, {
    key: "ultraLong",
    label: "极长周期均线",
    color: "#f59e0b",
    defaultLineWidth: 1
  }]
}, {
  scope: "main",
  id: "boll",
  label: "BOLL",
  name: "布林带",
  description: "由中轨移动平均线和上下波动带组成，用于观察波动率、趋势区间与价格突破。",
  parameters: [defineIndicatorParameter("计算周期", 20), defineIndicatorParameter("标准差倍数", 2, {
    min: 0.1,
    max: 10,
    step: 0.1
  })],
  display: [{
    key: "upper",
    label: "上轨",
    color: "#d1ab2e",
    defaultLineWidth: 1
  }, {
    key: "middle",
    label: "中轨",
    color: "#2dccac",
    defaultLineWidth: 2
  }, {
    key: "lower",
    label: "下轨",
    color: "#c935cc",
    defaultLineWidth: 1
  }]
}, {
  scope: "main",
  id: "td",
  label: "TD",
  name: "TD序列",
  description: "连续比较当前收盘价与前四根K线收盘价，标记趋势计数并辅助识别潜在衰竭。",
  parameters: [defineIndicatorParameter("计数周期", 9, {
    min: 2,
    max: 30
  })],
  display: [{
    key: "buy",
    label: "买入计数",
    color: "#16a873",
    type: "markers"
  }, {
    key: "sell",
    label: "卖出计数",
    color: "#ef5350",
    type: "markers"
  }]
}, {
  scope: "main",
  id: "bbi",
  label: "BBI",
  name: "多空指标",
  description: "综合多个周期移动平均线形成一条均衡线，用于判断市场整体多空方向。",
  parameters: [defineIndicatorParameter("周期一", 3), defineIndicatorParameter("周期二", 6), defineIndicatorParameter("周期三", 12), defineIndicatorParameter("周期四", 24)],
  display: [{
    key: "bbi",
    label: "BBI",
    color: "#5b95e5",
    defaultLineWidth: 2
  }]
}, {
  scope: "main",
  id: "vpvr",
  label: "VPVR",
  name: "可见范围成交量分布",
  description: "把当前屏幕内K线的成交量按高低价覆盖范围分配到价格档位，突出70%价值区和最大成交量价位（POC）。OHLCV不含逐笔成交价，因此分档结果为区间估算。",
  parameters: [defineIndicatorParameter("价格区间数", 96, {
    min: 8,
    max: 96
  })],
  display: [{
    key: "volume",
    label: "成交量分布",
    color: "#5b95e5",
    type: "histogram"
  }, {
    key: "poc",
    label: "最大成交量价位（POC）",
    color: "#5b95e5",
    type: "markers"
  }]
}, {
  scope: "sub",
  id: "volume",
  label: "VOLUME",
  name: "成交量",
  description: "展示每根K线的成交量，并用两条成交量均线观察量能趋势。",
  parameters: [defineIndicatorParameter("均线周期一", 5), defineIndicatorParameter("均线周期二", 10)],
  display: [{
    key: "volume",
    label: "成交量",
    color: Vp,
    type: "histogram"
  }, {
    key: "ma5",
    label: "均线一",
    color: "#22b8cf",
    defaultLineWidth: 1
  }, {
    key: "ma10",
    label: "均线二",
    color: "#e5ad25",
    defaultLineWidth: 1
  }]
}, {
  scope: "sub",
  id: "macd",
  label: "MACD",
  name: "指数平滑异同移动平均线",
  description: "通过快慢指数均线的差值、信号线和柱状图观察趋势方向与动能变化。",
  parameters: [defineIndicatorParameter("快线周期", 12), defineIndicatorParameter("慢线周期", 26), defineIndicatorParameter("信号周期", 9)],
  display: [{
    key: "dif",
    label: "DIF",
    color: "#22b8cf"
  }, {
    key: "dea",
    label: "DEA",
    color: "#e5ad25"
  }, {
    key: "histogram",
    label: "MACD柱",
    color: Vp,
    type: "histogram"
  }]
}, {
  scope: "sub",
  id: "rsi",
  label: "RSI",
  name: "相对强弱指标",
  description: "衡量一段周期内上涨与下跌动能的相对强弱，常用于观察超买和超卖。",
  parameters: [defineIndicatorParameter("计算周期", 14)],
  display: [{
    key: "rsi",
    label: "RSI",
    color: "#8b5cf6"
  }]
}, {
  scope: "sub",
  id: "kdj",
  label: "KDJ",
  name: "随机指标",
  description: "根据周期高低价与收盘价计算K、D、J三条曲线，观察短期动能和拐点。",
  parameters: [defineIndicatorParameter("计算周期", 9), defineIndicatorParameter("K平滑", 3), defineIndicatorParameter("D平滑", 3)],
  display: [{
    key: "k",
    label: "K",
    color: "#22b8cf"
  }, {
    key: "d",
    label: "D",
    color: "#e5ad25"
  }, {
    key: "j",
    label: "J",
    color: "#8b5cf6"
  }]
}, {
  scope: "sub",
  id: "stoch",
  label: "STOCH",
  name: "随机震荡指标",
  description: "比较收盘价在近期价格区间中的位置，并通过平滑后的K、D线观察动能。",
  parameters: [defineIndicatorParameter("计算周期", 14), defineIndicatorParameter("K平滑", 3), defineIndicatorParameter("D平滑", 3)],
  display: [{
    key: "k",
    label: "%K",
    color: "#22b8cf"
  }, {
    key: "d",
    label: "%D",
    color: "#e5ad25"
  }]
}, {
  scope: "sub",
  id: "cci",
  label: "CCI",
  name: "顺势指标",
  description: "衡量典型价格偏离其统计均值的程度，用于识别趋势强弱和极端波动。",
  parameters: [defineIndicatorParameter("计算周期", 20)],
  display: [{
    key: "cci",
    label: "CCI",
    color: "#8b5cf6"
  }]
}, {
  scope: "sub",
  id: "atr",
  label: "ATR",
  name: "平均真实波幅",
  description: "统计真实波幅的平滑均值，用于衡量市场波动率而非涨跌方向。",
  parameters: [defineIndicatorParameter("计算周期", 14)],
  display: [{
    key: "atr",
    label: "ATR",
    color: "#e5ad25"
  }]
}, {
  scope: "sub",
  id: "adx",
  label: "ADX",
  name: "平均趋向指标",
  description: "结合ADX与正负方向指标衡量趋势强度，并辅助判断多空方向。",
  parameters: [defineIndicatorParameter("计算周期", 14)],
  display: [{
    key: "adx",
    label: "ADX",
    color: "#e5ad25"
  }, {
    key: "positiveDi",
    label: "+DI",
    color: "#16a873"
  }, {
    key: "negativeDi",
    label: "-DI",
    color: "#ef5350"
  }]
}, {
  scope: "sub",
  id: "momentum",
  label: "MOM",
  name: "动量指标",
  description: "计算当前价格与指定周期前价格的差值，用于观察价格变化速度。",
  parameters: [defineIndicatorParameter("计算周期", 10)],
  display: [{
    key: "momentum",
    label: "MOM",
    color: "#3b82f6"
  }]
}, {
  scope: "sub",
  id: "roc",
  label: "ROC",
  name: "变动率指标",
  description: "计算当前价格相对指定周期前价格的百分比变化，反映趋势动能。",
  parameters: [defineIndicatorParameter("计算周期", 12)],
  display: [{
    key: "roc",
    label: "ROC",
    color: "#ec4899"
  }]
}, {
  scope: "sub",
  id: "obv",
  label: "OBV",
  name: "能量潮",
  description: "按价格涨跌累加或扣减成交量，用于观察量价是否同步。",
  parameters: [],
  display: [{
    key: "obv",
    label: "OBV",
    color: "#3b82f6"
  }]
}, {
  scope: "sub",
  id: "mfi",
  label: "MFI",
  name: "资金流量指标",
  description: "结合典型价格与成交量估算资金流入流出强度，常用于观察超买和超卖。",
  parameters: [defineIndicatorParameter("计算周期", 14)],
  display: [{
    key: "mfi",
    label: "MFI",
    color: "#16a873"
  }]
}, {
  scope: "sub",
  id: "willr",
  label: "W%R",
  name: "威廉指标",
  description: "衡量收盘价在近期最高价与最低价区间中的相对位置。",
  parameters: [defineIndicatorParameter("计算周期", 14)],
  display: [{
    key: "willr",
    label: "W%R",
    color: "#22b8cf"
  }]
}];
const buildIndicatorScopeKey = (t, e) => `${t}:${e}`;
function createDefaultIndicatorSettings() {
  return Object.fromEntries(INDICATOR_CATALOG.map(t => [buildIndicatorScopeKey(t.scope, t.id), {
    enabled: t.scope === "sub" && t.id === "volume",
    parameters: t.parameters.map(e => e.defaultValue),
    series: Object.fromEntries(t.display.map(e => [e.key, {
      visible: true,
      color: e.color,
      lineWidth: e.defaultLineWidth ?? 2,
      ...(t.scope === "sub" && e.type === "histogram" ? {
        histogramStyle: "solid"
      } : {})
    }]))
  }]));
}
function cloneIndicatorSettingsSnapshot(t) {
  return Object.fromEntries(Object.entries(t).map(([e, n]) => [e, {
    enabled: n.enabled,
    parameters: [...n.parameters],
    series: Object.fromEntries(Object.entries(n.series).map(([i, r]) => [i, {
      ...r
    }]))
  }]));
}
function normalizeStoredIndicatorSettings(t) {
  const e = createDefaultIndicatorSettings();
  if (!t || typeof t != "object") {
    return e;
  }
  const n = t;
  INDICATOR_CATALOG.forEach(i => {
    const r = buildIndicatorScopeKey(i.scope, i.id);
    const a = e[r];
    const o = n[r];
    if (!o || typeof o != "object") {
      return;
    }
    const s = o;
    const c = Array.isArray(s.parameters) ? s.parameters : [];
    const d = i.parameters.map((p, f) => {
      const m = Number(c[f]);
      if (!Number.isFinite(m)) {
        return p.defaultValue;
      }
      const g = Math.min(Math.max(m, p.min), p.max);
      if (p.step >= 1) {
        return Math.round(g);
      } else {
        return Math.round(g / p.step) * p.step;
      }
    });
    const u = s.series && typeof s.series == "object" ? s.series : {};
    const h = Object.fromEntries(i.display.map(p => {
      const f = u[p.key];
      const m = f && typeof f == "object" ? f : {};
      const g = typeof m.color == "string" && /^#[0-9a-f]{6}(?:[0-9a-f]{2})?$/i.test(m.color) ? m.color : a.series[p.key].color;
      const _ = [1, 2, 3].includes(Number(m.lineWidth)) ? Number(m.lineWidth) : a.series[p.key].lineWidth;
      return [p.key, {
        visible: typeof m.visible == "boolean" ? m.visible : true,
        color: g,
        lineWidth: _,
        ...(i.scope === "sub" && p.type === "histogram" ? {
          histogramStyle: m.histogramStyle === "hollow" ? "hollow" : "solid"
        } : {})
      }];
    }));
    e[r] = {
      enabled: s.enabled === true,
      parameters: d,
      series: h
    };
  });
  return e;
}
function migrateVolumeMaLineWidth(t) {
  const e = cloneIndicatorSettingsSnapshot(t);
  const n = e[buildIndicatorScopeKey("sub", "volume")]?.series;
  ["ma5", "ma10"].forEach(i => {
    const r = n?.[i];
    if (r?.lineWidth === 2) {
      r.lineWidth = 1;
    }
  });
  return e;
}
function migrateBullishColorValue(t) {
  const e = cloneIndicatorSettingsSnapshot(t);
  [["sub:volume", "volume"], ["sub:macd", "histogram"]].forEach(([n, i]) => {
    const r = e[n]?.series[i];
    if (r?.color.toLowerCase() === "#16a873") {
      r.color = Vp;
    }
  });
  return e;
}
function migrateVpvrParameterDefaults(t) {
  const e = cloneIndicatorSettingsSnapshot(t);
  const n = e[buildIndicatorScopeKey("main", "vpvr")];
  if (n?.parameters[0] === 32) {
    n.parameters[0] = 96;
  }
  if (n?.series.poc?.color.toLowerCase() === "#f59e0b") {
    n.series.poc.color = "#5b95e5";
  }
  return e;
}
const RESOLUTION_TO_MS_MAP = {
  "1m": 60000,
  "3m": 180000,
  "5m": 300000,
  "15m": 900000,
  "30m": 1800000,
  "1h": 3600000,
  "2h": 7200000,
  "4h": 14400000,
  "6h": 21600000,
  "8h": 28800000,
  "12h": 43200000,
  "1d": 86400000,
  "3d": 259200000,
  "1w": 604800000,
  "1M": 2592000000
};
const DURATION_UNIT_LABELS = {
  s: "秒",
  m: "分",
  h: "时",
  d: "日",
  w: "周",
  M: "月",
  Y: "年"
};
const CHART_TIME_OFFSET_SECONDS = 28800;
function toTradingViewResolution(t) {
  const e = Math.max(1, Math.trunc(t.amount));
  if (t.unit === "s") {
    return `${e}S`;
  } else if (t.unit === "m") {
    return String(e);
  } else if (t.unit === "h") {
    return String(e * 60);
  } else if (t.unit === "d") {
    return `${e}D`;
  } else if (t.unit === "M") {
    return `${e}M`;
  } else if (t.unit === "Y") {
    return `${e * 12}M`;
  } else {
    return `${e}W`;
  }
}
function parseTimeframeInput(t) {
  const e = String(t || "").trim();
  const n = /^(\d+)([sSmMhHdDwWyYM]?)$/.exec(e);
  if (!n) {
    return null;
  }
  const i = Number(n[1]);
  if (!Number.isInteger(i) || i < 1 || i > 10000) {
    return null;
  }
  const r = n[2];
  if (r.toUpperCase() === "S") {
    return {
      amount: i,
      unit: "s"
    };
  } else if (r.toUpperCase() === "H") {
    return {
      amount: i,
      unit: "h"
    };
  } else if (r.toUpperCase() === "D") {
    return {
      amount: i,
      unit: "d"
    };
  } else if (r.toUpperCase() === "W") {
    return {
      amount: i,
      unit: "w"
    };
  } else if (r.toUpperCase() === "Y") {
    return {
      amount: i,
      unit: "Y"
    };
  } else if (r === "M") {
    if (i % 12 === 0) {
      return {
        amount: i / 12,
        unit: "Y"
      };
    } else {
      return {
        amount: i,
        unit: "M"
      };
    }
  } else if (i % 60 === 0) {
    return {
      amount: i / 60,
      unit: "h"
    };
  } else {
    return {
      amount: i,
      unit: "m"
    };
  }
}
function normalizeYearTimeframeToMonth(t) {
  const e = parseTimeframeInput(t);
  if (e) {
    if (e.unit === "Y") {
      return `${e.amount * 12}M`;
    } else {
      return `${e.amount}${e.unit}`;
    }
  } else {
    return String(t || "").trim().toLowerCase();
  }
}
function canonicalizeTimeframeLabel(t) {
  const e = /^(\d+)(s|m|h|d|w|M|Y)$/i.exec(String(t || "").trim());
  if (!e) {
    return String(t || "").trim().toUpperCase();
  }
  const n = e[2];
  const i = n === "M" ? "M" : n.toUpperCase() === "Y" ? "Y" : n.toLowerCase();
  return toTradingViewResolution({
    amount: Number(e[1]),
    unit: i
  });
}
function hasCandleTimeGap(t, e) {
  const n = String(e || "").trim();
  const i = (parseDurationToMs(n) || 0) / 1000;
  if (!i || t.length < 2) {
    return false;
  }
  const a = [...new Set(t.map(d => Number(d.time)).filter(d => Number.isFinite(d) && d > 0))].sort((d, u) => d - u).slice(-32);
  const o = a.slice(1).map((d, u) => d - a[u]);
  if (!o.length) {
    return false;
  }
  const s = /^(\d+)M$/.exec(n);
  return (s ? o.filter(d => {
    const u = Number(s[1]);
    const h = u * 28 * 86400;
    const p = u * 31 * 86400;
    return d >= h && d <= p;
  }).length : o.filter(d => d === i).length) >= Math.ceil(o.length * 0.8);
}
function isDailyOrWeeklyResolution(t) {
  return /^\d+[DW]$/i.test(String(t || "").trim());
}
function formatDurationAmountWithUnit(t) {
  return `${Math.max(1, Math.trunc(t.amount))}${DURATION_UNIT_LABELS[t.unit]}`;
}
function isValidTimeframeObject(t) {
  if (!t || typeof t != "object") {
    return false;
  }
  const e = t;
  return Number.isInteger(e.amount) && Number(e.amount) >= 1 && Number(e.amount) <= 10000 && ["s", "m", "h", "d", "w", "M", "Y"].includes(String(e.unit));
}
function normalizeTimeframeList(t) {
  if (!Array.isArray(t)) {
    return DEFAULT_TIMEFRAMES.map(i => ({
      ...i
    }));
  }
  const e = new Set();
  const n = [];
  t.forEach(i => {
    if (!isValidTimeframeObject(i)) {
      return;
    }
    const r = {
      amount: i.amount,
      unit: i.unit
    };
    const a = toTradingViewResolution(r);
    if (!e.has(a)) {
      e.add(a);
      n.push(r);
    }
  });
  if (n.length) {
    return n;
  } else {
    return DEFAULT_TIMEFRAMES.map(i => ({
      ...i
    }));
  }
}
function loadStoredTimeframeList(storage) {
  try {
    const raw = storage.getItem(PERIODS_STORAGE_KEY) ?? storage.getItem(PERIODS_STORAGE_LEGACY_KEY);
    if (raw) {
      return normalizeTimeframeList(JSON.parse(raw));
    } else {
      return clonePeriodList(DEFAULT_TIMEFRAMES);
    }
  } catch {
    return clonePeriodList(DEFAULT_TIMEFRAMES);
  }
}
function sanitizeTimeframeStringList(t) {
  if (!Array.isArray(t)) {
    return [];
  }
  const e = new Set();
  t.forEach(n => {
    if (e.size >= MAX_FAVORITE_ITEMS || typeof n != "string") {
      return;
    }
    const i = n.trim().toUpperCase();
    if (normalizeBinanceSymbol(i) !== null || !!BINANCE_COMPOSITE_ID_PATTERN.test(i) || !!/^BINANCE:([A-Z0-9_\p{Script=Han}]{2,40})$/u.test(i) || !!/^(?:GATE|BYBIT|OKX|YAHOO|EASTMONEY|FRED):[A-Z0-9^:._/\-=]{1,96}$/.test(i)) {
      e.add(i);
    }
  });
  return [...e];
}
function isSymbolSelectAction(t) {
  return t === "symbol";
}
function pickInventoryMarketsByIds(t, e) {
  const n = new Map(t.map(o => [o.id, o]));
  const i = new Set();
  const r = e.flatMap(o => {
    const s = String(o || "").trim().toUpperCase();
    const c = n.get(s);
    if (!c || i.has(s)) {
      return [];
    } else {
      i.add(s);
      return [c];
    }
  });
  if (r.length < 2) {
    return [...t];
  }
  let a = 0;
  return t.map(o => i.has(o.id) ? r[a++] : o);
}
const QUOTE_ASSET_PRIORITY_LIST = ["FDUSD", "USDT", "USDC", "TUSD", "BUSD", "USD", "BTC", "ETH", "BNB", "EUR", "TRY"];
function parseBinanceCompositeId(t) {
  if (t.provider !== "binance") {
    return null;
  }
  const e = String(t.id || "").trim().toUpperCase();
  const n = BINANCE_COMPOSITE_ID_PATTERN.exec(e);
  if (!n) {
    return null;
  }
  const i = n[2];
  const r = String(t.quoteAsset || "").trim().toUpperCase();
  const a = BINANCE_SYMBOL_PATTERN.test(r) && i.endsWith(r) && i.length > r.length ? r : QUOTE_ASSET_PRIORITY_LIST.find(g => i.endsWith(g) && i.length > g.length) || "";
  const o = a ? i.slice(0, -a.length) : i;
  if (!o) {
    return null;
  }
  const s = n[1] === "SPOT" ? "spot" : "perpetual";
  const c = s === "spot" ? "现货" : "永续";
  const d = a ? `${o}/${a}` : o;
  const u = normalizeBinanceSymbol(t.symbol);
  const h = String(t.baseAsset || "").trim().toUpperCase();
  const p = u === i && h === o;
  const f = p && String(t.displaySymbol || d).trim().slice(0, 96) || d;
  const m = p ? String(t.description || f).replace(/[\r\n\0]+/g, " ").trim().slice(0, 160) || f : `${d} 币安${s === "spot" ? "现货" : "永续合约"}`;
  return {
    id: e,
    provider: "binance",
    symbol: i,
    baseAsset: o,
    quoteAsset: a,
    displaySymbol: f,
    description: m,
    venue: DEFAULT_VENUE_NAME,
    assetClass: normalizeAssetClassName(t.assetClass, "crypto"),
    marketType: s,
    tag: c
  };
}
function getFavoriteStorageKeySet() {
  return {
    symbols: FAVORITE_SYMBOLS_STORAGE_KEY,
    records: FAVORITE_RECORDS_STORAGE_KEY,
    legacySymbols: FAVORITE_SYMBOLS_LEGACY_KEY,
    legacyRecords: FAVORITE_RECORDS_LEGACY_KEY
  };
}
function sanitizeFavoriteRecords(t) {
  if (!Array.isArray(t)) {
    return [];
  }
  const e = new Map();
  t.forEach(n => {
    if (!n || typeof n != "object" || e.size >= MAX_FAVORITE_ITEMS) {
      return;
    }
    const i = n;
    const r = PUBLIC_MARKET_PROVIDERS.has(String(i.provider || "").toLowerCase()) ? String(i.provider).toLowerCase() : i.provider === "binance" ? "binance" : null;
    const a = String(i.id || "").trim().toUpperCase();
    if (!r || !a) {
      return;
    }
    if (r === "binance") {
      const h = parseBinanceCompositeId({
        ...i,
        provider: r,
        id: a
      });
      if (h) {
        e.set(h.id, h);
      }
      return;
    }
    const o = String(i.symbol || "").trim().toUpperCase();
    const valid = PUBLIC_MARKET_PROVIDERS.has(r);
    if (!o || !valid) {
      return;
    }
    const u = String(i.displaySymbol || o).trim().slice(0, 96) || o;
    const rawMarketType = String(i.marketType || "").trim().toLowerCase();
    const publicContract = ["gate", "bybit", "okx"].includes(r) && ["perpetual", "futures", "swap"].includes(rawMarketType);
    const marketType = publicContract ? rawMarketType === "swap" ? "perpetual" : rawMarketType : "global";
    const defaultType = i.assetClass === "crypto" ? "spot" : "stock";
    e.set(a, {
      id: a,
      provider: r,
      symbol: o,
      baseAsset: String(i.baseAsset || u).trim().slice(0, 96) || u,
      quoteAsset: String(i.quoteAsset || "").trim().slice(0, 24),
      displaySymbol: u,
      description: String(i.description || u).replace(/[\r\n\0]+/g, " ").trim().slice(0, 160),
      venue: String(i.venue || r).replace(/[\r\n\0]+/g, " ").trim().slice(0, 80),
      exchange: String(i.exchange || i.venue || (PUBLIC_MARKET_PROVIDERS.has(r) ? r : "")).replace(/[\r\n\0]+/g, " ").trim().slice(0, 40),
      country: String(i.country || "GLOBAL").slice(0, 16),
      source: String(i.source || r).slice(0, 32),
      assetClass: normalizeAssetClassName(i.assetClass, "stock"),
      type: String(i.type || (marketType === "perpetual" ? "swap" : marketType === "futures" ? "futures" : defaultType)).slice(0, 24),
      marketType,
      perpetual: marketType === "perpetual" || i.perpetual === true,
      tag: String(i.tag || (marketType === "perpetual" ? "永续" : marketType === "futures" ? "交割" : "行情")).replace(/[\r\n\0]+/g, " ").trim().slice(0, 24)
    });
  });
  return [...e.values()];
}
function loadFavoriteSymbolsAndRecords(t) {
  const n = getFavoriteStorageKeySet();
  const i = n.symbols !== n.legacySymbols;
  const r = t.getItem(n.symbols);
  const a = t.getItem(n.records);
  const o = i && r === null ? t.getItem(n.legacySymbols) : null;
  const s = i && a === null ? t.getItem(n.legacyRecords) : null;
  const c = r ?? o;
  const d = a ?? s;
  if (c === null && d === null) {
    const u = DEFAULT_PERP_SEED_SYMBOLS.map(h => normalizeMarketRecord(buildDefaultPerpMarketDescriptor(h)));
    return {
      symbols: u.map(h => h.id),
      records: u,
      migratedFromLegacy: false
    };
  }
  return {
    symbols: sanitizeTimeframeStringList(c ? JSON.parse(c) : []),
    records: sanitizeFavoriteRecords(d ? JSON.parse(d) : []),
    migratedFromLegacy: o !== null || s !== null
  };
}
function persistFavoriteSymbolsAndRecords(t, n, i = {}) {
  const r = getFavoriteStorageKeySet();
  const a = sanitizeTimeframeStringList(n.symbols);
  const o = new Set(a);
  const s = sanitizeFavoriteRecords(n.records).filter(c => o.has(c.id));
  t.setItem(r.symbols, JSON.stringify(a));
  t.setItem(r.records, JSON.stringify(s));
  if (i.removeLegacy && r.symbols !== r.legacySymbols) {
    t.removeItem(r.legacySymbols);
    t.removeItem(r.legacyRecords);
  }
}
function normalizeMarketRecord(t) {
  return {
    id: t.id,
    provider: t.provider,
    symbol: t.symbol,
    baseAsset: t.baseAsset,
    quoteAsset: t.quoteAsset,
    displaySymbol: t.displaySymbol,
    description: t.description,
    venue: t.venue,
    exchange: t.exchange,
    country: t.country,
    source: t.source,
    currency: t.currency,
    assetClass: t.assetClass,
    type: t.type,
    marketType: t.marketType,
    perpetual: t.perpetual === true,
    tag: t.tag
  };
}
function normalizePublicMarketRecord(t) {
  const e = t.provider === "binance" ? t.marketType === "spot" ? "spot" : "perpetual" : ["spot", "perpetual", "futures"].includes(t.marketType) ? t.marketType : "global";
  const publicId = t.id && String(t.id).toUpperCase().startsWith(`${t.provider.toUpperCase()}:`) ? t.id : `${t.provider}:${t.symbol.toUpperCase()}`;
  return {
    id: t.provider === "binance" ? `binance:${e === "spot" ? "spot" : "usdm"}:${t.symbol.toUpperCase()}` : publicId,
    provider: t.provider,
    symbol: t.symbol,
    baseAsset: t.baseAsset,
    quoteAsset: t.quoteAsset,
    displaySymbol: t.displaySymbol,
    description: t.description,
    venue: t.venue,
    exchange: t.exchange,
    country: t.country,
    assetClass: t.assetClass,
    type: t.type,
    marketType: e,
    perpetual: e === "perpetual" || t.perpetual === true,
    tag: t.tag
  };
}
function normalizeRawMarketEntry(t) {
  if (!t || typeof t != "object") {
    return null;
  }
  const e = t;
  const n = String(e.provider || "").trim().toLowerCase();
  const i = String(e.marketKey || e.id || "").trim();
  const r = String(e.symbol || i.split(":").at(-1) || "").trim().toUpperCase();
  if (!n || !r) {
    return null;
  }
  const a = String(e.marketType || "").trim().toLowerCase();
  const o = n === "binance" ? `BINANCE:${a === "spot" || i.includes(":spot:") ? "SPOT" : "FUTURES"}:${r}` : String(e.id || i).trim().toUpperCase() || `${n.toUpperCase()}:${r}`;
  const publicMarketType = ["gate", "bybit", "okx"].includes(n) && ["spot", "perpetual", "futures", "swap"].includes(a) ? a === "swap" ? "perpetual" : a : "global";
  return sanitizeFavoriteRecords([{
    id: o,
    provider: n,
    symbol: r,
    baseAsset: String(e.baseAsset || r).trim(),
    quoteAsset: String(e.quoteAsset || (n === "binance" ? "USDT" : "")).trim(),
    displaySymbol: String(e.displaySymbol || e.baseAsset || r).trim(),
    description: String(e.description || e.displaySymbol || r).trim(),
    venue: String(e.venue || (n === "binance" ? "币安" : n)).trim(),
    exchange: String(e.exchange || e.venue || n).trim(),
    country: String(e.country || (["gate", "bybit", "okx"].includes(n) ? "GLOBAL" : "US")).trim(),
    assetClass: String(e.assetClass || (n === "binance" ? "crypto" : "stock")).trim(),
    type: String(e.type || (publicMarketType === "perpetual" ? "swap" : publicMarketType === "futures" ? "futures" : "stock")).trim(),
    marketType: n === "binance" ? a === "spot" ? "spot" : "perpetual" : publicMarketType,
    tag: String(e.tag || (publicMarketType === "perpetual" ? "永续" : publicMarketType === "futures" ? "交割" : n === "binance" ? "永续" : "股票")).trim()
  }])[0] || null;
}
function createEmptyMarketQuote(t) {
  return {
    ...t,
    markPrice: 0,
    changePercent: 0,
    volume24h: 0,
    quoteAvailable: false
  };
}
function normalizeStorageSessionId(t) {
  return String(t ?? "").trim() || "velune-unassigned";
}
function buildDrawingWorkspaceStorageKey(t) {
  return `${DRAWING_WORKSPACE_STORAGE_PREFIX}${encodeURIComponent(normalizeStorageSessionId(t))}`;
}
const SUB_INDICATOR_ID_SET = new Set(["volume", "macd", "rsi", "kdj", "atr", "cci", "adx", "momentum", "roc"]);
function clampIndicatorCount(t, e, n = true) {
  const i = Number(t);
  const r = Number.isFinite(i) && i > 0 ? Math.min(i, 100000) : e;
  if (n) {
    return Math.max(1, Math.round(r));
  } else {
    return r;
  }
}
function resolveDefaultIndicatorParams(t) {
  const e = String(t?.name || "").toLowerCase();
  const n = t?.params || {};
  if (["sma", "ma", "ema"].includes(e)) {
    return [clampIndicatorCount(n.period, 5)];
  }
  if (e === "boll") {
    return [clampIndicatorCount(n.period, 20), clampIndicatorCount(n.multiplier, 2, false)];
  }
  if (e === "macd") {
    return [clampIndicatorCount(n.fast, 12), clampIndicatorCount(n.slow, 26), clampIndicatorCount(n.signal, 9)];
  }
  if (e === "kdj") {
    return [clampIndicatorCount(n.period, 9), clampIndicatorCount(n.smoothK, 3), clampIndicatorCount(n.smoothD, 3)];
  }
  const i = e === "cci" ? 20 : e === "momentum" ? 10 : e === "roc" ? 12 : 14;
  return [clampIndicatorCount(n.period, i)];
}
function describeConstantLevelLabel(t) {
  if (t?.type === "constant") {
    if (Number(t.value) === 0) {
      return "0轴";
    } else {
      return String(t.value);
    }
  }
  if (t?.type === "field") {
    if (t.field === "volume") {
      return "VOLUME";
    } else {
      return String(t.field || "条件").toUpperCase();
    }
  }
  if (t?.type === "lag") {
    return `${clampIndicatorCount(t.bars, 1)}根前${describeConstantLevelLabel(t.expr)}`;
  }
  if (t?.type === "rolling") {
    const r = clampIndicatorCount(t.period, 1);
    const a = Math.max(0, Math.round(Number(t.offset) || 0));
    const o = describeConstantLevelLabel(t.expr);
    const s = {
      min: "最小",
      max: "最大",
      avg: "平均",
      sum: "合计"
    }[String(t.op)] || "滚动";
    return `${a === 1 ? "前" : a > 1 ? `${a}根前起` : "最近"}${r}根${s}${o === "VOLUME" ? "量" : o}`;
  }
  if (t?.type === "math") {
    const r = (Array.isArray(t.args) ? t.args : []).map(describeConstantLevelLabel);
    if (t.op === "mul") {
      return r.join("×");
    } else if (t.op === "div") {
      return r.join("÷");
    } else if (t.op === "add") {
      return r.join("+");
    } else if (t.op === "sub") {
      return r.join("-");
    } else if (t.op === "max") {
      return `最大值(${r.join("、")})`;
    } else if (t.op === "min") {
      return `最小值(${r.join("、")})`;
    } else if (r.length) {
      return r.join("、");
    } else {
      return "条件";
    }
  }
  if (t?.type !== "indicator") {
    return "条件";
  }
  const e = String(t.name || "").toLowerCase();
  const n = resolveDefaultIndicatorParams(t);
  if (["sma", "ma"].includes(e)) {
    return `MA${n[0]}`;
  }
  if (e === "ema") {
    return `EMA${n[0]}`;
  }
  if (e === "boll") {
    const r = {
      upper: "上轨",
      middle: "中轨",
      lower: "下轨"
    }[String(t.output || "middle")];
    return `BOLL${n[0]}${r || ""}`;
  }
  const i = String(t.output || "").toUpperCase();
  return `${e.toUpperCase()}${i && !["VALUE", e.toUpperCase()].includes(i) ? ` ${i}` : ""}`;
}
function parseStoredSplitLayout(t) {
  if (!t || typeof t != "object") {
    return null;
  }
  const e = t;
  const n = Jy(String(e.layoutId || ""));
  if (!Array.isArray(e.panes)) {
    return null;
  }
  const i = new Map();
  e.panes.forEach(a => {
    if (!a || typeof a != "object") {
      return;
    }
    const o = a;
    const s = Number(o.paneIndex);
    const c = String(o.interval || "").trim().toUpperCase();
    const d = sanitizeFavoriteRecords(o.market ? [o.market] : [])[0] || null;
    if (!Number.isInteger(s) || s < 0 || s > 8 || !d || !parseDurationToMs(c)) {
      return;
    }
    const u = o.indicators && typeof o.indicators == "object" ? o.indicators : null;
    const h = s > 0 && u ? {
      main: [...new Set((Array.isArray(u?.main) ? u.main : []).filter(p => typeof p == "string" && MAIN_INDICATOR_CATALOG.some(f => f.id === p)))],
      sub: [...new Set((Array.isArray(u?.sub) ? u.sub : []).filter(p => typeof p == "string" && SUB_INDICATOR_CATALOG.some(f => f.id === p)))]
    } : undefined;
    i.set(s, {
      paneIndex: s,
      market: d,
      interval: c,
      ...(h ? {
        indicators: h
      } : {})
    });
  });
  if (!i.has(0)) {
    return null;
  }
  const r = Number(e.updatedAt);
  return {
    schemaVersion: 1,
    layoutId: n.id,
    updatedAt: Number.isFinite(r) && r > 0 ? Math.trunc(r) : 0,
    panes: [...i.values()].filter(a => a.paneIndex < n.count).sort((a, o) => a.paneIndex - o.paneIndex)
  };
}
function loadStoredSplitLayout(t, e) {
  try {
    const n = t.getItem(buildDrawingWorkspaceStorageKey(e));
    if (n) {
      return parseStoredSplitLayout(JSON.parse(n));
    } else {
      return null;
    }
  } catch {
    return null;
  }
}
function persistSplitLayoutState(t, e, n) {
  const i = parseStoredSplitLayout(n);
  if (i) {
    try {
      t.setItem(buildDrawingWorkspaceStorageKey(e), JSON.stringify(i));
    } catch {}
  }
}
function migrateSplitLayoutStorageKey(t, e, n) {
  const i = loadStoredSplitLayout(t, e);
  if (i) {
    persistSplitLayoutState(t, n, i);
  }
  try {
    t.removeItem(buildDrawingWorkspaceStorageKey(e));
  } catch {}
}
function isQuoteReadyForDisplay(t) {
  return !!t?.quoteAvailable && !!Number.isFinite(t.markPrice) && !!(t.markPrice > 0) && !!Number.isFinite(t.changePercent);
}
function preferReadyQuote(t, e) {
  if (!t || isQuoteReadyForDisplay(e) || !isQuoteReadyForDisplay(t)) {
    return e;
  } else {
    return t;
  }
}
function mergeQuoteListWithDefaults(t, e) {
  const n = new Map();
  e.forEach(i => {
    n.set(i.id, preferReadyQuote(n.get(i.id), i));
  });
  return t.map(i => n.get(i.id) || createEmptyMarketQuote(i));
}
function matchesMarketSearchQuery(t, e, n, i) {
  if (!toBoolean(t)) {
    return false;
  }
  const r = e.trim().toUpperCase();
  const a = t.symbol.toUpperCase();
  if (r) {
    return a.includes(r) || t.baseAsset.toUpperCase().includes(r) || String(t.displaySymbol || "").toUpperCase().includes(r) || String(t.description || "").toUpperCase().includes(r);
  } else {
    return !i || n.has(String(t.id || "").toUpperCase()) || (!t.provider || t.provider === "binance") && n.has(a);
  }
}
function extractBinanceBaseSymbol(t) {
  if (t.assetClass !== "crypto") {
    return "";
  }
  const n = (t.symbol.toUpperCase().split(":").at(-1) || "").replace(/[^A-Z0-9]/g, "");
  if (n.endsWith(USDT_QUOTE_SUFFIX) && n.length > USDT_QUOTE_SUFFIX.length) {
    return n;
  }
  const i = t.displaySymbol.toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (i.endsWith(USDT_QUOTE_SUFFIX)) {
    return i;
  } else {
    return n;
  }
}
function dedupeMarketsById(t) {
  const n = new Map();
  t.forEach(i => {
    n.set(i.id, preferReadyQuote(n.get(i.id), i));
  });
  return [...n.values()];
}
function isUsdtPerpMarket(t) {
  if (!t || t.assetClass !== "crypto") {
    return false;
  }
  if (String(t.marketType || "").toLowerCase() !== "perpetual") {
    return false;
  }
  if (String(t.quoteAsset || "").trim().toUpperCase() === "USDT") {
    return true;
  }
  const s = String(t.symbol || "").trim().toUpperCase();
  if (/(^|[^A-Z0-9])USDT([^A-Z0-9]|$)/.test(s)) {
    return true;
  }
  return String(t.displaySymbol || "").trim().toUpperCase().includes("USDT");
}
/**
 * Score how well a market matches a search query (lower is better):
 * 0 exact symbol, 1 exact base asset, 2 prefix symbol, 3 prefix base,
 * 4 substring hit, 5 no match. Used to order the market picker list.
 */
function marketSearchScore(market, query) {
  if (!query) {
    return 5;
  }
  const symbol = String(market.symbol || "").toUpperCase();
  const baseAsset = String(market.baseAsset || "").toUpperCase();
  const displaySymbol = String(market.displaySymbol || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
  const normalizedQuery = String(query || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (!normalizedQuery) {
    return 5;
  }
  if (symbol === query || symbol === normalizedQuery) {
    return 0;
  }
  if (baseAsset === query || baseAsset === normalizedQuery) {
    return 1;
  }
  if (symbol.startsWith(query) || normalizedQuery && symbol.startsWith(normalizedQuery)) {
    return 2;
  }
  if (baseAsset.startsWith(query) || normalizedQuery && baseAsset.startsWith(normalizedQuery)) {
    return 3;
  }
  if (symbol.includes(query) || normalizedQuery && symbol.includes(normalizedQuery) || displaySymbol.includes(normalizedQuery)) {
    return 4;
  }
  return 5;
}
function publicMarketTypeKey(t) {
  const m = String(t || "").trim().toLowerCase();
  if (m === "perpetual" || m === "swap") {
    return "perpetual";
  }
  if (m === "futures" || m === "delivery") {
    return "futures";
  }
  return "spot";
}
function indexPublicQuotes(quotes) {
  const byComposite = new Map();
  const bySymbol = new Map();
  for (const quote of Array.isArray(quotes) ? quotes : []) {
    if (!quote) {
      continue;
    }
    const sym = String(quote.symbol || "").toUpperCase();
    if (!sym) {
      continue;
    }
    const key = `${publicMarketTypeKey(quote.marketType)}|${sym}`;
    if (!byComposite.has(key)) {
      byComposite.set(key, quote);
    }
    if (!bySymbol.has(sym)) {
      bySymbol.set(sym, quote);
    }
  }
  return {
    byComposite,
    bySymbol
  };
}
function findPublicQuote(index, symbol, marketType) {
  const sym = String(symbol || "").toUpperCase();
  return index.byComposite.get(`${publicMarketTypeKey(marketType)}|${sym}`) || index.bySymbol.get(sym) || null;
}
/**
 * Split a market list into pinned-first order: markets whose id (or Binance
 * symbol) is in `pinnedIds` keep their relative order at the front, the rest
 * are de-duplicated and sorted with USDT perpetuals first, then by how well
 * they match the search `query`.
 */
function prioritizePinnedMarketsFirst(markets, pinnedIds, query) {
  const pinned = [];
  const rest = [];
  const seenIds = new Set();
  markets.forEach(market => {
    const upperId = String(market.id || "").trim().toUpperCase();
    if (!upperId || seenIds.has(upperId)) {
      return;
    }
    seenIds.add(upperId);
    (pinnedIds.has(upperId) || market.provider === "binance" && pinnedIds.has(market.symbol.toUpperCase()) ? pinned : rest).push(market);
  });
  const upperQuery = String(query || "").trim().toUpperCase();
  rest.sort((a, b) => {
    const perp = (isUsdtPerpMarket(a) ? 0 : 1) - (isUsdtPerpMarket(b) ? 0 : 1);
    if (perp !== 0) {
      return perp;
    }
    if (upperQuery) {
      const score = marketSearchScore(a, upperQuery) - marketSearchScore(b, upperQuery);
      if (score !== 0) {
        return score;
      }
    }
    return 0;
  });
  return [...pinned, ...rest];
}
function clonePeriodList(t) {
  return t.map(e => ({
    ...e
  }));
}
function mergePeriodListsByResolution(t, e) {
  const n = new Map(t.map(r => [toTradingViewResolution(r), {
    ...r
  }]));
  const i = [];
  e.forEach(r => {
    const a = n.get(r);
    if (a) {
      i.push(a);
      n.delete(r);
    }
  });
  n.forEach(r => i.push(r));
  return i;
}
function parseDurationToMs(t) {
  const e = /^(\d+)([sSmMhHdDwWyYM]?)$/.exec(String(t || "").trim());
  if (!e) {
    return null;
  }
  const n = Number(e[1]);
  if (!Number.isInteger(n) || n < 1) {
    return null;
  }
  const i = e[2];
  if (i.toUpperCase() === "S") {
    return n * 1000;
  } else if (i.toUpperCase() === "H") {
    return n * 3600000;
  } else if (i.toUpperCase() === "D") {
    return n * 86400000;
  } else if (i.toUpperCase() === "W") {
    return n * 604800000;
  } else if (i.toUpperCase() === "Y") {
    return n * 12 * 30 * 86400000;
  } else if (i === "M") {
    return n * 30 * 86400000;
  } else {
    return n * 60000;
  }
}

function coalesceFiniteNumbers(t, e, n, i) {
  if (typeof t == "number" && Number.isFinite(t)) {
    return t;
  }
  if (typeof e != "number" || !Number.isFinite(e) || !n.length) {
    return null;
  }
  const r = parseDurationToMs(i);
  if (!r) {
    return null;
  }
  const a = e < 0 ? 0 : n.length - 1;
  const o = Number(n[a]?.time);
  if (Number.isFinite(o)) {
    return o + CHART_TIME_OFFSET_SECONDS + (e - a) * (r / 1000);
  } else {
    return null;
  }
}
function lookupCandleResolutionSpec(t) {
  const e = parseDurationToMs(t);
  if (!e) {
    return null;
  }
  if (e < 60000) {
    return {
      targetMs: e,
      sourceInterval: null,
      sourceMs: null
    };
  }
  const n = Object.entries(RESOLUTION_TO_MS_MAP).filter(([, i]) => i <= e && e % i === 0).sort((i, r) => r[1] - i[1])[0];
  if (n) {
    return {
      targetMs: e,
      sourceInterval: n[0],
      sourceMs: n[1]
    };
  } else {
    return null;
  }
}
function isCandleTailStale(t, e, n = Date.now()) {
  const i = Number(t.at(-1)?.time || 0) * 1000;
  const r = parseDurationToMs(e);
  if (!Number.isFinite(i) || i <= 0 || !r) {
    return true;
  }
  const a = 300000;
  return Number(n) - (i + r) > a;
}
function createSeedQuoteState(t, e) {
  const n = Number(e.at(-1)?.close || 0);
  const i = Number.isFinite(n) && n > 0 ? n : 0;
  return {
    symbol: t,
    lastPrice: i,
    markPrice: i,
    midPrice: i,
    oraclePrice: 0,
    openInterest: 0,
    fundingRate: 0,
    nextFundingTime: 0,
    prevDayPrice: i,
    volume24h: 0
  };
}
function mergeQuoteIntoKlineState(t, e, n) {
  const i = Number(e.lastPrice);
  if (!Number.isFinite(i) || i <= 0) {
    return {
      updated: false,
      openPrice: null
    };
  }
  const r = Number(e.openPrice);
  const a = Number.isFinite(r) && r > 0 ? r : Number.isFinite(n) && Number(n) > 0 ? Number(n) : null;
  t.markPrice = i;
  t.quoteAvailable = true;
  if (a !== null) {
    t.changePercent = (i - a) / a * 100;
  } else {
    const o = Number(e.changePercent);
    if (Number.isFinite(o)) {
      t.changePercent = o;
    }
  }
  return {
    updated: true,
    openPrice: a
  };
}
function buildBinanceTickerStreamNames(t) {
  return [...new Set([...t].map(e => String(e || "").trim().toLowerCase()).filter(e => /^[a-z0-9]+$/.test(e)))].map(e => `${e}@ticker`);
}
function parseTradfiMarketDescriptor(t) {
  if (!t || typeof t != "object") {
    return null;
  }
  const e = t;
  const n = parseBinanceCompositeId(e);
  if (!n) {
    return null;
  }
  const i = Number(e.markPrice || 0);
  const r = Number(e.changePercent || 0);
  const a = Number(e.volume24h || 0);
  return {
    ...n,
    markPrice: Number.isFinite(i) ? i : 0,
    changePercent: Number.isFinite(r) ? r : 0,
    volume24h: Number.isFinite(a) ? a : 0,
    quoteAvailable: e.quoteAvailable === true && Number.isFinite(i) && i > 0
  };
}
function buildDefaultPerpMarketDescriptor(t = DEFAULT_MARKET_SYMBOL) {
  const e = normalizeBinanceSymbol(t) || DEFAULT_MARKET_SYMBOL;
  const n = e.endsWith(USDT_QUOTE_SUFFIX) ? e.slice(0, -USDT_QUOTE_SUFFIX.length) : e;
  return {
    id: `BINANCE:FUTURES:${e}`,
    provider: "binance",
    symbol: e,
    baseAsset: n,
    quoteAsset: USDT_QUOTE_SUFFIX,
    displaySymbol: `${n}/${USDT_QUOTE_SUFFIX}`,
    description: `${n}/${USDT_QUOTE_SUFFIX} 币安永续合约`,
    venue: DEFAULT_VENUE_NAME,
    assetClass: "crypto",
    marketType: "perpetual",
    tag: "永续",
    markPrice: 0,
    changePercent: 0,
    volume24h: 0,
    quoteAvailable: false
  };
}
const tickSizeCacheByMarket = new Map();
async function fetchBinanceTickSizeMap(t, e) {
  const n = e ? "spot" : "futures";
  let i = tickSizeCacheByMarket.get(n);
  if (!i || i.expires < Date.now()) {
    const r = (e ? fetchSpotExchangeData("/api/v3/exchangeInfo") : fetchFuturesExchangeData("/fapi/v1/exchangeInfo")).then(a => new Map((a.symbols ?? []).flatMap(o => {
      const s = Number(o.filters?.find(c => c.filterType === "PRICE_FILTER")?.tickSize);
      if (o.symbol && s > 0 && Number.isFinite(s)) {
        return [[o.symbol, s]];
      } else {
        return [];
      }
    }))).catch(a => {
      tickSizeCacheByMarket.delete(n);
      throw a;
    });
    i = {
      expires: Date.now() + 3600000,
      promise: r
    };
    tickSizeCacheByMarket.set(n, i);
  }
  return (await i.promise).get(t);
}
function getSafeLocalStorage() {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}
const candleCacheStore = w0e({
  storage: getSafeLocalStorage(),
  maxEntries: 48,
  maxCandles: 500,
  maxSourceCandles: 1500
});
function buildCandleCacheKey(t) {
  return [t.provider, t.symbol, t.assetClass, t.interval, t.marketType].map(e => String(e || "").trim().toUpperCase()).join("|");
}
function readCandleCacheEntry(t, e = Date.now()) {
  return candleCacheStore.get(t, e);
}
function writeCandleCacheEntry(t, e, n = Date.now()) {
  candleCacheStore.set(t, e, n);
}
const TREND_STATE_COLORS = {
  bull_trend: Vp,
  bear_trend: wk,
  close_below_fast_fast_above_slow: "#1e90ff",
  close_above_fast_fast_below_slow: "#ffd700",
  unclassified: "#888888"
};
const MAIN_INDICATOR_PALETTE = ["#d1ab2e", "#2dccac", "#c935cc", "#5b95e5", "#f59e0b"];
const BOLLINGER_PALETTE = ["#d1ab2e", "#2dccac", "#c935cc"];
const getMainIndicatorPalette = t => ({
  ma: [...MAIN_INDICATOR_PALETTE],
  ema: [...MAIN_INDICATOR_PALETTE],
  boll: [...BOLLINGER_PALETTE],
  bbi: [t ? "#69a8ff" : "#2563eb"],
  tdBuy: t ? "#41d37c" : "#0d8f60",
  tdSell: t ? "#ff4f75" : "#d9365d"
});
const getSubIndicatorPalette = t => t ? ["#f6c453", "#49d3bd", "#df6be4", "#67a8ff", "#ff7a96", "#a78bfa"] : ["#916400", "#007f73", "#98279d", "#1d4ed8", "#b42345", "#6d28d9"];
const getChartTheme = t => t ? {
  background: "#0f1014",
  text: "#dfe1e3",
  grid: "#0e1c2e",
  border: "#182235",
  crosshair: "rgba(150, 165, 184, 0.78)",
  crosshairLabel: "#626b77",
  band: "rgba(135, 206, 250, 0.18)",
  bandLine: "rgba(135, 206, 250, 0.45)",
  paneSeparator: "#1a2437",
  paneSeparatorHover: "rgba(65, 211, 124, 0.28)",
} : {
  background: "#ffffff",
  text: "#000000",
  grid: "#edf1f6",
  border: "#e1e7ef",
  crosshair: "rgba(112, 134, 160, 0.72)",
  crosshairLabel: "#7d838c",
  band: "rgba(70, 155, 221, 0.13)",
  bandLine: "rgba(70, 155, 221, 0.4)",
  paneSeparator: "#e1e7ef",
  paneSeparatorHover: "rgba(45, 166, 247, 0.2)",
};
const getCrosshairStyle = t => ({
  mode: dk.Normal,
  vertLine: {
    color: t.crosshair,
    width: 1,
    style: oa.Dashed,
    labelBackgroundColor: t.crosshairLabel,
    labelVisible: false
  },
  horzLine: {
    color: t.crosshair,
    width: 1,
    style: oa.Dashed,
    labelBackgroundColor: t.crosshairLabel,
    labelVisible: false
  }
});
async function fetchFuturesExchangeData(t, e = {}, n, i, r) {
  return requestBinancePublicMarketData("futures", t, e, n, i, r);
}
async function fetchSpotExchangeData(t, e = {}, n, i, r) {
  return requestBinancePublicMarketData("spot", t, e, n, i, r);
}
async function requestBinancePublicMarketData(t, e, n, i, r, a) {
  const o = window.veluneDesktop?.getBinancePublicMarketData;
  if (typeof o != "function") {
    throw new Error("Binance market data service is unavailable");
  }
  if (i?.aborted) {
    throw new DOMException("The operation was aborted", "AbortError");
  }
  const s = {
    ...n
  };
  if (Object.hasOwn(s, "symbol") && s.symbol != null && s.symbol !== "") {
    const h = normalizeBinanceSymbol(s.symbol);
    if (!h) {
      throw createBinanceSymbolError();
    }
    s.symbol = h;
  }
  const c = i ? `renderer-market-rest-${Date.now().toString(36)}-${(++marketDataRequestSequence).toString(36)}` : undefined;
  const d = o({
    marketType: t,
    path: e,
    parameters: s,
    requestId: c,
    freshness: r,
    demand: a
  });
  const u = i ? await new Promise((h, p) => {
    const f = () => {
      if (c) {
        window.veluneDesktop?.cancelBinancePublicMarketData?.({
          requestId: c
        }).catch(() => {});
      }
      p(new DOMException("The operation was aborted", "AbortError"));
    };
    i.addEventListener("abort", f, {
      once: true
    });
    d.then(h, p).finally(() => i.removeEventListener("abort", f));
  }) : await d;
  if (!u?.ok) {
    if (u?.status === 418 || u?.status === 429 || u?.rateLimited === true) {
      const h = recordRateLimitCooldown(readRetryAfterMs(u), t);
      throw Object.assign(new Error(formatRateLimitRetryMessage(h, u.diagnostics)), {
        code: "BINANCE_MARKET_RATE_LIMITED",
        retryAfterMs: h,
        diagnostics: u.diagnostics
      });
    }
    if (BINANCE_UNAVAILABLE_ERROR_CODES.has(String(u?.errorCode || "").trim().toUpperCase()) || isBinanceSymbolUnavailableError(u?.error)) {
      const h = createBinanceSymbolError();
      h.code = String(u?.errorCode || "BINANCE_MARKET_SYMBOL_UNAVAILABLE");
      throw h;
    }
    throw new Error(String(u?.error || `Binance ${t} request failed: ${u?.status || 0}`));
  }
  if (u.rateLimited && u.stale !== true) {
    recordRateLimitCooldown(readRetryAfterMs(u), t);
  }
  if (r === "live" && u.stale === true) {
    throw Object.assign(new Error("当前行情快照刷新未完成，已阻止使用旧 K 线数据"), {
      code: "MARKET_SNAPSHOT_STALE",
      retryAfterMs: u.retryAfterMs || 1000
    });
  }
  return u.data;
}
let marketDataRequestSequence = 0;
function requestMarketDataForType(t, e, n, i = {}, r, a, o) {
  if (t === "spot") {
    return fetchSpotExchangeData(n, i, r, a, o);
  } else {
    return fetchFuturesExchangeData(e, i, r, a, o);
  }
}
const rectsOverlapWithPadding = (t, e, n = 7) => !(t.left + t.width + n <= e.left) && !(e.left + e.width + n <= t.left) && !(t.top + t.height + n <= e.top) && !(e.top + e.height + n <= t.top);
const clampWithinRange = (t, e, n) => Math.min(Math.max(t, e), Math.max(e, n));
function findUnoccupiedLabelRect(t) {
  const r = t.occupied || [];
  const a = t.paneLeft + 9;
  const o = t.paneRight - t.labelWidth - 9;
  const s = t.paneTop + 9;
  const c = t.paneBottom - t.labelHeight - 9;
  const d = g => g.left >= a && g.left <= o && g.top >= s && g.top <= c && r.every(_ => !rectsOverlapWithPadding(g, _, 7));
  const u = (g, _, y) => {
    const w = g >= t.anchorX;
    const b = _ + t.labelHeight / 2 < t.anchorY;
    return {
      left: g,
      top: _,
      width: t.labelWidth,
      height: t.labelHeight,
      mode: y,
      lineEndX: w ? g : g + t.labelWidth,
      lineEndY: b ? _ + t.labelHeight - 2 : _ + 2
    };
  };
  const h = Math.max(t.anchorX + 18, t.dataRightX + 12);
  if (h <= o) {
    const g = clampWithinRange(t.anchorY - t.labelHeight - 24, s, c);
    const _ = [g, ...r.flatMap(y => [y.top + y.height + 7, y.top - t.labelHeight - 7])].sort((y, w) => Math.abs(y - g) - Math.abs(w - g));
    for (const y of _) {
      const w = {
        left: h,
        top: y,
        width: t.labelWidth,
        height: t.labelHeight
      };
      if (d(w)) {
        return u(h, y, "right-rail");
      }
    }
  }
  const p = Math.min(t.dataTopY - t.labelHeight - 12, t.anchorY - t.labelHeight - 20);
  if (p >= s) {
    const g = clampWithinRange(t.anchorX + 18, a, o);
    const _ = [g, ...r.flatMap(y => [y.left + y.width + 7, y.left - t.labelWidth - 7])].sort((y, w) => Math.abs(y - g) - Math.abs(w - g));
    for (const y of _) {
      const w = {
        left: y,
        top: p,
        width: t.labelWidth,
        height: t.labelHeight
      };
      if (d(w)) {
        return u(y, p, "top-lane");
      }
    }
  }
  const f = clampWithinRange(Math.max(t.anchorX + 18, t.dataRightX + 12), a, o);
  const m = clampWithinRange(t.anchorY - t.labelHeight - 24, s, c);
  return u(f, m, "fallback");
}
function computeLegendFontSize(t, e, n) {
  const i = Math.max(240, Number(t) || 0);
  const r = Math.min(230, Math.max(96, n * 10 + 20));
  const a = Math.min(i * 0.42, r + 34);
  const o = Math.max(80, i - a);
  return Math.max(8, Math.min(30, Math.ceil(Math.max(1, e) * a / o)));
}
function buildPerpContractDescriptors(t) {
  return t.flatMap(e => {
    const n = normalizeBinanceSymbol(e.symbol);
    if (!n || !n.endsWith(USDT_QUOTE_SUFFIX) || n.length <= USDT_QUOTE_SUFFIX.length) {
      return [];
    } else {
      return [{
        symbol: n,
        baseAsset: n.slice(0, -USDT_QUOTE_SUFFIX.length),
        quoteAsset: USDT_QUOTE_SUFFIX,
        contractType: "PERPETUAL",
        status: "TRADING"
      }];
    }
  });
}
function buildSpotDescriptorList(t) {
  return t.flatMap(e => {
    const n = normalizeBinanceSymbol(e.symbol);
    if (!n || !n.endsWith(USDT_QUOTE_SUFFIX) || n.length <= USDT_QUOTE_SUFFIX.length) {
      return [];
    } else {
      return [{
        symbol: n,
        baseAsset: n.slice(0, -USDT_QUOTE_SUFFIX.length),
        quoteAsset: USDT_QUOTE_SUFFIX,
        status: "TRADING",
        isSpotTradingAllowed: true
      }];
    }
  });
}
async function loadMarketCatalog(t = {}) {
  let e = null;
  const n = async (f, m, g = 0) => {
    const _ = g > 0 ? new AbortController() : null;
    const y = _ ? setTimeout(() => _.abort(new DOMException("Catalog request timed out", "TimeoutError")), g) : null;
    try {
      return await f(_?.signal);
    } catch (w) {
      e ||= w;
      return m;
    } finally {
      if (y) {
        clearTimeout(y);
      }
    }
  };
  const i = await n(() => fetchFuturesExchangeData("/fapi/v1/ticker/24hr"), []);
  let r = false;
  const a = t.fast ? {
    symbols: buildPerpContractDescriptors(i)
  } : await n(async f => {
    const m = await fetchFuturesExchangeData("/fapi/v1/exchangeInfo", {}, f);
    if (!Array.isArray(m.symbols) || !m.symbols.length) {
      throw new Error("Binance futures catalog is unavailable");
    }
    r = true;
    return m;
  }, {
    symbols: buildPerpContractDescriptors(i)
  }, 15000);
  const o = new Map(i.map(f => [String(f.symbol || ""), f]));
  const s = new Map();
  for (const f of a.symbols ?? []) {
    if (!isTradfiPerpetualContract(f) || f.status !== "TRADING") {
      continue;
    }
    const m = String(f.baseAsset || "").trim().toUpperCase();
    if (!!m && !s.has(m)) {
      s.set(m, classifyUnderlyingAssetType(f));
    }
  }
  const c = (a.symbols ?? []).flatMap(f => {
    const m = normalizeBinanceSymbol(f.symbol);
    const g = String(f.baseAsset || "");
    const _ = String(f.quoteAsset || "");
    const y = String(f.contractType || "").trim().toUpperCase();
    const w = isTradfiPerpetualContract(f);
    if (!m || !g || !w && _ !== USDT_QUOTE_SUFFIX || y !== "PERPETUAL" && y !== "TRADIFI_PERPETUAL" || f.status !== "TRADING") {
      return [];
    }
    const b = o.get(m);
    const S = w ? classifyUnderlyingAssetType(f) : "crypto";
    const M = w ? "传统金融永续" : "永续";
    return [{
      id: `BINANCE:FUTURES:${m}`,
      provider: "binance",
      symbol: m,
      baseAsset: g,
      quoteAsset: _,
      displaySymbol: `${g}/${_}`,
      description: `${g}/${_} 币安${M}合约`,
      venue: DEFAULT_VENUE_NAME,
      assetClass: S,
      marketType: "perpetual",
      tag: "永续",
      markPrice: Number(b?.lastPrice || 0),
      changePercent: Number(b?.priceChangePercent || 0),
      volume24h: Number(b?.quoteVolume || 0),
      quoteAvailable: Number(b?.lastPrice || 0) > 0
    }];
  });
  t.onFuturesCatalog?.(r, c);
  const d = t.fast ? [] : await n(() => fetchSpotExchangeData("/api/v3/ticker/24hr", {
    type: "MINI"
  }), []);
  const u = t.fast ? {
    symbols: []
  } : await n(f => fetchSpotExchangeData("/api/v3/exchangeInfo", {
    permissions: "SPOT",
    symbolStatus: "TRADING"
  }, f), {
    symbols: buildSpotDescriptorList(d)
  }, 15000);
  if (!a.symbols?.length && !u.symbols?.length && !i.length && !d.length) {
    throw e || new Error("Binance market catalog is unavailable");
  }
  const h = new Map(d.map(f => [String(f.symbol || ""), f]));
  const p = (u.symbols ?? []).flatMap(f => {
    const m = normalizeBinanceSymbol(f.symbol);
    const g = String(f.baseAsset || "");
    const _ = String(f.quoteAsset || "");
    const y = getCacheEntryByUpperKey(g, s);
    if (!m || !g || !y && _ !== USDT_QUOTE_SUFFIX || f.status !== "TRADING" || f.isSpotTradingAllowed === false) {
      return [];
    }
    const w = h.get(m);
    const b = Number(w?.lastPrice || 0);
    const S = Number(w?.openPrice || 0);
    const M = Number(w?.priceChangePercent);
    return [{
      id: `BINANCE:SPOT:${m}`,
      provider: "binance",
      symbol: m,
      baseAsset: g,
      quoteAsset: _,
      displaySymbol: `${g}/${_}`,
      description: `${g}/${_} 币安${y ? "传统金融" : ""}现货`,
      venue: DEFAULT_VENUE_NAME,
      assetClass: y || "crypto",
      marketType: "spot",
      tag: "现货",
      markPrice: b,
      changePercent: Number.isFinite(M) ? M : S > 0 ? (b - S) / S * 100 : 0,
      volume24h: Number(w?.quoteVolume || 0),
      quoteAvailable: b > 0
    }];
  });
  return [...c, ...p].sort((f, m) => m.volume24h - f.volume24h);
}
async function fetchTickerSnapshot(t, e = "perpetual", n) {
  if (e === "spot") {
    const u = await fetchSpotExchangeData("/api/v3/ticker/24hr", {
      symbol: t
    }, undefined, n);
    const h = Number(u.lastPrice || 0);
    return {
      symbol: t,
      lastPrice: h,
      markPrice: h,
      midPrice: h,
      oraclePrice: 0,
      openInterest: 0,
      fundingRate: 0,
      nextFundingTime: 0,
      prevDayPrice: Number(u.openPrice || 0),
      volume24h: Number(u.quoteVolume || 0)
    };
  }
  const [i, r, a] = await Promise.allSettled([fetchFuturesExchangeData("/fapi/v1/premiumIndex", {
    symbol: t
  }, undefined, n), fetchFuturesExchangeData("/fapi/v1/openInterest", {
    symbol: t
  }, undefined, n), fetchFuturesExchangeData("/fapi/v1/ticker/24hr", {
    symbol: t
  }, undefined, n)]);
  if (a.status !== "fulfilled") {
    throw a.reason;
  }
  const o = i.status === "fulfilled" ? i.value : null;
  const s = r.status === "fulfilled" ? r.value : null;
  const c = a.value;
  const d = Number(o?.markPrice || c.lastPrice || 0);
  return {
    symbol: t,
    lastPrice: Number(c.lastPrice || d),
    markPrice: d,
    midPrice: Number(c.lastPrice || d),
    oraclePrice: Number(o?.indexPrice || 0),
    openInterest: Number(s?.openInterest || 0),
    fundingRate: Number(o?.lastFundingRate || 0),
    nextFundingTime: Number(o?.nextFundingTime || 0),
    prevDayPrice: Number(c.openPrice || 0),
    volume24h: Number(c.quoteVolume || 0)
  };
}
async function fetchKlineCandles(t, e, n = 500, i = Date.now(), r = "perpetual", a, o = {}) {
  const s = lookupCandleResolutionSpec(e);
  if (!s) {
    throw new Error(`Unsupported TradingView resolution: ${e}`);
  }
  if (!s.sourceInterval || !s.sourceMs) {
    const f = i >= Date.now() - 60000 && i <= Date.now() + 5000;
    const m = await fetchAggregateTrades(t, r, {
      endTime: f ? undefined : i,
      freshness: f && o.forceFresh ? "live" : undefined,
      demand: o.demand
    }, a);
    return {
      candles: normalizeAggTradesToCandles(m, s.targetMs).slice(-n),
      sourceCandles: [],
      source: s,
      lastTradeId: Number(m.at(-1)?.a || 0) || undefined
    };
  }
  const c = Math.max(1, Math.ceil(s.targetMs / s.sourceMs));
  let d = Math.min(Math.max(n * c + c, n), 15000);
  let u = Math.floor(i);
  let h = [];
  for (let f = 0; f < 10 && d > 0; f += 1) {
    const m = Math.min(d, r === "spot" ? 1000 : 1500);
    const g = Date.now();
    const _ = f === 0 && u >= g - 60000 && u <= g + 5000;
    const y = await requestMarketDataForType(r, "/fapi/v1/klines", "/api/v3/klines", {
      symbol: t,
      interval: s.sourceInterval,
      endTime: _ ? undefined : u,
      limit: m
    }, a, _ && o.forceFresh ? "live" : undefined, o.demand);
    const w = normalizeKlineRows(y);
    if (!w.length || (h = mergeCandleSeriesByTime(w, h), d -= w.length, u = w[0].time * 1000 - 1, w.length < m)) {
      break;
    }
  }
  return {
    candles: (s.sourceMs === s.targetMs ? h : resampleCandlesToResolution(h, s.targetMs, s.sourceInterval)).slice(-n),
    sourceCandles: h,
    source: s
  };
}
async function fetchAggregateTrades(t, e, n = {}, i) {
  return requestMarketDataForType(e, "/fapi/v1/aggTrades", "/api/v3/aggTrades", {
    symbol: t,
    endTime: n.endTime === undefined ? undefined : Math.floor(n.endTime),
    fromId: n.fromId,
    limit: 1000
  }, i, n.freshness, n.demand);
}
function normalizeKlineRows(t, e = Date.now()) {
  return t.map(n => ({
    time: Math.floor(Number(n[0] || 0) / 1000),
    open: Number(n[1] || 0),
    high: Number(n[2] || 0),
    low: Number(n[3] || 0),
    close: Number(n[4] || 0),
    volume: Number(n[5] || 0),
    closed: Number(n[6] || 0) > 0 && Number(n[6]) <= e
  })).filter(n => n.time > 0 && Number.isFinite(n.open) && Number.isFinite(n.high) && Number.isFinite(n.low) && Number.isFinite(n.close));
}
function resampleCandlesToResolution(t, e, n = null) {
  const i = new Map();
  t.slice().sort((a, o) => a.time - o.time).forEach(a => {
    const o = vp(a.time * 1000, e, n) / 1000;
    const s = i.get(o);
    if (!s) {
      i.set(o, {
        ...a,
        time: o
      });
      return;
    }
    s.high = Math.max(s.high, a.high);
    s.low = Math.min(s.low, a.low);
    s.close = a.close;
    s.volume = Number(s.volume || 0) + Number(a.volume || 0);
    if (s.closed !== undefined || a.closed !== undefined) {
      s.closed = s.closed === true && a.closed === true;
    }
  });
  const r = Date.now();
  return Array.from(i.values()).map(a => a.closed === undefined ? a : {
    ...a,
    closed: a.closed === true && a.time * 1000 + e <= r
  }).sort((a, o) => a.time - o.time);
}
function normalizeAggTradesToCandles(t, e) {
  const n = t.flatMap(i => {
    const r = Number(i.T || 0);
    const a = Number(i.p || 0);
    const o = Number(i.q || 0);
    if (r <= 0 || !Number.isFinite(a) || a <= 0) {
      return [];
    }
    const s = vp(r, e);
    return [{
      time: s / 1000,
      open: a,
      high: a,
      low: a,
      close: a,
      volume: o,
      closed: s + e <= Date.now()
    }];
  });
  return resampleCandlesToResolution(n, e);
}
function preferClosedCandle(t, e) {
  if (t?.closed === true && e.closed !== true) {
    return t;
  } else {
    if (e.closed === true) {
      t?.closed !== true;
    }
    return e;
  }
}
function mergeCandleSeriesByTime(t, e) {
  const n = new Map();
  t.forEach(i => n.set(i.time, i));
  e.forEach(i => n.set(i.time, preferClosedCandle(n.get(i.time), i)));
  return Array.from(n.values()).sort((i, r) => i.time - r.time);
}
function exponentialMovingAverageValues(t, e) {
  const n = new Array(t.length).fill(Number.NaN);
  if (t.length < e) {
    return n;
  }
  let i = 0;
  for (let a = 0; a < e; a += 1) {
    i += t[a];
  }
  n[e - 1] = i / e;
  const r = 2 / (e + 1);
  for (let a = e; a < t.length; a += 1) {
    n[a] = t[a] * r + n[a - 1] * (1 - r);
  }
  return n;
}
function simpleMovingAverageValues(t, e) {
  const n = new Array(t.length).fill(Number.NaN);
  if (t.length < e) {
    return n;
  }
  let i = 0;
  for (let r = 0; r < e; r += 1) {
    i += t[r];
  }
  n[e - 1] = i / e;
  for (let r = e; r < t.length; r += 1) {
    i += t[r] - t[r - e];
    n[r] = i / e;
  }
  return n;
}
function computeBollingerBands(t, e = 20, n = 2) {
  const i = simpleMovingAverageValues(t, e);
  const r = new Array(t.length).fill(Number.NaN);
  const a = new Array(t.length).fill(Number.NaN);
  for (let o = e - 1; o < t.length; o += 1) {
    const s = t.slice(o - e + 1, o + 1);
    const c = i[o];
    const d = s.reduce((h, p) => h + (p - c) ** 2, 0) / e;
    const u = Math.sqrt(d) * n;
    r[o] = c + u;
    a[o] = c - u;
  }
  return {
    upper: r,
    middle: i,
    lower: a
  };
}
function detectSequentialReversalSignals(t, e = 9) {
  const n = [];
  const i = Math.max(2, Math.round(e));
  let r = 0;
  let a = 0;
  for (let o = 4; o < t.length; o += 1) {
    const s = t[o].close;
    const c = t[o - 4].close;
    if (s < c) {
      r = r >= i ? 1 : r + 1;
      a = 0;
      n.push({
        index: o,
        direction: "buy",
        count: r
      });
    } else if (s > c) {
      a = a >= i ? 1 : a + 1;
      r = 0;
      n.push({
        index: o,
        direction: "sell",
        count: a
      });
    } else {
      r = 0;
      a = 0;
    }
  }
  return n;
}
function snapToNiceStep(t) {
  if (!Number.isFinite(t) || t <= 0) {
    return 1;
  }
  const e = 10 ** Math.floor(Math.log10(t));
  const n = t / e;
  return (n < 1.5 ? 1 : n < 2.25 ? 2 : n < 3.75 ? 2.5 : n < 7.5 ? 5 : 10) * e;
}
function computePaddedPriceRange(t, e = 0.02, n = 16) {
  const i = t.map(p => p.high).filter(Number.isFinite);
  const r = t.map(p => p.low).filter(Number.isFinite);
  if (!i.length || !r.length) {
    return null;
  }
  const a = Math.max(...i);
  const o = Math.min(...r);
  const s = a > o ? a - o : Math.max(Math.abs(a) * 0.04, 1e-8);
  const c = s * Math.max(e, 0);
  const d = snapToNiceStep(s / Math.max(n, 1));
  const u = Math.floor((o - c) / d) * d;
  const h = Math.ceil((a + c) / d) * d;
  return {
    from: Number(u.toPrecision(12)),
    to: Number(h.toPrecision(12))
  };
}
function sliceArrayByVisibleRange(t, e) {
  if (!t.length || !e || !Number.isFinite(e.from) || !Number.isFinite(e.to)) {
    return [];
  }
  const n = Math.min(e.from, e.to);
  const i = Math.max(e.from, e.to);
  const r = Math.max(0, Math.floor(n));
  const a = Math.min(t.length - 1, Math.ceil(i));
  if (r <= a) {
    return t.slice(r, a + 1);
  } else {
    return [];
  }
}
function defaultVisibleLogicalRange(t, e) {
  const n = Math.max(0, Math.trunc(t));
  if (n) {
    return {
      from: n - (e === "1D" ? 180 : 100),
      to: n + 5
    };
  } else {
    return null;
  }
}
async function fetchCandlesForResolution(t, e, n, i, r = "perpetual", a) {
  const o = lookupCandleResolutionSpec(e);
  if (!o) {
    throw new Error(`Unsupported TradingView resolution: ${e}`);
  }
  if (!o.sourceInterval || !o.sourceMs) {
    let u = [];
    let h = i;
    for (let p = 0; p < (i ? 4 : 1); p += 1) {
      const f = await fetchAggregateTrades(t, r, h ? {
        fromId: h
      } : {
        endTime: Date.now()
      }, a);
      if (!f.length) {
        break;
      }
      const m = new Map(u.map(_ => [Number(_.a), _]));
      f.forEach(_ => m.set(Number(_.a), _));
      u = [...m.values()].sort((_, y) => Number(_.a) - Number(y.a));
      if (f.length < 1000) {
        break;
      }
      const g = Number(f.at(-1)?.a || 0);
      if (!Number.isFinite(g) || g < 1) {
        break;
      }
      h = g + 1;
    }
    return {
      candles: normalizeAggTradesToCandles(u, o.targetMs),
      sourceCandles: [],
      source: o,
      lastTradeId: Number(u.at(-1)?.a || 0) || undefined
    };
  }
  const s = n === undefined ? 1 : 13;
  let c = n;
  let d = [];
  for (let u = 0; u < s; u += 1) {
    const h = countMissedIntervals(c, o.sourceMs, r);
    const p = await requestMarketDataForType(r, "/fapi/v1/klines", "/api/v3/klines", {
      symbol: t,
      interval: o.sourceInterval,
      startTime: c,
      limit: h
    }, a);
    const f = normalizeKlineRows(p);
    if (!f.length || (d = mergeCandleSeriesByTime(d, f), f.length < h || c === undefined)) {
      break;
    }
    const m = f.at(-1).time * 1000 + o.sourceMs;
    if (m <= c || m > Date.now()) {
      break;
    }
    c = m;
  }
  return {
    candles: o.sourceMs === o.targetMs ? d : resampleCandlesToResolution(d, o.targetMs, o.sourceInterval),
    sourceCandles: d,
    source: o
  };
}
function isLiveCandleFresh(t, e = Date.now(), n = 4000) {
  const i = t.source;
  const r = (i.sourceInterval ? t.sourceCandles.at(-1) : null) || t.candles.at(-1);
  const a = Number(i.sourceMs || i.targetMs || 0);
  if (!r || a <= 0) {
    return false;
  } else {
    return Math.max(0, Math.ceil((e - r.time * 1000) / a)) <= Math.max(1, Math.floor(n));
  }
}
function selectActiveCandleSeries(t) {
  if (t.source.sourceInterval && t.sourceCandles.length) {
    return t.sourceCandles;
  } else {
    return t.candles;
  }
}
function areCandlesFresh(t, e = Date.now()) {
  const n = Number(t.source.sourceMs || t.source.targetMs || 0);
  const i = selectActiveCandleSeries(t);
  if (!i.length || n <= 0) {
    return false;
  } else {
    return i.every(r => r.time * 1000 + n > e || r.closed === true);
  }
}
function findCandleRefreshWatermark(t, e = Date.now(), n = 3) {
  const i = selectActiveCandleSeries(t);
  if (!i.length) {
    return;
  }
  const r = Number(t.source.sourceMs || t.source.targetMs || 0);
  const a = Math.max(1, Math.floor(n));
  let o = Math.max(0, i.length - a);
  if (r > 0) {
    const s = i.findIndex(c => c.closed !== true && c.time * 1000 + r <= e);
    if (s >= 0) {
      o = Math.min(o, s);
    }
  }
  return i[o]?.time * 1000;
}
function classifyEmaTrendRegime(t, e = 20, n = 60) {
  const i = t.map(o => o.close);
  const r = exponentialMovingAverageValues(i, e);
  const a = exponentialMovingAverageValues(i, n);
  return t.map((o, s) => {
    const c = r[s];
    const d = a[s];
    let u = "unclassified";
    if (!Number.isNaN(c) && !Number.isNaN(d)) {
      if (o.close >= c && c >= d) {
        u = "bull_trend";
      } else if (o.close <= c && c <= d) {
        u = "bear_trend";
      } else if (o.close <= c && c >= d) {
        u = "close_below_fast_fast_above_slow";
      } else if (o.close >= c && c <= d) {
        u = "close_above_fast_fast_below_slow";
      }
    }
    return {
      ...o,
      emaFast: c,
      emaSlow: d,
      state: u
    };
  });
}
function computeMovingAverageEnvelope(t, e = 55, n = 60) {
  const i = t.map(a => a.close);
  const r = [simpleMovingAverageValues(i, e), exponentialMovingAverageValues(i, e), simpleMovingAverageValues(i, n), exponentialMovingAverageValues(i, n)];
  return t.map((a, o) => {
    const s = r.map(c => c[o]).filter(c => !Number.isNaN(c));
    return {
      time: a.time,
      bandUpper: s.length ? Math.max(...s) : Number.NaN,
      bandLower: s.length ? Math.min(...s) : Number.NaN
    };
  });
}
function offsetSeriesTimestamps(t, e, n = true) {
  return t.map(i => {
    const r = i.time + CHART_TIME_OFFSET_SECONDS;
    const a = n ? i[e] : Number.NaN;
    if (Number.isFinite(a)) {
      return {
        time: r,
        value: a
      };
    } else {
      return {
        time: r
      };
    }
  });
}
function isDarkThemeActive() {
  return document.documentElement.dataset.theme === "dark";
}
function formatFixedDecimals(t, e = 1) {
  return t.toLocaleString("en-US", {
    minimumFractionDigits: e,
    maximumFractionDigits: e
  });
}
function cloneDefaultPriceFormat(t) {
  return {
    ...DEFAULT_PRICE_FORMAT
  };
}
function derivePrecisionForValue(t) {
  if (!Number.isFinite(t)) {
    return {
      ...DEFAULT_PRICE_FORMAT
    };
  }
  const e = Math.abs(t);
  const n = e >= 1 ? Math.floor(Math.log10(Math.floor(e))) + 1 : 1;
  const i = Math.max(DEFAULT_PRICE_FORMAT.precision, 6 - n);
  return {
    type: "price",
    precision: i,
    minMove: 10 ** -i
  };
}
function parseStoredMarketReference(t) {
  const e = BINANCE_COMPOSITE_ID_PATTERN.exec(t.marketId);
  if (!e) {
    return null;
  }
  const n = e[1] === "SPOT" ? "spot" : "perpetual";
  const i = e[2];
  const r = stripUsdtSuffix(i);
  return {
    id: t.marketId,
    provider: "binance",
    symbol: i,
    baseAsset: r,
    quoteAsset: USDT_QUOTE_SUFFIX,
    displaySymbol: `${r}/${USDT_QUOTE_SUFFIX}`,
    description: `${r}/${USDT_QUOTE_SUFFIX} 币安${n === "spot" ? "现货" : "永续合约"}`,
    venue: DEFAULT_VENUE_NAME,
    assetClass: "crypto",
    marketType: n,
    tag: n === "spot" ? "现货" : "永续",
    markPrice: 0,
    changePercent: 0,
    volume24h: 0,
    quoteAvailable: false
  };
}
function formatPriceSmart(t) {
  const e = Number.isFinite(t) && Math.abs(t) < 1 ? derivePrecisionForValue(t).precision : DEFAULT_PRICE_FORMAT.precision;
  return formatFixedDecimals(t, e);
}
function formatPriceFixed(t) {
  return t.toFixed(DEFAULT_PRICE_FORMAT.precision);
}
function formatPriceAdaptive(t) {
  return t.toFixed(derivePrecisionForValue(t).precision);
}
function formatUnixTimestampUtc(t) {
  const e = new Date(t * 1000);
  const n = i => String(i).padStart(2, "0");
  return `${e.getUTCFullYear()}-${n(e.getUTCMonth() + 1)}-${n(e.getUTCDate())} ${n(e.getUTCHours())}:${n(e.getUTCMinutes())}`;
}
const marketLogoCache = new Map();
function formatCompactNumber(t, e = 2) {
  let n = marketLogoCache.get(e);
  if (!n) {
    n = new Intl.NumberFormat("en-US", {
      notation: "compact",
      maximumFractionDigits: e
    });
    marketLogoCache.set(e, n);
  }
  return n.format(t);
}
function formatDurationHms(t, e) {
  const n = Math.max(e - t, 0);
  const i = Math.floor(n / 3600000);
  const r = Math.floor(n % 3600000 / 60000);
  const a = Math.floor(n % 60000 / 1000);
  return [i, r, a].map(o => o.toString().padStart(2, "0")).join(":");
}
function renderAssetLogoImage(t) {
  return buildHyperliquidLogoUrl(t);
}
function renderStarIconSvg() {
  return `
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="m12 2.75 2.85 5.77 6.37.93-4.61 4.49 1.09 6.34L12 18.29l-5.7 2.99 1.09-6.34-4.61-4.49 6.37-.93L12 2.75Z"/>
    </svg>
  `;
}
function stripUsdtSuffix(t) {
  if (t.endsWith(USDT_QUOTE_SUFFIX)) {
    return t.slice(0, -USDT_QUOTE_SUFFIX.length);
  } else {
    return t;
  }
}
function renderTimeframeButtons(t = DEFAULT_TIMEFRAMES, e = DEFAULT_PERIOD_RESOLUTION) {
  return t.map(n => {
    const i = toTradingViewResolution(n);
    return `
    <button
      type="button"
      data-market-action="interval"
      data-market-interval="${i}"
      data-i18n-trading-period-label
      aria-pressed="${i === e ? "true" : "false"}"
      class="${i === e ? "active" : ""}"
    >${formatDurationAmountWithUnit(n)}</button>
  `;
  }).join("");
}
function renderPeriodEditorDialog() {
  return `
    <section
      class="trading-market-period-editor"
      data-market-period-editor
      role="dialog"
      aria-label="自定义K线周期"
      hidden
    >
      <div class="trading-market-period-editor-head">
        <strong>已添加项</strong>
        <span>拖动可排序</span>
      </div>
      <div class="trading-market-period-items" data-market-period-items></div>
      <div class="trading-market-period-add">
        <strong>新增周期</strong>
        <div class="trading-market-period-add-controls">
          <input
            type="number"
            min="1"
            max="10000"
            step="1"
            value="1"
            inputmode="numeric"
            data-market-period-amount
            aria-label="周期数值"
          />
          <div
            class="trading-select trading-market-period-unit-picker"
            data-market-period-unit-picker
          >
            <button
              type="button"
              class="trading-select-button"
              data-market-action="toggle-period-unit"
              aria-label="周期单位"
              aria-haspopup="listbox"
              aria-expanded="false"
            >
              <span data-market-period-unit-label>分</span>
              <svg viewBox="0 0 16 16" aria-hidden="true"><path d="m4 6 4 4 4-4" /></svg>
            </button>
            <div
              class="trading-select-menu trading-market-period-unit-menu"
              data-market-period-unit-menu
              role="listbox"
              aria-label="周期单位"
              hidden
            >
              <button type="button" class="selected" data-market-action="period-unit" data-market-period-unit="m" role="option" aria-selected="true">分</button>
              <button type="button" data-market-action="period-unit" data-market-period-unit="h" role="option" aria-selected="false">时</button>
              <button type="button" data-market-action="period-unit" data-market-period-unit="d" role="option" aria-selected="false">日</button>
              <button type="button" data-market-action="period-unit" data-market-period-unit="w" role="option" aria-selected="false">周</button>
              <button type="button" data-market-action="period-unit" data-market-period-unit="M" role="option" aria-selected="false">月</button>
              <button type="button" data-market-action="period-unit" data-market-period-unit="Y" role="option" aria-selected="false">年</button>
            </div>
          </div>
          <button type="button" data-market-action="add-period">添加</button>
        </div>
        <p data-market-period-status aria-live="polite"></p>
      </div>
    </section>
  `;
}
function renderIndicatorCatalogButtons() {
  return SUB_INDICATOR_CATALOG.filter(t => !DIVERGENCE_EXCLUDED_INDICATORS.has(t.id)).map(t => `
    <button
      type="button"
      data-market-action="indicator"
      data-market-indicator="${t.id}"
      aria-pressed="false"
      title="${t.name}${t.parameters ? ` (${t.parameters})` : ""}"
    >${t.label}</button>
  `).join("");
}
function renderMainIndicatorButtons() {
  return MAIN_INDICATOR_CATALOG.map(t => `
    <button
      type="button"
      data-market-action="main-indicator"
      data-market-main-indicator="${t.id}"
      aria-pressed="false"
      title="${t.name} (${t.parameters})"
    >${t.label}</button>
  `).join("");
}
function renderIndicatorToolbarFooter() {
  return `
    <footer class="trading-market-indicator-bar" aria-label="技术指标">
      <button
        type="button"
        class="trading-market-indicator-heading"
        data-market-action="toggle-indicator-editor"
        aria-haspopup="dialog"
        aria-expanded="false"
      >
        指标设置
        <svg viewBox="0 0 12 8" aria-hidden="true"><path d="m1 1 5 5 5-5"/></svg>
      </button>
      <div class="trading-market-main-indicators" data-market-main-indicators aria-label="主图指标">
        ${renderMainIndicatorButtons()}
      </div>
      <div class="trading-market-indicators" data-market-indicators aria-label="副图指标">
        ${renderIndicatorCatalogButtons()}
      </div>
    </footer>
  `;
}
function renderIndicatorEditorDialog() {
  return `
    <div class="trading-market-indicator-editor-backdrop" data-market-indicator-editor hidden>
      <section
        class="trading-market-indicator-editor"
        role="dialog"
        aria-modal="true"
        aria-labelledby="trading-market-indicator-editor-title"
      >
        <header class="trading-market-indicator-editor-header">
          <div>
            <strong id="trading-market-indicator-editor-title">指标设置</strong>
            <span>选择指标并调整参数与显示</span>
          </div>
          <div class="trading-market-indicator-editor-header-actions">
            <button type="button" data-market-action="restore-indicator-settings">恢复默认</button>
            <button type="button" class="close" data-market-action="close-indicator-editor" aria-label="关闭指标设置">
              <svg viewBox="0 0 16 16" aria-hidden="true"><path d="m3 3 10 10M13 3 3 13"/></svg>
            </button>
          </div>
        </header>
        <div class="trading-market-indicator-editor-body">
          <aside class="trading-market-indicator-catalog" data-market-indicator-catalog aria-label="指标列表"></aside>
          <main class="trading-market-indicator-detail" data-market-indicator-detail></main>
        </div>
        <footer class="trading-market-indicator-editor-footer">
          <span data-market-indicator-status aria-live="polite">修改将在保存后应用到图表</span>
          <button type="button" class="primary" data-market-action="save-indicator-settings">保存</button>
        </footer>
      </section>
    </div>
  `;
}
function renderChartActionButtons() {
  return `
    <div class="trading-market-chart-actions" role="group" aria-label="图表操作">
      <button
        type="button"
        class="trading-market-chart-action"
        data-market-action="open-chart-settings"
        aria-label="图表设置"
        aria-describedby="trading-market-chart-settings-tooltip"
        aria-haspopup="dialog"
        aria-expanded="false"
      >
        <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.09a2 2 0 0 1 1 1.74v.5a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.38a2 2 0 0 0-.73-2.73l-.15-.09a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2Z"/><circle cx="12" cy="12" r="3"/></svg>
      </button>
      <div
        class="trading-market-chart-settings-tooltip"
        id="trading-market-chart-settings-tooltip"
        role="tooltip"
      >
        <strong>K线设置</strong>
        <span>更改样式、图标颜色、开盘时间、工具栏等</span>
      </div>
      <button
        type="button"
        class="trading-market-chart-action"
        data-market-action="open-split-layouts"
        aria-label="选择分屏布局"
        aria-haspopup="dialog"
        aria-expanded="false"
        title="分屏"
      >
        <svg viewBox="0 0 20 20" aria-hidden="true"><rect x="2.5" y="3" width="15" height="14" rx="1.5"/><path d="M10 3v14"/></svg>
      </button>
      ${TK()}
    </div>
  `;
}
function renderMarketWorkspace() {
  return `
    <section class="trading-terminal-market" data-trading-market-workspace aria-label="实时交易行情">
      <div class="trading-market-workspace-body">
        ${Sbe()}
        <div class="trading-market-content">
          <div class="trading-market-overview">
        <div class="trading-market-symbol-wrap">
          <button
            type="button"
            class="trading-market-symbol"
            data-market-action="toggle-symbols"
            aria-haspopup="dialog"
            aria-expanded="false"
          >
            ${renderAssetLogo("BTC", "binance", true)}
            <strong><span data-market-symbol>BTC</span><span data-market-quote>/${USDT_QUOTE_SUFFIX}</span></strong>
            <span class="trading-market-venue" data-market-current-venue>${DEFAULT_VENUE_NAME}</span>
            <span class="trading-market-contract-tag" data-market-current-tag>永续</span>
            <svg viewBox="0 0 12 8" aria-hidden="true"><path d="m1 1 5 5 5-5"/></svg>
          </button>
          <div class="trading-market-picker" data-market-picker role="dialog" aria-label="选择交易品种" hidden>
            <div class="trading-market-picker-search">
              <svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="8.5" cy="8.5" r="5.5"/><path d="m13 13 4 4"/></svg>
              <input type="search" data-market-search placeholder="搜索交易对" autocomplete="off" />
            </div>
            <div class="trading-market-filters">
              ${marketFilterSelect("country", "国家/地区", MARKET_FILTER_COUNTRIES)}
              ${marketFilterSelect("source", "来源", MARKET_FILTER_SOURCES)}
              ${marketFilterSelect("type", "类型", MARKET_FILTER_TYPES)}
              ${marketFilterSelect("exchange", "交易所", MARKET_FILTER_EXCHANGES)}
            </div>
            <div class="trading-market-categories" data-market-categories role="tablist" aria-label="行情分类">
              ${MARKET_CATEGORIES.map(t => `
                <button
                  type="button"
                  data-market-action="market-category"
                  data-market-category="${t.id}"
                  role="tab"
                  aria-selected="${t.id === "all"}"
                  class="${t.id === "all" ? "active" : ""}"
                >${t.label}</button>
              `).join("")}
            </div>
            <div class="trading-market-picker-head">
              <span>名称</span><span>平台</span><span>最新价</span><span>24H涨幅</span><span>收藏</span>
            </div>
            <div class="trading-market-list" data-market-list role="list" aria-label="永续合约币种"></div>
          </div>
        </div>
        ${renderChartActionButtons()}
        <div
          class="trading-market-favorite-tickers"
          data-market-favorite-tickers
          aria-label="收藏币种实时行情"
          hidden
        ></div>
        <div class="trading-market-period-controls" data-market-period-controls>
          <button
            type="button"
            class="trading-market-period-trigger"
            data-market-action="toggle-period-editor"
            aria-haspopup="dialog"
            aria-expanded="false"
          >
            周期设置
            <svg viewBox="0 0 12 8" aria-hidden="true"><path d="m1 1 5 5 5-5"/></svg>
          </button>
          <div
            class="trading-market-split-period-menu trading-market-primary-period-menu"
            data-market-primary-period-menu
            role="listbox"
            aria-label="图表 1 周期设置"
            hidden
          >${renderTimeframeButtons()}</div>
          <div class="trading-market-times" data-market-times aria-label="K线周期">${renderTimeframeButtons()}</div>
          <button type="button" class="trading-market-period-trigger trading-market-period-more"
            data-market-action="toggle-more-periods" aria-haspopup="dialog" aria-expanded="false" hidden>
            <span data-market-period-more-label data-i18n-trading-period-label>更多</span>
            <svg viewBox="0 0 12 8" aria-hidden="true"><path d="m1 1 5 5 5-5"/></svg>
          </button>
          <section class="trading-market-period-overflow" data-market-period-overflow role="dialog" aria-label="更多周期" hidden>
            <div class="trading-market-period-editor-head">
              <strong>更多周期</strong>
              <button type="button" data-market-action="close-more-periods" aria-label="关闭">×</button>
            </div>
            <div class="trading-market-period-overflow-items" data-market-period-overflow-items></div>
          </section>
          <button
            type="button"
            class="small-icon-button panel-toggle trading-market-split-panel-restore expanded"
            data-action="toggle-right-panel"
            title="收起K线画布"
            aria-label="收起K线画布"
            aria-expanded="true"
          >
            <svg class="panel-layout-icon panel-layout-icon-right" viewBox="0 0 24 16" preserveAspectRatio="none" aria-hidden="true">
              <rect x="3" y="2" width="18" height="12" rx="2"></rect>
              <path d="M15 2v12"></path>
            </svg>
          </button>
          ${renderPeriodEditorDialog()}
        </div>
          </div>
          <div class="trading-market-chart-grid" data-market-chart-grid data-market-layout="1-single">
          <div class="trading-market-chart-panel trading-market-primary-pane" data-market-primary-pane>
          <div class="trading-market-chart-viewport" data-market-chart-viewport>
            <div class="trading-market-chart" data-market-chart></div>
            <svg
              class="trading-market-volume-profile-layer"
              data-market-volume-profile-layer
              role="img"
              aria-label="可见范围成交量分布"
              hidden
            ></svg>
            ${k5()}
            <time class="trading-market-crosshair-time" data-market-crosshair-time hidden></time>
            <div class="trading-market-focus-price crosshair" data-market-crosshair-price hidden></div>
            <div class="trading-market-focus-price current" data-market-current-price hidden></div>
            <time class="trading-market-candle-countdown" data-market-candle-countdown hidden></time>
            <div class="trading-market-indicator-legends-layer" data-market-indicator-legends aria-hidden="true"></div>
            <div
              class="trading-market-main-indicator-legends"
              data-market-main-indicator-legends
              aria-label="主图指标数据"
            ></div>
            <div class="trading-market-ohlc" data-market-ohlc aria-label="当前K线数据" hidden>
              <time data-market-ohlc-time></time>
              <span class="trading-market-ohlc-item"><span>开</span><b data-market-ohlc-value="open"></b></span>
              <span class="trading-market-ohlc-item"><span>高</span><b data-market-ohlc-value="high"></b></span>
              <span class="trading-market-ohlc-item"><span>低</span><b data-market-ohlc-value="low"></b></span>
              <span class="trading-market-ohlc-item"><span>收</span><b data-market-ohlc-value="close"></b></span>
              <span class="trading-market-ohlc-item"><span>涨幅</span><b data-market-ohlc-value="change"></b></span>
              <span class="trading-market-ohlc-item"><span>振幅</span><b data-market-ohlc-value="amplitude"></b></span>
            </div>
            <div class="trading-market-loading" data-market-loading>
              <span></span>
              <p>正在加载实时行情…</p>
            </div>
            <button type="button" class="trading-market-error" data-market-action="retry" data-market-error hidden>
              行情加载失败，点击重试
            </button>
          </div>
          ${renderIndicatorToolbarFooter()}
          </div>
          </div>
        </div>
      </div>
      ${renderIndicatorEditorDialog()}
      ${CK()}
    </section>
  `;
}
