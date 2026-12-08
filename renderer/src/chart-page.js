"use strict";
// Chart page: market list, watchlist, chart lifecycle and settings wiring.
class ChartPage {
  watchlist;
  watchlistPanel;
  watchlistMarketsById = new Map();
  watchlistQuoteTimer = null;
  watchlistTradFiState = "loading";
  completeCatalogLoading = false;
  host;
  chartElement;
  viewport;
  drawingLayer;
  loadingElement;
  errorElement;
  ohlcElement;
  ohlcTimeElement;
  ohlcValueElements;
  hoveredOhlcSourceTime = null;
  crosshairFrame = new DeferredCancel(e => this.paintCrosshair(e));
  crosshairTimeElement;
  crosshairPriceElement;
  currentPriceElement;
  candleCountdownElement;
  picker;
  search;
  marketList;
  favoriteTickerBar;
  favoriteTickerSortController;
  indicatorLegendLayer;
  mainIndicatorLegendElement;
  volumeProfileLayer;
  periodControls;
  periodTimes;
  periodMoreButton;
  periodMoreLabel;
  periodOverflow;
  periodOverflowItems;
  periodOverflowObserver = null;
  periodLabelObserver = null;
  periodOverflowFrame = null;
  overflowPeriods = [];
  primaryPeriodMenu;
  periodEditor;
  periodItems;
  periodAmountInput;
  periodUnitPicker;
  periodUnitMenu;
  periodUnitLabel;
  periodStatus;
  indicatorEditor;
  indicatorCatalog;
  indicatorDetail;
  indicatorStatus;
  marketOverview;
  chartGrid;
  primaryChartPane;
  layoutPicker;
  layoutPickerHome;
  layoutPickerAnchor = null;
  chartSettingsBackdrop;
  chartSettingsAnchor = null;
  chart = null;
  candleSeries = null;
  extremaOverlay = null;
  bandUpperSeries = null;
  bandLowerSeries = null;
  priceLine = null;
  chartNavigation = null;
  volumeProfileSnapshot;
  volumeProfileSnapshotCandleCount = 0;
  resettingChartViewport = false;
  initialChartViewportPending = false;
  marketHistoryReady = false;
  updatingChartData = false;
  rebuildingIndicatorPanes = false;
  marketListScrollRestoreFrame = null;
  marketListRenderTimer = null;
  marketListRenderGeneration = 0;
  marketListScrollTop = 0;
  indicatorScrollTimers = new Map();
  openIndicatorWidthMenuKey = null;
  resizeObserver = null;
  themeObserver = null;
  marketStreamSubscriptionId = null;
  marketSocketLastActivityAt = 0;
  marketKlineLastActivityAt = 0;
  marketSocketNeedsBackfill = false;
  liveChartPaintTimer = null;
  liveChartPaintFrame = null;
  lastLiveChartFullRefreshAt = 0;
  lastAppliedMarketPriceFormatKey = null;
  candleCachePersistTimer = null;
  lastCandleCachePersistAt = 0;
  reconnectTimer = null;
  marketRateLimitRetryTimer = null;
  favoriteTickerStreamSubscriptionIds = [];
  favoriteTickerReconnectTimer = null;
  favoriteTickerGeneration = 0;
  favoriteTickerPaintFrame = null;
  favoriteTickerPaintFrameIsTimeout = false;
  favoriteTickerFallbackTimer = null;
  favoriteTickerFallbackPending = false;
  favoriteTickerFallbackCursor = 0;
  favoriteTickerFallbackAbortController = null;
  favoriteTickerSocketUpdatesByMarketId = new Map();
  favoriteTickerOpenPricesById = new Map();
  countdownTimer = null;
  pollTimer = null;
  candlePollTimer = null;
  chartInteracting = false;
  chartSettingsApplyFrame = null;
  pendingChartSettingsApply = null;
  refreshingSnapshotGeneration = null;
  refreshingLiveCandleGeneration = null;
  marketDataRequestAbortController = null;
  loadGeneration = 0;
  loadingHistory = false;
  historyCooldownTimer = null;
  disposed = false;
  marketLoading = true;
  selectedSymbol = DEFAULT_MARKET_SYMBOL;
  selectedMarketId = `BINANCE:FUTURES:${DEFAULT_MARKET_SYMBOL}`;
  selectedProvider = "binance";
  selectedAssetClass = "crypto";
  selectedMarketType = "perpetual";
  selectedMarketMeta = null;
  activeInterval = DEFAULT_PERIOD_RESOLUTION;
  selectedIndex = null;
  marketIntervalBeforeIndex = null;
  indexFavorites;
  loadingPresentationVersion = 0;
  loadingPresentationFrame = null;
  indexPeriodPreferences = new Map();
  indexPeriods = [];
  indexLoading = false;
  indexHasMore = false;
  loadedSymbol = DEFAULT_MARKET_SYMBOL;
  loadedMarketId = `BINANCE:FUTURES:${DEFAULT_MARKET_SYMBOL}`;
  loadedProvider = "binance";
  loadedAssetClass = "crypto";
  loadedMarketType = "perpetual";
  loadedMarketMeta = null;
  loadedInterval = DEFAULT_PERIOD_RESOLUTION;
  periods = clonePeriodList(DEFAULT_TIMEFRAMES);
  draftPeriods = clonePeriodList(DEFAULT_TIMEFRAMES);
  periodUnit = "m";
  draggedPeriodResolution = null;
  draggedPeriodItem = null;
  draggedPeriodGhost = null;
  draggedPeriodPointerId = null;
  draggedPeriodPointerOffset = {
    x: 0,
    y: 0
  };
  periodScrollPointerId = null;
  periodScrollStartX = 0;
  periodScrollStartLeft = 0;
  periodScrollDragging = false;
  periodScrollSuppressClick = false;
  periodRevealAnimationFrame = null;
  trendBandEnabled = false;
  stats = null;
  candles = [];
  chartCandles = [];
  sourceCandles = [];
  lastAggregateTradeId = null;
  latestLivePricesByMarketId = new Map();
  markets = [];
  publicFavoriteMarkets = new Map();
  renderedMarkets = new Map();
  favoriteSymbols = new Set();
  favoriteMarketRecords = new Map();
  drawingStorageSessionId;
  favoriteStorageMigratedFromLegacy = false;
  favoriteCandlePrefetchStarted = false;
  favoriteTickerMarketsById = new Map();
  showFavoritesOnly = false;
  marketCategory = "all";
  marketFilterCountry = "all";
  marketFilterSource = "all";
  marketFilterType = "all";
  marketFilterExchange = "all";
  activeMainIndicators = [];
  activeIndicators = [];
  indicatorSettings = createDefaultIndicatorSettings();
  draftIndicatorSettings = createDefaultIndicatorSettings();
  selectedIndicatorSettingKey = "main:ma";
  mainIndicatorSeries = new Map();
  mainIndicatorValues = new Map();
  mainCalculationCache = new IndicatorCalculationCache();
  volumeCalculationCache = new IndicatorCalculationCache();
  tdIndicatorDirections = [];
  tdMarkers = null;
  indicatorPanes = new Map();
  indicatorDrawingControllers = new Map();
  drawingController = null;
  activeDrawingController = null;
  orderLines = [];
  chartSettings = cloneChartSettings();
  drawingVisibilitySettings;
  chartSettingsTab = "main-style";
  splitLayoutId = "1-single";
  splitPanes = [];
  splitPaneSelections = new Map();
  splitPaneIndicatorSelections = new Map();
  indicatorEditorSplitPane = null;
  constructor(hostElement, watchlistNamespace = "", storageSessionId = "") {
    this.host = hostElement;
    this.indexFavorites = new IndexFavoritesStore(window.localStorage);
    this.drawingStorageSessionId = storageSessionId;
    this.drawingVisibilitySettings = new DrawingVisibilityStore(storageSessionId, () => this.syncDrawingVisibilityControls());
    this.chartElement = this.requireElement("[data-market-chart]");
    this.viewport = this.requireElement("[data-market-chart-viewport]");
    this.drawingLayer = this.requireElement("[data-drawing-layer]");
    this.loadingElement = this.requireElement("[data-market-loading]");
    this.errorElement = this.requireElement("[data-market-error]");
    this.ohlcElement = this.requireElement("[data-market-ohlc]");
    this.ohlcTimeElement = this.requireElement("[data-market-ohlc-time]");
    this.ohlcValueElements = Array.from(this.ohlcElement.querySelectorAll("[data-market-ohlc-value]"));
    this.crosshairTimeElement = this.requireElement("[data-market-crosshair-time]");
    this.crosshairPriceElement = this.requireElement("[data-market-crosshair-price]");
    this.currentPriceElement = this.requireElement("[data-market-current-price]");
    this.candleCountdownElement = this.requireElement("[data-market-candle-countdown]");
    this.picker = this.requireElement("[data-market-picker]");
    this.search = this.requireElement("[data-market-search]");
    this.marketList = this.requireElement("[data-market-list]");
    this.watchlist = new WatchlistStore(window.localStorage, watchlistNamespace, sanitizeFavoriteRecords);
    this.watchlistPanel = new MarketBrowserPanel({
      store: this.watchlist,
      resolveMarket: record => this.resolveWatchlistMarket(record),
      formatPrice: formatMarketPrice,
      selectedMarketId: () => this.selectedMarketId,
      openPicker: () => {
        this.marketCategory = "all";
        this.setPickerOpen(true);
      },
      selectIndex: index => {
        this.selectIndex(index);
      },
      hasIndexFavorites: () => this.indexFavorites.values().length > 0,
      onIndicesChange: indices => {
        if (this.indexFavorites.refresh(indices)) {
          this.renderFavoriteTickerBar();
        }
        if (!this.picker.hidden) {
          this.renderMarkets();
        }
      },
      selectMarket: market => {
        if (this.selectMarket(market)) {
          this.updateSymbolUi();
          this.renderMarkets();
          this.redrawDrawingControllers();
          this.setPickerOpen(false);
          this.syncFavoriteTickerStreams();
          this.restartMarketData({
            preserveChart: true
          });
        }
      },
      onChange: () => this.syncWatchlistChanges(),
      tradFiState: () => this.watchlistTradFiState,
      retryTradFi: () => {
        this.loadMarkets({
          complete: true
        });
      }
    });
    this.favoriteTickerBar = this.requireElement("[data-market-favorite-tickers]");
    this.favoriteTickerSortController = new MarketSearchList({
      host: this.favoriteTickerBar,
      onCommit: orderedIds => this.commitFavoriteTickerOrder(orderedIds)
    });
    this.syncTitlebarFavoriteTickerHost();
    this.indicatorLegendLayer = this.requireElement("[data-market-indicator-legends]");
    this.mainIndicatorLegendElement = this.requireElement("[data-market-main-indicator-legends]");
    this.volumeProfileLayer = this.requireElement("[data-market-volume-profile-layer]");
    this.periodControls = this.requireElement("[data-market-period-controls]");
    this.periodTimes = this.requireElement("[data-market-times]");
    this.periodMoreButton = this.requireElement("[data-market-action=\"toggle-more-periods\"]");
    this.periodMoreLabel = this.requireElement("[data-market-period-more-label]");
    this.periodOverflow = this.requireElement("[data-market-period-overflow]");
    this.periodOverflowItems = this.requireElement("[data-market-period-overflow-items]");
    this.primaryPeriodMenu = this.requireElement("[data-market-primary-period-menu]");
    this.periodEditor = this.requireElement("[data-market-period-editor]");
    this.periodItems = this.requireElement("[data-market-period-items]");
    this.periodAmountInput = this.requireElement("[data-market-period-amount]");
    this.periodUnitPicker = this.requireElement("[data-market-period-unit-picker]");
    this.periodUnitMenu = this.requireElement("[data-market-period-unit-menu]");
    this.periodUnitLabel = this.requireElement("[data-market-period-unit-label]");
    this.periodStatus = this.requireElement("[data-market-period-status]");
    this.indicatorEditor = this.requireElement("[data-market-indicator-editor]");
    this.indicatorCatalog = this.requireElement("[data-market-indicator-catalog]");
    this.indicatorDetail = this.requireElement("[data-market-indicator-detail]");
    this.indicatorStatus = this.requireElement("[data-market-indicator-status]");
    this.marketOverview = this.requireElement(".trading-market-overview");
    this.chartGrid = this.requireElement("[data-market-chart-grid]");
    this.primaryChartPane = this.requireElement("[data-market-primary-pane]");
    this.layoutPicker = this.requireElement("[data-market-layout-picker]");
    this.layoutPickerHome = document.createComment("trading-market-layout-picker-home");
    this.layoutPicker.before(this.layoutPickerHome);
    this.chartSettingsBackdrop = this.requireElement("[data-market-chart-settings]");
    this.chartSettings = Zbe(window.localStorage);
    this.applyKlineAnnotationVisibility();
    this.splitLayoutId = sq(window.localStorage);
    const storedLayout = loadStoredSplitLayout(window.localStorage, this.drawingStorageSessionId);
    if (storedLayout) {
      this.splitLayoutId = storedLayout.layoutId;
    }
    this.refreshChartSettingsDialog();
    this.refreshSplitLayoutPicker();
    this.periods = this.loadTradingPeriods();
    const favoriteStorage = this.loadFavoriteStorage();
    this.favoriteSymbols = new Set(favoriteStorage.symbols);
    this.favoriteMarketRecords = new Map(favoriteStorage.records.map(record => [record.id, record]));
    this.favoriteStorageMigratedFromLegacy = favoriteStorage.migratedFromLegacy;
    if (this.favoriteStorageMigratedFromLegacy) {
      this.saveFavoriteSymbols();
    }
    this.renderFavoriteTickerBar();
    this.syncFavoriteTickerStreams();
    this.syncWatchlistChanges();
    this.indicatorSettings = this.loadIndicatorSettings();
    this.draftIndicatorSettings = cloneIndicatorSettingsSnapshot(this.indicatorSettings);
    this.syncActiveIndicatorsFromSettings();
    this.draftPeriods = clonePeriodList(this.periods);
    if (!this.periods.some(period => toTradingViewResolution(period) === this.activeInterval)) {
      this.activeInterval = toTradingViewResolution(this.periods[0]);
      this.loadedInterval = this.activeInterval;
    }
    this.renderPeriodButtons();
    this.renderPeriodEditor();
    this.updateMainIndicatorButtons();
    this.updateIndicatorButtons();
    this.bindEvents();
    this.createChart();
    this.rebuildIndicatorPanes();
    this.applyDrawingToolsSetting();
    this.applySplitLayout();
    this.updateCountdown();
    this.countdownTimer = window.setInterval(() => this.updateCountdown(), 1000);
    this.restartMarketData().finally(() => {
      if (!this.disposed) {
        this.loadMarkets();
        this.loadPublicMarketCatalog();
      }
    });
  }
  requireElement(selector) {
    const found = this.host.querySelector(selector);
    if (!found) {
      throw new Error(`Trading market element missing: ${selector}`);
    }
    return found;
  }
  bindEvents() {
    this.host.addEventListener("click", this.handleClick);
    this.favoriteTickerBar.addEventListener("click", this.handleFavoriteTickerClick);
    this.favoriteTickerBar.addEventListener("keydown", this.handleFavoriteTickerKeyDown);
    this.favoriteTickerBar.addEventListener("wheel", this.handleFavoriteTickerScrollWheel, {
      passive: false
    });
    this.host.addEventListener("input", this.handleIndicatorEditorInput);
    this.host.addEventListener("change", this.handleIndicatorEditorInput);
    this.host.addEventListener("input", this.handleChartSettingsInput);
    this.host.addEventListener("change", this.handleChartSettingsInput);
    this.host.addEventListener("error", this.handleMarketLogoError, true);
    this.periodItems.addEventListener("pointerdown", this.handlePeriodPointerDown);
    this.periodTimes.addEventListener("pointerdown", this.handlePeriodScrollPointerDown);
    this.periodTimes.addEventListener("pointermove", this.handlePeriodScrollPointerMove);
    this.periodTimes.addEventListener("pointerup", this.handlePeriodScrollPointerUp);
    this.periodTimes.addEventListener("pointercancel", this.handlePeriodScrollPointerCancel);
    this.periodTimes.addEventListener("wheel", this.handlePeriodScrollWheel, {
      passive: false
    });
    this.periodTimes.addEventListener("focusin", this.handlePeriodScrollFocusIn);
    this.chartElement.addEventListener("wheel", this.handleChartWheel, {
      passive: true,
      capture: true
    });
    this.chartElement.addEventListener("pointerdown", () => {
      this.chartInteracting = true;
    });
    document.addEventListener("pointerup", () => {
      this.chartInteracting = false;
    }, true);
    document.addEventListener("pointercancel", () => {
      this.chartInteracting = false;
    }, true);
    document.addEventListener("pointermove", this.handlePeriodPointerMove);
    document.addEventListener("pointerup", this.handlePeriodPointerUp);
    document.addEventListener("pointercancel", this.handlePeriodPointerCancel);
    this.search.addEventListener("input", this.handleSearch);
    this.marketList.addEventListener("scroll", this.handleMarketListScroll, {
      passive: true
    });
    this.indicatorCatalog.addEventListener("scroll", this.handleIndicatorEditorScroll, {
      passive: true
    });
    this.indicatorDetail.addEventListener("scroll", this.handleIndicatorEditorScroll, {
      passive: true
    });
    this.viewport.addEventListener("pointerleave", this.handleViewportLeave);
    document.addEventListener("pointerdown", this.handleOutsidePointerDown, true);
    document.addEventListener("keydown", this.handleKeyDown);
    this.periodOverflowObserver = new ResizeObserver(this.schedulePeriodOverflow);
    this.periodOverflowObserver.observe(this.periodControls);
    this.periodOverflowObserver.observe(this.periodMoreButton);
    const e = this.host.querySelector("[data-market-action=\"toggle-period-editor\"]");
    if (e) {
      this.periodOverflowObserver.observe(e);
    }
    this.periodLabelObserver = new MutationObserver(this.schedulePeriodOverflow);
    this.periodLabelObserver.observe(this.periodTimes, {
      childList: true,
      subtree: true,
      characterData: true
    });
    this.schedulePeriodOverflow();
    this.themeObserver = new MutationObserver(() => {
      this.refreshChartSettingsDialog();
      this.applyChartTheme();
      if (this.selectedIndex) {
        this.updateSymbolUi();
        this.renderPeriodButtons();
        this.setIndexDataDelayed(this.chartElement.dataset.indexDataState === "stale");
      }
      this.renderFavoriteTickerBar();
    });
    this.themeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme", "lang"]
    });
  }
  handleClick = clickEvent => {
    const actionElement = clickEvent.target instanceof Element ? clickEvent.target.closest("[data-market-action]") : null;
    const actionName = actionElement?.dataset.marketAction;
    if (actionName) {
      if (actionName === "interval" && this.periodScrollSuppressClick) {
        clickEvent.preventDefault();
        this.periodScrollSuppressClick = false;
        return;
      }
      if (actionName === "open-chart-settings") {
        this.setLayoutPickerOpen(false);
        this.setChartSettingsOpen(true, actionElement);
        return;
      }
      if (actionName === "close-chart-settings") {
        this.setChartSettingsOpen(false);
        return;
      }
      if (actionName === "chart-settings-tab") {
        const settingsTabName = actionElement.dataset.marketSettingsTab;
        if (settingsTabName) {
          this.setChartSettingsTab(settingsTabName);
        }
        return;
      }
      if (actionName === "restore-chart-settings") {
        this.chartSettingsNavigation()?.setVerticalLocked(true);
        this.drawingVisibilitySettings.setLayers({
          aiHidden: false,
          manualHidden: false
        });
        this.chartSettings = cloneChartSettings(DEFAULT_CHART_SETTINGS);
        this.persistAndApplyChartSettings({
          rebuildSeries: true
        });
        this.refreshChartSettingsDialog();
        this.setChartSettingsOpen(true);
        return;
      }
      if (actionName === "reset-chart") {
        this.chartSettingsNavigation()?.reset();
        return;
      }
      if (actionName === "open-split-layouts") {
        this.setLayoutPickerOpen(this.layoutPicker.hidden, actionElement);
        return;
      }
      if (actionName === "select-split-layout") {
        const layoutId = String(actionElement.dataset.marketLayout || "");
        if (layoutId === this.splitLayoutId) {
          this.setLayoutPickerOpen(false);
          return;
        }
        this.splitLayoutId = layoutId;
        try {
          Jbe(window.localStorage, layoutId);
        } catch {}
        this.applySplitLayout();
        this.refreshSplitLayoutPicker();
        this.setLayoutPickerOpen(false);
        return;
      }
      if (actionName === "toggle-symbols") {
        this.setPickerOpen(this.picker.hidden);
        return;
      }
      if (actionName === "add-favorite") {
        this.setPickerOpen(true);
        return;
      }
      if (actionName === "remove-favorite") {
        const marketId = normalizeMarketIdCase(String(actionElement.dataset.marketId || ""));
        if (this.indexFavorites.get(marketId)) {
          clickEvent.preventDefault();
          clickEvent.stopPropagation();
          this.indexFavorites.remove(marketId);
          this.renderFavoriteTickerBar();
          return;
        }
        const market = this.favoriteTickerMarketsById.get(marketId) || this.favoriteMarketFromId(marketId);
        if (!market) {
          return;
        }
        clickEvent.preventDefault();
        clickEvent.stopPropagation();
        this.toggleFavoriteMarket(market);
        return;
      }
      if (actionName === "market-category") {
        const categoryId = String(actionElement.dataset.marketCategory || "");
        if (!MARKET_CATEGORIES.some(entry => entry.id === categoryId)) {
          return;
        }
        this.marketCategory = categoryId;
        this.showFavoritesOnly = false;
        this.syncMarketCategoryButtons();
        this.renderMarkets({
          resetScroll: true
        });
        return;
      }
      if (actionName === "toggle-more-periods") {
        this.setPeriodOverflowOpen(this.periodOverflow.hidden);
        return;
      }
      if (actionName === "close-more-periods") {
        this.setPeriodOverflowOpen(false);
        this.periodMoreButton.focus();
        return;
      }
      if (actionName === "toggle-period-editor") {
        if (!this.selectedIndex && this.host.classList.contains("split-layout-active")) {
          this.setPrimaryPeriodMenuOpen(this.primaryPeriodMenu.hidden);
        } else {
          this.setPeriodEditorOpen(this.periodEditor.hidden);
        }
        return;
      }
      if (actionName === "toggle-indicator-editor") {
        this.indicatorEditorSplitPane = null;
        this.setIndicatorEditorOpen(this.indicatorEditor.hidden);
        return;
      }
      if (actionName === "close-indicator-editor") {
        this.setIndicatorEditorOpen(false);
        return;
      }
      if (actionName === "restore-indicator-settings") {
        const defaultSettings = createDefaultIndicatorSettings();
        const draftSetting = this.draftIndicatorSettings[this.selectedIndicatorSettingKey];
        const defaultSetting = defaultSettings[this.selectedIndicatorSettingKey];
        if (!draftSetting || !defaultSetting) {
          return;
        }
        this.draftIndicatorSettings[this.selectedIndicatorSettingKey] = {
          ...defaultSetting,
          enabled: draftSetting.enabled
        };
        this.renderIndicatorEditor();
        this.setIndicatorStatus("已恢复当前指标默认设置，点击保存后生效。", "success");
        return;
      }
      if (actionName === "step-indicator-parameter") {
        const numberInput = actionElement.closest(".trading-market-indicator-parameter-row")?.querySelector("input[type=number]");
        if (!numberInput) {
          return;
        }
        if (actionElement.dataset.marketIndicatorStep === "up") {
          numberInput.stepUp();
        } else if (actionElement.dataset.marketIndicatorStep === "down") {
          numberInput.stepDown();
        } else {
          return;
        }
        a.dispatchEvent(new Event("input", {
          bubbles: true
        }));
        a.focus({
          preventScroll: true
        });
        return;
      }
      if (actionName === "toggle-indicator-width-menu") {
        const menuKey = String(actionElement.dataset.marketIndicatorWidthMenu || "");
        if (!menuKey) {
          return;
        }
        this.setIndicatorWidthMenuOpen(this.openIndicatorWidthMenuKey === menuKey ? null : menuKey, true);
        return;
      }
      if (actionName === "set-indicator-series-width") {
        const settingKey = String(actionElement.dataset.marketIndicatorSetting || "");
        const seriesKey = String(actionElement.dataset.marketIndicatorSeries || "");
        const lineWidth = Number(actionElement.dataset.marketIndicatorWidth);
        const seriesState = this.draftIndicatorSettings[settingKey]?.series[seriesKey];
        if (!seriesState || lineWidth !== 1 && lineWidth !== 2 && lineWidth !== 3) {
          return;
        }
        seriesState.lineWidth = lineWidth;
        const container = actionElement.closest("[data-market-indicator-width-select]");
        const labelSpan = container?.querySelector(".trading-market-indicator-width-trigger > span");
        if (labelSpan) {
          labelSpan.textContent = `${lineWidth}px`;
          labelSpan.style.setProperty("--line-width", `${lineWidth}px`);
        }
        container?.querySelectorAll("[data-market-action=\"set-indicator-series-width\"]").forEach(widthButton => {
          const isSelected = Number(widthButton.dataset.marketIndicatorWidth) === lineWidth;
          widthButton.classList.toggle("selected", isSelected);
          widthButton.setAttribute("aria-selected", String(isSelected));
        });
        this.setIndicatorWidthMenuOpen(null);
        this.setIndicatorStatus("有未保存的更改");
        return;
      }
      if (actionName === "save-indicator-settings") {
        this.saveDraftIndicatorSettings();
        return;
      }
      if (actionName === "select-indicator-setting") {
        const settingKey = String(actionElement.dataset.marketIndicatorSetting || "");
        if (!this.draftIndicatorSettings[settingKey]) {
          return;
        }
        this.openIndicatorWidthMenuKey = null;
        this.selectedIndicatorSettingKey = settingKey;
        this.renderIndicatorEditor();
        return;
      }
      if (actionName === "toggle-period-unit") {
        this.setPeriodUnitMenuOpen(this.periodUnitMenu.hidden);
        return;
      }
      if (actionName === "period-unit") {
        const unitCode = actionElement.dataset.marketPeriodUnit;
        if (unitCode !== "m" && unitCode !== "h" && unitCode !== "d" && unitCode !== "w" && unitCode !== "M" && unitCode !== "Y") {
          return;
        }
        this.periodUnit = unitCode;
        this.updatePeriodUnitPicker();
        this.setPeriodUnitMenuOpen(false);
        return;
      }
      if (actionName === "add-period") {
        this.addDraftPeriod();
        return;
      }
      if (actionName === "remove-period") {
        const resolution = actionElement.dataset.marketPeriodResolution;
        if (!resolution) {
          return;
        }
        const remainingPeriods = this.draftPeriods.filter(period => toTradingViewResolution(period) !== resolution);
        if (!remainingPeriods.length) {
          this.setPeriodStatus("请至少保留一个周期。", "error");
          return;
        }
        this.draftPeriods = remainingPeriods;
        this.applyDraftPeriods();
        return;
      }
      if (actionName === "retry") {
        this.restartMarketData();
        return;
      }
      if (actionName === "open-default-market") {
        this.openDefaultPerpetualMarket();
        return;
      }
      if (actionName === "interval") {
        const resolution = actionElement.dataset.marketInterval;
        const isFromOverflow = this.periodOverflow.contains(actionElement);
        this.setPeriodOverflowOpen(false);
        this.setPrimaryPeriodMenuOpen(false);
        if (!resolution || resolution === this.activeInterval || this.selectedIndex && !this.indexPeriods.some(o => RESOLUTION_TO_TV_CODE[o] === resolution)) {
          return;
        }
        this.activeInterval = resolution;
        this.updateIntervalPressedButtons(resolution);
        if (isFromOverflow) {
          const focusTarget = this.periodTimes.querySelector(`[data-market-interval="${CSS.escape(resolution)}"]`);
          (focusTarget && !focusTarget.hidden ? focusTarget : this.periodMoreButton).focus();
        }
        this.recordLastDrawingWorkspace();
        this.restartMarketData({
          preserveChart: true
        });
        return;
      }
      if (actionName === "main-indicator") {
        const indicatorId = actionElement.dataset.marketMainIndicator;
        if (!indicatorId || !MAIN_INDICATOR_CATALOG.some(entry => entry.id === indicatorId)) {
          return;
        }
        const settingEntry = this.indicatorSettings[buildIndicatorScopeKey("main", indicatorId)];
        settingEntry.enabled = !settingEntry.enabled;
        this.syncActiveIndicatorsFromSettings();
        this.persistIndicatorSettings();
        this.updateMainIndicatorButtons();
        this.updateChartData();
        return;
      }
      if (actionName === "indicator") {
        const indicatorId = actionElement.dataset.marketIndicator;
        if (!indicatorId || !SUB_INDICATOR_CATALOG.some(entry => entry.id === indicatorId)) {
          return;
        }
        const settingEntry = this.indicatorSettings[buildIndicatorScopeKey("sub", indicatorId)];
        settingEntry.enabled = !settingEntry.enabled;
        this.syncActiveIndicatorsFromSettings();
        this.persistIndicatorSettings();
        this.updateIndicatorButtons();
        this.rebuildIndicatorPanes();
        this.updateChartData();
        return;
      }
      if (actionName === "favorite") {
        const marketId = normalizeMarketIdCase(String(actionElement.dataset.marketId || ""));
        const indexEntry = this.watchlistPanel.indexById(marketId) || this.indexFavorites.get(marketId);
        if (indexEntry) {
          if (this.indexFavorites.get(marketId)) {
            this.indexFavorites.remove(marketId);
          } else {
            this.indexFavorites.add(indexEntry);
          }
          this.renderFavoriteTickerBar();
          this.renderMarkets();
          this.watchlistPanel.refresh();
          return;
        }
        const market = this.renderedMarkets.get(marketId) || this.favoriteMarketFromId(marketId);
        if (!market) {
          return;
        }
        this.toggleFavoriteMarket(market);
        return;
      }
      if (actionName === "watchlist-membership") {
        const market = this.renderedMarkets.get(String(actionElement.dataset.marketId || ""));
        if (!market || !(actionElement instanceof HTMLInputElement)) {
          return;
        }
        const record = normalizeMarketRecord(market);
        this.watchlist.setMembership(record, actionElement.checked);
        this.watchlistMarketsById.set(market.id, market);
        this.watchlistPanel.refresh();
        this.syncWatchlistChanges();
        return;
      }
      if (actionName === "symbol" || actionName === "favorite-symbol") {
        const marketId = normalizeMarketIdCase(String(actionElement.dataset.marketId || ""));
        const indexEntry = this.watchlistPanel.indexById(marketId) || this.indexFavorites.get(marketId);
        if (indexEntry) {
          this.setPickerOpen(false);
          this.selectIndex(this.watchlistPanel.indexById(indexEntry.id) || indexEntry);
          return;
        }
        const market = this.favoriteTickerMarketsById.get(marketId) || this.renderedMarkets.get(marketId) || this.markets.find(candidate => candidate.id === marketId) || this.favoriteMarketFromId(marketId);
        const canAutoFavorite = isSymbolSelectAction(actionName);
        if (!market || market.id === this.selectedMarketId) {
          if (market && canAutoFavorite && this.addFavoriteMarket(market)) {
            this.commitFavoriteMarketChanges();
          }
          this.setPickerOpen(false);
          this.renderFavoriteTickerBar();
          return;
        }
        if (!this.selectMarket(market)) {
          const fallbackError = buildUnavailableSymbolFallback("binance", createBinanceSymbolError());
          this.errorElement.textContent = fallbackError.message;
          this.errorElement.dataset.marketAction = fallbackError.action;
          this.errorElement.setAttribute("aria-label", fallbackError.ariaLabel);
          this.errorElement.hidden = false;
          return;
        }
        const didAddFavorite = canAutoFavorite && this.addFavoriteMarket(market);
        this.updateSymbolUi();
        this.renderMarkets();
        if (didAddFavorite) {
          this.commitFavoriteMarketChanges(false);
        }
        this.redrawDrawingControllers();
        this.setPickerOpen(false);
        this.restartMarketData({
          preserveChart: true
        });
      }
    }
  };
  handleSearch = () => {
    this.renderMarkets({
      resetScroll: true
    });
  };
  handleIndicatorEditorInput = e => {
    if (this.indicatorEditor.hidden || !(e.target instanceof HTMLInputElement) && !(e.target instanceof HTMLSelectElement)) {
      return;
    }
    const n = e.target;
    const i = String(n.dataset.marketIndicatorSetting || this.selectedIndicatorSettingKey);
    const r = this.draftIndicatorSettings[i];
    if (!r) {
      return;
    }
    if (n.dataset.marketIndicatorParameter !== undefined) {
      const s = Number(n.dataset.marketIndicatorParameter);
      const d = this.indicatorCatalogItem(i)?.parameters[s];
      const u = Number(n.value);
      if (!d || !Number.isFinite(u)) {
        return;
      }
      const h = Math.min(Math.max(u, d.min), d.max);
      r.parameters[s] = d.step >= 1 ? Math.round(h) : Math.round(h / d.step) * d.step;
      n.value = String(r.parameters[s]);
      this.setIndicatorStatus("有未保存的更改");
      return;
    }
    const a = n.dataset.marketIndicatorSeries;
    const o = a ? r.series[a] : null;
    if (o) {
      if (n.dataset.marketIndicatorSeriesVisible !== undefined && n instanceof HTMLInputElement) {
        o.visible = n.checked;
      } else if (n.dataset.marketIndicatorSeriesColor !== undefined && n instanceof HTMLInputElement) {
        o.color = n.value;
        if (n.nextElementSibling instanceof HTMLElement) {
          n.nextElementSibling.style.setProperty("--indicator-setting-color", n.value);
        }
      } else if (n.dataset.marketIndicatorSeriesWidth !== undefined) {
        const s = Number(n.value);
        if (s === 1 || s === 2 || s === 3) {
          o.lineWidth = s;
        }
      } else if (n.dataset.marketIndicatorHistogramStyle !== undefined && o.histogramStyle !== undefined) {
        o.histogramStyle = n.value === "hollow" ? "hollow" : "solid";
      }
      this.setIndicatorStatus("有未保存的更改");
    }
  };
  handleChartSettingsInput = e => {
    const n = e.target instanceof HTMLInputElement ? e.target : null;
    const i = n?.dataset.chartSetting;
    if (!n || !i || !this.chartSettingsBackdrop.contains(n)) {
      return;
    }
    const r = n.hasAttribute("data-color-picker-input") || n.type === "number";
    if (e.type === "input" !== r) {
      return;
    }
    if (i === "verticalLocked") {
      this.chartSettingsNavigation()?.setVerticalLocked(n.checked);
      this.syncChartNavigationControls();
      return;
    }
    if (i === "drawingVisibility.aiHidden" || i === "drawingVisibility.manualHidden") {
      const d = i === "drawingVisibility.aiHidden" ? "aiHidden" : "manualHidden";
      this.drawingVisibilitySettings.setLayers({
        [d]: n.checked
      });
      return;
    }
    const a = this.chartSettings.chartStyle;
    const o = isDarkThemeActive() ? "dark" : "light";
    const s = this.chartSettings.themes[o];
    const c = n.type === "checkbox" ? n.checked : n.value === "true";
    if (i.startsWith("theme.")) {
      const d = i.slice(6);
      if (d === "verticalGridVisible" || d === "horizontalGridVisible") {
        s[d] = c;
      } else if (n.hasAttribute("data-color-picker-input")) {
        s[d] = n.value.toUpperCase();
      }
    } else if (i.startsWith("orderDisplay.")) {
      const d = i.slice(13);
      if (d === "currentOrders" || d === "positions" || d === "liquidation" || d === "takeProfitStopLoss") {
        this.chartSettings.orderDisplay[d] = n.checked;
      } else {
        return;
      }
    } else if (i === "riseFallPalette") {
      const d = n.value === "red-up";
      this.chartSettings.risingColor = d ? "#F6465D" : "#2EBD85";
      this.chartSettings.fallingColor = d ? "#2EBD85" : "#F6465D";
    } else if (i === "verticalPaddingPercent") {
      this.chartSettings.verticalPaddingPercent = Math.min(15, Math.max(0, Math.round(Number(n.value) || 0)));
      n.value = String(this.chartSettings.verticalPaddingPercent);
    } else if (i === "hollowRising" || i === "drawingToolsEnabled") {
      this.chartSettings[i] = c;
    } else if (i === "showCandleBorder" || i === "showWicks" || i === "showPriceLine" || i === "showPriceLabel" || i === "showCountdown" || i === "hideKlineAnnotations" || i === "autoScale") {
      this.chartSettings[i] = n.checked;
    } else if (i === "risingColor" || i === "fallingColor") {
      this.chartSettings[i] = n.value.toUpperCase();
    } else if (i === "chartStyle") {
      this.chartSettings.chartStyle = n.value;
    } else if (i === "priceAdjustment") {
      this.chartSettings.priceAdjustment = n.value;
    } else if (i === "scaleAnchor") {
      this.chartSettings.scaleAnchor = n.value;
    } else if (i === "priceScaleMode") {
      this.chartSettings.priceScaleMode = n.value;
    } else if (i === "logarithmicScale" || i === "percentageScale") {
      this.chartSettings.priceScaleMode = n.checked ? i === "logarithmicScale" ? "logarithmic" : "percentage" : "linear";
    } else {
      return;
    }
    this.chartSettings = normalizeChartSettings(this.chartSettings);
    this.scheduleChartSettingsApply({
      rebuildSeries: a !== this.chartSettings.chartStyle
    });
    this.syncChartSettingsControls(i);
  };
  syncDrawingVisibilityControls() {
    const visibilityLayers = this.drawingVisibilitySettings.layers();
    this.chartSettingsBackdrop?.querySelectorAll("[data-chart-setting^=\"drawingVisibility.\"]").forEach(checkbox => {
      checkbox.checked = checkbox.dataset.chartSetting === "drawingVisibility.aiHidden" ? visibilityLayers.aiHidden : visibilityLayers.manualHidden;
    });
  }
  syncChartSettingsControls(changedSettingKey) {
    if (["autoScale", "priceScaleMode", "logarithmicScale", "percentageScale"].includes(changedSettingKey)) {
      this.chartSettingsBackdrop.querySelectorAll("[data-chart-setting=\"autoScale\"], [data-chart-setting=\"logarithmicScale\"], [data-chart-setting=\"percentageScale\"]").forEach(control => {
        control.checked = control.dataset.chartSetting === "autoScale" ? this.chartSettings.autoScale : this.chartSettings.priceScaleMode === (control.dataset.chartSetting === "logarithmicScale" ? "logarithmic" : "percentage");
      });
    }
    if (changedSettingKey === "risingColor" || changedSettingKey === "fallingColor" || changedSettingKey === "riseFallPalette") {
      this.chartSettingsBackdrop.querySelectorAll("[data-chart-setting=\"risingColor\"]").forEach(control => {
        control.value = this.chartSettings.risingColor;
        control.style.setProperty("--color-value", control.value);
      });
      this.chartSettingsBackdrop.querySelectorAll("[data-chart-setting=\"fallingColor\"]").forEach(control => {
        control.value = this.chartSettings.fallingColor;
        control.style.setProperty("--color-value", control.value);
      });
      this.chartSettingsBackdrop.querySelectorAll("[data-chart-setting=\"riseFallPalette\"]").forEach(control => {
        control.checked = control.value === (this.chartSettings.risingColor.toUpperCase() === "#F6465D" ? "red-up" : "green-up");
      });
    }
  }
  handleFavoriteTickerClick = clickEvent => {
    this.handleClick(clickEvent);
    clickEvent.stopPropagation();
  };
  handleFavoriteTickerKeyDown = keyEvent => {
    if (keyEvent.key !== "Enter" && keyEvent.key !== " ") {
      return;
    }
    const removeButton = keyEvent.target instanceof Element ? keyEvent.target.closest("[data-market-action=\"remove-favorite\"]") : null;
    if (!!removeButton && !!this.favoriteTickerBar.contains(removeButton)) {
      keyEvent.preventDefault();
      removeButton.click();
    }
  };
  handleFavoriteTickerScrollWheel = wheelEvent => {
    const maxScrollLeft = this.favoriteTickerBar.scrollWidth - this.favoriteTickerBar.clientWidth;
    if (maxScrollLeft <= 1) {
      return;
    }
    const scrollDelta = Math.abs(wheelEvent.deltaX) > Math.abs(wheelEvent.deltaY) ? wheelEvent.deltaX : wheelEvent.deltaY;
    const pixelsPerDelta = wheelEvent.deltaMode === WheelEvent.DOM_DELTA_LINE ? 16 : wheelEvent.deltaMode === WheelEvent.DOM_DELTA_PAGE ? this.favoriteTickerBar.clientWidth : 1;
    const nextScrollLeft = Math.min(maxScrollLeft, Math.max(0, this.favoriteTickerBar.scrollLeft + scrollDelta * pixelsPerDelta));
    if (nextScrollLeft !== this.favoriteTickerBar.scrollLeft) {
      wheelEvent.preventDefault();
      this.favoriteTickerBar.scrollLeft = nextScrollLeft;
    }
  };
  syncTitlebarFavoriteTickerHost() {
    const e = document.querySelector("[data-titlebar-market-favorites-host]");
    if (!!e && this.favoriteTickerBar.parentElement !== e) {
      e.append(this.favoriteTickerBar);
    }
  }
  scheduleChartSettingsApply(applyOptions = {}) {
    this.pendingChartSettingsApply = {
      rebuildSeries: this.pendingChartSettingsApply?.rebuildSeries === true || applyOptions.rebuildSeries === true
    };
    if (this.chartSettingsApplyFrame !== null) {
      return;
    }
    this.chartSettingsApplyFrame = window.requestAnimationFrame(() => {
      this.chartSettingsApplyFrame = null;
      const options = this.pendingChartSettingsApply || {};
      this.pendingChartSettingsApply = null;
      this.persistAndApplyChartSettings(options);
    });
  }
  persistAndApplyChartSettings(applyOptions = {}) {
    try {
      persistChartSettings(window.localStorage, this.chartSettings);
    } catch {}
    if (applyOptions.rebuildSeries) {
      this.rebuildPrimarySeries();
    }
    this.chartNavigation?.setAutoScale(this.chartSettings.autoScale);
    this.applyChartTheme();
    this.applyKlineAnnotationVisibility();
    this.applyDrawingToolsSetting();
    this.applyOrderDisplaySettings();
    this.updateCountdown();
  }
  applyKlineAnnotationVisibility() {
    this.host.classList.toggle("kline-annotations-hidden", this.chartSettings.hideKlineAnnotations);
  }
  applyDrawingToolsSetting() {
    const toolsEnabled = this.chartSettings.drawingToolsEnabled;
    this.host.classList.toggle("drawing-tools-disabled", !toolsEnabled);
    this.host.querySelector("[data-drawing-toolbar]")?.setAttribute("aria-hidden", String(!toolsEnabled));
    this.drawingController?.setUserDrawingEnabled(toolsEnabled);
    this.indicatorDrawingControllers.forEach(controller => controller.setUserDrawingEnabled(toolsEnabled));
    this.splitPanes.forEach(pane => pane.getDrawingController()?.setUserDrawingEnabled(toolsEnabled));
  }
  drawingControllers() {
    return [this.drawingController, ...this.indicatorDrawingControllers.values(), ...this.splitPanes.map(pane => pane.getDrawingController())].filter(controller => controller);
  }
  redrawDrawingControllers(includeSplitPanes = true) {
    (includeSplitPanes ? this.drawingControllers() : [this.drawingController, ...this.indicatorDrawingControllers.values()]).forEach(controller => controller?.redraw());
  }
  displayedOrderLines() {
    if (this.selectedIndex) {
      return [];
    } else {
      return Qbe(this.orderLines, this.chartSettings.orderDisplay);
    }
  }
  applyOrderDisplaySettings() {
    const e = this.displayedOrderLines();
    this.drawingControllers().forEach(n => n.setOrderLines(e));
  }
  syncDrawingSharedToolState(sharedState, sourceController) {
    this.drawingControllers().forEach(controller => {
      if (controller !== sourceController) {
        controller.applySharedToolState(sharedState);
      }
    });
  }
  activateDrawingController(nextController) {
    if (nextController === this.activeDrawingController) {
      nextController.setControlActive(true);
      return;
    }
    const sharedState = (this.activeDrawingController ?? this.drawingController)?.sharedToolState();
    this.activeDrawingController?.setControlActive(false);
    if (sharedState) {
      nextController.applySharedToolState(sharedState);
    }
    this.activeDrawingController = nextController;
    nextController.setControlActive(true);
  }
  refreshChartSettingsDialog() {
    const wasOpen = !this.chartSettingsBackdrop.hidden;
    const template = document.createElement("template");
    template.innerHTML = CK(this.chartSettings, isDarkThemeActive() ? "dark" : "light", this.drawingVisibilitySettings.layers(), this.chartSettingsNavigation()?.isVerticalLocked() ?? true).trim();
    const dialogElement = template.content.firstElementChild;
    if (dialogElement) {
      this.chartSettingsBackdrop.replaceWith(dialogElement);
      this.chartSettingsBackdrop = dialogElement;
      this.setChartSettingsTab(this.chartSettingsTab);
      this.chartSettingsBackdrop.hidden = !wasOpen;
    }
  }
  chartSettingsNavigation() {
    const splitPaneElement = this.chartSettingsAnchor?.closest("[data-market-split-pane]");
    if (splitPaneElement) {
      return this.splitPanes[Number(splitPaneElement.dataset.marketSplitPane) - 2]?.getChartNavigation() ?? null;
    } else {
      return this.chartNavigation;
    }
  }
  syncChartNavigationControls() {
    const navigation = this.chartSettingsNavigation();
    const lockCheckbox = this.chartSettingsBackdrop.querySelector("[data-chart-setting=\"verticalLocked\"]");
    if (lockCheckbox) {
      lockCheckbox.checked = navigation?.isVerticalLocked() ?? true;
      lockCheckbox.disabled = !navigation;
    }
    const resetButton = this.chartSettingsBackdrop.querySelector("[data-market-action=\"reset-chart\"]");
    if (resetButton) {
      resetButton.disabled = !navigation;
    }
  }
  setChartSettingsTab(tabName) {
    if (["main-style", "background", "scale", "rise-fall", "coordinate", "live-price", "drawing-tools", "drawing-visibility", "order-display"].includes(tabName)) {
      this.chartSettingsTab = tabName;
      this.chartSettingsBackdrop.querySelectorAll("[data-market-settings-tab]").forEach(tabButton => {
        const isActive = tabButton.dataset.marketSettingsTab === tabName;
        tabButton.classList.toggle("selected", isActive);
        tabButton.setAttribute("aria-selected", String(isActive));
      });
      this.chartSettingsBackdrop.querySelectorAll("[data-chart-settings-panel]").forEach(panel => {
        panel.hidden = panel.dataset.chartSettingsPanel !== tabName;
      });
    }
  }
  setChartSettingsOpen(shouldOpen, anchorElement = null) {
    if (shouldOpen) {
      this.syncDrawingVisibilityControls();
    }
    this.chartSettingsBackdrop.hidden = !shouldOpen;
    this.chartSettingsBackdrop.classList.toggle("open", shouldOpen);
    const settingsButton = this.host.querySelector("[data-market-action=\"open-chart-settings\"]");
    if (!shouldOpen) {
      this.chartSettingsAnchor?.setAttribute("aria-expanded", "false");
      this.chartSettingsAnchor?.classList.remove("active");
      settingsButton?.setAttribute("aria-expanded", "false");
      settingsButton?.classList.remove("active");
      this.chartSettingsAnchor = null;
      return;
    }
    this.chartSettingsAnchor = anchorElement?.isConnected ? anchorElement : this.chartSettingsAnchor?.isConnected ? this.chartSettingsAnchor : settingsButton;
    this.syncChartNavigationControls();
    const anchoredToButton = this.chartSettingsAnchor === settingsButton;
    settingsButton?.setAttribute("aria-expanded", String(anchoredToButton));
    settingsButton?.classList.toggle("active", anchoredToButton);
    this.chartSettingsAnchor?.setAttribute("aria-expanded", "true");
    this.chartSettingsAnchor?.classList.add("active");
    if (shouldOpen) {
      this.setPrimaryPeriodMenuOpen(false);
      this.setPickerOpen(false);
      this.setPeriodEditorOpen(false);
      this.setIndicatorEditorOpen(false);
      window.requestAnimationFrame(() => {
        this.chartSettingsBackdrop.querySelector("[data-market-settings-tab].selected")?.focus();
      });
    }
  }
  refreshSplitLayoutPicker() {
    const wasOpen = !this.layoutPicker.hidden;
    const anchor = this.layoutPickerAnchor;
    const template = document.createElement("template");
    template.innerHTML = TK(this.splitLayoutId).trim();
    const pickerElement = template.content.firstElementChild;
    if (pickerElement) {
      this.layoutPicker.replaceWith(pickerElement);
      this.layoutPicker = pickerElement;
      this.layoutPicker.hidden = true;
      if (wasOpen) {
        this.setLayoutPickerOpen(true, anchor);
      }
    }
  }
  setLayoutPickerOpen(shouldOpen, anchorElement = null) {
    const layoutButton = this.host.querySelector("[data-market-action=\"open-split-layouts\"]");
    if (!shouldOpen) {
      this.layoutPickerAnchor?.setAttribute("aria-expanded", "false");
      this.layoutPickerAnchor?.classList.remove("active");
      layoutButton?.setAttribute("aria-expanded", "false");
      layoutButton?.classList.remove("active");
      this.layoutPicker.hidden = true;
      this.layoutPicker.classList.remove("open", "floating");
      this.layoutPickerHome.parentNode?.insertBefore(this.layoutPicker, this.layoutPickerHome.nextSibling);
      this.clearLayoutPickerPosition();
      this.layoutPickerAnchor = null;
      return;
    }
    this.layoutPickerAnchor = anchorElement?.isConnected ? anchorElement : layoutButton;
    const anchoredToButton = this.layoutPickerAnchor === layoutButton;
    layoutButton?.setAttribute("aria-expanded", String(anchoredToButton));
    layoutButton?.classList.toggle("active", anchoredToButton);
    this.layoutPickerAnchor?.setAttribute("aria-expanded", "true");
    this.layoutPickerAnchor?.classList.add("active");
    this.setPrimaryPeriodMenuOpen(false);
    this.host.append(this.layoutPicker);
    this.layoutPicker.hidden = false;
    this.layoutPicker.classList.add("open", "floating");
    this.positionLayoutPicker();
    window.requestAnimationFrame(() => {
      this.positionLayoutPicker();
      this.layoutPicker.querySelector("button.selected")?.focus();
    });
  }
  positionLayoutPicker() {
    if (this.layoutPicker.hidden) {
      return;
    }
    const hostRect = this.host.getBoundingClientRect();
    const layoutButton = this.host.querySelector("[data-market-action=\"open-split-layouts\"]");
    const anchorRect = (this.layoutPickerAnchor?.isConnected ? this.layoutPickerAnchor : layoutButton)?.getBoundingClientRect() ?? hostRect;
    const placement = e0e({
      hostWidth: hostRect.width,
      hostHeight: hostRect.height,
      anchorLeft: anchorRect.left - hostRect.left,
      anchorTop: anchorRect.top - hostRect.top,
      anchorBottom: anchorRect.bottom - hostRect.top
    });
    Object.assign(this.layoutPicker.style, {
      position: "absolute",
      right: "auto",
      left: `${placement.left}px`,
      width: `${placement.width}px`,
      maxHeight: `${placement.maxHeight}px`,
      top: placement.top === null ? "auto" : `${placement.top}px`,
      bottom: placement.bottom === null ? "auto" : `${placement.bottom}px`
    });
  }
  clearLayoutPickerPosition() {
    ["position", "right", "left", "width", "max-height", "top", "bottom"].forEach(e => {
      this.layoutPicker.style.removeProperty(e);
    });
  }
  splitPaneMarket(marketRecord) {
    return {
      id: marketRecord.id,
      provider: marketRecord.provider,
      symbol: marketRecord.symbol,
      baseAsset: marketRecord.baseAsset,
      quoteAsset: marketRecord.quoteAsset,
      displaySymbol: marketRecord.displaySymbol,
      description: marketRecord.description,
      venue: marketRecord.venue,
      assetClass: marketRecord.assetClass,
      marketType: marketRecord.marketType,
      tag: marketRecord.tag,
      markPrice: marketRecord.markPrice,
      changePercent: marketRecord.changePercent,
      quoteAvailable: marketRecord.quoteAvailable
    };
  }
  availableSplitPaneMarkets() {
    const n = ["BTC", "ETH", "SOL", "BNB", "XRP", "DOGE"].map(c => ({
      id: `BINANCE:FUTURES:${c}USDT`,
      provider: "binance",
      symbol: `${c}USDT`,
      baseAsset: c,
      quoteAsset: "USDT",
      displaySymbol: `${c}/USDT`,
      description: `${c}/USDT 币安永续合约`,
      venue: "币安",
      assetClass: "crypto",
      marketType: "perpetual",
      tag: "永续",
      markPrice: 0,
      changePercent: 0,
      quoteAvailable: false
    }));
    const i = this.selectedMarketMeta ? [this.splitPaneMarket(this.selectedMarketMeta)] : n.filter(c => c.id === this.selectedMarketId);
    const r = [...this.favoriteMarketRecords.values()].map(c => this.splitPaneMarket(createEmptyMarketQuote(c)));
    const a = [...this.splitPaneSelections.values()].map(c => c.market);
    const o = this.markets.map(c => this.splitPaneMarket(c));
    const s = new Map();
    [...i, ...a, ...r, ...n, ...o].forEach(c => s.set(c.id, c));
    return [...s.values()].filter(toBoolean);
  }
  syncSplitPaneMarkets() {
    if (!this.splitPanes.length) {
      return;
    }
    const e = this.availableSplitPaneMarkets();
    this.splitPanes.forEach(n => n.updateMarkets(e));
  }
  applySplitLayout() {
    this.chartNavigation?.restoreLayout();
    const e = Jy(this.splitLayoutId);
    this.splitLayoutId = e.id;
    if (this.indicatorEditorSplitPane) {
      this.setIndicatorEditorOpen(false);
    }
    if (this.drawingController && this.activeDrawingController !== this.drawingController) {
      this.activateDrawingController(this.drawingController);
    }
    this.splitPanes.forEach(s => s.destroy());
    this.splitPanes = [];
    this.chartGrid.querySelectorAll("[data-market-split-pane]").forEach(s => s.remove());
    this.chartGrid.dataset.marketLayout = e.id;
    this.chartGrid.style.gridTemplateColumns = e.columns.map(s => `${s}fr`).join(" ");
    this.chartGrid.style.gridTemplateRows = e.rows.map(s => `${s}fr`).join(" ");
    const n = (s, c) => {
      const d = e.cells[c];
      if (d) {
        s.style.gridColumn = `${d.column} / span ${d.columnSpan ?? 1}`;
        s.style.gridRow = `${d.row} / span ${d.rowSpan ?? 1}`;
      }
    };
    n(this.primaryChartPane, 0);
    const i = e.count > 1;
    if (i) {
      this.setPeriodEditorOpen(false);
    }
    this.host.classList.toggle("split-layout-active", i);
    this.setPeriodOverflowOpen(false);
    this.schedulePeriodOverflow();
    this.setPrimaryPeriodMenuOpen(false);
    this.syncPrimaryPaneOverview(i);
    this.renderFavoriteTickerBar();
    const r = this.availableSplitPaneMarkets();
    const a = this.periods.map(s => ({
      resolution: toTradingViewResolution(s),
      label: formatDurationAmountWithUnit(s)
    }));
    const o = [DEFAULT_PERIOD_RESOLUTION, "240", "15", DEFAULT_PERIOD_RESOLUTION, "5", "1W", "30", "120"];
    for (let s = 1; s < e.count; s += 1) {
      const c = document.createElement("div");
      c.className = "trading-market-split-pane";
      c.dataset.marketSplitPane = String(s + 1);
      n(c, s);
      this.chartGrid.append(c);
      const d = o[s - 1] && a.some(_ => _.resolution === o[s - 1]) ? o[s - 1] : a[s % Math.max(a.length, 1)]?.resolution || this.activeInterval;
      const u = this.splitPaneSelections.get(s);
      const h = r.find(_ => _.id === u?.marketId) ?? (toBoolean(u?.market) ? u?.market : undefined) ?? r[0] ?? this.splitPaneMarket(buildDefaultPerpMarketDescriptor());
      const p = u && a.some(_ => _.resolution === u.interval) ? u.interval : d;
      const f = this.splitPaneIndicatorSelections.get(s) ?? {
        main: [],
        sub: []
      };
      this.splitPaneSelections.set(s, {
        marketId: h.id,
        interval: p,
        market: {
          ...h
        }
      });
      this.splitPaneIndicatorSelections.set(s, {
        main: [...f.main],
        sub: [...f.sub]
      });
      const m = new SplitChartPane({
        host: c,
        paneIndex: s,
        market: h,
        interval: p,
        mainIndicators: MAIN_INDICATOR_CATALOG,
        indicatorSettings: this.indicatorSettings,
        indicatorSelection: f,
        markets: r,
        periods: a,
        settings: this.chartSettings,
        themeName: isDarkThemeActive() ? "dark" : "light",
        loadCandles: (_, y) => this.loadSplitPaneCandles(_, y),
        loadVolumeHistory: (_, y, w) => this.loadDrawingVolumeHistory(_, y, w),
        drawing: {
          controlsHost: this.host,
          storageSessionId: buildSplitPaneStorageKey(this.drawingStorageSessionId, s),
          resolveControlTarget: () => this.activeDrawingController ?? this.drawingController,
          onSharedToolStateChanged: (_, y) => this.syncDrawingSharedToolState(_, y),
          onSurfaceFocus: _ => this.activateDrawingController(_),
          onDrawingStateChanged: () => this.recordLastDrawingWorkspace()
        },
        onSelectionChange: _ => {
          const y = this.splitPaneSelections.get(s)?.marketId;
          this.splitPaneSelections.set(s, _);
          if (y !== _.marketId) {
            this.syncFavoriteTickerStreams();
          }
          this.recordLastDrawingWorkspace();
        },
        onIndicatorSelectionChange: _ => {
          this.splitPaneIndicatorSelections.set(s, _);
          this.recordLastDrawingWorkspace();
        },
        onOpenIndicatorEditor: () => {
          this.indicatorEditorSplitPane = m;
          this.setLayoutPickerOpen(false);
          this.setIndicatorEditorOpen(true);
        },
        onOpenGlobalSettings: _ => {
          this.setLayoutPickerOpen(false);
          this.setChartSettingsOpen(true, _);
        },
        onOpenSplitLayouts: _ => {
          this.setLayoutPickerOpen(true, _);
        }
      });
      this.splitPanes.push(m);
      const g = m.getDrawingController();
      g?.setOrderLines(this.displayedOrderLines());
      if (g && this.drawingController) {
        g.applySharedToolState(this.drawingController.sharedToolState());
      }
    }
    for (const key of [...this.splitPaneSelections.keys()]) {
      if (key >= e.count) {
        this.splitPaneSelections.delete(key);
      }
    }
    for (const key of [...this.splitPaneIndicatorSelections.keys()]) {
      if (key >= e.count) {
        this.splitPaneIndicatorSelections.delete(key);
      }
    }
    this.recordLastDrawingWorkspace();
    this.syncFavoriteTickerStreams();
    window.requestAnimationFrame(() => {
      this.chart?.applyOptions({
        width: Math.max(this.chartElement.clientWidth, 1),
        height: Math.max(this.chartElement.clientHeight, 1)
      });
      this.positionIndicatorLegends();
      this.updateCurrentPriceLabel();
      this.redrawDrawingControllers();
      this.splitPanes.forEach(s => s.getDrawingController()?.redraw());
    });
  }
  syncPrimaryPaneOverview(isSplitLayout) {
    if (isSplitLayout) {
      if (this.marketOverview.parentElement !== this.primaryChartPane) {
        this.primaryChartPane.insertBefore(this.marketOverview, this.viewport);
      }
      return;
    }
    if (this.marketOverview.nextElementSibling !== this.chartGrid) {
      this.chartGrid.before(this.marketOverview);
    }
  }
  /**
   * Fetch one split-pane batch (500 candles) and merge the latest live price
   * so off-main panes stay aligned with the ticker stream.
   */
  async loadSplitPaneCandles(marketRecord, resolution) {
    if (marketRecord.provider === "binance") {
      const fetched = await fetchKlineCandles(marketRecord.symbol, resolution, 500, undefined, marketRecord.marketType === "spot" ? "spot" : "perpetual", undefined, {
        forceFresh: true
      });
      const latestQuote = this.latestLivePricesByMarketId.get(marketRecord.id);
      const withLive = latestQuote && Date.now() - latestQuote.receivedAt <= LIVE_PRICE_STALENESS_MS ? mergeLivePriceIntoCandles(fetched, latestQuote.price, latestQuote.eventTimeMs) : fetched;
      if (!hasCandleTimeGap(withLive.candles, resolution)) {
        throw new Error(`分屏行情周期校验失败：${resolution}`);
      }
      return withLive.candles;
    }
    const bridge = window.veluneDesktop.getPublicMarketCandles;
    if (!bridge) {
      throw new Error("当前版本缺少行情桥。");
    }
    const response = await bridge({
      provider: marketRecord.provider,
      symbol: marketRecord.symbol,
      assetClass: marketRecord.assetClass,
      marketType: marketRecord.marketType,
      type: marketRecord.type,
      resolution,
      count: 500,
      endTime: Date.now()
    });
    if (response?.ok !== true) {
      throw new Error(String(response?.message || "分屏行情加载失败"));
    }
    return this.normalizeRemoteCandles(response.candles);
  }
  async loadDrawingVolumeHistory(marketRecord, volumeRequest, abortSignal) {
    if (!marketRecord || marketRecord.id !== volumeRequest.market) {
      throw new Error("VOLUME_HISTORY_MARKET_CHANGED");
    }
    const tickSizePromise = marketRecord.provider === "binance" ? fetchBinanceTickSizeMap(marketRecord.symbol, marketRecord.marketType === "spot").catch(() => {}) : Promise.resolve(undefined);
    return {
      candles: await fetchVolumeHistory(volumeRequest, async (limitCount, endTime) => {
        if (volumeRequest.resolution === "1S") {
          if (marketRecord.provider !== "binance" || marketRecord.marketType !== "spot") {
            throw new Error("VOLUME_HISTORY_SECONDS_UNAVAILABLE");
          }
          return normalizeKlineRows(await fetchSpotExchangeData("/api/v3/klines", {
            symbol: marketRecord.symbol,
            interval: "1s",
            limit: limitCount,
            endTime
          }, abortSignal));
        }
        if (marketRecord.provider === "binance") {
          return (await fetchKlineCandles(marketRecord.symbol, volumeRequest.resolution, limitCount, endTime, marketRecord.marketType === "spot" ? "spot" : "perpetual", abortSignal, {
            forceFresh: true
          })).candles;
        } else {
          return (await this.fetchHistoricalCandleBatch({
            symbol: marketRecord.symbol,
            provider: marketRecord.provider,
            assetClass: marketRecord.assetClass,
            marketType: marketRecord.marketType,
            interval: volumeRequest.resolution,
            count: limitCount,
            endTime,
            signal: abortSignal
          })).candles;
        }
      }, abortSignal),
      tickSize: await tickSizePromise
    };
  }
  handleMarketListScroll = () => {
    this.marketListScrollTop = this.marketList.scrollTop;
    if (this.marketList.scrollTop + this.marketList.clientHeight >= this.marketList.scrollHeight - 240) {
      this.marketListLoadMore?.();
    }
  };
  handleIndicatorEditorScroll = scrollEvent => {
    const scrolledElement = scrollEvent.currentTarget instanceof HTMLElement ? scrollEvent.currentTarget : null;
    if (!scrolledElement) {
      return;
    }
    if (scrolledElement.scrollHeight <= scrolledElement.clientHeight + 2) {
      this.clearIndicatorScrollerState(scrolledElement);
      return;
    }
    scrolledElement.classList.add("scrolling");
    const pendingTimer = this.indicatorScrollTimers.get(scrolledElement);
    if (pendingTimer !== undefined) {
      window.clearTimeout(pendingTimer);
    }
    const hideTimer = window.setTimeout(() => {
      scrolledElement.classList.remove("scrolling");
      this.indicatorScrollTimers.delete(scrolledElement);
    }, 500);
    this.indicatorScrollTimers.set(scrolledElement, hideTimer);
  };
  clearIndicatorScrollerState(scrolledElement) {
    const pendingTimer = this.indicatorScrollTimers.get(scrolledElement);
    if (pendingTimer !== undefined) {
      window.clearTimeout(pendingTimer);
    }
    this.indicatorScrollTimers.delete(scrolledElement);
    scrolledElement.classList.remove("scrolling");
  }
  handleMarketLogoError = logoEvent => {
    const logoImage = logoEvent.target instanceof HTMLImageElement && logoEvent.target.matches("[data-market-logo]") ? logoEvent.target : null;
    if (!logoImage) {
      return;
    }
    const assetCode = String(logoImage.dataset.marketLogoAsset || "").trim().toUpperCase();
    if (assetCode && logoImage.dataset.marketLogoStage === "binance") {
      logoImage.dataset.marketLogoStage = "hyperliquid";
      logoImage.src = renderAssetLogoImage(assetCode);
      return;
    }
    logoImage.hidden = true;
    logoImage.closest("[data-market-logo-shell]")?.classList.add("fallback");
  };
  handleViewportLeave = () => {
    this.crosshairFrame.cancel();
    this.hideCrosshairTimeLabel();
    this.hideCrosshairPriceLabel();
    this.hoveredOhlcSourceTime = null;
    this.renderLatestOhlc();
    this.updateMainIndicatorLegends();
    this.updateIndicatorLegends();
  };
  handleOutsidePointerDown = pointerEvent => {
    if (this.periodOverflow && !this.periodOverflow.hidden && pointerEvent.target instanceof Node && !this.periodOverflow.contains(pointerEvent.target) && !this.periodMoreButton.contains(pointerEvent.target)) {
      this.setPeriodOverflowOpen(false);
    }
    if (!this.chartSettingsBackdrop.hidden && pointerEvent.target === this.chartSettingsBackdrop) {
      this.setChartSettingsOpen(false);
      return;
    }
    if (!this.layoutPicker.hidden && pointerEvent.target instanceof Node && !this.layoutPicker.contains(pointerEvent.target) && !this.layoutPickerAnchor?.contains(pointerEvent.target)) {
      this.setLayoutPickerOpen(false);
    }
    if (!this.indicatorEditor.hidden && pointerEvent.target === this.indicatorEditor) {
      this.setIndicatorEditorOpen(false);
      return;
    }
    if (this.openIndicatorWidthMenuKey && pointerEvent.target instanceof Element && !pointerEvent.target.closest("[data-market-indicator-width-select]")) {
      this.setIndicatorWidthMenuOpen(null);
    }
    if (!this.picker.hidden && pointerEvent.target instanceof Node && !this.picker.parentElement?.contains(pointerEvent.target)) {
      this.setPickerOpen(false);
    }
    if (!this.periodUnitMenu.hidden && pointerEvent.target instanceof Node && !this.periodUnitPicker.contains(pointerEvent.target)) {
      this.setPeriodUnitMenuOpen(false);
    }
    if (!this.periodEditor.hidden && pointerEvent.target instanceof Node && !this.periodEditor.contains(pointerEvent.target) && !this.host.querySelector("[data-market-action=\"toggle-period-editor\"]")?.contains(pointerEvent.target)) {
      this.setPeriodEditorOpen(false);
    }
    if (!this.primaryPeriodMenu.hidden && pointerEvent.target instanceof Node && !this.primaryPeriodMenu.contains(pointerEvent.target) && !this.host.querySelector("[data-market-action=\"toggle-period-editor\"]")?.contains(pointerEvent.target)) {
      this.setPrimaryPeriodMenuOpen(false);
    }
  };
  handleKeyDown = keyEvent => {
    if (keyEvent.key === "Escape" && this.periodOverflow && !this.periodOverflow.hidden) {
      keyEvent.preventDefault();
      this.setPeriodOverflowOpen(false);
      this.periodMoreButton.focus();
      return;
    }
    if (keyEvent.key === "Escape" && !this.chartSettingsBackdrop.hidden) {
      const anchor = this.chartSettingsAnchor;
      this.setChartSettingsOpen(false);
      (anchor?.isConnected ? anchor : this.host.querySelector("[data-market-action=\"open-chart-settings\"]"))?.focus();
      return;
    }
    if (keyEvent.key === "Escape" && !this.layoutPicker.hidden) {
      const anchor = this.layoutPickerAnchor;
      this.setLayoutPickerOpen(false);
      (anchor?.isConnected ? anchor : this.host.querySelector("[data-market-action=\"open-split-layouts\"]"))?.focus();
      return;
    }
    if (keyEvent.key === "Escape" && this.openIndicatorWidthMenuKey) {
      const menuKey = this.openIndicatorWidthMenuKey;
      this.setIndicatorWidthMenuOpen(null);
      this.indicatorDetail.querySelector(`[data-market-indicator-width-menu="${menuKey}"] .trading-market-indicator-width-trigger`)?.focus();
      return;
    }
    if (keyEvent.key === "Escape" && !this.indicatorEditor.hidden) {
      this.setIndicatorEditorOpen(false);
      this.host.querySelector("[data-market-action=\"toggle-indicator-editor\"]")?.focus();
      return;
    }
    if (keyEvent.key === "Escape" && !this.periodUnitMenu.hidden) {
      this.setPeriodUnitMenuOpen(false);
      this.host.querySelector("[data-market-action=\"toggle-period-unit\"]")?.focus();
      return;
    }
    if (keyEvent.key === "Escape" && !this.periodEditor.hidden) {
      this.setPeriodEditorOpen(false);
      this.host.querySelector("[data-market-action=\"toggle-period-editor\"]")?.focus();
      return;
    }
    if (keyEvent.key === "Escape" && !this.primaryPeriodMenu.hidden) {
      this.setPrimaryPeriodMenuOpen(false);
      this.host.querySelector("[data-market-action=\"toggle-period-editor\"]")?.focus();
      return;
    }
    if (keyEvent.key === "Escape" && !this.picker.hidden) {
      this.setPickerOpen(false);
      this.host.querySelector("[data-market-action=\"toggle-symbols\"]")?.focus();
    }
  };
  handlePeriodPointerDown = pointerEvent => {
    if (pointerEvent.button !== 0 || this.draggedPeriodPointerId !== null) {
      return;
    }
    const periodItem = pointerEvent.target instanceof Element ? pointerEvent.target.closest("[data-market-period-item]") : null;
    const resolution = periodItem?.dataset.marketPeriodResolution;
    if (!periodItem || !resolution || this.periodEditor.hidden || pointerEvent.target instanceof Element && pointerEvent.target.closest("button")) {
      return;
    }
    this.draggedPeriodResolution = resolution;
    this.draggedPeriodItem = periodItem;
    this.draggedPeriodPointerId = pointerEvent.pointerId;
    const itemRect = periodItem.getBoundingClientRect();
    this.draggedPeriodPointerOffset = {
      x: pointerEvent.clientX - itemRect.left,
      y: pointerEvent.clientY - itemRect.top
    };
    this.draggedPeriodGhost = this.createPeriodDragGhost(periodItem, itemRect);
    this.positionPeriodDragGhost(pointerEvent.clientX, pointerEvent.clientY);
    periodItem.classList.add("dragging");
    periodItem.setPointerCapture?.(pointerEvent.pointerId);
    pointerEvent.preventDefault();
  };
  handlePeriodPointerMove = pointerEvent => {
    if (pointerEvent.pointerId !== this.draggedPeriodPointerId || !this.draggedPeriodResolution || !this.draggedPeriodItem) {
      return;
    }
    this.positionPeriodDragGhost(pointerEvent.clientX, pointerEvent.clientY);
    const hovered = document.elementFromPoint(pointerEvent.clientX, pointerEvent.clientY);
    const hoveredItem = hovered instanceof Element ? hovered.closest("[data-market-period-item]") : null;
    if (!hoveredItem || hoveredItem === this.draggedPeriodItem || !this.periodItems.contains(hoveredItem)) {
      return;
    }
    pointerEvent.preventDefault();
    this.periodItems.querySelectorAll(".drag-over").forEach(overElement => {
      overElement.classList.remove("drag-over");
    });
    hoveredItem.classList.add("drag-over");
    const r = hoveredItem.getBoundingClientRect();
    const o = e.clientY >= r.top && e.clientY <= r.bottom ? e.clientX >= r.left + r.width / 2 : e.clientY >= r.top + r.height / 2;
    const s = new Map(Array.from(this.periodItems.querySelectorAll("[data-market-period-item]")).map(c => [c, c.getBoundingClientRect()]));
    this.periodItems.insertBefore(this.draggedPeriodItem, o ? i.nextElementSibling : i);
    this.animatePeriodItemReorder(s);
  };
  handlePeriodPointerUp = e => {
    if (e.pointerId === this.draggedPeriodPointerId) {
      this.finishPeriodPointerDrag(true);
    }
  };
  handlePeriodPointerCancel = e => {
    if (e.pointerId === this.draggedPeriodPointerId) {
      this.finishPeriodPointerDrag(false);
    }
  };
  handleChartWheel = e => {
    this.queueVisiblePriceScaleUpdate();
    this.trackVolumeProfileThroughWheelScale();
  };
  handlePeriodScrollPointerDown = e => {
    if (e.pointerType === "mouse" && e.button === 0 && !(this.periodTimes.scrollWidth <= this.periodTimes.clientWidth + 1)) {
      this.periodScrollPointerId = e.pointerId;
      this.periodScrollStartX = e.clientX;
      this.periodScrollStartLeft = this.periodTimes.scrollLeft;
      this.periodScrollDragging = false;
    }
  };
  handlePeriodScrollPointerMove = e => {
    if (e.pointerId !== this.periodScrollPointerId) {
      return;
    }
    const n = e.clientX - this.periodScrollStartX;
    if (!!this.periodScrollDragging || !(Math.abs(n) < 4)) {
      if (!this.periodScrollDragging) {
        this.periodScrollDragging = true;
        this.periodTimes.classList.add("dragging");
        this.periodTimes.setPointerCapture?.(e.pointerId);
      }
      e.preventDefault();
      this.periodTimes.scrollLeft = this.periodScrollStartLeft - n;
    }
  };
  finishPeriodScroll(pointerEvent, wasDragging) {
    if (pointerEvent.pointerId === this.periodScrollPointerId) {
      if (this.periodTimes.hasPointerCapture?.(pointerEvent.pointerId)) {
        this.periodTimes.releasePointerCapture(pointerEvent.pointerId);
      }
      this.periodTimes.classList.remove("dragging");
      this.periodScrollPointerId = null;
      this.periodScrollDragging = false;
      if (wasDragging) {
        this.periodScrollSuppressClick = true;
        window.setTimeout(() => {
          this.periodScrollSuppressClick = false;
        }, 0);
      }
    }
  }
  handlePeriodScrollPointerUp = pointerEvent => {
    this.finishPeriodScroll(pointerEvent, this.periodScrollDragging);
  };
  handlePeriodScrollPointerCancel = pointerEvent => {
    this.finishPeriodScroll(pointerEvent, false);
  };
  handlePeriodScrollWheel = wheelEvent => {
    const maxScroll = this.periodTimes.scrollWidth - this.periodTimes.clientWidth;
    if (maxScroll <= 1) {
      return;
    }
    const delta = Math.abs(wheelEvent.deltaX) > Math.abs(wheelEvent.deltaY) ? wheelEvent.deltaX : wheelEvent.deltaY;
    const unitScale = wheelEvent.deltaMode === WheelEvent.DOM_DELTA_LINE ? 16 : wheelEvent.deltaMode === WheelEvent.DOM_DELTA_PAGE ? this.periodTimes.clientWidth : 1;
    const nextScroll = Math.min(maxScroll, Math.max(0, this.periodTimes.scrollLeft + delta * unitScale));
    if (nextScroll !== this.periodTimes.scrollLeft) {
      wheelEvent.preventDefault();
      this.periodTimes.scrollLeft = nextScroll;
    }
  };
  handlePeriodScrollFocusIn = focusEvent => {
    const interval = (focusEvent.target instanceof HTMLElement ? focusEvent.target.closest("[data-market-interval]") : null)?.dataset.marketInterval;
    if (interval) {
      this.revealPeriodButton(interval);
    }
  };
  revealPeriodButton(resolution, scrollBehavior = "smooth") {
    if (this.periodRevealAnimationFrame !== null) {
      window.cancelAnimationFrame(this.periodRevealAnimationFrame);
    }
    this.periodRevealAnimationFrame = window.requestAnimationFrame(() => {
      this.periodRevealAnimationFrame = null;
      if (this.disposed) {
        return;
      }
      const periodButton = this.periodTimes.querySelector(`[data-market-interval="${CSS.escape(resolution)}"]`);
      if (!periodButton || periodButton.hidden) {
        return;
      }
      const scrollerRect = this.periodTimes.getBoundingClientRect();
      const buttonRect = periodButton.getBoundingClientRect();
      const edgePadding = 4;
      let nextScroll = this.periodTimes.scrollLeft;
      if (buttonRect.left < scrollerRect.left + edgePadding) {
        nextScroll += buttonRect.left - scrollerRect.left - edgePadding;
      } else if (buttonRect.right > scrollerRect.right - edgePadding) {
        nextScroll += buttonRect.right - scrollerRect.right + edgePadding;
      } else {
        return;
      }
      const reduceMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
      this.periodTimes.scrollTo({
        left: Math.max(0, nextScroll),
        behavior: reduceMotion ? "auto" : scrollBehavior
      });
    });
  }
  updateIntervalPressedButtons(activeResolution) {
    this.host.querySelectorAll("[data-market-interval]").forEach(periodButton => {
      const isActive = periodButton.dataset.marketInterval === activeResolution;
      periodButton.classList.toggle("active", isActive);
      periodButton.setAttribute("aria-pressed", String(isActive));
    });
    this.syncPeriodOverflow();
    this.revealPeriodButton(activeResolution);
  }
  loadTradingPeriods() {
    return loadStoredTimeframeList(window.localStorage);
  }
  /**
   * Load persisted indicator settings, migrating forward through the stored
   * schema versions (v1–v3 get color/migration fixups and are rewritten as
   * the current v4 document).
   */
  loadIndicatorSettings() {
    try {
      const currentRaw = window.localStorage.getItem(INDICATOR_SETTINGS_KEY);
      const v3Raw = currentRaw ? null : window.localStorage.getItem(INDICATOR_SETTINGS_LEGACY_V3_KEY);
      const v2Raw = currentRaw || v3Raw ? null : window.localStorage.getItem(INDICATOR_SETTINGS_LEGACY_V2_KEY);
      const v1Raw = currentRaw || v3Raw || v2Raw ? null : window.localStorage.getItem(INDICATOR_SETTINGS_LEGACY_V1_KEY);
      const normalized = normalizeStoredIndicatorSettings(currentRaw || v3Raw || v2Raw || v1Raw ? JSON.parse(currentRaw || v3Raw || v2Raw || v1Raw || "null") : null);
      if (!currentRaw && (v3Raw || v2Raw || v1Raw)) {
        const volumeMigrated = v1Raw ? migrateVolumeMaLineWidth(normalized) : normalized;
        const colorMigrated = v2Raw || v1Raw ? migrateBullishColorValue(volumeMigrated) : volumeMigrated;
        const fullyMigrated = migrateVpvrParameterDefaults(colorMigrated);
        try {
          window.localStorage.setItem(INDICATOR_SETTINGS_KEY, JSON.stringify(fullyMigrated));
        } catch {}
        return fullyMigrated;
      }
      return normalized;
    } catch {
      return createDefaultIndicatorSettings();
    }
  }
  persistIndicatorSettings() {
    try {
      window.localStorage.setItem(INDICATOR_SETTINGS_KEY, JSON.stringify(this.indicatorSettings));
    } catch {}
  }
  sharedChartSettings() {
    return {
      ...flattenObjectToDottedMap(this.indicatorSettings, "indicator"),
      ...flattenObjectToDottedMap(this.chartSettings, "chart")
    };
  }
  applySharedChartSettings(sharedEntries) {
    if (this.disposed) {
      return;
    }
    sharedEntries = Object.fromEntries(Object.entries(sharedEntries).map(([dottedKey, value]) => [dottedKey, value === null ? resolveIndicatorSeriesColor(dottedKey, isDarkThemeActive()) : value]));
    const previousIndicators = this.indicatorSettings;
    const nextIndicators = normalizeStoredIndicatorSettings(translateStructureWithDictionary(createDefaultIndicatorSettings(), sharedEntries, "indicator"));
    const nextChartSettings = normalizeChartSettings(translateStructureWithDictionary(cloneChartSettings(DEFAULT_CHART_SETTINGS), sharedEntries, "chart"));
    const indicatorsChanged = JSON.stringify(previousIndicators) !== JSON.stringify(nextIndicators);
    const chartSettingsChanged = JSON.stringify(this.chartSettings) !== JSON.stringify(nextChartSettings);
    if (!indicatorsChanged && !chartSettingsChanged) {
      return;
    }
    const previousFlatIndicators = flattenObjectToDottedMap(previousIndicators, "indicator");
    const draftFlatIndicators = flattenObjectToDottedMap(this.draftIndicatorSettings, "indicator");
    const draftOverrides = Object.fromEntries(Object.entries(draftFlatIndicators).filter(([dottedKey, value]) => value !== previousFlatIndicators[dottedKey]));
    this.indicatorSettings = nextIndicators;
    this.draftIndicatorSettings = normalizeStoredIndicatorSettings(translateStructureWithDictionary(nextIndicators, draftOverrides, "indicator"));
    const chartStyleChanged = this.chartSettings.chartStyle !== nextChartSettings.chartStyle;
    this.chartSettings = nextChartSettings;
    try {
      window.localStorage.setItem(INDICATOR_SETTINGS_KEY, JSON.stringify(this.indicatorSettings));
      persistChartSettings(window.localStorage, this.chartSettings);
    } catch {}
    if (indicatorsChanged) {
      this.syncActiveIndicatorsFromSettings();
      this.updateMainIndicatorButtons();
      this.updateIndicatorButtons();
      this.applyMainIndicatorSeriesOptions();
      this.rebuildIndicatorPanes();
      this.invalidateVolumeProfileSnapshot();
      this.splitPanes.forEach(pane => pane.updateIndicatorSettings(this.indicatorSettings));
    }
    if (chartSettingsChanged) {
      if (chartStyleChanged) {
        this.rebuildPrimarySeries();
      }
      this.chartNavigation?.setAutoScale(this.chartSettings.autoScale);
      this.applyChartTheme();
      this.applyKlineAnnotationVisibility();
      this.applyDrawingToolsSetting();
      this.applyOrderDisplaySettings();
      this.refreshChartSettingsDialog();
      this.updateCountdown();
    }
    this.updateChartData({
      preserveViewport: true
    });
  }
  loadFavoriteStorage() {
    try {
      return loadFavoriteSymbolsAndRecords(window.localStorage);
    } catch {
      return {
        symbols: [],
        records: [],
        migratedFromLegacy: false
      };
    }
  }
  saveFavoriteSymbols() {
    try {
      persistFavoriteSymbolsAndRecords(window.localStorage, {
        symbols: [...this.favoriteSymbols],
        records: [...this.favoriteMarketRecords.values()]
      }, {
        removeLegacy: this.favoriteStorageMigratedFromLegacy
      });
      this.favoriteStorageMigratedFromLegacy = false;
    } catch {}
  }
  isMarketFavorite(market) {
    return this.favoriteSymbols.has(market.id) || market.provider === "binance" && this.favoriteSymbols.has(market.symbol);
  }
  syncWatchlistHost() {
    this.watchlistPanel.attach();
    this.syncWatchlistPicker();
    if (this.watchlistQuoteTimer === null && this.visibleWatchlistRecords().some(record => record.provider !== "binance")) {
      this.syncWatchlistChanges();
    }
  }
  collapseWatchlist() {
    this.watchlistPanel.setExpanded(false);
  }
  resolveWatchlistMarket(market) {
    return [this.markets.find(entry => entry.id === market.id), this.favoriteTickerMarketsById.get(market.id), this.watchlistMarketsById.get(market.id)].reduce((best, candidate) => candidate ? preferReadyQuote(best, candidate) : best, createEmptyMarketQuote(market));
  }
  visibleWatchlistRecords() {
    if (this.watchlist.expanded) {
      return this.watchlist.activeGroup.markets.filter(toBoolean);
    } else {
      return [];
    }
  }
  quoteMarketRecords() {
    return [...new Map([...this.favoriteMarketRecords.values(), ...this.visibleWatchlistRecords()].map(market => [market.id, market])).values()];
  }
  syncWatchlistPicker() {
    const headingElement = this.picker.querySelector("[data-market-watchlist-heading]");
    if (headingElement) {
      headingElement.textContent = this.watchlist.activeGroup.name;
      headingElement.title = this.watchlist.activeGroup.name;
    }
    this.marketList.querySelectorAll("[data-market-action=\"watchlist-membership\"]").forEach(checkbox => {
      checkbox.checked = this.watchlist.has(checkbox.dataset.marketId || "");
      checkbox.disabled = this.watchlist.fixedGroup;
      checkbox.setAttribute("aria-label", `${this.watchlist.activeGroup.name} ${checkbox.dataset.marketName || ""}`);
    });
  }
  syncWatchlistChanges() {
    this.syncWatchlistPicker();
    this.syncFavoriteTickerStreams();
    if (this.watchlistQuoteTimer !== null) {
      window.clearInterval(this.watchlistQuoteTimer);
    }
    if (this.favoriteQuoteTimer !== null) {
      window.clearInterval(this.favoriteQuoteTimer);
    }
    this.watchlistQuoteTimer = null;
    this.favoriteQuoteTimer = null;
    const refreshFavoriteQuotes = () => {
      this.refreshFavoritePublicQuotes().catch(() => {});
    };
    const hasPublic = [...this.favoriteMarketRecords.values()].some(record => PUBLIC_MARKET_PROVIDERS.has(record.provider));
    if (this.visibleWatchlistRecords().some(record => record.provider !== "binance") || hasPublic) {
      refreshFavoriteQuotes();
      this.watchlistQuoteTimer = window.setInterval(refreshFavoriteQuotes, WATCHLIST_QUOTE_POLL_INTERVAL_MS);
    }
    if (hasPublic) {
      this.favoriteQuoteTimer = window.setInterval(() => this.refreshFavoritePublicQuotes(true).catch(() => {}), FAVORITE_QUOTE_REPAINT_INTERVAL_MS);
    }
  }
  favoriteTickerMarkets() {
    const marketsById = new Map(this.markets.map(market => [market.id, market]));
    return [...this.favoriteMarketRecords.values()].filter(toBoolean).filter(record => this.favoriteSymbols.has(record.id)).map(record => marketsById.get(record.id) || this.publicFavoriteMarkets.get(record.id) || this.favoriteTickerMarketsById.get(record.id) || createEmptyMarketQuote(record)).slice(0, MAX_FAVORITE_TICKERS);
  }
  commitFavoriteTickerOrder(orderedIds) {
    this.indexFavorites.reorder(orderedIds);
    const orderedRecords = pickInventoryMarketsByIds([...this.favoriteMarketRecords.values()], orderedIds);
    this.favoriteMarketRecords = new Map(orderedRecords.map(record => [record.id, record]));
    this.favoriteTickerMarketsById = new Map(orderedIds.flatMap(id => {
      const market = this.favoriteTickerMarketsById.get(id);
      if (market) {
        return [[id, market]];
      } else {
        return [];
      }
    }));
    this.saveFavoriteSymbols();
  }
  revealSelectedFavoriteTicker() {
    const selectedTicker = this.favoriteTickerBar.querySelector(".trading-market-favorite-ticker.selected");
    const barWidth = this.favoriteTickerBar.clientWidth;
    if (!selectedTicker || barWidth <= 0) {
      return;
    }
    const scrollLeft = this.favoriteTickerBar.scrollLeft;
    const visibleRight = scrollLeft + barWidth;
    const tickerLeft = selectedTicker.offsetLeft;
    const tickerRight = tickerLeft + selectedTicker.offsetWidth;
    if (tickerLeft < scrollLeft) {
      this.favoriteTickerBar.scrollLeft = tickerLeft;
    } else if (tickerRight > visibleRight) {
      this.favoriteTickerBar.scrollLeft = Math.max(0, tickerRight - barWidth);
    }
  }
  favoritePriceFlash = new MarketRowPool();
  pickerPriceFlash = new MarketRowPool();
  paintFavoritePrices() {
    this.favoriteTickerBar.querySelectorAll("[data-market-favorite-sort-item]").forEach(tickerElement => {
      const market = this.favoriteTickerMarketsById.get(tickerElement.dataset.marketId || "");
      const priceElement = tickerElement.querySelector("[data-market-favorite-price]");
      if (market && priceElement) {
        this.favoritePriceFlash.paint(priceElement, market.id, market.quoteAvailable ? formatMarketPrice(market.markPrice) : "--");
      }
      const indexEntry = this.indexFavorites.get(tickerElement.dataset.marketId || "");
      if (indexEntry && priceElement) {
        this.favoritePriceFlash.paint(priceElement, indexEntry.id, formatLargeMarketValue(indexEntry));
      }
    });
    this.favoritePriceFlash.retain([...this.favoriteTickerMarketsById.keys(), ...this.indexFavorites.values().map(indexEntry => indexEntry.id)]);
  }
  renderFavoriteTickerBar() {
    this.watchlistPanel.paintQuotes();
    this.favoriteTickerSortController.cancel();
    const favoriteMarkets = this.favoriteTickerMarkets();
    this.favoriteTickerMarketsById = new Map(favoriteMarkets.map(market => [market.id, market]));
    const sortedTickers = this.indexFavorites.sort([...favoriteMarkets, ...this.indexFavorites.values().map(indexEntry => ({
      id: indexEntry.id,
      displaySymbol: formatDisplayValue(indexEntry),
      tag: localizeText("指数", "Index"),
      markPrice: indexEntry.value ?? 0,
      changePercent: indexEntry.changePercent ?? NaN,
      quoteAvailable: indexEntry.value !== null
    }))]);
    this.syncTitlebarFavoriteTickerHost();
    this.favoriteTickerBar.hidden = false;
    this.favoriteTickerBar.innerHTML = `${sortedTickers.map((ticker, position) => {
      const isSelected = ticker.id === this.selectedMarketId;
      const priceText = ticker.quoteAvailable ? formatMarketPrice(ticker.markPrice) : "--";
      const changeText = ticker.quoteAvailable && Number.isFinite(ticker.changePercent) ? `${ticker.changePercent.toFixed(2)}%` : "--";
      const changeDirection = ticker.quoteAvailable ? ticker.changePercent >= 0 ? "positive" : "negative" : "";
      const displayLabel = `${ticker.displaySymbol} ${ticker.tag}`;
      return `
        <button
          type="button"
          class="trading-market-favorite-ticker${isSelected ? " selected" : ""}"
          data-market-action="favorite-symbol"
          data-market-id="${escapeHtmlAndBackticks(ticker.id)}"
          data-market-favorite-sort-item
          data-quote-state="${ticker.quoteAvailable ? "live" : "loading"}"
          aria-current="${isSelected}"
          aria-busy="${!ticker.quoteAvailable}"
          aria-posinset="${position + 1}"
          aria-setsize="${sortedTickers.length}"
          aria-roledescription="可拖动交易对"
          aria-label="切换至 ${escapeHtmlAndBackticks(displayLabel)}，价格 ${escapeHtmlAndBackticks(priceText)}，24小时涨幅 ${escapeHtmlAndBackticks(changeText)}；拖动调整顺序，Alt+左右键可移动"
          title="${escapeHtmlAndBackticks(displayLabel)}（拖动调整顺序）"
        >
          <strong>${escapeHtmlEntities(displayLabel)}</strong>
          <span><b data-market-favorite-price>${escapeHtmlEntities(priceText)}</b><em class="${changeDirection}" data-market-favorite-change>${escapeHtmlEntities(changeText)}</em></span>
          <span
            class="trading-market-favorite-remove"
            data-market-action="remove-favorite"
            data-market-id="${escapeHtmlAndBackticks(ticker.id)}"
            data-market-favorite-sort-ignore
            role="button"
            tabindex="0"
            aria-label="取消收藏 ${escapeHtmlAndBackticks(displayLabel)}"
            title="取消收藏"
          ><svg viewBox="0 0 16 16" aria-hidden="true" focusable="false"><path d="m5 5 6 6M11 5l-6 6" /></svg></span>
        </button>
      `;
    }).join("")}
      <button
        type="button"
        class="trading-market-favorite-add"
        data-market-action="add-favorite"
        aria-label="添加收藏交易对"
        aria-haspopup="dialog"
        aria-expanded="false"
        title="添加收藏交易对"
      >
        <svg viewBox="0 0 20 20" aria-hidden="true" focusable="false"><path d="M10 4v12M4 10h12" /></svg>
      </button>
      <span class="trading-market-favorite-sort-status" data-market-favorite-sort-status aria-live="polite"></span>`;
    this.paintFavoritePrices();
    this.favoriteTickerBar.querySelector("[data-market-action=\"add-favorite\"]")?.setAttribute("aria-expanded", String(!this.picker.hidden));
    this.revealSelectedFavoriteTicker();
    window.requestAnimationFrame(() => this.revealSelectedFavoriteTicker());
  }
  scheduleFavoriteTickerPaint() {
    if (this.favoriteTickerPaintFrame === null) {
      const paint = () => {
        this.favoriteTickerPaintFrame = null;
        this.paintFavoritePrices();
        this.favoriteTickerBar.querySelectorAll("[data-market-id]").forEach(tickerButton => {
          const market = this.favoriteTickerMarketsById.get(String(tickerButton.dataset.marketId || ""));
          if (!market) {
            return;
          }
          const changeElement = tickerButton.querySelector("[data-market-favorite-change]");
          if (changeElement) {
            changeElement.textContent = market.quoteAvailable ? `${market.changePercent.toFixed(2)}%` : "--";
            changeElement.classList.toggle("positive", market.quoteAvailable && market.changePercent >= 0);
            changeElement.classList.toggle("negative", market.quoteAvailable && market.changePercent < 0);
          }
          const priceText = market.quoteAvailable ? formatMarketPrice(market.markPrice) : "--";
          const changeText = market.quoteAvailable ? `${market.changePercent.toFixed(2)}%` : "--";
          tickerButton.dataset.quoteState = market.quoteAvailable ? "live" : "loading";
          tickerButton.setAttribute("aria-busy", String(!market.quoteAvailable));
          tickerButton.setAttribute("aria-label", `切换至 ${market.displaySymbol} ${market.tag}，价格 ${priceText}，24小时涨幅 ${changeText}；拖动调整顺序，Alt+左右键可移动`);
        });
        if (!this.picker.hidden) {
          this.paintVisibleMarketQuotes(this.marketList, new Set(this.favoriteMarketRecords.keys()));
        }
        this.watchlistPanel.paintQuotes();
      };
      // rAF 在窗口隐藏/被遮挡时会被浏览器暂停，价格会一直冻结到用户点击窗口；
      // 隐藏时退回 setTimeout，保证收藏栏持续刷新。
      if (document.hidden) {
        this.favoriteTickerPaintFrameIsTimeout = true;
        this.favoriteTickerPaintFrame = window.setTimeout(paint, FAVORITE_QUOTE_REPAINT_INTERVAL_MS);
      } else {
        this.favoriteTickerPaintFrameIsTimeout = false;
        this.favoriteTickerPaintFrame = window.requestAnimationFrame(paint);
      }
    }
  }
  paintVisibleMarketQuotes(listElement = this.marketList, onlyIds = null) {
    listElement.querySelectorAll("[data-market-action=\"symbol\"][data-market-id]").forEach(rowButton => {
      const id = String(rowButton.dataset.marketId || "");
      if (onlyIds && !onlyIds.has(id)) {
        return;
      }
      const market = this.renderedMarkets.get(id);
      const row = rowButton.closest(".trading-market-row");
      if (!market || !row) {
        return;
      }
      const priceEl = row.querySelector("[data-market-row-price]");
      const changeEl = row.querySelector("[data-market-row-change]");
      if (priceEl) {
        this.pickerPriceFlash.paint(priceEl, market.id, market.quoteAvailable ? formatMarketPrice(market.markPrice) : "--");
      }
      if (changeEl) {
        changeEl.textContent = market.quoteAvailable ? `${market.changePercent >= 0 ? "+" : ""}${market.changePercent.toFixed(2)}%` : "--";
        changeEl.classList.toggle("positive", market.quoteAvailable && market.changePercent >= 0);
        changeEl.classList.toggle("negative", market.quoteAvailable && market.changePercent < 0);
      }
    });
  }
  async refreshFavoriteTickerFallback(generation) {
    if (this.disposed || generation !== this.favoriteTickerGeneration || this.favoriteTickerFallbackPending) {
      return;
    }
    const now = Date.now();
    const quietMarkets = [...new Map([...this.favoriteTickerMarketsById, ...this.watchlistMarketsById]).values()].filter(candidate => candidate.provider === "binance" && now - (this.favoriteTickerSocketUpdatesByMarketId.get(candidate.id) || 0) >= SOCKET_QUIET_THRESHOLD_MS && readRateLimitCooldownMs(now, candidate.marketType === "spot" ? "spot" : "futures") === 0);
    if (!quietMarkets.length) {
      return;
    }
    const startIndex = this.favoriteTickerFallbackCursor % quietMarkets.length;
    const batch = Array.from({
      length: Math.min(FALLBACK_BATCH_SIZE, quietMarkets.length)
    }, (slot, offset) => quietMarkets[(startIndex + offset) % quietMarkets.length]);
    this.favoriteTickerFallbackCursor = (startIndex + batch.length) % quietMarkets.length;
    this.favoriteTickerFallbackPending = true;
    const aborter = new AbortController();
    this.favoriteTickerFallbackAbortController = aborter;
    const abortTimer = window.setTimeout(() => aborter.abort(), FALLBACK_REQUEST_TIMEOUT_MS);
    try {
      let didUpdate = false;
      for (const market of batch) {
        const marketKind = market.marketType === "spot" ? "spot" : "futures";
        if (aborter.signal.aborted) {
          break;
        }
        if (readRateLimitCooldownMs(Date.now(), marketKind) > 0) {
          continue;
        }
        let quote;
        const receivedAt = Date.now();
        try {
          quote = await requestMarketDataForType(market.marketType === "spot" ? "spot" : "perpetual", "/fapi/v1/ticker/24hr", "/api/v3/ticker/24hr", {
            symbol: market.symbol
          }, aborter.signal);
        } catch {
          if (aborter.signal.aborted) {
            break;
          }
          continue;
        }
        if (this.disposed || generation !== this.favoriteTickerGeneration) {
          return;
        }
        const liveMarket = this.favoriteTickerMarketsById.get(market.id) || this.watchlistMarketsById.get(market.id);
        if (!liveMarket || liveMarket.provider !== "binance" || liveMarket.symbol !== market.symbol) {
          continue;
        }
        const merged = mergeQuoteIntoKlineState(liveMarket, {
          lastPrice: quote.lastPrice,
          openPrice: quote.openPrice,
          changePercent: quote.priceChangePercent
        }, this.favoriteTickerOpenPricesById.get(liveMarket.id));
        if (merged.updated) {
          if (merged.openPrice !== null) {
            this.favoriteTickerOpenPricesById.set(liveMarket.id, merged.openPrice);
          }
          this.recordLatestLivePrice(liveMarket.id, liveMarket.markPrice, receivedAt);
          if (liveMarket.id === this.selectedMarketId && this.reconcileCurrentLivePrice()) {
            this.scheduleLiveChartPaint();
            this.scheduleCurrentMarketCandlePersistence();
          }
          didUpdate = true;
        }
      }
      if (didUpdate) {
        this.scheduleFavoriteTickerPaint();
      }
    } finally {
      window.clearTimeout(abortTimer);
      if (this.favoriteTickerFallbackAbortController === aborter) {
        this.favoriteTickerFallbackAbortController = null;
      }
      if (generation === this.favoriteTickerGeneration) {
        this.favoriteTickerFallbackPending = false;
      }
    }
  }
  closeFavoriteTickerStreams() {
    if (this.favoriteTickerReconnectTimer !== null) {
      window.clearTimeout(this.favoriteTickerReconnectTimer);
      this.favoriteTickerReconnectTimer = null;
    }
    if (this.favoriteTickerFallbackTimer !== null) {
      window.clearInterval(this.favoriteTickerFallbackTimer);
      this.favoriteTickerFallbackTimer = null;
    }
    this.favoriteTickerFallbackAbortController?.abort();
    this.favoriteTickerFallbackAbortController = null;
    this.favoriteTickerStreamSubscriptionIds.forEach(unsubscribeBinanceStreamById);
    this.favoriteTickerStreamSubscriptionIds = [];
    this.favoriteTickerFallbackPending = false;
  }
  syncFavoriteTickerStreams() {
    const generation = ++this.favoriteTickerGeneration;
    this.closeFavoriteTickerStreams();
    this.favoriteTickerSocketUpdatesByMarketId.clear();
    const tickerGroups = new Map();
    const marketsById = new Map(this.favoriteTickerMarketsById);
    this.watchlistMarketsById = new Map(this.visibleWatchlistRecords().map(record => [record.id, this.resolveWatchlistMarket(record)]));
    this.watchlistMarketsById.forEach((watchlistMarket, marketId) => {
      const favoriteMarket = marketsById.get(marketId);
      if (favoriteMarket) {
        this.watchlistMarketsById.set(marketId, favoriteMarket);
      } else {
        marketsById.set(marketId, watchlistMarket);
      }
    });
    this.splitPanes.forEach((pane, paneIndex) => {
      const selection = this.splitPaneSelections.get(paneIndex + 1);
      if (selection) {
        if (selection.market.provider === "binance" && !marketsById.has(selection.marketId)) {
          marketsById.set(selection.marketId, {
            ...selection.market,
            volume24h: 0
          });
        }
      }
    });
    [...marketsById.values()].filter(market => market.provider === "binance" && market.id !== this.selectedMarketId).forEach(market => {
      const marketKind = market.marketType === "spot" ? "spot" : "perpetual";
      const group = tickerGroups.get(marketKind) || [];
      group.push(market);
      tickerGroups.set(marketKind, group);
    });
    if (tickerGroups.size) {
      this.favoriteTickerFallbackTimer = window.setInterval(() => {
        this.refreshFavoriteTickerFallback(generation);
      }, FAVORITE_FALLBACK_POLL_INTERVAL_MS);
      tickerGroups.forEach((marketList, marketType) => {
        this.connectFavoriteTickerGroup(marketList, marketType, generation);
      });
    }
  }
  async connectFavoriteTickerGroup(markets, marketType, generation) {
    const marketBySymbol = new Map(markets.map(market => [market.symbol, market]));
    let subscription;
    try {
      subscription = await wq(marketType, buildBinanceTickerStreamNames(marketBySymbol.keys()), event => {
        if (this.disposed || generation !== this.favoriteTickerGeneration || event?.type !== "data") {
          return;
        }
        const payload = event.data;
        if (payload?.e !== "24hrTicker" || !payload.s) {
          return;
        }
        const market = marketBySymbol.get(payload.s.toUpperCase());
        if (!market) {
          return;
        }
        const merged = mergeQuoteIntoKlineState(market, {
          lastPrice: payload.c,
          openPrice: payload.o,
          changePercent: payload.P
        }, this.favoriteTickerOpenPricesById.get(market.id));
        if (merged.updated) {
          if (merged.openPrice !== null) {
            this.favoriteTickerOpenPricesById.set(market.id, merged.openPrice);
          }
          this.recordLatestLivePrice(market.id, market.markPrice, payload.E);
          if (market.id === this.selectedMarketId && this.reconcileCurrentLivePrice()) {
            this.scheduleLiveChartPaint();
            this.scheduleCurrentMarketCandlePersistence();
          }
          this.favoriteTickerSocketUpdatesByMarketId.set(market.id, Date.now());
          this.scheduleFavoriteTickerPaint();
        }
      });
    } catch {
      if (!this.disposed && generation === this.favoriteTickerGeneration && this.favoriteTickerReconnectTimer === null) {
        this.favoriteTickerReconnectTimer = window.setTimeout(() => this.syncFavoriteTickerStreams(), TICKER_RECONNECT_DELAY_MS);
      }
      return;
    }
    if (this.disposed || generation !== this.favoriteTickerGeneration) {
      unsubscribeBinanceStreamById(subscription.subscriptionId);
      return;
    }
    this.favoriteTickerStreamSubscriptionIds.push(a.subscriptionId);
  }
  /**
   * Toggle the favorite state of a market: unfavorite it when it is already
   * a favorite, otherwise add it. Afterwards the watchlist membership,
   * persisted records and the market list are brought back in sync.
   */
  toggleFavoriteMarket(market) {
    const isCurrentlyFavorite = this.isMarketFavorite(market);
    if (isCurrentlyFavorite) {
      this.favoriteSymbols.delete(market.id);
      if (market.provider === "binance") {
        this.favoriteSymbols.delete(market.symbol);
      }
      this.favoriteMarketRecords.delete(market.id);
    } else {
      this.addFavoriteMarket(market);
    }
    this.commitFavoriteMarketChanges();
    try {
      const marketRecord = normalizeMarketRecord(market);
      const shouldBeMember = !isCurrentlyFavorite;
      this.watchlist.setMembership(marketRecord, shouldBeMember);
      this.watchlistMarketsById.set(market.id, market);
      this.watchlistPanel.refresh();
    } catch (syncError) {
      console.warn("[trading-favorites] watchlist sync failed", syncError instanceof Error ? syncError.message : String(syncError));
    }
  }
  addFavoriteMarket(market) {
    const alreadyTracked = this.isMarketFavorite(market);
    const hasCompleteRecord = this.favoriteSymbols.has(market.id) && this.favoriteMarketRecords.has(market.id);
    if (alreadyTracked && hasCompleteRecord) {
      return false;
    } else {
      this.favoriteSymbols.add(market.id);
      this.favoriteMarketRecords.set(market.id, normalizeMarketRecord(market));
      return true;
    }
  }
  commitFavoriteMarketChanges(shouldRerenderList = true) {
    if (!this.favoriteSymbols.size) {
      this.showFavoritesOnly = false;
    }
    this.saveFavoriteSymbols();
    if (shouldRerenderList) {
      this.renderMarkets();
    }
    this.renderFavoriteTickerBar();
    this.syncFavoriteTickerStreams();
    this.syncWatchlistChanges();
  }
  favoriteMarketFromId(marketId) {
    const resolved = [this.markets.find(entry => entry.id === marketId), this.favoriteTickerMarketsById.get(marketId)].reduce((best, candidate) => candidate ? preferReadyQuote(best, candidate) : best, undefined);
    if (resolved) {
      return resolved;
    }
    const record = this.favoriteMarketRecords.get(marketId);
    if (record) {
      return createEmptyMarketQuote(record);
    } else {
      return null;
    }
  }
  async selectIndex(indexEntry) {
    this.setLoading(true);
    if (!this.selectedIndex) {
      this.marketIntervalBeforeIndex = this.activeInterval;
    }
    this.setPeriodEditorOpen(false);
    this.setPeriodOverflowOpen(false);
    this.setLayoutPickerOpen(false);
    this.selectedIndex = indexEntry;
    this.selectedMarketId = indexEntry.id;
    this.selectedSymbol = indexEntry.code;
    this.selectedMarketMeta = null;
    this.selectedAssetClass = "index";
    this.indexPeriods = [];
    this.activeInterval = "1D";
    this.indexFavorites.add(indexEntry);
    this.renderFavoriteTickerBar();
    this.updateSymbolUi();
    this.renderPeriodButtons();
    this.rebuildIndicatorPanes();
    this.applyOrderDisplaySettings();
    await this.restartIndexData();
  }
  setIndexDataDelayed(isDelayed) {
    if (isDelayed) {
      this.chartElement.dataset.indexDataState = "stale";
      this.chartElement.setAttribute("aria-description", localizeText("更新延迟，显示上次数据", "Delayed · showing previous data"));
    } else {
      delete this.chartElement.dataset.indexDataState;
      this.chartElement.removeAttribute("aria-description");
    }
  }
  async restartIndexData() {
    const currentIndex = this.selectedIndex;
    if (!currentIndex) {
      return;
    }
    const loadId = ++this.loadGeneration;
    this.marketDataRequestAbortController?.abort();
    this.closeSocket();
    this.cancelScheduledLiveChartPaint();
    this.indexLoading = false;
    this.indexHasMore = false;
    for (const timer of [this.pollTimer, this.candlePollTimer, this.marketRateLimitRetryTimer, this.candleCachePersistTimer, this.historyCooldownTimer]) {
      if (timer !== null) {
        window.clearTimeout(timer);
      }
    }
    this.pollTimer = this.candlePollTimer = this.marketRateLimitRetryTimer = this.candleCachePersistTimer = this.historyCooldownTimer = null;
    this.stats = null;
    this.candles = [];
    this.sourceCandles = [];
    this.marketHistoryReady = false;
    this.clearChart();
    this.clearMarketError();
    this.setLoading(true);
    this.setIndexDataDelayed(false);
    try {
      if (!this.indexPeriods.length) {
        if (!e.id.startsWith("index:")) {
          throw Error("empty");
        }
        const i = await fetchIndexChart(e.id);
        if (this.disposed || n !== this.loadGeneration) {
          return;
        }
        this.indexPeriods = (i.periods || []).filter(a => Object.hasOwn(RESOLUTION_TO_TV_CODE, a));
        if (!this.indexPeriods.length) {
          throw Error(i.status === "empty" ? "empty" : "unavailable");
        }
        const r = this.visiblePeriods();
        if (!r.some(a => toTradingViewResolution(a) === this.activeInterval)) {
          this.activeInterval = toTradingViewResolution(r[0]);
        }
        this.renderPeriodButtons();
        if (!this.periodEditor.hidden) {
          this.draftPeriods = clonePeriodList(r);
          this.renderPeriodEditor();
        }
      }
      await this.refreshIndexData(false, true);
    } catch (i) {
      if (n !== this.loadGeneration || this.disposed) {
        return;
      }
      this.setLoading(false);
      this.errorElement.hidden = false;
      this.errorElement.dataset.marketAction = "retry";
      this.errorElement.textContent = i instanceof Error && i.message === "empty" ? localizeText("该指数暂无可用历史数据", "No history is available for this index") : localizeText("图表暂不可用，请重试", "Chart unavailable. Please retry.");
    }
    if (n === this.loadGeneration && !this.disposed) {
      this.pollTimer = window.setInterval(() => {
        if (!document.hidden) {
          if (this.indexPeriods.length) {
            this.refreshIndexData();
          } else {
            this.restartIndexData();
          }
        }
      }, 60000);
    }
  }
  async refreshIndexData(loadMore = false, resetViewport = false) {
    const activeIndex = this.selectedIndex && this.watchlistPanel.indexById(this.selectedIndex.id) || this.selectedIndex;
    const resolution = findResolutionByTvCode(this.activeInterval);
    if (!activeIndex || !resolution || this.indexLoading || loadMore && !this.indexHasMore) {
      return;
    }
    this.selectedIndex = activeIndex;
    const loadGeneration = this.loadGeneration;
    const oldestTime = loadMore ? this.candles[0]?.time : undefined;
    this.indexLoading = true;
    try {
      const indexChart = await fetchIndexChart(activeIndex.id, resolution, oldestTime);
      if (this.disposed || loadGeneration !== this.loadGeneration) {
        return;
      }
      if (!["ready", "stale", "empty"].includes(indexChart.status) || !Array.isArray(indexChart.candles)) {
        throw Error("unavailable");
      }
      const fetchedCandles = indexChart.candles.filter(candle => Number.isInteger(candle.time) && [candle.open, candle.high, candle.low, candle.close].every(Number.isFinite) && candle.high >= Math.max(candle.open, candle.close, candle.low) && candle.low <= Math.min(candle.open, candle.close, candle.high)).map(candle => ({
        ...candle,
        volume: 0
      }));
      const visibleRange = this.chart?.timeScale().getVisibleLogicalRange();
      const previousLength = this.candles.length;
      this.candles = mergeCandleSeriesByTime(this.candles, fetchedCandles);
      if (resetViewport || loadMore) {
        this.indexHasMore = indexChart.hasMore === true && (!loadMore || fetchedCandles.length > 0 && fetchedCandles[0].time < oldestTime);
      }
      if (!this.candles.length) {
        throw Error("empty");
      }
      this.commitLoadedSelection();
      this.marketHistoryReady = true;
      this.clearMarketError();
      const latestCandle = this.candles.at(-1);
      this.stats = createSeedQuoteState(activeIndex.code, this.candles);
      this.stats.markPrice = activeIndex.value ?? latestCandle.close;
      this.stats.prevDayPrice = this.stats.markPrice - (activeIndex.change24H ?? 0);
      this.updateStatsUi();
      this.updateChartData({
        resetViewport
      });
      if (loadMore && visibleRange) {
        this.chart?.timeScale().setVisibleLogicalRange({
          from: visibleRange.from + this.candles.length - previousLength,
          to: visibleRange.to + this.candles.length - previousLength
        });
      }
      this.setIndexDataDelayed(indexChart.status === "stale");
    } catch (loadError) {
      if (loadGeneration !== this.loadGeneration || this.disposed) {
        return;
      }
      const messageForState = () => this.candles.length ? localizeText("更新延迟，显示上次数据", "Delayed · showing previous data") : loadError instanceof Error && loadError.message === "empty" ? localizeText("该指数暂无可用历史数据", "No history is available for this index") : localizeText("图表暂不可用，请重试", "Chart unavailable. Please retry.");
      this.setIndexDataDelayed(this.candles.length > 0);
      if (!this.candles.length) {
        this.errorElement.hidden = false;
        this.errorElement.dataset.marketAction = "retry";
        this.errorElement.textContent = messageForState();
      }
    } finally {
      if (loadGeneration === this.loadGeneration && !this.disposed) {
        this.indexLoading = false;
        this.setLoading(false);
      }
    }
  }
  /**
   * Switch the chart to the given market. Clears any active index state,
   * resolves provider metadata and resets the interval when the new market
   * cannot serve it (FRED only publishes daily/weekly series).
   */
  selectMarket(market) {
    if (!toBoolean(market)) {
      return false;
    }
    if (this.selectedIndex) {
      this.setLoading(true);
      this.setPeriodEditorOpen(false);
      this.setPrimaryPeriodMenuOpen(false);
      this.selectedIndex = null;
      this.indexPeriods = [];
      this.indexLoading = false;
      this.activeInterval = this.marketIntervalBeforeIndex || DEFAULT_PERIOD_RESOLUTION;
      this.marketIntervalBeforeIndex = null;
      this.setIndexDataDelayed(false);
      this.renderPeriodButtons();
      this.rebuildIndicatorPanes();
    }
    const resolvedMarket = market.provider === "binance" ? parseTradfiMarketDescriptor(market) : market;
    if (resolvedMarket) {
      this.selectedMarketMeta = {
        ...resolvedMarket
      };
      this.selectedMarketId = resolvedMarket.id;
      this.selectedProvider = resolvedMarket.provider;
      this.selectedAssetClass = resolvedMarket.assetClass;
      this.selectedMarketType = resolvedMarket.marketType;
      this.selectedSymbol = resolvedMarket.symbol;
      if (resolvedMarket.provider === "fred" && this.activeInterval !== "1D" && this.activeInterval !== "1W") {
        this.activeInterval = "1D";
        this.updateIntervalPressedButtons(this.activeInterval);
      }
      this.syncIntervalAvailability();
      this.applyOrderDisplaySettings();
      this.recordLastDrawingWorkspace();
      return true;
    } else {
      return false;
    }
  }
  syncIntervalAvailability() {
    const isFredWithoutIndex = !this.selectedIndex && this.selectedProvider === "fred";
    this.periodControls.querySelectorAll("[data-market-interval]").forEach(periodButton => {
      const resolution = String(periodButton.dataset.marketInterval || "");
      const isUnsupported = isFredWithoutIndex && resolution !== "1D" && resolution !== "1W";
      periodButton.disabled = isUnsupported;
      if (isUnsupported) {
        periodButton.title = "该数据源当前仅支持日线和周线";
      } else {
        periodButton.removeAttribute("title");
      }
    });
  }
  openDefaultPerpetualMarket() {
    const defaultMarket = this.markets.find(entry => entry.id === `BINANCE:FUTURES:${DEFAULT_MARKET_SYMBOL}`) || buildDefaultPerpMarketDescriptor();
    if (!this.selectMarket(defaultMarket)) {
      return false;
    }
    this.updateSymbolUi();
    this.renderMarkets();
    this.redrawDrawingControllers();
    this.setPickerOpen(false);
    this.restartMarketData();
  }
  visiblePeriods() {
    if (!this.selectedIndex) {
      return this.periods;
    }
    const indexPeriods = this.indexPeriods.map(code => ({
      amount: Number(code.slice(0, -1)),
      unit: code.slice(-1)
    }));
    if (!indexPeriods.length) {
      return [];
    }
    const indexId = this.selectedIndex.id;
    if (!this.indexPeriodPreferences.has(indexId)) {
      let stored;
      try {
        stored = JSON.parse(window.localStorage.getItem(this.indexPeriodStorageKey(indexId)) ?? window.localStorage.getItem(this.legacyIndexPeriodStorageKey(indexId)) ?? "null");
      } catch {}
      this.indexPeriodPreferences.set(indexId, Array.isArray(stored) ? normalizeTimeframeList(stored) : indexPeriods);
    }
    const supportedResolutions = new Set(indexPeriods.map(toTradingViewResolution));
    const preferredPeriods = this.indexPeriodPreferences.get(indexId).filter(period => supportedResolutions.has(toTradingViewResolution(period)));
    if (preferredPeriods.length) {
      return preferredPeriods;
    } else {
      return indexPeriods;
    }
  }
  indexPeriodStorageKey(indexId) {
    return `Velune.index-periods.v1.${indexId}`;
  }
  legacyIndexPeriodStorageKey(indexId) {
    return `Velune.trading.index-periods.v1.${indexId}`;
  }
  renderPeriodButtons() {
    const buttonsHtml = renderTimeframeButtons(this.visiblePeriods(), this.activeInterval);
    this.periodTimes.innerHTML = buttonsHtml;
    this.primaryPeriodMenu.innerHTML = buttonsHtml;
    this.syncIntervalAvailability();
    this.schedulePeriodOverflow();
  }
  schedulePeriodOverflow = () => {
    if (this.periodOverflowFrame === null && !this.disposed) {
      this.periodOverflowFrame = window.requestAnimationFrame(() => {
        this.periodOverflowFrame = null;
        if (!this.disposed) {
          this.syncPeriodOverflow();
        }
      });
    }
  };
  syncPeriodOverflow() {
    const periods = this.visiblePeriods();
    if (this.host.classList.contains("split-layout-active")) {
      this.periodMoreButton.hidden = true;
      this.setPeriodOverflowOpen(false);
      return;
    }
    if (!this.periodControls.clientWidth) {
      return;
    }
    const shouldRestoreFocus = document.activeElement === this.periodMoreButton;
    const periodButtons = [...this.periodTimes.querySelectorAll("[data-market-interval]")];
    periodButtons.forEach(button => {
      button.hidden = false;
    });
    this.periodMoreButton.hidden = true;
    const moreLabel = translateToLanguage("更多");
    if (this.periodMoreLabel.textContent !== moreLabel) {
      this.periodMoreLabel.textContent = moreLabel;
    }
    const columnGap = Number.parseFloat(getComputedStyle(this.periodTimes).columnGap) || 0;
    const buttonWidths = periodButtons.map(button => button.getBoundingClientRect().width);
    const totalWidth = buttonWidths.reduce((sum, width) => sum + width, 0) + Math.max(0, buttonWidths.length - 1) * columnGap;
    const visibleIndexes = new Set();
    if (totalWidth <= this.periodTimes.clientWidth + 0.5) {
      periodButtons.forEach((button, index) => visibleIndexes.add(index));
    } else {
      this.periodMoreButton.hidden = false;
      const containerWidth = this.periodTimes.clientWidth;
      const fitButtons = maxWidth => {
        visibleIndexes.clear();
        let usedWidth = 0;
        for (let index = 0; index < periodButtons.length; index += 1) {
          const nextWidth = usedWidth + (visibleIndexes.size ? columnGap : 0) + buttonWidths[index];
          if (nextWidth > maxWidth) {
            break;
          }
          visibleIndexes.add(index);
          usedWidth = nextWidth;
        }
      };
      fitButtons(containerWidth);
      const activeIndex = periodButtons.findIndex(button => button.dataset.marketInterval === this.activeInterval);
      if (activeIndex >= 0 && !visibleIndexes.has(activeIndex)) {
        this.periodMoreLabel.textContent = translateSingleLine(formatDurationAmountWithUnit(periods[activeIndex]));
        fitButtons(Math.min(containerWidth, this.periodTimes.clientWidth));
      }
    }
    periodButtons.forEach((button, index) => {
      button.hidden = !visibleIndexes.has(index);
    });
    this.periodTimes.scrollLeft = 0;
    this.overflowPeriods = periods.filter((period, index) => !visibleIndexes.has(index));
    if (!this.overflowPeriods.length) {
      this.setPeriodOverflowOpen(false);
    }
    if (!this.periodOverflow.hidden) {
      this.renderPeriodOverflow();
    }
    this.periodMoreButton.classList.toggle("selected", this.overflowPeriods.some(period => toTradingViewResolution(period) === this.activeInterval));
    if (shouldRestoreFocus) {
      (this.periodMoreButton.hidden ? periodButtons.find(button => button.dataset.marketInterval === this.activeInterval && !button.hidden) : this.periodMoreButton)?.focus({
        preventScroll: true
      });
    }
  }
  renderPeriodOverflow() {
    this.periodOverflowItems.innerHTML = renderTimeframeButtons(this.overflowPeriods, this.activeInterval);
    this.syncIntervalAvailability();
  }
  setPeriodOverflowOpen(shouldOpen) {
    if (shouldOpen) {
      this.syncPeriodOverflow();
      if (!this.overflowPeriods.length) {
        return;
      }
      this.setPrimaryPeriodMenuOpen(false);
      this.setPeriodEditorOpen(false);
      this.setPickerOpen(false);
      this.setIndicatorEditorOpen(false);
      this.setLayoutPickerOpen(false);
      this.renderPeriodOverflow();
    }
    this.periodOverflow.hidden = !shouldOpen;
    this.periodMoreButton.setAttribute("aria-expanded", String(shouldOpen));
    this.periodMoreButton.classList.toggle("active", shouldOpen);
    if (shouldOpen) {
      this.periodOverflowItems.querySelector("button:not(:disabled)")?.focus();
    }
  }
  renderPeriodEditor(shouldClearStatus = true) {
    this.periodItems.innerHTML = this.draftPeriods.map(period => {
      const resolution = toTradingViewResolution(period);
      return `
        <div
          class="trading-market-period-item"
          data-market-period-item
          data-market-period-resolution="${resolution}"
        >
          <span class="trading-market-period-grip" aria-hidden="true">⋮⋮</span>
          <span data-i18n-trading-period-label>${formatDurationAmountWithUnit(period)}</span>
          <button
            type="button"
            data-market-action="remove-period"
            data-market-period-resolution="${resolution}"
            aria-label="移除${formatDurationAmountWithUnit(period)}"
          >−</button>
        </div>
      `;
    }).join("");
    if (shouldClearStatus) {
      this.setPeriodStatus("");
    }
  }
  setPeriodStatus(message, tone = "") {
    this.periodStatus.textContent = message;
    if (tone) {
      this.periodStatus.dataset.tone = tone;
    } else {
      delete this.periodStatus.dataset.tone;
    }
  }
  addDraftPeriod() {
    const amount = Number(this.periodAmountInput.value);
    const unit = this.periodUnit;
    if (!Number.isInteger(amount) || amount < 1 || amount > 10000) {
      this.setPeriodStatus("请输入 1–10000 之间的整数。", "error");
      this.periodAmountInput.focus();
      return;
    }
    const newPeriod = {
      amount,
      unit
    };
    const resolution = toTradingViewResolution(newPeriod);
    if (this.selectedIndex && !this.indexPeriods.some(code => RESOLUTION_TO_TV_CODE[code] === resolution)) {
      this.setPeriodStatus(localizeText("该指数不支持此周期，请选择已支持的周期。", "This period is not available for this index. Choose a supported period."), "error");
      return;
    }
    if (this.draftPeriods.some(period => toTradingViewResolution(period) === resolution)) {
      this.setPeriodStatus(`${formatDurationAmountWithUnit(newPeriod)} 已经添加。`, "error");
      return;
    }
    this.draftPeriods = [...this.draftPeriods, newPeriod];
    this.applyDraftPeriods();
  }
  applyDraftPeriods() {
    if (!this.draftPeriods.length) {
      this.setPeriodStatus("请至少保留一个周期。", "error");
      return;
    }
    const previousInterval = this.activeInterval;
    const visibleResolutions = new Set(this.visiblePeriods().map(period => toTradingViewResolution(period)));
    const normalizedPeriods = normalizeTimeframeList(this.draftPeriods);
    if (this.selectedIndex) {
      if (normalizedPeriods.some(period => !this.indexPeriods.some(code => RESOLUTION_TO_TV_CODE[code] === toTradingViewResolution(period)))) {
        return;
      }
      this.indexPeriodPreferences.set(this.selectedIndex.id, normalizedPeriods);
      try {
        window.localStorage.setItem(this.indexPeriodStorageKey(this.selectedIndex.id), JSON.stringify(normalizedPeriods));
      } catch {}
    } else {
      this.periods = normalizedPeriods;
      try {
        window.localStorage.setItem(PERIODS_STORAGE_KEY, JSON.stringify(this.periods));
      } catch {}
    }
    this.draftPeriods = clonePeriodList(normalizedPeriods);
    this.renderPeriodEditor(false);
    if (!normalizedPeriods.some(period => toTradingViewResolution(period) === this.activeInterval)) {
      this.activeInterval = toTradingViewResolution(normalizedPeriods[0]);
    }
    this.renderPeriodButtons();
    const firstNewResolution = normalizedPeriods.reduce((found, period) => {
      const resolution = toTradingViewResolution(period);
      if (visibleResolutions.has(resolution)) {
        return found;
      } else {
        return resolution;
      }
    }, null);
    this.revealPeriodButton(firstNewResolution || this.activeInterval);
    if (!this.selectedIndex && Jy(this.splitLayoutId).count > 1) {
      this.applySplitLayout();
    }
    if (this.activeInterval !== previousInterval) {
      this.restartMarketData({
        preserveChart: true
      });
    }
    this.setPeriodStatus("周期已自动应用。", "success");
  }
  clearPeriodDragState() {
    if (this.draggedPeriodItem && this.draggedPeriodPointerId !== null && this.draggedPeriodItem.hasPointerCapture?.(this.draggedPeriodPointerId)) {
      this.draggedPeriodItem.releasePointerCapture(this.draggedPeriodPointerId);
    }
    this.draggedPeriodGhost?.remove();
    this.draggedPeriodResolution = null;
    this.draggedPeriodItem = null;
    this.draggedPeriodGhost = null;
    this.draggedPeriodPointerId = null;
    this.periodItems.querySelectorAll(".dragging, .drag-over").forEach(item => {
      item.classList.remove("dragging", "drag-over");
    });
  }
  createPeriodDragGhost(sourceItem, itemRect) {
    const ghostElement = sourceItem.cloneNode(true);
    const computedStyle = window.getComputedStyle(sourceItem);
    ghostElement.removeAttribute("data-market-period-item");
    ghostElement.removeAttribute("data-market-period-resolution");
    ghostElement.classList.remove("dragging", "drag-over");
    ghostElement.classList.add("trading-market-period-drag-ghost");
    ghostElement.setAttribute("aria-hidden", "true");
    ghostElement.querySelectorAll("button, [tabindex]").forEach(focusable => {
      focusable.setAttribute("tabindex", "-1");
    });
    Object.assign(ghostElement.style, {
      width: `${itemRect.width}px`,
      height: `${itemRect.height}px`,
      background: computedStyle.background,
      borderColor: computedStyle.borderColor,
      borderRadius: computedStyle.borderRadius,
      color: computedStyle.color
    });
    document.body.appendChild(ghostElement);
    return ghostElement;
  }
  positionPeriodDragGhost(clientX, clientY) {
    if (this.draggedPeriodGhost) {
      this.draggedPeriodGhost.style.left = `${clientX - this.draggedPeriodPointerOffset.x}px`;
      this.draggedPeriodGhost.style.top = `${clientY - this.draggedPeriodPointerOffset.y}px`;
    }
  }
  animatePeriodItemReorder(previousRects) {
    previousRects.forEach((previousRect, item) => {
      if (item === this.draggedPeriodItem) {
        return;
      }
      const currentRect = item.getBoundingClientRect();
      const deltaX = previousRect.left - currentRect.left;
      const deltaTop = previousRect.top - currentRect.top;
      if (!!deltaX || !!deltaTop) {
        item.animate([{
          transform: `translate(${deltaX}px, ${deltaTop}px)`
        }, {
          transform: "translate(0, 0)"
        }], {
          duration: 150,
          easing: "cubic-bezier(0.2, 0.8, 0.2, 1)"
        });
      }
    });
  }
  finishPeriodPointerDrag(didReorder) {
    if (didReorder) {
      const orderedResolutions = Array.from(this.periodItems.querySelectorAll("[data-market-period-item]")).flatMap(itemEl => itemEl.dataset.marketPeriodResolution ?? []);
      this.draftPeriods = mergePeriodListsByResolution(this.draftPeriods, orderedResolutions);
    }
    this.clearPeriodDragState();
    if (didReorder) {
      this.applyDraftPeriods();
    } else {
      this.renderPeriodEditor(false);
    }
  }
  updateIndicatorButtons() {
    this.host.querySelectorAll("[data-market-indicator]").forEach(button => {
      const isActive = this.activeIndicators.includes(button.dataset.marketIndicator);
      button.classList.toggle("active", isActive);
      button.setAttribute("aria-pressed", String(isActive));
    });
  }
  updateMainIndicatorButtons() {
    this.host.querySelectorAll("[data-market-main-indicator]").forEach(button => {
      const isActive = this.activeMainIndicators.includes(button.dataset.marketMainIndicator);
      button.classList.toggle("active", isActive);
      button.setAttribute("aria-pressed", String(isActive));
    });
  }
  async refreshFavoritePublicQuotes(shouldRefreshAll = false) {
    const records = (shouldRefreshAll ? [...this.favoriteMarketRecords.values()] : this.quoteMarketRecords()).filter(m => PUBLIC_MARKET_PROVIDERS.has(m.provider));
    if (!records.length) {
      return;
    }
    const bridge = window.veluneDesktop.getPublicMarketQuotes;
    if (!bridge) {
      return;
    }
    const byProvider = new Map();
    for (const record of records) {
      if (!byProvider.has(record.provider)) {
        byProvider.set(record.provider, []);
      }
      byProvider.get(record.provider).push(record);
    }
    for (const [provider, list] of byProvider) {
      const result = await bridge({
        provider,
        items: list.map(item => ({
          symbol: item.symbol,
          marketType: item.marketType,
          type: item.type,
          exchange: item.exchange,
          country: item.country
        })),
        fast: true
      });
      if (this.disposed || result?.ok !== true || !Array.isArray(result.quotes)) {
        continue;
      }
      const quoteIndex = indexPublicQuotes(result.quotes);
      for (const record of list) {
        const quote = findPublicQuote(quoteIndex, record.symbol, record.marketType);
        const next = createEmptyMarketQuote(record);
        if (quote && quote.unavailable !== true) {
          next.markPrice = Number(quote.current) || 0;
          next.changePercent = Number(quote.changePercent) || 0;
          next.quoteAvailable = next.markPrice > 0;
        }
        this.publicFavoriteMarkets.set(record.id, next);
        const current = this.favoriteTickerMarketsById.get(record.id);
        if (current) {
          current.markPrice = next.markPrice;
          current.changePercent = next.changePercent;
          current.quoteAvailable = next.quoteAvailable;
        }
      }
    }
    this.scheduleFavoriteTickerPaint();
  }
  setPickerOpen(shouldOpen) {
    if (shouldOpen) {
      this.setPeriodOverflowOpen(false);
      this.setPrimaryPeriodMenuOpen(false);
      this.setPeriodEditorOpen(false);
      this.setIndicatorEditorOpen(false);
    } else {
      this.marketListRenderGeneration += 1;
      if (this.marketListRenderTimer !== null) {
        window.clearTimeout(this.marketListRenderTimer);
        this.marketListRenderTimer = null;
      }
      this.marketList.removeAttribute("aria-busy");
    }
    this.picker.hidden = !shouldOpen;
    if (!shouldOpen) {
      this.pickerPriceFlash.clear();
    }
    this.host.querySelector("[data-market-action=\"toggle-symbols\"]")?.setAttribute("aria-expanded", String(shouldOpen));
    this.favoriteTickerBar.querySelector("[data-market-action=\"add-favorite\"]")?.setAttribute("aria-expanded", String(shouldOpen));
    if (shouldOpen) {
      this.search.value = "";
      this.showFavoritesOnly = false;
      this.syncMarketCategoryButtons();
      this.renderMarkets({
        resetScroll: true
      });
      this.watchlistPanel.ensureIndexCatalogue();
      this.search.focus();
      this.search.select();
    }
  }
  setPeriodEditorOpen(shouldOpen) {
    if (shouldOpen) {
      this.setPrimaryPeriodMenuOpen(false);
    }
    if (shouldOpen) {
      this.setPeriodOverflowOpen(false);
    }
    this.setPeriodUnitMenuOpen(false);
    this.periodEditor.hidden = !shouldOpen;
    const toggleButton = this.host.querySelector("[data-market-action=\"toggle-period-editor\"]");
    toggleButton?.setAttribute("aria-haspopup", "dialog");
    toggleButton?.setAttribute("aria-expanded", String(shouldOpen));
    toggleButton?.classList.toggle("active", shouldOpen);
    if (shouldOpen) {
      this.setPickerOpen(false);
      this.setIndicatorEditorOpen(false);
      this.draftPeriods = clonePeriodList(this.visiblePeriods());
      this.renderPeriodEditor();
      window.requestAnimationFrame(() => {
        this.periodAmountInput.focus();
        this.periodAmountInput.select();
      });
    } else {
      this.clearPeriodDragState();
      this.draftPeriods = clonePeriodList(this.visiblePeriods());
    }
  }
  setPrimaryPeriodMenuOpen(shouldOpen) {
    this.setPeriodOverflowOpen(false);
    const isSplitLayout = this.host.classList.contains("split-layout-active") && !this.selectedIndex;
    const shouldShowMenu = shouldOpen && isSplitLayout;
    if (shouldShowMenu) {
      this.setPeriodEditorOpen(false);
      this.setPickerOpen(false);
      this.setIndicatorEditorOpen(false);
      this.setLayoutPickerOpen(false);
    }
    this.primaryPeriodMenu.hidden = !shouldShowMenu;
    const toggleButton = this.host.querySelector("[data-market-action=\"toggle-period-editor\"]");
    const isActive = shouldShowMenu || !isSplitLayout && !this.periodEditor.hidden;
    toggleButton?.setAttribute("aria-haspopup", isSplitLayout ? "listbox" : "dialog");
    toggleButton?.setAttribute("aria-expanded", String(isActive));
    toggleButton?.classList.toggle("active", isActive);
  }
  indicatorCatalogItem(settingKey) {
    return INDICATOR_CATALOG.find(entry => buildIndicatorScopeKey(entry.scope, entry.id) === settingKey);
  }
  syncActiveIndicatorsFromSettings() {
    this.activeMainIndicators = INDICATOR_CATALOG.filter(entry => entry.scope === "main" && this.indicatorSettings[buildIndicatorScopeKey(entry.scope, entry.id)]?.enabled).map(entry => entry.id);
    this.activeIndicators = INDICATOR_CATALOG.filter(entry => entry.scope === "sub" && this.indicatorSettings[buildIndicatorScopeKey(entry.scope, entry.id)]?.enabled).map(entry => entry.id);
  }
  setIndicatorStatus(message, tone = "default") {
    this.indicatorStatus.textContent = message;
    this.indicatorStatus.dataset.tone = tone;
  }
  setIndicatorEditorOpen(shouldOpen) {
    if (shouldOpen) {
      this.setPeriodOverflowOpen(false);
    }
    this.indicatorEditor.hidden = !shouldOpen;
    this.openIndicatorWidthMenuKey = null;
    const activeSplitPane = this.indicatorEditorSplitPane;
    this.host.querySelectorAll("[data-market-action=\"toggle-indicator-editor\"]").forEach(toggleButton => {
      const isActive = shouldOpen && !activeSplitPane;
      toggleButton.setAttribute("aria-expanded", String(isActive));
      toggleButton.classList.toggle("active", isActive);
    });
    this.splitPanes.forEach(pane => pane.setIndicatorEditorActive(shouldOpen && pane === activeSplitPane));
    if (shouldOpen) {
      this.setPrimaryPeriodMenuOpen(false);
      this.setPickerOpen(false);
      this.setPeriodEditorOpen(false);
      this.draftIndicatorSettings = cloneIndicatorSettingsSnapshot(this.indicatorSettings);
      if (!this.draftIndicatorSettings[this.selectedIndicatorSettingKey]) {
        this.selectedIndicatorSettingKey = "main:ma";
      }
      this.renderIndicatorEditor();
      window.requestAnimationFrame(() => {
        this.indicatorCatalog.querySelector("[data-market-action=\"select-indicator-setting\"].selected")?.focus();
      });
    } else {
      this.draftIndicatorSettings = cloneIndicatorSettingsSnapshot(this.indicatorSettings);
      this.indicatorScrollTimers.forEach((timerId, scroller) => {
        window.clearTimeout(timerId);
        scroller.classList.remove("scrolling");
      });
      this.indicatorScrollTimers.clear();
      this.indicatorEditorSplitPane = null;
    }
  }
  renderIndicatorEditor(shouldShowDirtyHint = true) {
    this.clearIndicatorScrollerState(this.indicatorCatalog);
    this.clearIndicatorScrollerState(this.indicatorDetail);
    const renderCatalogSection = (scopeId, sectionTitle) => `
      <section class="trading-market-indicator-catalog-section" aria-label="${sectionTitle}">
        <h3>${sectionTitle}</h3>
        ${INDICATOR_CATALOG.filter(catalogEntry => catalogEntry.scope === scopeId).map(catalogEntry => {
      const settingKey = buildIndicatorScopeKey(catalogEntry.scope, catalogEntry.id);
      const isSelected = settingKey === this.selectedIndicatorSettingKey;
      return `
            <div class="trading-market-indicator-catalog-item${isSelected ? " selected" : ""}">
              <button
                type="button"
                class="${isSelected ? "selected" : ""}"
                data-market-action="select-indicator-setting"
                data-market-indicator-setting="${settingKey}"
                aria-pressed="${isSelected}"
              >
                <span><strong>${catalogEntry.label}</strong><small>${catalogEntry.name}</small></span>
              </button>
            </div>
          `;
    }).join("")}
      </section>
    `;
    this.indicatorCatalog.innerHTML = renderCatalogSection("main", "主图") + renderCatalogSection("sub", "副图");
    const selectedCatalogItem = this.indicatorCatalogItem(this.selectedIndicatorSettingKey) ?? INDICATOR_CATALOG[0];
    const selectedSettingKey = buildIndicatorScopeKey(selectedCatalogItem.scope, selectedCatalogItem.id);
    const draftSetting = this.draftIndicatorSettings[selectedSettingKey];
    const parametersHtml = selectedCatalogItem.parameters.length ? selectedCatalogItem.parameters.map((parameter, parameterIndex) => {
      const rowId = `trading-indicator-parameter-${selectedCatalogItem.scope}-${selectedCatalogItem.id}-${parameterIndex}`;
      return `
            <div class="trading-market-indicator-parameter-row">
              <label for="${rowId}">${parameter.label}</label>
              <span class="trading-market-indicator-parameter-input">
                <input
                  id="${rowId}"
                  type="number"
                  min="${parameter.min}"
                  max="${parameter.max}"
                  step="${parameter.step}"
                  value="${draftSetting.parameters[parameterIndex]}"
                  inputmode="decimal"
                  data-market-indicator-setting="${selectedSettingKey}"
                  data-market-indicator-parameter="${parameterIndex}"
                />
                <span class="trading-market-indicator-parameter-stepper">
                  <button
                    type="button"
                    data-market-action="step-indicator-parameter"
                    data-market-indicator-step="up"
                    aria-label="增加${parameter.label}"
                  ><svg viewBox="0 0 10 6" aria-hidden="true"><path d="m1 5 4-4 4 4"/></svg></button>
                  <button
                    type="button"
                    data-market-action="step-indicator-parameter"
                    data-market-indicator-step="down"
                    aria-label="减少${parameter.label}"
                  ><svg viewBox="0 0 10 6" aria-hidden="true"><path d="m1 1 4 4 4-4"/></svg></button>
                </span>
              </span>
            </div>
          `;
    }).join("") : "<p class=\"trading-market-indicator-empty-parameters\">该指标无需设置计算参数</p>";
    const displayRowsHtml = selectedCatalogItem.display.map(displayItem => {
      const seriesState = draftSetting.series[displayItem.key];
      const isHistogram = selectedCatalogItem.scope === "sub" && displayItem.type === "histogram";
      const styleControl = isHistogram ? renderVeluneSelect({
        id: `${this.drawingStorageSessionId}-${selectedCatalogItem.id}-${displayItem.key}-style`,
        className: "trading-market-indicator-histogram-style",
        value: seriesState.histogramStyle ?? "solid",
        ariaLabel: `${displayItem.label}样式`,
        options: [{
          value: "solid",
          label: "实心柱"
        }, {
          value: "hollow",
          label: "空心柱"
        }],
        inputAttributes: {
          "data-market-indicator-setting": selectedSettingKey,
          "data-market-indicator-series": displayItem.key,
          "data-market-indicator-histogram-style": true
        }
      }) : displayItem.type === "histogram" ? "<span class=\"trading-market-indicator-display-kind\">柱状图</span>" : `
        <label class="trading-market-indicator-color" title="${displayItem.label}颜色">
          ${renderColorPickerInput(seriesState.color, `data-market-indicator-setting="${selectedSettingKey}" data-market-indicator-series="${displayItem.key}" data-market-indicator-series-color aria-label="${displayItem.label}颜色"`)}
        </label>
      `;
      const widthControl = displayItem.type && displayItem.type !== "line" ? "" : (() => {
        const widthMenuKey = `${selectedSettingKey}:${displayItem.key}`;
        const isWidthMenuOpen = this.openIndicatorWidthMenuKey === widthMenuKey;
        return `
          <div
            class="trading-select trading-market-indicator-width-select${isWidthMenuOpen ? " open" : ""}"
            data-market-indicator-width-select
            data-market-indicator-width-menu="${widthMenuKey}"
          >
            <button
              type="button"
              class="trading-select-button trading-market-indicator-width-trigger"
              data-market-action="toggle-indicator-width-menu"
              data-market-indicator-width-menu="${widthMenuKey}"
              aria-haspopup="listbox"
              aria-expanded="${isWidthMenuOpen}"
              aria-label="${displayItem.label}线宽"
            >
              <span class="line-width-value" style="--line-width:${seriesState.lineWidth}px">${seriesState.lineWidth}px</span>
              <svg viewBox="0 0 12 8" aria-hidden="true"><path d="m1 1 5 5 5-5"/></svg>
            </button>
            <div
              class="trading-select-menu trading-market-indicator-width-menu"
              role="listbox"
              aria-label="${displayItem.label}线宽"
              ${isWidthMenuOpen ? "" : "hidden"}
            >
              ${[1, 2, 3].map(widthOption => `
                <button
                  type="button"
                  role="option"
                  class="line-width-option${seriesState.lineWidth === widthOption ? " selected" : ""}"
                  style="--line-width:${widthOption}px"
                  data-market-action="set-indicator-series-width"
                  data-market-indicator-setting="${selectedSettingKey}"
                  data-market-indicator-series="${displayItem.key}"
                  data-market-indicator-width="${widthOption}"
                  aria-selected="${seriesState.lineWidth === widthOption}"
                >${widthOption}px</button>
              `).join("")}
            </div>
          </div>
        `;
      })();
      return `
        <div class="trading-market-indicator-display-row">
          <label>
            <input
              type="checkbox"
              ${seriesState.visible ? "checked" : ""}
              data-market-indicator-setting="${selectedSettingKey}"
              data-market-indicator-series="${displayItem.key}"
              data-market-indicator-series-visible
            />
            <span>${displayItem.label}</span>
          </label>
          <div>${widthControl}${styleControl}</div>
        </div>
        ${isHistogram ? "<p class=\"trading-market-indicator-histogram-hint\">空心柱仅显示边框，柱高和颜色保持不变。</p>" : ""}
      `;
    }).join("");
    this.indicatorDetail.innerHTML = `
      <header class="trading-market-indicator-detail-header">
        <span class="trading-market-indicator-detail-icon">${selectedCatalogItem.label}</span>
        <div><strong>${selectedCatalogItem.label}</strong><span>${selectedCatalogItem.name}</span></div>
      </header>
      <section class="trading-market-indicator-settings-section">
        <h3><span></span>参数</h3>
        <div class="trading-market-indicator-parameter-list">${parametersHtml}</div>
      </section>
      <section class="trading-market-indicator-settings-section">
        <h3><span></span>显示</h3>
        <div class="trading-market-indicator-display-list">${displayRowsHtml}</div>
      </section>
      <section class="trading-market-indicator-description">
        <h3>
          <svg viewBox="0 0 12 8" aria-hidden="true"><path d="m1 1 5 5 5-5"/></svg>
          指标说明
        </h3>
        <p>${selectedCatalogItem.description}</p>
      </section>
    `;
    const displayListContainer = this.indicatorDetail.querySelector(".trading-market-indicator-display-list");
    if (displayListContainer) {
      bindVeluneSelectBehavior(displayListContainer);
    }
    if (shouldShowDirtyHint) {
      this.setIndicatorStatus("修改将在保存后应用到图表");
    }
  }
  setIndicatorWidthMenuOpen(menuKey, shouldFocusSelected = false) {
    this.openIndicatorWidthMenuKey = menuKey;
    this.indicatorDetail.querySelectorAll("[data-market-indicator-width-select]").forEach(widthSelect => {
      const isOpen = widthSelect.dataset.marketIndicatorWidthMenu === menuKey;
      widthSelect.classList.toggle("open", isOpen);
      const triggerButton = widthSelect.querySelector(".trading-market-indicator-width-trigger");
      const menuElement = widthSelect.querySelector(".trading-market-indicator-width-menu");
      triggerButton?.setAttribute("aria-expanded", String(isOpen));
      if (menuElement) {
        menuElement.hidden = !isOpen;
      }
      widthSelect.classList.remove("opens-above");
      if (isOpen && triggerButton && menuElement) {
        const detailRect = this.indicatorDetail.getBoundingClientRect();
        const triggerRect = triggerButton.getBoundingClientRect();
        const spaceBelow = detailRect.bottom - triggerRect.bottom;
        const spaceAbove = triggerRect.top - detailRect.top;
        widthSelect.classList.toggle("opens-above", spaceBelow < menuElement.getBoundingClientRect().height + 6 && spaceAbove > spaceBelow);
      }
      if (isOpen && shouldFocusSelected) {
        window.requestAnimationFrame(() => {
          menuElement?.querySelector("[role=option].selected")?.focus({
            preventScroll: true
          });
        });
      }
    });
  }
  saveDraftIndicatorSettings() {
    const activeSplitPane = this.indicatorEditorSplitPane;
    const catalogItem = this.indicatorCatalogItem(this.selectedIndicatorSettingKey);
    const draftSetting = this.draftIndicatorSettings[this.selectedIndicatorSettingKey];
    if (draftSetting && !activeSplitPane) {
      draftSetting.enabled = true;
    }
    const normalizedSettings = normalizeStoredIndicatorSettings(this.draftIndicatorSettings);
    if (activeSplitPane) {
      Object.keys(normalizedSettings).forEach(settingKey => {
        normalizedSettings[settingKey].enabled = this.indicatorSettings[settingKey]?.enabled === true;
      });
    }
    this.indicatorSettings = normalizedSettings;
    this.draftIndicatorSettings = cloneIndicatorSettingsSnapshot(this.indicatorSettings);
    this.syncActiveIndicatorsFromSettings();
    this.persistIndicatorSettings();
    this.updateMainIndicatorButtons();
    this.updateIndicatorButtons();
    this.applyMainIndicatorSeriesOptions();
    this.rebuildIndicatorPanes();
    this.invalidateVolumeProfileSnapshot();
    this.updateChartData({
      preserveViewport: true
    });
    this.splitPanes.forEach(pane => pane.updateIndicatorSettings(this.indicatorSettings));
    if (activeSplitPane && catalogItem) {
      activeSplitPane.activateIndicator(catalogItem.scope, catalogItem.id);
    }
    this.setIndicatorEditorOpen(false);
  }
  setPeriodUnitMenuOpen(shouldOpen) {
    this.periodUnitMenu.hidden = !shouldOpen;
    this.periodUnitPicker.classList.toggle("open", shouldOpen);
    this.host.querySelector("[data-market-action=\"toggle-period-unit\"]")?.setAttribute("aria-expanded", String(shouldOpen));
  }
  updatePeriodUnitPicker() {
    this.periodUnitLabel.textContent = DURATION_UNIT_LABELS[this.periodUnit];
    this.periodUnitMenu.querySelectorAll("[data-market-period-unit]").forEach(unitButton => {
      const isActive = unitButton.dataset.marketPeriodUnit === this.periodUnit;
      unitButton.classList.toggle("selected", isActive);
      unitButton.setAttribute("aria-selected", String(isActive));
    });
  }
  async loadPublicMarketCatalog() {
    if (this.publicCatalogPromise) {
      return this.publicCatalogPromise;
    }
    const bridge = window.veluneDesktop.getPublicMarketInstruments;
    if (typeof bridge !== "function") {
      return;
    }
    this.publicCatalogPromise = (async () => {
      const mergeRows = rows => {
        if (!rows.length || this.disposed) {
          return;
        }
        const merged = new Map(PUBLIC_MARKETS.map(market => [String(market.id).toUpperCase(), market]));
        for (const market of rows) {
          const key = String(market?.id || "").toUpperCase();
          if (key && market.provider && market.symbol) {
            const existing = merged.get(key);
            if (existing && ["bond", "futures", "forex", "index", "economy", "reit"].includes(existing.type)) {
              continue;
            }
            merged.set(key, market);
          }
        }
        PUBLIC_MARKETS.length = 0;
        PUBLIC_MARKETS.push(...merged.values());
        if (!this.picker.hidden) {
          this.renderMarkets();
        }
      };
      try {
        await Promise.all(["gate", "bybit", "okx", "eastmoney", "yahoo"].map(async provider => {
          const result = await bridge({
            provider
          }).catch(() => null);
          if (result?.ok === true && Array.isArray(result.markets)) {
            mergeRows(result.markets);
          }
        }));
        await this.loadPublicMarketQuotes();
        if (this.catalogQuoteTimer === undefined) {
          this.catalogQuoteTimer = window.setInterval(() => this.loadPublicMarketQuotes(), CATALOG_QUOTE_REFRESH_INTERVAL_MS);
        }
      } catch (error) {
        console.warn("加载公开市场目录失败", error);
      } finally {
        this.publicCatalogPromise = null;
      }
    })();
    return this.publicCatalogPromise;
  }
  async loadPublicMarketQuotes() {
    if (this.catalogQuotePromise || this.disposed) {
      return this.catalogQuotePromise;
    }
    const bridge = window.veluneDesktop.getPublicMarketQuotes;
    if (typeof bridge !== "function") {
      return;
    }
    const groups = new Map();
    for (const market of PUBLIC_MARKETS) {
      if (!PUBLIC_MARKET_PROVIDERS.has(market.provider) || market.provider === "fred") {
        continue;
      }
      const list = groups.get(market.provider) || [];
      list.push({
        symbol: market.symbol,
        marketType: market.marketType,
        type: market.type,
        exchange: market.exchange,
        country: market.country
      });
      groups.set(market.provider, list);
    }
    this.catalogQuotePromise = (async () => {
      await Promise.all([...groups].map(async ([provider, items]) => {
        if (this.disposed) {
          return;
        }
        const result = await bridge({
          provider,
          items,
          fast: true
        }).catch(() => null);
        if (result?.ok !== true || !Array.isArray(result.quotes)) {
          return;
        }
        const quoteIndex = indexPublicQuotes(result.quotes);
        const providerItems = PUBLIC_MARKETS.filter(market => market.provider === provider);
        for (const market of providerItems) {
          const quote = findPublicQuote(quoteIndex, market.symbol, market.marketType);
          if (!quote || quote.unavailable === true) {
            continue;
          }
          const price = Number(quote.current) || 0;
          if (price <= 0) {
            continue;
          }
          market.markPrice = price;
          market.changePercent = Number(quote.changePercent) || 0;
          market.quoteAvailable = true;
        }
        this.paintVisibleMarketQuotes();
        this.watchlistPanel.refresh();
      }));
    })().finally(() => {
      this.catalogQuotePromise = null;
    });
    return this.catalogQuotePromise;
  }
  async loadMarkets(options = {}) {
    if (!options.complete || !this.completeCatalogLoading) {
      if (options.complete) {
        this.completeCatalogLoading = true;
        this.watchlistTradFiState = "loading";
        this.watchlistPanel.refresh();
      }
      try {
        this.markets = await loadMarketCatalog({
          fast: options.complete !== true,
          onFuturesCatalog: (futuresMarkets, spotMarkets) => {
            if (!!options.complete && !this.disposed) {
              this.watchlistTradFiState = futuresMarkets ? "ready" : "error";
              if (futuresMarkets) {
                this.markets = [...spotMarkets, ...this.markets.filter(market => market.marketType === "spot")];
                this.watchlist.updateTradFiMarkets(spotMarkets);
              }
              this.watchlistPanel.refresh();
            }
          }
        });
        let migratedFavorites = false;
        const marketBySymbol = new Map();
        this.markets.forEach(market => {
          if (!marketBySymbol.get(market.symbol) || market.marketType === "perpetual") {
            marketBySymbol.set(market.symbol, market);
          }
        });
        [...this.favoriteSymbols].forEach(favoriteId => {
          const normalizedSymbol = /^BINANCE:([A-Z0-9_\p{Script=Han}]{2,40})$/u.exec(favoriteId)?.[1] || normalizeBinanceSymbol(favoriteId) || "";
          const canonicalMarket = marketBySymbol.get(normalizedSymbol);
          if (!!canonicalMarket && favoriteId !== canonicalMarket.id) {
            this.favoriteSymbols.delete(favoriteId);
            this.favoriteSymbols.add(canonicalMarket.id);
            this.favoriteMarketRecords.delete(favoriteId);
            this.favoriteMarketRecords.set(canonicalMarket.id, normalizeMarketRecord(canonicalMarket));
            migratedFavorites = true;
          }
        });
        const marketByBaseAsset = new Map();
        this.markets.forEach(market => {
          const baseAsset = extractBinanceBaseSymbol(market);
          const existing = marketByBaseAsset.get(baseAsset);
          if (baseAsset && (!existing || market.marketType === "perpetual")) {
            marketByBaseAsset.set(baseAsset, market);
          }
        });
        const selectedMarket = this.markets.find(market => market.id === this.selectedMarketId) || this.markets.find(market => market.symbol === this.selectedSymbol && market.marketType === this.selectedMarketType);
        if (selectedMarket && this.selectedProvider === "binance") {
          this.selectedMarketMeta = selectedMarket;
          if (this.loadedProvider === "binance") {
            this.loadedMarketMeta = selectedMarket;
          }
        }
        if (migratedFavorites) {
          this.saveFavoriteSymbols();
        }
        if (!this.disposed) {
          this.watchlistPanel.refresh();
          this.syncSplitPaneMarkets();
          this.renderMarkets();
          this.renderFavoriteTickerBar();
          this.syncFavoriteTickerStreams();
          if (options.complete !== true) {
            window.setTimeout(() => {
              if (!this.disposed) {
                this.loadMarkets({
                  complete: true
                });
              }
            }, 0);
          }
        }
      } catch (loadError) {
        this.watchlistTradFiState = "error";
        if (!this.disposed) {
          this.watchlistPanel.refresh();
        }
        console.error("加载交易币种失败", loadError);
      } finally {
        if (options.complete) {
          this.completeCatalogLoading = false;
        }
      }
    }
  }
  renderMarkets(options = {}) {
    const renderGeneration = ++this.marketListRenderGeneration;
    if (this.marketListRenderTimer !== null) {
      window.clearTimeout(this.marketListRenderTimer);
      this.marketListRenderTimer = null;
    }
    if (this.picker.hidden) {
      this.renderedMarkets = new Map();
      this.marketListRows = [];
      this.marketListLoadMore = () => {};
      return;
    }
    const preservedScrollTop = options.resetScroll ? 0 : Math.max(this.marketList.scrollTop, this.marketListScrollTop);
    const searchQuery = this.search.value.trim().toUpperCase();
    const shouldShowFavoritesOnly = !searchQuery && this.showFavoritesOnly && this.favoriteSymbols.size > 0;
    const mergedMarkets = mergeQuoteListWithDefaults([...this.favoriteMarketRecords.values()], [...this.markets, ...this.favoriteTickerMarketsById.values(), ...this.publicFavoriteMarkets.values()]);
    const filteredMarkets = dedupeMarketsById([...mergedMarkets, ...this.watchlist.activeGroup.markets.map(m => this.resolveWatchlistMarket(m)), ...this.markets, ...PUBLIC_MARKETS]).filter(m => matchesMarketSearchQuery(m, searchQuery, this.favoriteSymbols, shouldShowFavoritesOnly)).filter(m => passesMarketCategoryFilter(this.marketCategory, m.assetClass)).filter(m => this.marketFilterCountry === "all" || String(m.country || "GLOBAL") === this.marketFilterCountry).filter(m => this.marketFilterSource === "all" || String(m.provider || m.source || "") === this.marketFilterSource).filter(m => this.marketFilterType === "all" || String(m.type || (m.provider === "binance" ? m.marketType === "spot" ? "spot" : "swap" : m.assetClass || "")) === this.marketFilterType).filter(m => this.marketFilterExchange === "all" || String(m.exchange || (m.provider === "binance" ? "Binance" : m.venue || "")) === this.marketFilterExchange);
    const orderedMarkets = prioritizePinnedMarketsFirst(filteredMarkets, this.favoriteSymbols, searchQuery);
    const extraRows = [];
    const rowsToRender = [...orderedMarkets, ...extraRows];
    this.renderedMarkets = new Map(orderedMarkets.map(m => [m.id, m]));
    this.pickerPriceFlash.retain(this.picker.hidden ? [] : this.renderedMarkets.keys());
    if (this.picker.hidden) {
      return;
    }
    this.syncWatchlistPicker();
    if (!rowsToRender.length) {
      this.marketList.innerHTML = `<p class="trading-market-list-empty">${shouldShowFavoritesOnly ? "暂无可用的收藏品种" : this.marketCategory === "options" ? "暂无公开免费期权源" : "未找到匹配品种"}</p>`;
      this.marketListScrollTop = 0;
      this.marketList.scrollTop = 0;
      return;
    }
    const renderMarketRow = m => {
      if (!("provider" in m)) {
        return this.renderIndexPickerRow(m);
      }
      const isSelected = m.id === this.selectedMarketId;
      const isFavorite = this.isMarketFavorite(m);
      const changeDirection = m.changePercent >= 0 ? "positive" : "negative";
      const priceText = m.quoteAvailable ? formatMarketPrice(m.markPrice) : "--";
      const changeText = m.quoteAvailable ? `${m.changePercent >= 0 ? "+" : ""}${m.changePercent.toFixed(2)}%` : "--";
      const displayLabel = m.description || m.displaySymbol;
      return `
        <div class="trading-market-row${isSelected ? " selected" : ""}" role="listitem">
          <button
            type="button"
            class="trading-market-row-select"
            data-market-action="symbol"
            data-market-id="${escapeHtmlAndBackticks(m.id)}"
            aria-label="切换至 ${escapeHtmlAndBackticks(displayLabel)}"
            aria-current="${isSelected}"
          ></button>
          <span class="trading-market-row-pair">
            ${renderAssetLogo(m.baseAsset, m.provider, false, m.assetClass, m.displaySymbol)}
            <strong title="${escapeHtmlAndBackticks(displayLabel)}">${escapeHtmlEntities(m.displaySymbol)}</strong>
            ${m.assetClass === "a-share" ? `<small class="trading-market-row-code" title="股票代码">${escapeHtmlEntities(m.symbol.split(".", 1)[0])}</small>` : ""}
            <span class="trading-market-contract-tag">${escapeHtmlEntities(m.tag)}</span>
          </span>
          <span class="trading-market-row-venue" title="${escapeHtmlAndBackticks(m.venue)}">${escapeHtmlEntities(m.venue)}</span>
          <b data-market-row-price>${escapeHtmlEntities(priceText)}</b>
          <em class="${m.quoteAvailable ? changeDirection : ""}" data-market-row-change>${escapeHtmlEntities(changeText)}</em>
          <button
            type="button"
            class="trading-market-favorite${isFavorite ? " active" : ""}"
            data-market-action="favorite"
            data-market-id="${escapeHtmlAndBackticks(m.id)}"
            aria-label="${isFavorite ? "取消收藏" : "添加收藏"} ${escapeHtmlAndBackticks(displayLabel)}"
            aria-pressed="${isFavorite}"
            title="${isFavorite ? "取消收藏" : "添加收藏"}"
          >${renderStarIconSvg()}</button>
        </div>
      `;
    };
    const MARKET_LIST_BATCH_SIZE = 400;
    this.marketList.setAttribute("aria-busy", "true");
    this.marketList.innerHTML = "<p class=\"trading-market-list-empty\">正在加载交易对目录…</p>";
    this.marketListRows = rowsToRender;
    this.marketListRenderedCount = 0;
    this.marketListLoadMore = () => {};
    const paintMarketBatch = (startIndex, limit = MARKET_LIST_BATCH_SIZE) => {
      if (this.disposed || renderGeneration !== this.marketListRenderGeneration) {
        return;
      }
      this.marketListRenderTimer = null;
      if (startIndex === 0) {
        this.marketList.replaceChildren();
      }
      const endIndex = Math.min(rowsToRender.length, startIndex + limit);
      const rowTemplate = document.createElement("template");
      rowTemplate.innerHTML = rowsToRender.slice(startIndex, endIndex).map(renderMarketRow).join("");
      this.paintVisibleMarketQuotes(rowTemplate.content);
      this.marketList.append(rowTemplate.content);
      this.marketListRenderedCount = endIndex;
      this.marketList.removeAttribute("aria-busy");
      if (startIndex === 0) {
        this.restoreMarketListScroll(preservedScrollTop);
      }
      this.marketListLoadMore = () => {
        if (this.disposed || renderGeneration !== this.marketListRenderGeneration || this.marketListRenderedCount >= this.marketListRows.length) {
          return;
        }
        paintMarketBatch(this.marketListRenderedCount);
      };
    };
    this.marketListRenderTimer = window.setTimeout(() => paintMarketBatch(0, Math.max(MARKET_LIST_BATCH_SIZE, Math.ceil(preservedScrollTop / 48) + MARKET_LIST_BATCH_SIZE)), 0);
  }
  syncMarketCategoryButtons() {
    this.picker.classList.toggle("trading-market-picker-indices", this.marketCategory === "index");
    this.picker.querySelectorAll("[data-market-action=market-category]").forEach(categoryButton => {
      const isActive = categoryButton.dataset.marketCategory === this.marketCategory;
      categoryButton.classList.toggle("active", isActive);
      categoryButton.setAttribute("aria-selected", String(isActive));
    });
  }
  renderIndexPickerRow(indexEntry) {
    const displayName = formatDisplayValue(indexEntry);
    const isSelected = indexEntry.id === this.selectedMarketId;
    const isFavorite = !!this.indexFavorites.get(indexEntry.id);
    const changeDirection = indexEntry.changePercent === null ? "" : indexEntry.changePercent >= 0 ? "positive" : "negative";
    return `<div class="trading-market-row${isSelected ? " selected" : ""}" role="listitem" data-picker-index="${escapeHtmlAndBackticks(indexEntry.id)}">
      <button type="button" class="trading-market-row-select" data-market-action="symbol" data-market-id="${escapeHtmlAndBackticks(indexEntry.id)}"
        aria-label="${escapeHtmlAndBackticks(localizeText("切换至", "Switch to"))} ${escapeHtmlAndBackticks(displayName)}" aria-current="${isSelected}"></button>
      <span class="trading-market-row-pair">
        ${renderAssetLogo(indexEntry.code, "binance", false, "index", displayName)}
        <strong title="${escapeHtmlAndBackticks(displayName)}">${escapeHtmlEntities(displayName)}</strong>
        <span class="trading-market-contract-tag">${localizeText("指数", "Index")}</span>
      </span>
      <span class="trading-market-row-venue">—</span>
      <b data-market-row-price>${escapeHtmlEntities(formatLargeMarketValue(indexEntry))}</b>
      <em class="${changeDirection}" data-market-row-change>${escapeHtmlEntities(formatChangePercentText(indexEntry))}</em>
      <button type="button" class="trading-market-favorite${isFavorite ? " active" : ""}" data-market-action="favorite"
        data-market-id="${escapeHtmlAndBackticks(indexEntry.id)}" aria-pressed="${isFavorite}"
        aria-label="${escapeHtmlAndBackticks(localizeText(isFavorite ? "取消收藏" : "添加收藏", isFavorite ? "Remove favorite" : "Add favorite"))} ${escapeHtmlAndBackticks(displayName)}"
        title="${localizeText(isFavorite ? "取消收藏" : "添加收藏", isFavorite ? "Remove favorite" : "Add favorite")}">${renderStarIconSvg()}</button>
    </div>`;
  }
  restoreMarketListScroll(scrollTop) {
    const clampedScrollTop = Math.max(0, scrollTop);
    this.marketListScrollTop = clampedScrollTop;
    this.marketList.scrollTop = clampedScrollTop;
    if (this.marketListScrollRestoreFrame !== null) {
      window.cancelAnimationFrame(this.marketListScrollRestoreFrame);
    }
    if (this.periodRevealAnimationFrame !== null) {
      window.cancelAnimationFrame(this.periodRevealAnimationFrame);
      this.periodRevealAnimationFrame = null;
    }
    this.marketListScrollRestoreFrame = window.requestAnimationFrame(() => {
      this.marketListScrollRestoreFrame = null;
      if (clampedScrollTop > 0 && this.marketList.scrollTop === 0) {
        this.marketList.scrollTop = clampedScrollTop;
      }
      this.marketListScrollTop = this.marketList.scrollTop;
    });
  }
  setTrendBandEnabled(shouldEnable) {
    if (this.trendBandEnabled === shouldEnable) {
      return false;
    } else {
      this.trendBandEnabled = shouldEnable;
      this.updateChartData({
        preserveViewport: true
      });
      return true;
    }
  }
  restorePreservedViewState() {
    if (!this.picker.hidden) {
      this.restoreMarketListScroll(this.marketListScrollTop);
    }
  }
  refreshDrawingSyncContext() {
    this.redrawDrawingControllers();
  }
  syncDrawingStorageSession(nextSessionId, previousSessionId = "") {
    const currentSessionId = this.drawingStorageSessionId;
    if (previousSessionId && previousSessionId !== nextSessionId) {
      migrateSplitLayoutStorageKey(window.localStorage, previousSessionId, nextSessionId);
    }
    this.drawingStorageSessionId = nextSessionId;
    this.drawingVisibilitySettings.switchSession(nextSessionId, !!previousSessionId && previousSessionId === currentSessionId);
    this.syncDrawingVisibilityControls();
    this.drawingController?.switchStorageSession(nextSessionId, {
      migrateFromSessionId: previousSessionId || undefined
    });
    if (currentSessionId !== nextSessionId && !previousSessionId) {
      const storedLayout = loadStoredSplitLayout(window.localStorage, nextSessionId);
      this.splitPaneSelections.clear();
      this.splitPaneIndicatorSelections.clear();
      this.splitLayoutId = sq(window.localStorage) || storedLayout?.layoutId;
      if (!storedLayout || !this.restoreLastDrawingWorkspace(storedLayout)) {
        const fallbackMarket = this.markets.find(market => market.id === `BINANCE:FUTURES:${DEFAULT_MARKET_SYMBOL}`) || buildDefaultPerpMarketDescriptor();
        this.selectMarket(fallbackMarket);
        this.activeInterval = DEFAULT_PERIOD_RESOLUTION;
        this.updateSymbolUi();
      }
      this.applySplitLayout();
      this.refreshSplitLayoutPicker();
      this.restartMarketData({
        preserveChart: true
      });
      return;
    }
    this.splitPanes.forEach((pane, paneIndex) => {
      pane.updateDrawingStorageSession(buildSplitPaneStorageKey(nextSessionId, paneIndex + 1), previousSessionId ? buildSplitPaneStorageKey(previousSessionId, paneIndex + 1) : "");
    });
  }
  restoreLastDrawingWorkspace(storedLayout) {
    const primaryPane = storedLayout.panes.find(pane => pane.paneIndex === 0);
    if (!primaryPane || !toBoolean(primaryPane.market)) {
      return false;
    }
    const ensurePeriodExists = resolution => {
      if (this.periods.some(period => toTradingViewResolution(period) === resolution)) {
        return;
      }
      const parsed = parseTimeframeInput(resolution);
      if (parsed) {
        this.periods = [...this.periods, parsed];
      }
    };
    ensurePeriodExists(primaryPane.interval);
    this.splitLayoutId = Jy(storedLayout.layoutId).id;
    this.splitPaneSelections.clear();
    this.splitPaneIndicatorSelections.clear();
    storedLayout.panes.forEach(pane => {
      ensurePeriodExists(pane.interval);
      if (pane.paneIndex === 0 || !toBoolean(pane.market)) {
        return;
      }
      const paneMarket = this.splitPaneMarket(createEmptyMarketQuote(pane.market));
      this.splitPaneSelections.set(pane.paneIndex, {
        marketId: paneMarket.id,
        interval: pane.interval,
        market: paneMarket
      });
      if (pane.indicators) {
        this.splitPaneIndicatorSelections.set(pane.paneIndex, {
          main: [...pane.indicators.main],
          sub: [...pane.indicators.sub]
        });
      }
    });
    this.activeInterval = primaryPane.interval;
    if (this.selectMarket(createEmptyMarketQuote(primaryPane.market))) {
      this.updateSymbolUi();
      return true;
    } else {
      return false;
    }
  }
  recordLastDrawingWorkspace() {
    if (this.selectedIndex) {
      return;
    }
    const layout = Jy(this.splitLayoutId);
    const currentMarket = this.selectedMarketMeta || this.markets.find(entry => entry.id === this.selectedMarketId) || this.favoriteMarketFromId(this.selectedMarketId) || parseStoredMarketReference({
      marketId: this.selectedMarketId,
      interval: this.activeInterval
    });
    if (!currentMarket) {
      return;
    }
    const panes = [{
      paneIndex: 0,
      market: normalizeMarketRecord(currentMarket),
      interval: this.activeInterval
    }];
    for (let paneIndex = 1; paneIndex < layout.count; paneIndex += 1) {
      const selection = this.splitPaneSelections.get(paneIndex);
      if (selection) {
        panes.push({
          paneIndex,
          market: {
            id: selection.market.id,
            provider: selection.market.provider,
            symbol: selection.market.symbol,
            baseAsset: selection.market.baseAsset,
            quoteAsset: selection.market.quoteAsset,
            displaySymbol: selection.market.displaySymbol,
            description: selection.market.description,
            venue: selection.market.venue,
            assetClass: selection.market.assetClass,
            marketType: selection.market.marketType,
            tag: selection.market.tag
          },
          interval: selection.interval,
          indicators: this.splitPaneIndicatorSelections.get(paneIndex) ?? {
            main: [],
            sub: []
          }
        });
      }
    }
    persistSplitLayoutState(window.localStorage, this.drawingStorageSessionId, {
      layoutId: layout.id,
      updatedAt: Date.now(),
      panes
    });
  }
  updateSymbolUi() {
    const logoSlot = this.host.querySelector(".trading-market-symbol [data-market-logo-shell]");
    if (this.selectedIndex) {
      if (logoSlot) {
        logoSlot.outerHTML = renderAssetLogo(this.selectedIndex.code, "binance", true, "index", formatDisplayValue(this.selectedIndex));
      }
      for (const [selector, text] of [["[data-market-symbol]", formatDisplayValue(this.selectedIndex)], ["[data-market-quote]", ""], ["[data-market-current-venue]", ""], ["[data-market-current-tag]", localizeText("指数", "Index")]]) {
        const slot = this.host.querySelector(selector);
        if (slot) {
          slot.textContent = text;
        }
      }
      return;
    }
    const market = this.selectedMarketMeta || this.markets.find(entry => entry.id === this.selectedMarketId) || this.favoriteMarketFromId(this.selectedMarketId);
    const baseAsset = market?.baseAsset || stripUsdtSuffix(this.selectedSymbol);
    const provider = market?.provider || this.selectedProvider;
    const isNonBinance = provider !== "binance";
    const displayName = isNonBinance && market?.displaySymbol || baseAsset;
    const symbolElement = this.host.querySelector("[data-market-symbol]");
    const quoteElement = this.host.querySelector("[data-market-quote]");
    const venueElement = this.host.querySelector("[data-market-current-venue]");
    const tagElement = this.host.querySelector("[data-market-current-tag]");
    if (symbolElement) {
      symbolElement.textContent = displayName;
    }
    if (quoteElement) {
      quoteElement.textContent = isNonBinance ? "" : `/${market?.quoteAsset || USDT_QUOTE_SUFFIX}`;
    }
    if (venueElement) {
      venueElement.textContent = market?.venue || DEFAULT_VENUE_NAME;
    }
    if (tagElement) {
      tagElement.textContent = market?.tag || "永续";
    }
    const logoShell = this.host.querySelector(".trading-market-symbol [data-market-logo-shell]");
    if (logoShell) {
      logoShell.outerHTML = renderAssetLogo(baseAsset, provider, true, market?.assetClass || this.selectedAssetClass || (provider === "binance" ? "crypto" : undefined), displayName);
    }
    this.renderFavoriteTickerBar();
  }
  normalizeRemoteCandles(rawCandles) {
    if (Array.isArray(rawCandles)) {
      return rawCandles.flatMap(entry => {
        if (!entry || typeof entry != "object") {
          return [];
        }
        const candle = entry;
        const time = Number(candle.time);
        const open = Number(candle.open);
        const high = Number(candle.high);
        const low = Number(candle.low);
        const close = Number(candle.close);
        if (![time, open, high, low, close].every(Number.isFinite) || time <= 0 || open <= 0 || high <= 0 || low <= 0 || close <= 0) {
          return [];
        } else {
          return [{
            time,
            open,
            high,
            low,
            close,
            volume: Math.max(0, Number(candle.volume || 0))
          }];
        }
      }).sort((left, right) => left.time - right.time);
    } else {
      return [];
    }
  }
  personalStrategyCandles() {
    return this.candles.slice(-600).map(candle => ({
      time: candle.time,
      open: candle.open,
      high: candle.high,
      low: candle.low,
      close: candle.close,
      volume: candle.volume
    }));
  }
  prepareForExternalCapture() {
    if (this.disposed || !this.chart || !this.chartCandles.length) {
      return false;
    } else {
      this.applyInitialChartViewport();
      this.chart.priceScale("right", 0).setAutoScale(true);
      this.updateCurrentPriceLabel();
      this.positionIndicatorLegends();
      this.renderVolumeProfile(true);
      this.redrawDrawingControllers();
      this.splitPanes.forEach(pane => pane.getDrawingController()?.redraw());
      return true;
    }
  }
  drawingStorageSessionMatches(sessionId) {
    return this.drawingStorageSessionId === sessionId;
  }
  drawingStorageSession() {
    return this.drawingStorageSessionId;
  }
  recordLatestLivePrice(marketId, price, eventTimeMs = Date.now()) {
    const normalizedEventTime = Number(eventTimeMs) || Date.now();
    if (!Number.isFinite(price) || price <= 0 || !Number.isFinite(normalizedEventTime) || normalizedEventTime <= 0) {
      return false;
    }
    const previous = this.latestLivePricesByMarketId.get(marketId);
    if (previous && normalizedEventTime < previous.eventTimeMs) {
      return false;
    } else {
      this.latestLivePricesByMarketId.set(marketId, {
        price,
        eventTimeMs: normalizedEventTime,
        receivedAt: Date.now()
      });
      this.splitPanes.forEach((pane, paneIndex) => {
        const selection = this.splitPaneSelections.get(paneIndex + 1);
        if (!selection || selection.marketId !== marketId) {
          return;
        }
        const resolution = lookupCandleResolutionSpec(selection.interval);
        if (resolution) {
          pane.applyLivePrice(marketId, price, normalizedEventTime, resolution.targetMs);
        }
      });
      return true;
    }
  }
  reconcileCurrentLivePrice() {
    if (this.selectedProvider !== "binance" || this.loadedMarketId !== this.selectedMarketId || this.loadedInterval !== this.activeInterval || !this.candles.length) {
      return false;
    }
    const latestQuote = this.latestLivePricesByMarketId.get(this.selectedMarketId);
    if (!latestQuote || Date.now() - latestQuote.receivedAt > LIVE_PRICE_STALENESS_MS) {
      return false;
    }
    const resolution = lookupCandleResolutionSpec(this.activeInterval);
    if (!resolution) {
      return false;
    }
    const merged = mergeLivePriceIntoCandles({
      candles: this.candles,
      sourceCandles: this.sourceCandles,
      source: resolution,
      lastTradeId: this.lastAggregateTradeId ?? undefined
    }, latestQuote.price, latestQuote.eventTimeMs);
    this.candles = merged.candles;
    this.sourceCandles = merged.sourceCandles;
    this.stats &&= {
      ...this.stats,
      lastPrice: latestQuote.price,
      midPrice: latestQuote.price,
      markPrice: this.selectedMarketType === "spot" ? latestQuote.price : this.stats.markPrice
    };
    return true;
  }
  commitMarketSnapshot(symbol, marketId, provider, assetClass, marketType, meta, interval, stats, history) {
    this.stats = stats;
    this.candles = history.candles;
    this.sourceCandles = history.sourceCandles;
    this.lastAggregateTradeId = history.lastTradeId ?? null;
    this.loadedSymbol = symbol;
    this.loadedMarketId = marketId;
    this.loadedProvider = provider;
    this.loadedAssetClass = assetClass;
    this.loadedMarketType = marketType;
    this.loadedMarketMeta = meta;
    this.loadedInterval = interval;
    this.reconcileCurrentLivePrice();
    this.updateStatsUi();
    this.updateChartData({
      resetViewport: true
    });
  }
  currentMarketCandleCacheKey() {
    return buildCandleCacheKey({
      provider: this.loadedProvider,
      symbol: this.loadedSymbol,
      assetClass: this.loadedAssetClass,
      interval: this.loadedInterval,
      marketType: this.loadedMarketType
    });
  }
  persistCurrentMarketCandleSnapshot() {
    if (this.selectedIndex || this.loadedProvider === "binance" && !this.marketHistoryReady || !this.stats || !this.candles.length || !this.loadedSymbol || !this.loadedInterval) {
      return;
    }
    const e = this.loadedProvider === "binance" ? lookupCandleResolutionSpec(this.loadedInterval) : {
      targetMs: parseDurationToMs(this.loadedInterval) || 60000,
      sourceInterval: null,
      sourceMs: null
    };
    if (e) {
      writeCandleCacheEntry(this.currentMarketCandleCacheKey(), {
        stats: this.stats,
        candleBatch: {
          candles: this.candles,
          sourceCandles: this.sourceCandles,
          source: e,
          lastTradeId: this.lastAggregateTradeId ?? undefined
        }
      });
      this.lastCandleCachePersistAt = Date.now();
    }
  }
  scheduleCurrentMarketCandlePersistence() {
    if (this.disposed || this.candleCachePersistTimer !== null) {
      return;
    }
    const e = Math.max(1500, 15000 - (Date.now() - this.lastCandleCachePersistAt));
    this.candleCachePersistTimer = window.setTimeout(() => {
      this.candleCachePersistTimer = null;
      if (!this.disposed) {
        this.persistCurrentMarketCandleSnapshot();
      }
    }, e);
  }
  async prefetchFavoriteCandleSnapshots() {
    if (this.favoriteCandlePrefetchStarted || this.disposed) {
      return;
    }
    this.favoriteCandlePrefetchStarted = true;
    const e = [...this.favoriteMarketRecords.values()].filter(n => n.provider === "binance" && this.favoriteSymbols.has(n.id)).slice(0, 4);
    for (const n of e) {
      const i = this.activeInterval;
      const r = n.marketType === "spot" ? "spot" : "perpetual";
      if (this.disposed) {
        return;
      }
      if (readRateLimitCooldownMs(Date.now(), r) > 0) {
        continue;
      }
      const a = buildCandleCacheKey({
        provider: n.provider,
        symbol: n.symbol,
        assetClass: n.assetClass,
        interval: i,
        marketType: n.marketType
      });
      if (!readCandleCacheEntry(a)) {
        try {
          const o = await fetchKlineCandles(n.symbol, i, 500, Date.now(), r, this.marketDataRequestAbortController?.signal, {
            demand: "prefetch"
          });
          if (!o.candles.length || !hasCandleTimeGap(o.candles, i)) {
            continue;
          }
          writeCandleCacheEntry(a, {
            stats: createSeedQuoteState(n.symbol, o.candles),
            candleBatch: o
          });
        } catch {}
        await new Promise(o => window.setTimeout(o, 0));
      }
    }
  }
  /**
   * Reload the full market pipeline for the current selection: cached snapshot
   * first for instant paint, then live Binance streams plus REST fallbacks.
   * `preserveChart` keeps the existing series while the new batch loads.
   */
  async restartMarketData(restartOptions = {}) {
    if (this.selectedIndex) {
      return this.restartIndexData();
    }
    const loadGeneration = ++this.loadGeneration;
    this.marketDataRequestAbortController?.abort();
    const aborter = new AbortController();
    this.marketDataRequestAbortController = aborter;
    const abortSignal = aborter.signal;
    const requestSymbol = this.selectedSymbol;
    const requestMarketId = this.selectedMarketId;
    const requestProvider = this.selectedProvider;
    const requestAssetClass = this.selectedAssetClass;
    const requestMarketType = this.selectedMarketType;
    const requestMarketMeta = this.selectedMarketMeta ? {
      ...this.selectedMarketMeta
    } : null;
    const requestInterval = this.activeInterval;
    const cacheKey = buildCandleCacheKey({
      provider: requestProvider,
      symbol: requestSymbol,
      assetClass: requestAssetClass,
      interval: requestInterval,
      marketType: requestMarketType
    });
    const cachedEntry = readCandleCacheEntry(cacheKey);
    const hasUsableCache = cachedEntry && cachedEntry.candleBatch.candles.length > 0 && hasCandleTimeGap(cachedEntry.candleBatch.candles, requestInterval) && (requestProvider !== "binance" || areCandlesFresh(cachedEntry.candleBatch));
    const needsBinanceRefresh = requestProvider === "binance" && (!hasUsableCache || cachedEntry.candleBatch.candles.length < 100 || isCandleTailStale(cachedEntry.candleBatch.candles, requestInterval));
    let usedCacheSnapshot = false;
    let socketStarted = false;
    const preserveChart = restartOptions.preserveChart === true && this.candles.length > 0;
    if (this.marketRateLimitRetryTimer !== null) {
      window.clearTimeout(this.marketRateLimitRetryTimer);
      this.marketRateLimitRetryTimer = null;
    }
    this.loadingHistory = false;
    if (this.historyCooldownTimer !== null) {
      window.clearTimeout(this.historyCooldownTimer);
      this.historyCooldownTimer = null;
    }
    if (this.candleCachePersistTimer !== null) {
      window.clearTimeout(this.candleCachePersistTimer);
      this.candleCachePersistTimer = null;
      this.persistCurrentMarketCandleSnapshot();
    }
    this.closeSocket();
    this.cancelScheduledLiveChartPaint();
    if (this.pollTimer !== null) {
      window.clearInterval(this.pollTimer);
      this.pollTimer = null;
    }
    if (this.candlePollTimer !== null) {
      window.clearInterval(this.candlePollTimer);
      this.candlePollTimer = null;
    }
    this.setLoading(true);
    this.hideCrosshairTimeLabel();
    this.hideCrosshairPriceLabel();
    this.currentPriceElement.hidden = true;
    this.hideCandleCountdown();
    this.stats = null;
    this.candles = [];
    this.sourceCandles = [];
    this.marketHistoryReady = false;
    this.lastAggregateTradeId = null;
    if (preserveChart) {
      this.chartCandles = [];
    } else {
      this.clearChart();
    }
    this.clearMarketError();
    if (hasUsableCache) {
      this.commitMarketSnapshot(requestSymbol, requestMarketId, requestProvider, requestAssetClass, requestMarketType, requestMarketMeta, requestInterval, cachedEntry.stats, cachedEntry.candleBatch);
      usedCacheSnapshot = true;
      this.marketHistoryReady = !needsBinanceRefresh;
      this.setLoading(false);
    }
    if (requestProvider === "binance") {
      this.connectSocket(loadGeneration);
      socketStarted = true;
    }
    try {
      const {
        stats: fetchedStats,
        candleBatch: fetchedBatch
      } = PUBLIC_MARKET_PROVIDERS.has(requestProvider) ? await this.fetchPublicSnapshot(requestProvider, requestSymbol, requestAssetClass, requestMarketType, requestInterval) : await (async () => {
        const baseBatch = hasUsableCache ? cachedEntry.candleBatch : null;
        const liveFresh = baseBatch && !needsBinanceRefresh ? isLiveCandleFresh(baseBatch) : false;
        const mergedBatch = baseBatch && liveFresh ? k$(baseBatch, await fetchCandlesForResolution(requestSymbol, requestInterval, findCandleRefreshWatermark(baseBatch), baseBatch.lastTradeId === undefined ? undefined : baseBatch.lastTradeId + 1, requestMarketType === "spot" ? "spot" : "perpetual", abortSignal), {
          candleLimit: 500
        }) : await fetchKlineCandles(requestSymbol, requestInterval, 500, Date.now(), requestMarketType === "spot" ? "spot" : "perpetual", abortSignal, {});
        if (!mergedBatch.candles.length) {
          throw new Error("未返回可用 K 线数据");
        }
        if (!hasCandleTimeGap(mergedBatch.candles, requestInterval)) {
          throw new Error(`返回的 K 线周期与所选周期 ${requestInterval} 不一致`);
        }
        return {
          stats: createSeedQuoteState(requestSymbol, mergedBatch.candles),
          candleBatch: mergedBatch
        };
      })();
      let finalBatch = fetchedBatch;
      if (requestProvider === "binance" && loadGeneration === this.loadGeneration && this.loadedMarketId === requestMarketId && this.loadedInterval === requestInterval && this.candles.length) {
        const resolutionSpec = lookupCandleResolutionSpec(requestInterval);
        if (resolutionSpec) {
          finalBatch = k$(fetchedBatch, {
            candles: this.candles,
            sourceCandles: this.sourceCandles,
            source: resolutionSpec,
            lastTradeId: this.lastAggregateTradeId ?? undefined
          }, {
            candleLimit: 500,
            closedCandleAuthority: "current"
          });
        }
      }
      const finalStats = requestProvider === "binance" ? createSeedQuoteState(requestSymbol, finalBatch.candles) : fetchedStats;
      writeCandleCacheEntry(cacheKey, {
        stats: finalStats,
        candleBatch: finalBatch
      });
      this.lastCandleCachePersistAt = Date.now();
      if (this.disposed || loadGeneration !== this.loadGeneration) {
        return;
      }
      this.marketHistoryReady = true;
      this.commitMarketSnapshot(requestSymbol, requestMarketId, requestProvider, requestAssetClass, requestMarketType, requestMarketMeta, requestInterval, finalStats, finalBatch);
      this.setLoading(false);
    } catch (loadError) {
      if (this.disposed || loadGeneration !== this.loadGeneration) {
        return;
      }
      console.error("加载实时行情失败", loadError);
      if (usedCacheSnapshot) {
        this.setLoading(false);
        this.clearMarketError();
      } else {
        this.setLoading(false);
        this.stats = null;
        this.candles = [];
        this.sourceCandles = [];
        this.lastAggregateTradeId = null;
        this.clearChart();
        const fallback = buildUnavailableSymbolFallback(requestProvider, loadError);
        this.errorElement.textContent = fallback.message;
        this.errorElement.dataset.marketAction = fallback.action;
        if (fallback.ariaLabel) {
          this.errorElement.setAttribute("aria-label", fallback.ariaLabel);
        } else {
          this.errorElement.removeAttribute("aria-label");
        }
        this.errorElement.hidden = false;
        if (fallback.action === "open-default-market") {
          return;
        }
        const cooldownMs = requestProvider === "binance" ? readRateLimitCooldownMs(Date.now(), requestMarketType) : 0;
        if (cooldownMs > 0) {
          this.marketRateLimitRetryTimer = window.setTimeout(() => {
            this.marketRateLimitRetryTimer = null;
            if (!this.disposed && loadGeneration === this.loadGeneration) {
              this.restartMarketData({
                preserveChart: true
              });
            }
          }, cooldownMs + RATE_LIMIT_RETRY_JITTER_MS);
        }
      }
    }
    if (!this.disposed && loadGeneration === this.loadGeneration) {
      if (this.candles.length) {
        this.prefetchFavoriteCandleSnapshots();
      }
      if (this.selectedProvider === "binance" && !socketStarted) {
        this.connectSocket(loadGeneration);
      }
      if (this.selectedProvider === "binance") {
        this.refreshSnapshot(loadGeneration);
      }
      // Binance 实时流健康时由 WS 供数、不打 REST；流被网络限速/阻断时
      // 自动退化为 1 秒级快照 + 2 秒级 K 线兜底，保证选中图表持续刷新。
      this.pollTimer = window.setInterval(() => {
        if (this.selectedProvider === "binance" && this.binanceSocketLive()) {
          return;
        }
        this.refreshSnapshot(loadGeneration);
      }, 1000);
      this.candlePollTimer = window.setInterval(() => this.refreshMarketDataFallback(loadGeneration), this.selectedProvider === "binance" ? 2000 : 60000);
    }
  }
  binanceSocketLive() {
    if (this.selectedProvider !== "binance") {
      return false;
    }
    const lastActivity = lookupCandleResolutionSpec(this.activeInterval)?.sourceInterval ? this.marketKlineLastActivityAt : this.marketSocketLastActivityAt;
    return lastActivity > 0 && Date.now() - lastActivity < QUOTE_FRESHNESS_WINDOW_MS;
  }
  refreshMarketDataFallback(loadGeneration) {
    if (this.disposed || loadGeneration !== this.loadGeneration) {
      return;
    }
    if (this.selectedProvider !== "binance") {
      this.refreshLiveCandle(loadGeneration);
      return;
    }
    if (readRateLimitCooldownMs(Date.now(), this.selectedMarketType) > 0) {
      return;
    }
    if (!this.marketHistoryReady) {
      this.refreshLiveCandle(loadGeneration);
      return;
    }
    const lastActivity = lookupCandleResolutionSpec(this.activeInterval)?.sourceInterval ? this.marketKlineLastActivityAt : this.marketSocketLastActivityAt;
    const idleMs = Date.now() - lastActivity;
    if (!(lastActivity > 0) || !(idleMs < QUOTE_FRESHNESS_WINDOW_MS)) {
      this.refreshLiveCandle(loadGeneration);
    }
  }
  async refreshSnapshot(loadGeneration) {
    if (this.chartInteracting) {
      return;
    }
    if ((this.selectedProvider !== "binance" || !(readRateLimitCooldownMs(Date.now(), this.selectedMarketType) > 0)) && this.refreshingSnapshotGeneration !== loadGeneration) {
      this.refreshingSnapshotGeneration = loadGeneration;
      try {
        if (this.selectedProvider !== "binance") {
          const quoteBridge = window.veluneDesktop.getPublicMarketQuotes;
          if (!quoteBridge) {
            return;
          }
          const quoteResponse = await quoteBridge({
            provider: this.selectedProvider,
            items: [{
              symbol: this.selectedSymbol,
              marketType: this.selectedMarketType,
              type: this.selectedMarketMeta?.type,
              exchange: this.selectedMarketMeta?.exchange,
              country: this.selectedMarketMeta?.country
            }],
            fast: true
          });
          if (this.disposed || loadGeneration !== this.loadGeneration || quoteResponse?.ok !== true) {
            return;
          }
          const quote = Array.isArray(quoteResponse.quotes) ? quoteResponse.quotes[0] : null;
          if (!quote || quote.unavailable === true || !this.stats) {
            return;
          }
          this.stats = {
            ...this.stats,
            lastPrice: Number(quote.current || this.stats.lastPrice || this.stats.midPrice),
            markPrice: Number(quote.current || this.stats.markPrice),
            midPrice: Number(quote.current || this.stats.midPrice),
            prevDayPrice: Number(quote.previousClose || this.stats.prevDayPrice)
          };
          this.updateStatsUi();
          this.scheduleCurrentMarketCandlePersistence();
          return;
        }
        const receivedAt = Date.now();
        const ticker = await fetchTickerSnapshot(this.selectedSymbol, this.selectedMarketType === "spot" ? "spot" : "perpetual");
        if (this.disposed || loadGeneration !== this.loadGeneration) {
          return;
        }
        this.stats = ticker;
        this.recordLatestLivePrice(this.selectedMarketId, ticker.midPrice, receivedAt);
        if (this.reconcileCurrentLivePrice()) {
          this.scheduleLiveChartPaint();
        }
        this.reconcileCurrentLivePrice();
        this.updateStatsUi();
        this.scheduleCurrentMarketCandlePersistence();
      } catch {} finally {
        if (this.refreshingSnapshotGeneration === loadGeneration) {
          this.refreshingSnapshotGeneration = null;
        }
      }
    }
  }
  async refreshLiveCandle(loadGeneration) {
    if (this.chartInteracting) {
      return;
    }
    if ((this.selectedProvider !== "binance" || !(readRateLimitCooldownMs(Date.now(), this.selectedMarketType) > 0)) && this.refreshingLiveCandleGeneration !== loadGeneration) {
      this.refreshingLiveCandleGeneration = loadGeneration;
      try {
        if (this.selectedProvider === "binance" && !this.marketHistoryReady) {
          await this.recoverMarketHistory(loadGeneration);
          return;
        }
        if (this.selectedProvider !== "binance") {
          const candleBridge = window.veluneDesktop.getPublicMarketCandles;
          if (!candleBridge) {
            return;
          }
          const candleResponse = await candleBridge({
            provider: this.selectedProvider,
            symbol: this.selectedSymbol,
            assetClass: this.selectedAssetClass,
            marketType: this.selectedMarketType,
            type: this.selectedMarketMeta?.type,
            resolution: this.activeInterval,
            count: 6,
            endTime: Date.now()
          });
          if (this.disposed || loadGeneration !== this.loadGeneration || candleResponse?.ok !== true) {
            return;
          }
          const wasEmpty = this.candles.length === 0;
          this.candles = mergeCandleSeriesByTime(this.candles, this.normalizeRemoteCandles(candleResponse.candles));
          if (this.candles.length) {
            this.commitLoadedSelection();
          }
          this.updateChartData({
            resetViewport: wasEmpty
          });
          this.scheduleCurrentMarketCandlePersistence();
          return;
        }
        const resolutionSpec = lookupCandleResolutionSpec(this.activeInterval);
        if (!resolutionSpec) {
          return;
        }
        const refreshWatermark = findCandleRefreshWatermark({
          candles: this.candles,
          sourceCandles: this.sourceCandles,
          source: resolutionSpec,
          lastTradeId: this.lastAggregateTradeId ?? undefined
        });
        const fetchedResolution = await fetchCandlesForResolution(this.selectedSymbol, this.activeInterval, refreshWatermark, this.lastAggregateTradeId === null ? undefined : this.lastAggregateTradeId + 1, this.selectedMarketType === "spot" ? "spot" : "perpetual", this.marketDataRequestAbortController?.signal);
        if (this.disposed || loadGeneration !== this.loadGeneration) {
          return;
        }
        if (fetchedResolution.lastTradeId !== undefined) {
          this.lastAggregateTradeId = Math.max(this.lastAggregateTradeId ?? fetchedResolution.lastTradeId, fetchedResolution.lastTradeId);
        }
        const wasEmptyBefore = this.candles.length === 0;
        if (fetchedResolution.source.sourceInterval && fetchedResolution.source.sourceMs) {
          this.sourceCandles = mergeCandleSeriesByTime(this.sourceCandles, fetchedResolution.sourceCandles);
          this.candles = fetchedResolution.source.sourceMs === fetchedResolution.source.targetMs ? [...this.sourceCandles] : resampleCandlesToResolution(this.sourceCandles, fetchedResolution.source.targetMs, fetchedResolution.source.sourceInterval);
        } else {
          this.candles = mergeCandleSeriesByTime(this.candles, fetchedResolution.candles);
        }
        if (this.candles.length) {
          this.commitLoadedSelection();
        }
        this.reconcileCurrentLivePrice();
        this.updateChartData({
          resetViewport: wasEmptyBefore
        });
        this.scheduleCurrentMarketCandlePersistence();
      } catch {} finally {
        if (this.refreshingLiveCandleGeneration === loadGeneration) {
          this.refreshingLiveCandleGeneration = null;
        }
      }
    }
  }
  async recoverMarketHistory(loadGeneration) {
    const fetched = await fetchKlineCandles(this.selectedSymbol, this.activeInterval, 500, Date.now(), this.selectedMarketType === "spot" ? "spot" : "perpetual", this.marketDataRequestAbortController?.signal, {
      forceFresh: true
    });
    if (this.disposed || loadGeneration !== this.loadGeneration || !fetched.candles.length || !hasCandleTimeGap(fetched.candles, this.activeInterval)) {
      return;
    }
    const merged = k$(fetched, {
      candles: this.candles,
      sourceCandles: this.sourceCandles,
      source: fetched.source,
      lastTradeId: this.lastAggregateTradeId ?? undefined
    }, {
      candleLimit: 500,
      closedCandleAuthority: "current"
    });
    this.candles = merged.candles;
    this.sourceCandles = merged.sourceCandles;
    this.lastAggregateTradeId = merged.lastTradeId ?? null;
    this.stats = createSeedQuoteState(this.selectedSymbol, this.candles);
    this.commitLoadedSelection();
    this.marketHistoryReady = true;
    this.reconcileCurrentLivePrice();
    this.updateStatsUi();
    this.updateChartData({
      resetViewport: true
    });
    this.scheduleCurrentMarketCandlePersistence();
  }
  async connectSocket(loadGeneration) {
    if (this.disposed || loadGeneration !== this.loadGeneration || this.selectedProvider !== "binance") {
      return;
    }
    const marketKind = this.selectedMarketType === "spot" ? "spot" : "perpetual";
    const resolutionSpec = lookupCandleResolutionSpec(this.activeInterval);
    const lowerSymbol = this.selectedSymbol.toLowerCase();
    const streamNames = [`${lowerSymbol}@ticker`, `${lowerSymbol}@aggTrade`];
    if (marketKind === "perpetual") {
      streamNames.unshift(`${lowerSymbol}@markPrice@1s`);
    }
    if (resolutionSpec?.sourceInterval) {
      streamNames.push(`${lowerSymbol}@kline_${resolutionSpec.sourceInterval}`);
    }
    let subscription;
    try {
      subscription = await wq(marketKind, streamNames, streamEvent => {
        if (!this.disposed && loadGeneration === this.loadGeneration) {
          if (streamEvent?.type === "health") {
            if (streamEvent.status === "connected") {
              const needsBackfill = this.marketSocketNeedsBackfill;
              this.marketSocketLastActivityAt = Date.now();
              this.marketSocketNeedsBackfill = false;
              if (needsBackfill) {
                this.refreshLiveCandle(loadGeneration);
              }
            } else if (streamEvent.status === "reconnecting") {
              this.marketSocketLastActivityAt = 0;
              this.marketKlineLastActivityAt = 0;
              this.marketSocketNeedsBackfill = true;
            }
            return;
          }
          if (streamEvent?.type === "data") {
            this.marketSocketLastActivityAt = Date.now();
            this.handleSocketMessage(streamEvent.data);
          }
        }
      });
    } catch {
      if (!this.disposed && loadGeneration === this.loadGeneration) {
        this.reconnectTimer = window.setTimeout(() => {
          this.connectSocket(loadGeneration);
        }, SOCKET_RECONNECT_DELAY_MS);
      }
      return;
    }
    if (this.disposed || loadGeneration !== this.loadGeneration || this.selectedProvider !== "binance") {
      unsubscribeBinanceStreamById(subscription.subscriptionId);
      return;
    }
    this.marketStreamSubscriptionId = subscription.subscriptionId;
  }
  handleSocketMessage(message) {
    const payload = message?.data?.e ? message.data : message;
    if (!payload.s || payload.s === this.selectedSymbol) {
      if (payload.e === "markPriceUpdate" && this.stats) {
        this.stats = {
          ...this.stats,
          markPrice: Number(payload.p || this.stats.markPrice),
          fundingRate: Number(payload.r || this.stats.fundingRate),
          nextFundingTime: Number(payload.T || this.stats.nextFundingTime)
        };
        this.scheduleLiveChartPaint();
        this.scheduleCurrentMarketCandlePersistence();
        return;
      }
      if (payload.e === "24hrTicker") {
        const latestPrice = Number(payload.c || this.stats?.midPrice || 0);
        this.recordLatestLivePrice(this.selectedMarketId, latestPrice, payload.E);
        this.stats &&= {
          ...this.stats,
          lastPrice: latestPrice,
          markPrice: this.selectedMarketType === "spot" ? latestPrice : this.stats.markPrice,
          midPrice: latestPrice,
          prevDayPrice: Number(payload.o || this.stats.prevDayPrice),
          volume24h: Number(payload.q || this.stats.volume24h)
        };
        this.reconcileCurrentLivePrice();
        this.scheduleLiveChartPaint();
        this.scheduleCurrentMarketCandlePersistence();
        return;
      }
      if (payload.e === "kline" && payload.k) {
        this.marketKlineLastActivityAt = Date.now();
        this.updateFromBinanceKline(payload.k, payload.E);
        return;
      }
      if (payload.e === "aggTrade") {
        this.updateFromBinanceTrade(payload);
      }
    }
  }
  updateFromBinanceKline(klinePayload, eventTimeMs = Date.now()) {
    const resolutionSpec = lookupCandleResolutionSpec(this.activeInterval);
    if (!resolutionSpec?.sourceInterval || klinePayload.s !== this.selectedSymbol || klinePayload.i !== resolutionSpec.sourceInterval || Number(klinePayload.t) <= 0 || (klinePayload.x !== true && this.recordLatestLivePrice(this.selectedMarketId, Number(klinePayload.c || 0), eventTimeMs), this.loadedMarketId !== this.selectedMarketId || this.loadedInterval !== this.activeInterval)) {
      return;
    }
    const sourceCandle = {
      time: Math.floor(Number(klinePayload.t) / 1000),
      open: Number(klinePayload.o || 0),
      high: Number(klinePayload.h || 0),
      low: Number(klinePayload.l || 0),
      close: Number(klinePayload.c || 0),
      volume: Number(klinePayload.v || 0),
      closed: klinePayload.x === true
    };
    this.applyLiveSourceCandle(sourceCandle, resolutionSpec);
    this.reconcileCurrentLivePrice();
    this.commitLoadedSelection();
    this.scheduleLiveChartPaint();
    this.scheduleCurrentMarketCandlePersistence();
  }
  upsertLiveCandle(series, nextCandle) {
    const lastCandle = series.at(-1);
    if (lastCandle?.time === nextCandle.time) {
      series[series.length - 1] = preferClosedCandle(lastCandle, nextCandle);
      return series;
    } else if (!lastCandle || nextCandle.time > lastCandle.time) {
      series.push(nextCandle);
      return series;
    } else {
      return mergeCandleSeriesByTime(series, [nextCandle]);
    }
  }
  applyLiveSourceCandle(sourceCandle, resolutionSpec) {
    this.sourceCandles = this.upsertLiveCandle(this.sourceCandles, sourceCandle);
    if (resolutionSpec.sourceMs === resolutionSpec.targetMs) {
      this.candles = this.upsertLiveCandle(this.candles, {
        ...sourceCandle
      });
      return;
    }
    const bucketTime = vp(sourceCandle.time * 1000, resolutionSpec.targetMs, resolutionSpec.sourceInterval) / 1000;
    const bucketCandles = [];
    for (let index = this.sourceCandles.length - 1; index >= 0; index -= 1) {
      const entry = this.sourceCandles[index];
      if (entry.time < bucketTime) {
        break;
      }
      if (entry.time < bucketTime + resolutionSpec.targetMs / 1000) {
        bucketCandles.unshift(entry);
      }
    }
    const resampled = resampleCandlesToResolution(bucketCandles, resolutionSpec.targetMs, resolutionSpec.sourceInterval).at(-1);
    if (resampled) {
      this.candles = this.upsertLiveCandle(this.candles, resampled);
    }
  }
  updateFromBinanceTrade(tradePayload) {
    const resolutionSpec = lookupCandleResolutionSpec(this.activeInterval);
    const tradeTime = Number(tradePayload.T || 0);
    const tradePrice = Number(tradePayload.p || 0);
    const tradeQty = Number(tradePayload.q || 0);
    const tradeId = Number(tradePayload.a || 0);
    if (!resolutionSpec || tradeTime <= 0 || !Number.isFinite(tradePrice) || tradePrice <= 0 || !this.recordLatestLivePrice(this.selectedMarketId, tradePrice, Number(tradePayload.E || tradeTime)) || this.loadedMarketId !== this.selectedMarketId || this.loadedInterval !== this.activeInterval) {
      return;
    }
    this.stats &&= {
      ...this.stats,
      lastPrice: tradePrice,
      midPrice: tradePrice,
      markPrice: this.selectedMarketType === "spot" ? tradePrice : this.stats.markPrice
    };
    if (Number.isFinite(tradeId) && tradeId > 0) {
      this.lastAggregateTradeId = Math.max(this.lastAggregateTradeId ?? tradeId, tradeId);
    }
    if (resolutionSpec.sourceInterval) {
      const sourceMs = Number(resolutionSpec.sourceMs || 0);
      if (sourceMs <= 0) {
        return;
      }
      const bucketTime = vp(tradeTime, sourceMs, resolutionSpec.sourceInterval) / 1000;
      const lastSource = this.sourceCandles.at(-1);
      if (lastSource?.time === bucketTime && lastSource.closed === true) {
        return;
      }
      const nextSource = lastSource?.time === bucketTime ? {
        ...lastSource,
        high: Math.max(lastSource.high, tradePrice),
        low: Math.min(lastSource.low, tradePrice),
        close: tradePrice,
        closed: false
      } : {
        time: bucketTime,
        open: tradePrice,
        high: tradePrice,
        low: tradePrice,
        close: tradePrice,
        volume: tradeQty,
        closed: false
      };
      this.applyLiveSourceCandle(nextSource, resolutionSpec);
      this.commitLoadedSelection();
      this.scheduleLiveChartPaint();
      this.scheduleCurrentMarketCandlePersistence();
      return;
    }
    const bucketTime = vp(tradeTime, resolutionSpec.targetMs, resolutionSpec.sourceInterval) / 1000;
    const lastCandle = this.candles.at(-1);
    const matchingCandle = lastCandle?.time === bucketTime ? lastCandle : this.candles.find(entry => entry.time === bucketTime);
    if (d) {
      if (d.closed === true) {
        return;
      }
      d.high = Math.max(d.high, r);
      d.low = Math.min(d.low, r);
      d.close = r;
      d.volume = Number(d.volume || 0) + a;
      d.closed = false;
    } else if (!c || s > c.time) {
      this.candles.push({
        time: s,
        open: r,
        high: r,
        low: r,
        close: r,
        volume: a,
        closed: false
      });
    } else {
      this.candles = mergeCandleSeriesByTime(this.candles, [{
        time: s,
        open: r,
        high: r,
        low: r,
        close: r,
        volume: a,
        closed: false
      }]);
    }
    this.commitLoadedSelection();
    this.scheduleLiveChartPaint();
    this.scheduleCurrentMarketCandlePersistence();
  }
  scheduleLiveChartPaint() {
    if (this.disposed || this.liveChartPaintTimer !== null || this.liveChartPaintFrame !== null) {
      return;
    }
    const e = () => {
      if (!this.disposed) {
        this.updateStatsUi();
        if (Date.now() - this.lastLiveChartFullRefreshAt >= LIVE_CHART_FULL_REFRESH_INTERVAL_MS) {
          this.updateChartData();
          return;
        }
        this.paintLatestCandle();
      }
    };
    if (document.hidden) {
      this.liveChartPaintTimer = window.setTimeout(() => {
        this.liveChartPaintTimer = null;
        e();
      }, BACKGROUND_REPAINT_DELAY_MS);
      return;
    }
    this.liveChartPaintFrame = window.requestAnimationFrame(() => {
      this.liveChartPaintFrame = null;
      e();
    });
  }
  paintLatestCandle() {
    if (!this.chart || !this.candleSeries) {
      return;
    }
    const e = this.candles.at(-1);
    if (!e) {
      return;
    }
    const n = this.chartCandles.at(-1);
    if (n?.time === e.time) {
      this.chartCandles[this.chartCandles.length - 1] = {
        ...e
      };
    } else if (!n || e.time > n.time) {
      this.chartCandles.push({
        ...e
      });
    } else {
      this.chartCandles = mergeCandleSeriesByTime(this.chartCandles, [{
        ...e
      }]);
    }
    const i = this.trendBandEnabled ? classifyEmaTrendRegime(this.chartCandles) : null;
    const r = i || this.chartSettings.chartStyle === "heikin-ashi" ? this.chartCandles : this.chartSettings.chartStyle === "hlc" ? this.chartCandles.slice(-2) : [e];
    const a = this.primarySeriesData(r, i).at(-1);
    if (a) {
      updateLastCandleIfChanged(this.candleSeries, a);
      this.syncCurrentPriceLine(e);
      this.renderLatestOhlc();
      this.clearMarketError();
      this.updateCountdown();
      this.extremaOverlay?.update();
      this.chartNavigation?.schedule();
    }
  }
  syncCurrentPriceLine(latestCandle) {
    if (!this.candleSeries) {
      return;
    }
    if (!this.chartSettings.showPriceLine) {
      if (this.priceLine) {
        this.candleSeries.removePriceLine(this.priceLine);
      }
      this.priceLine = null;
      return;
    }
    const lineColor = latestCandle.close >= latestCandle.open ? this.chartSettings.risingColor : this.chartSettings.fallingColor;
    const lineOptions = {
      price: latestCandle.close,
      color: lineColor,
      lineWidth: 1,
      lineStyle: oa.Dashed,
      axisLabelVisible: false,
      title: "",
      axisLabelColor: lineColor,
      axisLabelTextColor: "#ffffff"
    };
    if (this.priceLine) {
      this.priceLine.applyOptions(lineOptions);
    } else {
      this.priceLine = this.candleSeries.createPriceLine(lineOptions);
    }
  }
  commitLoadedSelection() {
    this.loadedSymbol = this.selectedSymbol;
    this.loadedMarketId = this.selectedMarketId;
    this.loadedProvider = this.selectedProvider;
    this.loadedAssetClass = this.selectedAssetClass;
    this.loadedMarketType = this.selectedMarketType;
    this.loadedMarketMeta = this.selectedMarketMeta ? {
      ...this.selectedMarketMeta
    } : null;
    this.loadedInterval = this.activeInterval;
  }
  updateStatsUi() {
    if (!this.stats) {
      return;
    }
    this.applyMarketPriceFormat(this.stats.markPrice);
    const priceChange = this.stats.markPrice - this.stats.prevDayPrice;
    const changePercent = this.stats.prevDayPrice ? priceChange / this.stats.prevDayPrice * 100 : 0;
    const pricePrecision = cloneDefaultPriceFormat(this.stats.markPrice).precision;
    const currencyPrefix = !this.selectedIndex && this.selectedProvider === "binance" ? "$" : "";
    this.setStat("mark", `${currencyPrefix}${formatFixedDecimals(this.stats.markPrice, pricePrecision)}`);
    this.setStat("change", `${priceChange >= 0 ? "+" : "-"}${currencyPrefix}${formatFixedDecimals(Math.abs(priceChange), pricePrecision)} (${changePercent >= 0 ? "+" : ""}${changePercent.toFixed(2)}%)`, priceChange >= 0 ? "positive" : "negative");
    const listedMarket = this.favoriteTickerMarketsById.get(this.selectedMarketId) || this.watchlistMarketsById.get(this.selectedMarketId);
    if (listedMarket && this.loadedMarketId === this.selectedMarketId) {
      const livePrice = this.selectedMarketType === "spot" ? this.stats.markPrice : this.stats.midPrice;
      listedMarket.markPrice = livePrice;
      listedMarket.changePercent = this.stats.prevDayPrice > 0 ? (livePrice - this.stats.prevDayPrice) / this.stats.prevDayPrice * 100 : 0;
      listedMarket.quoteAvailable = livePrice > 0;
      if (this.stats.prevDayPrice > 0) {
        this.favoriteTickerOpenPricesById.set(listedMarket.id, this.stats.prevDayPrice);
      }
      this.scheduleFavoriteTickerPaint();
    }
    this.updateCountdown();
  }
  applyMarketPriceFormat(forPrice) {
    const priceFormat = cloneDefaultPriceFormat();
    const formatKey = `${priceFormat.precision}:${priceFormat.minMove}`;
    if (this.lastAppliedMarketPriceFormatKey !== formatKey) {
      this.lastAppliedMarketPriceFormatKey = formatKey;
      this.candleSeries?.applyOptions({
        priceFormat
      });
      this.bandUpperSeries?.applyOptions({
        priceFormat
      });
      this.bandLowerSeries?.applyOptions({
        priceFormat
      });
      this.mainIndicatorSeries.forEach(seriesGroup => {
        seriesGroup.forEach(series => series.applyOptions({
          priceFormat
        }));
      });
    }
  }
  updateCountdown() {
    if (this.selectedIndex) {
      this.hideCandleCountdown();
      return;
    }
    const latestCandle = this.chartCandles[this.chartCandles.length - 1];
    const intervalMs = parseDurationToMs(this.activeInterval);
    if (this.chartSettings.showCountdown && latestCandle && intervalMs !== null && intervalMs > 0) {
      const secondsLeft = Math.max(Math.ceil((latestCandle.time * 1000 + intervalMs - Date.now()) / 1000), 0);
      const hoursLeft = Math.floor(secondsLeft / 3600);
      const minutesLeft = Math.floor(secondsLeft % 3600 / 60);
      const secondsPart = secondsLeft % 60;
      const clockText = [hoursLeft, minutesLeft, secondsPart].map(unit => String(unit).padStart(2, "0")).join(":");
      if (this.candleCountdownElement.textContent !== clockText) {
        this.candleCountdownElement.textContent = clockText;
      }
      const isoDuration = `PT${secondsLeft}S`;
      if (this.candleCountdownElement.dateTime !== isoDuration) {
        this.candleCountdownElement.dateTime = isoDuration;
      }
      const countdownLabel = `K线结束倒计时 ${hoursLeft}小时${minutesLeft}分${secondsPart}秒`;
      if (this.candleCountdownElement.getAttribute("aria-label") !== countdownLabel) {
        this.candleCountdownElement.setAttribute("aria-label", countdownLabel);
      }
    } else {
      this.hideCandleCountdown();
    }
    this.updateCurrentPriceLabel();
    if (this.stats) {
      if (this.selectedProvider !== "binance" || this.selectedMarketType !== "perpetual") {
        this.setStat("funding", "--");
      } else {
        const fundingRate = this.stats.fundingRate;
        this.setStat("funding", `${fundingRate >= 0 ? "+" : ""}${(fundingRate * 100).toFixed(4)}% / ${formatDurationHms(Date.now(), this.stats.nextFundingTime)}`, fundingRate >= 0 ? "positive" : "negative");
      }
    }
  }
  setStat(statKey, textValue, tone) {
    const statElement = this.host.querySelector(`[data-market-stat="${statKey}"]`);
    if (statElement) {
      if (statElement.textContent !== textValue) {
        statElement.textContent = textValue;
      }
      statElement.classList.toggle("positive", tone === "positive");
      statElement.classList.toggle("negative", tone === "negative");
    }
  }
  chartPriceScaleMode() {
    if (this.chartSettings.priceScaleMode === "logarithmic") {
      return Eo.Logarithmic;
    } else if (this.chartSettings.priceScaleMode === "percentage") {
      return Eo.Percentage;
    } else {
      return Eo.Normal;
    }
  }
  addPrimarySeries() {
    if (!this.chart) {
      return;
    }
    this.lastAppliedMarketPriceFormatKey = null;
    const e = {
      priceFormat: {
        ...DEFAULT_PRICE_FORMAT
      },
      priceLineVisible: false,
      lastValueVisible: false
    };
    if (this.chartSettings.chartStyle === "bars") {
      this.candleSeries = this.chart.addSeries(dj, {
        ...e,
        upColor: this.chartSettings.risingColor,
        downColor: this.chartSettings.fallingColor,
        openVisible: true,
        thinBars: true
      });
    } else if (this.chartSettings.chartStyle === "close-line") {
      this.candleSeries = this.chart.addSeries(Hl, {
        ...e,
        color: this.chartSettings.risingColor,
        lineWidth: 2,
        crosshairMarkerVisible: true
      });
    } else {
      this.candleSeries = this.chart.addSeries(Wy, {
        ...e,
        upColor: this.chartSettings.hollowRising ? "rgba(0,0,0,0)" : this.chartSettings.risingColor,
        downColor: this.chartSettings.fallingColor,
        borderVisible: this.chartSettings.showCandleBorder,
        borderUpColor: this.chartSettings.risingColor,
        borderDownColor: this.chartSettings.fallingColor,
        wickVisible: this.chartSettings.showWicks,
        wickUpColor: this.chartSettings.risingColor,
        wickDownColor: this.chartSettings.fallingColor
      });
    }
    this.tdMarkers = null;
  }
  applyPrimarySeriesOptions() {
    if (this.candleSeries) {
      if (this.chartSettings.chartStyle === "bars") {
        this.candleSeries.applyOptions({
          upColor: this.chartSettings.risingColor,
          downColor: this.chartSettings.fallingColor
        });
        return;
      }
      if (this.chartSettings.chartStyle === "close-line") {
        this.candleSeries.applyOptions({
          color: this.chartSettings.risingColor
        });
        return;
      }
      this.candleSeries.applyOptions({
        upColor: this.chartSettings.hollowRising ? "rgba(0,0,0,0)" : this.chartSettings.risingColor,
        downColor: this.chartSettings.fallingColor,
        borderVisible: this.chartSettings.showCandleBorder,
        borderUpColor: this.chartSettings.risingColor,
        borderDownColor: this.chartSettings.fallingColor,
        wickVisible: this.chartSettings.showWicks,
        wickUpColor: this.chartSettings.risingColor,
        wickDownColor: this.chartSettings.fallingColor
      });
    }
  }
  rebuildPrimarySeries() {
    if (!this.chart || !this.candleSeries) {
      return;
    }
    const e = this.chart.timeScale().getVisibleLogicalRange();
    if (this.priceLine) {
      this.candleSeries.removePriceLine(this.priceLine);
      this.priceLine = null;
    }
    this.chart.removeSeries(this.candleSeries);
    this.candleSeries = null;
    this.tdMarkers = null;
    this.addPrimarySeries();
    this.updateChartData({
      preserveViewport: true
    });
    if (e) {
      this.chart.timeScale().setVisibleLogicalRange(e);
    }
    this.redrawDrawingControllers();
  }
  primarySeriesData(sourceCandles, candleStates) {
    const styledCandles = this.chartSettings.chartStyle === "heikin-ashi" ? xK(sourceCandles) : this.chartSettings.chartStyle === "hlc" ? kK(sourceCandles) : sourceCandles;
    if (this.chartSettings.chartStyle === "close-line") {
      return styledCandles.map((candle, index) => ({
        time: candle.time + CHART_TIME_OFFSET_SECONDS,
        value: candle.close,
        ...(candleStates?.[index]?.state ? {
          color: TREND_STATE_COLORS[candleStates[index].state]
        } : {})
      }));
    } else {
      return styledCandles.map((candle, index) => {
        const candleState = candleStates?.[index]?.state;
        const stateColor = candleState ? TREND_STATE_COLORS[candleState] : null;
        return {
          time: candle.time + CHART_TIME_OFFSET_SECONDS,
          open: candle.open,
          high: candle.high,
          low: candle.low,
          close: candle.close,
          ...(stateColor ? {
            color: stateColor,
            borderColor: stateColor,
            wickColor: stateColor
          } : {})
        };
      });
    }
  }
  createChart() {
    const e = getChartTheme(isDarkThemeActive());
    const n = this.chartSettings.themes[isDarkThemeActive() ? "dark" : "light"];
    this.chart = oj(this.chartElement, {
      width: Math.max(this.chartElement.clientWidth, 1),
      height: Math.max(this.chartElement.clientHeight, 1),
      layout: {
        background: {
          type: c_.Solid,
          color: n.backgroundColor
        },
        textColor: e.text,
        fontSize: 11,
        fontFamily: UI_FONT_STACK,
        panes: {
          enableResize: true,
          separatorColor: e.paneSeparator,
          separatorHoverColor: e.paneSeparatorHover
        },
        attributionLogo: false
      },
      grid: {
        vertLines: {
          visible: n.verticalGridVisible,
          color: n.verticalGridColor
        },
        horzLines: {
          visible: n.horizontalGridVisible,
          color: n.horizontalGridColor
        }
      },
      crosshair: {
        ...getCrosshairStyle(e),
        vertLine: {
          ...getCrosshairStyle(e).vertLine,
          color: n.crosshairColor,
          labelBackgroundColor: n.crosshairColor
        },
        horzLine: {
          ...getCrosshairStyle(e).horzLine,
          color: n.crosshairColor,
          labelBackgroundColor: n.crosshairColor
        }
      },
      rightPriceScale: {
        mode: this.chartPriceScaleMode(),
        autoScale: true,
        borderColor: e.border,
        ensureEdgeTickMarksVisible: true,
        textColor: e.text,
        scaleMargins: {
          top: this.chartSettings.verticalPaddingPercent / 100,
          bottom: this.chartSettings.verticalPaddingPercent / 100
        }
      },
      timeScale: {
        visible: true,
        borderColor: e.border,
        timeVisible: true,
        secondsVisible: false,
        fixLeftEdge: false,
        fixRightEdge: false,
        tickMarkFormatter: r => formatIndexTimestamp(Number(r), this.activeInterval),
        rightBarStaysOnScroll: this.chartSettings.scaleAnchor === "right"
      },
      ...Tj
    });
    this.bandUpperSeries = this.chart.addSeries(s7, {
      topColor: e.band,
      bottomColor: e.band,
      lineColor: e.bandLine,
      lineWidth: 1,
      priceFormat: {
        ...DEFAULT_PRICE_FORMAT
      },
      priceLineVisible: false,
      lastValueVisible: false,
      crosshairMarkerVisible: false
    });
    this.bandLowerSeries = this.chart.addSeries(s7, {
      topColor: n.backgroundColor,
      bottomColor: n.backgroundColor,
      lineColor: e.bandLine,
      lineWidth: 1,
      priceFormat: {
        ...DEFAULT_PRICE_FORMAT
      },
      priceLineVisible: false,
      lastValueVisible: false,
      crosshairMarkerVisible: false
    });
    this.addPrimarySeries();
    this.extremaOverlay?.destroy();
    this.extremaOverlay = new DrawingLabelOverlay({
      root: this.viewport,
      chartElement: this.chartElement,
      getChart: () => this.chart,
      getSeries: () => this.candleSeries,
      getCandles: () => this.chartCandles,
      formatPrice: formatPriceAdaptive,
      timeOffsetSeconds: CHART_TIME_OFFSET_SECONDS
    });
    this.createMainIndicatorSeries();
    this.chart.subscribeCrosshairMove(this.crosshairFrame.schedule);
    this.chart.timeScale().subscribeVisibleLogicalRangeChange(r => {
      if (!this.resettingChartViewport && !this.updatingChartData && !this.rebuildingIndicatorPanes) {
        if (r?.from < 10) {
          this.loadMoreHistory();
        }
      }
    });
    this.chartNavigation = new ChartNavigation(this.chartElement, () => this.chart, () => this.synchronizeVisibleChartGeometry(), {
      onFocus: r => {
        this.drawingController?.focusPane(r);
        this.indicatorDrawingControllers.forEach(a => a.focusPane(r));
      },
      getCandles: () => this.chartCandles,
      getScaleAnchor: () => this.chartSettings.scaleAnchor,
      getAutoScale: () => this.chartSettings.autoScale,
      getLockedPriceRange: r => computePaddedPriceRange(sliceArrayByVisibleRange(this.chartCandles, r), this.chartSettings.verticalPaddingPercent / 100),
      onAutoScaleChange: r => {
        if (this.chartSettings.autoScale !== r) {
          this.chartSettings.autoScale = r;
                persistChartSettings(window.localStorage, this.chartSettings);
          this.syncChartSettingsControls("autoScale");
          this.splitPanes.forEach(a => a.updateSettings(this.chartSettings, isDarkThemeActive() ? "dark" : "light", false));
        }
      },
      onPriceModeChange: r => {
        this.chartSettings.priceScaleMode = r;
            persistChartSettings(window.localStorage, this.chartSettings);
        this.applyChartTheme(false);
        this.syncChartSettingsControls("priceScaleMode");
      }
    });
    this.resizeObserver = new ResizeObserver(() => {
      const r = this.chartElement.clientWidth;
      const a = this.chartElement.clientHeight;
      if (!(r <= 1) && !(a <= 1)) {
        this.chart?.applyOptions({
          width: r,
          height: a
        });
        window.requestAnimationFrame(() => {
          if (!this.disposed) {
            if (this.initialChartViewportPending) {
              this.applyInitialChartViewport();
            }
            this.positionLayoutPicker();
            this.positionIndicatorLegends();
            this.queueVisiblePriceScaleUpdate();
          }
        });
      }
    });
    this.resizeObserver.observe(this.chartElement);
    const i = new DrawingController({
      host: this.host,
      chartElement: this.chartElement,
      overlay: this.drawingLayer,
      getNavigation: () => this.chartNavigation,
      getChart: () => this.chart,
      getCandleSeries: () => this.candleSeries,
      getMagnetIndicatorSeries: () => this.activeMainIndicators.flatMap(r => this.mainIndicatorSeries.get(r) ?? []),
      getSymbol: () => this.selectedMarketId,
      getInterval: () => this.activeInterval,
      getCandles: () => this.chartCandles,
      getVolumeCandles: () => this.candles,
      volumeFutures: () => this.selectedMarketMeta?.marketType === "perpetual" || this.selectedMarketMeta?.assetClass === "commodity",
      loadVolumeHistory: (r, a) => this.loadDrawingVolumeHistory(this.selectedMarketMeta, r, a),
      timeOffsetSeconds: CHART_TIME_OFFSET_SECONDS,
      storageSessionId: this.drawingStorageSessionId,
      resolveControlTarget: () => this.activeDrawingController ?? this.drawingController,
      onSharedToolStateChanged: (r, a) => this.syncDrawingSharedToolState(r, a),
      onSurfaceFocus: r => this.activateDrawingController(r),
      onDrawingStateChanged: () => {
        this.recordLastDrawingWorkspace();
      },
    });
    this.drawingController = i;
    this.activeDrawingController = i;
    i.setOrderLines(this.displayedOrderLines());
  }
  syncPositionOrderLines(orderList) {
    this.orderLines = pve(orderList);
    this.applyOrderDisplaySettings();
  }
  createMainIndicatorSeries() {
    if (!this.chart) {
      return;
    }
    this.lastAppliedMarketPriceFormatKey = null;
    const palette = getMainIndicatorPalette(isDarkThemeActive());
    const createLine = (color, width = 2) => this.chart?.addSeries(Hl, {
      color,
      lineWidth: width,
      priceFormat: {
        ...DEFAULT_PRICE_FORMAT
      },
      priceLineVisible: false,
      lastValueVisible: false,
      crosshairMarkerVisible: false,
      title: ""
    });
    const createGroup = colors => colors.map((color, index) => createLine(color, index === 1 ? 2 : 1)).filter(Boolean);
    this.mainIndicatorSeries.set("ma", createGroup(palette.ma));
    this.mainIndicatorSeries.set("ema", createGroup(palette.ema));
    this.mainIndicatorSeries.set("boll", createGroup(palette.boll));
    this.mainIndicatorSeries.set("bbi", palette.bbi.map(color => createLine(color)).filter(Boolean));
    this.applyMainIndicatorSeriesOptions();
  }
  applyMainIndicatorSeriesOptions() {
    Object.entries({
      ma: ["short", "medium", "long", "extraLong", "ultraLong"],
      ema: ["short", "medium", "long", "extraLong", "ultraLong"],
      boll: ["upper", "middle", "lower"],
      bbi: ["bbi"]
    }).forEach(([indicatorId, fieldKeys]) => {
      const settings = this.indicatorSettings[buildIndicatorScopeKey("main", indicatorId)];
      this.mainIndicatorSeries.get(indicatorId)?.forEach((series, seriesIndex) => {
        const field = settings?.series[fieldKeys[seriesIndex]];
        if (field) {
          series.applyOptions({
            color: field.color,
            lineWidth: field.lineWidth
          });
        }
      });
    });
  }
  renderVolumeProfile(forceRebuild = false) {
    if (!this.chart || !this.candleSeries || !this.activeMainIndicators.includes("vpvr")) {
      this.invalidateVolumeProfileSnapshot();
      Pk(this.volumeProfileLayer);
      return;
    }
    const vpvrSettings = this.indicatorSettings[buildIndicatorScopeKey("main", "vpvr")];
    const visibleRange = this.chart.timeScale().getVisibleLogicalRange();
    const visibleCandles = sliceArrayByVisibleRange(this.chartCandles, visibleRange);
    if (forceRebuild || this.volumeProfileSnapshot === undefined) {
      this.volumeProfileSnapshot = $5(visibleCandles, vpvrSettings?.parameters[0] ?? 96);
      this.volumeProfileSnapshotCandleCount = visibleCandles.length;
    }
    const plotWidth = Math.max(this.chart.timeScale().width(), 1);
    const paneHeight = Math.max(this.chart.panes()[0]?.getHeight() ?? 1, 1);
    AK(this.volumeProfileLayer, {
      candles: visibleCandles,
      profile: this.volumeProfileSnapshot,
      sourceCandleCount: this.volumeProfileSnapshotCandleCount,
      rowCount: vpvrSettings?.parameters[0] ?? 96,
      plotWidth,
      paneHeight,
      priceToCoordinate: price => {
        const coordinate = Number(this.candleSeries?.priceToCoordinate(price));
        if (Number.isFinite(coordinate)) {
          return coordinate;
        } else {
          return null;
        }
      },
      barColor: vpvrSettings?.series.volume?.color ?? "#5b95e5",
      pocColor: vpvrSettings?.series.poc?.color ?? "#5b95e5",
      showBars: vpvrSettings?.series.volume?.visible !== false,
      showPoc: vpvrSettings?.series.poc?.visible !== false
    });
  }
  invalidateVolumeProfileSnapshot() {
    this.volumeProfileSnapshot = undefined;
    this.volumeProfileSnapshotCandleCount = 0;
  }
  setMainIndicatorSeriesData(indicatorId, sourceCandles, seriesValues) {
    const seriesList = this.mainIndicatorSeries.get(indicatorId) ?? [];
    const fieldKeys = {
      ma: ["short", "medium", "long", "extraLong", "ultraLong"],
      ema: ["short", "medium", "long", "extraLong", "ultraLong"],
      boll: ["upper", "middle", "lower"],
      bbi: ["bbi"]
    };
    const settings = this.indicatorSettings[buildIndicatorScopeKey("main", indicatorId)];
    seriesList.forEach((series, seriesIndex) => {
      const fieldKey = fieldKeys[indicatorId]?.[seriesIndex];
      if (fieldKey && settings?.series[fieldKey]?.visible === false) {
        resetSeriesCache(series, []);
        return;
      }
      const values = seriesValues[seriesIndex] ?? [];
      appendSeriesIncrementally(series, sourceCandles, values, CHART_TIME_OFFSET_SECONDS);
    });
  }
  updateMainIndicatorData(sourceCandles) {
    const closePrices = sourceCandles.map(candle => candle.close);
    const cache = this.mainCalculationCache;
    cache.update(closePrices, sourceCandles);
    const isActive = indicatorId => this.activeMainIndicators.includes(indicatorId);
    const getSettings = indicatorId => this.indicatorSettings[buildIndicatorScopeKey("main", indicatorId)];
    const publish = (indicatorId, values) => {
      this.mainIndicatorValues.set(indicatorId, values);
      this.setMainIndicatorSeriesData(indicatorId, sourceCandles, values);
    };
    publish("ma", isActive("ma") ? getSettings("ma").parameters.map(period => cache.sma(period)) : []);
    publish("ema", isActive("ema") ? getSettings("ema").parameters.map(period => cache.ema(period)) : []);
    const bollResult = isActive("boll") ? cache.boll(getSettings("boll").parameters[0], getSettings("boll").parameters[1]) : null;
    publish("boll", bollResult ? [bollResult.upper, bollResult.middle, bollResult.lower] : []);
    publish("bbi", isActive("bbi") ? [cache.bbi(getSettings("bbi").parameters)] : []);
    const tdSettings = getSettings("td");
    const tdSignals = isActive("td") ? detectSequentialReversalSignals(sourceCandles, tdSettings.parameters[0]) : [];
    const tdValues = new Array(sourceCandles.length).fill(Number.NaN);
    this.tdIndicatorDirections = new Array(sourceCandles.length).fill(null);
    tdSignals.forEach(signal => {
      tdValues[signal.index] = signal.count;
      this.tdIndicatorDirections[signal.index] = signal.direction;
    });
    this.mainIndicatorValues.set("td", tdSignals.length ? [tdValues] : []);
    const tdMarkers = tdSignals.filter(signal => tdSettings.series[signal.direction]?.visible !== false).map(signal => ({
      time: sourceCandles[signal.index].time + CHART_TIME_OFFSET_SECONDS,
      position: signal.direction === "buy" ? "belowBar" : "aboveBar",
      color: tdSettings.series[signal.direction].color,
      shape: "circle",
      text: String(signal.count),
      size: 0.7
    }));
    if (tdMarkers.length) {
      if (this.tdMarkers) {
        this.tdMarkers.setMarkers(tdMarkers);
      } else if (this.candleSeries) {
        this.tdMarkers = createChartEngine(this.candleSeries, tdMarkers, {
          autoScale: true,
          zOrder: "aboveSeries"
        });
      }
    } else {
      this.tdMarkers?.detach();
      this.tdMarkers = null;
    }
    this.updateMainIndicatorLegends();
  }
  paintCrosshair(crosshairEvent) {
    if (!this.disposed) {
      if (!crosshairEvent?.point) {
        this.handleViewportLeave();
        return;
      }
      if (typeof crosshairEvent?.time == "number" && Number.isFinite(crosshairEvent.time)) {
        const sourceTime = crosshairEvent.time - CHART_TIME_OFFSET_SECONDS;
        const hoveredCandle = this.chartCandles[binarySearchCandleIndex(this.chartCandles, sourceTime)];
        if (hoveredCandle) {
          this.hoveredOhlcSourceTime = sourceTime;
          this.renderOhlc(hoveredCandle, crosshairEvent.time);
        }
      }
      this.updateCrosshairTimeLabel(e);
      if ((e.paneIndex ?? 0) === 0) {
        this.updateCrosshairPriceLabel(e);
      } else {
        this.hideCrosshairPriceLabel();
      }
      this.updateMainIndicatorLegends(e?.time);
      this.updateIndicatorLegends(e?.seriesData);
    }
  }
  updateMainIndicatorLegends(hoveredTime) {
    const legendEntries = [];
    if (!this.activeMainIndicators.length) {
      getOrCreateNamedCache(this.mainIndicatorLegendElement, "data-market-main-indicator-legend", legendEntries);
      return;
    }
    let hoveredIndex = this.chartCandles.length - 1;
    if (typeof hoveredTime == "number" && Number.isFinite(hoveredTime)) {
      const foundIndex = binarySearchCandleIndex(this.chartCandles, hoveredTime - CHART_TIME_OFFSET_SECONDS);
      if (foundIndex >= 0) {
        hoveredIndex = foundIndex;
      }
    }
    const formatLegendValue = value => Number.isFinite(value) ? formatPriceFixed(value) : "--";
    const pushLegend = (indicatorId, title, rows) => {
      if (rows.length) {
        legendEntries.push({
          id: indicatorId,
          title,
          items: rows.map(row => ({
            text: `${row.label}:${formatLegendValue(row.value)}`,
            color: row.color
          }))
        });
      }
    };
    const valueAt = (indicatorId, seriesIndex) => this.mainIndicatorValues.get(indicatorId)?.[seriesIndex]?.[hoveredIndex] ?? Number.NaN;
    this.activeMainIndicators.forEach(indicatorId => {
      const settings = this.indicatorSettings[buildIndicatorScopeKey("main", indicatorId)];
      if (indicatorId === "ma") {
        pushLegend("ma", "MA", ["short", "medium", "long", "extraLong", "ultraLong"].flatMap((fieldKey, fieldIndex) => settings.series[fieldKey].visible ? [{
          label: `MA(${settings.parameters[fieldIndex]})`,
          value: valueAt("ma", fieldIndex),
          color: settings.series[fieldKey].color
        }] : []));
        return;
      }
      if (indicatorId === "ema") {
        pushLegend("ema", "EMA", ["short", "medium", "long", "extraLong", "ultraLong"].flatMap((fieldKey, fieldIndex) => settings.series[fieldKey].visible ? [{
          label: `EMA(${settings.parameters[fieldIndex]})`,
          value: valueAt("ema", fieldIndex),
          color: settings.series[fieldKey].color
        }] : []));
        return;
      }
      if (indicatorId === "boll") {
        pushLegend("boll", `BOLL(${settings.parameters.join(",")})`, [settings.series.middle.visible ? {
          label: "BOLL",
          value: valueAt("boll", 1),
          color: settings.series.middle.color
        } : null, settings.series.upper.visible ? {
          label: "UB",
          value: valueAt("boll", 0),
          color: settings.series.upper.color
        } : null, settings.series.lower.visible ? {
          label: "LB",
          value: valueAt("boll", 2),
          color: settings.series.lower.color
        } : null].filter(row => row !== null));
        return;
      }
      if (indicatorId === "bbi") {
        pushLegend("bbi", "BBI", settings.series.bbi.visible ? [{
          label: `BBI(${settings.parameters.join(",")})`,
          value: valueAt("bbi", 0),
          color: settings.series.bbi.color
        }] : []);
        return;
      }
      if (indicatorId === "vpvr") {
        return;
      }
      const tdDirection = this.tdIndicatorDirections[hoveredIndex];
      const tdSeries = tdDirection ? settings.series[tdDirection] : null;
      pushLegend("td", `TD(${settings.parameters[0]})`, tdSeries?.visible ? [{
        label: "TD",
        value: valueAt("td", 0),
        color: tdSeries.color
      }] : []);
    });
    getOrCreateNamedCache(this.mainIndicatorLegendElement, "data-market-main-indicator-legend", legendEntries);
  }
  rebuildIndicatorPanes() {
    if (!this.chart) {
      return;
    }
    const e = this.chart.timeScale().getVisibleLogicalRange();
    if (this.activeDrawingController && this.activeDrawingController !== this.drawingController) {
      this.activeDrawingController.setControlActive(false);
      this.activeDrawingController = this.drawingController;
      this.drawingController?.setControlActive(true);
    }
    this.rebuildingIndicatorPanes = true;
    try {
      this.indicatorDrawingControllers.forEach(a => a.destroy());
      this.indicatorDrawingControllers.clear();
      this.indicatorPanes.forEach(a => {
        a.series.forEach(o => {
          this.chart?.removeSeries(o.api);
        });
      });
      const i = this.chart.panes();
      for (let a = i.length - 1; a >= 1; a -= 1) {
        this.chart.removePane(a);
      }
      this.indicatorPanes.clear();
      this.indicatorLegendLayer.replaceChildren();
      const r = this.activeIndicators.filter(a => {
        if (this.selectedIndex && ["VOLUME", "OBV", "MFI", "CMF", "VWMA", "EMV"].includes(a.toUpperCase())) {
          return false;
        }
        const o = this.indicatorSettings[buildIndicatorScopeKey("sub", a)];
        return Object.values(o.series).some(s => s.visible);
      });
      this.chart.panes()[0]?.setStretchFactor(r.length ? 3 : 1);
      r.forEach(a => this.createIndicatorPane(a));
      if (e) {
        this.chart.timeScale().setVisibleLogicalRange(e);
      }
    } finally {
      this.rebuildingIndicatorPanes = false;
    }
    window.requestAnimationFrame(() => {
      this.positionIndicatorLegends();
      this.redrawDrawingControllers();
    });
  }
  createIndicatorPane(indicatorId) {
    const chart = this.chart;
    if (!chart) {
      return;
    }
    const theme = getChartTheme(isDarkThemeActive());
    const settings = this.indicatorSettings[buildIndicatorScopeKey("sub", indicatorId)];
    const computed = Sb(indicatorId, this.candles, settings.parameters);
    const visibleSeries = computed.series.filter(def => settings.series[def.key]?.visible !== false);
    if (!visibleSeries.length) {
      return;
    }
    const pane = chart.addPane(false);
    pane.setStretchFactor(1);
    const paneRecord = {
      id: indicatorId,
      pane,
      drawingController: null,
      legend: null,
      series: [],
    };
    visibleSeries.forEach(def => {
      const fieldSettings = settings.series[def.key];
      const seriesOptions = {
        priceLineVisible: false,
        lastValueVisible: false,
        title: "",
        priceFormat: def.priceFormat === "volume" ? {
          type: "volume"
        } : {
          type: "price",
          precision: 2,
          minMove: 0.01
        }
      };
      const seriesApi = def.type === "histogram" ? fieldSettings?.histogramStyle === "hollow" ? chart.addCustomSeries(new HollowHistogramSeries(), {
        ...seriesOptions,
        color: fieldSettings?.color ?? def.color
      }, pane.paneIndex()) : pane.addSeries(_L, {
        ...seriesOptions,
        color: fieldSettings?.color ?? def.color,
        base: def.baseValue ?? 0
      }) : pane.addSeries(Hl, {
        ...seriesOptions,
        color: fieldSettings?.color ?? def.color,
        lineWidth: fieldSettings?.lineWidth ?? 2,
        crosshairMarkerVisible: false
      });
      paneRecord.series.push({
        key: def.key,
        api: seriesApi,
        label: def.label,
        color: fieldSettings?.color ?? def.color,
        latestValue: Number.NaN
      });
    });
    paneRecord.series[0]?.api?.priceScale()?.applyOptions({
      mode: Eo.Normal,
      invertScale: false,
      autoScale: true,
      borderColor: theme.border,
      textColor: theme.text,
      scaleMargins: {
        top: 0.22,
        bottom: 0.12
      }
    });
    computed.referenceLines?.forEach(line => {
      paneRecord.series[0]?.api?.createPriceLine({
        price: line.value,
        color: line.color,
        lineWidth: 1,
        lineStyle: oa.Dashed,
        axisLabelVisible: false,
        title: ""
      });
    });
    paneRecord.legend = this.createIndicatorLegend(computed, settings);
    this.indicatorPanes.set(indicatorId, paneRecord);
    const paneElement = pane.getHTMLElement?.();
    const drawingHost = paneElement?.querySelector("td:nth-child(2) > div") || paneElement?.children[1]?.firstElementChild || paneElement;
    if (drawingHost) {
      drawingHost.classList.add("trading-indicator-drawing-pane");
      const template = document.createElement("template");
      template.innerHTML = k5().trim();
      drawingHost.append(...Array.from(template.content.childNodes));
      const overlay = drawingHost.querySelector("[data-drawing-layer]");
      if (overlay) {
        const paneIndex = Math.max(0, this.chart?.panes?.().indexOf(pane) ?? 0);
        const drawing = new DrawingController({
          host: drawingHost,
          controlsHost: this.host,
          chartElement: drawingHost,
          overlay,
          getNavigation: () => this.chartNavigation,
          getChart: () => this.chart,
          getCandleSeries: () => paneRecord.series[0]?.api,
          getMagnetIndicatorSeries: () => paneRecord.series.map(entry => entry.api),
          getSymbol: () => this.selectedMarketId,
          getInterval: () => this.activeInterval,
          getCandles: () => this.chartCandles,
          timeOffsetSeconds: CHART_TIME_OFFSET_SECONDS,
          storageSessionId: this.drawingStorageSessionId,
          drawingScope: `indicator:${indicatorId}`,
          paneIndex,
          bindControlEvents: false,
          controlActive: false,
          clearScopeLabel: `副图 ${indicatorId.toUpperCase()}`,
          resolveControlTarget: () => this.activeDrawingController ?? this.drawingController,
          onSharedToolStateChanged: (sharedState, sourceController) => this.syncDrawingSharedToolState(sharedState, sourceController),
          onSurfaceFocus: controller => this.activateDrawingController(controller),
          onDrawingStateChanged: () => this.recordLastDrawingWorkspace()
        });
        paneRecord.drawingController = drawing;
        this.indicatorDrawingControllers.set(indicatorId, drawing);
        if (this.drawingController) {
          drawing.applySharedToolState(this.drawingController.sharedToolState());
        }
        drawing.setUserDrawingEnabled(this.chartSettings.drawingToolsEnabled);
      }
    }
  }
  createIndicatorLegend(computed, settings) {
    const legend = document.createElement("div");
    legend.className = "trading-market-indicator-legend";
    const title = document.createElement("strong");
    title.textContent = `${computed.definition.label}${settings.parameters.length ? ` (${settings.parameters.join(",")})` : ""}`;
    legend.append(title);
    computed.series.filter(def => settings.series[def.key]?.visible !== false).forEach(def => {
      const item = document.createElement("span");
      item.dataset.indicatorSeries = def.key;
      item.style.setProperty("--indicator-series-color", settings.series[def.key]?.color ?? def.color);
      item.textContent = `${def.label}: --`;
      legend.append(item);
    });
    this.indicatorLegendLayer.append(legend);
    return legend;
  }
  positionIndicatorLegends() {
    const viewportRect = this.viewport.getBoundingClientRect();
    this.indicatorPanes.forEach(paneRecord => {
      const paneElement = paneRecord.pane?.getHTMLElement?.();
      if (!paneElement || !paneRecord.legend) {
        return;
      }
      const paneRect = paneElement.getBoundingClientRect();
      paneRecord.legend.style.top = `${Math.max(paneRect.top - viewportRect.top + 7, 0)}px`;
    });
  }
  updateIndicatorData(sourceCandles) {
    this.activeIndicators.forEach(indicatorId => {
      const paneRecord = this.indicatorPanes.get(indicatorId);
      if (!paneRecord) {
        return;
      }
      const settings = this.indicatorSettings[buildIndicatorScopeKey("sub", indicatorId)];
      Sb(indicatorId, sourceCandles, settings.parameters, this.volumeCalculationCache).series.forEach(computedSeries => {
        const target = paneRecord.series.find(entry => entry.key === computedSeries.key);
        if (target) {
          appendSeriesIncrementally(target.api, sourceCandles, computedSeries.values, CHART_TIME_OFFSET_SECONDS, computedSeries.colors);
          target.latestValue = Number.NaN;
          for (let valueIndex = computedSeries.values.length - 1; valueIndex >= 0; valueIndex -= 1) {
            if (Number.isFinite(computedSeries.values[valueIndex])) {
              target.latestValue = computedSeries.values[valueIndex];
              break;
            }
          }
        }
      });
    });
    this.updateIndicatorLegends();
  }
  updateIndicatorLegends(crosshairValues) {
    this.indicatorPanes.forEach(paneRecord => {
      if (!paneRecord.legend) {
        return;
      }
      const legendItems = paneRecord.legend.querySelectorAll("span");
      paneRecord.series.forEach((seriesEntry, seriesIndex) => {
        const crosshairValue = crosshairValues?.get(seriesEntry.api);
        const numericValue = Number(crosshairValue?.value ?? crosshairValue?.high ?? seriesEntry.latestValue);
        const legendItem = legendItems[seriesIndex];
        const legendText = `${seriesEntry.label}: ${Number.isFinite(numericValue) ? this.formatIndicatorValue(numericValue, paneRecord.id) : "--"}`;
        if (legendItem && legendItem.textContent !== legendText) {
          legendItem.textContent = legendText;
        }
      });
    });
  }
  formatIndicatorValue(rawValue, indicatorId) {
    if (indicatorId === "volume" || indicatorId === "obv") {
      return formatCompactNumber(rawValue, 2);
    }
    const magnitude = Math.abs(rawValue);
    if (magnitude >= 1000) {
      return formatCompactNumber(rawValue, 2);
    } else if (magnitude > 0 && magnitude < 0.01) {
      return rawValue.toFixed(4);
    } else {
      return rawValue.toFixed(2);
    }
  }
  applyChartTheme(preserveViewport = true) {
    if (!this.chart) {
      return;
    }
    const manualRanges = collectManualPriceRanges(this.chart);
    const theme = getChartTheme(isDarkThemeActive());
    const activeThemeName = isDarkThemeActive() ? "dark" : "light";
    const activeTheme = this.chartSettings.themes[activeThemeName];
    this.chart.applyOptions({
      layout: {
        background: {
          type: c_.Solid,
          color: activeTheme.backgroundColor
        },
        textColor: theme.text,
        fontFamily: UI_FONT_STACK,
        panes: {
          enableResize: true,
          separatorColor: theme.paneSeparator,
          separatorHoverColor: theme.paneSeparatorHover
        }
      },
      grid: {
        vertLines: {
          visible: activeTheme.verticalGridVisible,
          color: activeTheme.verticalGridColor
        },
        horzLines: {
          visible: activeTheme.horizontalGridVisible,
          color: activeTheme.horizontalGridColor
        }
      },
      crosshair: {
        ...getCrosshairStyle(theme),
        vertLine: {
          ...getCrosshairStyle(theme).vertLine,
          color: activeTheme.crosshairColor,
          labelBackgroundColor: activeTheme.crosshairColor
        },
        horzLine: {
          ...getCrosshairStyle(theme).horzLine,
          color: activeTheme.crosshairColor,
          labelBackgroundColor: activeTheme.crosshairColor
        }
      },
      rightPriceScale: {
        borderColor: theme.border,
        ensureEdgeTickMarksVisible: true,
        textColor: theme.text
      },
      timeScale: {
        visible: true,
        borderColor: theme.border,
        rightBarStaysOnScroll: this.chartSettings.scaleAnchor === "right"
      }
    });
    this.chart.priceScale("right", 0).applyOptions({
      ...(this.chart.priceScale("right", 0).options().mode !== this.chartPriceScaleMode() ? {
        mode: this.chartPriceScaleMode(),
        autoScale: true
      } : {}),
      scaleMargins: {
        top: this.chartSettings.verticalPaddingPercent / 100,
        bottom: this.chartSettings.verticalPaddingPercent / 100
      }
    });
    this.indicatorPanes.forEach(paneRecord => {
      paneRecord.series[0]?.api?.priceScale()?.applyOptions({
        borderColor: theme.border,
        textColor: theme.text
      });
    });
    this.bandUpperSeries?.applyOptions({
      topColor: theme.band,
      bottomColor: theme.band,
      lineColor: theme.bandLine
    });
    this.bandLowerSeries?.applyOptions({
      topColor: activeTheme.backgroundColor,
      bottomColor: activeTheme.backgroundColor,
      lineColor: theme.bandLine
    });
    const volumeColors = isDarkThemeActive() ? {
      up: "rgba(91, 156, 255, 0.72)",
      down: "rgba(255, 173, 66, 0.74)",
      upBorder: "#7eb2ff",
      downBorder: "#ffc06b"
    } : {
      up: "rgba(29, 78, 216, 0.62)",
      down: "rgba(180, 83, 9, 0.66)",
      upBorder: "#1d4ed8",
      downBorder: "#b45309"
    };
    this.applyPrimarySeriesOptions();
    this.applyMainIndicatorSeriesOptions();
    this.updateChartData();
    applyManualPriceRanges(manualRanges);
    this.chartNavigation?.schedule();
    this.redrawDrawingControllers();
    this.splitPanes.forEach(pane => pane.updateSettings(this.chartSettings, activeThemeName, preserveViewport));
  }
  clearChart() {
    this.invalidateVolumeProfileSnapshot();
    resetSeriesCache(this.candleSeries, []);
    resetSeriesCache(this.bandUpperSeries, []);
    resetSeriesCache(this.bandLowerSeries, []);
    this.mainIndicatorSeries.forEach(seriesGroup => {
      seriesGroup.forEach(series => resetSeriesCache(series, []));
    });
    this.mainIndicatorValues.clear();
    this.tdIndicatorDirections = [];
    this.tdMarkers?.setMarkers([]);
    this.indicatorPanes.forEach(paneRecord => {
      paneRecord.series.forEach(seriesEntry => {
        resetSeriesCache(seriesEntry.api, []);
        seriesEntry.latestValue = Number.NaN;
      });
    });
    this.hideCrosshairTimeLabel();
    this.hideCrosshairPriceLabel();
    this.currentPriceElement.hidden = true;
    this.extremaOverlay?.clear();
    this.hideCandleCountdown();
    Pk(this.volumeProfileLayer);
    this.mainIndicatorLegendElement.replaceChildren();
    this.updateIndicatorLegends();
    this.chartCandles = [];
    this.hoveredOhlcSourceTime = null;
    if (this.priceLine && this.candleSeries) {
      this.candleSeries.removePriceLine(this.priceLine);
      this.priceLine = null;
    }
    this.clearOhlc();
  }
  clearMarketError() {
    this.errorElement.hidden = true;
    this.errorElement.dataset.marketAction = "retry";
    this.errorElement.removeAttribute("aria-label");
  }
  /**
   * Paint the visible candle batch onto the lightweight-charts series,
   * preserving the viewport unless a full reset was requested.
   */
  updateChartData(chartOptions = {}) {
    if (!this.chart || !this.candleSeries || !this.candles.length) {
      return;
    }
    const resetViewport = chartOptions.resetViewport === true;
    const preservedRange = !resetViewport && chartOptions.preserveViewport === true ? this.chart.timeScale().getVisibleLogicalRange() : null;
    if (resetViewport) {
      this.invalidateVolumeProfileSnapshot();
      this.prepareChartViewportReset();
    }
    const sortedCandles = this.candles.every((candle, index) => index === 0 || candle.time > this.candles[index - 1].time) ? this.candles.slice() : mergeCandleSeriesByTime([], this.candles);
    this.chartCandles = sortedCandles;
    const trendEnabled = this.trendBandEnabled;
    const trendStates = trendEnabled ? classifyEmaTrendRegime(sortedCandles) : null;
    this.updatingChartData = true;
    try {
      runWithBatchedUpdates(this.chart, () => {
        if (!trendStates && this.chartSettings.chartStyle !== "heikin-ashi" && this.chartSettings.chartStyle !== "hlc") {
          updateCachedSeries(this.candleSeries, sortedCandles, CHART_TIME_OFFSET_SECONDS, this.chartSettings.chartStyle === "close-line");
        } else {
          resetSeriesCache(this.candleSeries, this.primarySeriesData(sortedCandles, trendStates));
        }
        if (trendEnabled) {
          const envelope = computeMovingAverageEnvelope(sortedCandles);
          resetSeriesCache(this.bandUpperSeries, offsetSeriesTimestamps(envelope, "bandUpper", trendEnabled));
          resetSeriesCache(this.bandLowerSeries, offsetSeriesTimestamps(envelope, "bandLower", trendEnabled));
        } else {
          applySeriesUpdates(this.bandUpperSeries, sortedCandles, CHART_TIME_OFFSET_SECONDS);
          applySeriesUpdates(this.bandLowerSeries, sortedCandles, CHART_TIME_OFFSET_SECONDS);
        }
        this.updateMainIndicatorData(sortedCandles);
        this.updateIndicatorData(sortedCandles);
      });
      const latestCandle = sortedCandles[sortedCandles.length - 1];
      this.applyMarketPriceFormat(latestCandle.close);
      this.syncCurrentPriceLine(latestCandle);
      this.renderLatestOhlc();
    } finally {
      this.updatingChartData = false;
    }
    this.clearMarketError();
    if (resetViewport) {
      this.applyInitialChartViewport();
      this.resettingChartViewport = false;
      this.queueVisiblePriceScaleUpdate();
    } else {
      this.chartNavigation?.schedule();
    }
    this.lastLiveChartFullRefreshAt = Date.now();
    this.updateCountdown();
    this.extremaOverlay?.schedule();
  }
  prepareChartViewportReset() {
    if (this.chart) {
      this.chartNavigation?.cancelGesture();
      this.resettingChartViewport = true;
      this.chart.panes().forEach(pane => this.chart?.priceScale("right", pane.paneIndex()).setAutoScale(true));
    }
  }
  applyInitialChartViewport() {
    if (!this.chart) {
      return;
    }
    const initialRange = defaultVisibleLogicalRange(this.chartCandles.length, this.activeInterval);
    if (initialRange) {
      if (this.chartElement.clientWidth <= 1 || this.chartElement.clientHeight <= 1 || this.chart.timeScale().width() <= 1) {
        this.initialChartViewportPending = true;
        return;
      }
      this.chart.timeScale().setVisibleLogicalRange(initialRange);
      this.initialChartViewportPending = false;
      this.chart.priceScale("right", 0).setAutoScale(true);
      this.updateCurrentPriceLabel();
      this.renderVolumeProfile(true);
      this.redrawDrawingControllers();
    }
  }
  focusChartLookback(lookbackMs) {
    if (!this.chart || !this.chartCandles.length) {
      return;
    }
    const intervalMs = parseDurationToMs(this.activeInterval);
    if (!intervalMs) {
      return;
    }
    const visibleCount = Math.max(1, Math.min(this.chartCandles.length, Math.ceil(lookbackMs / intervalMs)));
    const visibleRange = {
      from: this.chartCandles.length - visibleCount,
      to: this.chartCandles.length + 2
    };
    this.chart.timeScale().setVisibleLogicalRange(r);
    this.chart.priceScale("right", 0).setAutoScale(true);
    this.updateCurrentPriceLabel();
    this.redrawDrawingControllers();
  }
  synchronizeVisibleChartGeometry() {
    if (!this.resettingChartViewport && !this.updatingChartData && !this.rebuildingIndicatorPanes) {
      this.updateCurrentPriceLabel();
      this.renderVolumeProfile(false);
      this.redrawDrawingControllers(false);
      this.extremaOverlay?.update();
    }
  }
  trackVolumeProfileThroughWheelScale() {
    if (!!this.chart && !!this.activeMainIndicators.includes("vpvr")) {
      this.chartNavigation?.schedule(MK);
    }
  }
  queueVisiblePriceScaleUpdate() {
    if (!this.resettingChartViewport && !this.updatingChartData && !this.rebuildingIndicatorPanes) {
      this.chartNavigation?.schedule();
    }
  }
  renderLatestOhlc() {
    if (this.hoveredOhlcSourceTime !== null) {
      const n = this.chartCandles.find(i => i.time === this.hoveredOhlcSourceTime);
      if (n) {
        this.renderOhlc(n, n.time + CHART_TIME_OFFSET_SECONDS);
        return;
      }
      this.hoveredOhlcSourceTime = null;
    }
    const e = this.candles[this.candles.length - 1];
    if (!e) {
      this.clearOhlc();
      return;
    }
    this.renderOhlc(e, e.time + CHART_TIME_OFFSET_SECONDS);
  }
  updateCrosshairTimeLabel(crosshairEvent) {
    const pointX = Number(crosshairEvent?.point?.x);
    if (!Number.isFinite(pointX)) {
      return;
    }
    const logical = crosshairEvent?.logical;
    const logicalIndex = typeof logical == "number" && Number.isFinite(logical) ? logical : this.chart?.timeScale().coordinateToLogical(pointX);
    const candleTime = coalesceFiniteNumbers(crosshairEvent?.time, logicalIndex, this.chartCandles, this.activeInterval);
    if (candleTime === null) {
      return;
    }
    const timeText = formatUnixTimestampUtc(candleTime);
    if (this.crosshairTimeElement.textContent !== timeText) {
      this.crosshairTimeElement.textContent = timeText;
    }
    this.crosshairTimeElement.hidden &&= false;
    this.crosshairTimeElement.style.left = `clamp(calc(var(--trading-crosshair-half-width) + 6px), ${pointX}px, calc(100% - var(--trading-crosshair-half-width) - 6px))`;
  }
  hideCrosshairTimeLabel() {
    this.crosshairTimeElement.hidden = true;
    this.crosshairTimeElement.style.removeProperty("left");
  }
  updateCrosshairPriceLabel(crosshairEvent) {
    const pointY = Number(crosshairEvent?.point?.y);
    const price = Number.isFinite(pointY) && this.candleSeries ? Number(this.candleSeries.coordinateToPrice(pointY)) : Number.NaN;
    if (!Number.isFinite(price)) {
      return;
    }
    const priceText = formatPriceAdaptive(price);
    if (this.crosshairPriceElement.textContent !== priceText) {
      this.crosshairPriceElement.textContent = priceText;
    }
    this.positionFocusPriceLabel(this.crosshairPriceElement, pointY);
  }
  updateCurrentPriceLabel() {
    const latestCandle = this.chartCandles[this.chartCandles.length - 1];
    const priceY = latestCandle && this.candleSeries ? Number(this.candleSeries.priceToCoordinate(latestCandle.close)) : Number.NaN;
    if (!latestCandle || !Number.isFinite(priceY)) {
      this.currentPriceElement.hidden = true;
      this.hideCandleCountdown();
      return;
    }
    const lineColor = latestCandle.close >= latestCandle.open ? this.chartSettings.risingColor : this.chartSettings.fallingColor;
    this.currentPriceElement.style.setProperty("--trading-market-live-price-color", lineColor);
    this.candleCountdownElement.style.setProperty("--trading-market-live-price-color", lineColor);
    if (this.chartSettings.showPriceLabel) {
      const priceText = formatPriceAdaptive(latestCandle.close);
      if (this.currentPriceElement.textContent !== priceText) {
        this.currentPriceElement.textContent = priceText;
      }
      this.positionFocusPriceLabel(this.currentPriceElement, priceY);
    } else {
      this.currentPriceElement.hidden = true;
    }
    this.positionCandleCountdown(priceY);
  }
  positionCandleCountdown(priceY) {
    if (!this.chartSettings.showCountdown || !this.chart) {
      this.hideCandleCountdown();
      return;
    }
    const paneHeight = this.chart.panes()[0]?.getHeight() ?? 0;
    if (!Number.isFinite(priceY) || paneHeight <= 0) {
      this.hideCandleCountdown();
      return;
    }
    const scaleWidth = Math.max(this.chart.priceScale("right", 0).width(), 1);
    const labelRadius = this.chart.options().layout.fontSize * 12 / 11;
    const badgeHeight = 19;
    const clampedY = Math.min(Math.max(priceY, labelRadius), Math.max(labelRadius, paneHeight - labelRadius));
    let placement = "standalone";
    let badgeTop = Math.min(Math.max(clampedY - badgeHeight / 2, 0), Math.max(paneHeight - badgeHeight, 0));
    if (this.chartSettings.showPriceLabel) {
      const belowTop = clampedY + labelRadius;
      const aboveTop = clampedY - labelRadius - badgeHeight;
      if (belowTop + badgeHeight <= paneHeight) {
        placement = "below";
        badgeTop = belowTop;
      } else if (aboveTop >= 0) {
        placement = "above";
        badgeTop = aboveTop;
      }
    }
    this.candleCountdownElement.dataset.placement = placement;
    this.candleCountdownElement.style.left = `${Math.max(this.chart.timeScale().width(), 0)}px`;
    this.candleCountdownElement.style.width = `${scaleWidth}px`;
    this.candleCountdownElement.style.top = `${badgeTop}px`;
    this.candleCountdownElement.hidden = false;
  }
  hideCandleCountdown() {
    this.candleCountdownElement.hidden = true;
    this.candleCountdownElement.removeAttribute("aria-label");
    this.candleCountdownElement.removeAttribute("datetime");
    delete this.candleCountdownElement.dataset.placement;
    this.candleCountdownElement.style.removeProperty("left");
    this.candleCountdownElement.style.removeProperty("width");
    this.candleCountdownElement.style.removeProperty("top");
  }
  positionFocusPriceLabel(labelElement, priceY) {
    if (!this.chart) {
      return;
    }
    const scaleWidth = Math.max(this.chart.priceScale("right", 0).width(), 1);
    const timeWidth = this.chart.timeScale().width();
    const paneHeight = this.chart.panes()[0]?.getHeight() ?? 0;
    const labelRadius = this.chart.options().layout.fontSize * 12 / 11;
    const clampedY = Math.min(Math.max(priceY, labelRadius), Math.max(labelRadius, paneHeight - labelRadius));
    labelElement.style.left = `${Math.max(timeWidth, 0)}px`;
    labelElement.style.width = `${scaleWidth}px`;
    labelElement.style.top = `${clampedY}px`;
    labelElement.hidden = false;
  }
  hideCrosshairPriceLabel() {
    this.crosshairPriceElement.hidden = true;
    this.crosshairPriceElement.style.removeProperty("top");
  }
  renderOhlc(candle, displayTime) {
    const openPrice = Number(candle.open || 0);
    const highPrice = Number(candle.high || 0);
    const lowPrice = Number(candle.low || 0);
    const closePrice = Number(candle.close || 0);
    const priceChange = closePrice - openPrice;
    const changePercent = openPrice ? priceChange / openPrice * 100 : 0;
    const rangePercent = openPrice ? (highPrice - lowPrice) / openPrice * 100 : 0;
    const tone = priceChange >= 0 ? "positive" : "negative";
    const ohlcTexts = [formatPriceFixed(openPrice), formatPriceFixed(highPrice), formatPriceFixed(lowPrice), formatPriceFixed(closePrice), `${changePercent.toFixed(2)}%(${formatPriceFixed(priceChange)})`, `${rangePercent.toFixed(2)}%`];
    this.ohlcElement.hidden &&= false;
    const timeText = formatUnixTimestampUtc(displayTime);
    if (this.ohlcTimeElement.textContent !== timeText) {
      this.ohlcTimeElement.textContent = timeText;
    }
    this.ohlcValueElements.forEach((valueElement, valueIndex) => {
      const cellText = ohlcTexts[valueIndex] || "";
      if (valueElement.textContent !== cellText) {
        valueElement.textContent = cellText;
      }
      valueElement.classList.toggle("positive", tone === "positive");
      valueElement.classList.toggle("negative", tone === "negative");
    });
  }
  clearOhlc() {
    this.crosshairFrame.cancel();
    this.ohlcElement.hidden = true;
    this.ohlcTimeElement.textContent = "";
    this.ohlcValueElements.forEach(valueElement => {
      valueElement.textContent = "";
      valueElement.classList.remove("positive", "negative");
    });
  }
  async loadMoreHistory() {
    if (this.selectedIndex) {
      return this.refreshIndexData(true);
    }
    if (this.loadingHistory || !this.candles.length) {
      return;
    }
    const loadGeneration = this.loadGeneration;
    const requestSymbol = this.selectedSymbol;
    const requestProvider = this.selectedProvider;
    const requestAssetClass = this.selectedAssetClass;
    const requestMarketType = this.selectedMarketType;
    const requestInterval = this.activeInterval;
    this.loadingHistory = true;
    try {
      const oldestMs = this.candles[0].time * 1000;
      const fetched = await this.fetchHistoricalCandleBatch({
        symbol: requestSymbol,
        provider: requestProvider,
        assetClass: requestAssetClass,
        marketType: requestMarketType,
        interval: requestInterval,
        count: requestInterval === "1D" || requestInterval === "1W" || requestInterval === "1M" ? 2000 : 300,
        endTime: oldestMs - 1,
        signal: this.marketDataRequestAbortController?.signal
      });
      if (!this.disposed && loadGeneration === this.loadGeneration && requestSymbol === this.selectedSymbol && requestProvider === this.selectedProvider && requestInterval === this.activeInterval) {
        this.sourceCandles = mergeCandleSeriesByTime(fetched.sourceCandles, this.sourceCandles);
        this.candles = mergeCandleSeriesByTime(fetched.candles, this.candles);
        this.updateChartData();
      }
    } catch (historyError) {
      if (!this.disposed && loadGeneration === this.loadGeneration) {
        console.error("加载历史K线失败", historyError);
      }
    } finally {
      if (loadGeneration !== this.loadGeneration) {
        return;
      }
      if (this.historyCooldownTimer !== null) {
        window.clearTimeout(this.historyCooldownTimer);
      }
      this.historyCooldownTimer = window.setTimeout(() => {
        this.loadingHistory = false;
      }, HISTORY_RELOAD_COOLDOWN_MS);
    }
  }
  async fetchPublicSnapshot(provider, symbol, assetClass, marketType, interval) {
    const count = interval === "1D" || interval === "1W" || interval === "1M" ? 6000 : 500;
    const batch = await this.fetchHistoricalCandleBatch({
      symbol,
      provider,
      assetClass,
      marketType,
      interval,
      count
    });
    if (!batch.candles.length) {
      throw new Error("未返回可用 K 线数据");
    }
    return {
      stats: createSeedQuoteState(symbol, batch.candles),
      candleBatch: batch
    };
  }
  async fetchHistoricalCandleBatch(request) {
    if (request.provider === "binance") {
      return fetchKlineCandles(request.symbol, request.interval, request.count, request.endTime, request.marketType === "spot" ? "spot" : "perpetual", request.signal);
    }
    const candleBridge = window.veluneDesktop.getPublicMarketCandles;
    if (!candleBridge) {
      throw new Error("当前版本缺少行情桥。");
    }
    const response = await candleBridge({
      provider: request.provider,
      symbol: request.symbol,
      assetClass: request.assetClass,
      marketType: request.marketType,
      type: request.type,
      resolution: request.interval,
      count: request.count,
      endTime: request.endTime
    });
    if (response?.ok !== true) {
      throw new Error(String(response?.message || "历史行情加载失败"));
    }
    const targetMs = parseDurationToMs(request.interval) || 60000;
    return {
      candles: this.normalizeRemoteCandles(response.candles),
      sourceCandles: [],
      source: {
        targetMs,
        sourceInterval: null,
        sourceMs: null
      }
    };
  }
  setLoading(isLoading) {
    const presentationVersion = ++this.loadingPresentationVersion;
    if (this.loadingPresentationFrame !== null) {
      window.cancelAnimationFrame(this.loadingPresentationFrame);
    }
    this.loadingPresentationFrame = null;
    if (isLoading) {
      this.marketLoading = true;
      this.loadingElement.hidden = false;
      this.host.setAttribute("aria-busy", "true");
      return;
    }
    this.loadingPresentationFrame = window.requestAnimationFrame(() => {
      this.loadingPresentationFrame = window.requestAnimationFrame(() => {
        this.loadingPresentationFrame = null;
        if (!this.disposed && presentationVersion === this.loadingPresentationVersion) {
          this.marketLoading = false;
          this.loadingElement.hidden = true;
          this.host.setAttribute("aria-busy", "false");
        }
      });
    });
  }
  closeSocket() {
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    unsubscribeBinanceStreamById(this.marketStreamSubscriptionId);
    this.marketStreamSubscriptionId = null;
    this.marketSocketLastActivityAt = 0;
    this.marketKlineLastActivityAt = 0;
    this.marketSocketNeedsBackfill = false;
  }
  cancelScheduledLiveChartPaint() {
    if (this.liveChartPaintTimer !== null) {
      window.clearTimeout(this.liveChartPaintTimer);
      this.liveChartPaintTimer = null;
    }
    if (this.liveChartPaintFrame !== null) {
      window.cancelAnimationFrame(this.liveChartPaintFrame);
      this.liveChartPaintFrame = null;
    }
  }
  ensureChartIndicatorVisible(scope, indicatorId, parameters = []) {
    const catalogItem = INDICATOR_CATALOG.find(entry => entry.scope === scope && entry.id === indicatorId);
    if (!catalogItem) {
      return false;
    }
    const stored = this.indicatorSettings[buildIndicatorScopeKey(catalogItem.scope, catalogItem.id)];
    if (stored) {
      stored.enabled = true;
      if (parameters.length === catalogItem.parameters.length && parameters.every(Number.isFinite)) {
        stored.parameters = [...parameters];
      }
      this.indicatorSettings = normalizeStoredIndicatorSettings(this.indicatorSettings);
      this.draftIndicatorSettings = cloneIndicatorSettingsSnapshot(this.indicatorSettings);
      this.syncActiveIndicatorsFromSettings();
      this.persistIndicatorSettings();
      this.updateMainIndicatorButtons();
      this.updateIndicatorButtons();
      this.applyMainIndicatorSeriesOptions();
      this.rebuildIndicatorPanes();
      this.invalidateVolumeProfileSnapshot();
      this.updateChartData({
        preserveViewport: true
      });
      this.splitPanes.forEach(pane => pane.updateIndicatorSettings(this.indicatorSettings));
      return true;
    } else {
      return false;
    }
  }
  destroy() {
    this.drawingVisibilitySettings.destroy();
    this.favoritePriceFlash.clear();
    this.pickerPriceFlash.clear();
    this.watchlistPanel.destroy();
    if (this.watchlistQuoteTimer !== null) {
      window.clearInterval(this.watchlistQuoteTimer);
    }
    if (!this.disposed) {
      this.disposed = true;
      if (this.loadingPresentationFrame !== null) {
        window.cancelAnimationFrame(this.loadingPresentationFrame);
      }
      this.crosshairFrame.cancel();
      this.loadGeneration += 1;
      this.marketDataRequestAbortController?.abort();
      this.marketDataRequestAbortController = null;
      this.marketListRenderGeneration += 1;
      this.favoriteTickerGeneration += 1;
      this.closeSocket();
      this.cancelScheduledLiveChartPaint();
      this.closeFavoriteTickerStreams();
      if (this.marketRateLimitRetryTimer !== null) {
        window.clearTimeout(this.marketRateLimitRetryTimer);
      }
      if (this.countdownTimer !== null) {
        window.clearInterval(this.countdownTimer);
      }
      if (this.chartSettingsApplyFrame !== null) {
        window.cancelAnimationFrame(this.chartSettingsApplyFrame);
        this.chartSettingsApplyFrame = null;
      }
      if (this.catalogQuoteTimer !== undefined && this.catalogQuoteTimer !== null) {
        window.clearInterval(this.catalogQuoteTimer);
      }
      if (this.favoriteQuoteTimer !== null) {
        window.clearInterval(this.favoriteQuoteTimer);
      }
      if (this.watchlistQuoteTimer !== null) {
        window.clearInterval(this.watchlistQuoteTimer);
      }
      if (this.pollTimer !== null) {
        window.clearInterval(this.pollTimer);
      }
      if (this.candlePollTimer !== null) {
        window.clearInterval(this.candlePollTimer);
      }
      if (this.candleCachePersistTimer !== null) {
        window.clearTimeout(this.candleCachePersistTimer);
        this.candleCachePersistTimer = null;
        this.persistCurrentMarketCandleSnapshot();
      }
      if (this.historyCooldownTimer !== null) {
        window.clearTimeout(this.historyCooldownTimer);
      }
      if (this.marketListRenderTimer !== null) {
        window.clearTimeout(this.marketListRenderTimer);
        this.marketListRenderTimer = null;
      }
      if (this.marketListScrollRestoreFrame !== null) {
        window.cancelAnimationFrame(this.marketListScrollRestoreFrame);
      }
      if (this.favoriteTickerPaintFrame !== null) {
        if (this.favoriteTickerPaintFrameIsTimeout === true) {
          window.clearTimeout(this.favoriteTickerPaintFrame);
        } else {
          window.cancelAnimationFrame(this.favoriteTickerPaintFrame);
        }
        this.favoriteTickerPaintFrame = null;
        this.favoriteTickerPaintFrameIsTimeout = false;
      }
      this.resizeObserver?.disconnect();
      this.periodOverflowObserver?.disconnect();
      this.periodLabelObserver?.disconnect();
      if (this.periodOverflowFrame !== null) {
        window.cancelAnimationFrame(this.periodOverflowFrame);
      }
      this.themeObserver?.disconnect();
      this.activeDrawingController = null;
      this.splitPanes.forEach(e => e.destroy());
      this.splitPanes = [];
      this.indicatorDrawingControllers.forEach(e => e.destroy());
      this.indicatorDrawingControllers.clear();
      this.drawingController?.destroy();
      this.drawingController = null;
      this.extremaOverlay?.destroy();
      this.extremaOverlay = null;
      this.host.removeEventListener("click", this.handleClick);
      this.favoriteTickerBar.removeEventListener("click", this.handleFavoriteTickerClick);
      this.favoriteTickerBar.removeEventListener("keydown", this.handleFavoriteTickerKeyDown);
      this.favoriteTickerBar.removeEventListener("wheel", this.handleFavoriteTickerScrollWheel);
      this.favoriteTickerSortController.destroy();
      this.favoriteTickerBar.remove();
      this.host.removeEventListener("input", this.handleIndicatorEditorInput);
      this.host.removeEventListener("change", this.handleIndicatorEditorInput);
      this.host.removeEventListener("input", this.handleChartSettingsInput);
      this.host.removeEventListener("change", this.handleChartSettingsInput);
      this.host.removeEventListener("error", this.handleMarketLogoError, true);
      this.periodItems.removeEventListener("pointerdown", this.handlePeriodPointerDown);
      this.periodTimes.removeEventListener("pointerdown", this.handlePeriodScrollPointerDown);
      this.periodTimes.removeEventListener("pointermove", this.handlePeriodScrollPointerMove);
      this.periodTimes.removeEventListener("pointerup", this.handlePeriodScrollPointerUp);
      this.periodTimes.removeEventListener("pointercancel", this.handlePeriodScrollPointerCancel);
      this.periodTimes.removeEventListener("wheel", this.handlePeriodScrollWheel);
      this.periodTimes.removeEventListener("focusin", this.handlePeriodScrollFocusIn);
      this.chartElement.removeEventListener("wheel", this.handleChartWheel, {
        capture: true
      });
      document.removeEventListener("pointermove", this.handlePeriodPointerMove);
      document.removeEventListener("pointerup", this.handlePeriodPointerUp);
      document.removeEventListener("pointercancel", this.handlePeriodPointerCancel);
      this.search.removeEventListener("input", this.handleSearch);
      this.marketList.removeEventListener("scroll", this.handleMarketListScroll);
      this.indicatorCatalog.removeEventListener("scroll", this.handleIndicatorEditorScroll);
      this.indicatorDetail.removeEventListener("scroll", this.handleIndicatorEditorScroll);
      this.indicatorScrollTimers.forEach(e => window.clearTimeout(e));
      this.indicatorScrollTimers.clear();
      this.viewport.removeEventListener("pointerleave", this.handleViewportLeave);
      document.removeEventListener("pointerdown", this.handleOutsidePointerDown, true);
      document.removeEventListener("keydown", this.handleKeyDown);
      this.chartNavigation?.destroy();
      this.chartNavigation = null;
      this.chart?.remove();
      this.chart = null;
    }
  }
}
function formatMarketPrice(t) {
  return formatPriceSmart(t);
}
function escapeHtmlEntities(t) {
  return t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#039;");
}
function escapeHtmlAndBackticks(t) {
  return escapeHtmlEntities(t).replace(/`/g, "&#096;");
}
let activeChartPage = null;
let chartPageHostElement = null;
let chartPageNamespaceKey = "";

function createOrReuseChartPage(t, e = "", n = "", i = "") {
  if (t === chartPageHostElement && activeChartPage && e === chartPageNamespaceKey) {
    activeChartPage.syncTitlebarFavoriteTickerHost();
    activeChartPage.syncWatchlistHost();
    activeChartPage.syncDrawingStorageSession(n, i);
    activeChartPage.restorePreservedViewState();
    activeChartPage.refreshDrawingSyncContext();
    return;
  }
  activeChartPage?.destroy();
  activeChartPage = null;
  chartPageHostElement = t;
  chartPageNamespaceKey = e;
  if (t) {
    activeChartPage = new ChartPage(t, e, n);
    window.__veluneChartPage = activeChartPage;
    activeChartPage.syncWatchlistHost();
  }
}

const MIN_LEFT_PANEL_WIDTH = 192;
const MIN_RIGHT_PANEL_WIDTH = 300;
const MIN_CHART_RESERVED_WIDTH = 560;
const CHART_KEYBOARD_STEP_PX = 16;
const CHART_KEYBOARD_FAST_STEP_PX = 40;
const PANEL_WIDTHS_STORAGE_KEY = "Velune.panel-widths.v1";
const PANEL_WIDTHS_LEGACY_KEY = "Velune.trading-terminal.panel-widths.v1";
const DEFAULT_PANEL_WIDTHS = {
  left: MIN_LEFT_PANEL_WIDTH,
  right: MIN_RIGHT_PANEL_WIDTH
};
function roundWithFallback(t, e) {
  const n = Number(t);
  if (Number.isFinite(n)) {
    return Math.round(n);
  } else {
    return e;
  }
}
function normalizePanelWidths(t) {
  return {
    left: Math.max(MIN_LEFT_PANEL_WIDTH, roundWithFallback(t?.left, MIN_LEFT_PANEL_WIDTH)),
    right: Math.max(MIN_RIGHT_PANEL_WIDTH, roundWithFallback(t?.right, MIN_RIGHT_PANEL_WIDTH))
  };
}
/* SY removed: identical to getSafeLocalStorage() in chart-layout.js; call sites use that directly. */
function PSe(t = getSafeLocalStorage()) {
  if (!t) {
    return {
      ...DEFAULT_PANEL_WIDTHS
    };
  }
  try {
    const e = t.getItem(PANEL_WIDTHS_STORAGE_KEY) ?? t.getItem(PANEL_WIDTHS_LEGACY_KEY);
    if (e) {
      return normalizePanelWidths(JSON.parse(e));
    } else {
      return {
        ...DEFAULT_PANEL_WIDTHS
      };
    }
  } catch {
    return {
      ...DEFAULT_PANEL_WIDTHS
    };
  }
}
function fitPanelWidthsToContainer(t, e) {
  const n = normalizePanelWidths(t);
  const i = Math.max(MIN_LEFT_PANEL_WIDTH + MIN_RIGHT_PANEL_WIDTH, Math.floor(e) - MIN_CHART_RESERVED_WIDTH);
  const r = n.left - MIN_LEFT_PANEL_WIDTH;
  const a = n.right - MIN_RIGHT_PANEL_WIDTH;
  const o = r + a;
  const s = Math.max(0, i - MIN_LEFT_PANEL_WIDTH - MIN_RIGHT_PANEL_WIDTH);
  if (o <= s) {
    return n;
  }
  if (o <= 0 || s <= 0) {
    return {
      ...DEFAULT_PANEL_WIDTHS
    };
  }
  const c = Math.round(s * (r / o));
  return {
    left: MIN_LEFT_PANEL_WIDTH + c,
    right: MIN_RIGHT_PANEL_WIDTH + s - c
  };
}
function resizePanelSide(t, e, n, i) {
  const r = normalizePanelWidths(t);
  const a = e === "left" ? r.right : r.left;
  const o = e === "left" ? MIN_LEFT_PANEL_WIDTH : MIN_RIGHT_PANEL_WIDTH;
  const s = Math.max(o, Math.floor(i) - MIN_CHART_RESERVED_WIDTH - a);
  return {
    ...r,
    [e]: Math.min(s, Math.max(o, roundWithFallback(n, o)))
  };
}
let currentPanelWidths = PSe();
let panelResizeAbortController = null;
function persistPanelWidths(t = getSafeLocalStorage()) {
  if (t) {
    try {
      t.setItem(PANEL_WIDTHS_STORAGE_KEY, JSON.stringify(currentPanelWidths));
    } catch {}
  }
}
function getPanelSideWidth(t, e) {
  if (e === "left") {
    return t.left;
  } else {
    return t.right;
  }
}
function getMinPanelSideWidth(t) {
  if (t === "left") {
    return MIN_LEFT_PANEL_WIDTH;
  } else {
    return MIN_RIGHT_PANEL_WIDTH;
  }
}
function getPanelSideLabel(t) {
  if (t === "left") {
    return "左侧栏";
  } else {
    return "右侧面板";
  }
}
function bindPanelResizeObservers(t = document) {
  panelResizeAbortController?.abort();
  panelResizeAbortController = null;
  const e = t.querySelector(".desktop-body.trading-terminal-layout");
  if (!e) {
    return;
  }
  const n = [...e.querySelectorAll(":scope > [data-trading-terminal-resize]")];
  if (!n.length) {
    return;
  }
  const i = new AbortController();
  const {
    signal: r
  } = i;
  panelResizeAbortController = i;
  const a = e.closest(".desktop-shell");
  const o = () => e.getBoundingClientRect().width;
  const s = h => {
    const p = getPanelSideWidth(currentPanelWidths, h === "left" ? "right" : "left");
    return Math.max(getMinPanelSideWidth(h), Math.floor(o()) - MIN_CHART_RESERVED_WIDTH - p);
  };
  const c = () => {
    n.forEach(h => {
      const p = h.dataset.tradingTerminalResize;
      const f = getPanelSideWidth(currentPanelWidths, p);
      h.setAttribute("aria-valuemin", String(getMinPanelSideWidth(p)));
      h.setAttribute("aria-valuemax", String(s(p)));
      h.setAttribute("aria-valuenow", String(f));
      h.setAttribute("aria-valuetext", `${getPanelSideLabel(p)} ${f} 像素`);
    });
  };
  const d = (h, p = {}) => {
    currentPanelWidths = fitPanelWidthsToContainer(h, o());
    e.style.setProperty("--sidepane-list-width", `${currentPanelWidths.left}px`);
    a?.style.setProperty("--sidepane-list-width", `${currentPanelWidths.left}px`);
    e.style.setProperty("--trading-terminal-panel-width", `${currentPanelWidths.right}px`);
    c();
    if (p.persist !== false) {
      persistPanelWidths();
    }
  };
  const u = (h, p, f = {}) => {
    currentPanelWidths = resizePanelSide(currentPanelWidths, h, p, o());
    e.style.setProperty("--sidepane-list-width", `${currentPanelWidths.left}px`);
    a?.style.setProperty("--sidepane-list-width", `${currentPanelWidths.left}px`);
    e.style.setProperty("--trading-terminal-panel-width", `${currentPanelWidths.right}px`);
    c();
    if (f.persist !== false) {
      persistPanelWidths();
    }
  };
  d(currentPanelWidths, {
    persist: false
  });
  n.forEach(h => {
    const p = h.dataset.tradingTerminalResize;
    h.addEventListener("pointerdown", f => {
      if (f.button !== 0 || !f.isPrimary) {
        return;
      }
      f.preventDefault();
      const m = f.pointerId;
      const g = f.clientX;
      const _ = getPanelSideWidth(currentPanelWidths, p);
      e.classList.add("trading-terminal-panel-resizing");
      h.classList.add("active");
      h.setPointerCapture(m);
      const y = () => {
        e.classList.remove("trading-terminal-panel-resizing");
        h.classList.remove("active");
        h.removeEventListener("pointermove", w);
        h.removeEventListener("pointerup", y);
        h.removeEventListener("pointercancel", y);
        h.removeEventListener("lostpointercapture", y);
        if (h.hasPointerCapture(m)) {
          h.releasePointerCapture(m);
        }
        persistPanelWidths();
      };
      const w = b => {
        if (b.pointerId !== m) {
          return;
        }
        const S = b.clientX - g;
        u(p, _ + (p === "left" ? S : -S), {
          persist: false
        });
      };
      h.addEventListener("pointermove", w);
      h.addEventListener("pointerup", y);
      h.addEventListener("pointercancel", y);
      h.addEventListener("lostpointercapture", y);
    }, {
      signal: r
    });
    h.addEventListener("keydown", f => {
      const m = getPanelSideWidth(currentPanelWidths, p);
      const g = f.shiftKey ? CHART_KEYBOARD_FAST_STEP_PX : CHART_KEYBOARD_STEP_PX;
      let _ = null;
      if (f.key === "ArrowLeft") {
        _ = m + (p === "left" ? -g : g);
      }
      if (f.key === "ArrowRight") {
        _ = m + (p === "left" ? g : -g);
      }
      if (f.key === "Home") {
        _ = getMinPanelSideWidth(p);
      }
      if (f.key === "End") {
        _ = s(p);
      }
      if (_ !== null) {
        f.preventDefault();
        u(p, _);
      }
    }, {
      signal: r
    });
  });
  if (typeof ResizeObserver == "function") {
    const h = new ResizeObserver(() => d(currentPanelWidths));
    h.observe(e);
    r.addEventListener("abort", () => h.disconnect(), {
      once: true
    });
  }
}

const SETTINGS_GEAR_ICON_URL = new URL("data:image/svg+xml,%3csvg%20width='24'%20height='24'%20viewBox='0%200%2024%2024'%20fill='none'%20xmlns='http://www.w3.org/2000/svg'%3e%3cpath%20d='M12.22%202h-.44a2%202%200%200%200-2%202v.18a2%202%200%200%201-1%201.73l-.43.25a2%202%200%200%201-2%200l-.15-.08a2%202%200%200%200-2.73.73l-.22.38a2%202%200%200%200%20.73%202.73l.15.09a2%202%200%200%201%201%201.74v.5a2%202%200%200%201-1%201.74l-.15.09a2%202%200%200%200-.73%202.73l.22.38a2%202%200%200%200%202.73.73l.15-.08a2%202%200%200%201%202%200l.43.25a2%202%200%200%201%201%201.73V20a2%202%200%200%200%202%202h.44a2%202%200%200%200%202-2v-.18a2%202%200%200%201%201-1.73l.43-.25a2%202%200%200%201%202%200l.15.08a2%202%200%200%200%202.73-.73l.22-.38a2%202%200%200%200-.73-2.73l-.15-.09a2%202%200%200%201-1-1.74v-.5a2%202%200%200%201%201-1.74l.15-.09a2%202%200%200%200%20.73-2.73l-.22-.38a2%202%200%200%200-2.73-.73l-.15.08a2%202%200%200%201-2%200l-.43-.25a2%202%200%200%201-1-1.73V4a2%202%200%200%200-2-2Z'%20stroke='%23111827'%20stroke-width='1.8'%20stroke-linecap='round'%20stroke-linejoin='round'/%3e%3ccircle%20cx='12'%20cy='12'%20r='3'%20stroke='%23111827'%20stroke-width='1.8'/%3e%3c/svg%3e", document.baseURI).href;
const SETTINGS_CLOSE_ICON_URL = new URL("data:image/svg+xml,%3csvg%20width='20'%20height='20'%20viewBox='0%200%2020%2020'%20fill='none'%20xmlns='http://www.w3.org/2000/svg'%3e%3cpath%20d='M5.10216%205.10222C5.40529%204.7991%205.89591%204.7991%206.19904%205.10222L9.99975%208.90285L13.8007%205.10222C13.9465%204.95837%2014.1432%204.87801%2014.3481%204.8787C14.5529%204.87938%2014.7491%204.96104%2014.8939%205.10587C15.0387%205.25069%2015.1204%205.44692%2015.1211%205.65173C15.1218%205.85654%2015.0414%206.05331%2014.8976%206.1991L11.0969%2010L14.8976%2013.801C15.1873%2014.0907%2015.1998%2014.5525%2014.9354%2014.8572L14.8976%2014.8978C14.5944%2015.201%2014.1038%2015.201%2013.8007%2014.8978L9.99975%2011.0972L6.19881%2014.8978C6.12697%2014.9707%206.04143%2015.0285%205.94712%2015.0682C5.85281%2015.1078%205.7516%2015.1283%205.64931%2015.1287C5.54701%2015.129%205.44567%2015.1091%205.3511%2015.0701C5.25652%2015.0312%205.1706%2014.9738%205.09827%2014.9015C5.02594%2014.8292%204.96863%2014.7433%204.92964%2014.6487C4.89065%2014.5541%204.87076%2014.4528%204.8711%2014.3505C4.87144%2014.2482%204.89201%2014.147%204.93163%2014.0527C4.97125%2013.9584%205.02913%2013.8728%205.10194%2013.801L8.90256%2010L5.10216%206.1991C4.9635%206.06043%204.88251%205.87438%204.8755%205.67841C4.86848%205.48243%204.93596%205.29107%205.06435%205.14285L5.10216%205.10222Z'%20fill='black'%20fill-opacity='0.3'/%3e%3c/svg%3e", document.baseURI).href;
const THEME_STORAGE_KEY = "Velune.appearance.theme";
const FONT_SIZE_STORAGE_KEY = "Velune.appearance.font_size";

const PERF_DIAGNOSTICS_STORAGE_KEY = "Velune:performanceDiagnostics";
const PERF_SAMPLE_THRESHOLD_MS = 50;
// Public-market catalog quotes refresh every 2 minutes while the picker data lives.
const CATALOG_QUOTE_REFRESH_INTERVAL_MS = 120000;
// Watchlist quote polling cadence (15s) and favorite-strip repaint cadence (1s).
const WATCHLIST_QUOTE_POLL_INTERVAL_MS = 15000;
const FAVORITE_QUOTE_REPAINT_INTERVAL_MS = 1000;
const FONT_SIZE_OPTIONS = [{
  value: "small",
  label: "小",
  ariaLabel: "小，默认字号减一号"
}, {
  value: "default",
  label: "默认",
  ariaLabel: "默认字号"
}, {
  value: "medium",
  label: "中",
  ariaLabel: "中，默认字号加一号"
}, {
  value: "large",
  label: "大",
  ariaLabel: "大，默认字号加二号"
}];
const WINDOW_RESIZE_EDGE_PX = 12;
const WINDOW_TOP_EDGE_PX = 8;
const WINDOW_CORNER_ZONE_PX = 28;
const RESIZE_DRAG_START_PX = 3;

function resolveDefaultThemeName() {
  try {
    if (localStorage.getItem(THEME_STORAGE_KEY) === "dark") {
      return "dark";
    } else {
      return "light";
    }
  } catch {
    return "light";
  }
}
function applyColorTheme(t, e = false) {
  document.documentElement.dataset.theme = t;
  document.documentElement.style.colorScheme = t;
  if (e) {
    try {
      localStorage.setItem(THEME_STORAGE_KEY, t);
    } catch {}
  }
}
function setDocumentTheme(t) {
  desktopBridge.setAppTheme?.({
    theme: t
  })?.catch(() => {});
}
function isSupportedFontSize(t) {
  return t === "small" || t === "default" || t === "medium" || t === "large";
}
function resolveDefaultFontSize() {
  try {
    const t = localStorage.getItem(FONT_SIZE_STORAGE_KEY);
    if (isSupportedFontSize(t)) {
      return t;
    } else {
      return "default";
    }
  } catch {
    return "default";
  }
}
function applyFontScale(t, e = false) {
  document.documentElement.dataset.fontSize = t;
  if (e) {
    try {
      localStorage.setItem(FONT_SIZE_STORAGE_KEY, t);
    } catch {}
  }
}
const storedLanguageCode = readStoredLanguage();
const initialLanguageCode = storedLanguageCode || resolveStoredLanguage();
applyLanguage(initialLanguageCode);
const defaultThemeName = resolveDefaultThemeName();
applyColorTheme(defaultThemeName);
const defaultFontSize = resolveDefaultFontSize();
applyFontScale(defaultFontSize);
setDocumentTheme(defaultThemeName);
function readPerfDiagnosticsFlag() {
  try {
    return /^(1|true|yes|on)$/i.test(String(localStorage.getItem(PERF_DIAGNOSTICS_STORAGE_KEY) || "").trim());
  } catch {
    return false;
  }
}
const perfDiagnosticsEnabled = readPerfDiagnosticsFlag();
function readPerformanceTimestamp() {
  if (perfDiagnosticsEnabled) {
    return performance.now();
  } else {
    return 0;
  }
}
function logPerformanceSample(t, e, n = {}) {
  if (!e || !perfDiagnosticsEnabled) {
    return;
  }
  const i = Math.round((performance.now() - e) * 10) / 10;
  if (i < PERF_SAMPLE_THRESHOLD_MS) {
    return;
  }
  const r = typeof n == "function" ? n() : n;
  desktopBridge.debugLog?.({
    event: `perf.${t}`,
    payload: {
      ...r,
      durationMs: i
    }
  }).catch(() => {});
}
observeDomForI18n(document.body);
