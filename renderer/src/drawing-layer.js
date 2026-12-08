"use strict";
// Interactive drawing layer: tools, selections, text and order-line overlays.
// Default candle-cache ages: entries younger than 5 minutes are fresh,
// entries older than 7 days are treated as stale.
const DEFAULT_CACHE_FRESH_AGE_MS = 300000;
const DEFAULT_CACHE_STALE_AGE_MS = 604800000;
// Cap for the pointer "magic trail" decoration overlay.
const MAX_MAGIC_TRAIL_POINTS = 18;

class DrawingController {
  host;
  chartElement;
  overlay;
  orderLineContent;
  orderPositionCardLayer;
  content;
  strategyContent;
  strategyTextHitContent;
  toolbar;
  status;
  selectionToolbar;
  strategyTextSizeToolbar;
  axisMarkerLayer;
  clearDialog;
  horizontalLineSettings = new HorizontalLineSettings();
  fibonacciSettingsPreview = null;
  labelMaskPrefix = `drawing-label-${crypto.randomUUID()}`;
  horizontalLineTextEdit = null;
  getChart;
  getCandleSeries;
  getMagnetIndicatorSeries;
  getSymbol;
  getInterval;
  getCandles;
  getVolumeCandles;
  volumeFutures;
  volumeHistory;
  volumeCalculations = new Map();
  bindControlEvents;
  controlActive;
  clearScopeLabel;
  resolveControlTarget;
  onSharedToolStateChanged;
  onSurfaceFocus;
  onDrawingStateChanged;
  timeOffsetSeconds;
  drawingScope;
  paneIndex;
  storageSessionId;
  drawingVisibility;
  applyingExternalSync = false;
  drawings = [];
  strategyDrawings = [];
  orderLines = [];
  openOrderPositionCardId = null;
  hoveredStrategyTextDrawingId = null;
  strategyTextSizeToolbarVisibility;
  strategyTextSizeToolbarPosition = null;
  strategyTextSizeToolbarDrag = null;
  suppressStrategyTextSizeToolbarClick = false;
  redoStack = [];
  getNavigation;
  activeTool = "crosshair";
  activeMenu = null;
  activeSelectionMenu = null;
  draft = null;
  draftConfirmedPointCount = 0;
  draftRequiredPointCount = 0;
  pendingTextDrawingId = null;
  openPinNoteId = null;
  selectedDrawingId = null;
  drawingHandlesHideTimer = null;
  volumeProfileTimers = new Map();
  selectionToolbarHideTimer = null;
  selectionToolbarInteractedDrawingId = null;
  dismissedSelectionToolbarDrawingId = null;
  dragState = null;
  selectionToolbarPosition = null;
  selectionToolbarDrag = null;
  pointerId = null;
  pointerStart = null;
  dragRedrawFrame = null;
  pendingPointerMoves = [];
  pointerInteraction = {};
  manualLayer;
  hoverText;
  projectionTimes = null;
  crosshair;
  selectionToolbarStyleKey = "";
  selectionToolbarSize = {
    width: 326,
    height: 42
  };
  selectionToolbarResizeObserver;
  stayInDrawingMode = false;
  magnetEnabled = false;
  magnetMode = "weak";
  snapToIndicators = false;
  magnetModifierHeld = false;
  lastMagnetPointerEvent = null;
  drawingsLocked = false;
  get drawingsHidden() {
    return this.drawingVisibility.strategyHidden && this.drawingVisibility.manualHidden;
  }
  userDrawingEnabled = true;
  destroyed = false;
  clearDialogTrigger = null;
  lastToolByGroup = new Map(Ck.map(e => [e.id, e.defaultTool]));
  drawingStyles = new Map();
  symbolGlyph = "🙂";
  pendingImageReference = "";
  pendingImageSelection = null;
  imageDialog = new ImageDialog();
  favoriteTools = new Set();
  magicTrail = null;
  magicTrailTime = 0;
  constructor(e) {
    const n = Y_e();
    this.magnetEnabled = n.enabled;
    this.magnetMode = n.mode;
    this.snapToIndicators = n.snapToIndicators;
    try {
      const _ = JSON.parse(window.localStorage.getItem("Velune.drawing-favorites.v1") ?? "[]");
      if (Array.isArray(_)) {
        this.favoriteTools = new Set(_.filter(y => Te(y)));
      }
    } catch {}
    this.getNavigation = e.getNavigation;
    this.host = e.host;
    this.chartElement = e.chartElement;
    this.overlay = e.overlay;
    this.bindControlEvents = e.bindControlEvents !== false;
    this.controlActive = e.controlActive !== false;
    this.clearScopeLabel = e.clearScopeLabel?.trim() || "";
    this.resolveControlTarget = e.resolveControlTarget;
    this.onSharedToolStateChanged = e.onSharedToolStateChanged;
    this.onSurfaceFocus = e.onSurfaceFocus;
    this.onDrawingStateChanged = e.onDrawingStateChanged;
    this.storageSessionId = X2(e.storageSessionId);
    this.drawingScope = C5(e.drawingScope);
    this.paneIndex = Math.max(0, Math.trunc(e.paneIndex ?? 0));
    this.drawings = nq(this.storageSessionId);
    this.strategyDrawings = DL(this.storageSessionId);
    for (const _ of [...this.drawings].reverse()) {
      if (!this.drawingStyles.has(_.tool)) {
        this.drawingStyles.set(_.tool, LL(_));
      }
    }
    const i = this.overlay.querySelector("[data-trading-order-lines]");
    const r = this.host.querySelector("[data-trading-order-position-cards]");
    const a = this.overlay.querySelector("[data-drawing-content]");
    const o = this.overlay.querySelector("[data-strategy-drawing-content]");
    const s = this.overlay.querySelector("[data-strategy-text-hit-content]");
    const d = e.controlsHost ?? this.host;
    const u = d.querySelector("[data-drawing-toolbar]");
    const h = d.querySelector("[data-drawing-status]");
    const p = this.host.querySelector("[data-drawing-selection]");
    const f = this.host.querySelector("[data-strategy-text-size-toolbar]");
    const m = this.host.querySelector("[data-drawing-axis-markers]");
    const g = d.querySelector("[data-drawing-clear-dialog]");
    if (!i || !r || !a || !o || !s || !u || !h || !p || !f || !m || !g) {
      throw new Error("Trading drawing surface is incomplete");
    }
    this.orderLineContent = i;
    this.orderPositionCardLayer = r;
    this.content = a;
    this.manualLayer = new ManualDrawingLayer(a);
    this.hoverText = new HoverDrawingText(this.overlay, a, () => this.userDrawingEnabled && !this.draft && !this.dragState && !this.horizontalLineSettings.open && !this.horizontalLineTextEdit && Te(this.activeTool)?.kind === "cursor");
    this.strategyContent = o;
    this.strategyTextHitContent = s;
    this.toolbar = u;
    this.status = h;
    this.selectionToolbar = p;
    this.selectionToolbarResizeObserver = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(_ => {
      const y = _[0]?.borderBoxSize?.[0];
      if (!!y?.inlineSize && !!y.blockSize && !this.destroyed) {
        this.selectionToolbarSize = {
          width: y.inlineSize,
          height: y.blockSize
        };
        this.positionSelectionToolbar(this.plotBounds());
      }
    });
    this.selectionToolbarResizeObserver?.observe(p);
    this.strategyTextSizeToolbar = f;
    this.axisMarkerLayer = m;
    this.clearDialog = g;
    this.getChart = e.getChart;
    this.getCandleSeries = e.getCandleSeries;
    this.getMagnetIndicatorSeries = e.getMagnetIndicatorSeries ?? (() => []);
    this.getSymbol = e.getSymbol;
    this.getInterval = e.getInterval;
    this.getCandles = e.getCandles;
    this.getVolumeCandles = e.getVolumeCandles ?? e.getCandles;
    this.volumeFutures = e.volumeFutures ?? (() => /:(FUTURES|USDM):/i.test(this.getSymbol()));
    if (e.loadVolumeHistory) {
      this.volumeHistory = new VolumeHistoryCache(e.loadVolumeHistory, () => {
        if (!this.destroyed) {
          this.redraw();
        }
      });
    }
    this.strategyTextSizeToolbarVisibility = new FloatingToolbar(this.strategyTextSizeToolbar, this.chartElement.parentElement ?? this.chartElement, this.chartElement, () => {
      this.strategyTextSizeToolbarPosition = null;
      this.updateStrategyTextSizeToolbar(this.plotBounds());
    });
    this.timeOffsetSeconds = e.timeOffsetSeconds;
    this.host.dataset.drawingCursor = this.activeTool;
    this.crosshair = new CrosshairOverlay(this.overlay, () => this.getChart()?.panes()[this.paneIndex]?.getHTMLElement()?.children[1]?.querySelector("canvas:last-of-type") ?? null);
    this.drawingVisibility = new DrawingVisibilityStore(this.storageSessionId, () => this.redraw());
    this.bindEvents();
    if (this.controlActive) {
      this.updateToolbarState();
    }
    this.redraw();
  }
  sharedToolState() {
    const e = Object.fromEntries([...this.drawingStyles.entries()].map(([n, i]) => [n, {
      ...i
    }]));
    return {
      activeTool: this.activeTool,
      lastToolByGroup: Object.fromEntries(this.lastToolByGroup),
      stayInDrawingMode: this.stayInDrawingMode,
      magnetEnabled: this.magnetEnabled,
      magnetMode: this.magnetMode,
      snapToIndicators: this.snapToIndicators,
      drawingStyles: e,
      symbolGlyph: this.symbolGlyph,
      favoriteTools: [...this.favoriteTools]
    };
  }
  applySharedToolState(e) {
    const n = Te(e.activeTool);
    if (n) {
      if (this.activeTool !== n.id) {
        if (this.pendingTextDrawingId) {
          this.discardPendingTextDrawing();
        }
        if (this.dragState) {
          this.cancelSelectionDrag();
        } else {
          this.cancelDraft();
        }
      }
      if (this.activeTool !== n.id || n.kind !== "cursor") {
        this.getNavigation?.()?.setTool(null);
      }
      this.activeTool = n.id;
      for (const i of Ck) {
        const r = Te(e.lastToolByGroup?.[i.id]);
        if (r && wm(r.id) === i.id) {
          this.lastToolByGroup.set(i.id, r.id);
        }
      }
      this.lastToolByGroup.set(wm(n.id), n.id);
      this.host.dataset.drawingCursor = n.id;
      if (e.symbolGlyph) {
        this.symbolGlyph = e.symbolGlyph;
      }
      if (e.favoriteTools) {
        this.favoriteTools = new Set(e.favoriteTools);
      }
      if (e.drawingStyles && typeof e.drawingStyles == "object") {
        this.drawingStyles.clear();
        for (const i of oK) {
          if (Object.prototype.hasOwnProperty.call(e.drawingStyles, i.id)) {
            this.drawingStyles.set(i.id, kbe(e.drawingStyles[i.id], i.id));
          }
        }
      }
      this.stayInDrawingMode = e.stayInDrawingMode;
      this.magnetEnabled = e.magnetEnabled;
      this.magnetMode = e.magnetMode === "strong" ? "strong" : "weak";
      this.snapToIndicators = e.snapToIndicators === true;
      this.overlay.classList.toggle("drawing-active", n.kind !== "cursor");
      if (n.kind !== "cursor") {
        this.hideStrategyTextSizeToolbar();
      }
      this.overlay.dataset.drawingTool = n.id;
      if (this.controlActive) {
        this.setStatus(this.activeToolLabel());
        this.updateToolbarState();
      }
    }
  }
  setControlActive(e) {
    if (e === this.controlActive) {
      if (e) {
        this.updateToolbarState();
      }
      return;
    }
    this.controlActive = e;
    if (!e) {
      this.hideStrategyTextSizeToolbar();
      this.closeToolMenus();
      this.closeSelectionMenus();
      this.cancelDraft();
      this.cancelSelectionDrag();
      this.releasePointer();
      this.selectDrawing(null);
      return;
    }
    this.setStatus(this.activeToolLabel());
    this.updateToolbarState();
    this.redraw();
  }
  setUserDrawingEnabled(e) {
    this.userDrawingEnabled = e;
    if (!e) {
      this.imageDialog.close();
    }
    if (this.bindControlEvents) {
      this.toolbar.toggleAttribute("inert", !e);
      this.toolbar.setAttribute("aria-hidden", String(!e));
    }
    if (e) {
      this.updateToolbarState();
      this.redraw();
      return;
    }
    this.closeToolMenus();
    this.hideStrategyTextSizeToolbar();
    this.closeSelectionMenus();
    this.cancelDraft();
    this.cancelSelectionDrag();
    this.releasePointer();
    this.selectDrawing(null);
    this.selectTool(this.lastToolByGroup.get("cursor") ?? "crosshair");
  }
  setOrderLines(e) {
    this.orderLines = e.flatMap(n => n && typeof n.id == "string" && typeof n.marketId == "string" && typeof n.label == "string" && typeof n.shortLabel == "string" && Number.isFinite(n.price) && n.price > 0 ? [{
      ...n
    }] : []);
    this.redraw();
  }
  switchStorageSession(e, n = {}) {
    const i = X2(e);
    if (i === this.storageSessionId) {
      return;
    }
    const r = this.storageSessionId;
    this.imageDialog.close();
    this.finishHorizontalLineTextEdit(false);
    this.horizontalLineSettings.close();
    const o = (n.migrateFromSessionId ? X2(n.migrateFromSessionId) : "") === r;
    this.releasePointer();
    this.finishSelectionToolbarDrag();
    this.storageSessionId = i;
    if (o) {
      this.applyingExternalSync = true;
      const s = this.persistDrawings(false);
      this.applyingExternalSync = false;
      const c = this.persistStrategyDrawings(false);
      try {
        if (s) {
          window.localStorage.removeItem(Ul(r));
        }
        if (c) {
          window.localStorage.removeItem(Ul(r));
        }
      } catch {}
    } else {
      this.drawings = nq(this.storageSessionId);
      this.strategyDrawings = DL(this.storageSessionId);
    }
    this.redoStack = [];
    this.draft = null;
    this.dragState = null;
    this.pendingTextDrawingId = null;
    this.selectedDrawingId = null;
    this.hideStrategyTextSizeToolbar();
    this.selectionToolbarPosition = null;
    this.draftConfirmedPointCount = 0;
    this.draftRequiredPointCount = 0;
    this.drawingsLocked = false;
    this.overlay.classList.remove("dragging-drawing");
    this.closeSelectionMenus();
    this.drawingVisibility.switchSession(i, o);
    this.redraw();
    this.updateToolbarState();
  }
  bindEvents() {
    if (this.bindControlEvents) {
      this.toolbar.addEventListener("click", this.handleToolbarClick);
      this.clearDialog.addEventListener("click", this.handleClearDialogClick);
      this.clearDialog.addEventListener("cancel", this.handleClearDialogCancel);
      this.clearDialog.addEventListener("close", this.handleClearDialogClose);
    }
    this.selectionToolbar.addEventListener("click", this.handleSelectionToolbarClick);
    this.selectionToolbar.addEventListener("pointerdown", this.handleSelectionToolbarPointerDown);
    this.selectionToolbar.addEventListener("pointermove", this.handleSelectionToolbarPointerMove);
    this.selectionToolbar.addEventListener("pointerup", this.handleSelectionToolbarPointerUp);
    this.selectionToolbar.addEventListener("pointercancel", this.handleSelectionToolbarPointerCancel);
    this.selectionToolbar.addEventListener("lostpointercapture", this.handleSelectionToolbarPointerCancel);
    this.strategyTextHitContent.addEventListener("pointerover", this.handleStrategyTextPointerOver);
    this.strategyTextHitContent.addEventListener("pointerout", this.handleStrategyTextPointerOut);
    this.strategyTextHitContent.addEventListener("focusin", this.handleStrategyTextFocusIn);
    this.strategyTextHitContent.addEventListener("focusout", this.handleStrategyTextFocusOut);
    this.strategyTextHitContent.addEventListener("keydown", this.handleStrategyTextTriggerKeyDown);
    this.strategyTextSizeToolbar.addEventListener("click", this.handleStrategyTextSizeToolbarClick);
    this.strategyTextSizeToolbar.addEventListener("pointerdown", this.handleStrategyTextSizeToolbarPointerDown);
    document.addEventListener("pointermove", this.handleStrategyTextSizeToolbarPointerMove);
    document.addEventListener("pointerup", this.handleStrategyTextSizeToolbarPointerUp);
    document.addEventListener("pointercancel", this.handleStrategyTextSizeToolbarPointerCancel);
    this.strategyTextSizeToolbar.addEventListener("lostpointercapture", this.handleStrategyTextSizeToolbarPointerCancel);
    window.addEventListener("blur", this.finishStrategyTextSizeToolbarDrag);
    this.chartElement.addEventListener("trading-navigation-tool-change", this.handleNavigationToolChange);
    this.chartElement.addEventListener("pointerdown", this.handleSurfacePointerDown, {
      capture: true
    });
    this.orderLineContent.addEventListener("pointerover", this.handleOrderPositionPointerOver);
    this.orderLineContent.addEventListener("pointerout", this.handleOrderPositionPointerOut);
    this.orderLineContent.addEventListener("focusin", this.handleOrderPositionFocusIn);
    this.orderLineContent.addEventListener("focusout", this.handleOrderPositionFocusOut);
    this.overlay.addEventListener("pointerdown", this.handlePointerDown);
    this.overlay.addEventListener("click", this.handleHorizontalLineAddTextClick);
    this.overlay.addEventListener("keydown", this.handleHorizontalLineAddTextKeyDown);
    this.overlay.addEventListener("contextmenu", this.handleContextMenu);
    this.overlay.addEventListener("dblclick", this.handleDrawingDoubleClick);
    this.overlay.addEventListener("wheel", this.handleWheel, {
      passive: false
    });
    document.addEventListener("pointermove", this.handlePointerMove);
    document.addEventListener("pointerup", this.handlePointerUp);
    document.addEventListener("pointercancel", this.handlePointerCancel);
    document.addEventListener("paste", this.handleDrawingImagePaste);
    this.overlay.addEventListener("lostpointercapture", this.handlePointerCancel);
    window.addEventListener("blur", this.cancelPointerInteraction);
    document.addEventListener("pointerdown", this.handleChartBackgroundPointerDown, true);
    document.addEventListener("pointerdown", this.handleToolMenuOutsidePointerDown, true);
    document.addEventListener("pointerdown", this.handleOutsidePointerDown);
    document.addEventListener("keydown", this.handleKeyDown);
    document.addEventListener("keydown", this.handleMagnetModifierChange, true);
    document.addEventListener("keyup", this.handleMagnetModifierChange, true);
  }
  controlTarget() {
    const e = this.resolveControlTarget?.();
    if (e && !e.destroyed) {
      return e;
    } else {
      return this;
    }
  }
  focusPane(e) {
    if (this.paneIndex === e) {
      this.onSurfaceFocus?.(this);
    }
  }
  handleNavigationToolChange = () => this.controlTarget().updateToolbarState();
  handleSurfacePointerDown = () => {
    this.onSurfaceFocus?.(this);
  };
  handleChartBackgroundPointerDown = e => {
    const n = e.target;
    if (e.button !== 0 || !(n instanceof Element) || !this.chartElement.contains(n) && !this.overlay.contains(n) || n.closest("[data-drawing-id], button, input, textarea, select, [contenteditable=true], [role=menu], [role=dialog]")) {
      return;
    }
    if (this.userDrawingEnabled && Te(this.activeTool)?.kind === "cursor") {
      const r = !this.drawingVisibility.manualHidden && this.drawingVisibility.latestHidden(this.drawings.filter(a => matchesDrawingContext(a, this.getSymbol(), this.getInterval(), this.drawingScope)));
      if (r || this.drawingVisibility.strategyHidden) {
        this.onSurfaceFocus?.(this);
      }
      if (this.drawingVisibility.strategyHidden) {
        this.strategyTextSizeToolbarVisibility.restore();
        this.updateStrategyTextSizeToolbar(this.plotBounds());
      }
      if (r) {
        this.selectDrawing(r.id);
        const a = this.eventScreenPoint(e);
        this.selectionToolbarPosition = {
          x: a.x,
          y: a.y + 18
        };
        this.updateSelectionToolbar(this.plotBounds());
        return;
      }
    }
    if (!this.selectedDrawingId) {
      return;
    }
    const i = this.selectedDrawing();
    if (i && (Si(i.tool) || Aa(i.tool))) {
      this.selectDrawing(null);
      return;
    }
    this.dismissSelectionToolbar();
    this.clearDrawingHandlesHideTimer();
    this.overlay.classList.add("drawing-handles-idle");
  };
  orderPositionTrigger(e) {
    if (e instanceof Element) {
      return e.closest("[data-trading-order-card-trigger]");
    } else {
      return null;
    }
  }
  setOpenOrderPositionCard(e) {
    this.openOrderPositionCardId = e;
    let n = false;
    this.orderPositionCardLayer.querySelectorAll("[data-trading-order-card]").forEach(i => {
      const r = e !== null && i.dataset.tradingOrderCard === e;
      i.toggleAttribute("hidden", !r);
      i.setAttribute("aria-hidden", String(!r));
      n ||= r;
    });
    if (e !== null && !n) {
      this.openOrderPositionCardId = null;
    }
  }
  handleOrderPositionPointerOver = e => {
    const n = this.orderPositionTrigger(e.target);
    if (n?.dataset.tradingOrderCardTrigger) {
      this.setOpenOrderPositionCard(n.dataset.tradingOrderCardTrigger);
    }
  };
  handleOrderPositionPointerOut = e => {
    const n = this.orderPositionTrigger(e.target);
    if (n) {
      if ((!(e.relatedTarget instanceof Node) || !n.contains(e.relatedTarget)) && !n.matches(":focus, :focus-within")) {
        this.setOpenOrderPositionCard(null);
      }
    }
  };
  handleOrderPositionFocusIn = e => {
    const n = this.orderPositionTrigger(e.target);
    if (n?.dataset.tradingOrderCardTrigger) {
      this.setOpenOrderPositionCard(n.dataset.tradingOrderCardTrigger);
    }
  };
  handleOrderPositionFocusOut = e => {
    const n = this.orderPositionTrigger(e.target);
    if (n) {
      if ((!(e.relatedTarget instanceof Node) || !n.contains(e.relatedTarget)) && !n.matches(":hover")) {
        this.setOpenOrderPositionCard(null);
      }
    }
  };
  strategyTextSizeTrigger(e) {
    if (e instanceof Element) {
      return e.closest("[data-strategy-text-size-trigger]");
    } else {
      return null;
    }
  }
  strategyTextDrawingsForCurrentContext() {
    const e = this.getSymbol();
    const n = this.getInterval();
    return this.strategyDrawings.filter(i => $l(i, e, n) && Te(i.tool)?.kind === "text");
  }
  strategyTextDrawing(e) {
    if (e) {
      return this.strategyTextDrawingsForCurrentContext().find(n => n.id === e) ?? null;
    } else {
      return null;
    }
  }
  hideStrategyTextSizeToolbar() {
    this.finishStrategyTextSizeToolbarDrag();
    this.hoveredStrategyTextDrawingId = null;
    this.strategyTextSizeToolbarVisibility.setAvailable(false);
  }
  showStrategyTextSizeToolbar(e) {
    if (!!this.userDrawingEnabled && Te(this.activeTool)?.kind === "cursor" && !!this.strategyTextDrawing(e)) {
      this.updateStrategyTextSizeToolbar(this.plotBounds());
    }
  }
  adjustStrategyTextFontSize(e) {
    if (!this.strategyTextDrawing(this.hoveredStrategyTextDrawingId)) {
      this.hideStrategyTextSizeToolbar();
      return;
    }
    let i = false;
    for (const r of this.strategyTextDrawingsForCurrentContext()) {
      const a = r.fontSize ?? (r.tool === "note" ? Hd : ks);
      const o = tq(a, e);
      if (o !== a) {
        r.fontSize = o;
        i = true;
      }
    }
    if (!i) {
      this.updateStrategyTextSizeToolbar(this.plotBounds());
      return;
    }
    this.persistStrategyDrawings();
    this.redraw();
    this.setStatus(`当前图表全部标注已${e === "decrease" ? "缩小" : "放大"}`);
  }
  dismissStrategyTextSizeToolbar() {
    this.strategyTextSizeToolbarVisibility.dismiss();
    this.hideStrategyTextSizeToolbar();
    this.chartElement.focus({
      preventScroll: true
    });
  }
  handleStrategyTextPointerOver = e => {
    const i = this.strategyTextSizeTrigger(e.target)?.dataset.strategyTextSizeTrigger;
    if (i) {
      this.showStrategyTextSizeToolbar(i);
    }
  };
  handleStrategyTextPointerOut = e => {
    const n = this.strategyTextSizeTrigger(e.target);
    if (n) {
      if ((!(e.relatedTarget instanceof Node) || !n.contains(e.relatedTarget) && !this.strategyTextSizeToolbar.contains(e.relatedTarget)) && !n.matches(":focus, :focus-within")) {
        this.updateStrategyTextSizeToolbar(this.plotBounds());
      }
    }
  };
  handleStrategyTextFocusIn = e => {
    const n = this.strategyTextSizeTrigger(e.target)?.dataset.strategyTextSizeTrigger;
    if (n) {
      this.showStrategyTextSizeToolbar(n);
    }
  };
  handleStrategyTextFocusOut = e => {
    const n = this.strategyTextSizeTrigger(e.target);
    if (n) {
      if ((!(e.relatedTarget instanceof Node) || !n.contains(e.relatedTarget) && !this.strategyTextSizeToolbar.contains(e.relatedTarget)) && !n.matches(":hover")) {
        this.updateStrategyTextSizeToolbar(this.plotBounds());
      }
    }
  };
  handleStrategyTextTriggerKeyDown = e => {
    const n = this.strategyTextSizeTrigger(e.target)?.dataset.strategyTextSizeTrigger;
    if (!n) {
      return;
    }
    if (e.key === "Escape") {
      this.updateStrategyTextSizeToolbar(this.plotBounds());
      return;
    }
    const i = e.key === "+" || e.key === "=" || e.key === "ArrowUp" ? "increase" : e.key === "-" || e.key === "_" || e.key === "ArrowDown" ? "decrease" : null;
    if (i) {
      e.preventDefault();
      e.stopPropagation();
      this.showStrategyTextSizeToolbar(n);
      this.adjustStrategyTextFontSize(i);
    }
  };
  handleStrategyTextSizeToolbarClick = e => {
    e.stopPropagation();
    const n = this.suppressStrategyTextSizeToolbarClick;
    this.suppressStrategyTextSizeToolbarClick = false;
    if (n && e.detail !== 0) {
      e.preventDefault();
      return;
    }
    const i = e.target instanceof Element ? e.target.closest("[data-strategy-text-size-action]") : null;
    const r = i?.dataset.strategyTextSizeAction;
    if (!i?.disabled && (r === "decrease" || r === "increase" || r === "dismiss" || r === "toggle-visibility")) {
      e.preventDefault();
      this.onSurfaceFocus?.(this);
      if (r === "toggle-visibility") {
        this.strategyTextSizeToolbarPosition = {
          x: parseFloat(this.strategyTextSizeToolbar.style.left),
          y: parseFloat(this.strategyTextSizeToolbar.style.top)
        };
        this.drawingVisibility.toggleAi();
        this.setStatus(this.drawingVisibility.strategyHidden ? "当前窗口画线已隐藏" : "当前窗口画线已显示");
        return;
      }
      if (r === "dismiss") {
        this.dismissStrategyTextSizeToolbar();
        return;
      }
      this.adjustStrategyTextFontSize(r);
    }
  };
  handleStrategyTextSizeToolbarPointerDown = e => {
    e.stopPropagation();
    if (e.button === 0 && !!e.isPrimary && !this.strategyTextSizeToolbarDrag) {
      this.suppressStrategyTextSizeToolbarClick = false;
      if (!(e.target instanceof Element) || !e.target.closest("[data-strategy-text-size-action=\"dismiss\"]")) {
        this.onSurfaceFocus?.(this);
        this.strategyTextSizeToolbarDrag = {
          pointerId: e.pointerId,
          startClient: {
            x: e.clientX,
            y: e.clientY
          },
          startPosition: {
            x: parseFloat(this.strategyTextSizeToolbar.style.left),
            y: parseFloat(this.strategyTextSizeToolbar.style.top)
          },
          moved: false
        };
        retainRenderGate(this);
      }
    }
  };
  handleStrategyTextSizeToolbarPointerMove = e => {
    const n = this.strategyTextSizeToolbarDrag;
    if (!n || n.pointerId !== e.pointerId) {
      return;
    }
    const i = e.clientX - n.startClient.x;
    const r = e.clientY - n.startClient.y;
    if (!!n.moved || !(Math.hypot(i, r) < 4)) {
      e.preventDefault();
      e.stopPropagation();
      if (!n.moved) {
        n.moved = true;
        this.suppressStrategyTextSizeToolbarClick = true;
        this.strategyTextSizeToolbar.classList.add("dragging");
        this.strategyTextSizeToolbar.dataset.dragging = "true";
        if (e.type !== "pointerup") {
          this.strategyTextSizeToolbar.setPointerCapture(e.pointerId);
        }
      }
      this.strategyTextSizeToolbarPosition = C7({
        x: n.startPosition.x + i,
        y: n.startPosition.y + r
      }, this.plotBounds(), {
        width: this.strategyTextSizeToolbar.offsetWidth,
        height: this.strategyTextSizeToolbar.offsetHeight
      });
      this.strategyTextSizeToolbar.style.left = `${this.strategyTextSizeToolbarPosition.x}px`;
      this.strategyTextSizeToolbar.style.top = `${this.strategyTextSizeToolbarPosition.y}px`;
    }
  };
  handleStrategyTextSizeToolbarPointerUp = e => {
    if (this.strategyTextSizeToolbarDrag?.pointerId === e.pointerId) {
      this.handleStrategyTextSizeToolbarPointerMove(e);
      this.finishStrategyTextSizeToolbarDrag();
    }
  };
  handleStrategyTextSizeToolbarPointerCancel = e => {
    if (this.strategyTextSizeToolbarDrag?.pointerId === e.pointerId) {
      this.finishStrategyTextSizeToolbarDrag();
    }
  };
  finishStrategyTextSizeToolbarDrag = () => {
    const e = this.strategyTextSizeToolbarDrag?.pointerId;
    this.strategyTextSizeToolbarDrag = null;
    this.strategyTextSizeToolbar.classList.remove("dragging");
    delete this.strategyTextSizeToolbar.dataset.dragging;
    if (e !== undefined && this.strategyTextSizeToolbar.hasPointerCapture(e)) {
      this.strategyTextSizeToolbar.releasePointerCapture(e);
    }
    if (e !== undefined) {
      releaseRenderGate(this);
    }
  };
  topmostStrategyTextSizeTarget() {
    const e = new Map(this.strategyTextDrawingsForCurrentContext().map(i => [i.id, i]));
    let n = null;
    for (const i of this.strategyTextHitContent.querySelectorAll("[data-strategy-text-size-trigger]")) {
      const r = i.dataset.strategyTextSizeTrigger;
      const a = r ? e.get(r) : undefined;
      const o = i.querySelector(".trading-strategy-text-size-hit-target");
      if (!a || !o) {
        continue;
      }
      const s = {
        x: Number(o.getAttribute("x")),
        y: Number(o.getAttribute("y")),
        width: Number(o.getAttribute("width")),
        height: Number(o.getAttribute("height"))
      };
      if (!![s.x, s.y, s.width, s.height].every(Number.isFinite) && !(s.width <= 0) && !(s.height <= 0)) {
        if (!n || s.y < n.bounds.y || s.y === n.bounds.y && s.x < n.bounds.x) {
          n = {
            drawing: a,
            bounds: s
          };
        }
      }
    }
    return n;
  }
  handleWheel = e => {
    this.setOpenOrderPositionCard(null);
    const n = this.chartElement.firstElementChild;
    if (!n) {
      return;
    }
    const i = new WheelEvent("wheel", Fbe(e));
    n.dispatchEvent(i);
    if (i.defaultPrevented) {
      e.preventDefault();
    }
  };
  handleToolbarClick = e => {
    const n = this.controlTarget();
    if (n !== this) {
      n.handleToolbarClick(e);
      return;
    }
    if (!this.userDrawingEnabled) {
      return;
    }
    const i = e.target instanceof Element ? e.target.closest("[data-drawing-action]") : null;
    const r = i?.dataset.drawingAction;
    if (!!i && !!r) {
      e.stopPropagation();
      if (r === "screenshot") {
        this.closeToolMenus();
        $ye(this.toolbar);
        return;
      }
      if (r === "toggle-favorite") {
        const a = i.dataset.favoriteTool;
        if (this.favoriteTools.has(a)) {
          this.favoriteTools.delete(a);
        } else {
          this.favoriteTools.add(a);
        }
        try {
          window.localStorage.setItem("Velune.drawing-favorites.v1", JSON.stringify([...this.favoriteTools]));
        } catch {}
        this.updateToolbarState();
        this.emitSharedToolState();
        return;
      }
      if (r === "symbol-tab") {
        const a = i.dataset.symbolTab;
        const o = this.toolbar.querySelector("[data-drawing-symbol-grid]");
        if (o && Uj[a]) {
          o.innerHTML = PL(a);
          o.scrollTop = 0;
        }
        this.toolbar.querySelectorAll("[data-symbol-tab]").forEach(s => s.setAttribute("aria-selected", String(s.dataset.symbolTab === a)));
        return;
      }
      if (r === "symbol-category") {
        const a = this.toolbar.querySelector("[data-drawing-symbol-grid]");
        if (a) {
          a.innerHTML = PL("emoji");
          const o = [0, 40, 48, 52, 56, 60, 64, 68][Number(i.dataset.symbolCategory)] ?? 0;
          a.children[o]?.scrollIntoView({
            block: "nearest"
          });
        }
        return;
      }
      if (r === "select-symbol") {
        const a = i.dataset.symbolGlyph ?? "🙂";
        const o = this.symbolGlyph === a;
        this.symbolGlyph = a;
        if (o) {
          this.toggleToolbarTool(i.dataset.symbolTool);
        } else {
          this.selectTool(i.dataset.symbolTool);
        }
        this.closeToolMenus();
        return;
      }
      if (r === "select-tool") {
        if (i.dataset.drawingTool === "image") {
          this.closeToolMenus();
          this.pickDrawingImage();
          return;
        }
        this.toggleToolbarTool(i.dataset.drawingTool);
        this.closeToolMenus();
        return;
      }
      if (r === "select-group-tool") {
        const a = i.dataset.drawingGroupId;
        if (a === "icons" && (this.activeTool !== i.dataset.drawingTool || this.getNavigation?.()?.getTool())) {
          this.toggleToolMenu(a, i);
          return;
        }
        this.toggleToolbarTool(i.dataset.drawingTool);
        this.closeToolMenus();
        return;
      }
      if (r === "toggle-tool-menu") {
        this.toggleToolMenu(i.dataset.drawingGroupId, i);
        return;
      }
      if (r === "measure" || r === "zoom-in") {
        const a = this.getNavigation?.();
        const o = r === "measure" ? "measure" : "zoom";
        const s = a?.getTool() === o;
        this.selectTool(this.toolbarCursorTool());
        if (!s) {
          a?.setTool(o);
        }
        this.closeToolMenus();
        this.updateToolbarState();
        return;
      }
      if (r === "zoom-out") {
        this.getNavigation?.()?.setTool(null);
        this.zoomChart(1.25);
        return;
      }
      if (r === "toggle-magnet") {
        this.magnetEnabled = !this.magnetEnabled;
        this.setStatus(this.magnetEnabled ? "磁吸已开启" : "磁吸已关闭");
        this.saveMagnetPreferences();
        this.emitSharedToolState();
      } else if (r === "set-magnet-mode") {
        const a = i.dataset.magnetMode === "strong" ? "strong" : "weak";
        this.magnetEnabled = !this.magnetEnabled || this.magnetMode !== a;
        this.magnetMode = a;
        this.saveMagnetPreferences();
        this.closeToolMenus();
        this.setStatus(this.magnetEnabled ? this.magnetMode === "strong" ? "强磁铁" : "弱磁铁" : "磁吸已关闭");
        this.emitSharedToolState();
      } else if (r === "toggle-magnet-indicators") {
        this.snapToIndicators = !this.snapToIndicators;
        this.saveMagnetPreferences();
        this.emitSharedToolState();
      } else if (r === "toggle-stay") {
        this.stayInDrawingMode = !this.stayInDrawingMode;
        this.setStatus(this.stayInDrawingMode ? "保持绘图模式" : this.activeToolLabel());
        this.emitSharedToolState();
      } else if (r === "toggle-lock") {
        this.drawingsLocked = !this.drawingsLocked;
        this.drawings.forEach(a => {
          if (matchesDrawingContext(a, this.getSymbol(), this.getInterval(), this.drawingScope)) {
            a.locked = this.drawingsLocked;
          }
        });
        this.persistDrawings();
        this.setStatus(this.drawingsLocked ? "全部绘图已锁定" : "全部绘图已解锁");
      } else if (r === "toggle-visibility") {
        const a = !this.drawingsHidden;
        this.drawingVisibility.setLayers({
          strategyHidden: a,
          manualHidden: a
        });
        this.setStatus(this.drawingsHidden ? "绘图已隐藏" : "绘图已显示");
        this.redraw();
      } else if (r === "undo") {
        this.undo();
      } else if (r === "redo") {
        this.redo();
      } else if (r === "clear") {
        this.openClearDialog(i);
      }
      this.updateToolbarState();
    }
  };
  handleClearDialogClick = e => {
    const n = this.controlTarget();
    if (n !== this) {
      n.handleClearDialogClick(e);
      return;
    }
    const r = (e.target instanceof Element ? e.target.closest("[data-drawing-clear-action]") : null)?.dataset.drawingClearAction;
    if (r === "confirm") {
      this.clearAllDrawings();
      this.clearDialog.close();
      return;
    }
    if (r === "cancel" || e.target === this.clearDialog) {
      this.clearDialog.close();
    }
  };
  handleClearDialogCancel = e => {
    const n = this.controlTarget();
    if (n !== this) {
      n.handleClearDialogCancel(e);
      return;
    }
    e.preventDefault();
    this.clearDialog.close();
  };
  handleClearDialogClose = () => {
    const e = this.controlTarget();
    if (e !== this) {
      e.handleClearDialogClose();
      return;
    }
    const n = this.clearDialogTrigger;
    this.clearDialogTrigger = null;
    window.requestAnimationFrame(() => n?.focus());
  };
  openClearDialog(e) {
    this.closeToolMenus();
    this.closeSelectionMenus();
    this.clearDialogTrigger = e;
    const n = this.clearDialog.querySelector("#trading-drawing-clear-title");
    const i = this.clearDialog.querySelector("#trading-drawing-clear-description");
    if (n) {
      n.textContent = this.clearScopeLabel ? `清空${this.clearScopeLabel}的所有绘图？` : "清空本窗口所有绘图？";
    }
    if (i) {
      i.textContent = this.clearScopeLabel ? `${this.clearScopeLabel}的手动绘图及历史记录都将被永久删除，其他分屏不受影响。此操作无法撤销。` : "本窗口的手动绘图及历史记录都将被永久删除，其他窗口不受影响。此操作无法撤销。";
    }
    if (!this.clearDialog.open) {
      this.clearDialog.showModal();
    }
    window.requestAnimationFrame(() => {
      this.clearDialog.querySelector("[data-drawing-clear-action=\"cancel\"]")?.focus();
    });
  }
  handleSelectionToolbarPointerDown = e => {
    e.stopPropagation();
    if (e.button !== 0 || this.selectionToolbarDrag || (this.restartSelectionToolbarHideTimer(), !(e.target instanceof Element ? e.target.closest(".trading-drawing-selection-grip") : null))) {
      return;
    }
    e.preventDefault();
    this.closeSelectionMenus();
    const i = this.selectionToolbarPosition ?? {
      x: this.selectionToolbar.offsetLeft,
      y: this.selectionToolbar.offsetTop
    };
    this.selectionToolbarPosition = {
      ...i
    };
    this.selectionToolbarDrag = {
      pointerId: e.pointerId,
      startClient: {
        x: e.clientX,
        y: e.clientY
      },
      startPosition: {
        ...i
      }
    };
    this.clearSelectionToolbarHideTimer();
    this.selectionToolbar.classList.add("dragging");
    this.selectionToolbar.setPointerCapture?.(e.pointerId);
  };
  handleSelectionToolbarPointerMove = e => {
    const n = this.selectionToolbarDrag;
    if (!n || n.pointerId !== e.pointerId) {
      return;
    }
    e.preventDefault();
    e.stopPropagation();
    const i = this.plotBounds();
    const r = $L({
      x: n.startPosition.x + e.clientX - n.startClient.x,
      y: n.startPosition.y + e.clientY - n.startClient.y
    }, i, {
      width: this.selectionToolbar.offsetWidth,
      height: this.selectionToolbar.offsetHeight
    }, 12);
    this.selectionToolbarPosition = r;
    this.selectionToolbar.style.left = `${r.x}px`;
    this.selectionToolbar.style.top = `${r.y}px`;
  };
  handleSelectionToolbarPointerUp = e => {
    if (this.selectionToolbarDrag?.pointerId === e.pointerId) {
      e.preventDefault();
      e.stopPropagation();
      this.finishSelectionToolbarDrag();
      this.setStatus("已移动选项栏");
    }
  };
  handleSelectionToolbarPointerCancel = e => {
    if (this.selectionToolbarDrag?.pointerId === e.pointerId) {
      this.finishSelectionToolbarDrag();
    }
  };
  finishSelectionToolbarDrag() {
    const e = this.selectionToolbarDrag?.pointerId;
    this.selectionToolbarDrag = null;
    this.selectionToolbar.classList.remove("dragging");
    if (e !== undefined && this.selectionToolbar.hasPointerCapture?.(e)) {
      this.selectionToolbar.releasePointerCapture(e);
    }
    if (e !== undefined) {
      this.restartSelectionToolbarHideTimer();
    }
  }
  handleSelectionToolbarClick = e => {
    if (!this.userDrawingEnabled) {
      return;
    }
    this.restartSelectionToolbarHideTimer();
    const n = e.target instanceof Element ? e.target.closest("[data-drawing-selection-action]") : null;
    const i = n?.dataset.drawingSelectionAction;
    const r = this.selectedDrawing();
    if (!n || !i || !r) {
      return;
    }
    e.preventDefault();
    e.stopPropagation();
    if (i !== "hide-toolbar" && i !== "toggle-visibility" && i !== "delete") {
      this.selectionToolbarInteractedDrawingId = r.id;
      this.clearSelectionToolbarHideTimer();
    }
    if (i === "hide-toolbar") {
      this.dismissSelectionToolbar();
      return;
    }
    if (i === "toggle-visibility") {
      this.finishHorizontalLineTextEdit(true);
      this.closeSelectionMenus();
      this.drawingVisibility.toggle(r);
      this.setStatus(this.drawingVisibility.isHidden(r) ? "画线已隐藏，点击画布可恢复" : "画线已显示");
      return;
    }
    if (i === "settings") {
      this.openHorizontalLineSettings(r, n);
      return;
    }
    if (i === "pattern-label" && (ji(r.tool) || isRangeMeasureTool(r.tool))) {
      this.openHorizontalLineSettings(r, n, "text");
      return;
    }
    if (i === "pattern-fill" && (ji(r.tool) || r.tool === "time-cycles" || r.tool === "sector" || isRangeMeasureTool(r.tool))) {
      this.closeSelectionMenus();
      openColorPicker({
        anchor: n,
        value: isRangeMeasureTool(r.tool) ? bk(r) : r.tool === "sector" ? r.textBackgroundColor ?? "#9c6ade33" : r.tool === "time-cycles" ? Sk(r) : E0(r),
        onChange: s => {
          if (this.selectedDrawingId === r.id) {
            r.textBackgroundColor = s;
            this.persistDrawingEdit("已更新颜色", false);
          }
        },
        onClose: () => this.restartSelectionToolbarHideTimer()
      });
      return;
    }
    if (["toggle-color", "toggle-text-color", "toggle-text-background"].includes(i)) {
      const s = i === "toggle-text-background";
      const c = s ? "textBackgroundColor" : i === "toggle-text-color" && !j2(r) && (Vi(r) || qr(r)) ? "textColor" : "color";
      const d = s ? "text-background" : i === "toggle-text-color" ? "text-color" : "color";
      const u = this.activeSelectionMenu === d;
      this.closeSelectionMenus();
      if (u) {
        return;
      }
      this.activeSelectionMenu = d;
      this.clearSelectionToolbarHideTimer();
      openColorPicker({
        anchor: n,
        value: r[c] ?? (s ? "#ffffff00" : xi(r.tool).color),
        onChange: h => {
          if (this.selectedDrawingId === r.id) {
            r[c] = h;
            this.persistDrawingEdit("已更新颜色", false);
          }
        },
        onClose: () => {
          this.activeSelectionMenu = null;
          this.restartSelectionToolbarHideTimer();
        }
      });
      return;
    }
    const o = {
      "toggle-color": "color",
      "toggle-style": "style",
      "toggle-width": "width",
      "toggle-text-color": "text-color",
      "toggle-text-background": "text-background",
      "toggle-font-size": "font-size"
    }[i];
    if (o) {
      this.toggleSelectionMenu(o, n);
      return;
    }
    if (i === "edit-text") {
      this.openTextInput(r, n);
      return;
    }
    if (i === "clear-text") {
      const s = this.textInputElement();
      if (s) {
        s.value = "";
        s.focus();
      }
      return;
    }
    if (i === "confirm-text") {
      this.confirmTextInput(r);
      return;
    }
    if (i === "close-text-input") {
      this.closeTextInput();
      return;
    }
    if (i === "reset") {
      if (ji(r.tool) || Si(r.tool) || isRangeMeasureTool(r.tool)) {
        delete r.textBackgroundColor;
        delete r.textColor;
        delete r.fontSize;
        delete r.bold;
        delete r.italic;
      }
      if (r.tool === "fib-retracement" || Il(r.tool)) {
        delete r.fibonacci;
      }
      if (r.tool === "anchored-vwap") {
        delete r.vwap;
      }
      if (Al(r.tool)) {
        delete r.volumeProfile;
      }
      delete r.color;
      delete r.lineStyle;
      delete r.lineWidth;
      if (r.tool === "regression-trend" && r.regression) {
        const {
          source: s,
          upperDeviation: c,
          lowerDeviation: d,
          useUpperDeviation: u,
          useLowerDeviation: h
        } = r.regression;
        r.regression = u_({
          source: s,
          upperDeviation: c,
          lowerDeviation: d,
          useUpperDeviation: u,
          useLowerDeviation: h
        });
      }
      this.persistDrawingEdit("已恢复默认样式");
      return;
    }
    if (i === "reset-text") {
      delete r.color;
      delete r.textBackgroundColor;
      delete r.fontSize;
      delete r.bold;
      if (Vi(r) || qr(r)) {
        delete r.textColor;
      }
      this.persistDrawingEdit("已恢复默认文本样式");
      return;
    }
    if (i === "set-color") {
      const s = ic(n.dataset.drawingColor);
      if (s) {
        r.color = s;
      }
      this.persistDrawingEdit("已更新颜色");
      return;
    }
    if (i === "set-text-color") {
      const s = ic(n.dataset.drawingTextColor);
      if (s) {
        if (!j2(r) && (Vi(r) || qr(r))) {
          r.textColor = s;
        } else {
          r.color = s;
        }
      }
      this.persistDrawingEdit("已更新文本颜色");
      return;
    }
    if (i === "set-text-background") {
      const s = n.dataset.drawingBackgroundColor;
      if (s === "transparent") {
        delete r.textBackgroundColor;
      } else {
        const c = ic(s);
        if (c) {
          r.textBackgroundColor = c;
        }
      }
      this.persistDrawingEdit("已更新文本背景");
      return;
    }
    if (i === "set-font-size") {
      const s = Gp(n.dataset.drawingFontSize);
      if (s) {
        r.fontSize = s;
      }
      this.persistDrawingEdit("已更新字体大小");
      return;
    }
    if (i === "toggle-bold") {
      r.bold = !r.bold;
      this.persistDrawingEdit(r.bold ? "已加粗文本" : "已取消加粗", false);
      return;
    }
    if (i === "set-style") {
      const s = eS(n.dataset.drawingStyle);
      if (s) {
        r.lineStyle = s;
      }
      this.persistDrawingEdit("已更新线条样式");
      return;
    }
    if (i === "set-width") {
      const s = tS(n.dataset.drawingWidth);
      if (s) {
        r.lineWidth = s;
      }
      this.persistDrawingEdit("已更新线宽");
      return;
    }
    if (i === "toggle-lock") {
      r.locked = !r.locked;
      this.persistDrawingEdit(r.locked ? "绘图已锁定" : "绘图已解锁", false);
      return;
    }
    if (i === "delete") {
      this.deleteSelectedDrawing();
    }
  };
  handleToolMenuOutsidePointerDown = e => {
    if (this.horizontalLineTextEdit && e.target instanceof Node && !this.horizontalLineTextEdit.input.contains(e.target)) {
      this.finishHorizontalLineTextEdit(true);
    }
    if (this.openPinNoteId && e.target instanceof Element && !this.horizontalLineTextEdit?.input.contains(e.target) && !this.selectionToolbar.contains(e.target) && e.target.closest("[data-drawing-id]")?.dataset.drawingId !== this.openPinNoteId) {
      this.finishHorizontalLineTextEdit(true);
      this.openPinNoteId = null;
      this.redraw();
    }
    if (this.activeMenu && e.target instanceof Node && !this.toolbar.contains(e.target)) {
      this.closeToolMenus();
    }
  };
  handleOutsidePointerDown = e => {
    if (e.target instanceof Node) {
      if (!this.horizontalLineTextEdit?.input.contains(e.target)) {
        this.finishHorizontalLineTextEdit(true);
        if (!this.horizontalLineSettings.open) {
          if (!this.selectionToolbar.contains(e.target) && (!this.selectedDrawing() || !this.drawingVisibility.isHidden(this.selectedDrawing()) || !this.chartElement.contains(e.target))) {
            if (this.activeSelectionMenu) {
              this.closeSelectionMenus();
            }
            if (this.selectedDrawingId && !this.overlay.contains(e.target)) {
              this.selectDrawing(null);
            }
          }
        }
      }
    }
  };
  saveMagnetPreferences() {
    X_e({
      enabled: this.magnetEnabled,
      mode: this.magnetMode,
      snapToIndicators: this.snapToIndicators
    });
  }
  rememberMagnetPointer(e) {
    this.lastMagnetPointerEvent = e;
    const n = e.ctrlKey || e.metaKey;
    if (n !== this.magnetModifierHeld) {
      this.magnetModifierHeld = n;
      this.updateToolbarState();
    }
  }
  handleMagnetModifierChange = e => {
    if (!["Control", "Meta"].includes(e.key)) {
      return;
    }
    const n = (e.ctrlKey || e.metaKey) && (!(e.target instanceof Element) || !e.target.closest("input, textarea, select, [contenteditable=true], [role=dialog], dialog"));
    if (n === this.magnetModifierHeld) {
      return;
    }
    this.flushPointerMoves();
    this.magnetModifierHeld = n;
    this.updateToolbarState();
    const i = this.lastMagnetPointerEvent;
    if (i && this.controlActive && this.userDrawingEnabled && (this.dragState || this.draft) && !Te(this.draft?.tool)?.freehand) {
      this.applyPointerMove(new PointerEvent("pointermove", {
        pointerId: i.pointerId,
        clientX: i.clientX,
        clientY: i.clientY,
        ctrlKey: n && e.ctrlKey,
        metaKey: n && e.metaKey,
        shiftKey: e.shiftKey
      }));
      this.redraw();
    }
  };
  handleKeyDown = e => {
    if (!!this.controlActive && !!this.userDrawingEnabled && !e.defaultPrevented && (!(e.target instanceof Element) || !e.target.closest("input, textarea, select, [contenteditable=true], [role=dialog]")) && !this.clearDialog.open && !this.horizontalLineSettings.open) {
      if (this.activeMenu && ["ArrowDown", "ArrowUp", "Home", "End"].includes(e.key)) {
        const n = this.toolbar.querySelector(`[data-drawing-tool-menu="${this.activeMenu}"]`);
        const i = Array.from(n?.querySelectorAll("[role=\"menuitemradio\"], [role=\"menuitem\"], [role=\"menuitemcheckbox\"]") ?? []);
        if (i.length) {
          const r = i.indexOf(document.activeElement);
          const a = e.key === "Home" ? 0 : e.key === "End" ? i.length - 1 : (r + (e.key === "ArrowDown" ? 1 : -1) + i.length) % i.length;
          e.preventDefault();
          i[a].focus();
          i[a].scrollIntoView({
            block: "nearest"
          });
          return;
        }
      }
      if (e.key === "Escape") {
        if (this.activeMenu) {
          const n = this.toolbar.querySelector(`[data-drawing-action="toggle-tool-menu"][data-drawing-group-id="${this.activeMenu}"]`);
          this.closeToolMenus();
          n?.focus();
        } else if (this.activeSelectionMenu === "text-input") {
          this.closeTextInput();
        } else if (this.activeSelectionMenu) {
          this.closeSelectionMenus();
        } else if (this.dragState) {
          this.cancelSelectionDrag();
        } else if (this.draft && Gr(this.draft.tool)) {
          this.finishMultiPointDrawing();
        } else if (this.draft) {
          this.cancelDraft();
        } else if (this.selectedDrawingId) {
          this.selectDrawing(null);
        } else {
          this.selectTool(this.lastToolByGroup.get("cursor") ?? "crosshair");
        }
        return;
      }
      if (e.key === "Enter" && this.draft && (Gr(this.draft.tool) || this.draft.tool === "ghost-feed")) {
        e.preventDefault();
        this.finishMultiPointDrawing();
        return;
      }
      if ((e.key === "Delete" || e.key === "Backspace") && this.selectedDrawingId && !(e.target instanceof HTMLInputElement) && !(e.target instanceof HTMLTextAreaElement)) {
        e.preventDefault();
        this.deleteSelectedDrawing();
        return;
      }
      if (e.altKey && !e.ctrlKey && !e.metaKey) {
        const n = e.shiftKey ? e.key.toLowerCase() === "r" ? "rectangle" : undefined : {
          t: "trend-line",
          f: "fib-retracement",
          h: "horizontal-line",
          j: "horizontal-ray",
          v: "vertical-line",
          c: "cross-line",
          x: "text"
        }[e.key.toLowerCase()];
        if (n && e.target instanceof Element && (e.target.closest(".trading-chart-navigable") || e.target.closest("[data-drawing-toolbar]"))) {
          e.preventDefault();
          this.closeToolMenus();
          this.selectTool(n);
          return;
        }
      }
      if ((e.ctrlKey || e.metaKey) && ["z", "y"].includes(e.key.toLowerCase())) {
        e.preventDefault();
        if (e.shiftKey || e.key.toLowerCase() === "y") {
          this.redo();
        } else {
          this.undo();
        }
        this.updateToolbarState();
      }
    }
  };
  handleDrawingImagePaste = e => {
    if (!this.controlActive || !this.userDrawingEnabled || this.imageDialog.open || e.defaultPrevented || !(e.target instanceof Element) || !this.host.contains(e.target) || e.target.closest("input, textarea, [contenteditable=true], [role=dialog], dialog")) {
      return;
    }
    const n = Array.from(e.clipboardData?.files ?? []).find(i => i.type.startsWith("image/"));
    if (n) {
      e.preventDefault();
      this.pickDrawingImage(undefined, n);
    }
  };
  handlePointerDown = e => {
    this.flushPointerMoves();
    this.onSurfaceFocus?.(this);
    this.rememberMagnetPointer(e);
    if (this.orderPositionTrigger(e.target)) {
      e.stopPropagation();
      return;
    }
    if (!this.userDrawingEnabled || e.button !== 0 || this.pointerId !== null) {
      return;
    }
    if (e.target instanceof Element && e.target.closest("[data-x-post-link]")) {
      e.preventDefault();
      e.stopPropagation();
      return;
    }
    if (e.target instanceof Element && e.target.closest("[data-horizontal-line-add-text], [data-horizontal-line-edit-text]") && Te(this.activeTool)?.kind === "cursor") {
      e.preventDefault();
      e.stopPropagation();
      return;
    }
    this.finishHorizontalLineTextEdit(true);
    const n = Te(this.activeTool);
    const i = this.eventScreenPoint(e);
    if (!n) {
      return;
    }
    if (n.kind === "cursor") {
      const c = (e.target instanceof Element ? e.target.closest("[data-drawing-id]") : null)?.dataset.drawingId;
      const d = c ? this.drawings.find(_ => _.id === c && matchesDrawingContext(_, this.getSymbol(), this.getInterval(), this.drawingScope)) : null;
      if (!d) {
        return;
      }
      this.ensureAnchoredViewportAnchor(d);
      this.selectDrawing(d.id);
      e.preventDefault();
      e.stopPropagation();
      if (d.locked) {
        this.setStatus("绘图已锁定");
        return;
      }
      const h = (e.target instanceof Element ? e.target.closest("[data-drawing-handle-index]") : null)?.dataset.drawingHandleIndex;
      const p = h === undefined ? -1 : Number.parseInt(h, 10);
      const f = Number.isInteger(p) && p >= 0 && (p < d.points.length || d.tool === "rotated-rectangle" && p <= 5 || li(d.tool) && d.points.length === 3 && p === 3 || (d.tool === "gann-box" || Ur(d) || d.tool === "image") && d.points.length === 2 && p <= 3) ? p : -1;
      const m = f >= 0 ? d.tool === "rotated-rectangle" ? this.rotatedRectangleGeometry(d)?.handles[f] ?? null : this.drawingPointToScreen(d, f, this.plotBounds()) : null;
      const g = (d.tool === "rotated-rectangle" || (d.tool === "gann-box" || Ur(d) || d.tool === "image") && f >= 2) && m ? this.screenToDrawingPoint(m, false) : f >= 0 ? {
        ...(li(d.tool) ? NL(d.tool, d.points, f) : d.points[f])
      } : this.screenToDrawingPoint(i, false);
      if (!g) {
        return;
      }
      this.pointerId = e.pointerId;
      this.pointerStart = i;
      this.dragState = {
        drawingId: d.id,
        mode: f >= 0 ? "handle" : "drawing",
        handleIndex: f,
        startPoint: g,
        handleGrabOffset: m ? {
          x: m.x - i.x,
          y: m.y - i.y
        } : {
          x: 0,
          y: 0
        },
        originalPoints: d.points.map(_ => ({
          ..._
        })),
        magnetAnchorIndex: d.points.reduce((_, y, w, b) => {
          const S = this.pointToScreen(y);
          const M = this.pointToScreen(b[_]);
          if (S && (!M || Math.hypot(S.x - i.x, S.y - i.y) < Math.hypot(M.x - i.x, M.y - i.y))) {
            return w;
          } else {
            return _;
          }
        }, 0),
        originalViewportAnchor: d.viewportAnchor ? {
          ...d.viewportAnchor
        } : undefined
      };
      this.clearDrawingHandlesHideTimer();
      this.clearSelectionToolbarHideTimer();
      this.overlay.classList.add("dragging-drawing");
      this.capturePointer(e.pointerId);
      this.redraw();
      return;
    }
    if (this.draft && this.hasPendingDraftPoint()) {
      const s = this.eventDrawingPoint(i, this.draft, this.draftConfirmedPointCount);
      if (!s) {
        return;
      }
      e.preventDefault();
      e.stopPropagation();
      if (this.draft.tool === "multi-point-polyline" && this.draftConfirmedPointCount >= 3) {
        const m = this.pointToScreen(this.draft.points[0]);
        if (m && Math.hypot(i.x - m.x, i.y - m.y) <= 6) {
          this.finishMultiPointDrawing(true);
          return;
        }
      }
      const c = Math.max(this.draftConfirmedPointCount - 1, 0);
      const d = this.draftConfirmedPointCount;
      const u = this.pointToScreen(this.draft.points[c]);
      this.draft.points[d] = s;
      const h = this.draft.tool === "parallel-channel" && d === 2 ? this.pointToScreen(this.draft.points[0]) : null;
      const p = h && u ? tg(h, u, this.pointToScreen(s) ?? i)[2] : null;
      let f = u ? Math.hypot((p ?? i).x - u.x, (p ?? i).y - u.y) : Infinity;
      if (this.draft.tool === "rotated-rectangle" && d === 2) {
        f = this.rotatedRectangleGeometry(this.draft)?.halfWidth ?? 0;
      }
      if ((this.draft.tool === "fib-time-zone" || di(this.draft.tool)) && u) {
        f = Math.abs((this.pointToScreen(s) ?? i).x - u.x);
      }
      if (li(this.draft.tool) && u) {
        const m = this.pointToScreen(this.draft.points[0]);
        const g = this.pointToScreen(s) ?? i;
        f = d === 1 ? Math.abs(g.x - m.x) : Math.max(Math.abs(g.y - m.y), Math.abs(g.y - u.y));
      }
      if (f >= 3) {
        const m = J7(this.draft.points, this.draftConfirmedPointCount, this.draftRequiredPointCount, s);
        this.draft.points = m.points;
        this.draftConfirmedPointCount = m.confirmedPointCount;
        if (m.complete) {
          this.commitDraft();
        } else {
          this.redraw();
          this.setStatus(this.draftPlacementStatus());
        }
      } else {
        this.redraw();
        this.setStatus(this.draftPlacementStatus());
      }
      return;
    }
    const r = this.eventDrawingPoint(i);
    if (!r) {
      return;
    }
    e.preventDefault();
    e.stopPropagation();
    if (n.kind === "eraser") {
      this.eraseNearest(i);
      return;
    }
    this.selectDrawing(null);
    const a = Q2(n);
    if (n.kind === "text" && a === "single-click") {
      this.beginTextDrawing(n.id, r, i, n.id === "image" ? this.pendingImageReference : "");
      if (!this.stayInDrawingMode) {
        this.pendingImageReference = "";
      }
      return;
    }
    this.pointerId = e.pointerId;
    this.pointerStart = i;
    const o = Gr(n.id) ? 4000 : x5(n);
    this.draft = {
      id: crypto.randomUUID(),
      symbol: this.getSymbol(),
      interval: this.getInterval(),
      drawingScope: this.drawingScope,
      tool: n.id,
      points: o > 1 ? [r, r] : [r],
      text: n.id === "price-note" ? eq(r.price) : n.group === "icons" ? this.symbolGlyph : undefined,
      ...this.drawingStyleForTool(n.id)
    };
    this.draftConfirmedPointCount = 1;
    this.draftRequiredPointCount = o;
    if (this.hasPendingDraftPoint()) {
      this.setStatus(this.draftPlacementStatus());
    }
    this.capturePointer(e.pointerId);
    this.redraw();
  };
  handleContextMenu = e => {
    if (!this.userDrawingEnabled || !this.draft || !this.hasPendingDraftPoint()) {
      return;
    }
    this.flushPointerMoves();
    e.preventDefault();
    e.stopPropagation();
    this.onSurfaceFocus?.(this);
    const n = Te(this.draft.tool);
    const i = this.draftConfirmedPointCount;
    if (i <= 1) {
      this.selectTool(this.lastToolByGroup.get("cursor") ?? "crosshair");
      return;
    }
    const r = this.eventDrawingPoint(this.eventScreenPoint(e)) ?? this.draft.points[this.draftConfirmedPointCount] ?? this.draft.points[this.draftConfirmedPointCount - 1];
    if (!r) {
      return;
    }
    const a = hbe(this.draft.points, this.draftConfirmedPointCount, r);
    this.draft.points = a.points;
    this.draftConfirmedPointCount = a.confirmedPointCount;
    this.redraw();
    this.setStatus(`${n?.label ?? "绘图"} · 已取消第 ${i} 个端点，前 ${a.confirmedPointCount} 个端点已保留 · ${this.draftPlacementStatus()}`);
  };
  handlePointerMove = e => {
    this.updateMagicCursor(e);
    if ((!!this.draft && !!this.hasPendingDraftPoint() && this.pointerId === null || e.pointerId === this.pointerId) && (!!this.draft || !!this.dragState)) {
      e.preventDefault();
      e.stopPropagation();
      if (this.draft && Te(this.draft.tool)?.freehand) {
        const i = e.getCoalescedEvents?.() ?? [];
        this.pendingPointerMoves.push(...(i.length ? i : [e]));
      } else {
        this.pendingPointerMoves = [e];
      }
      this.queueDragRedraw();
    }
  };
  flushPointerMoves() {
    if (!this.pendingPointerMoves.length) {
      return;
    }
    const e = this.pendingPointerMoves;
    this.pendingPointerMoves = [];
    const n = this.chartElement.getBoundingClientRect();
    const i = this.plotBounds();
    for (const r of e) {
      this.applyPointerMove(r, {
        x: Math.min(Math.max(r.clientX - n.left, 0), i.width),
        y: Math.min(Math.max(r.clientY - n.top, 0), i.height)
      });
    }
  }
  applyPointerMove(e, n = this.eventScreenPoint(e)) {
    this.rememberMagnetPointer(e);
    if (this.dragState && this.pointerStart && Math.hypot(n.x - this.pointerStart.x, n.y - this.pointerStart.y) < 3) {
      const o = this.drawings.find(s => s.id === this.dragState?.drawingId);
      if (o && !o.locked) {
        o.points = this.dragState.originalPoints.map(s => ({
          ...s
        }));
        if (this.dragState.originalViewportAnchor) {
          o.viewportAnchor = {
            ...this.dragState.originalViewportAnchor
          };
        }
      }
      return;
    }
    const i = this.dragState?.mode === "handle" ? this.drawings.find(o => o.id === this.dragState?.drawingId) : this.draft;
    if (e.shiftKey && i?.tool === "gann-square") {
      const o = this.dragState?.mode === "handle" ? this.dragState.handleIndex : 1;
      const s = this.dragState?.originalPoints ?? i.points;
      const c = this.pointToScreen(s[0]);
      const d = this.pointToScreen(s[1]);
      const u = this.pointToScreen(i.points[1 - o]);
      if (c && d && u && Math.abs(d.x - c.x) > 0.000001 && Math.abs(d.y - c.y) > 0.000001) {
        const h = Math.abs((d.y - c.y) / (d.x - c.x));
        const p = n.x - u.x;
        const f = n.y - u.y;
        n = Math.abs(p) * h >= Math.abs(f) ? {
          x: n.x,
          y: u.y + (f < 0 ? -1 : 1) * Math.abs(p) * h
        } : {
          x: u.x + (p < 0 ? -1 : 1) * Math.abs(f) / h,
          y: n.y
        };
      }
    }
    if (e.shiftKey && i?.tool === "fib-circles") {
      const o = this.dragState?.mode === "handle" ? this.dragState.handleIndex : 1;
      const s = this.pointToScreen(i.points[1 - o]);
      if (s) {
        const c = Math.max(Math.abs(n.x - s.x), Math.abs(n.y - s.y));
        n = {
          x: s.x + (n.x < s.x ? -1 : 1) * c,
          y: s.y + (n.y < s.y ? -1 : 1) * c
        };
      }
    }
    if (e.shiftKey && this.dragState?.mode === "drawing" && this.pointerStart) {
      if (Math.abs(n.x - this.pointerStart.x) >= Math.abs(n.y - this.pointerStart.y)) {
        n.y = this.pointerStart.y;
      } else {
        n.x = this.pointerStart.x;
      }
    }
    if (this.dragState) {
      const o = this.drawings.find(s => s.id === this.dragState?.drawingId);
      if (!o || o.locked) {
        return;
      }
      if (["anchored-text", "anchored-note"].includes(o.tool) && this.dragState.originalViewportAnchor && this.pointerStart) {
        const s = this.plotBounds();
        const c = y$(this.dragState.originalViewportAnchor, s);
        const d = this.dragState.mode === "handle" ? {
          x: n.x + this.dragState.handleGrabOffset.x,
          y: n.y + this.dragState.handleGrabOffset.y
        } : {
          x: c.x + n.x - this.pointerStart.x,
          y: c.y + n.y - this.pointerStart.y
        };
        o.viewportAnchor = v$(d, s);
        const u = this.screenToDrawingPoint(y$(o.viewportAnchor, s), false);
        if (u) {
          o.points[0] = u;
        }
      } else if (this.dragState.mode === "handle") {
        const s = this.eventDrawingPoint({
          x: n.x + this.dragState.handleGrabOffset.x,
          y: n.y + this.dragState.handleGrabOffset.y
        }, o, this.dragState.handleIndex);
        if (s && o.tool === "rotated-rectangle") {
          const c = this.dragState.originalPoints.map(u => this.pointToScreen(u));
          const d = this.pointToScreen(s);
          if (d && c.every(u => u !== null)) {
            const u = R_e(c, this.dragState.handleIndex, d).map(h => this.screenToDrawingPoint(h, false));
            if (u.every(h => h !== null)) {
              o.points = u;
            }
          }
        } else if (s && (o.tool === "gann-box" || Ur(o) || o.tool === "image") && this.dragState.handleIndex >= 2) {
          const c = this.dragState.handleIndex;
          o.points = c === 2 ? [{
            ...o.points[0],
            price: s.price
          }, {
            ...o.points[1],
            time: s.time
          }] : [{
            ...o.points[0],
            time: s.time
          }, {
            ...o.points[1],
            price: s.price
          }];
        } else if (s && wo(o.tool)) {
          o.points = D_e(o, this.dragState.handleIndex, s);
        } else if (s && di(o.tool)) {
          o.points = Fve(o.tool, o.points, this.dragState.handleIndex, s);
        } else if (s && li(o.tool)) {
          o.points = Abe(o.tool, o.points, this.dragState.handleIndex, s);
        } else if (s && this.dragState.handleIndex >= 0 && this.dragState.handleIndex < o.points.length) {
          if (o.tool === "regression-trend" && s.time === o.points[1 - this.dragState.handleIndex]?.time) {
            return;
          }
          const c = g$(o);
          o.points[this.dragState.handleIndex] = s;
          this.normalizeWedgeAnchors(o);
          if (c && this.dragState.handleIndex === 0) {
            o.points[o.points.length - 1] = {
              ...s
            };
          }
        }
      } else {
        const s = this.screenToDrawingPoint(n, false);
        if (!s) {
          return;
        }
        const c = s.time - this.dragState.startPoint.time;
        const d = s.price - this.dragState.startPoint.price;
        if (o.tool === "regression-trend" || Fr(o.tool)) {
          const u = this.getCandles();
          const h = this.dragState.originalPoints.map(m => AL(u, m.time));
          const p = Wn(u, this.dragState.startPoint.time);
          const f = Wn(u, s.time);
          if (p !== null && f !== null && h.every(m => m >= 0)) {
            const m = Math.max(-Math.min(...h), Math.min(u.length - 1 - Math.max(...h), Math.round(f - p)));
            o.points = this.dragState.originalPoints.map((g, _) => ({
              ...g,
              time: u[h[_] + m].time
            }));
          }
        } else if ((o.tool === "rotated-rectangle" || Il(o.tool) || di(o.tool) || Si(o.tool) || Aa(o.tool) || isRangeMeasureTool(o.tool)) && this.pointerStart) {
          const u = {
            ...o,
            points: this.dragState.originalPoints
          };
          const h = this.plotBounds();
          let p = n.x - this.pointerStart.x;
          const f = n.y - this.pointerStart.y;
          if (di(o.tool) || Si(o.tool) || Aa(o.tool) || isRangeMeasureTool(o.tool)) {
            const m = this.screenToDrawingPoint(this.pointerStart, false);
            const g = this.screenToDrawingPoint(n, false);
            const _ = this.getCandles();
            const y = m && Wn(_, m.time);
            const w = g && Wn(_, g.time);
            if (y != null && w != null && Math.abs(w - y) > 0.000001) {
              p *= Math.round(w - y) / (w - y);
            }
          }
          o.points = u.points.map((m, g) => {
            const _ = this.drawingPointToScreen(u, g, h);
            const y = _ ? this.screenToDrawingPoint({
              x: _.x + p,
              y: _.y + f
            }, false) ?? m : m;
            if (wo(o.tool)) {
              const w = zs(o.position).tickSize;
              return {
                ...y,
                price: Math.round(y.price / w) * w
              };
            }
            if (isRangeMeasureTool(o.tool)) {
              const w = this.getCandleSeries()?.options?.().priceFormat?.minMove;
              if (typeof w == "number" && w > 0) {
                return {
                  ...y,
                  price: Math.round(y.price / w) * w
                };
              }
            }
            return y;
          });
        } else {
          o.points = this.dragState.originalPoints.map(u => ({
            time: u.time + c,
            price: u.price + d
          }));
        }
        if (o.tool !== "regression-trend" && !Fr(o.tool)) {
          this.snapMovedDrawing(o);
        }
      }
      return;
    }
    if (!this.draft) {
      return;
    }
    const r = this.eventDrawingPoint(n, this.draft, this.draftConfirmedPointCount);
    if (!r) {
      return;
    }
    if (Te(this.draft.tool)?.freehand) {
      const o = this.draft.points[this.draft.points.length - 1];
      const s = this.pointToScreen(o);
      const c = s ? Math.hypot(n.x - s.x, n.y - s.y) : Infinity;
      if (c >= 2 || e.type === "pointerup" && c > 0) {
        this.draft.points.push(r);
      }
    } else {
      this.draft.points[this.draft.points.length - 1] = r;
    }
  }
  handlePointerUp = e => {
    if (e.pointerId !== this.pointerId) {
      return;
    }
    e.preventDefault();
    e.stopPropagation();
    this.flushPointerMoves();
    this.applyPointerMove(e);
    if (this.dragState) {
      const o = this.dragState.mode;
      const s = this.drawings.find(u => u.id === this.dragState?.drawingId);
      const c = this.eventScreenPoint(e);
      if (s && Vi(s) && o === "drawing" && this.pointerStart && Math.hypot(c.x - this.pointerStart.x, c.y - this.pointerStart.y) < 3) {
        s.points = this.dragState.originalPoints;
        this.dragState = null;
        this.releasePointer();
        this.overlay.classList.remove("dragging-drawing");
        const u = s.points.map((h, p) => this.drawingPointToScreen(s, p, this.plotBounds())).filter(h => !!h);
        this.beginInlineTextEdit(s, Ur(s) ? hye(s, u, c) : undefined);
        return;
      }
      if (s?.tool === "regression-trend") {
        const u = xm(this.getCandles(), s.points, s.regression);
        s.points = u?.anchors ?? this.dragState.originalPoints;
      }
      if (s && Fr(s.tool)) {
        const u = s.points.some((h, p) => h.time !== this.dragState.originalPoints[p]?.time);
        s.points = this.volumeAnchors(s);
        if (u && Al(s.tool)) {
          this.scheduleVolumeProfile(s.id);
        }
      }
      this.dragState = null;
      this.redoStack = [];
      this.persistDrawings();
      this.releasePointer();
      this.showDrawingHandlesTemporarily();
      this.restartSelectionToolbarHideTimer();
      this.overlay.classList.remove("dragging-drawing");
      this.redraw();
      this.setStatus(o === "handle" ? "已调整端点" : "已移动绘图");
      return;
    }
    if (!this.draft) {
      return;
    }
    if (this.hasPendingDraftPoint()) {
      if (this.pointerStart && Math.hypot(this.eventScreenPoint(e).x - this.pointerStart.x, this.eventScreenPoint(e).y - this.pointerStart.y) >= 3) {
        this.commitDraft();
        return;
      }
      if ((["note", "price-note", "callout"].includes(this.draft.tool) || this.draft.tool === "regression-trend" || this.draft.tool === "fixed-range-volume" || isRangeMeasureTool(this.draft.tool) || Aa(this.draft.tool) && this.draftRequiredPointCount === 2) && this.pointerStart && (["note", "price-note", "callout"].includes(this.draft.tool) || isRangeMeasureTool(this.draft.tool) ? Math.hypot(this.eventScreenPoint(e).x - this.pointerStart.x, this.eventScreenPoint(e).y - this.pointerStart.y) : Math.abs(this.eventScreenPoint(e).x - this.pointerStart.x)) >= 3) {
        this.commitDraft();
        return;
      }
      if ((this.draft.tool === "parallel-channel" || this.draft.tool === "rotated-rectangle" || li(this.draft.tool) || Cs(this.draft.tool) || $0(this.draft.tool)) && this.draftConfirmedPointCount === 1 && this.pointerStart) {
        const o = this.eventScreenPoint(e);
        if ((li(this.draft.tool) ? Math.abs(o.x - this.pointerStart.x) : Math.hypot(o.x - this.pointerStart.x, o.y - this.pointerStart.y)) >= 3) {
          const c = J7(this.draft.points, 1, 3, this.draft.points[1]);
          this.draft.points = c.points;
          this.draftConfirmedPointCount = c.confirmedPointCount;
        }
      }
      this.releasePointer();
      this.redraw();
      this.setStatus(this.draftPlacementStatus());
      return;
    }
    const n = this.eventScreenPoint(e);
    const i = this.pointerStart ?? n;
    const r = Te(this.draft.tool);
    if (r && Q2(r) === "single-click" || Math.hypot(n.x - i.x, n.y - i.y) >= 3) {
      this.commitDraft();
    } else {
      this.cancelDraft();
    }
  };
  handlePointerCancel = e => {
    if (e.pointerId === this.pointerId) {
      if (this.dragState) {
        this.cancelSelectionDrag();
      } else {
        this.cancelDraft();
      }
    }
  };
  cancelPointerInteraction = () => {
    this.magnetModifierHeld = false;
    this.lastMagnetPointerEvent = null;
    this.updateToolbarState();
    this.finishSelectionToolbarDrag();
    if (this.dragState) {
      this.cancelSelectionDrag();
    } else if (this.draft) {
      this.cancelDraft();
    } else {
      this.releasePointer();
    }
  };
  handleDrawingDoubleClick = e => {
    if (this.userDrawingEnabled) {
      if (this.horizontalLineTextEdit) {
        e.preventDefault();
        e.stopPropagation();
        return;
      }
      if (!this.draft) {
        const n = (e.target instanceof Element ? e.target.closest("[data-drawing-id]") : null) ?? document.elementFromPoint(e.clientX, e.clientY)?.closest("[data-drawing-id]");
        if (!n || !this.overlay.contains(n)) {
          return;
        }
        const i = this.drawings.find(a => a.id === n?.dataset.drawingId);
        if (!i || qr(i)) {
          return;
        }
        if (i.tool === "image") {
          e.preventDefault();
          e.stopPropagation();
          this.pickDrawingImage(i);
          return;
        }
        const r = Te(i.tool)?.kind === "text";
        if (!r && !El(i.tool)) {
          return;
        }
        e.preventDefault();
        e.stopPropagation();
        this.selectDrawing(i.id);
        if (r) {
          this.closeSelectionMenus();
          this.openPendingTextEditor(i);
        } else {
          this.openHorizontalLineSettings(i);
        }
        return;
      }
      if (!!Gr(this.draft.tool) || this.draft.tool === "ghost-feed") {
        e.preventDefault();
        e.stopPropagation();
        this.finishMultiPointDrawing();
      }
    }
  };
  finishMultiPointDrawing(e = false) {
    if (!this.draft || !Gr(this.draft.tool) && this.draft.tool !== "ghost-feed") {
      return;
    }
    this.flushPointerMoves();
    const n = e ? 3 : 2;
    if (this.draftConfirmedPointCount < n) {
      this.cancelDraft();
      return;
    }
    this.draft.points = this.draft.points.slice(0, this.draftConfirmedPointCount);
    if (e) {
      this.draft.points.push({
        ...this.draft.points[0]
      });
    }
    this.commitDraft();
  }
  updateMagicCursor(e) {
    if (this.activeTool !== "magic" || !this.controlActive || !this.userDrawingEnabled || !(e.target instanceof Node) || !this.chartElement.contains(e.target) || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      return;
    }
    const n = performance.now();
    if (n - this.magicTrailTime < 35) {
      return;
    }
    this.magicTrailTime = n;
    if (!this.magicTrail) {
      this.magicTrail = document.createElement("div");
      this.magicTrail.className = "trading-drawing-magic-trail";
      this.magicTrail.setAttribute("aria-hidden", "true");
      this.chartElement.append(this.magicTrail);
    }
    const i = this.eventScreenPoint(e);
    const r = this.plotBounds();
    this.magicTrail.style.width = `${r.width}px`;
    this.magicTrail.style.height = `${r.height}px`;
    const a = document.createElement("span");
    a.textContent = "✦";
    a.style.left = `${i.x}px`;
    a.style.top = `${i.y}px`;
    this.magicTrail.append(a);
    while (this.magicTrail.children.length > MAX_MAGIC_TRAIL_POINTS) {
      this.magicTrail.firstElementChild?.remove();
    }
    const o = a.animate([{
      opacity: 0.9,
      transform: "translate(-50%, -50%) scale(1)"
    }, {
      opacity: 0,
      transform: "translate(-50%, 12px) scale(.2)"
    }], {
      duration: 600,
      easing: "ease-out"
    });
    o.onfinish = () => a.remove();
  }
  toolbarCursorTool() {
    const e = this.lastToolByGroup.get("cursor");
    if (e && Te(e)?.kind === "cursor") {
      return e;
    } else {
      return "crosshair";
    }
  }
  toggleToolbarTool(e) {
    const n = Te(e);
    if (!n) {
      return;
    }
    const i = !this.getNavigation?.()?.getTool() && this.activeTool === e;
    this.selectTool(i ? n.group === "cursor" ? "crosshair" : this.toolbarCursorTool() : e);
  }
  selectTool(e) {
    const n = Te(e);
    if (n) {
      if (e === "image") {
        this.pickDrawingImage();
        return;
      }
      this.finishHorizontalLineTextEdit(true);
      if (this.pendingTextDrawingId) {
        this.discardPendingTextDrawing();
      }
      if (this.dragState) {
        this.cancelSelectionDrag();
      } else {
        this.cancelDraft();
      }
      this.getNavigation?.()?.setTool(null);
      this.activeTool = n.id;
      this.lastToolByGroup.set(wm(n.id), n.id);
      this.host.dataset.drawingCursor = n.id;
      this.overlay.classList.toggle("drawing-active", n.kind !== "cursor");
      this.overlay.dataset.drawingTool = n.id;
      if (n.id === "price-note") {
        this.setStatus("价格注释 · 请点击图表确定价格锚点");
      } else if (n.id === "note") {
        this.setStatus("笔记 · 拖出线段后输入文字，也可依次点击两个端点");
      } else if (n.kind === "text") {
        this.setStatus(`${n.label} · 请点击图表放置文本`);
      } else {
        this.setStatus(n.label);
      }
      this.updateToolbarState();
      this.emitSharedToolState();
    }
  }
  emitSharedToolState() {
    this.onSharedToolStateChanged?.(this.sharedToolState(), this);
  }
  activeToolLabel() {
    return Te(this.activeTool)?.label ?? "光标";
  }
  drawingStyleForTool(e) {
    const n = this.drawingStyles.get(e);
    return {
      ...(["text", "note", "pin-note", "table", "callout", "comment", "signpost"].includes(e) ? {
        fontSize: Yy
      } : {}),
      ...n
    };
  }
  pickDrawingImage(e, n) {
    if (e?.locked || !this.userDrawingEnabled) {
      return;
    }
    this.selectTool(this.lastToolByGroup.get("cursor") ?? "crosshair");
    this.lastToolByGroup.set(wm("image"), "image");
    this.updateToolbarState();
    const i = this.plotBounds();
    const r = this.storageSessionId;
    const a = this.getSymbol();
    const o = e?.points.map(c => this.pointToScreen(c)).filter(c => !!c);
    const s = e ? {
      reference: e.text ?? "",
      opacity: e.imageOpacity ?? 1,
      width: o?.[1] ? Math.abs(o[1].x - o[0].x) : 240,
      height: o?.[1] ? Math.abs(o[1].y - o[0].y) : 160
    } : undefined;
    this.imageDialog.show(this.chartElement.closest(".trading-terminal-market") ?? this.host, c => {
      if (!this.destroyed && r === this.storageSessionId && a === this.getSymbol()) {
        if (e) {
          if (!this.drawings.includes(e) || e.locked) {
            return;
          }
          e.text = c.reference;
          e.imageOpacity = c.opacity;
          this.selectDrawing(e.id);
          this.persistDrawingEdit("已更新图片");
        } else {
          this.pendingImageSelection = c;
          const d = {
            x: Math.max(0, (i.width - c.width) / 2),
            y: Math.max(0, (i.height - c.height) / 2)
          };
          const u = this.screenToDrawingPoint(d, false);
          if (u) {
            this.beginTextDrawing("image", u, d, c.reference);
          }
          this.pendingImageSelection = null;
        }
      }
    }, s, n);
  }

  rememberDrawingStyle(e) {
    if (!!e && e.source !== "strategy") {
      this.drawingStyles.set(e.tool, LL(e));
      this.emitSharedToolState();
    }
  }
  beginTextDrawing(e, n, i, r = "") {
    const a = {
      id: crypto.randomUUID(),
      symbol: this.getSymbol(),
      interval: this.getInterval(),
      tool: e,
      points: [n],
      text: r,
      ...this.drawingStyleForTool(e),
      viewportAnchor: ["anchored-text", "anchored-note"].includes(e) ? v$(i, this.plotBounds()) : undefined
    };
    this.drawings.push(a);
    this.redoStack = [];
    this.selectedDrawingId = a.id;
    this.showDrawingHandlesTemporarily();
    this.selectionToolbarPosition = null;
    if (!this.stayInDrawingMode) {
      this.selectTool(this.lastToolByGroup.get("cursor") ?? "crosshair");
    }
    if (e === "image" && r.startsWith("Velune-image:")) {
      const o = this.pendingImageSelection;
      if (o) {
        const s = this.screenToDrawingPoint({
          x: i.x + o.width,
          y: i.y + o.height
        }, false);
        if (s) {
          a.points = [n, s];
        }
        a.imageOpacity = o.opacity;
      }
      this.persistDrawings();
      this.redraw();
      this.setStatus("图片已放置");
      return;
    }
    this.pendingTextDrawingId = a.id;
    this.redraw();
    this.setStatus("请输入文本内容");
    this.openPendingTextEditor(a);
  }
  openPendingTextEditor(e) {
    window.requestAnimationFrame(() => {
      if (this.destroyed || this.selectedDrawingId !== e.id) {
        return;
      }
      if (Vi(e)) {
        this.beginInlineTextEdit(e);
        return;
      }
      const n = this.selectionToolbar.querySelector("[data-drawing-selection-action=\"edit-text\"]");
      if (n) {
        this.openTextInput(e, n);
      }
    });
  }
  hasPendingDraftPoint() {
    return !!this.draft && !!(this.draftRequiredPointCount > 1) && !!(this.draftConfirmedPointCount < this.draftRequiredPointCount);
  }
  draftPlacementStatus() {
    const e = Te(this.draft?.tool);
    if (e?.id === "ghost-feed") {
      return `已确定 ${Math.max(0, this.draftConfirmedPointCount - 1)} / 5 段 · 点击添加下一段 · Enter 或双击完成 · 右键撤销上一端点`;
    }
    if (e?.id === "bars-pattern") {
      return "选择结束 K 线，点击生成 K 线形态 · Esc 取消";
    }
    if (e?.id === "fib-trend-extension") {
      if (this.draftConfirmedPointCount >= 2) {
        return "趋势幅度已确定 · 移动鼠标选择第三点作为 0 位，点击完成 · 右键撤销上一端点";
      } else {
        return "移动鼠标选择趋势终点，点击确定第一段 · 右键撤销上一端点";
      }
    }
    if (e?.id === "fib-channel") {
      if (this.draftConfirmedPointCount >= 2) {
        return "基准线已确定 · 移动鼠标选择 1 倍通道起点，点击完成 · 右键撤销上一端点";
      } else {
        return "移动鼠标选择第二点，点击确定通道方向 · 右键撤销上一端点";
      }
    }
    if (e?.id === "fib-time-zone") {
      return "起始时间已确定 · 横向移动鼠标设置时间间隔，点击完成 · 右键撤销上一端点";
    }
    if (e?.id === "cyclic-lines" || e?.id === "time-cycles") {
      return "起点已确定 · 横向移动鼠标设置循环间隔，点击完成 · Esc 取消";
    }
    if (e?.id === "sine-line") {
      return "起点已确定 · 移动鼠标设置半周期和振幅，点击完成 · Esc 取消";
    }
    if (e?.id === "fib-trend-time") {
      if (this.draftConfirmedPointCount >= 2) {
        return "趋势时间已确定 · 移动鼠标选择时间投射起点，点击完成 · 右键撤销上一端点";
      } else {
        return "移动鼠标选择第二点，点击确定趋势时间 · 右键撤销上一端点";
      }
    }
    if (e?.id === "fib-speed-fan") {
      return "扇形起点已确定 · 移动鼠标设置价格和时间范围，点击完成 · 右键撤销上一端点";
    }
    if (e && Cs(e.id)) {
      if (this.draftConfirmedPointCount >= 2) {
        return "前两点已确定 · 移动鼠标选择第三点，调整叉口与方向，点击完成 · 右键撤销上一端点";
      } else {
        return "移动鼠标选择第二点，点击确定第一段 · 右键撤销上一端点";
      }
    }
    if (e && Gr(e.id)) {
      return `已设置 ${this.draftConfirmedPointCount} 个端点 · 点击继续，双击、Enter 或 Esc 完成 · 右键撤销上一端点${e.id === "multi-point-polyline" ? " · 点击起点闭合" : ""}`;
    }
    if (e?.kind === "triangle") {
      if (this.draftConfirmedPointCount >= 2) {
        return "第二个端点已设置 · 移动鼠标选择第三个端点，再次点击完成 · 右键撤销上一端点";
      } else {
        return "移动鼠标选择第二个端点，再次点击确定一边 · 右键撤销上一端点";
      }
    }
    if (e?.id === "rotated-rectangle") {
      if (this.draftConfirmedPointCount >= 2) {
        return "中轴线已确定 · 移动鼠标调整矩形宽度，点击完成 · 右键撤销上一端点";
      } else {
        return "移动鼠标选择终点，点击确定中轴线 · 右键撤销上一端点";
      }
    }
    if (e?.id === "parallel-channel") {
      if (this.draftConfirmedPointCount >= 2) {
        return "线段已确定 · 上下移动鼠标调整通道宽度，点击完成 · 右键撤销上一端点";
      } else {
        return "移动鼠标选择终点，点击确定线段 · 右键撤销上一端点";
      }
    }
    if (e?.id === "flat-top-bottom") {
      if (this.draftConfirmedPointCount >= 2) {
        return "线段已确定 · 上下移动鼠标放置水平边界，点击完成 · 右键撤销上一端点";
      } else {
        return "移动鼠标选择终点，点击确定线段 · 右键撤销上一端点";
      }
    }
    if (e?.id === "disjoint-channel") {
      if (this.draftConfirmedPointCount >= 2) {
        return "线段已确定 · 上下移动鼠标放置反向边界，点击完成 · 右键撤销上一端点";
      } else {
        return "移动鼠标选择终点，点击确定线段 · 右键撤销上一端点";
      }
    }
    if (e?.id === "regression-trend") {
      return "选择结束 K 线，点击后自动计算回归通道 · 右键撤销上一端点";
    }
    if (e?.id === "price-note") {
      return "价格锚点已设置 · 移动鼠标选择标签位置，再次点击后输入注释 · 右键撤销上一端点";
    }
    if (e?.kind === "fib") {
      return "100% 端点已设置 · 移动鼠标展开 0% 端点，再次点击完成 · 右键撤销上一端点";
    }
    if (e?.kind === "pattern") {
      const n = Math.min(this.draftConfirmedPointCount + 1, this.draftRequiredPointCount);
      return `${e.label} · 第 ${this.draftConfirmedPointCount} 个端点已设置（共 ${this.draftRequiredPointCount} 个） · 移动鼠标选择第 ${n} 个端点，再次点击继续 · 右键撤销上一端点`;
    }
    if (this.draftRequiredPointCount > 2) {
      return `${e?.label} · 已设置 ${this.draftConfirmedPointCount}/${this.draftRequiredPointCount} 个端点 · 再次点击继续 · 右键撤销上一端点`;
    } else {
      return "移动鼠标选择终点，再次点击完成 · 右键撤销上一端点";
    }
  }
  setStatus(e) {
    if (this.controlActive) {
      this.status.textContent = e;
    }
  }
  toggleToolMenu(e, n) {
    const i = this.activeMenu !== e;
    this.closeToolMenus();
    if (!i) {
      return;
    }
    const r = this.toolbar.querySelector(`[data-drawing-tool-menu="${e}"]`);
    if (!r) {
      return;
    }
    this.activeMenu = e;
    r.hidden = false;
    const a = this.toolbar.getBoundingClientRect();
    const o = n.closest("[data-drawing-group]")?.getBoundingClientRect() ?? n.getBoundingClientRect();
    r.style.maxHeight = `${Math.max(120, window.innerHeight - a.top - 8)}px`;
    const s = Math.max(a.top + 4, window.innerHeight - r.getBoundingClientRect().height - 8);
    r.style.top = `${Math.min(Math.max(o.top, a.top + 4), s)}px`;
    r.style.left = `${Math.max(4, Math.min(a.right, window.innerWidth - r.getBoundingClientRect().width - 8))}px`;
    this.toolbar.querySelector(`[data-drawing-action="toggle-tool-menu"][data-drawing-group-id="${e}"]`)?.setAttribute("aria-expanded", "true");
  }
  closeToolMenus() {
    this.activeMenu = null;
    this.toolbar.querySelectorAll("[data-drawing-tool-menu]").forEach(e => {
      e.hidden = true;
    });
    this.toolbar.querySelectorAll("[data-drawing-action=\"toggle-tool-menu\"]").forEach(e => {
      e.setAttribute("aria-expanded", "false");
    });
  }
  selectedDrawing() {
    if (this.selectedDrawingId) {
      return this.drawings.find(e => e.id === this.selectedDrawingId && matchesDrawingContext(e, this.getSymbol(), this.getInterval(), this.drawingScope)) ?? null;
    } else {
      return null;
    }
  }
  textInputElement() {
    return this.selectionToolbar.querySelector("[data-drawing-text-input]");
  }
  horizontalLineTextEditIsValid() {
    const e = this.horizontalLineTextEdit;
    return !!e && !this.destroyed && !!this.userDrawingEnabled && !this.drawingVisibility.manualHidden && e.session === this.storageSessionId && !!this.drawings.includes(e.drawing) && (!!El(e.drawing.tool) || !!Vi(e.drawing)) && !e.drawing.locked && !this.drawingVisibility.isHidden(e.drawing) && (Te(this.activeTool)?.kind === "cursor" || !!Vi(e.drawing) && this.activeTool === e.drawing.tool) && !!matchesDrawingContext(e.drawing, this.getSymbol(), this.getInterval(), this.drawingScope);
  }
  activateHorizontalLineTextEdit(e) {
    const n = e instanceof Element ? e.closest("[data-horizontal-line-edit-text]") : null;
    if (!n || !this.overlay.contains(n) || !this.userDrawingEnabled || this.draft || this.dragState || this.horizontalLineSettings.open || Te(this.activeTool)?.kind !== "cursor") {
      return false;
    }
    const i = this.drawings.find(r => r.id === n.dataset.horizontalLineEditText && matchesDrawingContext(r, this.getSymbol(), this.getInterval(), this.drawingScope));
    if (!i || !El(i.tool) || i.source === "strategy" || i.locked || !i.text?.trim()) {
      return false;
    } else {
      return this.beginInlineTextEdit(i);
    }
  }
  beginInlineTextEdit(e, n) {
    if (e.locked || e.source === "strategy" || !this.userDrawingEnabled || this.destroyed) {
      return false;
    }
    if (this.horizontalLineTextEdit?.drawing === e && (!n || this.horizontalLineTextEdit.cell?.row === n.row && this.horizontalLineTextEdit.cell?.column === n.column)) {
      this.horizontalLineTextEdit.input.focus({
        preventScroll: true
      });
      return true;
    }
    this.finishHorizontalLineTextEdit(true);
    this.onSurfaceFocus?.(this);
    this.selectDrawing(e.id);
    this.closeSelectionMenus();
    if (Dl(e)) {
      this.openPinNoteId = e.id;
    }
    const i = document.createElement("textarea");
    i.className = "trading-horizontal-line-inline-input";
    if (Vi(e)) {
      i.classList.add(Ur(e) ? "trading-table-inline-input" : Md(e) ? "trading-signpost-inline-input" : Nl(e) || xo(e) ? "trading-bubble-inline-input" : Dl(e) ? "trading-pin-inline-input" : Rl(e) ? "trading-note-inline-input" : "trading-plain-text-input");
      i.placeholder = Ur(e) ? "" : translateToLanguage("添加文字");
    }
    i.setAttribute("data-i18n-skip", "");
    i.setAttribute("aria-label", translateToLanguage("文本输入"));
    i.maxLength = 240;
    i.wrap = "off";
    i.spellcheck = false;
    const r = Ur(e) ? n ?? {
      row: 0,
      column: 0
    } : undefined;
    i.value = r ? Tk(e.text)[r.row][r.column] : e.text ?? "";
    if (r) {
      const o = O7(e.text ?? "", r, "");
      i.maxLength = Math.max(0, 240 - o.length);
      i.setAttribute("aria-label", `${translateToLanguage("表格")} ${r.row + 1}, ${r.column + 1}`);
    }
    const a = {
      drawing: e,
      input: i,
      session: this.storageSessionId,
      measure: document.createElement("canvas").getContext("2d"),
      composing: false,
      cell: r
    };
    this.horizontalLineTextEdit = a;
    this.clearSelectionToolbarHideTimer();
    this.overlay.parentElement?.append(i);
    i.addEventListener("input", () => {
      if (Dl(e) || Nl(e) || xo(e) || Md(e)) {
        this.redraw();
      } else {
        this.positionHorizontalLineTextEdit(this.plotBounds());
      }
    });
    i.addEventListener("compositionstart", () => {
      a.composing = true;
    });
    i.addEventListener("compositionend", () => {
      a.composing = false;
    });
    i.addEventListener("keydown", o => {
      o.stopPropagation();
      if (!o.isComposing && !a.composing && o.keyCode !== 229) {
        if (a.cell && (o.key === "Tab" || o.key === "Enter")) {
          o.preventDefault();
          const s = Tk(e.text);
          const c = s[0].length;
          const u = (a.cell.row * c + a.cell.column + (o.key === "Enter" ? c : o.shiftKey ? -1 : 1) + s.length * c) % (s.length * c);
          this.finishHorizontalLineTextEdit(true);
          this.beginInlineTextEdit(e, {
            row: Math.floor(u / c),
            column: u % c
          });
          return;
        }
        if (o.key === "Escape" || o.key === "Enter" && !o.shiftKey) {
          o.preventDefault();
          this.finishHorizontalLineTextEdit(o.key === "Enter");
          this.chartElement.focus({
            preventScroll: true
          });
        }
      }
    });
    i.addEventListener("blur", () => {
      if (this.horizontalLineTextEdit === a) {
        this.finishHorizontalLineTextEdit(true);
      }
    });
    for (const o of ["pointerdown", "click", "dblclick", "contextmenu"]) {
      i.addEventListener(o, s => s.stopPropagation());
    }
    this.redraw();
    i.focus({
      preventScroll: true
    });
    i.setSelectionRange(i.value.length, i.value.length);
    return true;
  }
  positionHorizontalLineTextEdit(e) {
    const n = this.horizontalLineTextEdit;
    if (!n) {
      return;
    }
    if (!this.horizontalLineTextEditIsValid()) {
      this.finishHorizontalLineTextEdit(false, false);
      return;
    }
    const {
      drawing: i,
      input: r,
      measure: a
    } = n;
    const o = this.drawingLabelPoints(i, e);
    if (!o.length || e.width < 32) {
      this.finishHorizontalLineTextEdit(true, false);
      return;
    }
    if (Vi(i)) {
      if (n.cell) {
        const I = ML(i, o);
        const P = I.width / I.columns;
        const E = I.height / I.rows.length;
        Object.assign(r.style, {
          left: `${I.x + n.cell.column * P}px`,
          top: `${I.y + n.cell.row * E}px`,
          width: `${P}px`,
          height: `${E}px`,
          font: `${i.bold ? 700 : 400} ${i.fontSize ?? Yy}px ${Cd}`,
          lineHeight: `${Math.max(20, E - 16)}px`,
          color: i.textColor ?? "var(--trading-note-text)"
        });
        return;
      }
      const S = xd(i, o, r.value || r.placeholder);
      const M = Math.min(S.width, e.width);
      const T = Math.min(S.height, e.height);
      Object.assign(r.style, {
        left: `${Math.max(0, Math.min(S.x, e.width - M))}px`,
        top: `${Math.max(0, Math.min(S.y, e.height - T))}px`,
        width: `${M}px`,
        height: `${T}px`,
        font: S.font,
        lineHeight: `${S.lineHeight}px`,
        color: Nl(i) || xo(i) ? i.textColor ?? "#ffffff" : Rl(i) || Dl(i) || Md(i) ? i.textColor ?? "var(--trading-note-text)" : i.color ?? vy,
        background: Dl(i) || Nl(i) || xo(i) || Md(i) ? "transparent" : i.textBackgroundColor ?? (Rl(i) ? "var(--trading-note-background)" : "transparent"),
        overflow: S.width > M || S.height > T ? "auto" : "hidden"
      });
      return;
    }
    const s = Gp(i.fontSize) ?? 12;
    const c = Math.round(s * 1.3 * 10) / 10;
    const d = `${i.italic ? "italic" : "normal"} ${i.bold ? 700 : 400} ${s}px Inter, "Segoe UI", "Microsoft YaHei", sans-serif`;
    if (a) {
      a.font = d;
    }
    const u = r.value.split(`
`);
    const h = Math.min(e.width - 16, Math.max(24, ...u.map(S => a?.measureText(S).width ?? Z2(S, s))) + 8);
    const p = Math.min(8, u.length) * c;
    const f = i.textAlign ?? "center";
    const m = Tm({
      ...i,
      text: r.value || " "
    }, o, e, {
      width: h,
      height: p
    }) ?? Tm({
      ...i,
      text: "|"
    }, o, e, {
      width: h,
      height: p
    });
    if (!m) {
      this.finishHorizontalLineTextEdit(true, false);
      return;
    }
    const {
      x: g,
      y: _,
      left: y,
      top: w,
      angle: b
    } = m;
    Object.assign(r.style, {
      left: `${y}px`,
      top: `${w}px`,
      width: `${h}px`,
      height: `${p}px`,
      transform: `rotate(${b}deg)`,
      transformOrigin: `${g - y}px ${_ - w}px`,
      font: d,
      lineHeight: `${c}px`,
      textAlign: f,
      color: ic(i.textColor) ?? i.color ?? xi(i.tool).color
    });
  }
  finishHorizontalLineTextEdit(e, n = true) {
    const i = this.horizontalLineTextEdit;
    if (!i) {
      return;
    }
    const r = i.cell ? O7(i.drawing.text ?? "", i.cell, i.input.value).slice(0, 240) : i.input.value.slice(0, 240);
    const a = e && this.horizontalLineTextEditIsValid();
    const o = this.pendingTextDrawingId === i.drawing.id;
    const s = a && r !== i.drawing.text;
    this.horizontalLineTextEdit = null;
    i.input.remove();
    if (o && (!a || !r.trim())) {
      this.discardPendingTextDrawing();
    } else if (s || o && a) {
      i.drawing.text = r;
      if (o) {
        this.pendingTextDrawingId = null;
      }
      this.redoStack = [];
      this.persistDrawings();
      this.setStatus("已确定文本");
    }
    this.restartSelectionToolbarHideTimer();
    if (n) {
      this.redraw();
    }
  }
  activateHorizontalLineAddText(e) {
    const n = e instanceof Element ? e.closest("[data-horizontal-line-add-text]") : null;
    if (!n || !this.overlay.contains(n) || !this.userDrawingEnabled || this.draft || this.dragState || this.horizontalLineSettings.open || Te(this.activeTool)?.kind !== "cursor") {
      return false;
    }
    const i = this.drawings.find(a => a.id === n.dataset.horizontalLineAddText && matchesDrawingContext(a, this.getSymbol(), this.getInterval(), this.drawingScope));
    if (!i || !El(i.tool) || i.source === "strategy" || i.locked || i.text?.trim()) {
      return false;
    }
    this.onSurfaceFocus?.(this);
    this.selectDrawing(i.id);
    const r = n.dataset.drawingTextPosition === "center";
    this.openHorizontalLineSettings(r ? {
      ...i,
      textAlign: "center",
      textVerticalAlign: "middle"
    } : i, this.selectionToolbar.querySelector("[data-horizontal-line-settings]") ?? undefined, "text");
    return true;
  }
  handleHorizontalLineAddTextClick = e => {
    if (e.button === 0 && (!!this.activateHorizontalLineTextEdit(e.target) || !!this.activateHorizontalLineAddText(e.target))) {
      e.preventDefault();
      e.stopPropagation();
    }
  };
  handleHorizontalLineAddTextKeyDown = e => {
    if (e.key === "Enter" && e.target instanceof Element) {
    }
    if (["Enter", " "].includes(e.key) && e.target instanceof Element) {
      const n = e.target.closest("[data-inline-annotation]")?.dataset.inlineAnnotation;
      const i = this.drawings.find(r => r.id === n);
      if (i && Vi(i) && this.beginInlineTextEdit(i)) {
        e.preventDefault();
        e.stopPropagation();
        return;
      }
    }
    if (!!["Enter", " "].includes(e.key) && (!!this.activateHorizontalLineTextEdit(e.target) || !!this.activateHorizontalLineAddText(e.target))) {
      e.preventDefault();
      e.stopPropagation();
    }
  };
  openHorizontalLineSettings(e, n, i = "style") {
    if (!!El(e.tool) && e.source !== "strategy") {
      this.finishHorizontalLineTextEdit(true);
      this.cancelSelectionDrag();
      this.closeSelectionMenus();
      this.horizontalLineSettings.show(e, r => {
        const a = this.selectedDrawing();
        if (!!a && a.id === r.id) {
          if (i !== "text" && r.tool === "regression-trend") {
            const o = xm(this.getCandles(), r.points, r.regression);
            if (!o) {
              this.setStatus("回归趋势至少需要两根有效 K 线");
              return;
            }
            r.points = o.anchors;
          }
          if (i !== "text" && Fr(r.tool)) {
            r.points = this.volumeAnchors(r);
            if (Al(r.tool)) {
              this.scheduleVolumeProfile(r.id);
            }
          }
          if (i !== "text") {
            this.normalizeWedgeAnchors(r);
          }
          Object.assign(a, r);
          this.persistDrawingEdit("已更新绘图");
        }
      }, this.chartElement.closest(".trading-terminal-market") ?? this.host, n, i, Te(e.tool).label, r => {
        this.fibonacciSettingsPreview = r;
        this.redraw();
      });
    }
  }
  openTextInput(e, n) {
    if (e.tool === "image") {
      this.pickDrawingImage(e);
      return;
    }
    if (qr(e)) {
      return;
    }
    if (Vi(e)) {
      this.beginInlineTextEdit(e);
      return;
    }
    this.toggleSelectionMenu("text-input", n);
    if (this.activeSelectionMenu !== "text-input") {
      return;
    }
    const i = Te(e.tool);
    const r = this.selectionToolbar.querySelector("[data-drawing-text-input-title]");
    if (r) {
      r.textContent = `${i?.label ?? "文本"}输入`;
    }
    const a = this.textInputElement();
    if (a) {
      a.value = e.text ?? "";
      a.placeholder = e.tool === "table" ? "每行一行表格，用 | 分隔列" : "请输入内容…";
      window.requestAnimationFrame(() => {
        a.focus();
        a.setSelectionRange(a.value.length, a.value.length);
      });
    }
  }
  confirmTextInput(e) {
    const n = this.textInputElement();
    const i = n?.value.trim().slice(0, 240) ?? "";
    if (!i) {
      this.setStatus("请输入文本内容");
      n?.focus();
      return;
    }
    e.text = i;
    if (this.pendingTextDrawingId === e.id) {
      this.pendingTextDrawingId = null;
    }
    this.persistDrawingEdit("已确定文本");
  }
  discardPendingTextDrawing() {
    const e = this.pendingTextDrawingId;
    if (!e) {
      return false;
    }
    const n = this.drawings.findIndex(i => i.id === e);
    if (n >= 0) {
      this.drawings.splice(n, 1);
    }
    if (this.selectedDrawingId === e) {
      this.selectedDrawingId = null;
    }
    this.pendingTextDrawingId = null;
    return true;
  }
  closeTextInput() {
    const e = this.discardPendingTextDrawing();
    this.closeSelectionMenus();
    this.redraw();
    this.setStatus(e ? "已取消文本输入" : "已关闭文本输入");
  }
  selectDrawing(e) {
    if (e !== this.openPinNoteId) {
      this.openPinNoteId = null;
    }
    if (e !== this.selectedDrawingId || this.selectionToolbar.hidden) {
      this.selectionToolbarInteractedDrawingId = null;
    }
    if (e !== this.selectedDrawingId) {
      this.finishHorizontalLineTextEdit(true);
    }
    if (e !== this.selectedDrawingId) {
      this.horizontalLineSettings.close();
    }
    this.dismissedSelectionToolbarDrawingId = null;
    if (this.pendingTextDrawingId && e !== this.pendingTextDrawingId) {
      this.discardPendingTextDrawing();
    }
    if (e === this.selectedDrawingId) {
      this.showDrawingHandlesTemporarily();
      this.restartSelectionToolbarHideTimer();
      this.redraw();
      return;
    }
    this.finishSelectionToolbarDrag();
    this.selectedDrawingId = e;
    this.showDrawingHandlesTemporarily();
    this.selectionToolbarPosition = null;
    this.closeSelectionMenus();
    this.restartSelectionToolbarHideTimer();
    this.redraw();
  }
  clearSelectionToolbarHideTimer() {
    if (this.selectionToolbarHideTimer !== null) {
      window.clearTimeout(this.selectionToolbarHideTimer);
    }
    this.selectionToolbarHideTimer = null;
  }
  restartSelectionToolbarHideTimer() {
    this.clearSelectionToolbarHideTimer();
    const e = this.selectedDrawingId;
    const n = this.selectedDrawing();
    if ((!n || !Si(n.tool) && !Aa(n.tool)) && !!e && !this.destroyed && !this.drawingsHidden && this.selectionToolbarInteractedDrawingId !== e && this.dismissedSelectionToolbarDrawingId !== e && !this.dragState && !this.horizontalLineTextEdit && !this.selectionToolbarDrag && !["text-input", "color", "text-color", "text-background"].includes(this.activeSelectionMenu ?? "")) {
      this.selectionToolbarHideTimer = window.setTimeout(() => {
        this.selectionToolbarHideTimer = null;
        if (!this.destroyed && this.selectedDrawingId === e) {
          this.dismissSelectionToolbar();
        }
      }, 3000);
    }
  }
  dismissSelectionToolbar() {
    this.dismissedSelectionToolbarDrawingId = this.selectedDrawingId;
    this.finishSelectionToolbarDrag();
    this.closeSelectionMenus();
    this.clearSelectionToolbarHideTimer();
    this.selectionToolbarInteractedDrawingId = null;
    this.selectionToolbar.hidden = true;
  }
  showSelectionToolbar() {
    if (this.selectionToolbar.hidden) {
      this.restartSelectionToolbarHideTimer();
    }
    this.selectionToolbar.hidden = false;
  }
  clearDrawingHandlesHideTimer() {
    if (this.drawingHandlesHideTimer !== null) {
      window.clearTimeout(this.drawingHandlesHideTimer);
    }
    this.drawingHandlesHideTimer = null;
  }
  showDrawingHandlesTemporarily() {
    this.clearDrawingHandlesHideTimer();
    this.overlay.classList.remove("drawing-handles-idle");
    const e = this.selectedDrawingId;
    if (!!e && !this.destroyed) {
      this.drawingHandlesHideTimer = window.setTimeout(() => {
        this.drawingHandlesHideTimer = null;
        if (!this.destroyed && this.selectedDrawingId === e && !this.draft && !this.dragState) {
          this.overlay.classList.add("drawing-handles-idle");
        }
      }, 3000);
    }
  }
  toggleSelectionMenu(e, n) {
    const i = this.activeSelectionMenu !== e;
    this.closeSelectionMenus();
    if (!i) {
      return;
    }
    const r = this.selectionToolbar.querySelector(`[data-drawing-selection-popover="${e}"]`);
    if (r) {
      this.activeSelectionMenu = e;
      if (e === "text-input") {
        this.clearSelectionToolbarHideTimer();
      }
      r.hidden = false;
      n.setAttribute("aria-expanded", "true");
    }
  }
  closeSelectionMenus() {
    dismissColorPickerIfOutside(this.selectionToolbar);
    const e = this.activeSelectionMenu === "text-input";
    this.activeSelectionMenu = null;
    this.selectionToolbar.querySelectorAll("[data-drawing-selection-popover]").forEach(n => {
      n.hidden = true;
    });
    this.selectionToolbar.querySelectorAll("[aria-haspopup]").forEach(n => {
      n.setAttribute("aria-expanded", "false");
    });
    if (e) {
      this.restartSelectionToolbarHideTimer();
    }
  }
  persistDrawingEdit(e, n = true) {
    this.redoStack = [];
    this.rememberDrawingStyle(this.selectedDrawing());
    this.persistDrawings();
    if (n) {
      this.closeSelectionMenus();
    }
    this.redraw();
    this.setStatus(e);
  }
  deleteSelectedDrawing() {
    const e = this.drawings.findIndex(i => i.id === this.selectedDrawingId);
    if (e < 0) {
      return;
    }
    const [n] = this.drawings.splice(e, 1);
    if (n.id === this.pendingTextDrawingId) {
      this.pendingTextDrawingId = null;
    }
    this.redoStack.push(n);
    this.selectedDrawingId = null;
    this.selectionToolbarPosition = null;
    this.closeSelectionMenus();
    this.persistDrawings();
    this.redraw();
    this.setStatus("已删除绘图");
  }
  eventScreenPoint(e) {
    const n = this.chartElement.getBoundingClientRect();
    const i = this.plotBounds();
    return {
      x: Math.min(Math.max(e.clientX - n.left, 0), i.width),
      y: Math.min(Math.max(e.clientY - n.top, 0), i.height)
    };
  }
  drawingBarSpan(e) {
    if (e.tool !== "gann-square" || e.points.length < 2) {
      return 0;
    }
    const n = Wn(this.getCandles(), e.points[0].time);
    const i = Wn(this.getCandles(), e.points[1].time);
    if (n !== null && i !== null) {
      return i - n;
    } else {
      return 0;
    }
  }
  normalizeWedgeAnchors(e) {
    if (e.tool === "sector" && e.points.length >= 3) {
      const [a, o, s] = e.points.map(c => this.pointToScreen(c));
      if (a && o && s) {
        const c = this.screenToDrawingPoint(kb(a, o, s), false);
        if (c) {
          e.points[2] = c;
        }
      }
      return;
    }
    if (e.tool !== "fib-wedge" || e.points.length < 3) {
      return;
    }
    const [n, i, r] = e.points.map(a => this.pointToScreen(a));
    if (n && i && r) {
      const a = this.screenToDrawingPoint(xb(n, i, r), false);
      if (a) {
        e.points[2] = a;
      }
    }
  }
  volumeProfileForDrawing(e) {
    if (this.projectionTimes && this.volumeCalculations.has(e.id)) {
      return this.volumeCalculations.get(e.id);
    }
    const n = this.getVolumeCandles();
    const i = p5(e, n);
    const r = yg(n, Math.min(...i.map(f => f.time)));
    const a = yg(n, Math.max(...i.map(f => f.time)));
    if (r < 0 || a < 0 || i.length < 2) {
      return null;
    }
    const o = this.getInterval();
    const s = addMonthsToTimestamp(n[a].time, o);
    const c = pickVolumeResolution(e.tool, o, s - n[r].time, this.volumeFutures());
    const d = this.getCandleSeries()?.options?.().priceFormat?.minMove ?? 0.01;
    this.volumeHistory?.useContext(`${this.getSymbol()}|${o}`);
    const u = parsePeriodToSeconds(c) <= parsePeriodToSeconds(o) ? this.volumeHistory?.get({
      market: this.getSymbol(),
      resolution: c,
      start: n[r].time,
      end: s
    }, n.slice(r, a + 1), o, d, e !== this.draft && this.dragState?.drawingId !== e.id) : undefined;
    const h = u ? `计算周期 ${u.resolution} · 低周期覆盖 ${u.covered}/${u.total} · ${u.state === "loading" ? "加载中" : u.state === "lower" ? "完整" : u.state === "mixed" ? "缺失部分使用图表周期" : "使用图表周期"}` : `计算周期 ${o}`;
    const p = g5(n, i, e.volumeProfile, {
      candles: u?.candles,
      tickSize: u?.tickSize ?? d,
      sourceLabel: translateWithEnglishFallback(h)
    });
    if (this.projectionTimes) {
      this.volumeCalculations.set(e.id, p);
    }
    return p;
  }
  volumeAnchors(e) {
    return m5(e, Al(e.tool) ? this.getVolumeCandles() : this.getCandles(), Al(e.tool) ? this.volumeProfileForDrawing(e) : undefined);
  }
  eventDrawingPoint(e, n, i) {
    const r = (n?.tool ?? this.activeTool) === "regression-trend";
    const a = Fr(n?.tool ?? this.activeTool);
    const o = this.screenToDrawingPoint(e, !r && !a);
    if (o && isRangeMeasureTool(n?.tool ?? this.activeTool)) {
      const s = this.getCandles();
      const c = Wn(s, o.time);
      if (c !== null) {
        o.time = V1(s, Math.round(c)) ?? o.time;
      }
      const u = this.getCandleSeries()?.options?.().priceFormat?.minMove;
      if (typeof u == "number" && u > 0) {
        o.price = Math.round(o.price / u) * u;
      }
      return o;
    }
    if (o && a) {
      const s = this.getCandles();
      const c = yg(s, o.time);
      if (c < 0) {
        return null;
      }
      const d = s[c];
      return {
        time: d.time,
        price: (n?.tool ?? this.activeTool) === "anchored-vwap" ? f5(d, vc(n?.vwap).source) : o.price
      };
    }
    if (o && (n?.tool ?? this.activeTool) === "bars-pattern" && (!n || n === this.draft)) {
      const s = M0(this.getCandles(), o.time);
      if (!s) {
        return null;
      }
      const c = {
        ...o,
        time: s.time
      };
      if (n && i === 1) {
        return W_e(n, c, this.getCandles());
      } else {
        return c;
      }
    }
    if (o && n?.tool === "sector" && i === 2) {
      const [s, c] = n.points.map(d => this.pointToScreen(d));
      if (s && c) {
        return this.screenToDrawingPoint(kb(s, c, e), false);
      }
    }
    if (o && di(n?.tool ?? this.activeTool)) {
      const s = this.getCandles();
      const c = Wn(s, o.time);
      if (c !== null) {
        o.time = V1(s, Math.round(c)) ?? o.time;
      }
      if (n?.tool === "time-cycles" && n === this.draft && i === 1) {
        o.price = n.points[0].price;
      }
      return o;
    }
    if (o && (Si(n?.tool ?? this.activeTool) || Aa(n?.tool ?? this.activeTool))) {
      const s = this.getCandles();
      const c = Wn(s, o.time);
      if (c !== null) {
        o.time = V1(s, Math.round(c)) ?? o.time;
      }
      if (wo(n?.tool ?? this.activeTool)) {
        const d = zs(n?.position).tickSize;
        o.price = Math.round(o.price / d) * d;
      }
      if (n?.tool === "ghost-feed" && i !== undefined) {
        const d = L0(s, "end");
        const u = n.points[i - 1];
        const h = n === this.draft ? null : n.points[i + 1];
        if (u) {
          o.time = Math.max(u.time + d, o.time);
        }
        if (h) {
          o.time = Math.min(h.time - d, o.time);
        }
      }
      return o;
    }
    if (o && n?.tool === "fib-wedge" && i === 2) {
      const s = this.pointToScreen(n.points[0]);
      const c = this.pointToScreen(n.points[1]);
      if (s && c) {
        return this.screenToDrawingPoint(xb(s, c, e), false);
      }
    }
    if (o && r) {
      const s = this.getCandles();
      const c = AL(s, o.time);
      if (c < 0) {
        return null;
      } else {
        return {
          ...o,
          time: s[c].time
        };
      }
    }
    if (o && n && li(n.tool) && n === this.draft && i === 2) {
      return {
        time: n.points[1].time,
        price: o.price
      };
    }
    if (o && n?.tool === "rotated-rectangle" && n === this.draft && i === 2) {
      const s = this.pointToScreen(n.points[0]);
      const c = this.pointToScreen(n.points[1]);
      const d = this.pointToScreen(o);
      if (s && c && d) {
        return this.screenToDrawingPoint(L_e(s, c, d), false);
      }
    }
    if (o && n?.tool === "parallel-channel" && i === 2) {
      const s = this.pointToScreen(n.points[0]);
      const c = this.pointToScreen(n.points[1]);
      const d = this.pointToScreen(o);
      if (s && c && d) {
        const u = tg(s, c, d)[2];
        const h = this.screenToDrawingPoint(u, false);
        if (h) {
          if (Math.abs(c.x - s.x) < 0.000001) {
            return {
              ...h,
              price: n.points[1].price
            };
          } else {
            return {
              ...h,
              time: n.points[1].time
            };
          }
        }
      }
    }
    return o;
  }
  screenToDrawingPoint(e, n) {
    const i = this.getChart();
    const r = this.getCandleSeries();
    if (!i || !r) {
      return null;
    }
    const a = i.timeScale();
    const o = gbe(e.x, p => a.coordinateToLogical(p), p => a.logicalToCoordinate(p));
    const s = o === null ? null : V1(this.getCandles(), o);
    const c = s === null ? ui(a.coordinateToTime(e.x)) : null;
    const d = ui(r.coordinateToPrice(e.y));
    const u = s ?? (c === null ? null : c - this.timeOffsetSeconds);
    if (u === null || d === null) {
      return null;
    }
    let h = {
      time: u,
      price: d
    };
    if (n && this.magnetEnabled !== this.magnetModifierHeld) {
      h = this.snapPointToCandle(h, e);
    }
    return h;
  }
  snapMovedDrawing(e) {
    if (this.magnetEnabled === this.magnetModifierHeld) {
      return;
    }
    const n = this.dragState?.magnetAnchorIndex ?? 0;
    const i = e.points[n];
    const r = i && this.pointToScreen(i);
    if (!r) {
      return;
    }
    const a = this.snapPointToCandle(i, r);
    if (a === i) {
      return;
    }
    const o = this.pointToScreen(a);
    if (o) {
      e.points = e.points.map((s, c) => {
        if (c === n) {
          return a;
        }
        const d = this.pointToScreen(s);
        if (d) {
          return this.screenToDrawingPoint({
            x: d.x + o.x - r.x,
            y: d.y + o.y - r.y
          }, false) ?? s;
        } else {
          return s;
        }
      });
    }
  }
  snapPointToCandle(e, n) {
    const i = this.getCandles();
    if (!i.length) {
      return e;
    }
    const r = Wn(i, e.time);
    if (r === null) {
      return e;
    }
    const a = Math.round(r);
    if (a < 0 || a >= i.length) {
      return e;
    }
    const o = i[a];
    const s = this.getChart();
    const c = o.time + this.timeOffsetSeconds;
    const d = ui(s?.timeScale?.().timeToCoordinate(c));
    if (d === null) {
      return e;
    }
    const u = s?.timeScale();
    return Q_e({
      point: e,
      screen: n,
      mode: this.magnetMode ?? "weak",
      candle: o,
      candleX: d,
      chartTime: c,
      dataIndex: u?.timeToIndex ? u.timeToIndex(c, false) : a,
      priceSeries: this.getCandleSeries(),
      includeCandle: !this.drawingScope || this.drawingScope === "main",
      indicatorSeries: this.snapToIndicators ? this.getMagnetIndicatorSeries() : []
    });
  }
  pointToScreen(e) {
    const n = this.getChart();
    const i = this.getCandleSeries();
    if (!n || !i) {
      return null;
    }
    const r = n.timeScale();
    if (this.projectionTimes?.has(e.time)) {
      const d = this.projectionTimes.get(e.time);
      const u = ui(i.priceToCoordinate(e.price));
      if (d !== null && u !== null) {
        return {
          x: d,
          y: u
        };
      } else {
        return null;
      }
    }
    const a = Wn(this.getCandles(), e.time);
    const s = (a === null ? null : mbe(a, d => r.logicalToCoordinate(d))) ?? ui(r.timeToCoordinate(e.time + this.timeOffsetSeconds));
    const c = ui(i.priceToCoordinate(e.price));
    this.projectionTimes?.set(e.time, s);
    if (s !== null && c !== null) {
      return {
        x: s,
        y: c
      };
    } else {
      return null;
    }
  }
  drawingPointToScreen(e, n, i) {
    if (Fr(e.tool) && e !== this.draft && this.dragState?.drawingId !== e.id) {
      const r = this.volumeAnchors(e)[n];
      if (r) {
        return this.pointToScreen(r);
      } else {
        return null;
      }
    }
    if (e.tool === "sector" && n === 2) {
      const [r, a, o] = e.points.map(s => this.pointToScreen(s));
      if (r && a && o) {
        return kb(r, a, o);
      } else {
        return null;
      }
    }
    if (e.tool === "time-cycles" && n === 1 && e.points[1]) {
      return this.pointToScreen({
        ...e.points[1],
        price: e.points[0].price
      });
    }
    if (e.tool === "fib-wedge" && n === 2) {
      const [r, a, o] = e.points.map(s => this.pointToScreen(s));
      if (r && a && o) {
        return xb(r, a, o);
      } else {
        return null;
      }
    }
    if ((e.tool === "gann-box" || Ur(e) || e.tool === "image") && n >= 2) {
      const [r, a] = e.points;
      if (!r || !a) {
        return null;
      } else {
        return this.pointToScreen(n === 2 ? {
          time: a.time,
          price: r.price
        } : {
          time: r.time,
          price: a.price
        });
      }
    }
    if (li(e.tool)) {
      return this.pointToScreen(NL(e.tool, e.points, n));
    }
    if (e.tool === "regression-trend" && e !== this.draft) {
      const r = xm(this.getCandles(), e.points, e.regression);
      if (r?.anchors[n]) {
        return this.pointToScreen(r.anchors[n]);
      } else {
        return null;
      }
    }
    if (["anchored-text", "anchored-note"].includes(e.tool) && n === 0 && e.viewportAnchor) {
      return y$(e.viewportAnchor, i);
    }
    if (e.tool === "parallel-channel" && n === 2) {
      const r = this.pointToScreen(e.points[0]);
      const a = this.pointToScreen(e.points[1]);
      const o = this.pointToScreen(e.points[2]);
      if (r && a && o) {
        return tg(r, a, o)[2];
      }
    }
    return this.pointToScreen(e.points[n]);
  }
  ensureAnchoredViewportAnchor(e) {
    if (!["anchored-text", "anchored-note"].includes(e.tool) || e.viewportAnchor || !e.points[0]) {
      return;
    }
    const n = this.pointToScreen(e.points[0]);
    if (n) {
      e.viewportAnchor = v$(n, this.plotBounds());
    }
  }
  ensureArrowMarkerEndpoints(e) {
    if (e.tool !== "arrow-marker" || e.points.length !== 1) {
      return;
    }
    const n = this.pointToScreen(e.points[0]);
    if (!n) {
      return;
    }
    const i = this.screenToDrawingPoint({
      x: n.x + 60,
      y: n.y
    }, false);
    if (i && (i.time !== e.points[0].time || i.price !== e.points[0].price)) {
      e.points.push(i);
    }
  }
  rotatedRectangleGeometry(e) {
    const [n, i, r] = e.points.map(a => this.pointToScreen(a));
    if (n && i) {
      return _p(n, i, r ?? undefined);
    } else {
      return null;
    }
  }
  plotBounds() {
    const e = this.getChart();
    if (e) {
      const n = e.panes()[this.paneIndex]?.getHeight();
      return {
        width: Math.max(e.timeScale().width(), 1),
        height: Math.max(n || 1, 1)
      };
    }
    return {
      width: Math.max(this.chartElement.clientWidth, 1),
      height: Math.max(this.chartElement.clientHeight, 1)
    };
  }
  commitDraft() {
    if (!this.draft) {
      return;
    }
    const e = this.draft;
    if (Fr(e.tool)) {
      e.points = this.volumeAnchors(e);
      if (Al(e.tool)) {
        this.scheduleVolumeProfile(e.id);
      }
    }
    if (wo(e.tool)) {
      e.points = tc(e);
    }
    if (e.tool === "bars-pattern") {
      const r = b7(e, this.getCandles());
      if (!r) {
        this.releasePointer();
        this.setStatus("请选择至少两根 K 线");
        return;
      }
      Object.assign(e, r);
    }
    this.normalizeWedgeAnchors(e);
    if (e.tool === "regression-trend") {
      const r = xm(this.getCandles(), e.points, e.regression);
      if (!r) {
        this.draftConfirmedPointCount = 1;
        this.releasePointer();
        this.redraw();
        this.setStatus("回归趋势至少需要两根有效 K 线");
        return;
      }
      e.points = r.anchors;
    }
    const i = Te(e.tool)?.kind === "text" && !qr(e);
    this.draftConfirmedPointCount = 0;
    this.draftRequiredPointCount = 0;
    this.drawings.push(e);
    this.redoStack = [];
    this.releasePointer();
    this.draft = null;
    this.selectedDrawingId = e.id;
    this.showDrawingHandlesTemporarily();
    this.selectionToolbarPosition = null;
    if (!this.stayInDrawingMode) {
      this.selectTool(this.lastToolByGroup.get("cursor") ?? "crosshair");
    }
    if (i) {
      this.pendingTextDrawingId = e.id;
      this.redraw();
      this.setStatus("请输入文本内容");
      this.openPendingTextEditor(e);
      return;
    }
    this.persistDrawings();
    if (this.stayInDrawingMode) {
      this.setStatus(`${this.activeToolLabel()} · 已完成`);
      this.updateToolbarState();
      this.redraw();
    }
  }
  scheduleVolumeProfile(e) {
    const n = this.volumeProfileTimers.get(e);
    if (n !== undefined) {
      window.clearTimeout(n);
    }
    this.volumeProfileTimers.set(e, window.setTimeout(() => {
      this.volumeProfileTimers.delete(e);
      if (!this.destroyed && this.drawings.some(i => i.id === e)) {
        this.redraw();
      }
    }, 1000));
  }
  cancelDraft() {
    this.releasePointer();
    this.draftConfirmedPointCount = 0;
    this.draftRequiredPointCount = 0;
    this.draft = null;
    this.redraw();
  }
  cancelSelectionDrag() {
    const e = !!this.dragState;
    if (this.dragState) {
      const n = this.drawings.find(i => i.id === this.dragState?.drawingId);
      if (n) {
        n.points = this.dragState.originalPoints.map(i => ({
          ...i
        }));
        n.viewportAnchor = this.dragState.originalViewportAnchor ? {
          ...this.dragState.originalViewportAnchor
        } : undefined;
      }
    }
    this.dragState = null;
    this.overlay.classList.remove("dragging-drawing");
    this.releasePointer();
    if (e) {
      this.showDrawingHandlesTemporarily();
      this.restartSelectionToolbarHideTimer();
    }
    this.redraw();
  }
  capturePointer(e) {
    retainRenderGate(this.pointerInteraction);
    try {
      this.overlay.setPointerCapture?.(e);
    } catch {}
  }
  queueDragRedraw() {
    if (this.dragRedrawFrame === null) {
      this.dragRedrawFrame = window.requestAnimationFrame(() => {
        this.dragRedrawFrame = null;
        this.flushPointerMoves();
        this.redrawDraggedDrawing();
      });
    }
  }
  redrawDraggedDrawing() {
    if (this.destroyed || this.drawingVisibility.manualHidden) {
      return;
    }
    const e = this.draft ?? this.drawings.find(i => i.id === this.dragState?.drawingId);
    if (!e || !matchesDrawingContext(e, this.getSymbol(), this.getInterval(), this.drawingScope)) {
      return;
    }
    const n = this.plotBounds();
    this.manualLayer.update(e.id, this.renderDrawing(e, n, e === this.draft));
    this.updateAxisMarkers(n);
  }
  cancelDragRedraw() {
    if (this.dragRedrawFrame !== null) {
      window.cancelAnimationFrame(this.dragRedrawFrame);
      this.dragRedrawFrame = null;
    }
  }
  releasePointer() {
    this.cancelDragRedraw();
    this.pendingPointerMoves = [];
    const e = this.pointerId;
    this.pointerId = null;
    this.pointerStart = null;
    if (e !== null && this.overlay.hasPointerCapture?.(e)) {
      this.overlay.releasePointerCapture(e);
    }
    releaseRenderGate(this.pointerInteraction);
  }
  persistDrawings(e = true) {
    try {
      const n = this.pendingTextDrawingId ? this.drawings.filter(i => i.id !== this.pendingTextDrawingId) : this.drawings;
      window.localStorage.setItem(Ul(this.storageSessionId), JSON.stringify(n.slice(-600)));
      if (e) {
        this.onDrawingStateChanged?.(this);
      }
      return true;
    } catch {
      return false;
    }
  }
  persistStrategyDrawings(e = true) {
    try {
      window.localStorage.setItem(Ul(this.storageSessionId), JSON.stringify(this.strategyDrawings.slice(-S5)));
      if (e) {
        this.onDrawingStateChanged?.(this);
      }
      return true;
    } catch {
      return false;
    }
  }
  undo() {
    const e = this.getSymbol();
    for (let n = this.drawings.length - 1; n >= 0; n -= 1) {
      if (!matchesDrawingContext(this.drawings[n], e, this.getInterval(), this.drawingScope) || this.drawings[n].locked) {
        continue;
      }
      const [i] = this.drawings.splice(n, 1);
      if (i.id === this.selectedDrawingId) {
        this.selectedDrawingId = null;
        this.selectionToolbarPosition = null;
      }
      this.redoStack.push(i);
      this.persistDrawings();
      this.redraw();
      this.setStatus("已撤销绘图");
      return;
    }
  }
  redo() {
    const e = this.getSymbol();
    for (let n = this.redoStack.length - 1; n >= 0; n -= 1) {
      if (!matchesDrawingContext(this.redoStack[n], e, this.getInterval(), this.drawingScope)) {
        continue;
      }
      const [i] = this.redoStack.splice(n, 1);
      this.drawings.push(i);
      this.persistDrawings();
      this.redraw();
      this.setStatus("已重做绘图");
      return;
    }
  }
  clearAllDrawings() {
    const e = this.drawings.slice();
    this.cancelDragRedraw();
    this.releasePointer();
    this.finishSelectionToolbarDrag();
    const n = this.drawingScope !== "main";
    this.drawings = n ? this.drawings.filter(i => (i.drawingScope || "main") !== this.drawingScope) : [];
    this.strategyDrawings = n ? this.strategyDrawings : [];
    this.redoStack = [];
    this.draft = null;
    this.dragState = null;
    this.pendingTextDrawingId = null;
    this.selectedDrawingId = null;
    this.selectionToolbarPosition = null;
    this.draftConfirmedPointCount = 0;
    this.draftRequiredPointCount = 0;
    this.drawingsLocked = false;
    this.drawingVisibility.setLayers({
      strategyHidden: false,
      manualHidden: false
    });
    this.overlay.classList.remove("dragging-drawing");
    this.closeSelectionMenus();
    if (n) {
      this.persistDrawings(false);
    } else {
      try {
        window.localStorage.removeItem(Ul(this.storageSessionId));
        window.localStorage.removeItem(Ul(this.storageSessionId));
      } catch {}
    }
    this.redraw();
    this.updateToolbarState();
    this.setStatus("本窗口所有绘图及历史记录已清空");
  }
  eraseNearest(e) {
    const n = this.getSymbol();
    let i = -1;
    let r = 16;
    this.drawings.forEach((o, s) => {
      if (!matchesDrawingContext(o, n, this.getInterval(), this.drawingScope) || o.locked) {
        return;
      }
      const c = this.plotBounds();
      const d = o.points.map((u, h) => this.drawingPointToScreen(o, h, c)).filter(Boolean);
      for (const u of d) {
        const h = Math.hypot(u.x - e.x, u.y - e.y);
        if (h < r) {
          i = s;
          r = h;
        }
      }
      if (di(o.tool)) {
        const u = Uve(o.tool, d, e, c.width);
        if (u < r) {
          i = s;
          r = u;
        }
      } else if (Il(o.tool) && d.length >= 2) {
        const u = z7(o, d, c, h => ui(this.getCandleSeries()?.priceToCoordinate(h)), h => ui(this.getCandleSeries()?.coordinateToPrice(h)), h => Qy(h, true), Xi, this.drawingBarSpan(o));
        for (const [h, p] of u.segments) {
          const f = b$(e, h, p);
          if (f < r) {
            i = s;
            r = f;
          }
        }
      } else if (Cs(o.tool) && d.length >= 3) {
        const u = B7(o.tool, d, c, o, Xi);
        for (const [h, p] of u.segments) {
          const f = b$(e, h, p);
          if (f < r) {
            i = s;
            r = f;
          }
        }
      } else if (d.length >= 2) {
        const u = d[0];
        const h = d[d.length - 1];
        const p = b$(e, u, h);
        if (p < r) {
          i = s;
          r = p;
        }
      }
    });
    if (i < 0) {
      this.setStatus("请点击绘图线条或控制点");
      return;
    }
    const [a] = this.drawings.splice(i, 1);
    if (a.id === this.selectedDrawingId) {
      this.selectedDrawingId = null;
      this.selectionToolbarPosition = null;
    }
    this.redoStack.push(a);
    this.persistDrawings();
    this.redraw();
    this.updateToolbarState();
    this.setStatus("已删除绘图");
  }
  zoomChart(e) {
    const n = this.getNavigation?.();
    if (n) {
      n.zoom(e);
    } else if (!canZoomPriceScale(this.getChart(), e)) {
      return;
    }
    this.redraw();
    this.setStatus(e < 1 ? "已放大" : "已缩小");
  }
  updateToolbarState() {
    if (!this.controlActive) {
      return;
    }
    const e = this.getSymbol();
    const n = this.getInterval();
    const i = this.drawings.some(p => matchesDrawingContext(p, e, n, this.drawingScope) && !p.locked);
    const r = this.redoStack.some(p => matchesDrawingContext(p, e, n, this.drawingScope));
    const a = this.getNavigation?.()?.getTool();
    const o = JSON.stringify([this.activeTool, a, this.magnetEnabled, this.magnetMode, this.snapToIndicators, this.magnetModifierHeld, this.stayInDrawingMode, this.drawingsLocked, this.drawingsHidden, i, r, [...this.lastToolByGroup], [...this.favoriteTools]]);
    if (X7.get(this.toolbar) === o) {
      return;
    }
    X7.set(this.toolbar, o);
    const s = a ? undefined : Te(this.activeTool);
    this.toolbar.querySelectorAll("[data-drawing-group]").forEach(p => {
      p.classList.toggle("active", !!s && p.dataset.drawingGroup === wm(s.id));
      const f = p.querySelector("[data-drawing-action=\"select-group-tool\"]");
      const m = cM.find(y => y.id === p.dataset.drawingGroup);
      const g = m ? this.lastToolByGroup.get(m.id) ?? m.defaultTool : undefined;
      const _ = Te(g);
      if (f && _) {
        if (f.dataset.drawingTool !== _.id) {
          f.dataset.drawingTool = _.id;
        }
        $n(f, Hs(_.icon));
        const y = _.label;
        if (f.dataset.drawingLabel !== y) {
          f.dataset.drawingLabel = y;
          f.title = y;
          f.setAttribute("aria-label", y);
        }
      }
    });
    const c = (p, f, m, g) => {
      const _ = this.toolbar.querySelector(`[data-drawing-action="${p}"]`);
      if (_ && _.getAttribute("aria-pressed") !== String(f)) {
        _.setAttribute("aria-pressed", String(f));
      }
      _?.classList.toggle("active", f);
      if (_ && m) {
        $n(_, Hs(m));
      }
      if (_ && g && _.dataset.drawingActionLabel !== g) {
        _.dataset.drawingActionLabel = g;
        _.title = g;
        _.setAttribute("aria-label", g);
      }
    };
    c("zoom-in", a === "zoom");
    c("measure", a === "measure");
    c("toggle-magnet", this.magnetEnabled !== this.magnetModifierHeld, this.magnetMode === "strong" ? "magnet-strong" : "magnet", this.magnetMode === "strong" ? "强磁铁" : "弱磁铁");
    this.toolbar.querySelectorAll("[data-magnet-mode]").forEach(p => {
      p.setAttribute("aria-checked", String(this.magnetEnabled && p.dataset.magnetMode === this.magnetMode));
    });
    this.toolbar.querySelector("[data-drawing-action=\"toggle-magnet-indicators\"]")?.setAttribute("aria-checked", String(this.snapToIndicators));
    c("toggle-stay", this.stayInDrawingMode, this.stayInDrawingMode ? "pin-locked" : "pin");
    c("toggle-lock", this.drawingsLocked, this.drawingsLocked ? "lock" : "unlock", this.drawingsLocked ? "解锁全部绘图" : "锁定全部绘图");
    c("toggle-visibility", this.drawingsHidden, this.drawingsHidden ? "drawings-hidden" : "drawings-visible", this.drawingsHidden ? "显示全部绘图" : "隐藏全部绘图");
    const d = this.toolbar.querySelector("[data-drawing-action=\"undo\"]");
    const u = this.toolbar.querySelector("[data-drawing-action=\"redo\"]");
    if (d) {
      d.disabled = !i;
    }
    if (u) {
      u.disabled = !r;
    }
    this.toolbar.querySelectorAll("[data-favorite-tool]").forEach(p => {
      const f = p.dataset.favoriteTool;
      const m = String(this.favoriteTools.has(f));
      if (p.dataset.favoriteState !== m) {
        p.dataset.favoriteState = m;
        p.setAttribute("aria-pressed", m);
        p.title = m === "true" ? "从收藏移除" : "添加到收藏";
        p.setAttribute("aria-label", `${m === "true" ? "取消收藏" : "收藏"}${Te(f)?.label ?? ""}`);
      }
    });
    const h = this.toolbar.querySelector("[data-drawing-favorites-bar]");
    if (h) {
      h.hidden = !this.favoriteTools.size;
      $n(h, [...this.favoriteTools].map(p => {
        const f = Te(p);
        return `<button type="button" data-drawing-action="select-tool" data-drawing-tool="${p}" aria-pressed="false" title="${f.label}" aria-label="${f.label}">${Hs(f.icon)}</button>`;
      }).join(""));
    }
    this.toolbar.querySelectorAll("[data-drawing-tool]").forEach(p => {
      const f = !a && p.dataset.drawingTool === this.activeTool;
      p.classList.toggle("active", f);
      const m = p.hasAttribute("aria-checked") ? "aria-checked" : "aria-pressed";
      if (p.getAttribute(m) !== String(f)) {
        p.setAttribute(m, String(f));
      }
    });
  }
  updateSelectionToolbar(e) {
    const n = this.selectedDrawing();
    if (!n) {
      this.dismissedSelectionToolbarDrawingId = null;
    }
    if (!n || this.drawingVisibility.manualHidden || this.dismissedSelectionToolbarDrawingId === n.id) {
      this.clearSelectionToolbarHideTimer();
      this.selectionToolbarInteractedDrawingId = null;
      this.selectionToolbar.hidden = true;
      this.selectionToolbarStyleKey = "";
      return;
    }
    const i = JSON.stringify([n.id, n.tool, n.source, n.color, n.lineStyle, n.lineWidth, n.textBackgroundColor, n.fontSize, n.bold, n.locked, n.fibonacci, this.drawingVisibility.isHidden(n), km()]);
    if (this.selectionToolbarStyleKey === i && this.selectionToolbarPosition) {
      this.showSelectionToolbar();
      this.positionSelectionToolbar(e);
      return;
    }
    const a = Te(n.tool)?.kind === "text";
    this.selectionToolbar.dataset.annotationMedia = String(n.tool === "image");
    const o = this.selectionToolbar.querySelector("[data-drawing-selection-action=\"edit-text\"]");
    if (o) {
      const D = n.tool === "image";
      o.innerHTML = D ? nK : Qi("color");
      o.setAttribute("aria-label", translateToLanguage(D ? "绘图设置" : "文本输入"));
      o.title = translateToLanguage(D ? "绘图设置" : "文本输入");
    }
    const s = this.selectionToolbar.querySelector("[data-drawing-selection-action=\"edit-text\"]")?.closest(".trading-drawing-selection-menu-wrap");
    if (s) {
      s.hidden = qr(n);
    }
    this.selectionToolbar.querySelectorAll("[data-harmonic-style-control]").forEach(D => {
      D.hidden = !ji(n.tool) || ["abcd", "three-drives"].includes(n.tool) && D.dataset.drawingSelectionAction === "pattern-fill";
      if ((isRangeMeasureTool(n.tool) || n.tool === "time-cycles" || n.tool === "sector") && D.dataset.drawingSelectionAction === "pattern-fill") {
        D.hidden = false;
      }
      if (isRangeMeasureTool(n.tool) && D.dataset.drawingSelectionAction === "pattern-label") {
        D.hidden = false;
      }
    });
    const c = this.selectionToolbar.querySelector("[data-horizontal-line-settings]");
    if (c) {
      c.hidden = !El(n.tool);
    }
    this.selectionToolbar.querySelectorAll("[data-drawing-selection-mode]").forEach(D => {
      D.hidden = D.dataset.drawingSelectionMode === "text" !== a;
    });
    this.selectionToolbar.querySelectorAll("[data-drawing-selection-mode=\"drawing\"] > .trading-drawing-selection-menu-wrap").forEach(D => {
      D.hidden = Al(n.tool);
    });
    this.selectionToolbar.dataset.mode = a ? "text" : "drawing";
    const u = n.points.map((D, O) => ({
      index: O,
      point: this.drawingPointToScreen(n, O, e)
    })).filter(D => !!D.point).map(D => D.point);
    if (!u.length && !this.drawingVisibility.isHidden(n)) {
      this.clearSelectionToolbarHideTimer();
      this.selectionToolbar.hidden = true;
      return;
    }
    if (!u.length) {
      u.push({
        x: 20,
        y: 80
      });
    }
    const h = n.source === "strategy" ? undefined : xi(n.tool);
    const p = n.color ?? h?.color ?? (a ? km() ? G7 : V7 : km() ? W7 : H7);
    const f = n.lineStyle ?? n.fibonacci?.lineStyle ?? h?.lineStyle ?? "solid";
    const m = n.lineWidth ?? n.fibonacci?.lineWidth ?? h?.lineWidth ?? rK;
    this.selectionToolbar.style.setProperty("--drawing-current-color", p);
    const g = this.selectionToolbar.querySelector("[data-pattern-fill-color]");
    if (g && n.tool === "sector") {
      g.style.background = n.textBackgroundColor ?? "#9c6ade33";
    }
    if (g && isRangeMeasureTool(n.tool)) {
      g.style.background = bk(n);
    }
    if (g && n.tool === "time-cycles") {
      g.style.background = Sk(n);
    }
    if (g && ji(n.tool)) {
      g.style.background = E0(n);
    }
    const _ = this.selectionToolbar.querySelector("[data-drawing-current-color]");
    const y = Il(n.tool) && n.tool !== "fib-spiral" ? [...new Set(fo(n).levels.filter(D => D.enabled).map(D => D.color))] : [];
    if (_) {
      _.style.background = y.length > 1 ? `linear-gradient(90deg, ${y.join(", ")})` : y[0] ?? p;
    }
    const w = this.selectionToolbar.querySelector("[data-drawing-style-preview]");
    if (w) {
      w.className = `trading-drawing-line-preview ${f}`;
    }
    this.selectionToolbar.querySelector("[data-drawing-width-preview]")?.style.setProperty("--drawing-width", `${m}px`);
    const S = this.selectionToolbar.querySelector("[data-drawing-width-value]");
    if (S) {
      S.textContent = `${m}px`;
    }
    const M = this.selectionToolbar.querySelector("[data-drawing-selection-popover=\"width\"]");
    if (M) {
      $n(M, (n.tool === "highlighter" ? [10, 20, 30, 40] : [1, 2, 3, 4]).map(D => `<button type="button" class="line-width-option" style="--line-width:${n.tool === "highlighter" ? D / 10 : D}px" data-drawing-selection-action="set-width" data-drawing-width="${D}" role="menuitemradio" aria-checked="false" aria-label="${D} 像素">${D}px</button>`).join(""));
    }
    this.selectionToolbar.querySelectorAll("[data-drawing-color]").forEach(D => {
      const O = D.dataset.drawingColor?.toLowerCase() === p.toLowerCase();
      D.classList.toggle("active", O);
      D.setAttribute("aria-checked", String(O));
    });
    this.selectionToolbar.querySelectorAll("[data-drawing-text-color]").forEach(D => {
      const O = D.dataset.drawingTextColor?.toLowerCase() === p.toLowerCase();
      D.classList.toggle("active", O);
      D.setAttribute("aria-checked", String(O));
    });
    this.selectionToolbar.querySelectorAll("[data-drawing-background-color]").forEach(D => {
      const O = D.dataset.drawingBackgroundColor;
      const U = O === "transparent" ? !n.textBackgroundColor : O?.toLowerCase() === n.textBackgroundColor?.toLowerCase();
      D.classList.toggle("active", U);
      D.setAttribute("aria-checked", String(U));
    });
    const T = n.fontSize ?? (Vi(n) ? Yy : ks);
    const I = this.selectionToolbar.querySelector("[data-drawing-font-size-label]");
    if (I) {
      I.textContent = String(T);
    }
    this.selectionToolbar.querySelectorAll("[data-drawing-font-size]").forEach(D => {
      const O = Number(D.dataset.drawingFontSize) === T;
      D.classList.toggle("active", O);
      D.setAttribute("aria-checked", String(O));
    });
    this.selectionToolbar.querySelector("[data-drawing-selection-action=\"toggle-bold\"]")?.setAttribute("aria-pressed", String(!!n.bold));
    this.selectionToolbar.querySelectorAll("[data-drawing-style]").forEach(D => {
      const O = D.dataset.drawingStyle === f;
      D.classList.toggle("active", O);
      D.setAttribute("aria-checked", String(O));
    });
    this.selectionToolbar.querySelectorAll("[data-drawing-width]").forEach(D => {
      const O = Number(D.dataset.drawingWidth) === m;
      D.classList.toggle("active", O);
      D.setAttribute("aria-checked", String(O));
    });
    this.selectionToolbar.querySelectorAll("[data-drawing-selection-action=\"toggle-lock\"]").forEach(D => {
      $n(D, Qi(n.locked ? "unlock" : "lock"));
      D.setAttribute("aria-pressed", String(!!n.locked));
      D.setAttribute("aria-label", n.locked ? "解锁" : "锁定");
      D.title = n.locked ? "解锁" : "锁定";
    });
    this.selectionToolbar.dataset.locked = String(!!n.locked);
    const E = this.drawingVisibility.isHidden(n);
    this.selectionToolbar.querySelectorAll("[data-drawing-selection-action=\"toggle-visibility\"]").forEach(D => {
      $n(D, Qi(E ? "eye-closed" : "eye"));
      D.setAttribute("aria-pressed", String(E));
      D.setAttribute("aria-label", E ? "显示此画线" : "隐藏此画线");
      D.title = E ? "显示此画线" : "隐藏此画线";
    });
    this.showSelectionToolbar();
    this.selectionToolbarStyleKey = i;
    const {
      width: R,
      height: L
    } = this.selectionToolbarSize;
    if (!this.selectionToolbarPosition && (Fr(n.tool) || isRangeMeasureTool(n.tool) || di(n.tool) || Aa(n.tool))) {
      this.selectionToolbarPosition = {
        x: (e.width - R) / 2,
        y: Aa(n.tool) ? 38 : 18
      };
    }
    if (!this.selectionToolbarPosition) {
      if (Vi(n) && !Ur(n)) {
        const W = xd(n, u, n.text || translateToLanguage("添加文字"));
        u.push({
          x: W.x,
          y: W.y
        }, {
          x: W.x + W.width,
          y: W.y + W.height
        });
      }
      const D = !!n.text?.trim();
      const O = Tm(D ? n : {
        ...n,
        text: "＋ 添加文字",
        fontSize: 12,
        textAlign: "center",
        textVerticalAlign: "top"
      }, u, e, D ? undefined : {
        width: 84,
        height: 22
      });
      if (O) {
        const W = O.angle * Math.PI / 180;
        const Q = D ? O.layout.width : 84;
        const oe = D ? O.layout.height : 22;
        for (const xe of [O.left, O.left + Q]) {
          for (const ht of [O.top, O.top + oe]) {
            u.push({
              x: O.x + (xe - O.x) * Math.cos(W) - (ht - O.y) * Math.sin(W),
              y: O.y + (xe - O.x) * Math.sin(W) + (ht - O.y) * Math.cos(W)
            });
          }
        }
      }
      if (n.tool === "rotated-rectangle") {
        u.push(...(this.rotatedRectangleGeometry(n)?.corners ?? []));
      }
      const U = Math.min(...u.map(W => W.x));
      const G = Math.max(...u.map(W => W.x));
      const B = Math.min(...u.map(W => W.y));
      const F = Math.max(...u.map(W => W.y));
      const N = (U + G - R) / 2;
      const z = Si(n.tool) ? (n.fontSize ?? y5) + 20 : ji(n.tool) ? (n.fontSize ?? 14) + 20 : 18;
      const V = B - L - z;
      const K = F + z;
      this.selectionToolbarPosition = {
        x: N,
        y: V >= 8 ? V : K
      };
    }
    this.positionSelectionToolbar(e);
  }
  positionSelectionToolbar(e) {
    if (!this.selectionToolbarPosition || this.selectionToolbar.hidden) {
      return;
    }
    const n = $L(this.selectionToolbarPosition, e, this.selectionToolbarSize, 12);
    this.selectionToolbarPosition = n;
    if (this.selectionToolbar.style.left !== `${n.x}px`) {
      this.selectionToolbar.style.left = `${n.x}px`;
    }
    if (this.selectionToolbar.style.top !== `${n.y}px`) {
      this.selectionToolbar.style.top = `${n.y}px`;
    }
  }
  updateAxisMarkers(e) {
    const n = this.fibonacciSettingsPreview ?? (this.draft && (isRangeMeasureTool(this.draft.tool) || Fr(this.draft.tool) || ji(this.draft.tool) || Si(this.draft.tool) || di(this.draft.tool) || Aa(this.draft.tool)) ? this.draft : this.selectedDrawing());
    const i = n && !this.drawingVisibility.isHidden(n) && (!n.fibonacci || y7(n.fibonacci, this.getInterval())) ? n : null;
    if (this.drawingVisibility.manualHidden) {
      $n(this.axisMarkerLayer, "");
      return;
    }
    const a = this.drawings.filter(b => matchesDrawingContext(b, this.getSymbol(), this.getInterval(), this.drawingScope) && !this.drawingVisibility.isHidden(b)).filter(b => (Te(b.tool)?.kind === "horizontal" || b.tool === "anchored-vwap" || b.tool === "anchored-volume-profile") && b.showPriceLabel !== false);
    const s = [...a, ...(i && !a.some(b => b.id === i.id) ? [i] : [])].flatMap(b => {
      const S = Te(b.tool);
      if (b.tool === "anchored-volume-profile") {
        const E = this.volumeProfileForDrawing(b);
        const R = this.volumeAnchors(b)[0];
        const L = b === this.draft || this.dragState?.drawingId === b.id || this.volumeProfileTimers.has(b.id);
        const D = E?.total && E.options.showPoc && b.showPriceLabel !== false && !L ? [{
          point: {
            time: E.startTime,
            price: E.poc
          },
          showPrice: true,
          showTime: false,
          drawingId: b.id,
          markerColor: "#131722"
        }] : [];
        if (R && b.id === i?.id) {
          D.push({
            point: R,
            showPrice: false,
            showTime: true,
            drawingId: b.id,
            markerColor: "#2962ff"
          });
        }
        return D;
      }
      if (b.tool === "anchored-vwap") {
        const E = kL(this.getCandles(), b.points[0].time, b.vwap).at(-1);
        const R = this.volumeAnchors(b)[0];
        const L = E && b.showPriceLabel !== false ? [{
          point: E,
          showPrice: true,
          showTime: false,
          drawingId: b.id,
          markerColor: b.color ?? "#1e88e5"
        }] : [];
        if (R && b.id === i?.id) {
          L.push({
            point: R,
            showPrice: false,
            showTime: true,
            drawingId: b.id,
            markerColor: "#2962ff"
          });
        }
        return L;
      }
      if (!S) {
        return [];
      }
      if (wo(b.tool)) {
        const E = tc(b);
        const R = zs(b.position);
        return E.map((L, D) => ({
          point: L,
          showPrice: D !== 1 && b.showPriceLabel !== false,
          showTime: false,
          drawingId: b.id,
          markerColor: D === 2 ? R.profitColor : D === 3 ? R.lossColor : "#808080"
        })).concat(E.slice(0, 2).map(L => ({
          point: L,
          showPrice: false,
          showTime: true,
          drawingId: b.id,
          markerColor: "#2962ff"
        })));
      }
      const M = b.tool === "fixed-range-volume" ? b === this.draft || this.dragState?.drawingId === b.id ? b.points : this.volumeAnchors(b) : di(b.tool) ? dM(b.tool, b.points) : b.tool === "fib-wedge" || b.tool === "sector" ? b.points.map((E, R) => {
        const L = this.drawingPointToScreen(b, R, e);
        if (L) {
          return this.screenToDrawingPoint(L, false) ?? E;
        } else {
          return E;
        }
      }) : b.tool === "regression-trend" ? xm(this.getCandles(), b.points, b.regression)?.anchors ?? [] : (Cs(b.tool) || ji(b.tool) || Si(b.tool)) && b === this.draft ? b.points.slice(0, this.draftConfirmedPointCount) : b.points;
      const T = S.kind === "horizontal" ? pbe(S, b.points) : b.tool === "sector" ? M.map(E => ({
        point: E,
        showPrice: true,
        showTime: true
      })) : sK(S, M);
      const I = b.id === i?.id;
      const P = isRangeMeasureTool(b.tool) || Fr(b.tool) || Aa(b.tool) || di(b.tool) || Cs(b.tool) || Il(b.tool) || ji(b.tool) || Si(b.tool) ? "#2962ff" : b.tool === "info-line" || b.tool === "trend-angle" || b.tool === "regression-trend" ? b.color ?? xi(b.tool).color : I ? _y : b.color ?? xi(b.tool).color;
      return T.map(E => ({
        ...E,
        showPrice: E.showPrice && b.showPriceLabel !== false,
        drawingId: b.id,
        markerColor: P
      }));
    }).map(b => ({
      ...b,
      screen: this.pointToScreen(b.point)
    })).filter(b => !!b.screen);
    const c = this.drawingScope === "main" ? Math.max(this.getChart()?.priceScale("right", this.paneIndex).width() || 0, 64) : 0;
    const d = s.filter((b, S, M) => b.showPrice && b.screen.y >= 0 && b.screen.y <= e.height && !M.slice(0, S).some(T => T.showPrice && T.point.price === b.point.price && Math.abs(T.screen.y - b.screen.y) < 1));
    const u = s.filter((b, S, M) => b.showTime && b.screen.x >= 0 && b.screen.x <= e.width && !M.slice(0, S).some(T => T.showTime && T.point.time === b.point.time && Math.abs(T.screen.x - b.screen.x) < 1));
    const h = new Map();
    if (i && ji(i.tool)) {
      const b = [...d].sort((I, P) => I.screen.y - P.screen.y);
      const S = Math.min(24, e.height / Math.max(b.length, 1));
      let M = -S / 2;
      for (const I of b) {
        M = Math.max(I.screen.y, M + S);
        h.set(I, M);
      }
      let T = e.height + S / 2;
      for (const I of b.reverse()) {
        T = Math.min(h.get(I), T - S);
        h.set(I, T);
      }
    }
    const p = c > 0 ? d.map(b => {
      const S = h.get(b) ?? Math.min(Math.max(b.screen.y, 12), Math.max(12, e.height - 12));
      return `<div class="trading-drawing-axis-marker price" data-drawing-axis-price style="--trading-drawing-axis-marker:${b.markerColor};--trading-drawing-axis-marker-text:${b.markerColor === _y ? "var(--interaction-on-accent)" : "#fff"};left:${e.width}px;top:${S}px;width:${c}px">${Ue(eq(b.point.price))}</div>`;
    }).join("") : "";
    const f = 70;
    const m = Math.min(f + 4, e.width / 2);
    const g = Math.max(m, e.width - f - 4);
    const _ = u.map(b => {
      const S = Math.min(Math.max(b.screen.x, m), g);
      return `<time class="trading-drawing-axis-marker time" data-drawing-axis-time style="--trading-drawing-axis-marker:${b.markerColor};--trading-drawing-axis-marker-text:${b.markerColor === _y ? "var(--interaction-on-accent)" : "#fff"};left:${S}px">${Ue(fbe(b.point.time, this.timeOffsetSeconds))}</time>`;
    }).join("");
    let y = "";
    if ((i?.tool === "info-line" || i?.tool === "trend-angle") && c > 0) {
      const b = i.points.map(S => this.pointToScreen(S)).filter(S => S !== null);
      if (b.length === 2) {
        const S = Math.max(0, Math.min(b[0].y, b[1].y));
        const M = Math.min(e.height, Math.max(b[0].y, b[1].y));
        const T = i.color ?? xi(i.tool).color;
        const I = i.tool === "trend-angle" ? "trading-trend-angle-axis-range" : "trading-info-line-axis-range";
        if (M > S) {
          y = `<div class="${I}" style="left:${e.width}px;top:${S}px;width:${c}px;height:${M - S}px;background:${T}"></div>`;
        }
      }
    }
    let w = "";
    if (i && (isRangeMeasureTool(i.tool) || i.tool === "fixed-range-volume" || di(i.tool) || ji(i.tool) || Il(i.tool) || Si(i.tool) || Aa(i.tool))) {
      const b = (wo(i.tool) ? tc(i).map(S => this.pointToScreen(S)) : i.points.map((S, M) => this.drawingPointToScreen(i, M, e))).filter(S => S !== null);
      if (b.length > 1) {
        const S = Math.max(0, Math.min(...b.map(P => P.y)));
        const M = Math.min(e.height, Math.max(...b.map(P => P.y)));
        const T = Math.max(0, Math.min(...b.map(P => P.x)));
        const I = Math.min(e.width, Math.max(...b.map(P => P.x)));
        if (c && M > S) {
          w += `<div class="trading-harmonic-axis-range" style="left:${e.width}px;top:${S}px;width:${c}px;height:${M - S}px"></div>`;
        }
        if (I > T) {
          w += `<div class="trading-harmonic-axis-range" data-pattern-time-range style="left:${T}px;bottom:0;width:${I - T}px;height:28px"></div>`;
        }
      }
    }
    $n(this.axisMarkerLayer, y + w + p + _);
  }
  visibleCandleObstacles(e) {
    const n = this.getCandles();
    const i = this.getChart()?.timeScale();
    const r = i?.coordinateToLogical(-12);
    const a = i?.coordinateToLogical(e.width + 12);
    const o = r != null && Number.isFinite(r) ? Math.max(0, Math.floor(r)) : 0;
    const s = a != null && Number.isFinite(a) ? Math.max(o, Math.min(n.length, Math.ceil(a) + 1)) : n.length;
    const c = n.slice(o, s).map(f => {
      const m = this.pointToScreen({
        time: f.time,
        price: f.high
      });
      const g = this.pointToScreen({
        time: f.time,
        price: f.low
      });
      if (!m || !g) {
        return null;
      }
      const _ = (m.x + g.x) / 2;
      if (_ < -12 || _ > e.width + 12) {
        return null;
      } else {
        return {
          x: _,
          top: Math.min(m.y, g.y),
          bottom: Math.max(m.y, g.y)
        };
      }
    }).filter(f => !!f);
    const d = c.map(f => f.x).sort((f, m) => f - m);
    const u = d.slice(1).map((f, m) => f - d[m]).filter(f => f > 0.5 && Number.isFinite(f)).sort((f, m) => f - m);
    const h = u.length ? u[Math.floor(u.length / 2)] : 8;
    const p = Math.max(3, Math.min(10, h * 0.46 + 2));
    return c.map(f => {
      const m = Math.max(0, f.x - p);
      const g = Math.min(e.width, f.x + p);
      const _ = Math.max(0, f.top - 3);
      const y = Math.min(e.height, f.bottom + 3);
      return {
        x: m,
        y: _,
        width: Math.max(1, g - m),
        height: Math.max(1, y - _)
      };
    }).filter(f => f.y < e.height && f.y + f.height > 0);
  }
  visiblePriceActionDrawingObstacles(e, n) {
    const i = [];
    const r = (o, s, c, d) => {
      const u = Math.max(0, o);
      const h = Math.max(0, s);
      const p = Math.min(n.width, o + c);
      const f = Math.min(n.height, s + d);
      if (!(p <= u) && !(f <= h)) {
        i.push({
          x: u,
          y: h,
          width: p - u,
          height: f - h
        });
      }
    };
    const a = (o, s, c = 4) => {
      const d = s.x - o.x;
      const u = s.y - o.y;
      const h = Math.hypot(d, u);
      if (Math.abs(d) <= 2 || Math.abs(u) <= 2) {
        r(Math.min(o.x, s.x) - c, Math.min(o.y, s.y) - c, Math.abs(d) + c * 2, Math.abs(u) + c * 2);
        return;
      }
      const p = Math.max(1, Math.ceil(h / 24));
      for (let f = 0; f <= p; f += 1) {
        const m = f / p;
        r(o.x + d * m - c, o.y + u * m - c, c * 2, c * 2);
      }
    };
    for (const o of e) {
      if (o.strategyId !== "price-action" || Zy(o)) {
        continue;
      }
      const s = o.points.map(u => this.pointToScreen(u)).filter(u => !!u);
      if (!s.length) {
        continue;
      }
      const c = s[0];
      const d = s.at(-1) ?? c;
      if (o.tool === "text" || o.tool === "anchored-text") {
        const u = o.fontSize ?? ks;
        const h = jl(o.text ?? "", u);
        r(c.x - h.width / 2, c.y - u, h.width, h.height);
      } else if (o.tool === "circle") {
        const u = Ik(c, d);
        r(u.cx - u.radius, u.cy - u.radius, u.radius * 2, u.radius * 2);
      } else if (o.tool === "ellipse") {
        r(Math.min(c.x, d.x), Math.min(c.y, d.y), Math.abs(d.x - c.x), Math.abs(d.y - c.y));
      } else if (o.tool === "rectangle") {
        const u = Math.min(c.x, d.x);
        const h = Math.max(c.x, d.x);
        const p = Math.min(c.y, d.y);
        const f = Math.max(c.y, d.y);
        a({
          x: u,
          y: p
        }, {
          x: h,
          y: p
        });
        a({
          x: h,
          y: p
        }, {
          x: h,
          y: f
        });
        a({
          x: h,
          y: f
        }, {
          x: u,
          y: f
        });
        a({
          x: u,
          y: f
        }, {
          x: u,
          y: p
        });
      } else if (o.tool === "path") {
        for (let u = 1; u < s.length; u += 1) {
          a(s[u - 1], s[u]);
        }
      } else if (["arrow-up", "arrow-down"].includes(o.tool)) {
        r(c.x - 10, c.y - 10, 20, 20);
      }
    }
    return i;
  }
  visibleOrderFlowBoxObstacles(e, n) {
    return e.flatMap(i => {
      if (!String(i.colorToken || "").startsWith("order-flow-") || i.tool !== "rectangle" || i.points.length < 2) {
        return [];
      }
      const r = this.pointToScreen(i.points[0]);
      const a = this.pointToScreen(i.points[1]);
      if (!r || !a) {
        return [];
      }
      const o = Math.max(0, Math.min(r.x, a.x));
      const s = Math.min(n.width, Math.max(r.x, a.x));
      const c = Math.max(0, Math.min(r.y, a.y));
      const d = Math.min(n.height, Math.max(r.y, a.y));
      if (s <= o || d <= c) {
        return [];
      } else {
        return [{
          x: o,
          y: c,
          width: s - o,
          height: d - c
        }];
      }
    });
  }
  visibleGannTheoryBoxObstacles(e, n) {
    return e.flatMap(i => {
      if (!ube(i) || i.points.length < 2) {
        return [];
      }
      const r = this.pointToScreen(i.points[0]);
      const a = this.pointToScreen(i.points.at(-1) ?? i.points[0]);
      if (!r || !a) {
        return [];
      }
      const o = Math.max(0, Math.min(r.x, a.x));
      const s = Math.min(n.width, Math.max(r.x, a.x));
      const c = Math.max(0, Math.min(r.y, a.y));
      const d = Math.min(n.height, Math.max(r.y, a.y));
      if (s <= o || d <= c) {
        return [];
      } else {
        return [{
          x: o,
          y: c,
          width: s - o,
          height: d - c
        }];
      }
    });
  }
  redraw() {
    if (!this.destroyed) {
      this.volumeCalculations.clear();
      this.volumeHistory?.useContext(`${this.getSymbol()}|${this.getInterval()}`);
      if (!this.selectedDrawing()) {
        this.clearDrawingHandlesHideTimer();
        this.overlay.classList.remove("drawing-handles-idle");
      }
      this.projectionTimes = new Map();
      try {
        this.cancelDragRedraw();
        this.flushPointerMoves();
        const e = this.plotBounds();
        const n = `0 0 ${e.width} ${e.height}`;
        this.positionHorizontalLineTextEdit(e);
        if (this.overlay.getAttribute("viewBox") !== n) {
          this.overlay.setAttribute("viewBox", n);
        }
        if (this.overlay.getAttribute("width") !== String(e.width)) {
          this.overlay.setAttribute("width", String(e.width));
        }
        if (this.overlay.getAttribute("height") !== String(e.height)) {
          this.overlay.setAttribute("height", String(e.height));
        }
        const i = this.getCandleSeries();
        const r = T => ui(i?.priceToCoordinate(T));
        const a = this.getSymbol();
        const o = this.getInterval();
        const s = !this.drawingsHidden && this.drawingScope === "main" && !this.drawingVisibility.strategyHidden ? this.strategyDrawings.filter(T => $l(T, a, o)) : [];
        const c = Lve(s);
        const d = [...this.orderLines, ...c.lines];
        let u = null;
        const h = () => u ??= this.drawingScope === "main" ? this.visibleCandleObstacles(e) : [];
        $n(this.orderLineContent, i && this.drawingScope === "main" && d.length ? Mve(d, this.getSymbol(), e, r, h()) : "");
        $n(this.orderPositionCardLayer, i && this.drawingScope === "main" && d.length ? Ive(d, this.getSymbol(), e, r, h()) : "");
        Ave(this.orderLineContent, this.orderPositionCardLayer, e);
        this.setOpenOrderPositionCard(this.openOrderPositionCardId);
        if (this.drawingsHidden) {
          this.manualLayer.render([]);
          $n(this.strategyContent, "");
          $n(this.strategyTextHitContent, "");
          this.updateStrategyTextSizeToolbar(e);
          this.updateSelectionToolbar(e);
          this.updateAxisMarkers(e);
          this.updateToolbarState();
          return;
        }
        const p = this.drawings.filter(T => matchesDrawingContext(T, a, o, this.drawingScope) && !this.drawingVisibility.manualHidden && !this.drawingVisibility.isHidden(T));
        if (!this.drawingVisibility.manualHidden && this.draft && matchesDrawingContext(this.draft, a, o, this.drawingScope)) {
          p.push(this.draft);
        }
        this.manualLayer.render(p.map(T => {
          const I = () => this.renderDrawing(T, e, T === this.draft);
          if (T.tool === "trend-line" && T.points.length === 2 && T !== this.draft && T.id !== this.selectedDrawingId && T.source !== "strategy" && !this.userDrawingEnabled && !T.text?.trim()) {
            const P = this.pointToScreen(T.points[0]);
            const E = this.pointToScreen(T.points[1]);
            const R = P && E && Xi(P, E, e, "segment");
            if (R) {
              return {
                id: T.id,
                render: I,
                segment: {
                  key: JSON.stringify([T.color, T.lineWidth, T.lineStyle, T.locked, T.source, T.text, km()]),
                  x1: R[0].x,
                  y1: R[0].y,
                  x2: R[1].x,
                  y2: R[1].y
                }
              };
            }
          }
          return {
            id: T.id,
            render: I
          };
        }));
        const f = s.filter(T => !c.drawingIds.has(T.id)).map(T => qbe(T));
        const m = f.flatMap(T => {
          if (!Zy(T) || !T.points[0]) {
            return [];
          }
          const I = this.pointToScreen(T.points[0]);
          if (!I || !Z7(I, e)) {
            return [];
          } else {
            return [{
              id: T.id,
              anchor: I,
              text: T.text ?? "",
              fontSize: T.fontSize ?? ks,
              avoidBoxInteriors: true,
              maxLeaderDistance: 180
            }];
          }
        });
        const g = f.flatMap(T => {
          if (T.tool !== "note" || !T.points[0]) {
            return [];
          }
          const I = this.pointToScreen(T.points[0]);
          if (!I || !Z7(I, e)) {
            return [];
          }
          const P = String(T.colorToken || "").startsWith("order-flow-");
          const E = T.strategyId === "gann-theory";
          return [{
            id: T.id,
            anchor: I,
            text: T.text ?? "",
            fontSize: T.fontSize ?? ks,
            avoidBoxInteriors: P || E,
            maxLeaderDistance: ["order-flow-buy", "order-flow-sell", "order-flow-poc"].includes(String(T.colorToken || "")) ? 220 : E ? 360 : undefined
          }];
        });
        const _ = this.visibleOrderFlowBoxObstacles(f, e);
        const y = this.visiblePriceActionDrawingObstacles(f, e);
        const w = this.visibleGannTheoryBoxObstacles(f, e);
        const b = [...m, ...g];
        const S = new Map((b.length ? Obe(b, e, h(), [..._, ...y, ...w]) : []).map(T => [T.id, T.geometry]));
        const M = [...f].sort((T, I) => Q7(T) - Q7(I));
        $n(this.strategyContent, M.map(T => {
          const I = S.get(T.id);
          if (T.tool === "note" && !I) {
            return "";
          } else {
            return this.renderDrawing(T, e, false, false, I);
          }
        }).map(T => `<g data-i18n-skip>${T}</g>`).join(""));
        $n(this.strategyTextHitContent, M.map(T => {
          const I = S.get(T.id);
          if (T.tool === "note" && !I) {
            return "";
          } else {
            return this.renderStrategyTextSizeHitTarget(T, e, I);
          }
        }).join(""));
        this.updateStrategyTextSizeToolbar(e);
        this.updateToolbarState();
        this.updateSelectionToolbar(e);
        this.updateAxisMarkers(e);
      } finally {
        this.projectionTimes = null;
        this.hoverText?.refresh();
      }
    }
  }
  renderDrawing(e, n, i, r = true, a) {
    if (this.fibonacciSettingsPreview?.id === e.id) {
      e = this.fibonacciSettingsPreview;
    }
    if ((e.tool === "fib-retracement" || Il(e.tool)) && e.fibonacci && !y7(e.fibonacci, this.getInterval())) {
      return "";
    }
    const o = Te(e.tool);
    if (!o || EL(e) && vbe(this.getCandles(), e.points)) {
      return "";
    }
    this.ensureAnchoredViewportAnchor(e);
    this.ensureArrowMarkerEndpoints(e);
    if ((Rl(e) || Nl(e) || Ur(e)) && e.points.length === 1) {
      const W = this.pointToScreen(e.points[0]);
      const Q = W && this.screenToDrawingPoint(Ur(e) ? {
        x: W.x + Math.min(540, Math.max(180, n.width - W.x - 8)),
        y: W.y + 144
      } : {
        x: W.x + 60,
        y: W.y - 40
      }, false);
      if (Q) {
        e.points.push(Q);
      }
    }
    if (Ur(e)) {
      return this.renderAnnotationTable(e, n, i, r);
    }
    if (e.tool === "image" && e.source !== "strategy") {
      return this.renderImageDrawing(e, n, r);
    }
    if (isRangeMeasureTool(e.tool) && e.points.length) {
      const W = e.points.map(yi => this.pointToScreen(yi)).filter(yi => yi !== null);
      const Q = e.points[0];
      const oe = e.points.at(-1);
      const xe = this.getCandles();
      const ht = Wn(xe, Q.time);
      const ri = Wn(xe, oe.time);
      const Hi = this.getCandleSeries()?.options?.().priceFormat;
      const _s = describeCandleWindow({
        start: Q,
        end: oe,
        candles: xe,
        bars: ht === null || ri === null ? null : ri - ht,
        precision: Hi?.precision ?? 2,
        minMove: Hi?.minMove ?? 0.01
      });
      const Br = r && e.id === this.selectedDrawingId;
      const mh = renderCandleTooltip(e, W, n, _s, Br, i && r);
      return this.renderDrawingFrame(e, W, n, i, r, mh.body, r && !i ? mh.hit : "", mh.handles);
    }
    if (Fr(e.tool) && e.points.length) {
      const W = r && e.id === this.selectedDrawingId;
      const Q = i || this.dragState?.drawingId === e.id || this.volumeProfileTimers.has(e.id);
      const oe = e.tool === "anchored-vwap" ? Gj(e, this.getCandles(), xe => this.pointToScreen(xe), r && (W || i), n) : jj(e, this.getVolumeCandles(), xe => this.pointToScreen(xe), r && (W || i), Q, n, this.volumeProfileForDrawing(e));
      return this.renderDrawingFrame(e, e.points.map(xe => this.pointToScreen(xe)).filter(xe => !!xe), n, i, r, oe.body, r && !i ? oe.hit : "", oe.handles);
    }
    if (Aa(e.tool)) {
      if (!i && wo(e.tool) && e.points.length < 4) {
        e.points = tc(e);
      }
      if (!i && e.tool === "bars-pattern" && !e.barsPattern) {
        const oe = b7(e, this.getCandles());
        if (oe) {
          Object.assign(e, oe);
        }
      }
      const W = r && e.id === this.selectedDrawingId;
      const Q = z_e(e.tool) ? K_e(e, oe => this.pointToScreen(oe), this.getCandles(), n, W, i, i ? this.draftConfirmedPointCount : e.points.length) : wo(e.tool) ? F_e(e, oe => this.pointToScreen(oe), this.getCandles(), n, W, i, translateWithEnglishFallback) : U_e(e, e.points.map(oe => this.pointToScreen(oe)).filter(oe => !!oe), this.getCandles(), n, W, i, this.timeOffsetSeconds, translateWithEnglishFallback);
      return this.renderDrawingFrame(e, e.points.map(oe => this.pointToScreen(oe)).filter(oe => !!oe), n, i, r, Q.body, r && !i ? Q.hit : "", Q.handles);
    }
    if (!i && li(e.tool) && e.points.length === 2) {
      e.points.push({
        ...e.points[1]
      });
    }
    const s = e.points.map((W, Q) => ({
      index: Q,
      point: this.drawingPointToScreen(e, Q, n)
    })).filter(W => !!W.point);
    const c = s.map(W => W.point);
    if (!c.length) {
      return "";
    }
    const d = c[0];
    const u = (e.tool === "parallel-channel" || e.tool === "rotated-rectangle" || li(e.tool) ? c[1] : c[c.length - 1]) ?? d;
    const h = e.source === "strategy" ? undefined : xi(e.tool);
    const p = e.color ?? Tbe(e.colorToken) ?? h?.color ?? (o.kind === "text" ? km() ? G7 : V7 : km() ? W7 : H7);
    const f = (i ? 0.72 : 1) * (h?.opacity ?? 1);
    const m = u.x - d.x;
    const g = u.y - d.y;
    const _ = r && e.id === this.selectedDrawingId;
    const y = Il(e.tool) && (i || !$0(e.tool) || c.length >= 3) ? z7(e, c, n, W => ui(this.getCandleSeries()?.priceToCoordinate(W)), W => ui(this.getCandleSeries()?.coordinateToPrice(W)), W => Qy(W, true), Xi, this.drawingBarSpan(e)) : null;
    const w = e.tool === "fib-retracement" && e.source !== "strategy" ? I_e(e, d, u, n, W => ui(this.getCandleSeries()?.priceToCoordinate(W)), W => Qy(W, true), f) : null;
    const b = {
      opacity: f,
      width: e.lineWidth ?? h?.lineWidth,
      style: e.lineStyle ?? h?.lineStyle,
      manualDefaults: h,
      customColor: !!e.color,
      customWidth: e.lineWidth !== undefined,
      customStyle: e.lineStyle !== undefined
    };
    const S = Xi(d, u, n, "segment") ?? [d, u];
    const M = Xi(d, u, n, "ray") ?? [d, u];
    const T = Xi(d, u, n, "extended") ?? [d, u];
    if (li(e.tool) && c.length >= 3) {
      const W = this.drawingPointToScreen(e, 3, n);
      if (W) {
        s.push({
          index: 3,
          point: W
        });
        c.push(W);
      }
    }
    if (e.tool === "gann-box" && c.length >= 2) {
      for (const W of [2, 3]) {
        const Q = this.drawingPointToScreen(e, W, n);
        if (Q) {
          s.push({
            index: W,
            point: Q
          });
        }
      }
    }
    const I = o.kind === "fib" || Cs(e.tool) || e.tool === "parallel-channel" || li(e.tool) ? s.filter(({
      point: W
    }, Q, oe) => !oe.slice(0, Q).some(xe => Math.hypot(xe.point.x - W.x, xe.point.y - W.y) < 1)) : Q2(o) === "single-click" ? s.slice(0, 1) : Gr(e.tool) ? g$(e) ? s.slice(0, -1) : s : s.slice(0, 12);
    const P = e.tool === "info-line" || e.tool === "trend-angle" || e.tool === "regression-trend";
    const E = e.tool !== "brush" && e.tool !== "highlighter" && e.tool !== "price-label" && !j2(e);
    let R = r && (i || _) && E ? o.kind === "fib" ? I.map(({
      point: W,
      index: Q
    }) => `<circle class="trading-drawing-handle fibonacci" data-drawing-handle-index="${Q}" data-fibonacci-endpoint="${Q === 0 ? "100" : "0"}" cx="${W.x}" cy="${W.y}" r="${h ? K7 : obe}" fill="var(--trading-market-panel)" stroke="${h ? _y : e.color ?? "var(--trading-fibonacci-handle-stroke)"}" stroke-width="${h ? 1.5 : 2}" vector-effect="non-scaling-stroke" />`).join("") : I.map(({
      point: W,
      index: Q
    }) => `<circle class="trading-drawing-handle" data-drawing-handle-index="${Q}" ${P ? `data-${e.tool}-handle style="stroke:${p}"` : ""} cx="${W.x}" cy="${W.y}" r="${P ? 6 : K7}" fill="var(--trading-market-panel)" stroke="${h ? _y : p}" stroke-width="${h && !P ? 1.5 : 2}" vector-effect="non-scaling-stroke" />`).join("") : "";
    if ((Rl(e) || qr(e)) && r && (i || _)) {
      R = I.map(({
        point: W,
        index: Q
      }) => `<circle class="trading-drawing-handle" data-drawing-handle-index="${Q}" data-note-handle cx="${W.x}" cy="${W.y}" r="6" fill="var(--trading-note-background)" style="stroke:#2962ff" stroke-width="1.5" vector-effect="non-scaling-stroke"/>`).join("");
    }
    if ((Nl(e) || xo(e)) && r && (i || _)) {
      R = `<circle class="trading-drawing-handle" data-drawing-handle-index="0" data-note-handle cx="${d.x}" cy="${d.y}" r="6" fill="var(--trading-note-background)" style="stroke:#2962ff" stroke-width="1.5" vector-effect="non-scaling-stroke"/>`;
    }
    if (Md(e) && r && (i || _)) {
      R = `<rect class="trading-drawing-handle" data-drawing-handle-index="0" data-note-handle x="${d.x - 6}" y="${d.y - 6}" width="12" height="12" rx="3" fill="var(--trading-note-background)" style="stroke:#2962ff" stroke-width="1.5"/>`;
    }
    if (Cs(e.tool) && r && (i || _)) {
      R = I.filter(({
        index: W
      }) => !i || W < this.draftConfirmedPointCount).map(({
        point: W,
        index: Q
      }) => `<circle class="trading-drawing-handle" data-drawing-handle-index="${Q}" data-pitchfork-handle cx="${W.x}" cy="${W.y}" r="6" fill="var(--trading-market-panel)" style="stroke:#2962ff" stroke-width="1.5" vector-effect="non-scaling-stroke"/>`).join("");
    }
    if (y && r && (i || _)) {
      R = I.filter(({
        index: W
      }) => !i || W < this.draftConfirmedPointCount || e.tool === "fib-time-zone" || e.tool === "gann-box").map(({
        point: W,
        index: Q
      }) => `<circle class="trading-drawing-handle" data-drawing-handle-index="${Q}" data-fibonacci-projection-handle="${Q}" cx="${W.x}" cy="${W.y}" r="6" fill="var(--trading-market-panel)" style="stroke:#2962ff" stroke-width="1.5" vector-effect="non-scaling-stroke"/>`).join("");
    }
    if (ji(e.tool) && r && (i || _)) {
      R = I.filter(({
        index: W
      }) => !i || W < this.draftConfirmedPointCount).map(({
        point: W,
        index: Q
      }) => `<circle class="trading-drawing-handle" data-drawing-handle-index="${Q}" data-harmonic-handle cx="${W.x}" cy="${W.y}" r="6" fill="var(--trading-market-panel)" style="stroke:${Sye}" stroke-width="1.5" vector-effect="non-scaling-stroke"/>`).join("");
    }
    if (Si(e.tool) && e.source !== "strategy" && r && (i || _)) {
      R = I.filter(({
        index: W
      }) => !i || W < this.draftConfirmedPointCount).map(({
        point: W,
        index: Q
      }) => `<circle class="trading-drawing-handle" data-drawing-handle-index="${Q}" data-elliott-handle cx="${W.x}" cy="${W.y}" r="6" fill="var(--trading-market-panel)" style="stroke:${Aye}" stroke-width="1.5" vector-effect="non-scaling-stroke"/>`).join("");
    }
    if (di(e.tool) && r && (i || _)) {
      R = I.filter(({
        index: W
      }) => !i || e.tool === "cyclic-lines" || W < this.draftConfirmedPointCount).map(({
        point: W,
        index: Q
      }) => `<circle class="trading-drawing-handle" data-drawing-handle-index="${Q}" data-cycle-handle cx="${W.x}" cy="${W.y}" r="6" fill="var(--trading-market-panel)" style="stroke:#2962ff" stroke-width="1.5" vector-effect="non-scaling-stroke"/>`).join("");
    }
    if (e.tool === "rotated-rectangle" && r && (i || _)) {
      R = (i && this.draftConfirmedPointCount < 2 ? [d, u] : _p(d, u, c[2]).handles).map((Q, oe) => `<circle class="trading-drawing-handle" data-drawing-handle-index="${oe}" data-rotated-rectangle-handle cx="${Q.x}" cy="${Q.y}" r="6" fill="var(--trading-market-panel)" style="stroke:#2962ff" stroke-width="1.5" vector-effect="non-scaling-stroke"/>`).join("");
    }
    let L = "";
    const D = Hj(e, c, n, i || _);
    const O = D ? null : Yve({
      drawing: e,
      points: c,
      bounds: n,
      color: p,
      candles: this.getCandles(),
      project: W => this.pointToScreen(W)
    });
    const U = Xve(e, d, p);
    const G = e.tool === "regression-trend" && !i ? xm(this.getCandles(), e.points, e.regression) : null;
    const B = G ? Rye(G, e, W => this.pointToScreen(W), n.width) : null;
    const F = Cs(e.tool) && (i || c.length >= 3) ? B7(e.tool, c, n, e, Xi) : null;
    const N = ji(e.tool) ? Mye(e, c, i ? this.draftConfirmedPointCount : e.points.length, n, translateWithEnglishFallback) : null;
    const z = Si(e.tool) && e.source !== "strategy" ? Eye(e, c, {
      draft: i,
      selected: _,
      confirmedPointCount: i ? this.draftConfirmedPointCount : e.points.length
    }) : null;
    if (B && r && _ && G?.options.showUpper) {
      R += B.upper.map((W, Q) => `<circle class="trading-drawing-handle" data-drawing-handle-index="${e.points[0].time <= e.points[1].time ? Q : 1 - Q}" cx="${W.x}" cy="${W.y}" r="3.5" fill="var(--trading-market-panel)" style="stroke:${p}" stroke-width="1.5"/>`).join("");
    }
    if (e.tool === "regression-trend") {
      L = i ? qe(d, u, "#787b86", {
        width: 1,
        opacity: 1,
        style: "solid"
      }) : B?.body ?? "";
    } else if (D) {
      L = D.body;
    } else if (y) {
      L = y.body;
    } else if (F) {
      L = F.body;
    } else if (N) {
      L = N.body;
    } else if (z) {
      L = z.body;
    } else if (O) {
      L = `<g opacity="${f}">${O.body}</g>`;
    } else if (U !== null) {
      L = U;
    } else if (o.kind === "line") {
      L = qe(S[0], S[1], p, b);
    } else if (o.kind === "ray") {
      L = qe(M[0], M[1], p, b);
    } else if (o.kind === "extended") {
      L = qe(T[0], T[1], p, b);
    } else if (o.kind === "horizontal") {
      L = qe({
        x: 0,
        y: d.y
      }, {
        x: n.width,
        y: d.y
      }, p, b);
    } else if (o.kind === "horizontal-ray") {
      L = qe(d, {
        x: n.width,
        y: d.y
      }, p, b);
    } else if (o.kind === "vertical") {
      L = qe({
        x: d.x,
        y: 0
      }, {
        x: d.x,
        y: n.height
      }, p, b);
    } else if (o.kind === "cross") {
      L = qe({
        x: 0,
        y: d.y
      }, {
        x: n.width,
        y: d.y
      }, p, {
        ...b,
        dashed: true
      }) + qe({
        x: d.x,
        y: 0
      }, {
        x: d.x,
        y: n.height
      }, p, {
        ...b,
        dashed: true
      });
    } else if (o.kind === "arrow") {
      L = qe(S[0], S[1], p, {
        ...b,
        arrow: true
      });
    } else if (li(e.tool)) {
      L = c.length < 3 ? qe(d, u, p, b) : this.renderShapedChannel(e.tool === "flat-top-bottom" ? A5(d, u, c[2]) : Mk(d, u, c[2], c[3]), p, b);
    } else if (o.kind === "channel") {
      L = e.tool === "parallel-channel" && i && c.length < 3 ? qe(d, u, p, b) : this.renderChannel(d, u, p, b, e.tool === "parallel-channel" ? c[2] : undefined);
    } else if (o.kind === "pitchfork") {
      L = this.renderPitchfork(d, u, p, b);
    } else if (o.kind === "gann") {
      L = this.renderGann(d, u, p, b, e.tool);
    } else if (w) {
      L = w.body;
    } else if (o.kind === "fib") {
      L = this.renderFib(d, u, e.points[0]?.price ?? 0, e.points[e.points.length - 1]?.price ?? 0, n, p, !!e.color, b);
    } else if (o.kind === "fib-time") {
      L = this.renderTimeZones(d, u, p, n.height, b);
    } else if (o.kind === "fib-circle") {
      L = this.renderFibCircles(d, u, p, b, e.tool === "fib-spiral");
    } else if (o.kind === "freehand") {
      L = `<polyline points="${_r(c)}" fill="none" stroke="${p}" ${Ct(b, e.tool === "highlighter" ? 9 : 2.2)} stroke-linecap="round" stroke-linejoin="round" opacity="${h ? f : e.tool === "highlighter" ? 0.3 : f}" />`;
    } else if (o.kind === "rectangle") {
      L = `<rect x="${Math.min(d.x, u.x)}" y="${Math.min(d.y, u.y)}" width="${Math.abs(m)}" height="${Math.abs(g)}" fill="${p}" fill-opacity="${h?.fillOpacity ?? 0.08}" stroke="${p}" ${Ct(b, 1.6)} opacity="${f}" />${e.text && e.source === "strategy" ? Rbe(d, u, e.text, p, n, e.fontSize ?? Hd) : ""}`;
    } else if (o.kind === "rotated-rectangle") {
      L = i && this.draftConfirmedPointCount < 2 ? qe(d, u, p, {
        ...b,
        width: 1
      }) : this.renderRotatedRectangle(d, u, p, b, c[2]);
    } else if (o.kind === "ellipse") {
      if (o.id === "circle") {
        const W = Ik(d, u);
        L = `<circle cx="${W.cx}" cy="${W.cy}" r="${W.radius}" fill="${p}" fill-opacity="${h?.fillOpacity ?? 0.06}" stroke="${p}" ${Ct(b, 1.6)} opacity="${f}" />`;
      } else {
        const W = _be(d, u);
        L = `<ellipse${EL(e) ? " class=\"trading-price-action-candlestick-pattern-ellipse\"" : ""} cx="${W.cx}" cy="${W.cy}" rx="${W.rx}" ry="${W.ry}" fill="${p}" fill-opacity="${h?.fillOpacity ?? 0.06}" stroke="${p}" ${Ct(b, 1.6)} opacity="${f}" />`;
      }
    } else if (o.kind === "triangle") {
      const W = gK(d, c[1] ?? u, c[2]);
      L = `<polygon points="${_r(W)}" fill="${p}" fill-opacity="${h?.fillOpacity ?? 0.06}" stroke="${p}" ${Ct(b, 1.6)} opacity="${f}" />`;
    } else if (o.kind === "arc") {
      L = `<path d="M ${d.x} ${d.y} Q ${(d.x + u.x) / 2} ${Math.min(d.y, u.y) - Math.abs(m) / 3} ${u.x} ${u.y}" fill="${h ? p : "none"}" fill-opacity="${h?.fillOpacity ?? 0}" stroke="${p}" ${Ct(b, 1.8)} opacity="${f}" />`;
    } else if (o.kind === "curve") {
      L = this.renderCurve(d, u, p, b, e.tool === "double-curve");
    } else if (o.kind === "polyline") {
      if (Gr(e.tool)) {
        const W = g$(e);
        L = `<${W ? "polygon" : "polyline"} points="${_r(c)}" fill="${W ? p : "none"}" fill-opacity="${h?.fillOpacity ?? 0.06}" stroke="${p}" ${Ct(b, 1.8)} stroke-linejoin="round" opacity="${f}"${e.tool === "multi-point-path" ? " marker-end=\"url(#trading-drawing-arrow)\"" : ""} />`;
      } else {
        L = `<polyline points="${_r(OL(d, u, 5))}" fill="none" stroke="${p}" ${Ct(b, 1.8)} stroke-linejoin="round" opacity="${f}" />`;
      }
    } else if (o.kind === "text") {
      L = this.renderText(d, e.text ?? "", p, e, b, n, u, a);
    } else if (e.tool === "arrow-marker") {
      L = `<polygon class="trading-drawing-arrow-marker" points="${_r(_K(d, u))}" fill="${p}" stroke="${p}" ${Ct(b)} stroke-linejoin="round" opacity="${f}" />`;
    } else if ((e.tool === "arrow-up" || e.tool === "arrow-down") && e.source !== "strategy") {
      L = `<polygon class="trading-drawing-directional-arrow" points="${_r(vK(d, e.tool))}" fill="${p}" stroke="none" />`;
    } else if (o.kind === "marker") {
      L = this.renderMarker(d, o, p);
    } else if (o.kind === "pattern") {
      L = this.renderPattern(c, o, p, b);
    } else if (o.kind === "position") {
      L = this.renderPosition(d, u, e.tool === "long-position", p, !!e.color, b);
    } else if (o.kind === "range") {
      L = this.renderRange(d, u, o, p, b);
    } else if (o.kind === "projection") {
      L = this.renderProjection(d, u, o, p, b);
    } else if (e.tool === "info-line") {
      L = qe(S[0], S[1], p, b);
    } else if (e.tool === "trend-angle") {
      L = qe(S[0], S[1], p, b) + yye(d, u, p, f);
    } else if (o.kind === "measure") {
      L = this.renderMeasurement(e, d, u, p, b);
    }
    const V = e.tool === "info-line" && Xi(d, u, n, "segment") ? this.renderInfoLineCard(e, d, u, n, f) : "";
    const K = !r || i ? "" : e.tool === "regression-trend" ? B?.hit ?? "" : D ? D.hit : y ? y.hit : w ? w.hit : F ? F.hit : N ? N.hit : z ? z.hit : O ? O.hit : e.tool === "price-label" && e.source !== "strategy" ? (() => {
      const W = Kj(e, d);
      return `<rect class="trading-drawing-hit-target area" x="${W.x}" y="${W.y}" width="${W.width}" height="${W.height}"/>`;
    })() : e.tool === "flag" && e.source !== "strategy" ? `<rect class="trading-drawing-hit-target area" x="${d.x - 4}" y="${d.y - 34}" width="34" height="38"/>` : o.kind === "text" ? this.renderTextHitTargets(c, e, n) : this.renderDrawingHitTargets(o, c, n);
    return this.renderDrawingFrame(e, c, n, i, r, L, K, R, V, p);
  }
  renderDrawingFrame(e, n, i, r, a, o, s, c, d = "", u = e.color ?? xi(e.tool).color) {
    if (Fr(e.tool)) {
      n = this.drawingLabelPoints(e, i);
    }
    const h = a && e.id === this.selectedDrawingId;
    const p = a && !r && this.userDrawingEnabled && El(e.tool) && e.source !== "strategy" && !e.locked && !e.text?.trim();
    const f = p ? Tm({
      ...e,
      text: "＋ 添加文字",
      fontSize: 12,
      textAlign: "center",
      textVerticalAlign: "top"
    }, n, i, {
      width: 84,
      height: 22
    }) : null;
    const m = f && i.width >= 96 && f.y >= 0 && f.y <= i.height ? `<g class="trading-horizontal-line-add-text" data-horizontal-line-add-text="${Ue(e.id)}" role="button" tabindex="0" aria-label="添加文字" aria-haspopup="dialog" style="color:${u}" transform="translate(${f.x} ${f.y}) rotate(${f.angle})"><rect x="-42" y="-22.5" width="84" height="29.5" fill="transparent"/><text x="0" y="-11.5" dominant-baseline="central" text-anchor="middle" font-size="12" font-weight="400" fill="currentColor">＋ 添加文字</text></g>` : "";
    const g = p ? Tm({
      ...e,
      text: "＋ 添加文字",
      fontSize: 12,
      textAlign: "center",
      textVerticalAlign: "middle"
    }, n, i, {
      width: 84,
      height: 22
    }) : null;
    const _ = g && i.width >= 96 ? `<g class="trading-horizontal-line-add-text" data-horizontal-line-add-text="${Ue(e.id)}" data-drawing-text-position="center" role="button" tabindex="0" aria-label="添加文字" aria-haspopup="dialog" style="color:${u}" transform="translate(${g.x} ${g.y}) rotate(${g.angle})"><rect x="-42" y="-11" width="84" height="22" fill="transparent"/><text x="0" y="0" dominant-baseline="central" text-anchor="middle" font-size="12" font-weight="400" fill="currentColor">＋ 添加文字</text></g>` : "";
    const y = e.text?.trim() && e.tool !== "image" ? " data-i18n-skip" : "";
    const w = El(e.tool) && e.source !== "strategy" ? Tm(e, n, i) : null;
    const b = this.horizontalLineTextEdit?.drawing !== e ? $be(e, w, u, a && !r && this.userDrawingEnabled && !e.locked && Te(this.activeTool)?.kind === "cursor") : "";
    const S = `${this.labelMaskPrefix}-${Array.from(e.id, R => R.codePointAt(0).toString(16)).join("-")}`;
    const M = e.source !== "strategy" && dbe(e.tool);
    const T = w?.vertical === "middle" ? w : _ && g ? {
      ...g,
      layout: {
        ...g.layout,
        width: 84,
        height: 22
      }
    } : null;
    const I = T && M ? Pbe(S, T, i, !w) : "";
    const P = a && this.userDrawingEnabled && e.source !== "strategy" ? " class=\"trading-drawing-geometry\"" : "";
    const E = P || I ? `<g${P}${I ? ` mask="url(#${S})"` : ""}>${o}</g>` : o;
    return `<g data-drawing-id="${Ue(e.id)}" data-drawing-source="${e.source ?? "manual"}" data-selected="${h}" data-locked="${!!e.locked}"${M ? " data-hide-line-nodes=\"true\"" : ""}${y}>${I}${E}${s}${d}${b}${m}${_}${c}</g>`;
  }
  drawingLabelPoints(e, n) {
    if (e.tool === "anchored-vwap" && e.points.length) {
      const i = kL(this.getCandles(), e.points[0].time, e.vwap).map(r => this.pointToScreen(r)).filter(r => !!r);
      if (i.length) {
        return i;
      }
    }
    if (Al(e.tool)) {
      const i = this.volumeProfileForDrawing(e);
      if (i) {
        return [{
          time: i.startTime,
          price: i.high
        }, {
          time: i.endTime,
          price: i.low
        }].map(r => this.pointToScreen(r)).filter(r => !!r);
      }
    }
    return e.points.map((i, r) => this.drawingPointToScreen(e, r, n)).filter(i => !!i);
  }
  renderDrawingHitTargets(e, n, i) {
    const r = n[0];
    const a = n[n.length - 1] ?? r;
    const o = e.kind === "triangle" || e.id === "parallel-channel" || e.id === "rotated-rectangle" || li(e.id);
    const s = o ? n[1] ?? a : a;
    const c = o ? n[2] : undefined;
    if (!r) {
      return "";
    }
    if (e.id === "disjoint-channel") {
      return rq({
        type: "polygon",
        points: Mk(r, s, c, n[3])
      });
    }
    const d = Bbe(e, r, s, c);
    if (d) {
      return rq(d);
    }
    let u = [];
    if (e.kind === "line" || e.kind === "arrow") {
      const h = Xi(r, s, i, "segment");
      if (h) {
        u = [h];
      }
    } else if (e.kind === "ray") {
      const h = Xi(r, s, i, "ray");
      if (h) {
        u = [h];
      }
    } else if (e.kind === "extended") {
      const h = Xi(r, s, i, "extended");
      if (h) {
        u = [h];
      }
    } else if (e.kind === "horizontal") {
      u = [[{
        x: 0,
        y: r.y
      }, {
        x: i.width,
        y: r.y
      }]];
    } else if (e.kind === "horizontal-ray") {
      u = [[r, {
        x: i.width,
        y: r.y
      }]];
    } else if (e.kind === "vertical") {
      u = [[{
        x: r.x,
        y: 0
      }, {
        x: r.x,
        y: i.height
      }]];
    } else if (e.kind === "cross") {
      u = [[{
        x: 0,
        y: r.y
      }, {
        x: i.width,
        y: r.y
      }], [{
        x: r.x,
        y: 0
      }, {
        x: r.x,
        y: i.height
      }]];
    } else if (e.kind === "fib") {
      u = [[r, s], ...aK.map(h => {
        const p = s.y + (r.y - s.y) * h.ratio;
        return [{
          x: r.x,
          y: p
        }, {
          x: s.x,
          y: p
        }];
      })];
    } else if (Gr(e.id) && n.length > 1) {
      if (e.id === "multi-point-polyline" && n.length > 3 && r.x === a.x && r.y === a.y) {
        return `<polygon class="trading-drawing-hit-target area" points="${_r(n)}" />`;
      }
      u = n.slice(1).map((h, p) => [n[p], h]);
    } else if (e.freehand && n.length > 1) {
      u = n.slice(1).map((h, p) => [n[p], h]);
    } else if (e.kind === "pattern" && n.length > 1) {
      u = n.slice(1).map((h, p) => [n[p], h]);
    } else if (n.length > 1) {
      u = [[r, s]];
    }
    if (u.length) {
      return u.map(([h, p]) => `<line class="trading-drawing-hit-target" x1="${h.x}" y1="${h.y}" x2="${p.x}" y2="${p.y}" />`).join("");
    } else {
      return `<circle class="trading-drawing-hit-target point" cx="${r.x}" cy="${r.y}" r="12" />`;
    }
  }
  renderShapedChannel(e, n, i) {
    return `<polygon points="${_r(e)}" fill="${n}" fill-opacity="${i.manualDefaults?.fillOpacity ?? 0.2}" />${qe(e[0], e[1], n, i)}${qe(e[3], e[2], n, i)}`;
  }
  renderChannel(e, n, i, r, a) {
    const [,, o, s] = tg(e, n, a);
    if (Math.hypot(o.x - n.x, o.y - n.y) < 0.01) {
      return qe(e, n, i, r);
    } else {
      return `<polygon points="${_r([e, n, o, s])}" fill="${i}" fill-opacity="${r.manualDefaults?.fillOpacity ?? 0.055}" />${qe(e, n, i, r)}${qe(s, o, i, r)}${qe({
        x: (e.x + s.x) / 2,
        y: (e.y + s.y) / 2
      }, {
        x: (n.x + o.x) / 2,
        y: (n.y + o.y) / 2
      }, i, {
        ...r,
        opacity: r.manualDefaults ? r.opacity : r.opacity * 0.62,
        width: r.manualDefaults && !r.customWidth ? 1 : r.width,
        style: r.manualDefaults && !r.customStyle ? "dashed" : r.style,
        dashed: true
      })}`;
    }
  }
  renderPitchfork(e, n, i, r) {
    const a = pK(e, n, Math.max(24, Math.min(Math.hypot(n.x - e.x, n.y - e.y) * 0.24, 80)));
    return [-1, 0, 1].map(o => qe({
      x: e.x + a.x * o,
      y: e.y + a.y * o
    }, {
      x: n.x + a.x * o,
      y: n.y + a.y * o
    }, r.manualDefaults && !r.customColor && o !== 0 ? "#2962ff" : i, {
      ...r,
      opacity: r.manualDefaults || o === 0 ? r.opacity : r.opacity * 0.72,
      dashed: o !== 0
    })).join("") + qe({
      x: e.x - a.x,
      y: e.y - a.y
    }, {
      x: e.x + a.x,
      y: e.y + a.y
    }, i, r);
  }
  renderGann(e, n, i, r, a) {
    if (a.includes("fan") || a === "pitchfan" || a === "fib-wedge") {
      return [0, 0.25, 0.5, 0.75, 1].map(h => qe(e, {
        x: n.x,
        y: e.y + (n.y - e.y) * h
      }, i, {
        ...r,
        opacity: h === 0.5 ? r.opacity : r.opacity * 0.55
      })).join("");
    }
    const o = Math.min(e.x, n.x);
    const s = Math.min(e.y, n.y);
    const c = Math.abs(n.x - e.x);
    const d = Math.abs(n.y - e.y);
    const u = [0.25, 0.5, 0.75].map(h => qe({
      x: o,
      y: s + d * h
    }, {
      x: o + c,
      y: s + d * h
    }, i, {
      ...r,
      opacity: r.opacity * 0.42
    }) + qe({
      x: o + c * h,
      y: s
    }, {
      x: o + c * h,
      y: s + d
    }, i, {
      ...r,
      opacity: r.opacity * 0.42
    })).join("");
    return `<rect x="${o}" y="${s}" width="${c}" height="${d}" fill="${i}" fill-opacity="0.035" stroke="${i}" ${Ct(r, 1.5)} opacity="${r.opacity}" />${u}${qe(e, n, i, {
      ...r,
      opacity: r.opacity * 0.75
    })}`;
  }
  renderFib(e, n, i, r, a, o, s, c) {
    const d = Math.hypot(n.x - e.x, n.y - e.y) >= sbe;
    const u = lbe(i, r);
    const h = d ? u : u.filter(S => S.ratio === 1);
    const p = Math.min(e.x, n.x);
    const f = Math.max(e.x, n.x);
    const m = S => n.y + (e.y - n.y) * S;
    const g = Math.max(0, p);
    const _ = Math.min(a.width, f);
    const y = d && _ > g ? u.slice(0, -1).map((S, M) => {
      const T = m(S.ratio);
      const I = m(u[M + 1].ratio);
      const P = Math.max(0, Math.min(T, I));
      const E = Math.min(a.height, Math.max(T, I));
      if (E <= P) {
        return "";
      }
      const R = s ? o : S.color;
      return `<rect class="trading-fibonacci-band" data-fibonacci-band="${S.label}" x="${g}" y="${P}" width="${_ - g}" height="${E - P}" fill="${R}" fill-opacity="${c.manualDefaults?.fillOpacity ?? 0.2}" opacity="${c.opacity}" />`;
    }).join("") : "";
    const w = s ? o : "#808080";
    const b = d ? `<line class="trading-fibonacci-connector" x1="${e.x}" y1="${e.y}" x2="${n.x}" y2="${n.y}" stroke="${w}" ${Ct({
      ...c,
      style: c.manualDefaults && !c.customStyle ? "dashed" : c.style,
      dashed: true
    }, 1.5)} opacity="${c.opacity}" />` : "";
    return y + b + h.map(S => {
      const M = m(S.ratio);
      const T = `${S.label} (${Qy(S.price, true)})`;
      const I = s ? o : c.manualDefaults ? I0(S.ratio) : S.color;
      return `<g class="trading-fibonacci-level" data-fibonacci-level="${S.label}"><line class="trading-fibonacci-level-line" x1="${p}" y1="${M}" x2="${f}" y2="${M}" stroke="${I}" ${Ct(c, 1.25)} opacity="${c.opacity}" /><text class="trading-fibonacci-label" x="${p - 8}" y="${M}" text-anchor="end" dominant-baseline="central" fill="${I}" opacity="${c.opacity}">${T}</text></g>`;
    }).join("");
  }
  renderTimeZones(e, n, i, r, a) {
    const o = Math.max(Math.abs(n.x - e.x), 8);
    return [0, 1, 2, 3, 5, 8, 13, 21].map(c => {
      const d = e.x + Math.sign(n.x - e.x || 1) * o * c;
      return qe({
        x: d,
        y: 0
      }, {
        x: d,
        y: r
      }, a.manualDefaults && !a.customColor ? c === 0 ? "#808080" : "#2962ff" : i, {
        ...a,
        opacity: a.manualDefaults || c <= 1 ? a.opacity : a.opacity * 0.45,
        dashed: c > 1
      });
    }).join("");
  }
  renderFibCircles(e, n, i, r, a) {
    const o = Math.max(Math.hypot(n.x - e.x, n.y - e.y), 1);
    if (a) {
      const s = Array.from({
        length: 80
      }, (c, d) => {
        const u = d * 0.24;
        const h = o * d / 80;
        return {
          x: e.x + Math.cos(u) * h,
          y: e.y + Math.sin(u) * h
        };
      });
      return `<polyline points="${_r(s)}" fill="none" stroke="${i}" ${Ct(r, 1.5)} opacity="${r.opacity}" />`;
    }
    return [0.236, 0.382, 0.5, 0.618, 1].map(s => `<circle cx="${e.x}" cy="${e.y}" r="${o * s}" fill="none" stroke="${r.manualDefaults && !r.customColor ? I0(s) : i}" ${Ct(r, 1.2)} opacity="${r.manualDefaults ? r.opacity : r.opacity * (0.45 + s * 0.45)}" />`).join("");
  }
  renderRotatedRectangle(e, n, i, r, a) {
    const o = _p(e, n, a).corners;
    return `<polygon class="trading-rotated-rectangle" points="${_r(o)}" fill="${i}" fill-opacity="${r.manualDefaults?.fillOpacity ?? 0.06}" stroke="${i}" ${Ct(r, 1.6)} opacity="${r.opacity}" />`;
  }
  renderCurve(e, n, i, r, a) {
    const o = Math.min(e.y, n.y) - Math.max(Math.abs(n.x - e.x) * 0.28, 18);
    const s = `<path d="M ${e.x} ${e.y} Q ${(e.x + n.x) / 2} ${o} ${n.x} ${n.y}" fill="none" stroke="${i}" ${Ct(r, 1.8)} opacity="${r.opacity}" />`;
    if (a) {
      return `${s}<path d="M ${e.x} ${e.y} Q ${(e.x + n.x) / 2} ${Math.max(e.y, n.y) + Math.abs(n.x - e.x) * 0.28} ${n.x} ${n.y}" fill="none" stroke="${i}" ${Ct(r, 1.4)} opacity="${r.manualDefaults ? r.opacity : r.opacity * 0.65}" />`;
    } else {
      return s;
    }
  }

  renderImageDrawing(e, n, i) {
    const r = this.pointToScreen(e.points[0]);
    if (!r) {
      return "";
    }
    if (e.points.length === 1) {
      const m = this.screenToDrawingPoint({
        x: r.x + 240,
        y: r.y + 160
      }, false);
      if (m) {
        e.points.push(m);
      }
    }
    const a = this.pointToScreen(e.points[1]) ?? {
      x: r.x + 240,
      y: r.y + 160
    };
    const o = Math.min(r.x, a.x);
    const s = Math.min(r.y, a.y);
    const c = Math.max(16, Math.abs(a.x - r.x));
    const d = Math.max(16, Math.abs(a.y - r.y));
    const u = _5(e.text ?? "");
    const h = u ? `<image href="${Ue(u)}" x="${o}" y="${s}" width="${c}" height="${d}" opacity="${e.imageOpacity ?? 1}" preserveAspectRatio="none"/>` : `<rect x="${o}" y="${s}" width="${c}" height="${d}" fill="var(--trading-note-background)" stroke="#d9d9d9"/><text x="${o + 12}" y="${s + 24}" fill="var(--trading-note-text)">${translateToLanguage("图片不可用")}</text>`;
    const p = i ? `<rect class="trading-drawing-hit-target area" x="${o}" y="${s}" width="${c}" height="${d}"/>` : "";
    const f = i && this.selectedDrawingId === e.id ? [0, 1, 2, 3].map(m => {
      const g = this.drawingPointToScreen(e, m, n);
      if (g) {
        return `<circle class="trading-drawing-handle" data-drawing-handle-index="${m}" data-note-handle cx="${g.x}" cy="${g.y}" r="6" fill="var(--trading-note-background)" style="stroke:#2962ff" stroke-width="1.5"/>`;
      } else {
        return "";
      }
    }).join("") : "";
    return this.renderDrawingFrame(e, [r, a], n, false, i, h, p, f);
  }
  renderAnnotationTable(e, n, i, r) {
    const a = e.points.map((m, g) => this.drawingPointToScreen(e, g, n)).filter(m => !!m);
    if (!a.length) {
      return "";
    }
    const o = ML(e, a);
    const s = o.width / o.columns;
    const c = o.height / o.rows.length;
    const d = e.fontSize ?? Yy;
    const u = this.horizontalLineTextEdit?.drawing === e ? this.horizontalLineTextEdit.cell : undefined;
    let h = "";
    let p = "";
    o.rows.forEach((m, g) => m.forEach((_, y) => {
      const w = o.x + y * s;
      const b = o.y + g * c;
      h += `<rect x="${w}" y="${b}" width="${s}" height="${c}" fill="${e.textBackgroundColor ?? "var(--trading-note-background)"}" stroke="#d9d9d9" stroke-width="1"/>`;
      if (u?.row !== g || u.column !== y) {
        h += `<svg x="${w + 10}" y="${b}" width="${Math.max(0, s - 20)}" height="${c}" overflow="hidden"><text x="0" y="${c / 2}" dominant-baseline="central" style="font-family:${Ue(Cd)}" fill="${e.textColor ?? "var(--trading-note-text)"}" font-size="${d}" font-weight="${e.bold ? 700 : 400}">${Ue(_)}</text></svg>`;
      }
      if (r) {
        p += `<rect class="trading-drawing-hit-target area trading-inline-annotation-hit" data-inline-annotation="${Ue(e.id)}" data-table-row="${g}" data-table-column="${y}" role="button" tabindex="0" aria-label="${translateToLanguage("表格")} ${g + 1}, ${y + 1}" x="${w}" y="${b}" width="${s}" height="${c}"/>`;
      }
    }));
    const f = r && (i || this.selectedDrawingId === e.id) ? [0, 1, 2, 3].map(m => {
      const g = this.drawingPointToScreen(e, m, n);
      if (g) {
        return `<circle class="trading-drawing-handle" data-drawing-handle-index="${m}" data-note-handle cx="${g.x}" cy="${g.y}" r="6" fill="var(--trading-note-background)" style="stroke:#2962ff" stroke-width="1.5"/>`;
      } else {
        return "";
      }
    }).join("") : "";
    return this.renderDrawingFrame(e, a, n, i, r, h, p, f);
  }
  renderText(e, n, i, r, a, o, s = e, c) {
    if (Md(r)) {
      const b = this.horizontalLineTextEdit?.drawing === r ? this.horizontalLineTextEdit : null;
      const S = (b ? b.input.value : n) || translateToLanguage("添加文字");
      const M = xd(r, [e], S);
      const T = this.getCandles();
      const I = Wn(T, r.points[0].time);
      const P = I === null ? undefined : T[Math.max(0, Math.min(T.length - 1, Math.round(I)))];
      const E = P ? r.points[0].price > P.high ? P.high : P.low : r.points[0].price;
      const R = this.pointToScreen({
        time: r.points[0].time,
        price: E
      });
      return `${R ? qe({
        x: e.x,
        y: R.y
      }, {
        x: e.x,
        y: R.y < M.y ? M.y : M.y + M.height
      }, r.color ?? "#787878", {
        ...a,
        width: r.lineWidth ?? 1
      }) : ""}<rect class="trading-signpost-card" x="${M.x}" y="${M.y}" width="${M.width}" height="${M.height}" rx="7" fill="${r.textBackgroundColor ?? "var(--trading-note-background)"}" stroke="#e0e0e0" stroke-width="1.5"/>${b ? "" : `<text style="font-family:${Ue(Cd)}" fill="${r.textColor ?? "var(--trading-note-text)"}" font-size="${M.fontSize}" font-weight="${r.bold ? 700 : 400}" opacity="${n ? 1 : 0.5}">${M.lines.map((D, O) => `<tspan x="${M.x + M.padding}" y="${M.y + M.baseline + O * M.lineHeight}">${Ue(D)}</tspan>`).join("")}</text>`}`;
    }
    if (Nl(r) || xo(r)) {
      const b = this.horizontalLineTextEdit?.drawing === r ? this.horizontalLineTextEdit : null;
      const S = (b ? b.input.value : n) || translateToLanguage("添加文字");
      const M = xd(r, [e, s], S);
      const {
        x: T,
        y: I,
        width: P,
        height: E,
        padding: R,
        baseline: L,
        lineHeight: D,
        lines: O,
        fontSize: U
      } = M;
      const G = xo(r);
      const B = r.color ?? (G ? vy : "#0097a7");
      const F = G ? `M ${T} ${I + E} V ${I + E / 2} Q ${T} ${I} ${T + E / 2} ${I} H ${T + P - E / 2} A ${E / 2} ${E / 2} 0 0 1 ${T + P - E / 2} ${I + E} Z` : Wve(M, e);
      return `<path class="${G ? "trading-comment-bubble" : "trading-callout-bubble"}" d="${F}" fill="${r.textBackgroundColor ?? B}" fill-opacity="${r.textBackgroundColor || G ? 1 : 0.7}" stroke="${B}" stroke-width="${G ? 0 : r.lineWidth ?? 2}" stroke-linejoin="round"/>${b ? "" : `<text style="font-family:${Ue(Cd)}" fill="${r.textColor ?? "#ffffff"}" font-size="${U}" font-weight="${r.bold ? 700 : 400}" opacity="${n ? 1 : 0.5}">${O.map((z, V) => `<tspan x="${T + R}" y="${I + L + V * D}">${Ue(z)}</tspan>`).join("")}</text>`}`;
    }
    if (Dl(r)) {
      const b = r.color ?? vy;
      const S = `<g class="trading-pin-note-icon"><path d="M ${e.x} ${e.y} desktopBridge ${e.x - 5} ${e.y - 7} ${e.x - 16} ${e.y - 17} ${e.x - 16} ${e.y - 25} A 16 16 0 1 1 ${e.x + 16} ${e.y - 25} desktopBridge ${e.x + 16} ${e.y - 17} ${e.x + 5} ${e.y - 7} ${e.x} ${e.y} Z" fill="${b}"/><circle cx="${e.x}" cy="${e.y - 25}" r="6.5" fill="#fff"/></g>`;
      if (this.openPinNoteId !== r.id && this.pendingTextDrawingId !== r.id) {
        return S;
      }
      const M = this.horizontalLineTextEdit?.drawing === r ? this.horizontalLineTextEdit : null;
      const T = (M ? M.input.value : n) || translateToLanguage("添加文字");
      const I = xd(r, [e], T);
      const P = Math.min(I.width, o.width);
      const E = Math.max(0, Math.min(I.x, o.width - P));
      const R = Math.max(0, I.y);
      const L = R + I.height;
      const D = Math.max(E + 12, Math.min(e.x, E + P - 12));
      const O = `<path class="trading-pin-note-bubble" d="M ${E + 5} ${R} H ${E + P - 5} Q ${E + P} ${R} ${E + P} ${R + 5} V ${L - 5} Q ${E + P} ${L} ${E + P - 5} ${L} H ${D + 9} L ${D} ${L + 10} L ${D - 9} ${L} H ${E + 5} Q ${E} ${L} ${E} ${L - 5} V ${R + 5} Q ${E} ${R} ${E + 5} ${R} Z" fill="${r.textBackgroundColor ?? "var(--trading-note-background)"}"/>`;
      return S + O + (M ? "" : `<text style="font-family:${Ue(Cd)}" fill="${r.textColor ?? "var(--trading-note-text)"}" font-size="${I.fontSize}" font-weight="${r.bold ? 700 : 400}" opacity="${n ? 1 : 0.5}">${I.lines.map((U, G) => `<tspan x="${E + I.padding}" y="${R + I.baseline + G * I.lineHeight}">${Ue(U)}</tspan>`).join("")}</text>`);
    }
    if (Vi(r) || qr(r)) {
      const b = Rl(r);
      const S = qr(r);
      const M = S ? TL(r.points[0].price) : n || translateToLanguage("添加文字");
      const T = xd(r, [e, s], M);
      const {
        x: I,
        y: P,
        width: E,
        height: R,
        fontSize: L,
        lineHeight: D,
        lines: O,
        baseline: U,
        padding: G
      } = T;
      const B = b || S ? qe(e, s, r.color ?? (b ? "#787878" : vy), {
        ...a,
        width: r.lineWidth ?? (b ? 1 : 1.5)
      }) : "";
      if (this.horizontalLineTextEdit?.drawing === r) {
        return B;
      }
      const F = r.id === this.selectedDrawingId;
      const N = b ? r.textBackgroundColor ?? "var(--trading-note-background)" : S ? r.textBackgroundColor ?? i : r.textBackgroundColor ?? "transparent";
      const z = b ? r.textColor ?? "var(--trading-note-text)" : S ? r.textColor ?? "#ffffff" : i;
      const V = `<rect class="${b ? "trading-manual-note-card" : S ? "trading-manual-price-card" : "trading-plain-text-frame"}" x="${I}" y="${P}" width="${E}" height="${R}" rx="${b ? 4 : S ? 7 : 0}" fill="${N}" stroke="${!b && !S && F ? vy : "none"}" stroke-width="1.5"/>`;
      const K = `<text class="trading-inline-annotation-text" style="font-family:${Ue(Cd)}" fill="${z}" font-size="${L}" font-weight="${r.bold ?? S ? 700 : 400}" font-style="${r.italic ? "italic" : "normal"}" opacity="${!n && !S ? 0.5 : 1}">${O.map((W, Q) => `<tspan x="${I + G}" y="${P + U + Q * D}">${Ue(W)}</tspan>`).join("")}</text>`;
      return B + V + K;
    }
    if (!n) {
      return "";
    }
    const d = r.tool;
    const u = r.fontSize ?? ks;
    const h = d !== "text" && d !== "anchored-text";
    const p = d === "note" || d === "callout" ? c ?? G1(e, n, u, o) : null;
    const m = (p ?? (h ? I5(n, u, o) : null))?.layout ?? jl(n, u);
    const g = (b, S) => m.lines.map((M, T) => `<tspan x="${b}" y="${S + T * m.lineHeight}"${M ? ` textLength="${m.lineWidths[T]}" lengthAdjust="spacingAndGlyphs"` : ""}>${Ue(M)}</tspan>`).join("");
    const _ = r.bold ? 700 : 400;
    if (d === "text" || d === "anchored-text") {
      const b = Zy(r);
      const S = b && c ? {
        x: c.boxLeft + c.boxWidth / 2,
        y: c.boxTop + u
      } : e;
      const M = b ? {
        x: S.x - m.width / 2,
        y: S.y
      } : S;
      const T = r.textBackgroundColor ? `<rect x="${M.x - 5}" y="${M.y - u - 4}" width="${m.width + 10}" height="${m.height + 8}" rx="2" fill="${r.textBackgroundColor}" />` : "";
      const I = r.source === "strategy" ? ` class="trading-strategy-inline-label${b ? " trading-price-action-candlestick-label" : ""}"` : "";
      return `${b && c ? `<line class="trading-price-action-candlestick-label-leader" x1="${e.x}" y1="${e.y}" x2="${c.connectorPoint.x}" y2="${c.connectorPoint.y}" /><circle class="trading-price-action-candlestick-label-target" cx="${e.x}" cy="${e.y}" r="2.2" />` : ""}${T}<text${I} fill="${i}" font-size="${u}" font-weight="${_}">${g(S.x, S.y)}</text>`;
    }
    const y = r.textBackgroundColor ?? "transparent";
    if (d === "price-note") {
      const b = _$(s, n, u, o);
      return `${"<g class=\"trading-price-note\">" + qe(e, s, i, a)}<path d="M ${s.x} ${s.y} L ${b.boxLeft} ${b.boxTop + 6} L ${b.boxLeft} ${b.boxTop + b.boxHeight - 6} Z" fill="${y}" stroke="${i}" ${Ct(a, 1.4)} /><rect x="${b.boxLeft}" y="${b.boxTop}" width="${b.boxWidth}" height="${b.boxHeight}" rx="4" fill="${y}" stroke="${i}" ${Ct(a, 1.4)} /><text fill="${i}" font-size="${u}" font-weight="${_}">${g(b.boxLeft + IL, b.boxTop + u + 2)}</text></g>`;
    }
    const w = p ?? G1(e, n, u, o);
    return `${"<g class=\"trading-note\">" + qe(e, w.textStartPoint, i, {
      ...a,
      style: r.source === "strategy" ? "dashed" : a.style,
      width: r.source === "strategy" ? 1.2 : a.width
    })}<circle class="trading-note-anchor" cx="${e.x}" cy="${e.y}" r="2.4" fill="${i}" /><text fill="${i}" font-size="${u}" font-weight="${_}">${g(w.boxLeft, w.boxTop + u)}</text></g>`;
  }
  renderTextHitTargets(e, n, i) {
    const r = e[0];
    if (!r) {
      return "";
    }
    if (Dl(n)) {
      const c = `<rect class="trading-drawing-hit-target area trading-inline-annotation-hit" data-inline-annotation="${Ue(n.id)}" role="button" tabindex="0" aria-label="${translateToLanguage("置顶")}" aria-expanded="${this.openPinNoteId === n.id}" x="${r.x - 18}" y="${r.y - 43}" width="36" height="45"/>`;
      if (this.openPinNoteId !== n.id) {
        return c;
      }
      const d = xd(n, [r], n.text || translateToLanguage("添加文字"));
      return `${c}<rect class="trading-drawing-hit-target area trading-inline-annotation-hit" x="${Math.max(0, Math.min(d.x, i.width - d.width))}" y="${Math.max(0, d.y)}" width="${Math.min(d.width, i.width)}" height="${d.height}"/>`;
    }
    if (Vi(n) || qr(n)) {
      const c = qr(n);
      const d = c ? TL(n.points[0].price) : n.text || translateToLanguage("添加文字");
      const u = xd(n, e, d);
      const h = e.at(-1);
      return `${Rl(n) || c ? `<line class="trading-drawing-hit-target" x1="${r.x}" y1="${r.y}" x2="${h.x}" y2="${h.y}"/>` : ""}<rect class="trading-drawing-hit-target area trading-inline-annotation-hit" data-inline-annotation="${Ue(n.id)}" tabindex="0" role="button" aria-label="${translateToLanguage(c ? "价格笔记" : "文本输入")}" x="${u.x}" y="${u.y}" width="${u.width}" height="${u.height}"/>`;
    }
    const a = n.fontSize ?? ks;
    const o = n.text ?? "";
    if (n.tool === "image") {
      return `<rect class="trading-drawing-hit-target area" x="${r.x}" y="${r.y}" width="240" height="160"/>`;
    }
    if (n.tool === "table") {
      const c = (o || `项目 | 数值
价格 | 0`).split(`
`).slice(0, 12);
      const d = Math.min(6, Math.max(...c.map(u => u.split(/[|\t]/).length)));
      return `<rect class="trading-drawing-hit-target area" x="${r.x}" y="${r.y}" width="${d * Math.max(72, a * 6)}" height="${c.length * (a + 16)}"/>`;
    }
    if (n.tool === "price-note") {
      const c = e[e.length - 1] ?? r;
      const d = _$(c, o, a, i);
      return `<line class="trading-drawing-hit-target" x1="${r.x}" y1="${r.y}" x2="${c.x}" y2="${c.y}" /><rect class="trading-drawing-hit-target area" x="${d.boxLeft - 4}" y="${d.boxTop - 4}" width="${d.boxWidth + 8}" height="${d.boxHeight + 8}" />`;
    }
    if (n.tool === "note" || n.tool === "callout") {
      const c = G1(r, o, a, i);
      return `<rect class="trading-drawing-hit-target area" x="${c.boxLeft - 5}" y="${c.boxTop - 5}" width="${c.boxWidth + 10}" height="${c.boxHeight + 10}" />`;
    }
    const s = jl(o, a);
    return `<rect class="trading-drawing-hit-target area" x="${r.x - 7}" y="${r.y - a - 6}" width="${s.width + 14}" height="${s.height + 12}" />`;
  }
  renderStrategyTextSizeHitTarget(e, n, i) {
    if (Te(e.tool)?.kind !== "text" || !e.text) {
      return "";
    }
    this.ensureAnchoredViewportAnchor(e);
    const r = e.points.map((d, u) => this.drawingPointToScreen(e, u, n)).filter(d => !!d);
    const a = r[0];
    if (!a) {
      return "";
    }
    const o = e.fontSize ?? (e.tool === "note" ? Hd : ks);
    let s;
    if (e.tool === "price-note") {
      const d = r.at(-1) ?? a;
      const u = _$(d, e.text, o, n);
      s = {
        x: u.boxLeft - 5,
        y: u.boxTop - 5,
        width: u.boxWidth + 10,
        height: u.boxHeight + 10
      };
    } else if (e.tool === "note" || e.tool === "callout") {
      const d = i ?? G1(a, e.text, o, n);
      s = {
        x: d.boxLeft - 6,
        y: d.boxTop - 6,
        width: d.boxWidth + 12,
        height: d.boxHeight + 12
      };
    } else if (Zy(e) && i) {
      s = {
        x: i.boxLeft - 6,
        y: i.boxTop - 6,
        width: i.boxWidth + 12,
        height: i.boxHeight + 12
      };
    } else {
      const d = jl(e.text, o);
      s = {
        x: a.x - 7,
        y: a.y - o - 6,
        width: d.width + 14,
        height: d.height + 12
      };
    }
    const c = e.text.replace(/\s+/g, " ").trim().slice(0, 48);
    return `<g class="trading-strategy-text-size-trigger" data-i18n-skip data-strategy-text-size-trigger="${Ue(e.id)}" tabindex="0" role="group" aria-label="${Ue(translateToLanguage(`标注：${c}；当前字号 ${o}px`))}"><rect class="trading-strategy-text-size-hit-target" x="${s.x}" y="${s.y}" width="${s.width}" height="${s.height}" /></g>`;
  }
  updateStrategyTextSizeToolbar(e) {
    if (!this.userDrawingEnabled || Te(this.activeTool)?.kind !== "cursor") {
      this.hideStrategyTextSizeToolbar();
      return;
    }
    const n = this.topmostStrategyTextSizeTarget() ?? (this.drawingScope === "main" && this.strategyDrawings.some(m => $l(m, this.getSymbol(), this.getInterval())) ? {
      drawing: this.strategyTextDrawingsForCurrentContext()[0] ?? this.strategyDrawings.find(m => $l(m, this.getSymbol(), this.getInterval())),
      bounds: {
        x: 120,
        y: 80,
        width: 0,
        height: 0
      }
    } : null);
    if (!n) {
      this.hideStrategyTextSizeToolbar();
      return;
    }
    const {
      drawing: i,
      bounds: r
    } = n;
    this.hoveredStrategyTextDrawingId = i.id;
    const {
      x: a,
      y: o,
      width: s,
      height: c
    } = r;
    const d = this.strategyTextDrawingsForCurrentContext();
    if (!this.strategyTextSizeToolbarVisibility.setAvailable(true)) {
      return;
    }
    this.strategyTextSizeToolbar.setAttribute("aria-label", "画线显示与字号");
    const u = this.strategyTextSizeToolbar.querySelector("[data-strategy-text-size-action=\"toggle-visibility\"]");
    if (u) {
      const m = this.drawingVisibility.strategyHidden;
      $n(u, Qi(m ? "eye-closed" : "eye"));
      u.setAttribute("aria-pressed", String(m));
      u.setAttribute("aria-label", m ? "显示当前窗口画线" : "隐藏当前窗口画线");
      u.title = m ? "显示当前窗口画线" : "隐藏当前窗口画线";
    }
    this.strategyTextSizeToolbar.querySelectorAll("[data-strategy-text-size-action=\"decrease\"], [data-strategy-text-size-action=\"increase\"]").forEach(m => {
      const g = m.dataset.strategyTextSizeAction;
      const _ = d.every(w => {
        const b = w.fontSize ?? (w.tool === "note" ? Hd : ks);
        return tq(b, g) === b;
      });
      const y = g === "decrease" ? "缩小" : "放大";
      m.disabled = _;
      m.setAttribute("aria-label", `${y}当前图表全部标注文字`);
      m.title = `${y}当前图表全部标注文字`;
    });
    const h = {
      width: this.strategyTextSizeToolbar.offsetWidth || 66,
      height: this.strategyTextSizeToolbar.offsetHeight || 34
    };
    const p = this.strategyTextSizeToolbarPosition ?? this.strategyTextSizeToolbarDrag?.startPosition;
    const f = C7(p ?? bbe({
      x: a,
      y: o,
      width: s,
      height: c
    }, e, h, "left"), e, h);
    this.strategyTextSizeToolbarPosition &&= f;
    this.strategyTextSizeToolbar.style.left = `${f.x}px`;
    this.strategyTextSizeToolbar.style.top = `${f.y}px`;
  }
  renderMarker(e, n, i) {
    const r = {
      signpost: "◆",
      comment: "●",
      "arrow-up": "▲",
      "arrow-down": "▼",
      flag: "⚑"
    };
    return `<text x="${e.x}" y="${e.y}" fill="${i}" font-size="20" text-anchor="middle" dominant-baseline="central" paint-order="stroke" stroke="var(--trading-market-panel)" stroke-width="3">${r[n.id] ?? "●"}</text>`;
  }
  renderPattern(e, n, i, r) {
    const o = {
      xabcd: ["X", "A", "B", "C", "D"],
      cypher: ["X", "A", "B", "C", "D"],
      abcd: ["A", "B", "C", "D"],
      "triangle-pattern": ["A", "B", "C", "D"],
      "elliott-impulse": ["0", "1", "2", "3", "4", "5"],
      "elliott-correction": ["0", "A", "B", "C"],
      "elliott-triangle": ["0", "A", "B", "C", "D", "E"],
      "elliott-double-combo": ["0", "W", "X", "Y"],
      "elliott-triple-combo": ["0", "W", "X", "Y", "X", "Z"]
    }[n.id] ?? Array.from({
      length: e.length
    }, (c, d) => String(d + 1));
    return (e.length > 1 ? `<polyline points="${_r(e)}" fill="none" stroke="${i}" ${Ct(r, 1.8)} stroke-linejoin="round" opacity="${r.opacity}" />` : "") + e.map((c, d) => `<g><circle cx="${c.x}" cy="${c.y}" r="3" fill="${i}"/><text x="${c.x}" y="${c.y - 7}" fill="${i}" font-size="9" text-anchor="middle">${o[d] ?? d + 1}</text></g>`).join("");
  }
  renderPosition(e, n, i, r, a, o) {
    const s = Math.min(e.x, n.x);
    const c = Math.max(Math.abs(n.x - e.x), 2);
    const d = e.y;
    const u = Math.min(e.y, n.y);
    const h = Math.max(e.y, n.y);
    const p = o.manualDefaults ? "#089981" : "#22ab94";
    const f = "#f23645";
    const m = i ? p : f;
    const g = i ? f : p;
    const _ = a ? r : m;
    const y = a ? r : g;
    return `<rect x="${s}" y="${u}" width="${c}" height="${Math.max(d - u, 1)}" fill="${m}" fill-opacity="${o.manualDefaults?.fillOpacity ?? 0.18}" stroke="${_}" ${Ct(o)} opacity="${o.opacity}" /><rect x="${s}" y="${d}" width="${c}" height="${Math.max(h - d, 1)}" fill="${g}" fill-opacity="${o.manualDefaults?.fillOpacity ?? 0.18}" stroke="${y}" ${Ct(o)} opacity="${o.opacity}" /><text x="${s + 5}" y="${u + 14}" fill="${_}" font-size="10" font-weight="600">${i ? "目标" : "止损"}</text><text x="${s + 5}" y="${h - 5}" fill="${y}" font-size="10" font-weight="600">${i ? "止损" : "目标"}</text>`;
  }
  renderRange(e, n, i, r, a) {
    const o = Math.min(e.x, n.x);
    const s = Math.min(e.y, n.y);
    const c = Math.abs(n.x - e.x);
    const d = Math.abs(n.y - e.y);
    return `<rect x="${o}" y="${s}" width="${c}" height="${d}" fill="${r}" fill-opacity="${a.manualDefaults?.fillOpacity ?? 0.06}" stroke="${r}" ${Ct({
      ...a,
      dashed: true
    }, 1.4)} opacity="${a.opacity}" />`;
  }
  renderProjection(e, n, i, r, a) {
    const o = OL(e, n, i.id === "bars-pattern" ? 9 : 6);
    const s = i.id === "ghost-feed" ? "4 5" : "7 4";
    const c = hK(a.style);
    return `<polyline points="${_r(o)}" fill="none" stroke="${r}" stroke-width="${a.width ?? 2}" stroke-dasharray="${a.style ? c : s}" marker-end="url(#trading-drawing-arrow)" opacity="${a.opacity}" vector-effect="non-scaling-stroke" />`;
  }
  renderInfoLineCard(e, n, i, r, a) {
    const o = e.points[0];
    const s = e.points[e.points.length - 1];
    const c = this.getCandles();
    const d = Wn(c, o.time);
    const u = Wn(c, s.time);
    const h = this.getCandleSeries()?.options?.().priceFormat;
    const p = mye({
      start: o,
      end: s,
      first: n,
      second: i,
      bars: d === null || u === null ? null : u - d,
      precision: h?.precision ?? 2,
      minMove: h?.minMove ?? 0.01
    });
    return _ye(p, n, i, r, a);
  }
  renderMeasurement(e, n, i, r, a) {
    const o = e.points[0];
    const s = e.points[e.points.length - 1];
    const c = ybe(o, s);
    const d = `${c.priceChange >= 0 ? "+" : ""}${c.priceChange.toFixed(2)} (${c.percentChange.toFixed(2)}%) · ${Mbe(c.seconds)}`;
    const u = Math.min(n.x, i.x);
    const h = Math.min(n.y, i.y) - 8;
    return `${qe(n, i, r, {
      ...a,
      dashed: true,
      arrow: true
    })}<rect x="${u}" y="${h - 19}" width="${Math.max(d.length * 6.4 + 14, 122)}" height="22" rx="4" fill="${r}" opacity="${a.opacity * 0.94}" /><text x="${u + 7}" y="${h - 5}" fill="#fff" font-size="10" font-weight="600">${Ue(d)}</text>`;
  }
  destroy() {
    for (const e of this.volumeProfileTimers.values()) {
      window.clearTimeout(e);
    }
    this.volumeHistory?.destroy();
    this.volumeProfileTimers.clear();
    dismissColorPickerIfOutside(this.selectionToolbar);
    this.crosshair.destroy();
    this.selectionToolbarResizeObserver?.disconnect();
    this.strategyTextSizeToolbarVisibility.destroy();
    this.drawingVisibility.destroy();
    if (!this.destroyed) {
      this.destroyed = true;
      this.hoverText.destroy();
      this.clearDrawingHandlesHideTimer();
      this.clearSelectionToolbarHideTimer();
      this.overlay.classList.remove("drawing-handles-idle");
      this.finishHorizontalLineTextEdit(false, false);
      this.horizontalLineSettings.close();
        this.hideStrategyTextSizeToolbar();
      if (this.clearDialog.open && (this.bindControlEvents || this.clearDialogTrigger)) {
        this.clearDialog.close();
      }
      this.releasePointer();
      this.finishSelectionToolbarDrag();
      if (this.bindControlEvents) {
        this.toolbar.removeEventListener("click", this.handleToolbarClick);
        this.clearDialog.removeEventListener("click", this.handleClearDialogClick);
        this.clearDialog.removeEventListener("cancel", this.handleClearDialogCancel);
        this.clearDialog.removeEventListener("close", this.handleClearDialogClose);
      }
      this.selectionToolbar.removeEventListener("click", this.handleSelectionToolbarClick);
      this.selectionToolbar.removeEventListener("pointerdown", this.handleSelectionToolbarPointerDown);
      this.selectionToolbar.removeEventListener("pointermove", this.handleSelectionToolbarPointerMove);
      this.selectionToolbar.removeEventListener("pointerup", this.handleSelectionToolbarPointerUp);
      this.selectionToolbar.removeEventListener("pointercancel", this.handleSelectionToolbarPointerCancel);
      this.selectionToolbar.removeEventListener("lostpointercapture", this.handleSelectionToolbarPointerCancel);
      this.strategyTextHitContent.removeEventListener("pointerover", this.handleStrategyTextPointerOver);
      this.strategyTextHitContent.removeEventListener("pointerout", this.handleStrategyTextPointerOut);
      this.strategyTextHitContent.removeEventListener("focusin", this.handleStrategyTextFocusIn);
      this.strategyTextHitContent.removeEventListener("focusout", this.handleStrategyTextFocusOut);
      this.strategyTextHitContent.removeEventListener("keydown", this.handleStrategyTextTriggerKeyDown);
      this.strategyTextSizeToolbar.removeEventListener("click", this.handleStrategyTextSizeToolbarClick);
      this.strategyTextSizeToolbar.removeEventListener("pointerdown", this.handleStrategyTextSizeToolbarPointerDown);
      document.removeEventListener("pointermove", this.handleStrategyTextSizeToolbarPointerMove);
      document.removeEventListener("pointerup", this.handleStrategyTextSizeToolbarPointerUp);
      document.removeEventListener("pointercancel", this.handleStrategyTextSizeToolbarPointerCancel);
      this.strategyTextSizeToolbar.removeEventListener("lostpointercapture", this.handleStrategyTextSizeToolbarPointerCancel);
      window.removeEventListener("blur", this.finishStrategyTextSizeToolbarDrag);
      this.chartElement.removeEventListener("trading-navigation-tool-change", this.handleNavigationToolChange);
      this.chartElement.removeEventListener("pointerdown", this.handleSurfacePointerDown, {
        capture: true
      });
      this.orderLineContent.removeEventListener("pointerover", this.handleOrderPositionPointerOver);
      this.orderLineContent.removeEventListener("pointerout", this.handleOrderPositionPointerOut);
      this.orderLineContent.removeEventListener("focusin", this.handleOrderPositionFocusIn);
      this.orderLineContent.removeEventListener("focusout", this.handleOrderPositionFocusOut);
      this.overlay.removeEventListener("pointerdown", this.handlePointerDown);
      this.overlay.removeEventListener("click", this.handleHorizontalLineAddTextClick);
      this.overlay.removeEventListener("keydown", this.handleHorizontalLineAddTextKeyDown);
      this.overlay.removeEventListener("contextmenu", this.handleContextMenu);
      this.overlay.removeEventListener("dblclick", this.handleDrawingDoubleClick);
      this.magicTrail?.remove();
      this.magicTrail = null;
      this.overlay.removeEventListener("wheel", this.handleWheel);
      document.removeEventListener("pointermove", this.handlePointerMove);
      document.removeEventListener("pointerup", this.handlePointerUp);
      document.removeEventListener("pointercancel", this.handlePointerCancel);
      document.removeEventListener("paste", this.handleDrawingImagePaste);
      this.imageDialog.close();
      this.overlay.removeEventListener("lostpointercapture", this.handlePointerCancel);
      window.removeEventListener("blur", this.cancelPointerInteraction);
      document.removeEventListener("pointerdown", this.handleOutsidePointerDown);
      document.removeEventListener("pointerdown", this.handleToolMenuOutsidePointerDown, true);
      document.removeEventListener("pointerdown", this.handleChartBackgroundPointerDown, true);
      document.removeEventListener("keydown", this.handleKeyDown);
      document.removeEventListener("keydown", this.handleMagnetModifierChange, true);
      document.removeEventListener("keyup", this.handleMagnetModifierChange, true);
    }
  }
}
function b$(t, e, n) {
  const i = n.x - e.x;
  const r = n.y - e.y;
  if (!i && !r) {
    return Math.hypot(t.x - e.x, t.y - e.y);
  }
  const a = Math.max(0, Math.min(1, ((t.x - e.x) * i + (t.y - e.y) * r) / (i * i + r * r)));
  return Math.hypot(t.x - (e.x + a * i), t.y - (e.y + a * r));
}
const bK = "Velune.chart-settings.v1";
const CHART_SETTINGS_LEGACY_KEY = "Velune.trading-market.chart-settings.v1";
const wK = "Velune.split-layout.v1";
const SPLIT_LAYOUT_LEGACY_KEY = "Velune.trading-market.split-layout.v1";
const E5 = "1-single";
const DEFAULT_CHART_SETTINGS = {
  version: 7,
  chartStyle: "hlc",
  priceAdjustment: "none",
  verticalPaddingPercent: 2,
  hollowRising: false,
  risingColor: "#2EBD85",
  fallingColor: "#F6465D",
  showCandleBorder: true,
  showWicks: true,
  scaleAnchor: "cursor",
  priceScaleMode: "linear",
  autoScale: true,
  showPriceLine: true,
  showPriceLabel: true,
  showCountdown: false,
  hideKlineAnnotations: false,
  drawingToolsEnabled: true,
  orderDisplay: {
    currentOrders: true,
    positions: true,
    liquidation: true,
    takeProfitStopLoss: true
  },
  themes: {
    light: {
      verticalGridVisible: false,
      verticalGridColor: "#edf1f6",
      horizontalGridVisible: true,
      horizontalGridColor: "#edf1f6",
      crosshairColor: "#97a0ad",
      backgroundColor: "#ffffff"
    },
    dark: {
      verticalGridVisible: false,
      verticalGridColor: "#0e1c2e",
      horizontalGridVisible: true,
      horizontalGridColor: "#0e1c2e",
      crosshairColor: "#626b77",
      backgroundColor: "#0b0c0f"
    }
  }
};
const Gt = (t, e, n, i, r, a) => ({
  id: t,
  count: e,
  label: n,
  columns: i,
  rows: r,
  cells: a
});
const Ek = [Gt("1-single", 1, "单窗", [1], [1], [{
  column: 1,
  row: 1
}]), Gt("2-columns", 2, "左右双窗", [1, 1], [1], [{
  column: 1,
  row: 1
}, {
  column: 2,
  row: 1
}]), Gt("2-rows", 2, "上下双窗", [1], [1, 1], [{
  column: 1,
  row: 1
}, {
  column: 1,
  row: 2
}]), Gt("3-columns", 3, "三列", [1, 1, 1], [1], [{
  column: 1,
  row: 1
}, {
  column: 2,
  row: 1
}, {
  column: 3,
  row: 1
}]), Gt("3-rows", 3, "三行", [1], [1, 1, 1], [{
  column: 1,
  row: 1
}, {
  column: 1,
  row: 2
}, {
  column: 1,
  row: 3
}]), Gt("3-left-major", 3, "左主双辅", [2, 1], [1, 1], [{
  column: 1,
  row: 1,
  rowSpan: 2
}, {
  column: 2,
  row: 1
}, {
  column: 2,
  row: 2
}]), Gt("3-top-major", 3, "上主双辅", [1, 1], [2, 1], [{
  column: 1,
  row: 1,
  columnSpan: 2
}, {
  column: 1,
  row: 2
}, {
  column: 2,
  row: 2
}]), Gt("4-grid", 4, "四宫格", [1, 1], [1, 1], [{
  column: 1,
  row: 1
}, {
  column: 2,
  row: 1
}, {
  column: 1,
  row: 2
}, {
  column: 2,
  row: 2
}]), Gt("4-columns", 4, "四列", [1, 1, 1, 1], [1], [{
  column: 1,
  row: 1
}, {
  column: 2,
  row: 1
}, {
  column: 3,
  row: 1
}, {
  column: 4,
  row: 1
}]), Gt("4-rows", 4, "四行", [1], [1, 1, 1, 1], [{
  column: 1,
  row: 1
}, {
  column: 1,
  row: 2
}, {
  column: 1,
  row: 3
}, {
  column: 1,
  row: 4
}]), Gt("4-left-major", 4, "左主三辅", [2, 1], [1, 1, 1], [{
  column: 1,
  row: 1,
  rowSpan: 3
}, {
  column: 2,
  row: 1
}, {
  column: 2,
  row: 2
}, {
  column: 2,
  row: 3
}]), Gt("5-balanced", 5, "上二下三", [1, 1, 1, 1, 1, 1], [1, 1], [{
  column: 1,
  row: 1,
  columnSpan: 3
}, {
  column: 4,
  row: 1,
  columnSpan: 3
}, {
  column: 1,
  row: 2,
  columnSpan: 2
}, {
  column: 3,
  row: 2,
  columnSpan: 2
}, {
  column: 5,
  row: 2,
  columnSpan: 2
}]), Gt("5-left-major", 5, "左主四辅", [2, 1, 1], [1, 1], [{
  column: 1,
  row: 1,
  rowSpan: 2
}, {
  column: 2,
  row: 1
}, {
  column: 3,
  row: 1
}, {
  column: 2,
  row: 2
}, {
  column: 3,
  row: 2
}]), Gt("5-top-major", 5, "上主四辅", [1, 1, 1, 1], [2, 1], [{
  column: 1,
  row: 1,
  columnSpan: 4
}, {
  column: 1,
  row: 2
}, {
  column: 2,
  row: 2
}, {
  column: 3,
  row: 2
}, {
  column: 4,
  row: 2
}]), Gt("6-three-by-two", 6, "三列两行", [1, 1, 1], [1, 1], [{
  column: 1,
  row: 1
}, {
  column: 2,
  row: 1
}, {
  column: 3,
  row: 1
}, {
  column: 1,
  row: 2
}, {
  column: 2,
  row: 2
}, {
  column: 3,
  row: 2
}]), Gt("6-two-by-three", 6, "两列三行", [1, 1], [1, 1, 1], [{
  column: 1,
  row: 1
}, {
  column: 2,
  row: 1
}, {
  column: 1,
  row: 2
}, {
  column: 2,
  row: 2
}, {
  column: 1,
  row: 3
}, {
  column: 2,
  row: 3
}]), Gt("6-left-major", 6, "左主五辅", [2, 1], [1, 1, 1, 1, 1], [{
  column: 1,
  row: 1,
  rowSpan: 5
}, {
  column: 2,
  row: 1
}, {
  column: 2,
  row: 2
}, {
  column: 2,
  row: 3
}, {
  column: 2,
  row: 4
}, {
  column: 2,
  row: 5
}]), Gt("7-top-three-bottom-four", 7, "上三下四", [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1], [1, 1], [{
  column: 1,
  row: 1,
  columnSpan: 4
}, {
  column: 5,
  row: 1,
  columnSpan: 4
}, {
  column: 9,
  row: 1,
  columnSpan: 4
}, {
  column: 1,
  row: 2,
  columnSpan: 3
}, {
  column: 4,
  row: 2,
  columnSpan: 3
}, {
  column: 7,
  row: 2,
  columnSpan: 3
}, {
  column: 10,
  row: 2,
  columnSpan: 3
}]), Gt("7-left-major", 7, "左主六辅", [2, 1, 1], [1, 1, 1], [{
  column: 1,
  row: 1,
  rowSpan: 3
}, {
  column: 2,
  row: 1
}, {
  column: 3,
  row: 1
}, {
  column: 2,
  row: 2
}, {
  column: 3,
  row: 2
}, {
  column: 2,
  row: 3
}, {
  column: 3,
  row: 3
}]), Gt("8-four-by-two", 8, "四列两行", [1, 1, 1, 1], [1, 1], [{
  column: 1,
  row: 1
}, {
  column: 2,
  row: 1
}, {
  column: 3,
  row: 1
}, {
  column: 4,
  row: 1
}, {
  column: 1,
  row: 2
}, {
  column: 2,
  row: 2
}, {
  column: 3,
  row: 2
}, {
  column: 4,
  row: 2
}]), Gt("8-two-by-four", 8, "两列四行", [1, 1], [1, 1, 1, 1], [{
  column: 1,
  row: 1
}, {
  column: 2,
  row: 1
}, {
  column: 1,
  row: 2
}, {
  column: 2,
  row: 2
}, {
  column: 1,
  row: 3
}, {
  column: 2,
  row: 3
}, {
  column: 1,
  row: 4
}, {
  column: 2,
  row: 4
}]), Gt("9-grid", 9, "九宫格", [1, 1, 1], [1, 1, 1], [{
  column: 1,
  row: 1
}, {
  column: 2,
  row: 1
}, {
  column: 3,
  row: 1
}, {
  column: 1,
  row: 2
}, {
  column: 2,
  row: 2
}, {
  column: 3,
  row: 2
}, {
  column: 1,
  row: 3
}, {
  column: 2,
  row: 3
}, {
  column: 3,
  row: 3
}])];
const Wbe = new Set(["candlestick", "hlc", "bars", "close-line", "heikin-ashi"]);
const Vbe = new Set(["none", "forward", "backward"]);
const Gbe = new Set(["cursor", "right"]);
const jbe = new Set(["linear", "logarithmic", "percentage"]);
const Kbe = /^#[0-9a-f]{6}(?:[0-9a-f]{2})?$/i;
function aq(t) {
  return {
    ...t
  };
}
function cloneChartSettings(t = DEFAULT_CHART_SETTINGS) {
  return {
    ...t,
    orderDisplay: {
      ...t.orderDisplay
    },
    themes: {
      light: aq(t.themes.light),
      dark: aq(t.themes.dark)
    }
  };
}
function ng(t, e) {
  const n = String(t || "").trim();
  if (Kbe.test(n)) {
    return n.toUpperCase();
  } else {
    return e;
  }
}
function Ybe(t, e) {
  const n = Number(t);
  if (Number.isFinite(n)) {
    return Math.min(15, Math.max(0, Math.round(n)));
  } else {
    return e;
  }
}
function oq(t, e) {
  const n = t && typeof t == "object" ? t : {};
  return {
    verticalGridVisible: typeof n.verticalGridVisible == "boolean" ? n.verticalGridVisible : e.verticalGridVisible,
    verticalGridColor: ng(n.verticalGridColor, e.verticalGridColor),
    horizontalGridVisible: typeof n.horizontalGridVisible == "boolean" ? n.horizontalGridVisible : e.horizontalGridVisible,
    horizontalGridColor: ng(n.horizontalGridColor, e.horizontalGridColor),
    crosshairColor: ng(n.crosshairColor, e.crosshairColor),
    backgroundColor: ng(n.backgroundColor, e.backgroundColor)
  };
}
function Xbe(t, e) {
  const n = t && typeof t == "object" ? t : {};
  return {
    currentOrders: typeof n.currentOrders == "boolean" ? n.currentOrders : e.currentOrders,
    positions: typeof n.positions == "boolean" ? n.positions : e.positions,
    liquidation: typeof n.liquidation == "boolean" ? n.liquidation : e.liquidation,
    takeProfitStopLoss: typeof n.takeProfitStopLoss == "boolean" ? n.takeProfitStopLoss : e.takeProfitStopLoss
  };
}
function normalizeChartSettings(t) {
  const e = DEFAULT_CHART_SETTINGS;
  const n = t && typeof t == "object" ? t : {};
  const i = n.themes && typeof n.themes == "object" ? n.themes : {};
  const r = Number(n.version);
  const a = Wbe.has(n.chartStyle) ? n.chartStyle : e.chartStyle;
  const o = oq(i.light, e.themes.light);
  if ((!Number.isFinite(r) || r < 2) && o.backgroundColor === "#F7F9FC") {
    o.backgroundColor = e.themes.light.backgroundColor;
  }
  return {
    version: 7,
    chartStyle: (!Number.isFinite(r) || r < 3) && a === "candlestick" ? "hlc" : a,
    priceAdjustment: Vbe.has(n.priceAdjustment) ? n.priceAdjustment : e.priceAdjustment,
    verticalPaddingPercent: Ybe(n.verticalPaddingPercent, e.verticalPaddingPercent),
    hollowRising: typeof n.hollowRising == "boolean" ? n.hollowRising : e.hollowRising,
    risingColor: ng(n.risingColor, e.risingColor),
    fallingColor: ng(n.fallingColor, e.fallingColor),
    showCandleBorder: typeof n.showCandleBorder == "boolean" ? n.showCandleBorder : e.showCandleBorder,
    showWicks: typeof n.showWicks == "boolean" ? n.showWicks : e.showWicks,
    scaleAnchor: r >= 7 && Gbe.has(n.scaleAnchor) ? n.scaleAnchor : e.scaleAnchor,
    priceScaleMode: r >= 5 && jbe.has(n.priceScaleMode) ? n.priceScaleMode : e.priceScaleMode,
    autoScale: r >= 7 && typeof n.autoScale == "boolean" ? n.autoScale : e.autoScale,
    showPriceLine: typeof n.showPriceLine == "boolean" ? n.showPriceLine : e.showPriceLine,
    showPriceLabel: typeof n.showPriceLabel == "boolean" ? n.showPriceLabel : e.showPriceLabel,
    showCountdown: typeof n.showCountdown == "boolean" ? n.showCountdown : e.showCountdown,
    hideKlineAnnotations: typeof n.hideKlineAnnotations == "boolean" ? n.hideKlineAnnotations : e.hideKlineAnnotations,
    drawingToolsEnabled: typeof n.drawingToolsEnabled == "boolean" ? n.drawingToolsEnabled : e.drawingToolsEnabled,
    orderDisplay: Xbe(n.orderDisplay, e.orderDisplay),
    themes: {
      light: o,
      dark: oq(i.dark, e.themes.dark)
    }
  };
}
function Qbe(t, e) {
  return t.filter(n => n.kind === "position-long" || n.kind === "position-short" ? e.positions : n.kind === "liquidation" ? e.liquidation : n.kind === "take-profit" || n.kind === "stop-loss" ? e.takeProfitStopLoss : e.currentOrders);
}
function Zbe(t) {
  try {
    const e = t.getItem(bK) ?? t.getItem(CHART_SETTINGS_LEGACY_KEY);
    if (e) {
      const normalized = normalizeChartSettings(JSON.parse(e));
      if (t.getItem(bK) === null) {
        try {
          t.setItem(bK, JSON.stringify(normalized));
        } catch {}
      }
      return normalized;
    } else {
      return cloneChartSettings();
    }
  } catch {
    return cloneChartSettings();
  }
}
function persistChartSettings(t, e) {
  t.setItem(bK, JSON.stringify(normalizeChartSettings(e)));
}
function SK(t) {
  const e = String(t || "");
  if (Ek.some(n => n.id === e)) {
    return e;
  } else {
    return E5;
  }
}
function sq(t) {
  try {
    const raw = t.getItem(wK) ?? t.getItem(SPLIT_LAYOUT_LEGACY_KEY);
    const normalized = SK(raw);
    if (raw !== null && t.getItem(wK) === null) {
      try {
        t.setItem(wK, SK(raw));
      } catch {}
    }
    return normalized;
  } catch {
    return E5;
  }
}
function Jbe(t, e) {
  t.setItem(wK, SK(e));
}
function Jy(t) {
  return Ek.find(e => e.id === t) ?? Ek[0];
}
function e0e(t) {
  const e = (_, y) => Number.isFinite(Number(_)) ? Number(_) : y;
  const n = Math.max(e(t.hostWidth, 0), 1);
  const i = Math.max(e(t.hostHeight, 0), 1);
  const r = Math.max(e(t.edge, 8), 0);
  const a = Math.max(e(t.gap, 5), 0);
  const o = Math.max(e(t.preferredWidth, 390), 1);
  const s = Math.max(e(t.preferredHeight, 420), 1);
  const c = Math.max(1, Math.min(o, n - r * 2));
  const d = Math.max(r, n - r - c);
  const u = Math.min(Math.max(e(t.anchorLeft, r), r), d);
  const h = Math.min(Math.max(e(t.anchorTop, r), r), i - r);
  const p = Math.min(Math.max(e(t.anchorBottom, r), r), i - r);
  const f = Math.max(0, i - p - a - r);
  const m = Math.max(0, h - a - r);
  const g = f >= Math.min(s, m) || f >= m ? "below" : "above";
  return {
    left: u,
    width: c,
    maxHeight: Math.max(1, g === "below" ? f : m),
    top: g === "below" ? p + a : null,
    bottom: g === "above" ? i - h + a : null,
    placement: g
  };
}
function xK(t) {
  let e = 0;
  let n = 0;
  return t.map((i, r) => {
    const a = (i.open + i.high + i.low + i.close) / 4;
    const o = r === 0 ? (i.open + i.close) / 2 : (e + n) / 2;
    const s = {
      ...i,
      open: o,
      close: a,
      high: Math.max(i.high, o, a),
      low: Math.min(i.low, o, a)
    };
    e = o;
    n = a;
    return s;
  });
}
function kK(t) {
  return t.map((e, n) => ({
    ...e,
    open: n > 0 ? t[n - 1].close : e.open
  }));
}
function w$(t) {
  return t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/\"/g, "&quot;").replace(/'/g, "&#039;");
}
function t0e(t) {
  const e = t.columns.reduce((a, o) => a + o, 0);
  const n = t.rows.reduce((a, o) => a + o, 0);
  const i = t.columns.map((a, o) => t.columns.slice(0, o).reduce((s, c) => s + c, 0));
  const r = t.rows.map((a, o) => t.rows.slice(0, o).reduce((s, c) => s + c, 0));
  return `<span class="trading-market-layout-icon" aria-hidden="true">${t.cells.map(a => {
    const o = i[a.column - 1] / e * 100;
    const s = r[a.row - 1] / n * 100;
    const c = t.columns.slice(a.column - 1, a.column - 1 + (a.columnSpan ?? 1)).reduce((u, h) => u + h, 0) / e * 100;
    const d = t.rows.slice(a.row - 1, a.row - 1 + (a.rowSpan ?? 1)).reduce((u, h) => u + h, 0) / n * 100;
    return `<i style="left:${o}%;top:${s}%;width:${c}%;height:${d}%"></i>`;
  }).join("")}</span>`;
}
function TK(t = E5) {
  return `
    <section class="trading-market-layout-picker" data-market-layout-picker role="dialog" aria-label="图表排列" hidden>
      <header><strong>图表排列</strong><span>最多 9 窗 · 各窗可独立选择品种与周期</span></header>
      <div class="trading-market-layout-rows">${Array.from({
    length: 9
  }, (n, i) => i + 1).map(n => {
    const i = Ek.filter(r => r.count === n);
    return `
      <div class="trading-market-layout-row" role="group" aria-label="${n}窗布局">
        <span>${n}</span>
        <div>${i.map(r => `
          <button
            type="button"
            data-market-action="select-split-layout"
            data-market-layout="${w$(r.id)}"
            class="${r.id === t ? "selected" : ""}"
            aria-pressed="${r.id === t}"
            title="${w$(r.label)}"
          >${t0e(r)}<span class="sr-only">${w$(r.label)}</span></button>
        `).join("")}</div>
      </div>
    `;
  }).join("")}</div>
    </section>
  `;
}
const wi = (t, e, n, i = false, r = false) => `
  <label class="trading-chart-settings-choice${r ? " disabled" : ""}">
    <input type="radio" name="${t}" value="${e}" data-chart-setting="${t}" ${i ? "checked" : ""} ${r ? "disabled" : ""}/>
    <span></span>${n}
  </label>
`;
const bs = (t, e, n = false) => `
  <label class="trading-chart-settings-check">
    <input type="checkbox" data-chart-setting="${t}" ${n ? "checked" : ""}/>
    <span></span>${e}
  </label>
`;
const K1 = (t, e, n) => `
  <div class="trading-chart-order-display-row">
    <span class="trading-chart-order-display-copy"><strong>${e}</strong></span>
    <label class="trading-chart-settings-switch">
      <input type="checkbox" data-chart-setting="orderDisplay.${t}" ${n ? "checked" : ""} aria-label="显示${e}"/>
      <span aria-hidden="true"></span>
    </label>
  </div>
`;
const ws = (t, e, n) => `
  <label class="trading-chart-settings-color">${renderColorPickerInput(n, `data-chart-setting="${t}" aria-label="${e}"`)}<span>${e}</span></label>
`;
function CK(t = cloneChartSettings(), e = "dark", n = {
  strategyHidden: false,
  manualHidden: false
}, i = true) {
  const r = t.themes[e];
  return `
    <div class="trading-chart-settings-backdrop" data-market-chart-settings hidden>
      <section class="trading-chart-settings-dialog" role="dialog" aria-modal="true" aria-labelledby="trading-chart-settings-title">
        <header>
          <strong id="trading-chart-settings-title">设置</strong>
          <button type="button" data-market-action="close-chart-settings" aria-label="关闭设置">
            <svg viewBox="0 0 16 16" aria-hidden="true"><path d="m3 3 10 10M13 3 3 13"/></svg>
          </button>
        </header>
        <div class="trading-chart-settings-body">
          <nav aria-label="图表设置分类">${[["main-style", "主图样式"], ["background", "图表背景"], ["scale", "K线缩放"], ["rise-fall", "涨跌颜色"], ["coordinate", "坐标选择"], ["live-price", "实时价格"], ["drawing-tools", "画线工具"], ["drawing-visibility", "隐藏绘图"], ["order-display", "订单显示"]].map(([o, s], c) => `
            <button type="button" data-market-action="chart-settings-tab" data-market-settings-tab="${o}" class="${c === 0 ? "selected" : ""}" aria-selected="${c === 0}">${s}</button>
          `).join("")}</nav>
          <main>
            <section data-chart-settings-panel="main-style">
              <div class="trading-chart-settings-row"><span>类型</span><div class="trading-chart-settings-options wrap">
                ${wi("chartStyle", "candlestick", "K线图", t.chartStyle === "candlestick")}
                ${wi("chartStyle", "hlc", "K线图（HLC）", t.chartStyle === "hlc")}
                ${wi("chartStyle", "bars", "美国线", t.chartStyle === "bars")}
                ${wi("chartStyle", "close-line", "收盘价线", t.chartStyle === "close-line")}
                ${wi("chartStyle", "heikin-ashi", "平均K线", t.chartStyle === "heikin-ashi")}
              </div></div>
              <div class="trading-chart-settings-row"><span>复权</span><div class="trading-chart-settings-options">
                ${wi("priceAdjustment", "none", "不复权", t.priceAdjustment === "none")}
                ${wi("priceAdjustment", "forward", "前复权", t.priceAdjustment === "forward")}
                ${wi("priceAdjustment", "backward", "后复权", t.priceAdjustment === "backward")}
              </div><small>永续与现货没有除权事件，三种模式会保持原始真实价格。</small></div>
              <div class="trading-chart-settings-row"><span>上下间距</span><label class="trading-chart-settings-number"><input type="number" min="0" max="15" step="1" data-chart-setting="verticalPaddingPercent" value="${t.verticalPaddingPercent}"/><b>%</b></label></div>
              <div class="trading-chart-settings-row"><span>K线阳柱</span><div class="trading-chart-settings-options">
                ${wi("hollowRising", "true", "空心", t.hollowRising)}
                ${wi("hollowRising", "false", "实心", !t.hollowRising)}
              </div></div>
              <div class="trading-chart-settings-row"><span>柱子颜色</span><div class="trading-chart-settings-options">${ws("risingColor", "上涨", t.risingColor)}${ws("fallingColor", "下跌", t.fallingColor)}</div></div>
              <div class="trading-chart-settings-row"><span>边框颜色</span><div class="trading-chart-settings-options">${ws("risingColor", "上涨", t.risingColor)}${ws("fallingColor", "下跌", t.fallingColor)}${bs("showCandleBorder", "显示边框", t.showCandleBorder)}</div></div>
              <div class="trading-chart-settings-row"><span>影线颜色</span><div class="trading-chart-settings-options">${ws("risingColor", "上涨", t.risingColor)}${ws("fallingColor", "下跌", t.fallingColor)}${bs("showWicks", "显示影线", t.showWicks)}</div></div>
            </section>
            <section data-chart-settings-panel="background" hidden>
              <div class="trading-chart-settings-row"><span>垂直辅助线</span><div class="trading-chart-settings-options">${bs("theme.verticalGridVisible", "显示", r.verticalGridVisible)}${ws("theme.verticalGridColor", "颜色", r.verticalGridColor)}</div></div>
              <div class="trading-chart-settings-row"><span>水平辅助线</span><div class="trading-chart-settings-options">${bs("theme.horizontalGridVisible", "显示", r.horizontalGridVisible)}${ws("theme.horizontalGridColor", "颜色", r.horizontalGridColor)}</div></div>
              <div class="trading-chart-settings-row"><span>十字线</span><div class="trading-chart-settings-options">${ws("theme.crosshairColor", "颜色", r.crosshairColor)}<span class="trading-chart-settings-line-preview dashed"></span></div></div>
              <div class="trading-chart-settings-row"><span>背景颜色</span><div class="trading-chart-settings-options">${ws("theme.backgroundColor", "颜色", r.backgroundColor)}</div></div>
              <div class="trading-chart-settings-row"><span>隐藏数据标注</span><label class="trading-chart-settings-switch">
                <input type="checkbox" role="switch" data-chart-setting="hideKlineAnnotations" ${t.hideKlineAnnotations ? "checked" : ""} aria-label="隐藏数据标注"/>
                <span aria-hidden="true"></span>
              </label><small>隐藏主图左上角的行情数据和指标数值。</small></div>
              <p class="trading-chart-settings-theme-note">当前正在编辑${e === "dark" ? "暗色" : "亮色"}主题；切换主题后可分别设置另一套颜色。</p>
            </section>
            <section data-chart-settings-panel="scale" hidden>
              <div class="trading-chart-settings-row"><span>K线缩放</span><div class="trading-chart-settings-options vertical">
                ${wi("scaleAnchor", "cursor", "以光标位置缩放 K 线（Ctrl + 滚轮始终聚焦光标）", t.scaleAnchor === "cursor")}
                ${wi("scaleAnchor", "right", "以最右侧位置缩放 K 线（Ctrl + 滚轮聚焦光标）", t.scaleAnchor === "right")}
              </div></div>
              <div class="trading-chart-settings-row"><span>锁定 K 线</span><label class="trading-chart-settings-switch">
                <input type="checkbox" role="switch" data-chart-setting="verticalLocked" ${i ? "checked" : ""} aria-label="锁定 K 线"/>
                <span aria-hidden="true"></span>
              </label><small>开启后，价格随可见 K 线自动适配；关闭后可自由上下拖动。</small></div>
              <div class="trading-chart-settings-row"><span>重置图表</span><div class="trading-chart-settings-options">
                <button type="button" class="trading-chart-settings-action" data-market-action="reset-chart" title="重置图表（Alt + R）">重置图表</button>
              </div><small>恢复默认缩放并回到最新 K 线。</small></div>
            </section>
            <section data-chart-settings-panel="rise-fall" hidden>
              <div class="trading-chart-settings-row"><span>涨跌颜色</span><div class="trading-chart-settings-options">
                ${wi("riseFallPalette", "green-up", "绿涨红跌", t.risingColor.toUpperCase() !== "#F6465D")}
                ${wi("riseFallPalette", "red-up", "红涨绿跌", t.risingColor.toUpperCase() === "#F6465D")}
              </div></div>
            </section>
            <section data-chart-settings-panel="coordinate" hidden>
              <div class="trading-chart-settings-row"><span>主图价格坐标</span><div class="trading-chart-settings-options vertical">
                ${bs("autoScale", "自动适配价格", t.autoScale)}
                ${bs("logarithmicScale", "对数坐标", t.priceScaleMode === "logarithmic")}
                ${bs("percentageScale", "百分比坐标", t.priceScaleMode === "percentage")}
              </div></div>
              <p class="trading-chart-settings-theme-note">默认以鼠标位置缩放；滚轮或键盘加减键缩放时，价格轴随可见 K 线自动适配，完整显示最高价和最低价。手动调轴后，下次缩放或双击价格轴会恢复自动适配，不影响成交量等副图。</p>
            </section>
            <section data-chart-settings-panel="live-price" hidden>
              <div class="trading-chart-settings-row"><span>实时价格</span><div class="trading-chart-settings-options">
                ${bs("showPriceLine", "价格线", t.showPriceLine)}
                ${bs("showPriceLabel", "价格标签", t.showPriceLabel)}
                ${bs("showCountdown", "K线结束倒计时", t.showCountdown)}
              </div></div>
            </section>
            <section data-chart-settings-panel="drawing-tools" hidden>
              <div class="trading-chart-settings-row"><span>画线工具</span><div class="trading-chart-settings-options">
                ${wi("drawingToolsEnabled", "true", "打开", t.drawingToolsEnabled)}
                ${wi("drawingToolsEnabled", "false", "关闭", !t.drawingToolsEnabled)}
              </div></div>
            </section>
            <section data-chart-settings-panel="drawing-visibility" hidden>
              <div class="trading-chart-order-display-list">
                ${["strategyHidden", "manualHidden"].map(o => {
    const s = o === "strategyHidden" ? "隐藏画线" : "隐藏手动画线";
    return `<div class="trading-chart-order-display-row">
                    <span class="trading-chart-order-display-copy"><strong>${s}</strong></span>
                    <label class="trading-chart-settings-switch">
                      <input type="checkbox" role="switch" data-chart-setting="drawingVisibility.${o}" ${n[o] ? "checked" : ""} aria-label="${s}"/>
                      <span aria-hidden="true"></span>
                    </label>
                  </div>`;
  }).join("")}
              </div>
              <p class="trading-chart-settings-theme-note">仅影响当前窗口，隐藏不会删除画线。</p>
            </section>
            <section data-chart-settings-panel="order-display" hidden>
              <div class="trading-chart-order-display-list">
                ${K1("currentOrders", "当前委托", t.orderDisplay.currentOrders)}
                ${K1("positions", "当前持仓", t.orderDisplay.positions)}
                ${K1("liquidation", "强平价格", t.orderDisplay.liquidation)}
                ${K1("takeProfitStopLoss", "止盈止损", t.orderDisplay.takeProfitStopLoss)}
              </div>
            </section>
          </main>
        </div>
        <footer><button type="button" data-market-action="restore-chart-settings">恢复默认</button></footer>
      </section>
    </div>
  `;
}
const lq = "http://www.w3.org/2000/svg";
const MK = 12;
function n0e(t) {
  const e = Number(t);
  return Math.min(96, Math.max(8, Number.isFinite(e) ? Math.round(e) : 96));
}
function $5(t, e = 96, n = 0.7) {
  const i = t.flatMap(b => {
    const S = Number(b.high);
    const M = Number(b.low);
    const T = Number(b.volume || 0);
    if (!Number.isFinite(S) || !Number.isFinite(M) || !Number.isFinite(T) || T <= 0) {
      return [];
    } else {
      return [{
        high: Math.max(S, M),
        low: Math.min(S, M),
        volume: T
      }];
    }
  });
  if (!i.length) {
    return null;
  }
  const r = Math.min(...i.map(b => b.low));
  const a = Math.max(...i.map(b => b.high));
  if (!Number.isFinite(r) || !Number.isFinite(a)) {
    return null;
  }
  const o = Math.max(Math.abs(a) * 0.000001, 1e-8);
  const s = a > r ? a - r : o;
  const c = n0e(e);
  const d = s / c;
  const u = new Array(c).fill(0);
  i.forEach(b => {
    if (b.high - b.low <= 0) {
      const E = Math.min(c - 1, Math.max(0, Math.floor((b.low - r) / d)));
      u[E] += b.volume;
      return;
    }
    const M = Math.min(c - 1, Math.max(0, Math.floor((b.low - r) / d)));
    const T = Math.min(c - 1, Math.max(0, Math.floor((b.high - r) / d)));
    const I = [];
    for (let E = M; E <= T; E += 1) {
      const R = r + E * d;
      const L = E === c - 1 ? r + s : R + d;
      const D = Math.max(0, Math.min(b.high, L) - Math.max(b.low, R));
      if (D > 0) {
        I.push({
          index: E,
          amount: D
        });
      }
    }
    const P = I.reduce((E, R) => E + R.amount, 0);
    if (!(P <= 0)) {
      I.forEach(E => {
        u[E.index] += b.volume * (E.amount / P);
      });
    }
  });
  const h = u.reduce((b, S) => b + S, 0);
  const p = Math.max(...u);
  if (!Number.isFinite(h) || h <= 0 || !Number.isFinite(p) || p <= 0) {
    return null;
  }
  const f = u.indexOf(p);
  const m = Math.min(1, Math.max(0, Number(n) || 0.7));
  const g = h * m;
  let _ = f;
  let y = f;
  let w = u[f];
  while (w < g && (_ > 0 || y < c - 1)) {
    const b = _ > 0 ? u[_ - 1] : -1;
    if ((y < c - 1 ? u[y + 1] : -1) >= b && y < c - 1) {
      y += 1;
      w += u[y];
    } else if (_ > 0) {
      _ -= 1;
      w += u[_];
    }
  }
  return {
    rows: u.map((b, S) => ({
      priceLow: r + S * d,
      priceHigh: S === c - 1 ? r + s : r + (S + 1) * d,
      volume: b,
      valueArea: S >= _ && S <= y,
      poc: S === f
    })),
    totalVolume: h,
    maxVolume: p,
    pocIndex: f,
    valueAreaFrom: _,
    valueAreaTo: y
  };
}
function i0e(t) {
  return Intl.NumberFormat("zh-CN", {
    notation: "compact",
    maximumFractionDigits: 2
  }).format(t);
}
function Pk(t) {
  t.replaceChildren();
  t.setAttribute("hidden", "");
  t.removeAttribute("viewBox");
  t.removeAttribute("width");
  t.removeAttribute("height");
  t.style.removeProperty("--trading-vpvr-color");
  t.style.removeProperty("--trading-vpvr-poc-color");
}
function AK(t, e) {
  const n = Math.max(0, Number(e.plotWidth));
  const i = Math.max(0, Number(e.paneHeight));
  const r = e.profile === undefined ? $5(e.candles, e.rowCount) : e.profile;
  if (!r || n < 40 || i < 40 || !e.showBars && !e.showPoc) {
    Pk(t);
    return null;
  }
  const a = t.ownerDocument;
  const o = Math.min(220, Math.max(72, n * 0.18));
  const s = Math.min(7, Math.max(3, n * 0.006));
  const c = n - s;
  const d = Math.max(0, c - o);
  t.replaceChildren();
  t.removeAttribute("hidden");
  t.setAttribute("viewBox", `0 0 ${n} ${i}`);
  t.setAttribute("width", String(n));
  t.setAttribute("height", String(i));
  t.style.setProperty("--trading-vpvr-color", e.barColor);
  t.style.setProperty("--trading-vpvr-poc-color", e.pocColor);
  r.rows.forEach((p, f) => {
    if (p.volume <= 0 || !e.showBars && !p.poc) {
      return;
    }
    const m = Number(e.priceToCoordinate(p.priceHigh));
    const g = Number(e.priceToCoordinate(p.priceLow));
    if (!Number.isFinite(m) || !Number.isFinite(g)) {
      return;
    }
    const _ = Math.min(m, g);
    const y = Math.max(m, g);
    const w = Math.max(0, Math.min(i, _));
    const b = Math.max(0, Math.min(i, y));
    if (b <= w) {
      return;
    }
    const S = Math.max(1, p.volume / r.maxVolume * o);
    if (e.showBars) {
      const M = a.createElementNS(lq, "rect");
      M.classList.add("trading-market-vpvr-bar");
      if (p.valueArea) {
        M.classList.add("value-area");
      }
      if (p.poc) {
        M.classList.add("poc");
      }
      M.dataset.vpvrRow = String(f);
      M.dataset.vpvrVolume = String(p.volume);
      M.setAttribute("x", String(c - S));
      M.setAttribute("y", String(w));
      M.setAttribute("width", String(S));
      M.setAttribute("height", String(Math.max(0.8, b - w - Math.min(1, (b - w) * 0.14))));
      t.append(M);
    }
    if (p.poc && e.showPoc) {
      const M = a.createElementNS(lq, "line");
      M.classList.add("trading-market-vpvr-poc-line");
      M.dataset.vpvrPoc = "true";
      const T = (w + b) / 2;
      M.setAttribute("x1", String(d));
      M.setAttribute("x2", String(c));
      M.setAttribute("y1", String(T));
      M.setAttribute("y2", String(T));
      t.append(M);
    }
  });
  const u = r.rows[r.pocIndex];
  const h = (u.priceLow + u.priceHigh) / 2;
  t.setAttribute("aria-label", `可见范围成交量分布，共 ${e.sourceCandleCount ?? e.candles.length} 根K线，POC ${h.toFixed(2)}，成交量 ${i0e(r.maxVolume)}`);
  return r;
}
const r0e = 48;
const a0e = 112;
const o0e = 72;
const s0e = 220;
const l0e = 10;
const c0e = 5.5;
function Y1(t, e, n) {
  return Math.min(Math.max(t, e), n);
}
function d0e(t, e) {
  if (!t.length || !Number.isFinite(e)) {
    return null;
  }
  const n = t.length - 1;
  const i = Number(t[0]?.time);
  const r = Number(t[n]?.time);
  if (!Number.isFinite(i) || !Number.isFinite(r)) {
    return null;
  }
  const a = Math.max(1, Number(t[1]?.time) - i || r - i || 1);
  const o = Math.max(1, r - Number(t[n - 1]?.time) || r - i || 1);
  if (e <= i) {
    return (e - i) / a;
  }
  if (e >= r) {
    return n + (e - r) / o;
  }
  let s = 0;
  let c = n;
  while (c - s > 1) {
    const p = Math.floor((s + c) / 2);
    if (Number(t[p]?.time) <= e) {
      s = p;
    } else {
      c = p;
    }
  }
  const d = Number(t[s]?.time);
  const h = Number(t[c]?.time) - d;
  if (h > 0) {
    return s + (e - d) / h;
  } else {
    return s;
  }
}
function IK(t, e, n) {
  if (!Array.isArray(e) || e.length < 2 || !Array.isArray(t?.operations)) {
    return null;
  }
  const i = t.operations.flatMap(M => (Array.isArray(M?.drawing?.points) ? M.drawing.points : []).flatMap(I => {
    const P = d0e(e, Number(I?.time));
    if (P === null || !Number.isFinite(P)) {
      return [];
    } else {
      return [P];
    }
  }));
  if (!i.length) {
    return null;
  }
  const r = Math.max(1, Number(n) || 0);
  const a = Y1(Math.round(r / l0e), r0e, a0e);
  const o = Math.max(a, Y1(Math.round(r / c0e), o0e, s0e));
  let s = Math.min(...i);
  let c = Math.max(...i);
  const d = e.length - 1;
  const u = d - c;
  if (u >= 0 && u <= Math.max(6, Math.round(a * 0.2))) {
    c = d;
  }
  const h = Math.max(1, c - s + 1);
  const p = Y1(Math.ceil(h * 1.35), a, o);
  const f = Y1(Math.round(p * 0.08), 5, 18);
  const m = Math.max(1, p - f);
  if (h > m) {
    s = c - m + 1;
  }
  const g = Math.max(1, c - s + 1);
  const _ = Math.max(0, p - g);
  const y = Math.min(_, Math.max(f, Math.round(_ * 0.15)));
  const w = Math.max(0, _ - y);
  let b = s - w;
  let S = c + y;
  if (b < -0.5) {
    S += -0.5 - b;
    b = -0.5;
  }
  return {
    from: b,
    to: S
  };
}
function EK(t = globalThis) {
  return new Promise(e => {
    let n = false;
    let i = null;
    const r = () => {
      if (!n) {
        n = true;
        if (i !== null && typeof t.clearTimeout == "function") {
          t.clearTimeout(i);
        }
        e();
      }
    };
    const a = typeof t.requestAnimationFrame == "function" ? o => t.requestAnimationFrame(o) : null;
    if (typeof t.setTimeout == "function") {
      i = t.setTimeout(r, 120);
    }
    if (!a) {
      queueMicrotask(r);
      return;
    }
    a(() => a(r));
  });
}
const $K = 3;

const cq = 48;
const UL = 500;
const zL = 1500;
const PK = "Velune.market-candles.v3.";
const LK = `${PK}index`;
const p0e = ["Velune.trading.market.candles.v1.", "Velune.trading.market.candles.v2.", "Velune.trading.market.candles.v3."];
const RK = 86400000;
const dq = RK * 7;
const f0e = RK * 4;
function toFiniteNumberOrDefault(t, e = 0) {
  const n = Number(t);
  if (Number.isFinite(n)) {
    return n;
  } else {
    return e;
  }
}
function sanitizeCandle(raw) {
  const candle = {
    time: Math.floor(toFiniteNumberOrDefault(raw?.time)),
    open: toFiniteNumberOrDefault(raw?.open),
    high: toFiniteNumberOrDefault(raw?.high),
    low: toFiniteNumberOrDefault(raw?.low),
    close: toFiniteNumberOrDefault(raw?.close),
    volume: Math.max(0, toFiniteNumberOrDefault(raw?.volume)),
    closed: raw?.closed === true
  };
  if (candle.time <= 0 || candle.open <= 0 || candle.close <= 0 || candle.high < Math.max(candle.open, candle.close) || candle.low > Math.min(candle.open, candle.close) || candle.low <= 0) {
    return null;
  } else {
    return candle;
  }
}
function dedupeAndSortCandles(rawCandles) {
  if (!Array.isArray(rawCandles)) {
    return [];
  }
  const byTime = new Map();
  for (const entry of rawCandles) {
    const candle = sanitizeCandle(entry);
    if (candle) {
      byTime.set(candle.time, candle);
    }
  }
  return [...byTime.values()].sort((left, right) => left.time - right.time);
}
function cloneCandleArray(candles) {
  return dedupeAndSortCandles(candles).map(entry => ({
    ...entry
  }));
}
function normalizeCandleSourceSpec(source) {
  const targetMs = Math.max(1, Math.floor(toFiniteNumberOrDefault(source?.targetMs, 60000)));
  const sourceInterval = String(source?.sourceInterval || "").trim() || null;
  const sourceMs = sourceInterval ? Math.max(1, Math.floor(toFiniteNumberOrDefault(source?.sourceMs, targetMs))) : null;
  return {
    targetMs,
    sourceInterval,
    sourceMs
  };
}
function normalizeMarketStats(t) {
  return {
    symbol: String(t?.symbol || "").trim().toUpperCase(),
    markPrice: toFiniteNumberOrDefault(t?.markPrice),
    midPrice: toFiniteNumberOrDefault(t?.midPrice),
    oraclePrice: toFiniteNumberOrDefault(t?.oraclePrice),
    openInterest: toFiniteNumberOrDefault(t?.openInterest),
    fundingRate: toFiniteNumberOrDefault(t?.fundingRate),
    nextFundingTime: Math.max(0, toFiniteNumberOrDefault(t?.nextFundingTime)),
    prevDayPrice: toFiniteNumberOrDefault(t?.prevDayPrice),
    volume24h: Math.max(0, toFiniteNumberOrDefault(t?.volume24h))
  };
}
function normalizeCachedCandlePayload(t) {
  return {
    cachedAt: t.cachedAt,
    stats: normalizeMarketStats(t.stats),
    candleBatch: {
      candles: cloneCandleArray(t.candleBatch?.candles),
      sourceCandles: cloneCandleArray(t.candleBatch?.sourceCandles),
      source: normalizeCandleSourceSpec(t.candleBatch?.source),
      ...(Number.isFinite(Number(t.candleBatch?.lastTradeId)) ? {
        lastTradeId: Number(t.candleBatch.lastTradeId)
      } : {})
    }
  };
}
function serializeCandleToArray(t) {
  return [t.time, t.open, t.high, t.low, t.close, t.volume, t.closed ? 1 : 0];
}
function parseArrayCandle(t) {
  if (!Array.isArray(t) || t.length < 5) {
    return null;
  } else {
    return sanitizeCandle({
      time: t[0],
      open: t[1],
      high: t[2],
      low: t[3],
      close: t[4],
      volume: t[5],
      closed: t[6] === 1
    });
  }
}
function g0e(t, e) {
  const n = normalizeCachedCandlePayload(t);
  const i = n.candleBatch.candles.slice(-e.maxCandles);
  const r = n.candleBatch.source;
  const a = r.sourceInterval && r.sourceMs !== r.targetMs ? n.candleBatch.sourceCandles.slice(-e.maxSourceCandles) : [];
  const o = n.stats;
  return {
    v: $K,
    t: n.cachedAt,
    c: i.map(serializeCandleToArray),
    s: a.map(serializeCandleToArray),
    r: [r.targetMs, r.sourceInterval || "", r.sourceMs || 0],
    a: n.candleBatch.lastTradeId,
    m: [o.symbol, o.markPrice, o.midPrice, o.oraclePrice, o.openInterest, o.fundingRate, o.nextFundingTime, o.prevDayPrice, o.volume24h]
  };
}
function _0e(t) {
  if (!t || Number(t.v) !== $K || !Array.isArray(t.c) || !Array.isArray(t.r)) {
    return null;
  }
  const e = dedupeAndSortCandles(t.c.map(parseArrayCandle).filter(Boolean));
  if (!e.length) {
    return null;
  }
  const n = normalizeCandleSourceSpec({
    targetMs: t.r[0],
    sourceInterval: t.r[1],
    sourceMs: t.r[2]
  });
  const i = Array.isArray(t.s) ? dedupeAndSortCandles(t.s.map(parseArrayCandle).filter(Boolean)) : [];
  const r = n.sourceInterval && n.sourceMs === n.targetMs ? e.map(o => ({
    ...o
  })) : i;
  const a = Array.isArray(t.m) ? t.m : [];
  return normalizeCachedCandlePayload({
    cachedAt: Math.max(0, toFiniteNumberOrDefault(t.t)),
    stats: {
      symbol: a[0],
      markPrice: a[1],
      midPrice: a[2],
      oraclePrice: a[3],
      openInterest: a[4],
      fundingRate: a[5],
      nextFundingTime: a[6],
      prevDayPrice: a[7],
      volume24h: a[8]
    },
    candleBatch: {
      candles: e,
      sourceCandles: r,
      source: n,
      lastTradeId: t.a
    }
  });
}
function wh(t) {
  return `${PK}${encodeURIComponent(t)}`;
}
function S$(t) {
  try {
    const e = JSON.parse(t.getItem(LK) || "[]");
    if (Array.isArray(e)) {
      return e.flatMap(n => {
        const i = String(n?.k || "").trim();
        const r = Math.max(0, toFiniteNumberOrDefault(n?.a));
        if (i) {
          return [{
            k: i,
            a: r
          }];
        } else {
          return [];
        }
      });
    } else {
      return [];
    }
  } catch {
    return [];
  }
}
function x$(t, e) {
  t.setItem(LK, JSON.stringify(e));
}
function v0e(t) {
  for (const e of p0e) {
    const n = `${e}index`;
    try {
      const i = JSON.parse(t.getItem(n) || "[]");
      if (Array.isArray(i)) {
        for (const r of i) {
          const a = String(r?.k || "").trim();
          if (a) {
            t.removeItem(`${e}${encodeURIComponent(a)}`);
          }
        }
      }
    } catch {}
    try {
      t.removeItem(n);
    } catch {}
  }
}
function y0e(t, e, n = "incoming") {
  if (t?.closed === true && e?.closed === true) {
    if (n === "current") {
      return t;
    } else {
      return e;
    }
  } else if (t?.closed === true && e?.closed !== true) {
    return t;
  } else {
    if (e?.closed === true) {
      t?.closed !== true;
    }
    return e;
  }
}
function X1(t, e, n = "incoming") {
  const i = new Map();
  dedupeAndSortCandles(t).forEach(r => i.set(r.time, r));
  dedupeAndSortCandles(e).forEach(r => {
    i.set(r.time, y0e(i.get(r.time), r, n));
  });
  return [...i.values()].sort((r, a) => r.time - a.time);
}
function Lk(t, e = null) {
  return String(e || "").trim().toLowerCase() === "1w" || t >= dq && t % dq === 0;
}
function vp(t, e, n = null) {
  const i = Number(t);
  const r = Number(e);
  if (!Number.isFinite(i) || !Number.isFinite(r) || r <= 0) {
    return 0;
  }
  const a = Lk(r, n) ? f0e : 0;
  return Math.floor((i - a) / r) * r + a;
}
function J2(t, e, n = null) {
  const i = new Map();
  for (const a of dedupeAndSortCandles(t)) {
    const o = vp(a.time * 1000, e, n) / 1000;
    const s = i.get(o);
    if (!s) {
      i.set(o, {
        ...a,
        time: o
      });
      continue;
    }
    s.high = Math.max(s.high, a.high);
    s.low = Math.min(s.low, a.low);
    s.close = a.close;
    s.volume += a.volume;
    s.closed = s.closed === true && a.closed === true;
  }
  const r = Date.now();
  return [...i.values()].map(a => ({
    ...a,
    closed: a.closed === true && a.time * 1000 + e <= r
  })).sort((a, o) => a.time - o.time);
}
function b0e(t, e) {
  const n = new Map(dedupeAndSortCandles(t).map(i => [i.time, i]));
  n.set(e.time, sanitizeCandle(e));
  return [...n.values()].filter(Boolean).sort((i, r) => i.time - r.time);
}
function mergeLivePriceIntoCandles(candleBatch, livePrice, eventTimeMs = Date.now()) {
  const normalizedBatch = normalizeCachedCandlePayload({
    cachedAt: 0,
    stats: {},
    candleBatch
  }).candleBatch;
  const price = Number(livePrice);
  const eventTime = Number(eventTimeMs);
  if (!Number.isFinite(price) || price <= 0 || !Number.isFinite(eventTime) || eventTime <= 0) {
    return normalizedBatch;
  }
  const sourceSpec = normalizedBatch.source;
  const mergeIntoSeries = (series, targetMs, sourceInterval = null) => {
    const working = Lk(targetMs, sourceInterval) ? J2(series, targetMs, sourceInterval) : series;
    const candleTime = vp(eventTime, targetMs, sourceInterval) / 1000;
    const lastCandle = working.at(-1);
    if (lastCandle && candleTime < lastCandle.time) {
      return working;
    }
    const matchingCandle = working.find(entry => entry.time === candleTime);
    if (matchingCandle?.closed === true && candleTime * 1000 + targetMs <= Date.now()) {
      return working;
    } else {
      return b0e(working, {
        ...(matchingCandle || {}),
        time: candleTime,
        open: matchingCandle?.open || price,
        high: Math.max(matchingCandle?.high || price, price),
        low: Math.min(matchingCandle?.low || price, price),
        close: price,
        volume: matchingCandle?.volume || 0,
        closed: candleTime * 1000 + targetMs <= Date.now()
      });
    }
  };
  return {
    ...normalizedBatch,
    candles: mergeIntoSeries(normalizedBatch.candles, sourceSpec.targetMs, sourceSpec.sourceMs === sourceSpec.targetMs ? sourceSpec.sourceInterval : null),
    sourceCandles: sourceSpec.sourceInterval ? mergeIntoSeries(normalizedBatch.sourceCandles, sourceSpec.sourceMs || sourceSpec.targetMs, sourceSpec.sourceInterval) : [],
    source: {
      ...sourceSpec
    }
  };
}
function k$(t, e, {
  candleLimit: n = 500,
  closedCandleAuthority: i = "incoming"
} = {}) {
  const r = normalizeCachedCandlePayload({
    cachedAt: 0,
    stats: {},
    candleBatch: t
  }).candleBatch;
  const a = normalizeCachedCandlePayload({
    cachedAt: 0,
    stats: {},
    candleBatch: e
  }).candleBatch;
  const o = normalizeCandleSourceSpec(a.source?.targetMs ? a.source : r.source);
  const s = r.source.targetMs === o.targetMs && r.source.sourceInterval === o.sourceInterval && r.source.sourceMs === o.sourceMs;
  const c = Math.max(1, Math.floor(Number(n) || UL));
  const d = i === "current" ? "current" : "incoming";
  let u = s ? X1(r.sourceCandles, a.sourceCandles, d) : a.sourceCandles;
  if (o.sourceMs && Lk(o.sourceMs, o.sourceInterval)) {
    u = J2(u, o.sourceMs, o.sourceInterval);
  }
  let h;
  if (o.sourceInterval && u.length) {
    const g = o.sourceMs === o.targetMs ? u.map(_ => ({
      ..._
    })) : J2(u, o.targetMs, o.sourceInterval);
    h = X1(s ? X1(r.candles, a.candles, d) : a.candles, g, d);
  } else {
    h = s ? X1(r.candles, a.candles, d) : a.candles;
  }
  if (Lk(o.targetMs, o.sourceInterval)) {
    h = J2(h, o.targetMs, o.sourceInterval);
  }
  const p = o.sourceMs ? Math.max(1, Math.ceil(o.targetMs / o.sourceMs)) : 1;
  const f = Math.min(15000, Math.max(c * p + p + 2, zL));
  u = u.slice(-f);
  const m = [r.lastTradeId, a.lastTradeId].map(Number).filter(Number.isFinite);
  return {
    candles: h.slice(-c).map(g => ({
      ...g
    })),
    sourceCandles: u.map(g => ({
      ...g
    })),
    source: {
      ...o
    },
    ...(m.length ? {
      lastTradeId: Math.max(...m)
    } : {})
  };
}
function w0e({
  storage: t = null,
  now: e = Date.now,
  freshAgeMs: n = DEFAULT_CACHE_FRESH_AGE_MS,
  staleAgeMs: i = DEFAULT_CACHE_STALE_AGE_MS,
  maxEntries: r = cq,
  maxCandles: a = UL,
  maxSourceCandles: o = zL
} = {}) {
  if (t) {
    v0e(t);
  }
  const s = new Map();
  const c = {
    maxCandles: Math.max(1, Math.floor(Number(a) || UL)),
    maxSourceCandles: Math.max(1, Math.floor(Number(o) || zL))
  };
  const d = Math.max(1, Math.floor(Number(r) || cq));
  const u = () => {
    const g = typeof e == "function" ? e() : Date.now();
    if (g instanceof Date) {
      return g.getTime();
    } else {
      return Number(g) || Date.now();
    }
  };
  const h = g => {
    s.delete(g);
    if (t) {
      try {
        t.removeItem(wh(g));
      } catch {}
      try {
        x$(t, S$(t).filter(_ => _.k !== g));
      } catch {}
    }
  };
  const p = (g, _) => {
    s.delete(g);
    s.set(g, _);
    while (s.size > d) {
      s.delete(s.keys().next().value);
    }
  };
  const f = (g, _) => {
    if (!t) {
      return;
    }
    const y = S$(t).filter(w => w.k !== g);
    for (y.push({
      k: g,
      a: _
    }); y.length > d;) {
      const w = y.shift();
      if (w) {
        try {
          t.removeItem(wh(w.k));
        } catch {}
      }
    }
    try {
      x$(t, y);
    } catch {}
  };
  const m = (g, _) => {
    if (!t) {
      return;
    }
    const y = JSON.stringify(g0e(_, c));
    const w = () => t.setItem(wh(g), y);
    let b = S$(t).filter(M => M.k !== g);
    let S = false;
    try {
      w();
      S = true;
    } catch {
      while (b.length) {
        const M = b.shift();
        try {
          t.removeItem(wh(M.k));
        } catch {}
        try {
          w();
          S = true;
          break;
        } catch {}
      }
    }
    if (S) {
      for (b.push({
        k: g,
        a: u()
      }); b.length > d;) {
        const M = b.shift();
        if (M) {
          try {
            t.removeItem(wh(M.k));
          } catch {}
        }
      }
      try {
        x$(t, b);
      } catch {}
    }
  };
  return Object.freeze({
    get(g, _ = u()) {
      const y = String(g || "").trim();
      if (!y) {
        return null;
      }
      let w = s.get(y) || null;
      if (!w && t) {
        try {
          w = _0e(JSON.parse(t.getItem(wh(y)) || "null"));
        } catch {
          w = null;
        }
      }
      if (!w) {
        try {
          if (t?.getItem(wh(y)) !== null) {
            h(y);
          }
        } catch {}
        return null;
      }
      const b = Math.max(0, Number(_) - w.cachedAt);
      if (b > i) {
        h(y);
        return null;
      } else {
        p(y, w);
        f(y, Number(_));
        return {
          ...normalizeCachedCandlePayload(w),
          ageMs: b,
          isStale: b > n
        };
      }
    },
    set(g, _, y = u()) {
      const w = String(g || "").trim();
      if (!w) {
        throw new TypeError("cache key is required");
      }
      const b = normalizeCachedCandlePayload({
        cachedAt: Math.max(1, Number(y) || u()),
        stats: _?.stats,
        candleBatch: _?.candleBatch
      });
      if (b.candleBatch.candles.length) {
        b.candleBatch.candles = b.candleBatch.candles.slice(-c.maxCandles);
        b.candleBatch.sourceCandles = b.candleBatch.sourceCandles.slice(-c.maxSourceCandles);
        p(w, b);
        m(w, b);
      }
    },
    delete: h,
    clearMemory() {
      s.clear();
    },
    size() {
      return s.size;
    }
  });
}
const Pa = 28800;
const S0e = 30000;
const x0e = 120;
const k0e = new Set(["momentum", "roc", "obv", "mfi", "willr"]);
function nn(t) {
  return t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/\"/g, "&quot;").replace(/'/g, "&#039;");
}
function T$(t) {
  if (t.priceScaleMode === "logarithmic") {
    return Eo.Logarithmic;
  } else if (t.priceScaleMode === "percentage") {
    return Eo.Percentage;
  } else {
    return Eo.Normal;
  }
}
function Sh(t) {
  if (Number.isFinite(t)) {
    return t.toFixed(2);
  } else {
    return "--";
  }
}
function T0e(t) {
  if (!Number.isFinite(t) || t <= 0) {
    return "--";
  }
  const e = Math.abs(t);
  const n = e >= 1 ? Math.floor(Math.log10(Math.floor(e))) + 1 : 1;
  const i = e < 1 ? Math.max(2, 6 - n) : 2;
  return t.toLocaleString("en-US", {
    minimumFractionDigits: i,
    maximumFractionDigits: i
  });
}
function HL(t) {
  return t.trim().toLocaleUpperCase();
}
function fq(t) {
  return HL(t).replace(/[\s/._:-]+/g, "");
}
function mq(t, e) {
  const n = HL(e);
  if (!n) {
    return true;
  }
  const i = [t.displaySymbol, t.symbol, t.baseAsset, t.quoteAsset, t.description, t.venue, t.tag].join(" ");
  return HL(i).includes(n) || fq(i).includes(fq(n));
}
function C0e(t, e, n, i = x0e) {
  const r = t.find(s => s.id === n);
  const a = t.filter(s => mq(s, e));
  return (r && mq(r, e) ? [r, ...a.filter(s => s.id !== r.id)] : a).slice(0, Math.max(0, Math.trunc(i)));
}
function M0e(t) {
  const e = new Date(t * 1000);
  const n = i => String(i).padStart(2, "0");
  return `${e.getUTCFullYear()}-${n(e.getUTCMonth() + 1)}-${n(e.getUTCDate())} ${n(e.getUTCHours())}:${n(e.getUTCMinutes())}`;
}
function gq(t) {
  if (t.chartStyle === "bars") {
    return "bars";
  } else if (t.chartStyle === "close-line") {
    return "line";
  } else {
    return "candles";
  }
}
function A0e(t, e) {
  if (e.chartStyle === "heikin-ashi") {
    return xK(t);
  } else if (e.chartStyle === "hlc") {
    return kK(t);
  } else {
    return t;
  }
}
function _q(t, e) {
  const n = A0e(t, e);
  if (e.chartStyle === "close-line") {
    return n.map(i => ({
      time: i.time + Pa,
      value: i.close
    }));
  } else {
    return n.map(i => ({
      time: i.time + Pa,
      open: i.open,
      high: i.high,
      low: i.low,
      close: i.close
    }));
  }
}
function I0e(t, e) {
  const n = Object.keys(t);
  const i = Object.keys(e);
  return n.length === i.length && n.every(r => t[r] === e[r]);
}
function vq(t) {
  return Object.fromEntries(Object.entries(t).map(([e, n]) => [e, {
    enabled: n.enabled,
    parameters: [...n.parameters],
    series: Object.fromEntries(Object.entries(n.series).map(([i, r]) => [i, {
      ...r
    }]))
  }]));
}
function E0e(t, e) {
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
const $0e = new Intl.NumberFormat("en-US", {
  notation: "compact",
  maximumFractionDigits: 2
});
function P0e(t, e) {
  if (Number.isFinite(t)) {
    if (e === "volume" || e === "obv" || Math.abs(t) >= 1000) {
      return $0e.format(t);
    } else if (Math.abs(t) > 0 && Math.abs(t) < 0.01) {
      return t.toFixed(4);
    } else {
      return t.toFixed(2);
    }
  } else {
    return "--";
  }
}
