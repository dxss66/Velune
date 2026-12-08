"use strict";
// Chart engine: series lifecycle, drawing geometry, hit testing and canvas overlays.
class ChartNavigation {
  element;
  getChart;
  redraw;
  options;
  root;
  verticalLocked = true;
  freezeAutoNextFrame = false;
  pendingWheelZoom = null;
  priceAxisBaseWidth = null;
  priceAxisResizeFrame = null;
  priceAxisResizeRange = null;
  tool = null;
  drag = null;
  selection = null;
  measurement = null;
  measurementPane = null;
  measurementGeometry = null;
  measurementSeries = null;
  timeScale;
  resizeObserver;
  frame = null;
  framesRemaining = 0;
  interactionTimer = null;
  destroyed = false;
  activePane = 0;
  menu = null;
  maximized = null;
  collapsed = new Map();
  expandedChart = null;
  constructor(e, n, i, r = {}) {
    this.element = e;
    this.getChart = n;
    this.redraw = i;
    this.options = r;
    this.root = e.parentElement ?? e;
    e.classList.add("trading-chart-navigable");
    e.tabIndex = 0;
    e.setAttribute("aria-label", translateToLanguage("K 线图表"));
    this.root.addEventListener("pointerdown", this.pointerDown, true);
    e.addEventListener("wheel", this.wheel, {
      capture: true,
      passive: false
    });
    this.root.addEventListener("dblclick", this.doubleClick, true);
    e.addEventListener("keydown", this.keyDown);
    this.root.addEventListener("contextmenu", this.contextMenu);
    window.addEventListener("pointermove", this.pointerMove, true);
    window.addEventListener("pointerup", this.pointerEnd, true);
    window.addEventListener("pointercancel", this.pointerEnd, true);
    window.addEventListener("pointerdown", this.outsidePointerDown, true);
    window.addEventListener("blur", this.cancelGesture);
    this.timeScale = n()?.timeScale();
    this.timeScale?.subscribeVisibleLogicalRangeChange(this.viewportChanged);
    this.timeScale?.subscribeSizeChange(this.viewportChanged);
    this.resizeObserver = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(this.viewportChanged);
    this.resizeObserver?.observe(e);
    this.applyVerticalLock();
  }
  getTool() {
    return this.tool;
  }
  setAutoScale(e, n = 0) {
    const i = this.getChart();
    if (i) {
      if (n === 0) {
        this.freezeAutoNextFrame = false;
        this.options.onAutoScaleChange?.(e);
      }
      i.priceScale("right", n).setAutoScale(e);
      if (n === 0 && this.verticalLocked) {
        this.syncAutoScale();
      }
      this.schedule();
    }
  }
  syncAutoScale() {
    const e = this.getChart();
    if (e && this.verticalLocked && !this.selection) {
      this.freezeAutoNextFrame = false;
      const r = e.priceScale("right", 0);
      if (r.options().mode === 0 && this.options.getLockedPriceRange) {
        const a = this.options.getLockedPriceRange(e.timeScale().getVisibleLogicalRange());
        if (a) {
          if (r.options().autoScale) {
            r.setAutoScale(false);
          }
          const o = r.getVisibleRange();
          if (o?.from !== a.from || o.to !== a.to) {
            r.setVisibleRange(a);
          }
        }
      } else if (!r.options().autoScale) {
        r.setAutoScale(true);
      }
      return;
    }
    if (!e || this.options.getAutoScale?.() !== false) {
      this.freezeAutoNextFrame = false;
      return;
    }
    const n = e.panes()[0];
    const i = e.priceScale("right", 0);
    if (!n || !i.options().autoScale) {
      this.freezeAutoNextFrame = false;
      return;
    }
    if (!this.freezeAutoNextFrame) {
      this.freezeAutoNextFrame = true;
      this.schedule(2);
      return;
    }
    this.freezeAutoNextFrame = false;
    if (this.priceSeries(n)?.coordinateToPrice(n.getHeight() / 2) != null) {
      i.setAutoScale(false);
    }
  }
  flushLockedScroll() {
    const e = this.drag?.lockedScroll;
    if (e?.pending == null) {
      return;
    }
    const n = e.pending;
    e.pending = null;
    this.getChart()?.timeScale().scrollToPosition(n, false);
  }
  isVerticalLocked() {
    return this.verticalLocked;
  }
  setVerticalLocked(e) {
    if (this.verticalLocked !== e) {
      this.cancelGesture();
      this.verticalLocked = e;
      this.applyVerticalLock();
    }
  }
  applyVerticalLock() {
    const e = this.getChart();
    e?.applyOptions({
      handleScroll: {
        pressedMouseMove: !this.verticalLocked,
        horzTouchDrag: !this.verticalLocked,
        vertTouchDrag: !this.verticalLocked
      }
    });
    this.freezeAutoNextFrame = false;
    if (this.verticalLocked) {
      this.syncAutoScale();
    } else {
      e?.priceScale("right", 0).setAutoScale(this.options.getAutoScale?.() ?? false);
    }
    this.schedule();
  }
  setTool(e) {
    this.cancelGesture();
    this.tool = e;
    this.root.dataset.chartNavigationTool = e ?? "";
    this.element.dispatchEvent(new CustomEvent("trading-navigation-tool-change"));
    if (e) {
      this.element.focus({
        preventScroll: true
      });
    }
  }
  paneAt(e, n = true) {
    const i = this.getChart();
    return i?.panes().find(r => {
      const a = r.getHTMLElement()?.getBoundingClientRect();
      return a && e.clientY >= a.top && e.clientY < a.bottom && e.clientX >= a.left + (n ? i.priceScale("left", r.paneIndex()).width() : 0) && e.clientX < a.right - (n ? i.priceScale("right", r.paneIndex()).width() : 0);
    });
  }
  pointerDown = e => {
    if (!e.isPrimary) {
      this.cancelGesture();
      return;
    }
    if (e.button !== 0 || this.drag || this.isControl(e.target) || (this.finishPriceAxisResize(), this.flushWheelZoom(), !this.tool && e.target instanceof Element && e.target.closest(".drawing-active, [data-drawing-id], [data-drawing-handle-index]"))) {
      return;
    }
    const n = this.paneAt(e, false);
    if (!n) {
      if (e.target instanceof Node && this.element.contains(e.target)) {
        this.clearMeasurement();
        this.options.onFocus?.(this.activePane);
        this.element.focus({
          preventScroll: true
        });
        this.drag = {
          pointerId: e.pointerId,
          x: e.clientX,
          y: e.clientY,
          scale: null,
          moved: false
        };
        retainRenderGate(this);
      }
      return;
    }
    this.activePane = n.paneIndex();
    this.options.onFocus?.(this.activePane);
    if (e.altKey) {
      this.toggleChartExpansion();
      this.consume(e);
      return;
    }
    this.closeMenu();
    this.element.focus({
      preventScroll: true
    });
    this.clearMeasurement();
    const i = this.paneAt(e);
    const r = this.tool ?? (e.shiftKey && e.pointerType !== "touch" ? "measure" : null);
    this.drag = {
      pointerId: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      scale: i ? this.getChart().priceScale("right", i.paneIndex()) : null,
      moved: false
    };
    retainRenderGate(this);
    const a = this.getChart().priceScale("right", n.paneIndex());
    if (!i && a.options().mode >= 2) {
      const o = a.getVisibleRange();
      if (o) {
        this.drag.axis = {
          scale: a,
          range: o,
          height: n.getHeight(),
          y: e.clientY - n.getHTMLElement().getBoundingClientRect().top
        };
        this.consume(e);
        return;
      }
    }
    if (this.selection?.awaitingClick) {
      this.paintSelection(e);
      this.selection.awaitingClick = false;
      this.consume(e);
      return;
    }
    if (r && i) {
      const o = this.getChart();
      const s = i.getHTMLElement().getBoundingClientRect();
      const c = o.priceScale("right", i.paneIndex());
      const d = document.createElement("div");
      const u = document.createElement("div");
      d.className = r === "zoom" ? "trading-chart-zoom-selection" : "trading-chart-measurement";
      u.className = "trading-chart-measurement-label";
      u.dataset.i18nSkip = "";
      d.append(u);
      if (r === "measure") {
        for (const h of ["horizontal", "vertical"]) {
          const p = document.createElement("span");
          p.className = `trading-chart-measurement-${h}`;
          d.append(p);
        }
      }
      this.selection = {
        pane: i,
        element: d,
        label: u,
        kind: r,
        autoScale: c.options().autoScale,
        awaitingClick: false,
        start: {
          x: e.clientX,
          y: e.clientY
        },
        end: {
          x: e.clientX,
          y: e.clientY
        },
        bounds: {
          left: s.left + o.priceScale("left", i.paneIndex()).width(),
          right: s.right - c.width(),
          top: s.top,
          bottom: s.bottom
        }
      };
      c.setAutoScale(false);
      this.element.append(d);
      this.paintSelection(e);
      this.consume(e);
    } else if (!(e.target instanceof Node) || !this.element.contains(e.target)) {
      this.drag = null;
      releaseRenderGate(this);
    } else if (i && this.verticalLocked) {
      const o = this.getChart().timeScale();
      this.drag.lockedScroll = {
        position: o.scrollPosition(),
        barSpacing: o.options().barSpacing,
        pending: null
      };
      this.consume(e);
    }
  };
  pointerMove = e => {
    if (this.selection?.awaitingClick) {
      this.paintSelection(e);
      return;
    }
    if (!!this.drag && e.pointerId === this.drag.pointerId) {
      if (this.selection) {
        this.paintSelection(e);
        this.consume(e);
        return;
      }
      if (this.drag.lockedScroll) {
        const n = this.drag.lockedScroll;
        n.pending = n.position + (this.drag.x - e.clientX) / n.barSpacing;
        this.consume(e);
        this.schedule();
        return;
      }
      if (this.drag.axis) {
        const n = this.drag.axis;
        const i = Math.max(0.1, (n.height - n.y + (n.height - 1) * 0.2) / (Math.max(0, n.height - n.y - e.clientY + this.drag.y) + (n.height - 1) * 0.2));
        const r = (n.range.from + n.range.to) / 2;
        const a = (n.range.to - n.range.from) * i / 2;
        n.scale.setVisibleRange({
          from: r - a,
          to: r + a
        });
        if (this.activePane === 0) {
          this.options.onAutoScaleChange?.(false);
        }
        this.consume(e);
        this.schedule();
        return;
      }
      if (!this.drag.moved && Math.abs(e.clientY - this.drag.y) >= 4) {
        this.drag.moved = true;
        if (this.drag.scale) {
          this.setAutoScale(false, this.activePane);
        }
      }
      this.schedule();
    }
  };
  pointerEnd = e => {
    if (e.pointerId === this.drag?.pointerId) {
      if (e.type === "pointercancel") {
        this.cancelGesture();
        return;
      }
      this.flushLockedScroll();
      if (!this.selection && !this.drag.lockedScroll && this.activePane === 0 && !this.getChart()?.priceScale("right", 0).options().autoScale) {
        this.options.onAutoScaleChange?.(false);
      }
      if (this.selection) {
        this.paintSelection(e);
        const {
          start: n,
          end: i
        } = this.selection;
        if (Math.hypot(i.x - n.x, i.y - n.y) < 4) {
          this.selection.awaitingClick = true;
          this.drag = null;
          releaseRenderGate(this);
          return;
        }
        if (this.selection.kind === "zoom") {
          this.applySelection();
          if (this.activePane === 0) {
            this.options.onAutoScaleChange?.(false);
          }
        } else {
          this.measurement = this.selection.element;
          this.measurementPane = this.selection.pane;
          this.measurementSeries = this.priceSeries(this.selection.pane) ?? null;
          this.measurementSeries?.subscribeDataChanged(this.clearMeasurement);
        }
        this.finishSelection();
        if (this.measurementPane) {
          this.measurementGeometry = this.measurementViewport();
        }
        this.tool = null;
        this.root.dataset.chartNavigationTool = "";
        this.element.dispatchEvent(new CustomEvent("trading-navigation-tool-change"));
        this.consume(e);
      }
      this.drag = null;
      releaseRenderGate(this);
      this.schedule();
    }
  };
  paintSelection(e) {
    const n = this.selection;
    const i = n.bounds;
    n.end = {
      x: Math.max(i.left, Math.min(i.right, e.clientX)),
      y: Math.max(i.top, Math.min(i.bottom, e.clientY))
    };
    const r = this.selectionRect();
    const a = this.element.getBoundingClientRect();
    Object.assign(n.element.style, {
      left: `${r.left - a.left}px`,
      top: `${r.top - a.top}px`,
      width: `${r.width}px`,
      height: `${r.height}px`
    });
    if (n.kind !== "measure") {
      return;
    }
    const o = this.priceSeries(n.pane);
    const s = o?.coordinateToPrice(n.start.y - i.top);
    const c = o?.coordinateToPrice(n.end.y - i.top);
    const d = this.getChart().timeScale();
    const u = d.coordinateToLogical(n.start.x - i.left);
    const h = d.coordinateToLogical(n.end.x - i.left);
    if (s == null || c == null || u == null || h == null) {
      return;
    }
    const p = Math.round(h) - Math.round(u);
    const f = this.options.getCandles?.() ?? [];
    const m = f.length > 1 ? f[1].time - f[0].time : 0;
    const g = P => {
      const E = Math.round(P);
      const R = Math.max(0, Math.min(f.length - 1, E));
      return (f[R]?.time ?? 0) + (E - R) * m;
    };
    const _ = o.options().priceFormat;
    const y = describeCandleWindow({
      start: {
        time: g(u),
        price: s
      },
      end: {
        time: g(h),
        price: c
      },
      candles: f,
      bars: p,
      precision: _ && "precision" in _ ? _.precision ?? 2 : 2,
      minMove: _?.minMove ?? 0.01
    });
    n.label.textContent = [y.priceText, y.dateText, y.volumeText].join(`
`);
    n.element.classList.toggle("negative", y.delta < 0);
    n.element.classList.toggle("backwards", n.end.x < n.start.x);
    const w = n.end.y > n.start.y;
    n.element.classList.toggle("downward", w);
    const b = Math.max(0, Math.min(1, (i.right - i.left - 8) / n.label.offsetWidth, (i.bottom - i.top - 8) / n.label.offsetHeight));
    const S = n.label.offsetWidth * b;
    const M = n.label.offsetHeight * b;
    const T = Math.max(i.left + 4, Math.min(i.right - S - 4, r.left + (r.width - S) / 2));
    const I = Math.max(i.top + 4, Math.min(i.bottom - M - 4, w ? r.top + r.height + 15 : r.top - M - 15));
    Object.assign(n.label.style, {
      left: `${T - r.left}px`,
      top: `${I - r.top}px`,
      transform: `scale(${b})`
    });
  }
  selectionRect() {
    const {
      start: e,
      end: n
    } = this.selection;
    return {
      left: Math.min(e.x, n.x),
      top: Math.min(e.y, n.y),
      width: Math.abs(n.x - e.x),
      height: Math.abs(n.y - e.y)
    };
  }
  priceSeries(e) {
    return e.getSeries().find(n => (n.options().priceScaleId ?? "right") === "right" && n.coordinateToPrice(0) !== null);
  }
  applySelection() {
    const e = this.getChart();
    const n = this.selection;
    if (!e?.panes().includes(n.pane)) {
      return;
    }
    const i = this.selectionRect();
    if (i.width < 8 || i.height < 8) {
      return;
    }
    const r = e.timeScale();
    const a = r.coordinateToLogical(i.left - n.bounds.left);
    const o = r.coordinateToLogical(i.left + i.width - n.bounds.left);
    const s = this.priceSeries(n.pane);
    if (a === null || o === null || o - a < 2 || !s) {
      return;
    }
    const c = e.priceScale("right", n.pane.paneIndex());
    const d = c.options().mode;
    const u = d >= 2 ? s.dataByIndex(Math.floor(a), 1) : null;
    const h = u ? Number("close" in u ? u.close : "value" in u ? u.value : NaN) : 0;
    if (d >= 2 && (!h || !Number.isFinite(h))) {
      return;
    }
    const p = g => {
      const _ = s.coordinateToPrice(g - n.bounds.top);
      if (_ === null) {
        return NaN;
      } else if (d >= 2) {
        return (_ - h) * 100 / Math.abs(h) + (d === 3 ? 100 : 0);
      } else {
        return _;
      }
    };
    const f = p(i.top);
    const m = p(i.top + i.height);
    if (!![f, m].every(Number.isFinite) && f !== m && (d !== 1 || !!isValidManualPriceRange(n.pane, c, Math.min(f, m), Math.max(f, m)))) {
      r.setVisibleLogicalRange({
        from: a,
        to: o
      });
      if (d !== 1) {
        c.setVisibleRange({
          from: Math.min(f, m),
          to: Math.max(f, m)
        });
      }
      n.autoScale = false;
    }
  }
  finishSelection() {
    const e = this.selection;
    if (e) {
      const n = this.getChart();
      if (n?.panes().includes(e.pane) && e.autoScale) {
        n.priceScale("right", e.pane.paneIndex()).setAutoScale(true);
      }
      if (e.element !== this.measurement) {
        e.element.remove();
      }
    }
    this.selection = null;
  }
  clearMeasurement = () => {
    this.measurementSeries?.unsubscribeDataChanged(this.clearMeasurement);
    this.measurement?.remove();
    this.measurement = null;
    this.measurementSeries = null;
    this.measurementPane = null;
    this.measurementGeometry = null;
  };
  measurementViewport() {
    const e = this.measurementPane;
    const n = this.getChart();
    if (!e || !n?.panes().includes(e)) {
      return null;
    }
    const i = e.getHTMLElement()?.getBoundingClientRect();
    const r = this.measurementSeries;
    if (!i || !r) {
      return null;
    }
    const a = n.priceScale("right", e.paneIndex()).options();
    const o = r.coordinateToPrice(0);
    const s = r.coordinateToPrice(e.getHeight() - 1);
    if (o === null || s === null) {
      return null;
    } else {
      return [i.left, i.top, i.right, i.bottom, a.mode, Number(a.invertScale), o, s];
    }
  }
  viewportChanged = () => {
    this.clearMeasurement();
    this.schedule();
  };
  cancelGesture = () => {
    this.finishPriceAxisResize();
    this.pendingWheelZoom = null;
    this.finishSelection();
    this.drag = null;
    this.clearMeasurement();
    this.closeMenu();
    this.schedule();
    if (this.interactionTimer !== null) {
      clearTimeout(this.interactionTimer);
    }
    this.interactionTimer = null;
    releaseRenderGate(this);
  };
  consume(e) {
    e.preventDefault();
    e.stopPropagation();
  }
  isControl(e) {
    return e instanceof Element && !!e.closest("button, input, textarea, select, [contenteditable=true], [role=menu], [role=dialog]");
  }
  wheel = e => {
    if (this.isControl(e.target) || !Number.isFinite(e.deltaX) || !Number.isFinite(e.deltaY)) {
      return;
    }
    const n = this.getChart();
    if (!n) {
      return;
    }
    const i = this.paneAt(e, false);
    const r = this.paneAt(e);
    const a = e.deltaMode === 1 ? 32 : e.deltaMode === 2 ? this.element.clientHeight : 1;
    const o = i?.getHTMLElement()?.getBoundingClientRect();
    if (i && o && e.clientX >= o.right - n.priceScale("right", i.paneIndex()).width()) {
      this.consume(e);
      if (e.deltaY) {
        this.resizePriceAxis(e.deltaY * a);
      }
      return;
    }
    this.finishPriceAxisResize();
    if (this.interactionTimer === null) {
      this.setTool(null);
    } else {
      clearTimeout(this.interactionTimer);
    }
    retainRenderGate(this);
    this.interactionTimer = setTimeout(() => {
      this.flushWheelZoom();
      this.interactionTimer = null;
      if (!this.drag) {
        releaseRenderGate(this);
      }
    }, 120);
    if (i && !r && e.deltaY) {
      this.flushWheelZoom();
      const c = n.priceScale("right", i.paneIndex());
      const d = Math.exp(Math.max(-1, Math.min(1, e.deltaY * a / 500)));
      if (c.options().mode === 1) {
        const u = this.priceSeries(i);
        const h = i.getHeight();
        const p = c.options().scaleMargins;
        const f = h * p.top;
        const m = h * (1 - p.bottom) - 1;
        const g = (f + m) / 2;
        const _ = (m - f) * d / 2;
        const y = u?.coordinateToPrice(g - _);
        const w = u?.coordinateToPrice(g + _);
        if (y != null && w != null) {
          isValidManualPriceRange(i, c, Math.min(y, w), Math.max(y, w));
        }
      } else {
        const u = c.getVisibleRange();
        if (u) {
          const h = (u.from + u.to) / 2;
          const p = (u.to - u.from) * d / 2;
          c.setVisibleRange({
            from: h - p,
            to: h + p
          });
        }
      }
      if (i.paneIndex() === 0) {
        this.options.onAutoScaleChange?.(false);
      }
      this.consume(e);
    } else if (e.shiftKey && !e.ctrlKey && !e.metaKey) {
      this.pan((e.deltaY || e.deltaX) * a / Math.max(n.timeScale().options().barSpacing, 0.5));
      this.consume(e);
    } else if (e.deltaY) {
      const c = !e.ctrlKey && !e.metaKey && this.options.getScaleAnchor?.() === "right";
      if (n.timeScale().options().rightBarStaysOnScroll !== c) {
        n.timeScale().applyOptions({
          rightBarStaysOnScroll: c
        });
      }
      const d = this.element.getBoundingClientRect();
      const u = e.clientX - d.left - n.priceScale("left", 0).width();
      const h = c ? 1 : Math.max(0, Math.min(1, u / n.timeScale().width()));
      if (this.pendingWheelZoom && this.pendingWheelZoom.anchor !== h) {
        this.flushWheelZoom();
      }
      const p = Math.max(-0.5, Math.min(0.5, e.deltaY * a / 500));
      this.pendingWheelZoom = {
        anchor: h,
        logFactor: Math.max(-20, Math.min(20, (this.pendingWheelZoom?.logFactor ?? 0) + p))
      };
      this.consume(e);
    } else if (e.deltaX) {
      this.pan(e.deltaX * a / Math.max(n.timeScale().options().barSpacing, 0.5));
      this.consume(e);
    }
    this.schedule();
  };
  resizePriceAxis(e) {
    const n = this.getChart();
    if (!n) {
      return;
    }
    this.flushWheelZoom();
    const i = n.options().layout.fontSize;
    const r = Math.max(8, Math.min(24, i * Math.exp(-Math.max(-100, Math.min(100, e)) / 500)));
    if (!(Math.abs(r - i) < 0.001)) {
      this.priceAxisBaseWidth ??= n.priceScale("right", 0).width() / (i / 11);
      this.priceAxisResizeRange ??= n.timeScale().getVisibleLogicalRange();
      n.applyOptions({
        layout: {
          fontSize: r
        },
        rightPriceScale: {
          minimumWidth: Math.ceil(this.priceAxisBaseWidth * r / 11)
        }
      });
      this.root.style.setProperty("--trading-market-axis-font-size", `${r}px`);
      this.root.style.setProperty("--trading-market-price-label-height", `${r * 24 / 11}px`);
      if (this.priceAxisResizeFrame !== null) {
        window.cancelAnimationFrame(this.priceAxisResizeFrame);
      }
      this.priceAxisResizeFrame = window.requestAnimationFrame(() => {
        this.priceAxisResizeFrame = null;
        if (!this.destroyed) {
          this.finishPriceAxisResize();
          this.schedule();
        }
      });
    }
  }
  finishPriceAxisResize() {
    if (this.priceAxisResizeFrame !== null) {
      window.cancelAnimationFrame(this.priceAxisResizeFrame);
    }
    this.priceAxisResizeFrame = null;
    if (!this.destroyed && this.priceAxisResizeRange) {
      this.getChart()?.timeScale().setVisibleLogicalRange(this.priceAxisResizeRange);
    }
    this.priceAxisResizeRange = null;
  }
  pan(e) {
    this.finishPriceAxisResize();
    this.flushWheelZoom();
    this.clearMeasurement();
    const n = this.getChart()?.timeScale();
    const i = n?.getVisibleLogicalRange();
    if (i && Number.isFinite(e)) {
      n.setVisibleLogicalRange({
        from: i.from + e,
        to: i.to + e
      });
    }
    this.schedule();
  }
  zoom(e) {
    if (!!Number.isFinite(e) && !(e <= 0) && e !== 1) {
      this.flushWheelZoom();
      this.setTool(null);
      this.applyZoom(e, this.options.getScaleAnchor?.() === "right" ? 1 : 0.5);
      this.schedule();
    }
  }
  flushWheelZoom() {
    const e = this.pendingWheelZoom;
    this.pendingWheelZoom = null;
    if (e) {
      this.applyZoom(Math.exp(e.logFactor), e.anchor);
    }
  }
  applyZoom(e, n) {
    if (canZoomPriceScale(this.getChart(), e, n, this.options.getCandles?.().length)) {
      this.setAutoScale(true);
    }
  }
  reset() {
    this.setTool(null);
    this.restorePanes();
    this.freezeAutoNextFrame = false;
    const e = this.getChart();
    if (e) {
      this.restoreCollapsedPanes();
      this.options.onAutoScaleChange?.(true);
      e.panes().forEach(n => e.priceScale("right", n.paneIndex()).setAutoScale(true));
      e.timeScale().resetTimeScale();
      e.timeScale().scrollToPosition(e.timeScale().options().rightOffset, false);
      this.schedule();
    }
  }
  setMode(e) {
    this.finishPriceAxisResize();
    this.clearMeasurement();
    const n = this.getChart();
    if (n) {
      if (this.options.onPriceModeChange) {
        this.options.onPriceModeChange(e === 1 ? "logarithmic" : e === 2 ? "percentage" : "linear");
      } else {
        n.priceScale("right", 0).applyOptions({
          mode: e,
          autoScale: true
        });
      }
      this.schedule();
    }
  }
  keyDown = e => {
    if (e.defaultPrevented || this.isControl(e.target) || e.isComposing) {
      return;
    }
    const n = this.getChart();
    if (!n) {
      return;
    }
    const i = e.key.toLowerCase();
    const r = e.ctrlKey || e.metaKey;
    if (i === "escape" && (this.tool || this.selection || this.measurement || this.menu)) {
      this.setTool(null);
    } else if (e.altKey && !r && i === "r") {
      this.reset();
    } else if (e.altKey && !r && i === "enter") {
      this.toggleChartExpansion();
    } else if (e.altKey && !r && i === "l") {
      this.setMode(n.priceScale("right", 0).options().mode === 1 ? 0 : 1);
    } else if (e.altKey && !r && i === "p") {
      this.setMode(n.priceScale("right", 0).options().mode === 2 ? 0 : 2);
    } else if (e.altKey && !r && i === "i") {
      this.clearMeasurement();
      const a = n.priceScale("right", this.activePane);
      a.applyOptions({
        invertScale: !a.options().invertScale
      });
    } else if (!e.altKey && !e.shiftKey && (i === "arrowleft" || i === "arrowright")) {
      this.pan((i === "arrowleft" ? -1 : 1) * (r ? 10 : 1));
    } else if (r && !e.altKey && !e.shiftKey && (i === "arrowup" || i === "arrowdown")) {
      this.zoom(i === "arrowup" ? 0.8 : 1.25);
    } else {
      return;
    }
    this.consume(e);
    this.schedule();
  };
  doubleClick = e => {
    if (e.target instanceof Element && e.target.closest(".trading-drawing-layer.drawing-active") || e.target instanceof Element && e.target.closest(".trading-drawing-layer") && document.elementFromPoint(e.clientX, e.clientY)?.closest("[data-drawing-id]")) {
      return;
    }
    const n = this.paneAt(e);
    const i = !n && this.paneAt(e, false);
    if (i && !this.isControl(e.target)) {
      this.flushWheelZoom();
      this.setAutoScale(true, i.paneIndex());
      this.consume(e);
      return;
    }
    if (n && !this.isControl(e.target) && !this.tool && (!(e.target instanceof Element) || !e.target.closest("[data-drawing-id]"))) {
      const r = this.getChart();
      if (r.panes().length > 1) {
        if (e.ctrlKey || e.metaKey) {
          if (this.maximized) {
            this.restorePanes();
          }
          const a = this.collapsed.get(n);
          const o = r.panes().reduce((s, c) => s + c.getHeight(), 0);
          if (a !== undefined) {
            n.setHeight(Math.round(a * o));
            this.collapsed.delete(n);
          } else {
            this.collapsed.set(n, n.getHeight() / Math.max(1, o));
            n.setHeight(30);
          }
        } else if (this.maximized) {
          this.restorePanes();
        } else {
          this.maximized = {
            pane: n,
            factors: new Map(r.panes().map(a => [a, a.getStretchFactor()]))
          };
          r.panes().forEach(a => a.setStretchFactor(a === n ? 1 : 0));
        }
        this.consume(e);
      }
    }
    this.schedule();
  };
  restorePanes() {
    for (const [e, n] of this.maximized?.factors ?? []) {
      if (this.getChart()?.panes().includes(e)) {
        e.setStretchFactor(n);
      }
    }
    this.maximized = null;
  }
  restoreCollapsedPanes() {
    const e = this.getChart()?.panes() ?? [];
    const n = e.reduce((i, r) => i + r.getHeight(), 0);
    for (const [i, r] of this.collapsed) {
      if (e.includes(i)) {
        i.setHeight(Math.round(n * r));
      }
    }
    this.collapsed.clear();
  }
  restoreLayout() {
    this.restorePanes();
    this.restoreCollapsedPanes();
    if (this.expandedChart) {
      this.toggleChartExpansion();
    }
  }
  toggleChartExpansion() {
    if (this.expandedChart) {
      this.expandedChart.classList.remove("trading-chart-expanded");
      this.expandedChart.parentElement?.classList.remove("trading-chart-has-expanded");
      this.expandedChart = null;
    } else {
      const e = this.element.closest(".trading-market-primary-pane, .trading-market-split-pane");
      if (!e?.parentElement?.classList.contains("trading-market-chart-grid")) {
        return;
      }
      e.parentElement.querySelectorAll(".trading-chart-expanded").forEach(n => n.classList.remove("trading-chart-expanded"));
      e.parentElement.classList.add("trading-chart-has-expanded");
      e.classList.add("trading-chart-expanded");
      this.expandedChart = e;
    }
    this.schedule();
  }
  runAction(e, n = this.activePane) {
    this.clearMeasurement();
    const i = this.getChart();
    if (!i) {
      return;
    }
    this.activePane = Math.min(this.activePane, i.panes().length - 1);
    const r = i.priceScale("right", Math.min(n, i.panes().length - 1));
    if (e === "reset") {
      this.reset();
    } else if (e === "auto") {
      this.setAutoScale(!r.options().autoScale, n);
    } else if (e === "log") {
      this.setMode(i.priceScale("right", 0).options().mode === 1 ? 0 : 1);
    } else if (e === "percent") {
      this.setMode(i.priceScale("right", 0).options().mode === 2 ? 0 : 2);
    } else if (e === "invert") {
      r.applyOptions({
        invertScale: !r.options().invertScale
      });
    } else if (e === "zoom-in") {
      this.zoom(0.8);
    } else if (e === "zoom-out") {
      this.zoom(1.25);
    } else if (e === "left" || e === "right") {
      this.pan(e === "left" ? -10 : 10);
    }
    this.closeMenu();
    this.schedule();
  }
  contextMenu = e => {
    const n = this.paneAt(e, false);
    if (!n || this.isControl(e.target) || e.defaultPrevented) {
      return;
    }
    this.consume(e);
    this.setTool(null);
    this.activePane = n.paneIndex();
    this.options.onFocus?.(this.activePane);
    const i = document.createElement("div");
    i.className = "trading-chart-navigation-menu";
    i.setAttribute("role", "menu");
    const r = [["reset", "重置图表（Alt + R）"]];
    if (this.activePane !== 0) {
      r.push(["auto", "自动适配副图"]);
    }
    if (this.activePane === 0) {
      r.push(["log", "对数坐标（Alt + L）"], ["percent", "百分比坐标（Alt + P）"]);
    }
    r.push(["invert", "反转坐标（Alt + I）"]);
    for (const [o, s] of r) {
      const c = document.createElement("button");
      c.type = "button";
      c.textContent = translateToLanguage(s);
      c.setAttribute("role", o === "reset" ? "menuitem" : "menuitemcheckbox");
      const d = this.getChart().priceScale("right", this.activePane).options();
      if (o !== "reset") {
        c.setAttribute("aria-checked", String(o === "auto" ? d.autoScale : o === "log" ? d.mode === 1 : o === "percent" ? d.mode === 2 : d.invertScale));
      }
      c.addEventListener("click", () => {
        this.runAction(o);
        this.element.focus();
      });
      i.append(c);
    }
    i.addEventListener("keydown", o => {
      const s = Array.from(i.querySelectorAll("button"));
      const c = s.indexOf(document.activeElement);
      if (o.key === "Escape") {
        this.closeMenu();
        this.element.focus();
      } else if (o.key === "ArrowDown" || o.key === "ArrowUp") {
        s[(c + (o.key === "ArrowDown" ? 1 : -1) + s.length) % s.length].focus();
      } else {
        return;
      }
      this.consume(o);
    });
    this.element.append(i);
    this.menu = i;
    const a = this.element.getBoundingClientRect();
    i.style.left = `${Math.max(0, Math.min(e.clientX - a.left, a.width - i.offsetWidth))}px`;
    i.style.top = `${Math.max(0, Math.min(e.clientY - a.top, a.height - i.offsetHeight))}px`;
    i.querySelector("button")?.focus();
  };
  closeMenu() {
    this.menu?.remove();
    this.menu = null;
  }
  outsidePointerDown = e => {
    const n = e.target instanceof Element ? e.target.closest("[data-drawing-action]") : null;
    if (!n || n.dataset.drawingAction !== "measure" && n.dataset.drawingAction !== "zoom-in" || !n.closest("[data-drawing-toolbar]") || !this.element.closest("[data-trading-market-workspace]")?.contains(n)) {
      if (e.target instanceof Node && !this.root.contains(e.target)) {
        this.cancelGesture();
        if (this.tool) {
          this.setTool(null);
        }
      }
    }
  };
  schedule = (e = 2) => {
    if (this.destroyed || (this.framesRemaining = Math.max(this.framesRemaining, e), this.frame !== null)) {
      return;
    }
    const n = () => {
      if (this.destroyed) {
        return;
      }
      runWithBatchedUpdates(this.getChart(), () => {
        this.flushWheelZoom();
        this.flushLockedScroll();
        this.syncAutoScale();
      });
      this.redraw();
      if (this.measurement) {
        const r = this.measurementViewport();
        const a = this.measurementGeometry;
        if (!r || !a || r.some((o, s) => !Number.isFinite(o) || Math.abs(o - a[s]) > Math.max(Math.abs(o), Math.abs(a[s]), Number.MIN_VALUE) * 1e-10)) {
          this.clearMeasurement();
        }
      }
      const i = this.getChart();
      if (i?.panes().length) {
        this.activePane = Math.min(this.activePane, i.panes().length - 1);
      }
      this.frame = null;
      if (--this.framesRemaining > 0) {
        this.frame = window.requestAnimationFrame(n);
      }
    };
    this.frame = window.requestAnimationFrame(n);
  };
  destroy() {
    if (this.priceAxisResizeFrame !== null) {
      window.cancelAnimationFrame(this.priceAxisResizeFrame);
    }
    this.destroyed = true;
    this.cancelGesture();
    this.restoreLayout();
    this.timeScale?.unsubscribeVisibleLogicalRangeChange(this.viewportChanged);
    this.timeScale?.unsubscribeSizeChange(this.viewportChanged);
    this.resizeObserver?.disconnect();
    if (this.frame !== null) {
      window.cancelAnimationFrame(this.frame);
    }
    this.frame = null;
    this.root.removeEventListener("pointerdown", this.pointerDown, true);
    this.element.removeEventListener("wheel", this.wheel, true);
    this.root.removeEventListener("dblclick", this.doubleClick, true);
    this.element.removeEventListener("keydown", this.keyDown);
    this.root.removeEventListener("contextmenu", this.contextMenu);
    window.removeEventListener("pointermove", this.pointerMove, true);
    window.removeEventListener("pointerup", this.pointerEnd, true);
    window.removeEventListener("pointercancel", this.pointerEnd, true);
    window.removeEventListener("pointerdown", this.outsidePointerDown, true);
    window.removeEventListener("blur", this.cancelGesture);
    delete this.root.dataset.chartNavigationTool;
    this.element.classList.remove("trading-chart-navigable");
  }
}
const SUB_INDICATOR_CATALOG = [{
  id: "volume",
  label: "VOLUME",
  name: "成交量",
  parameters: "MA(5,10)"
}, {
  id: "macd",
  label: "MACD",
  name: "指数平滑异同移动平均线",
  parameters: "12,26,9"
}, {
  id: "rsi",
  label: "RSI",
  name: "相对强弱指标",
  parameters: "14"
}, {
  id: "kdj",
  label: "KDJ",
  name: "随机指标",
  parameters: "9,3,3"
}, {
  id: "stoch",
  label: "STOCH",
  name: "随机震荡指标",
  parameters: "14,3,3"
}, {
  id: "cci",
  label: "CCI",
  name: "顺势指标",
  parameters: "20"
}, {
  id: "atr",
  label: "ATR",
  name: "平均真实波幅",
  parameters: "14"
}, {
  id: "adx",
  label: "ADX",
  name: "平均趋向指标",
  parameters: "14"
}, {
  id: "momentum",
  label: "MOM",
  name: "动量指标",
  parameters: "10"
}, {
  id: "roc",
  label: "ROC",
  name: "变动率指标",
  parameters: "12"
}, {
  id: "obv",
  label: "OBV",
  name: "能量潮",
  parameters: ""
}, {
  id: "mfi",
  label: "MFI",
  name: "资金流量指标",
  parameters: "14"
}, {
  id: "willr",
  label: "W%R",
  name: "威廉指标",
  parameters: "14"
}];
const Vp = "#2EBD85";
const wk = "#F6465D";
const Vt = {
  cyan: "#22b8cf",
  amber: "#e5ad25",
  purple: "#8b5cf6",
  blue: "#3b82f6",
  pink: "#ec4899",
  green: Vp,
  red: wk
};
const Us = t => new Array(t).fill(Number.NaN);
const Sn = t => Number.isFinite(t);
const a_e = t => t.map(e => Number(e.volume || 0));
const o_e = t => t.map(e => e.close);
function C0(t, e) {
  const n = Us(t.length);
  if (e <= 0) {
    return n;
  }
  for (let i = e - 1; i < t.length; i += 1) {
    const r = t.slice(i - e + 1, i + 1);
    if (r.every(Sn)) {
      n[i] = r.reduce((a, o) => a + o, 0) / e;
    }
  }
  return n;
}
function t$(t, e) {
  const n = Us(t.length);
  if (e <= 0) {
    return n;
  }
  const i = t.findIndex(Sn);
  if (i < 0 || t.length - i < e) {
    return n;
  }
  const r = t.slice(i, i + e);
  if (!r.every(Sn)) {
    return n;
  }
  const a = i + e - 1;
  n[a] = r.reduce((s, c) => s + c, 0) / e;
  const o = 2 / (e + 1);
  for (let s = a + 1; s < t.length; s += 1) {
    if (Sn(t[s])) {
      n[s] = t[s] * o + n[s - 1] * (1 - o);
    }
  }
  return n;
}
function Vy(t, e) {
  const n = Us(t.length);
  const i = t.findIndex(Sn);
  if (i < 0 || t.length - i < e) {
    return n;
  }
  const r = t.slice(i, i + e);
  if (!r.every(Sn)) {
    return n;
  }
  const a = i + e - 1;
  n[a] = r.reduce((o, s) => o + s, 0) / e;
  for (let o = a + 1; o < t.length; o += 1) {
    if (Sn(t[o])) {
      n[o] = (n[o - 1] * (e - 1) + t[o]) / e;
    }
  }
  return n;
}
function s_e(t, e = 12, n = 26, i = 9) {
  const r = t$(t, e);
  const a = t$(t, n);
  const o = t.map((d, u) => Sn(r[u]) && Sn(a[u]) ? r[u] - a[u] : Number.NaN);
  const s = t$(o, i);
  const c = o.map((d, u) => Sn(d) && Sn(s[u]) ? d - s[u] : Number.NaN);
  return {
    macd: o,
    signal: s,
    histogram: c
  };
}
function l_e(t, e = 14) {
  const n = Us(t.length);
  if (t.length <= e) {
    return n;
  }
  let i = 0;
  let r = 0;
  for (let c = 1; c <= e; c += 1) {
    const d = t[c] - t[c - 1];
    i += Math.max(d, 0);
    r += Math.max(-d, 0);
  }
  let a = i / e;
  let o = r / e;
  const s = () => a === 0 && o === 0 ? 50 : o === 0 ? 100 : 100 - 100 / (1 + a / o);
  n[e] = s();
  for (let c = e + 1; c < t.length; c += 1) {
    const d = t[c] - t[c - 1];
    a = (a * (e - 1) + Math.max(d, 0)) / e;
    o = (o * (e - 1) + Math.max(-d, 0)) / e;
    n[c] = s();
  }
  return n;
}
function l5(t, e) {
  const n = Us(t.length);
  const i = Us(t.length);
  for (let r = e - 1; r < t.length; r += 1) {
    const a = t.slice(r - e + 1, r + 1);
    n[r] = Math.max(...a.map(o => o.high));
    i[r] = Math.min(...a.map(o => o.low));
  }
  return {
    highest: n,
    lowest: i
  };
}
function c_e(t, e = 9, n = 3, i = 3) {
  const {
    highest: r,
    lowest: a
  } = l5(t, e);
  const o = Us(t.length);
  const s = Us(t.length);
  const c = Us(t.length);
  let d = 50;
  let u = 50;
  for (let h = e - 1; h < t.length; h += 1) {
    const p = r[h] - a[h];
    const f = p === 0 ? 50 : (t[h].close - a[h]) / p * 100;
    d = ((n - 1) * d + f) / n;
    u = ((i - 1) * u + d) / i;
    o[h] = d;
    s[h] = u;
    c[h] = d * 3 - u * 2;
  }
  return {
    k: o,
    d: s,
    j: c
  };
}
function d_e(t, e = 14, n = 3, i = 3) {
  const {
    highest: r,
    lowest: a
  } = l5(t, e);
  const o = t.map((d, u) => {
    if (!Sn(r[u]) || !Sn(a[u])) {
      return Number.NaN;
    }
    const h = r[u] - a[u];
    if (h === 0) {
      return 50;
    } else {
      return (d.close - a[u]) / h * 100;
    }
  });
  const s = C0(o, n);
  const c = C0(s, i);
  return {
    k: s,
    d: c
  };
}
function u_e(t, e = 14) {
  const n = t.map((i, r) => r === 0 ? i.high - i.low : Math.max(i.high - i.low, Math.abs(i.high - t[r - 1].close), Math.abs(i.low - t[r - 1].close)));
  return Vy(n, e);
}
function h_e(t, e = 14) {
  const n = t.map((h, p) => p === 0 ? h.high - h.low : Math.max(h.high - h.low, Math.abs(h.high - t[p - 1].close), Math.abs(h.low - t[p - 1].close)));
  const i = t.map((h, p) => {
    if (p === 0) {
      return 0;
    }
    const f = h.high - t[p - 1].high;
    const m = t[p - 1].low - h.low;
    if (f > m && f > 0) {
      return f;
    } else {
      return 0;
    }
  });
  const r = t.map((h, p) => {
    if (p === 0) {
      return 0;
    }
    const f = h.high - t[p - 1].high;
    const m = t[p - 1].low - h.low;
    if (m > f && m > 0) {
      return m;
    } else {
      return 0;
    }
  });
  const a = Vy(n, e);
  const o = Vy(i, e);
  const s = Vy(r, e);
  const c = a.map((h, p) => Sn(h) && h !== 0 ? o[p] / h * 100 : Number.NaN);
  const d = a.map((h, p) => Sn(h) && h !== 0 ? s[p] / h * 100 : Number.NaN);
  const u = c.map((h, p) => {
    const f = d[p];
    const m = h + f;
    if (Sn(h) && Sn(f) && m !== 0) {
      return Math.abs(h - f) / m * 100;
    } else {
      return Number.NaN;
    }
  });
  return {
    adx: Vy(u, e),
    positiveDi: c,
    negativeDi: d
  };
}
function p_e(t, e = 20) {
  const n = t.map(r => (r.high + r.low + r.close) / 3);
  const i = C0(n, e);
  return n.map((r, a) => {
    if (!Sn(i[a])) {
      return Number.NaN;
    }
    const s = n.slice(a - e + 1, a + 1).reduce((c, d) => c + Math.abs(d - i[a]), 0) / e;
    if (s === 0) {
      return 0;
    } else {
      return (r - i[a]) / (s * 0.015);
    }
  });
}
function f_e(t) {
  let e = 0;
  return t.map((n, i) => {
    if (i > 0) {
      if (n.close > t[i - 1].close) {
        e += Number(n.volume || 0);
      } else if (n.close < t[i - 1].close) {
        e -= Number(n.volume || 0);
      }
    }
    return e;
  });
}
function m_e(t, e = 14) {
  const n = t.map(a => (a.high + a.low + a.close) / 3);
  const i = t.map((a, o) => n[o] * Number(a.volume || 0));
  const r = Us(t.length);
  for (let a = e; a < t.length; a += 1) {
    let o = 0;
    let s = 0;
    for (let c = a - e + 1; c <= a; c += 1) {
      if (n[c] > n[c - 1]) {
        o += i[c];
      } else if (n[c] < n[c - 1]) {
        s += i[c];
      }
    }
    r[a] = o === 0 && s === 0 ? 50 : s === 0 ? 100 : 100 - 100 / (1 + o / s);
  }
  return r;
}
function g_e(t, e = 14) {
  const {
    highest: n,
    lowest: i
  } = l5(t, e);
  return t.map((r, a) => {
    if (!Sn(n[a]) || !Sn(i[a])) {
      return Number.NaN;
    }
    const o = n[a] - i[a];
    if (o === 0) {
      return -50;
    } else {
      return (n[a] - r.close) / o * -100;
    }
  });
}
function __e(t, e) {
  return t.map((n, i) => i >= e ? n - t[i - e] : Number.NaN);
}
function v_e(t, e) {
  return t.map((n, i) => i >= e && t[i - e] !== 0 ? (n / t[i - e] - 1) * 100 : Number.NaN);
}
function y_e(t) {
  const e = SUB_INDICATOR_CATALOG.find(n => n.id === t);
  if (!e) {
    throw new Error(`Unknown trading indicator: ${t}`);
  }
  return e;
}
function Sb(t, e, n = [], i) {
  const r = y_e(t);
  const a = (d, u, h = {}) => {
    const p = Number(n[d]);
    const f = h.min ?? 1;
    const m = h.max ?? 10000;
    const g = Number.isFinite(p) ? Math.min(Math.max(p, f), m) : u;
    if (h.integer === false) {
      return g;
    } else {
      return Math.round(g);
    }
  };
  const o = (d, u, h, p) => ({
    key: d,
    label: u,
    color: h,
    type: "line",
    values: p,
    priceFormat: "price"
  });
  if (t === "volume") {
    const d = a_e(e);
    i?.update(d, e);
    const u = a(0, 5);
    const h = a(1, 10);
    return {
      definition: r,
      series: [{
        key: "volume",
        label: "VOL",
        color: Vt.green,
        type: "histogram",
        values: d,
        colors: e.map(p => p.close >= p.open ? Vp : wk),
        priceFormat: "volume"
      }, o("ma5", `MA${u}`, Vt.cyan, i?.sma(u, true) ?? C0(d, u)), o("ma10", `MA${h}`, Vt.amber, i?.sma(h, true) ?? C0(d, h))]
    };
  }
  const s = o_e(e);
  if (t === "macd") {
    const d = a(0, 12);
    const u = a(1, 26);
    const h = a(2, 9);
    const p = s_e(s, d, u, h);
    return {
      definition: r,
      series: [o("dif", "DIF", Vt.cyan, p.macd), o("dea", "DEA", Vt.amber, p.signal), {
        key: "histogram",
        label: "MACD",
        color: Vt.green,
        type: "histogram",
        values: p.histogram,
        colors: p.histogram.map(f => f >= 0 ? Vp : wk),
        priceFormat: "price"
      }],
      referenceLines: [{
        value: 0,
        color: "rgba(123, 135, 151, 0.45)"
      }]
    };
  }
  if (t === "rsi") {
    const d = a(0, 14);
    return {
      definition: r,
      series: [o("rsi", "RSI", Vt.purple, l_e(s, d))],
      referenceLines: [{
        value: 70,
        color: "rgba(239, 83, 80, 0.5)"
      }, {
        value: 50,
        color: "rgba(123, 135, 151, 0.45)"
      }, {
        value: 30,
        color: "rgba(22, 168, 115, 0.5)"
      }]
    };
  }
  if (t === "kdj") {
    const d = c_e(e, a(0, 9), a(1, 3), a(2, 3));
    return {
      definition: r,
      series: [o("k", "K", Vt.cyan, d.k), o("d", "D", Vt.amber, d.d), o("j", "J", Vt.purple, d.j)],
      referenceLines: [{
        value: 80,
        color: "rgba(239, 83, 80, 0.5)"
      }, {
        value: 50,
        color: "rgba(123, 135, 151, 0.45)"
      }, {
        value: 20,
        color: "rgba(22, 168, 115, 0.5)"
      }]
    };
  }
  if (t === "stoch") {
    const d = d_e(e, a(0, 14), a(1, 3), a(2, 3));
    return {
      definition: r,
      series: [o("k", "%K", Vt.cyan, d.k), o("d", "%D", Vt.amber, d.d)],
      referenceLines: [{
        value: 80,
        color: "rgba(239, 83, 80, 0.5)"
      }, {
        value: 20,
        color: "rgba(22, 168, 115, 0.5)"
      }]
    };
  }
  if (t === "cci") {
    const d = a(0, 20);
    return {
      definition: r,
      series: [o("cci", "CCI", Vt.purple, p_e(e, d))],
      referenceLines: [{
        value: 100,
        color: "rgba(239, 83, 80, 0.5)"
      }, {
        value: -100,
        color: "rgba(22, 168, 115, 0.5)"
      }]
    };
  }
  if (t === "atr") {
    const d = a(0, 14);
    return {
      definition: r,
      series: [o("atr", "ATR", Vt.amber, u_e(e, d))]
    };
  }
  if (t === "adx") {
    const d = h_e(e, a(0, 14));
    return {
      definition: r,
      series: [o("adx", "ADX", Vt.amber, d.adx), o("positiveDi", "+DI", Vt.green, d.positiveDi), o("negativeDi", "-DI", Vt.red, d.negativeDi)],
      referenceLines: [{
        value: 25,
        color: "rgba(123, 135, 151, 0.5)"
      }]
    };
  }
  if (t === "momentum") {
    const d = a(0, 10);
    return {
      definition: r,
      series: [o("momentum", "MOM", Vt.blue, __e(s, d))],
      referenceLines: [{
        value: 0,
        color: "rgba(123, 135, 151, 0.45)"
      }]
    };
  }
  if (t === "roc") {
    const d = a(0, 12);
    return {
      definition: r,
      series: [o("roc", "ROC", Vt.pink, v_e(s, d))],
      referenceLines: [{
        value: 0,
        color: "rgba(123, 135, 151, 0.45)"
      }]
    };
  }
  if (t === "obv") {
    return {
      definition: r,
      series: [o("obv", "OBV", Vt.blue, f_e(e))]
    };
  }
  if (t === "mfi") {
    const d = a(0, 14);
    return {
      definition: r,
      series: [o("mfi", "MFI", Vt.green, m_e(e, d))],
      referenceLines: [{
        value: 80,
        color: "rgba(239, 83, 80, 0.5)"
      }, {
        value: 20,
        color: "rgba(22, 168, 115, 0.5)"
      }]
    };
  }
  const c = a(0, 14);
  return {
    definition: r,
    series: [o("willr", "W%R", Vt.cyan, g_e(e, c))],
    referenceLines: [{
      value: -20,
      color: "rgba(239, 83, 80, 0.5)"
    }, {
      value: -80,
      color: "rgba(22, 168, 115, 0.5)"
    }]
  };
}
const v7 = [[0, "#808080"], [0.236, "#f23645"], [0.382, "#ff9800"], [0.5, "#4caf50"], [0.618, "#089981"], [0.786, "#00bcd4"], [1, "#808080"], [1.618, "#2962ff"], [2.618, "#f23645"], [3.618, "#9c27b0"], [4.236, "#e91e63"], [1.272, "#ff9800"], [1.414, "#f23645"], [2.272, "#ff9800"], [2.414, "#4caf50"], [2, "#089981"], [3, "#00bcd4"], [3.272, "#808080"], [3.414, "#2962ff"], [4, "#f23645"], [4.272, "#9c27b0"], [4.414, "#e91e63"]];
const Gy = ["seconds", "minutes", "hours", "days", "weeks", "months"];
const b_e = [0, 1, 2, 3, 5, 8, 13, 21, 34, 55, 89].map(t => [t, t === 0 ? "#808080" : "#2962ff"]);
const w_e = [[1, "#808080"], [0.75, "#2962ff"], [0.618, "#089981"], [0.5, "#4caf50"], [0.382, "#00bcd4"], [0.25, "#ff9800"], [0, "#808080"]];
const S_e = [[0, "#808080"], [0.382, "#f23645"], [0.618, "#4caf50"], [1, "#089981"], [1.618, "#00bcd4"], [2.618, "#2962ff"], [3.618, "#9c27b0"], [4.236, "#e91e63"]];
const x_e = [[0.236, "#f23645"], [0.382, "#ff9800"], [0.5, "#089981"], [0.618, "#4caf50"], [0.786, "#00bcd4"], [1, "#808080"], [1.618, "#2962ff"], [2.618, "#e91e63"], [3.618, "#2962ff"], [4.236, "#e91e63"], [4.618, "#f23645"]];
const k_e = [[0, "#2962ff"], [0.25, "#00bcd4"], [0.5, "#f23645"], [0.75, "#00bcd4"], [1, "#2962ff"]];
const T_e = [[0, "#808080"], [0.25, "#ff9800"], [0.382, "#00bcd4"], [0.5, "#4caf50"], [0.618, "#089981"], [0.75, "#2962ff"], [1, "#808080"]];
const C_e = [[0, "#808080"], [1, "#ff9800"], [2, "#00bcd4"], [3, "#4caf50"], [4, "#089981"], [5, "#2962ff"]];
const M_e = [[8, "#f23645"], [4, "#e91e63"], [3, "#9c27b0"], [2, "#2962ff"], [1, "#00bcd4"], [0.5, "#089981"], [1 / 3, "#4caf50"], [0.25, "#089981"], [0.125, "#ff9800"]];
const n$ = [59, 59, 24, 366, 52, 12];
const $h = (t, e, n, i) => typeof t == "number" && Number.isFinite(t) && t >= n && t <= i ? t : e;
const bL = (t, e) => t === "solid" || t === "dashed" || t === "dotted" ? t : e;
const z1 = t => t && typeof t == "object" && !Array.isArray(t) ? t : {};
function gp(t, e) {
  const n = z1(t);
  const i = z1(n.visibility);
  const r = e === "fib-time-zone";
  const a = e === "gann-fan" ? M_e : e?.startsWith("gann-square") ? C_e : e === "gann-box" ? T_e : e === "pitchfan" ? k_e : e === "fib-wedge" ? v7.filter(([o]) => o > 0 && o <= 1) : r ? b_e : e === "fib-speed-fan" ? w_e : e === "fib-trend-time" ? S_e : ["fib-circles", "fib-speed-arcs"].includes(e ?? "") ? x_e : v7;
  return {
    gannFanVisible: n.gannFanVisible !== false,
    gannArcsVisible: n.gannArcsVisible !== false,
    fullCircles: n.fullCircles === true,
    counterclockwise: n.counterclockwise === true,
    name: typeof n.name == "string" ? n.name.trim().slice(0, 80) : "",
    levels: a.map(([o, s], c) => {
      const d = z1(n.levels?.[c]);
      return {
        value: $h(d.value, o, -1000, 1000),
        color: normalizeHexColor(d.color) ?? s,
        enabled: typeof d.enabled == "boolean" ? d.enabled : c < 11
      };
    }),
    trendVisible: n.trendVisible !== false,
    trendColor: normalizeHexColor(n.trendColor) ?? (e === "fib-speed-fan" ? "#153899cc" : e === "fib-spiral" ? "#00bcd4" : e === "pitchfan" ? "#f23645" : "#808080"),
    trendWidth: $h(n.trendWidth, r || e === "fib-speed-fan" ? 1 : 2, 0.5, 8),
    trendStyle: bL(n.trendStyle, ["fib-speed-fan", "fib-spiral", "fib-wedge", "pitchfan"].includes(e ?? "") ? "solid" : "dashed"),
    lineWidth: $h(n.lineWidth, 2, 0.5, 8),
    lineStyle: bL(n.lineStyle, "solid"),
    extendLeft: n.extendLeft === true,
    extendRight: n.extendRight === true,
    fillVisible: typeof n.fillVisible == "boolean" ? n.fillVisible : !r,
    fillOpacity: $h(n.fillOpacity, 0.2, 0, 1),
    showPrices: typeof n.showPrices == "boolean" ? n.showPrices : !r && e !== "fib-speed-fan",
    showLevels: n.showLevels !== false,
    visibility: Object.fromEntries(Gy.map((o, s) => {
      const c = z1(i[o]);
      const d = Math.round($h(c.min, 1, 1, n$[s]));
      const u = Math.round($h(c.max, n$[s], 1, n$[s]));
      return [o, {
        enabled: c.enabled !== false,
        min: Math.min(d, u),
        max: Math.max(d, u)
      }];
    }))
  };
}
function fo(t) {
  const e = gp(t.fibonacci, t.tool);
  if (normalizeHexColor(t.color)) {
    e.levels.forEach(n => {
      n.color = t.color;
    });
    e.trendColor = t.color;
  }
  if (t.lineWidth !== undefined) {
    e.lineWidth = $h(t.lineWidth, e.lineWidth, 0.5, 8);
  }
  if (t.lineStyle) {
    e.lineStyle = bL(t.lineStyle, e.lineStyle);
  }
  return e;
}
function y7(t, e) {
  const n = /^(\d+)([smhdwMy]|D|W)?$/.exec(e);
  if (!n) {
    return true;
  }
  const i = n[2] || "m";
  const r = {
    s: "seconds",
    m: "minutes",
    h: "hours",
    d: "days",
    D: "days",
    w: "weeks",
    W: "weeks",
    M: "months",
    y: "months"
  }[i];
  const a = Number(n[1]) * (i === "y" ? 12 : 1);
  const o = i === "m" && a >= 60 && a % 60 === 0 ? "hours" : r;
  const s = o === "hours" && i === "m" ? a / 60 : a;
  const c = gp(t).visibility[o];
  return c.enabled && s >= c.min && s <= c.max;
}
function A_e(t, e, n, i, r) {
  const a = fo(t);
  const o = Math.hypot(n.x - e.x, n.y - e.y) >= 3;
  const s = a.extendLeft ? 0 : Math.min(e.x, n.x);
  const c = a.extendRight ? i.width : Math.max(e.x, n.x);
  const d = t.points[0].price;
  const u = t.points.at(-1).price;
  const h = a.levels.filter(p => p.enabled && (o || p.value === 1)).map(p => {
    const f = u + (d - u) * p.value;
    return {
      ...p,
      price: f,
      y: r(f)
    };
  }).filter(p => p.y !== null && Number.isFinite(p.y)).sort((p, f) => f.value - p.value);
  return {
    options: a,
    expanded: o,
    left: s,
    right: c,
    levels: h
  };
}
function I_e(t, e, n, i, r, a, o = 1) {
  const {
    options: s,
    expanded: c,
    left: d,
    right: u,
    levels: h
  } = A_e(t, e, n, i, r);
  const p = (M, T) => `stroke-width="${M}" vector-effect="non-scaling-stroke"${T === "solid" ? "" : ` stroke-dasharray="${T === "dashed" ? "5 5" : "2 4"}"`}`;
  const f = (M, T, I, P, E, R) => `<line class="${R}" x1="${M.x}" y1="${M.y}" x2="${T.x}" y2="${T.y}" stroke="${I}" ${p(P, E)} opacity="${o}"/>`;
  const m = Math.max(0, d);
  const g = Math.min(i.width, u);
  const _ = c && s.fillVisible && g > m ? h.slice(0, -1).map((M, T) => {
    const I = Math.max(0, Math.min(M.y, h[T + 1].y));
    const P = Math.min(i.height, Math.max(M.y, h[T + 1].y));
    if (P > I) {
      return `<rect class="trading-fibonacci-band" data-fibonacci-band="${M.value}" x="${m}" y="${I}" width="${g - m}" height="${P - I}" fill="${M.color}" fill-opacity="${s.fillOpacity}" opacity="${o}"/>`;
    } else {
      return "";
    }
  }).join("") : "";
  const y = c && s.trendVisible ? f(e, n, s.trendColor, s.trendWidth, s.trendStyle, "trading-fibonacci-connector") : "";
  const w = _ + y + h.map(M => {
    const T = `${s.showLevels ? M.value : ""}${s.showPrices ? `${s.showLevels ? " " : ""}(${a(M.price)})` : ""}`;
    const I = s.extendLeft || d < 80;
    return `<g class="trading-fibonacci-level" data-fibonacci-level="${M.value}">${f({
      x: d,
      y: M.y
    }, {
      x: u,
      y: M.y
    }, M.color, s.lineWidth, s.lineStyle, "trading-fibonacci-level-line")}${T ? `<text class="trading-fibonacci-label" x="${I ? Math.max(0, d) + 8 : d - 8}" y="${M.y}" text-anchor="${I ? "start" : "end"}" dominant-baseline="central" fill="${M.color}" opacity="${o}">${T}</text>` : ""}</g>`;
  }).join("");
  const b = h.map(M => [{
    x: e.x <= n.x ? d : u,
    y: M.y
  }, {
    x: e.x <= n.x ? u : d,
    y: M.y
  }]);
  if (c && s.trendVisible) {
    b.push([e, n]);
  }
  const S = b.map(([M, T]) => `<line class="trading-drawing-hit-target" x1="${M.x}" y1="${M.y}" x2="${T.x}" y2="${T.y}" stroke="transparent" stroke-width="12" fill="none" pointer-events="stroke"/>`).join("");
  return {
    body: w,
    hit: S
  };
}
const Ej = t => ["fib-circles", "fib-spiral", "fib-speed-arcs", "fib-wedge"].includes(t);
function xb(t, e, n) {
  const i = Math.hypot(e.x - t.x, e.y - t.y);
  const r = Math.hypot(n.x - t.x, n.y - t.y);
  if (r > 1e-9) {
    return {
      x: t.x + (n.x - t.x) * i / r,
      y: t.y + (n.y - t.y) * i / r
    };
  } else {
    return e;
  }
}
function E_e(t, e, n = false) {
  const [i, r] = t;
  if (!i || !r) {
    return [];
  }
  const a = Math.hypot(r.x - i.x, r.y - i.y);
  if (a < 0.000001) {
    return [];
  }
  const o = Math.log((1 + Math.sqrt(5)) / 2) / (Math.PI / 2);
  const s = Math.atan2(r.y - i.y, r.x - i.x);
  const c = n ? -1 : 1;
  const d = Math.max(a, ...[{
    x: 0,
    y: 0
  }, {
    x: e.width,
    y: 0
  }, {
    x: 0,
    y: e.height
  }, {
    x: e.width,
    y: e.height
  }].map(f => Math.hypot(f.x - i.x, f.y - i.y))) * 1.05;
  const u = Math.log(Math.min(0.3, a) / a) / o;
  const h = Math.log(d / a) / o;
  const p = [i];
  for (let f = u; f < h;) {
    const m = a * Math.exp(o * f);
    const g = s + c * f;
    p.push({
      x: i.x + m * Math.cos(g),
      y: i.y + m * Math.sin(g)
    });
    f += Math.max(0.001, Math.min(0.04, 3 / Math.max(m, 1)));
  }
  return p;
}
function $_e(t, e, n = false) {
  const [i, r] = e;
  if (!i || !r) {
    return null;
  }
  if (t === "fib-wedge") {
    if (!e[2]) {
      return null;
    }
    const a = Math.hypot(r.x - i.x, r.y - i.y);
    const o = xb(i, r, e[2]);
    const s = Math.atan2(r.y - i.y, r.x - i.x);
    const c = Math.atan2((r.x - i.x) * (o.y - i.y) - (r.y - i.y) * (o.x - i.x), (r.x - i.x) * (o.x - i.x) + (r.y - i.y) * (o.y - i.y));
    return {
      center: i,
      rx: a,
      ry: a,
      start: s,
      sweep: c
    };
  }
  if (t === "fib-speed-arcs") {
    const a = Math.hypot(r.x - i.x, r.y - i.y);
    return {
      center: i,
      rx: a,
      ry: a,
      start: 0,
      sweep: n ? Math.PI * 2 : r.y >= i.y ? Math.PI : -Math.PI
    };
  }
  return {
    center: {
      x: (i.x + r.x) / 2,
      y: (i.y + r.y) / 2
    },
    rx: Math.abs(r.x - i.x) / 2,
    ry: Math.abs(r.y - i.y) / 2,
    start: 0,
    sweep: Math.PI * 2
  };
}
function P_e(t, e, n, i) {
  const r = fo(t);
  const a = $_e(t.tool, e, r.fullCircles);
  const o = [];
  let s = "";
  let c = "";
  const d = p => p === "solid" ? "" : ` stroke-dasharray="${p === "dashed" ? "8 6" : "2 4"}"`;
  const u = p => p.map((f, m) => `${m ? "L" : "M"}${f.x},${f.y}`).join(" ");
  const h = p => {
    for (let f = 1; f < p.length; f++) {
      const m = i(p[f - 1], p[f], n, "segment");
      if (m) {
        o.push(m);
      }
    }
    c += `<path class="trading-drawing-hit-target" d="${u(p)}" fill="none" stroke="transparent" stroke-width="12" pointer-events="stroke"/>`;
  };
  if (t.tool === "fib-spiral") {
    const p = E_e(e, n, r.counterclockwise);
    const f = t.color ?? r.trendColor;
    if (p.length) {
      s += `<path data-fibonacci-spiral d="${u(p)}" fill="none" stroke="${f}" stroke-width="${r.lineWidth}"${d(r.lineStyle)}/>`;
      h(p);
    }
    if (e.length >= 2 && r.trendVisible) {
      const [m, g] = e;
      const _ = Math.hypot(g.x - m.x, g.y - m.y);
      if (_ > 0.000001) {
        const y = Math.max(n.width, n.height, _) * 4 / _;
        const w = i(m, {
          x: m.x + (g.x - m.x) * y,
          y: m.y + (g.y - m.y) * y
        }, n, "segment");
        if (w) {
          s += `<path data-spiral-radius d="${u(w)}" fill="none" stroke="${f}" stroke-width="${r.trendWidth}"${d(r.trendStyle)}/>`;
          h(w);
        }
      }
    }
    return {
      body: s,
      hit: c,
      segments: o,
      geometry: {
        options: r,
        levels: [],
        connectors: [],
        radial: a
      }
    };
  }
  if (a && a.rx > 0.000001 && a.ry > 0.000001) {
    const p = a;
    const f = r.levels.filter(g => g.enabled && g.value > 0).sort((g, _) => g.value - _.value);
    let m = [];
    for (const g of f) {
      const _ = Math.min(2048, Math.max(80, Math.ceil(Math.max(p.rx, p.ry) * g.value * Math.abs(p.sweep) / 3)));
      const y = Array.from({
        length: _ + 1
      }, (T, I) => {
        const P = p.start + p.sweep * I / _;
        return {
          x: p.center.x + p.rx * g.value * Math.cos(P),
          y: p.center.y + p.ry * g.value * Math.sin(P)
        };
      });
      const w = t.tool === "fib-wedge" ? ` L${p.center.x},${p.center.y} Z` : " Z";
      if (r.fillVisible) {
        s += `<path class="trading-fibonacci-band" data-radial-band="${g.value}" d="${u(y)}${w} ${m.length ? u(m) + w : ""}" fill-rule="evenodd" fill="${g.color}" fill-opacity="${r.fillOpacity}"/>`;
      }
      s += `<path data-fibonacci-level="${g.value}" data-fibonacci-curve d="${u(y)}" fill="none" stroke="${g.color}" stroke-width="${r.lineWidth}"${d(r.lineStyle)} vector-effect="non-scaling-stroke"/>`;
      h(y);
      const b = t.tool === "fib-wedge";
      const S = p.start + p.sweep / 2;
      const M = Math.max(0, p.rx * g.value - 12);
      if (r.showLevels) {
        s += `<text class="trading-fibonacci-label" x="${b ? p.center.x + M * Math.cos(S) : p.center.x - 8}" y="${b ? p.center.y + M * Math.sin(S) : p.center.y + (p.sweep < 0 ? -1 : 1) * p.ry * g.value}" text-anchor="${b ? "middle" : "end"}" dominant-baseline="central" fill="${g.color}">${g.value}</text>`;
      }
      m = y;
    }
  }
  if (r.trendVisible && e.length >= 2) {
    const p = t.tool === "fib-wedge" && e[2] ? [e[1], xb(e[0], e[1], e[2])] : [e[1]];
    for (const f of p) {
      const m = i(e[0], f, n, "segment");
      if (m) {
        s += `<path class="trading-fibonacci-connector" d="${u(m)}" fill="none" stroke="${r.trendColor}" stroke-width="${r.trendWidth}"${d(r.trendStyle)}/>`;
        h(m);
      }
    }
  }
  return {
    body: s,
    hit: c,
    segments: o,
    geometry: {
      options: r,
      levels: [],
      connectors: [],
      radial: a
    }
  };
}
function _p(t, e, n) {
  const i = e.x - t.x;
  const r = e.y - t.y;
  const a = Math.hypot(i, r);
  const o = a > 1e-9 ? {
    x: i / a,
    y: r / a
  } : {
    x: 1,
    y: 0
  };
  const s = {
    x: -o.y,
    y: o.x
  };
  const c = n ? Math.abs((n.x - e.x) * s.x + (n.y - e.y) * s.y) : Math.max(16, Math.min(a * 0.18, 50));
  const d = (h, p) => ({
    x: h.x + s.x * c * p,
    y: h.y + s.y * c * p
  });
  const u = [d(t, -1), d(e, -1), d(e, 1), d(t, 1)];
  return {
    axis: o,
    normal: s,
    length: a,
    halfWidth: c,
    corners: u,
    handles: [t, e, ...u]
  };
}
function L_e(t, e, n) {
  const {
    normal: i,
    halfWidth: r
  } = _p(t, e, n);
  return {
    x: e.x + i.x * r,
    y: e.y + i.y * r
  };
}
function R_e(t, e, n) {
  if (t.length < 2 || e < 0 || e > 5) {
    return t;
  }
  const i = _p(t[0], t[1], t[2]);
  const r = [{
    ...t[0]
  }, {
    ...t[1]
  }];
  let a = i.halfWidth;
  if (e < 2) {
    r[e] = {
      ...n
    };
  } else {
    const s = e === 2 || e === 5 ? 0 : 1;
    const c = t[s];
    const d = (n.x - c.x) * i.axis.x + (n.y - c.y) * i.axis.y;
    r[s] = {
      x: c.x + i.axis.x * d,
      y: c.y + i.axis.y * d
    };
    a = Math.abs((n.x - c.x) * i.normal.x + (n.y - c.y) * i.normal.y);
  }
  if (Math.hypot(r[1].x - r[0].x, r[1].y - r[0].y) < 3 || a < 1) {
    return t;
  }
  const {
    normal: o
  } = _p(r[0], r[1]);
  return [...r, {
    x: r[1].x + o.x * a,
    y: r[1].y + o.y * a
  }];
}
const wo = t => t === "long-position" || t === "short-position";
const Aa = t => wo(t) || ["forecast", "bars-pattern", "ghost-feed", "sector"].includes(t);
const c5 = t => t === "dashed" ? " stroke-dasharray=\"6 4\"" : t === "dotted" ? " stroke-dasharray=\"2 3\"" : "";
function zs(t) {
  const e = (i, r, a, o = 1000000000000) => typeof i == "number" && Number.isFinite(i) ? Math.max(a, Math.min(o, i)) : r;
  const n = (i, r) => typeof i == "string" && /^#[\da-f]{6}$/i.test(i) ? i : r;
  return {
    accountSize: e(t?.accountSize, 1000, 0.01),
    risk: e(t?.risk, 25, 0),
    riskMode: t?.riskMode === "amount" ? "amount" : "percent",
    leverage: e(t?.leverage, 0, 0, 10000),
    lotSize: e(t?.lotSize, 1, 1e-8),
    pointValue: e(t?.pointValue, 1, 1e-8),
    tickSize: e(t?.tickSize, 0.01, 1e-8),
    quantityPrecision: Math.round(e(t?.quantityPrecision, 3, 0, 8)),
    profitColor: n(t?.profitColor, "#089981"),
    lossColor: n(t?.lossColor, "#f23645"),
    fillOpacity: e(t?.fillOpacity, 0.2, 0, 1),
    alwaysShowStats: t?.alwaysShowStats === true
  };
}
function tc(t) {
  const [e, n = e, i, r] = t.points;
  if (!e) {
    return [];
  }
  const a = zs(t.position).tickSize;
  const o = t.tool === "short-position" ? -1 : 1;
  const s = Math.abs(n.price - e.price);
  const c = Math.max(s >= a ? s : Math.abs(e.price) * 0.04, a);
  const d = Math.min(e.time, n.time);
  const u = Math.max(e.time, n.time);
  return [{
    time: d,
    price: e.price
  }, {
    time: u,
    price: e.price
  }, {
    time: d,
    price: i ? e.price + o * Math.max(a, o * (i.price - e.price)) : e.price + o * c
  }, {
    time: d,
    price: r ? e.price - o * Math.max(a, o * (e.price - r.price)) : e.price - o * c
  }];
}
function D_e(t, e, n) {
  const i = tc(t);
  const r = zs(t.position).tickSize;
  if (i.length < 4 || e < 0 || e > 3) {
    return i;
  }
  const a = t.tool === "short-position" ? -1 : 1;
  const o = Math.round(n.price / r) * r;
  if (e === 1) {
    i[1].time = Math.max(i[0].time + 1, n.time);
  } else {
    for (const s of [0, 2, 3]) {
      i[s].time = Math.min(n.time, i[1].time - 1);
    }
  }
  if (e <= 1) {
    const s = Math.min(i[2].price, i[3].price) + r;
    const c = Math.max(i[2].price, i[3].price) - r;
    i[0].price = i[1].price = Math.max(s, Math.min(c, o));
  } else if (e === 2) {
    i[2].price = i[0].price + a * Math.max(r, a * (o - i[0].price));
  } else {
    i[3].price = i[0].price - a * Math.max(r, a * (i[0].price - o));
  }
  return i;
}
function N_e(t, e) {
  const [n, i, r, a] = tc(t);
  const o = zs(t.position);
  const s = t.tool === "short-position" ? -1 : 1;
  const c = s * (r.price - n.price);
  const d = s * (n.price - a.price);
  const u = o.riskMode === "percent" ? o.accountSize * o.risk / 100 : o.risk;
  const h = o.pointValue * o.lotSize;
  const p = u / (d * h);
  const f = o.leverage > 0 && n.price > 0 ? o.accountSize * o.leverage / n.price * o.pointValue / o.lotSize : Infinity;
  const m = Math.min(p, f);
  let g = false;
  let _ = false;
  let y = false;
  let w = null;
  let b = null;
  let S = e.at(-1)?.close ?? n.price;
  for (const M of e) {
    if (M.time <= i.time) {
      S = M.close;
    }
    if (M.time < n.time || M.time > i.time || _ || (!g && M.low <= n.price && M.high >= n.price && (g = true, w = M.time), !g)) {
      continue;
    }
    const T = s > 0 ? M.high >= r.price : M.low <= r.price;
    const I = s > 0 ? M.low <= a.price : M.high >= a.price;
    if (T || I) {
      _ = true;
      y = T && I;
      b = M.time;
      S = I ? a.price : r.price;
      break;
    }
  }
  return {
    options: o,
    reward: c,
    risk: d,
    quantity: m,
    ratio: c / d,
    targetAmount: o.accountSize + c * m * h,
    stopAmount: o.accountSize - d * m * h,
    pnl: s * (S - n.price),
    entered: g,
    closed: _,
    ambiguous: y,
    entryTime: w,
    exitTime: b,
    exitPrice: S
  };
}
const O_e = t => t.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll("\"", "&quot;");
const Yh = (t, e = 2, n = false) => Number.isFinite(t) ? t.toLocaleString("en-US", {
  minimumFractionDigits: e,
  maximumFractionDigits: e,
  useGrouping: n
}) : "—";
const gg = (t, e = 2) => Number(t.toFixed(e)).toString();
const B_e = (t, e) => [...t].reduce((n, i) => n + (i.charCodeAt(0) > 255 ? 1 : 0.58) * e, 0);
function wL(t, e, n, i, r, a = 12, o = false, s = "", c = "#ffffff") {
  const d = Math.max(...t.map(f => B_e(f, a))) + 12;
  const u = t.length * (a + 2) + 7;
  const h = Math.max(2, Math.min(r.width - d - 2, e - d / 2));
  const p = Math.max(2, Math.min(r.height - u - 2, n));
  return {
    x: h,
    y: p,
    width: d,
    height: u,
    html: `<g data-prediction-tag="${s}"><rect x="${h}" y="${p}" width="${d}" height="${u}" rx="4" fill="${i}"${o ? " stroke=\"#fff\" stroke-width=\"1.5\"" : ""}/>${t.map((f, m) => `<text x="${h + d / 2}" y="${p + 4 + a + m * (a + 2)}" text-anchor="middle" fill="${c}" font-size="${a}" font-weight="600">${O_e(f)}</text>`).join("")}</g>`
  };
}
function F_e(t, e, n, i, r, a, o = s => s) {
  const s = tc(t);
  const c = s.map(e);
  if (c.length < 4 || c.some(T => !T)) {
    return {
      body: "",
      hit: "",
      handles: ""
    };
  }
  const [d, u, h, p] = c;
  const f = N_e(t, n);
  const m = f.options;
  const g = Math.min(d.x, u.x);
  const _ = Math.max(1, Math.abs(u.x - d.x));
  const y = g + _ / 2;
  const w = (T, I, P) => `<rect data-position-region="${P}" x="${g}" y="${Math.min(d.y, T.y)}" width="${_}" height="${Math.max(1, Math.abs(d.y - T.y))}" fill="${I}" fill-opacity="${m.fillOpacity}"/><line x1="${g}" x2="${g + _}" y1="${T.y}" y2="${T.y}" stroke="${I}" stroke-opacity=".4" stroke-width=".5"/>`;
  let b = `${w(h, m.profitColor, "target") + w(p, m.lossColor, "stop")}<line data-position-entry x1="${g}" x2="${g + _}" y1="${d.y}" y2="${d.y}" stroke="${t.color ?? "#787b86"}" stroke-width="${t.lineWidth ?? 1}"${c5(t.lineStyle)}/>`;
  if (f.entryTime !== null) {
    const T = e({
      time: f.entryTime,
      price: s[0].price
    });
    const I = e({
      time: f.exitTime ?? s[1].time,
      price: f.exitPrice
    });
    if (T && I) {
      b += `<path data-position-trade-path d="M${T.x},${T.y} L${I.x},${I.y}" fill="none" stroke="#787b86" stroke-width="1" stroke-dasharray="4 4"/>`;
    }
  }
  let S = `<rect class="trading-drawing-hit-target closed" x="${g}" y="${Math.min(h.y, p.y)}" width="${_}" height="${Math.abs(h.y - p.y)}" fill="transparent" style="pointer-events:all"/>`;
  if (r || a || m.alwaysShowStats) {
    const T = t.fontSize ?? 12;
    const I = (E, R, L) => `${o(E)}: ${Yh(R)} (${Yh(R / Math.abs(s[0].price || 1) * 100, 3)}%) ${Math.round(R / m.tickSize).toLocaleString("en-US")}, ${o("金额")}: ${gg(L)}`;
    const P = (E, R, L, D, O = false) => {
      const U = wL(E, y, R, L, i, T, O, D, t.textColor ?? "#fff");
      b += U.html;
      S += `<rect class="trading-drawing-hit-target closed" x="${U.x}" y="${U.y}" width="${U.width}" height="${U.height}" fill="transparent" style="pointer-events:all"/>`;
    };
    P([I("目标", f.reward, f.targetAmount)], h.y < d.y ? h.y - T - 23 : h.y + 14, m.profitColor, "target");
    P([I("止损", f.risk, f.stopAmount)], p.y < d.y ? p.y - T - 23 : p.y + 14, m.lossColor, "stop");
    P([`${o(f.closed ? "已平仓" : "开仓")} PnL: ${Yh(f.pnl)}, ${o("数量")}: ${gg(f.quantity, m.quantityPrecision)}`, `${o("风险/回报比")}: ${gg(f.ratio)}`], d.y + 14, f.pnl >= 0 ? m.profitColor : m.lossColor, "pnl", true);
    if (f.ambiguous) {
      b += `<title>${o("同根 K 线同时触及止盈止损，按止损计算")}</title>`;
    }
  }
  const M = r || a ? c.map((T, I) => {
    const P = `class="trading-drawing-handle" data-position-handle="${I}" data-drawing-handle-index="${I}" fill="var(--trading-market-panel)" style="stroke:#2962ff;cursor:move" stroke-width="1.5"`;
    if (I === 0) {
      return `<circle ${P} cx="${T.x}" cy="${T.y}" r="6"/>`;
    } else {
      return `<rect ${P} x="${T.x - 6}" y="${T.y - 6}" width="12" height="12" rx="3"/>`;
    }
  }).join("") : "";
  return {
    body: b,
    hit: S,
    handles: M
  };
}
function q_e(t, e) {
  const [n, i = n] = t;
  const r = i.price - n.price;
  const a = e.find(s => s.time >= i.time);
  const o = !a || i.time <= n.time ? "pending" : (r >= 0 ? a.high >= i.price : a.low <= i.price) ? "success" : "failure";
  return {
    difference: r,
    percent: n.price ? r / Math.abs(n.price) * 100 : 0,
    seconds: Math.abs(i.time - n.time),
    status: o
  };
}
function U_e(t, e, n, i, r, a, o, s = c => c) {
  if (!e.length || !t.points.length) {
    return {
      body: "",
      hit: "",
      handles: ""
    };
  }
  const [c, d = c] = e;
  const u = q_e(t.points, n);
  const h = t.color ?? "#2962ff";
  const p = t.fontSize ?? 12;
  const f = d.y < c.y;
  const m = f ? -1 : 1;
  const g = `M${c.x},${c.y} C${c.x + (d.x - c.x) * 0.55},${c.y} ${d.x},${c.y + (d.y - c.y) * 0.25} ${d.x},${d.y}`;
  const _ = D => new Date((D + o) * 1000).toISOString().slice(0, u.seconds < 86400 ? 16 : 10).replace("T", " ");
  const y = u.seconds >= 86400 ? `${gg(u.seconds / 86400)}${s("天")}` : u.seconds >= 3600 ? `${gg(u.seconds / 3600)}${s("小时")}` : `${gg(u.seconds / 60)}${s("分钟")}`;
  const w = u.difference < 0 ? "−" : "";
  const b = wL([Yh(t.points[0].price, 2, true), _(t.points[0].time)], c.x + 10, f ? c.y + 12 : c.y - p * 2 - 25, h, i, p, false, "source", t.textColor ?? "#fff");
  const S = !a && u.status !== "pending";
  const M = f ? Math.max(S ? 24 : 2, d.y - p * 2 - 25) : Math.min(d.y + 12, i.height - ((p + 2) * 2 + 7) - (S ? 23 : 2));
  const T = wL([`${w}${Yh(Math.abs(u.difference))} (${w}${Yh(Math.abs(u.percent))}%) ${s("在")} ${y}`, `${Yh(t.points[1]?.price ?? t.points[0].price, 2, true)} ◷ ${_(t.points[1]?.time ?? t.points[0].time)}`], d.x + 70, M, h, i, p, false, "forecast", t.textColor ?? "#fff");
  const I = (D, O) => {
    const U = O.y >= D.y + D.height;
    if (!U && O.y > D.y) {
      return "";
    }
    const G = Math.max(D.x + 8, Math.min(D.x + D.width - 8, O.x));
    const B = U ? D.y + D.height : D.y;
    return `<path d="M${G - 6},${B} L${G},${B + (U ? 7 : -7)} L${G + 6},${B} Z" fill="${h}"/>`;
  };
  const P = `M${d.x},${d.y} l-4,${-m * 9} h8 Z`;
  let E = `<path data-forecast-curve d="${g}" fill="none" stroke="${h}" stroke-width="${t.lineWidth ?? 2}"${c5(t.lineStyle)}/><path d="${P}" fill="${h}"/>${b.html}${I(b, c)}${T.html}${I(T, d)}`;
  if (S) {
    const D = f ? T.y - 21 : T.y + T.height + 2;
    E += `<g data-forecast-result="${u.status}"><rect x="${T.x}" y="${D}" width="${T.width}" height="19" rx="4" fill="${u.status === "success" ? "#58b85b" : "#f23645"}"/><text x="${T.x + T.width / 2}" y="${D + 14}" text-anchor="middle" font-size="12" font-weight="600" fill="#fff">${u.status === "success" ? "✓ " + s("成功") : "× " + s("失败")}</text></g>`;
  }
  const R = `<path class="trading-drawing-hit-target" d="${g}" fill="none"/>${[b, T].map(D => `<rect class="trading-drawing-hit-target closed" x="${D.x}" y="${D.y}" width="${D.width}" height="${D.height}" fill="transparent" style="pointer-events:all"/>`).join("")}`;
  const L = [c, d].map((D, O) => r || a ? `<circle class="trading-drawing-handle" data-position-handle="${O}" data-drawing-handle-index="${O}" cx="${D.x}" cy="${D.y}" r="6" fill="var(--trading-market-panel)" style="stroke:#2962ff;cursor:move" stroke-width="1.5"/>` : `<circle cx="${D.x}" cy="${D.y}" r="3" fill="#292929"/>`).join("");
  return {
    body: E,
    hit: R,
    handles: L
  };
}
const z_e = t => ["bars-pattern", "ghost-feed", "sector"].includes(t);
function H_e(t) {
  if (!Array.isArray(t?.bars)) {
    return;
  }
  const e = t.bars.filter(n => [n.time, n.open, n.high, n.low, n.close].every(Number.isFinite)).slice(0, 4000).map(({
    time: n,
    open: i,
    high: r,
    low: a,
    close: o
  }) => ({
    time: n,
    open: i,
    high: r,
    low: a,
    close: o
  }));
  if (e.length) {
    return {
      bars: e
    };
  } else {
    return undefined;
  }
}
function M0(t, e) {
  if (!t.length) {
    return null;
  }
  let n = 0;
  let i = t.length - 1;
  while (n < i) {
    const r = Math.floor((n + i) / 2);
    if (t[r].time < e) {
      n = r + 1;
    } else {
      i = r;
    }
  }
  if (n > 0 && Math.abs(t[n - 1].time - e) < Math.abs(t[n].time - e)) {
    n--;
  }
  return t[n];
}
function b7(t, e) {
  const [n, i = n] = t.points;
  const r = M0(e, n.time);
  const a = M0(e, i.time);
  if (!r || !a) {
    return null;
  }
  const o = e.filter(c => c.time >= Math.min(r.time, a.time) && c.time <= Math.max(r.time, a.time)).slice(0, 4000).map(({
    time: c,
    open: d,
    high: u,
    low: h,
    close: p
  }) => ({
    time: c,
    open: d,
    high: u,
    low: h,
    close: p
  }));
  if (o.length < 2) {
    return null;
  }
  const s = n.price - r.close;
  return {
    barsPattern: {
      bars: o
    },
    points: [{
      time: o[0].time,
      price: o[0].close + s
    }, {
      time: o.at(-1).time,
      price: o.at(-1).close + s
    }]
  };
}
function W_e(t, e, n) {
  const i = M0(n, t.points[0].time);
  const r = M0(n, e.time);
  if (i && r) {
    return {
      time: r.time,
      price: r.close + t.points[0].price - i.close
    };
  } else {
    return e;
  }
}
function V_e(t) {
  const e = t.barsPattern?.bars ?? [];
  const [n, i = n] = t.points;
  if (!e.length || !n) {
    return [];
  }
  const r = e[0];
  const a = e.at(-1);
  const o = a.close - r.close;
  const s = Math.abs(o) > 1e-10 ? (i.price - n.price) / o : 1;
  return e.map((c, d) => {
    const u = e.length === 1 ? 0 : d / (e.length - 1);
    const h = n.time + (i.time - n.time) * u;
    const p = g => n.price + (g - r.close) * s + (Math.abs(o) <= 1e-10 ? (i.price - n.price) * u : 0);
    const f = p(c.high);
    const m = p(c.low);
    return {
      time: h,
      open: p(c.open),
      close: p(c.close),
      high: Math.max(f, m),
      low: Math.min(f, m)
    };
  });
}
function kb(t, e, n) {
  const i = Math.hypot(e.x - t.x, e.y - t.y);
  const r = Math.atan2(n.y - t.y, n.x - t.x);
  return {
    x: t.x + Math.cos(r) * i,
    y: t.y + Math.sin(r) * i
  };
}
function G_e(t) {
  const [e, n = e, i] = t;
  if (!e) {
    return "";
  }
  if (!i) {
    return `M${e.x},${e.y} L${n.x},${n.y}`;
  }
  const r = kb(e, n, i);
  const a = Math.hypot(n.x - e.x, n.y - e.y);
  const o = (Math.atan2(r.y - e.y, r.x - e.x) - Math.atan2(n.y - e.y, n.x - e.x) + Math.PI * 3) % (Math.PI * 2) - Math.PI;
  return `M${e.x},${e.y} L${n.x},${n.y} A${a},${a} 0 0 ${o >= 0 ? 1 : 0} ${r.x},${r.y} Z`;
}
function j_e(t, e, n) {
  let i = 2166136261;
  for (const o of n) {
    i = Math.imul(i ^ o.charCodeAt(0), 16777619);
  }
  const r = () => {
    i ^= i << 13;
    i ^= i >>> 17;
    i ^= i << 5;
    return (i >>> 0) / 4294967296;
  };
  const a = [];
  for (let o = 1; o < Math.min(t.length, 6); o++) {
    const s = t[o - 1];
    const c = t[o];
    const d = Math.min(400, Math.max(1, Math.round(Math.abs(c.time - s.time) / Math.max(e, 1))));
    const u = Math.max(Math.abs(c.price - s.price) * 0.14, Math.abs(s.price) * 0.004);
    let h = s.price;
    for (let p = 1; p <= d; p++) {
      const f = p / d;
      const m = s.price + (c.price - s.price) * f;
      const g = p === d ? c.price : m + (r() - 0.5) * u * 2;
      const _ = u * (0.12 + r() * 0.45);
      a.push({
        time: s.time + (c.time - s.time) * f,
        open: h,
        close: g,
        high: Math.max(h, g) + _,
        low: Math.min(h, g) - _
      });
      h = g;
    }
  }
  return a;
}
function K_e(t, e, n, i, r, a, o) {
  const s = t.points.map(e).filter(m => !!m);
  const [c, d = c] = s;
  if (!c) {
    return {
      body: "",
      hit: "",
      handles: ""
    };
  }
  let u = "";
  let h = "";
  const p = (m, g, _ = "") => `<line x1="${m.x}" y1="${m.y}" x2="${g.x}" y2="${g.y}" ${_}/>`;
  if (t.tool === "sector") {
    const m = G_e(s);
    const g = t.color ?? "#999999";
    const _ = t.textBackgroundColor ?? "#9c6ade33";
    u = `<path data-sector-shape d="${m}" fill="${s.length < 3 ? "none" : _}" stroke="${g}" stroke-width="${t.lineWidth ?? 2}"${c5(t.lineStyle)}/>`;
    h = `<path class="trading-drawing-hit-target${s.length >= 3 ? " closed" : ""}" d="${m}" fill="transparent"/>`;
    s[2] &&= kb(c, d, s[2]);
  } else if (t.tool === "bars-pattern" && a) {
    u = [c, d].map(m => p({
      x: m.x,
      y: 0
    }, {
      x: m.x,
      y: i.height
    }, "data-bars-boundary stroke=\"#888\" stroke-width=\"1\"")).join("") + p(c, d, "data-bars-slope stroke=\"#888\" stroke-width=\"1\"");
  } else {
    const m = t.tool === "ghost-feed";
    const g = n.length > 1 ? n.at(-1).time - n.at(-2).time : 60;
    const _ = m ? j_e(t.points.slice(0, a ? o : 6), g, t.id) : V_e(t);
    for (let y = 0; y < _.length; y++) {
      const w = _[y];
      const b = e({
        time: w.time,
        price: w.open
      });
      const S = e({
        time: w.time,
        price: w.close
      });
      const M = e({
        time: w.time,
        price: w.high
      });
      const T = e({
        time: w.time,
        price: w.low
      });
      if (!b || !S || !M || !T || b.x < -20 || b.x > i.width + 20) {
        continue;
      }
      const I = e({
        time: _[y + 1]?.time ?? w.time + g,
        price: w.close
      });
      const P = Math.max(1, Math.min(12, Math.abs((I?.x ?? b.x + 6) - b.x) * 0.65));
      const E = m ? w.close >= w.open ? "#26a69a" : "#f23645" : t.color ?? "#2962ff";
      if (m) {
        u += `${"<g data-ghost-candle>" + p(M, T, "stroke=\"#969696\" stroke-opacity=\".55\" stroke-width=\".7\"")}<rect x="${b.x - P / 2}" y="${Math.min(b.y, S.y)}" width="${P}" height="${Math.max(1, Math.abs(b.y - S.y))}" fill="${E}" fill-opacity=".18" stroke="${E}" stroke-opacity=".5" stroke-width=".6"/></g>`;
      } else {
        u += `<path data-bars-stick d="M${M.x},${M.y} V${T.y} M${b.x - P / 2},${b.y} H${b.x} M${S.x},${S.y} H${S.x + P / 2}" stroke="${E}" stroke-width="${t.lineWidth ?? 2}" fill="none"/>`;
      }
      h += p(M, T, "class=\"trading-drawing-hit-target\"");
    }
    if (m && (r || a)) {
      const y = `M${s.map(w => `${w.x},${w.y}`).join(" L")}`;
      u += `<path data-ghost-guide d="${y}" stroke="#999" stroke-width="1" fill="none"/>`;
      h += `<path class="trading-drawing-hit-target" d="${y}" fill="none"/>`;
    }
  }
  const f = (r || a) && (!a || t.tool !== "bars-pattern") ? s.filter((m, g) => !a || g < o).map((m, g) => `<circle class="trading-drawing-handle" data-position-handle="${g}" data-drawing-handle-index="${g}" cx="${m.x}" cy="${m.y}" r="6" fill="var(--trading-market-panel)" style="stroke:#2962ff;cursor:move" stroke-width="1.5"/>`).join("") : "";
  return {
    body: u,
    hit: h,
    handles: f
  };
}
const $j = "Velune.drawing-magnet.v1";
const w7 = 18;
function S7(t) {
  const e = t && typeof t == "object" ? t : {};
  return {
    enabled: e.enabled === true,
    mode: e.mode === "strong" ? "strong" : "weak",
    snapToIndicators: e.snapToIndicators === true
  };
}
function Y_e() {
  try {
    return S7(JSON.parse(window.localStorage.getItem($j) ?? "null"));
  } catch {
    return S7(null);
  }
}
function X_e(t) {
  try {
    window.localStorage.setItem($j, JSON.stringify(t));
  } catch {}
}
function Q_e(t) {
  const {
    point: e,
    screen: n,
    candle: i,
    priceSeries: r,
    candleX: a
  } = t;
  if (!Number.isFinite(a) || t.mode === "weak" && Math.abs(a - n.x) > w7) {
    return e;
  }
  let o = null;
  const s = (d, u, h) => {
    if (typeof d != "number" || !Number.isFinite(d)) {
      return;
    }
    const p = u.priceToCoordinate(d);
    if (p === null || !Number.isFinite(p)) {
      return;
    }
    const f = h ? d : r.coordinateToPrice(p);
    if (f === null || !Number.isFinite(f)) {
      return;
    }
    const m = Math.abs(p - n.y);
    if (!o || m < o.distance) {
      o = {
        price: f,
        distance: m
      };
    }
  };
  if (t.includeCandle && r.options?.().visible !== false) {
    for (const d of [i.open, i.high, i.low, i.close]) {
      s(d, r, true);
    }
  }
  if (t.dataIndex !== null) {
    for (const d of t.indicatorSeries) {
      if (d.options?.().visible === false) {
        continue;
      }
      const u = d.dataByIndex?.(t.dataIndex);
      if (!!u && u.time === t.chartTime) {
        for (const h of [u.value, u.open, u.high, u.low, u.close]) {
          s(h, d, d === r);
        }
      }
    }
  }
  const c = o;
  if (c && (t.mode === "strong" || c.distance <= w7)) {
    return {
      time: i.time,
      price: c.price
    };
  } else {
    return e;
  }
}
const x7 = t => !t.drawing || !t.drawing.position && !t.drawing.barsPattern && t.drawing.tool !== "sector" && t.drawing.imageOpacity === undefined && (!["note", "callout", "table", "image"].includes(t.drawing.tool) || !(t.drawing.points.length > 1)) && !t.drawing.vwap && !t.drawing.volumeProfile && !["anchored-vwap", "anchored-volume-profile"].includes(t.drawing.tool) && (!["long-position", "short-position", "ghost-feed"].includes(t.drawing.tool) || !(t.drawing.points.length > 2));
const my = new WeakMap();
function C7(t, e, n) {
  const i = e.left ?? 0;
  return {
    x: Math.max(i + 8, Math.min(i + e.width - n.width - 12, t.x)),
    y: Math.max(12, Math.min(e.height - n.height - 8, t.y))
  };
}
class FloatingToolbar {
  dismissed = false;
  reentryPending = false;
  destroyed = false;
  toolbar;
  viewport;
  chartElement;
  onRestore;
  constructor(e, n, i, r) {
    this.toolbar = e;
    this.viewport = n;
    this.chartElement = i;
    this.onRestore = r;
    e.classList.add("trading-chart-floating-toolbar");
    n.classList.add("trading-chart-toolbar-viewport");
    my.set(n, (my.get(n) ?? 0) + 1);
    n.addEventListener("pointerenter", this.pointerEnter);
    n.addEventListener("pointerleave", this.pointerLeave, true);
    window.addEventListener("pointermove", this.pointerMove, true);
  }
  setAvailable(e) {
    this.toolbar.hidden = !e || this.dismissed;
    return !this.toolbar.hidden;
  }
  dismiss() {
    this.dismissed = true;
    this.reentryPending = false;
    this.toolbar.hidden = true;
  }
  restore() {
    this.dismissed = false;
    this.reentryPending = false;
  }
  pointerEnter = () => {
    if (this.reentryPending) {
      this.reentryPending = false;
      this.dismissed = false;
      this.onRestore();
    }
  };
  pointerLeave = e => {
    if (e.target === this.viewport && this.dismissed) {
      this.reentryPending = true;
    }
  };
  pointerMove = e => {
    if (!!this.dismissed && !!(e.target instanceof Node)) {
      if (this.viewport.contains(e.target)) {
        this.pointerEnter();
      } else if (!this.reentryPending) {
        const n = this.chartElement.getBoundingClientRect();
        if (e.clientX < n.left || e.clientX >= n.right || e.clientY < n.top || e.clientY >= n.bottom) {
          this.reentryPending = true;
        }
      }
    }
  };
  destroy() {
    if (this.destroyed) {
      return;
    }
    this.destroyed = true;
    this.viewport.removeEventListener("pointerenter", this.pointerEnter);
    this.viewport.removeEventListener("pointerleave", this.pointerLeave, true);
    window.removeEventListener("pointermove", this.pointerMove, true);
    const e = (my.get(this.viewport) ?? 1) - 1;
    if (e > 0) {
      my.set(this.viewport, e);
    } else {
      my.delete(this.viewport);
      this.viewport.classList.remove("trading-chart-toolbar-viewport");
    }
  }
}
const ave = 22;
const iu = 13;
const Rj = 6;
const Dj = 10;
const I7 = 52;
const E7 = 12;
const d5 = 72;
const $7 = 5;
const vm = 4;
const ove = 8;
const sve = 4;
const lve = 0.42;
function Qr(t) {
  const e = Number(t);
  if (Number.isFinite(e) && e > 0) {
    return e;
  } else {
    return null;
  }
}
function ym(t) {
  const e = Number(t);
  if (Number.isFinite(e)) {
    return e;
  } else {
    return null;
  }
}
function P7(t) {
  return String(t || "").trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
}
function o$(t) {
  return `BINANCE:FUTURES:${t}`;
}
function u5(t, e = 6) {
  return t.toLocaleString("zh-CN", {
    minimumFractionDigits: 0,
    maximumFractionDigits: e,
    useGrouping: Math.abs(t) >= 1000
  });
}
function s$(t) {
  const e = Math.abs(t);
  const n = e >= 1000 ? 2 : e >= 1 ? 4 : 6;
  return u5(t, n);
}
function jy(t) {
  if (t === null) {
    return "-- USDT";
  } else {
    return `${t > 0 ? "+" : t < 0 ? "-" : ""}${u5(Math.abs(t), 2)} USDT`;
  }
}
function Ky(t) {
  if (t === null) {
    return "-- USDT";
  } else {
    return `${u5(t, 4)} USDT`;
  }
}
function Nj(t) {
  const e = String(t.side || "").toUpperCase();
  const n = String(t.positionSide || "BOTH").toUpperCase();
  if (n === "LONG") {
    if (e === "SELL") {
      return "CLOSE_LONG";
    } else {
      return "OPEN_LONG";
    }
  } else if (n === "SHORT") {
    if (e === "BUY") {
      return "CLOSE_SHORT";
    } else {
      return "OPEN_SHORT";
    }
  } else if (t.reduceOnly === true || t.closePosition === true) {
    if (e === "BUY") {
      return "CLOSE_SHORT";
    } else {
      return "CLOSE_LONG";
    }
  } else if (e === "SELL") {
    return "OPEN_SHORT";
  } else {
    return "OPEN_LONG";
  }
}
function cve(t) {
  const e = String(t.orderType || "").toUpperCase();
  const n = Nj(t);
  const i = n === "OPEN_LONG" || n === "OPEN_SHORT";
  const r = n === "OPEN_LONG" || n === "CLOSE_SHORT";
  const a = {
    OPEN_LONG: "做多",
    OPEN_SHORT: "做空",
    CLOSE_LONG: "平多",
    CLOSE_SHORT: "平空"
  };
  const o = e.includes("MARKET") ? "市价" : "限价";
  const s = Qr(t.triggerPrice) ?? Qr(t.activationPrice);
  const c = Qr(t.price);
  if (!i && e.startsWith("TAKE_PROFIT")) {
    return {
      kind: "take-profit",
      label: `止盈${a[n]}`,
      shortLabel: `${o}止盈`,
      price: s ?? c
    };
  } else if (!i && (e.startsWith("STOP") || e === "TRAILING_STOP_MARKET")) {
    return {
      kind: "stop-loss",
      label: e === "TRAILING_STOP_MARKET" ? `跟踪止损${a[n]}` : `止损${a[n]}`,
      shortLabel: e === "TRAILING_STOP_MARKET" ? "跟踪止损" : `${o}止损`,
      price: s ?? c
    };
  } else if (e === "LIMIT" || String(t.source || "").toUpperCase() === "ORDER" && c !== null) {
    return {
      kind: r ? "limit-long" : "limit-short",
      label: `限价${a[n]}`,
      shortLabel: `限价${a[n]}`,
      price: c
    };
  } else if (s !== null) {
    return {
      kind: r ? "conditional-long" : "conditional-short",
      label: `条件${a[n]}`,
      shortLabel: `${o}${a[n]}`,
      price: s
    };
  } else {
    return null;
  }
}
function dve(t) {
  return Qr(Math.abs(Number(t.amount)));
}
function uve(t, e, n) {
  const i = Qr(Math.abs(Number(t.notionalValue)));
  if (i !== null) {
    return i;
  }
  const r = Qr(t.markPrice) ?? n;
  if (e === null) {
    return null;
  } else {
    return e * r;
  }
}
function hve(t, e, n, i) {
  const r = i ? t.amount ?? (t.notionalValue === null ? null : t.notionalValue / t.details.entryPrice) : n === null ? null : n / e;
  if (r === null) {
    return null;
  } else if (t.direction === "LONG") {
    return (e - t.details.entryPrice) * r;
  } else {
    return (t.details.entryPrice - e) * r;
  }
}
function pve(t) {
  if (!t) {
    return [];
  }
  const e = [];
  const n = [];
  (Array.isArray(t.positions) ? t.positions : []).forEach((i, r) => {
    const a = P7(i.symbol);
    const o = Qr(i.entryPrice);
    if (!a || o === null) {
      return;
    }
    const s = String(i.direction || "").toUpperCase() === "SHORT";
    const c = dve(i);
    const d = uve(i, c, o);
    const u = ym(i.unrealizedPnl);
    const h = Qr(i.liquidationPrice);
    const p = String(i.marginType || "").toLowerCase();
    const m = {
      symbol: a,
      direction: s ? "SHORT" : "LONG",
      marginType: p === "cross" ? "cross" : p === "isolated" ? "isolated" : null,
      leverage: ym(i.leverage),
      notionalValue: d,
      margin: ym(i.margin),
      unrealizedPnl: u,
      roi: ym(i.roi),
      marginRatio: ym(i.marginRatio),
      entryPrice: o,
      markPrice: ym(i.markPrice),
      liquidationPrice: h
    };
    n.push({
      symbol: a,
      direction: m.direction,
      amount: c,
      notionalValue: d,
      details: m
    });
    e.push({
      id: `position:${a}:${r}:${o}`,
      marketId: o$(a),
      price: o,
      kind: s ? "position-short" : "position-long",
      shortLabel: s ? "空头持仓" : "多头持仓",
      quantityUsdt: d,
      label: `${Ky(d)} ${jy(u)}`,
      pnl: u,
      position: m
    });
    if (h !== null) {
      e.push({
        id: `liquidation:${a}:${r}:${h}`,
        marketId: o$(a),
        price: h,
        kind: "liquidation",
        shortLabel: "强平",
        label: s$(h),
        pnl: d === null ? null : -d,
        ariaLabel: `强平，预计损失 ${jy(d === null ? null : -d)}，强平价 ${s$(h)}`
      });
    }
  });
  (Array.isArray(t.openOrders) ? t.openOrders : []).forEach((i, r) => {
    const a = P7(i.symbol);
    const o = cve(i);
    if (!a || !o || o.price === null) {
      return;
    }
    const s = Nj(i);
    const c = s === "CLOSE_LONG" ? "LONG" : s === "CLOSE_SHORT" ? "SHORT" : null;
    const d = c === null ? null : n.find(_ => _.symbol === a && _.direction === c) ?? null;
    const u = Qr(i.quantityUsdt);
    const h = i.closePosition === true ? d?.notionalValue ?? null : u ?? (i.reduceOnly === true && d ? d.notionalValue : null);
    const p = i.closePosition === true || i.reduceOnly === true && u === null;
    const f = d && c !== null ? hve(d, o.price, h, p) : null;
    const m = f === null ? Ky(h) : `${Ky(h)} ${jy(f)}`;
    const g = f === null ? "" : `，预计盈亏 ${jy(f)}`;
    e.push({
      id: `order:${String(i.id || r)}`,
      marketId: o$(a),
      price: o.price,
      kind: o.kind,
      shortLabel: o.shortLabel,
      quantityUsdt: h,
      label: m,
      pnl: f,
      ariaLabel: `${o.label}，仓位 ${Ky(h)}${g}，触发价 ${s$(o.price)}`,
      order: {
        symbol: a,
        source: String(i.source || "").toUpperCase() === "ORDER" ? "ORDER" : String(i.source || "").toUpperCase() === "ALGO" ? "ALGO" : null,
        orderType: String(i.orderType || "").toUpperCase(),
        displayLabel: o.label,
        side: String(i.side || "").toUpperCase() === "BUY" ? "BUY" : String(i.side || "").toUpperCase() === "SELL" ? "SELL" : null,
        positionSide: String(i.positionSide || "BOTH").toUpperCase(),
        intent: s,
        quantityUsdt: h,
        estimatedPnl: f,
        orderPrice: Qr(i.price),
        triggerPrice: Qr(i.triggerPrice) ?? Qr(i.activationPrice),
        workingType: String(i.workingType || "").trim().toUpperCase() || null,
        createdAt: Qr(i.createdAt),
        reduceOnly: i.reduceOnly === true,
        closePosition: i.closePosition === true
      }
    });
  });
  return e;
}
function fve(t, e, n = ave) {
  const i = iu / 2;
  const r = i + 2;
  const a = Math.max(r, e - i - 2);
  const o = [...t].sort((s, c) => s.lineY - c.lineY).map(s => ({
    ...s,
    labelY: Math.min(a, Math.max(r, s.lineY))
  }));
  for (let s = 1; s < o.length; s += 1) {
    o[s].labelY = Math.max(o[s].labelY, o[s - 1].labelY + n);
  }
  if (o.length && o.at(-1).labelY > a) {
    o[o.length - 1].labelY = a;
    for (let s = o.length - 2; s >= 0; s -= 1) {
      o[s].labelY = Math.min(o[s].labelY, o[s + 1].labelY - n);
    }
  }
  if (o.length && o[0].labelY < r) {
    o[0].labelY = r;
    for (let s = 1; s < o.length; s += 1) {
      o[s].labelY = Math.max(o[s].labelY, o[s - 1].labelY + n);
    }
  }
  return o;
}
let l$;
function c$(t) {
  let e = 0;
  for (const n of t) {
    e += n.charCodeAt(0) > 255 ? 10.5 : 6.3;
  }
  return e;
}
function Oj(t) {
  if (typeof document === "undefined" || typeof window === "undefined") {
    return c$(t);
  }
  if (l$ === undefined) {
    l$ = document.createElement("canvas").getContext("2d");
  }
  const e = l$;
  if (!e) {
    return c$(t);
  }
  const n = Number.parseFloat(window.getComputedStyle(document.documentElement).getPropertyValue("--app-font-size-offset")) || 0;
  e.font = `650 ${Math.max(1, 10 + n)}px Inter, "Segoe UI", "Microsoft YaHei", sans-serif`;
  e.letterSpacing = "0.005em";
  return Math.max(e.measureText(t).width, c$(t));
}
function Bj(t) {
  if (t.kind === "liquidation") {
    return 32;
  } else if (t.labelMode === "price") {
    return Math.max(I7, Math.ceil(Oj(t.shortLabel) + 12));
  } else {
    return I7;
  }
}
function mve(t, e = Oj) {
  return Math.ceil(Bj({
    ...t,
    shortLabel: t.shortLabel ?? ""
  }) + Rj + Math.max(0, e(t.label)) + Dj);
}
function L7(t, e, n = 0) {
  const i = Math.max(t.x, e.x - n);
  const r = Math.min(t.x + t.width, e.x + e.width + n);
  const a = Math.max(t.y, e.y - n);
  const o = Math.min(t.y + t.height, e.y + e.height + n);
  return Math.max(0, r - i) * Math.max(0, o - a);
}
function gve(t, e, n, i = []) {
  const r = Math.max(150, n.width - d5);
  const a = Math.min(Math.max(t, 1), Math.max(1, r - 12));
  const o = Math.min(Math.max(8, n.width * lve), Math.max(8, r - a));
  const s = Math.max(o, r - a);
  const c = e - iu / 2;
  const d = i.flatMap(_ => !Number.isFinite(_.x) || !Number.isFinite(_.y) || !Number.isFinite(_.width) || !Number.isFinite(_.height) || _.width <= 0 || _.height <= 0 || _.x >= n.width || _.x + _.width <= 0 || _.y - vm >= c + iu || _.y + _.height + vm <= c ? [] : [{
    x: Math.max(0, _.x),
    y: Math.max(0, _.y),
    width: Math.min(n.width, _.x + _.width) - Math.max(0, _.x),
    height: Math.min(n.height, _.y + _.height) - Math.max(0, _.y)
  }]);
  if (!d.length) {
    return s;
  }
  const u = _ => Math.min(s, Math.max(o, _));
  const h = new Set([s, o]);
  d.forEach(_ => {
    h.add(u(_.x - vm - a));
    h.add(u(_.x + _.width + vm));
  });
  for (let _ = s; _ > o; _ -= sve) {
    h.add(u(_));
  }
  const p = [...h].sort((_, y) => y - _);
  const f = _ => ({
    x: _,
    y: c,
    width: a,
    height: iu
  });
  const m = p.find(_ => d.every(y => L7(f(_), y, vm) === 0));
  if (m !== undefined) {
    return m;
  }
  const g = new Set([...d].sort((_, y) => y.x + y.width - (_.x + _.width)).slice(0, ove));
  return p.map(_ => {
    const y = f(_);
    let w = 0;
    let b = 0;
    let S = 0;
    let M = 0;
    d.forEach(T => {
      const I = L7(y, T, vm);
      if (!(I <= 0)) {
        w += I;
        b += 1;
        if (g.has(T)) {
          S += I;
          M += 1;
        }
      }
    });
    return {
      left: _,
      score: M * 1000000000000 + S * 100000000 + b * 1000000 + w * 100 + (s - _)
    };
  }).sort((_, y) => _.score - y.score)[0]?.left ?? s;
}
function at(t) {
  return t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");
}
function Fj(t, e, n, i, r) {
  const a = t.flatMap(u => {
    if (u.marketId !== e) {
      return [];
    }
    const h = i(u.price);
    if (h !== null && Number.isFinite(h) && h >= 0 && h <= n.height) {
      return [{
        line: u,
        lineY: h
      }];
    } else {
      return [];
    }
  });
  const o = Math.max(150, n.width - d5);
  const s = new Map();
  a.forEach(u => {
    const h = {
      ...u,
      labelWidth: Math.min(mve(u.line), Math.max(1, o - 12))
    };
    const p = s.get(u.line.price);
    if (p) {
      p.push(h);
    } else {
      s.set(u.line.price, [h]);
    }
  });
  const c = [...s.values()];
  const d = new Map(c.map(u => [u[0].line.price, u]));
  return fve(c.map(u => ({
    line: u[0].line,
    lineY: u[0].lineY
  })), n.height).flatMap(u => {
    const h = d.get(u.line.price) ?? [];
    const p = h.reduce((m, g) => m + g.labelWidth, 0) + Math.max(0, h.length - 1) * E7;
    let f = gve(p, u.labelY, n, r);
    return h.map((m, g) => {
      const _ = f;
      f += m.labelWidth + E7;
      return {
        line: m.line,
        lineY: m.lineY,
        labelY: u.labelY,
        labelLeft: _,
        labelTop: u.labelY - iu / 2,
        labelWidth: m.labelWidth,
        priceLevelIndex: g,
        priceLevelCount: h.length
      };
    });
  });
}
function Na(t, e) {
  if (t === null || !Number.isFinite(t)) {
    return "—";
  } else {
    return t.toLocaleString("zh-CN", {
      minimumFractionDigits: e === 0 ? 0 : Math.min(2, e),
      maximumFractionDigits: e,
      useGrouping: Math.abs(t) >= 1000
    });
  }
}
function vg(t) {
  const e = Math.abs(t ?? 0);
  if (e >= 1000) {
    return 2;
  } else if (e >= 1) {
    return 4;
  } else {
    return 6;
  }
}
function h5(t, e) {
  if (t === null || !Number.isFinite(t)) {
    return "—";
  } else {
    return `${t > 0 ? "+" : t < 0 ? "-" : ""}${Na(Math.abs(t), e)}`;
  }
}
function qj(t, e) {
  if (t === null || !Number.isFinite(t)) {
    return "—";
  } else {
    return `${h5(t, e)}%`;
  }
}
function R7(t) {
  if (t === null || Math.abs(t) < 1e-12) {
    return "neutral";
  } else if (t > 0) {
    return "positive";
  } else {
    return "negative";
  }
}
function bm(t, e) {
  return `<div><span>${at(t)}</span><strong>${at(e)}</strong></div>`;
}
function _ve(t) {
  if (t === null) {
    return "—";
  }
  const e = new Date(t);
  if (!Number.isFinite(e.getTime())) {
    return "—";
  }
  const n = i => String(i).padStart(2, "0");
  return `${n(e.getMonth() + 1)}/${n(e.getDate())}/${e.getFullYear()} ${n(e.getHours())}:${n(e.getMinutes())}:${n(e.getSeconds())}`;
}
function vve(t) {
  return {
    LIMIT: "限价",
    MARKET: "市价",
    STOP: "限价止损",
    STOP_MARKET: "市价止损",
    TAKE_PROFIT: "限价止盈",
    TAKE_PROFIT_MARKET: "市价止盈",
    TRAILING_STOP_MARKET: "跟踪止损"
  }[t.orderType] || t.orderType.replaceAll("_", " ") || "—";
}
function yve(t) {
  return {
    OPEN_LONG: "做多",
    OPEN_SHORT: "做空",
    CLOSE_LONG: "平多",
    CLOSE_SHORT: "平空"
  }[t];
}
function bve(t) {
  const e = t.intent === "OPEN_LONG" || t.intent === "OPEN_SHORT";
  const n = yve(t.intent);
  if (t.source === "ALGO" && e) {
    return {
      type: "条件委托",
      action: `${t.orderType.includes("MARKET") ? "市价" : "限价"}${n}`
    };
  } else {
    return {
      type: vve(t),
      action: n
    };
  }
}
function wve(t) {
  if (t === null) {
    return "—";
  } else {
    return t.toLocaleString("zh-CN", {
      minimumFractionDigits: 5,
      maximumFractionDigits: 5
    });
  }
}
function Sve(t) {
  if (t.orderType.includes("MARKET") || t.orderPrice === null) {
    return "市价";
  } else {
    return Na(t.orderPrice, vg(t.orderPrice));
  }
}
function xve(t) {
  const e = t.side === "BUY";
  if (t.orderType.startsWith("TAKE_PROFIT")) {
    if (e) {
      return "≤";
    } else {
      return "≥";
    }
  } else if (e) {
    return "≥";
  } else {
    return "≤";
  }
}
function kve(t) {
  if (!t.orderType.includes("MARKET")) {
    return {
      label: "价格",
      value: Sve(t)
    };
  }
  const e = t.triggerPrice;
  return {
    label: "触发价",
    value: e === null ? "—" : `${xve(t)}${Na(e, vg(e))}`
  };
}
function D7(t, e) {
  return `<div><span>${at(t)}</span><strong>${at(e)}</strong></div>`;
}
function Tve(t) {
  const e = t.marginType === "cross" ? "全仓" : t.marginType === "isolated" ? "逐仓" : "保证金模式未知";
  const n = t.leverage === null ? "杠杆未知" : `${Na(t.leverage, 0)}倍杠杆`;
  return [t.direction === "SHORT" ? "空头持仓" : "多头持仓", t.symbol, `${e}${n}`, `未实现盈亏 ${h5(t.unrealizedPnl, 4)} USDT`, `投资回报率 ${qj(t.roi, 2)}`, `开仓价格 ${Na(t.entryPrice, vg(t.entryPrice))}`].join("，");
}
function d$(t) {
  if (t === "liquidation") {
    return 2;
  } else if (t === "position-long" || t === "position-short") {
    return 1;
  } else {
    return 0;
  }
}
function Cve(t) {
  const e = new Map();
  t.forEach(n => {
    const i = e.get(n.line.price);
    if (i) {
      i.push(n);
    } else {
      e.set(n.line.price, [n]);
    }
  });
  return [...e.values()].map(n => ({
    dominant: n.reduce((r, a) => d$(a.line.kind) > d$(r.line.kind) ? a : r),
    lineY: n[0].lineY,
    members: n,
    style: n.some(r => d$(r.line.kind) > 0) ? "solid" : "dashed"
  }));
}
function Mve(t, e, n, i, r = []) {
  if (n.width <= 0 || n.height <= 0) {
    return "";
  }
  const a = Fj(t, e, n, i, r);
  const o = Cve(a).map(c => {
    const d = c.dominant.line.kind;
    const u = [...new Set(c.members.map(h => h.line.kind))].join(" ");
    return `<g class="trading-order-price-level trading-order-price-level-${c.style} trading-order-line-${d}" data-trading-order-price-level="${at(String(c.dominant.line.price))}" data-trading-order-line-count="${c.members.length}" data-trading-order-line-kinds="${at(u)}" aria-hidden="true"><line class="trading-order-line-stroke" x1="0" y1="${c.lineY}" x2="${n.width}" y2="${c.lineY}" /></g>`;
  }).join("");
  const s = a.map(({
    line: c,
    lineY: d,
    labelY: u,
    labelLeft: h,
    labelTop: p,
    labelWidth: f,
    priceLevelIndex: m,
    priceLevelCount: g
  }) => {
    const _ = c.kind === "position-long" || c.kind === "position-short";
    const y = c.kind === "liquidation";
    const w = Bj(c);
    const b = h + w + Rj;
    const S = Math.max(0, h - 6);
    const M = m === 0 && Math.abs(d - u) > 0.5 ? `<path class="trading-order-line-connector" d="M ${S} ${d} L ${h - 2} ${u}" />` : "";
    const T = at(_ && c.position ? Tve(c.position) : c.ariaLabel ?? `${c.shortLabel} ${c.label}`);
    const I = at(c.shortLabel);
    const P = c.pnl === null || c.pnl === undefined ? "unknown" : c.pnl > 0 ? "profit" : c.pnl < 0 ? "loss" : "flat";
    const E = Ky(c.quantityUsdt ?? null);
    const R = c.pnl === null || c.pnl === undefined ? "" : jy(c.pnl);
    const L = `<text class="trading-order-line-label-text" x="${b}" y="${u + 0.5}">${c.labelMode === "price" ? `<tspan class="trading-order-line-price">${at(c.label)}</tspan>` : y ? `<tspan class="trading-order-line-liquidation-price">${at(c.label)}</tspan>` : `<tspan class="trading-order-line-quantity">${at(E)}</tspan>${R ? `<tspan> </tspan><tspan class="trading-order-line-pnl-value ${P}">${at(R)}</tspan>` : ""}`}</text>`;
    const D = !y && (c.position || c.order) ? ` data-trading-order-card-trigger="${at(c.id)}" data-trading-order-position-trigger="${at(c.id)}" tabindex="0" role="group"` : "";
    const O = !y && (c.position || c.order) ? " trading-order-line-card-hitbox trading-order-line-position-hitbox" : "";
    return `<g class="trading-order-line trading-order-line-${c.kind}"${c.labelMode === "price" ? " data-trading-plan-price-line data-i18n-skip" : ""} data-trading-order-line="${at(c.id)}" data-order-label-left="${h}" data-order-price-level="${at(String(c.price))}" data-order-price-level-index="${m}" data-order-price-level-count="${g}" aria-label="${T}"${D}><title>${T}</title>${M}<rect class="trading-order-line-label-bg${O}" x="${h}" y="${p}" width="${f}" height="${iu}" rx="3" /><rect class="trading-order-line-label-key" x="${h}" y="${p}" width="${w}" height="${iu}" rx="3" /><rect class="trading-order-line-label-key-square" x="${h + w - 3}" y="${p}" width="3" height="${iu}" /><text class="trading-order-line-key-text" x="${h + w / 2}" y="${u + 0.5}">${I}</text>${L}</g>`;
  }).join("");
  return o + s;
}
function Ave(t, e, n) {
  const i = new Map();
  e?.querySelectorAll("[data-trading-order-card]").forEach(r => {
    const a = r.getAttribute("data-trading-order-card");
    if (a) {
      i.set(a, r);
    }
  });
  t.querySelectorAll(".trading-order-line").forEach(r => {
    const a = r.querySelector(".trading-order-line-label-bg");
    const o = r.querySelector(".trading-order-line-label-text");
    if (!a || !o) {
      return;
    }
    const s = Number(a.getAttribute("x"));
    if (!Number.isFinite(s)) {
      return;
    }
    let c;
    try {
      c = o.getBBox();
    } catch {
      return;
    }
    const d = Math.max(1, n.width - d5 - s);
    const u = Math.min(d, Math.max(1, c.x + c.width - s + Dj));
    const h = Number(r.getAttribute("data-order-price-level-count"));
    const p = Number(a.getAttribute("width"));
    const f = Number.isFinite(p) ? p : u;
    const m = h > 1 ? f : u;
    a.setAttribute("width", String(Math.round(m * 1000) / 1000));
    const g = r.getAttribute("data-trading-order-line");
    const _ = g ? i.get(g) : null;
    if (!_) {
      return;
    }
    const y = _.hidden;
    if (y) {
      _.style.visibility = "hidden";
      _.hidden = false;
    }
    const w = _.getBoundingClientRect();
    if (y) {
      _.hidden = true;
      _.style.removeProperty("visibility");
    }
    const b = w.width;
    const S = w.height;
    if (!Number.isFinite(b) || b <= 0 || !Number.isFinite(S) || S <= 0) {
      return;
    }
    const M = Math.max(8, n.width - b - 8);
    const T = Math.min(M, Math.max(8, s + m - b));
    _.style.left = `${Math.round(T * 1000) / 1000}px`;
    const I = Number(a.getAttribute("y"));
    const P = Number(a.getAttribute("height"));
    if (!Number.isFinite(I) || !Number.isFinite(P)) {
      return;
    }
    const E = I - $7 - S;
    const R = I + P + $7;
    const L = E >= 8 ? "above" : "below";
    const D = Math.max(8, n.height - S - 8);
    const O = L === "above" ? E : Math.min(D, Math.max(8, R));
    _.dataset.placement = L;
    _.style.top = `${Math.round(O * 1000) / 1000}px`;
  });
}
function Ive(t, e, n, i, r = []) {
  if (n.width <= 0 || n.height <= 0) {
    return "";
  } else {
    return Fj(t, e, n, i, r).flatMap(({
      line: a,
      labelLeft: o,
      labelTop: s,
      labelWidth: c
    }) => {
      const d = a.position;
      const u = a.order;
      if (!d && !u) {
        return [];
      }
      const h = Math.max(8, o + c);
      const p = Math.max(8, s);
      if (u) {
        const b = u.side === "SELL" ? "short" : "long";
        const S = bve(u);
        const M = kve(u);
        const T = [D7("数量 (USDT)", wve(u.quantityUsdt)), D7(M.label, M.value)].join("");
        const I = _ve(u.createdAt);
        return [`<section class="trading-order-position-card trading-order-commission-card ${b}" data-trading-order-card="${at(a.id)}" data-trading-order-position-card="${at(a.id)}" data-placement="pending" role="tooltip" aria-hidden="true" hidden style="left:${h}px;top:${p}px"><header><div class="trading-order-position-card-symbol"><strong>${at(u.symbol)}</strong><span>永续</span></div></header><div class="trading-order-commission-card-intro"><strong>${at(S.type)} / ${at(S.action)}</strong><time${u.createdAt === null ? "" : ` datetime="${at(new Date(u.createdAt).toISOString())}"`}>${at(I)}</time></div><div class="trading-order-commission-card-details">${T}</div></section>`];
      }
      if (!d) {
        return [];
      }
      const f = d.direction === "SHORT" ? "short" : "long";
      const m = d.marginType === "cross" ? "全仓" : d.marginType === "isolated" ? "逐仓" : "保证金";
      const g = d.leverage === null ? "" : ` ${Na(d.leverage, 0)}X`;
      const _ = R7(d.unrealizedPnl);
      const y = R7(d.roi);
      const w = [bm("持仓数量 (USDT)", Na(d.notionalValue, 4)), bm("保证金 (USDT)", Na(d.margin, 6)), bm("保证金比率", d.marginRatio === null ? "—" : `${Na(d.marginRatio, 2)}%`), bm("开仓价格 (USDT)", Na(d.entryPrice, vg(d.entryPrice))), bm("标记价格 (USDT)", Na(d.markPrice, vg(d.markPrice))), bm("强平价格 (USDT)", Na(d.liquidationPrice, vg(d.liquidationPrice)))].join("");
      return [`<section class="trading-order-position-card ${f}" data-trading-order-card="${at(a.id)}" data-trading-order-position-card="${at(a.id)}" data-placement="pending" role="tooltip" aria-hidden="true" hidden style="left:${h}px;top:${p}px"><header><div class="trading-order-position-card-symbol"><span class="trading-order-position-card-side">${f === "short" ? "空" : "多"}</span><strong>${at(d.symbol)}</strong><span>永续</span><span>${m}${g}</span></div></header><div class="trading-order-position-card-featured"><div class="${_}"><span>未实现盈亏 (USDT)</span><strong>${at(h5(d.unrealizedPnl, 4))}</strong></div><div class="${y}"><span>投资回报率</span><strong>${at(qj(d.roi, 2))}</strong></div></div><div class="trading-order-position-card-metrics">${w}</div></section>`];
    }).join("");
  }
}
function Eve(t) {
  if (t.source !== "strategy" || !["path", "horizontal-line", "horizontal-ray"].includes(t.tool)) {
    return null;
  }
  const e = t.points[0]?.price;
  if (!Number.isFinite(e) || e <= 0 || !t.points.every(n => n.price === e)) {
    return null;
  } else if (t.colorToken === "strategy-entry") {
    return "entry";
  } else if (t.colorToken === "strategy-stop") {
    return "stop";
  } else if (t.colorToken === "strategy-target") {
    return "target";
  } else {
    return null;
  }
}
function $ve(t) {
  const e = t.conditionRef;
  return JSON.stringify([t.symbol, t.interval, t.strategyId, e ? [e.conditionId, e.revision, e.conditionHash] : "legacy"]);
}
function Pve(t, e, n) {
  const i = t.text || "";
  const r = /[A-Za-z]/.test(i) && !new RegExp("\\p{Script=Han}", "u").test(i);
  const a = /[場條損參側區]/.test(i);
  if (e === "entry") {
    if (r) {
      return "Entry";
    } else if (a) {
      return "入場";
    } else {
      return "入场";
    }
  } else if (e === "stop") {
    if (r) {
      return "Stop loss";
    } else if (a) {
      return "止損";
    } else {
      return "止损";
    }
  } else if (r) {
    return `TP${n}`;
  } else {
    return `第${n}止盈`;
  }
}
function Lve(t) {
  const e = t.flatMap(c => {
    const d = Eve(c);
    if (d) {
      return [{
        drawing: c,
        role: d,
        group: $ve(c)
      }];
    } else {
      return [];
    }
  });
  const n = new Set(e.map(({
    drawing: c
  }) => c.id));
  const i = new Map();
  const r = new Map(e.filter(c => c.role === "stop").map(({
    group: c,
    drawing: d
  }) => [c, d.points[0].price]));
  for (const {
    drawing: c,
    role: d,
    group: u
  } of e) {
    if (d !== "entry") {
      continue;
    }
    const h = i.get(u);
    const p = r.get(u);
    if (!h || p != null && Math.abs(c.points[0].price - p) < Math.abs(h.points[0].price - p)) {
      i.set(u, c);
    }
  }
  const a = new Map();
  const o = new Set();
  const s = [];
  for (const c of e) {
    const {
      role: d,
      group: u
    } = c;
    let {
      drawing: h
    } = c;
    if (d === "entry") {
      if (o.has(u)) {
        continue;
      }
      o.add(u);
      h = i.get(u);
    }
    const p = h.points[0].price;
    const f = d === "target" ? (a.get(u) || 0) + 1 : 0;
    if (f) {
      a.set(u, f);
    }
    const m = d === "entry" ? formatAdaptiveNumber(p) : p.toLocaleString("en-US", {
      maximumSignificantDigits: 12
    });
    const g = Pve(h, d, f);
    s.push({
      id: `plan:${h.id}`,
      marketId: h.symbol,
      price: p,
      kind: d === "target" ? "take-profit" : d === "stop" ? "stop-loss" : "plan-entry",
      shortLabel: g,
      label: m,
      labelMode: "price",
      ariaLabel: `${g} ${m}`
    });
  }
  return {
    lines: s,
    drawingIds: n
  };
}
const cM = [{
  id: "cursor",
  label: "光标",
  icon: "crosshair",
  defaultTool: "crosshair",
  sections: [{
    label: "",
    tools: ["crosshair", "dot", "cursor", "demonstration", "magic"]
  }, {
    label: "",
    tools: ["eraser"]
  }]
}, {
  id: "trend",
  label: "趋势线工具",
  icon: "trend",
  defaultTool: "trend-line",
  sections: [{
    label: "线",
    tools: ["trend-line", "ray", "info-line", "extended-line", "trend-angle", "horizontal-line", "horizontal-ray", "vertical-line", "cross-line"]
  }, {
    label: "通道",
    tools: ["parallel-channel", "regression-trend", "flat-top-bottom", "disjoint-channel"]
  }, {
    label: "分叉线",
    tools: ["pitchfork", "schiff-pitchfork", "modified-schiff-pitchfork", "inside-pitchfork"]
  }]
}, {
  id: "gann-fib",
  label: "江恩和斐波那契工具",
  icon: "fib",
  defaultTool: "fib-retracement",
  sections: [{
    label: "斐波那契",
    tools: ["fib-retracement", "fib-trend-extension", "fib-channel", "fib-time-zone", "fib-speed-fan", "fib-trend-time", "fib-circles", "fib-spiral", "fib-speed-arcs", "fib-wedge", "pitchfan"]
  }, {
    label: "江恩",
    tools: ["gann-box", "gann-square-fixed", "gann-square", "gann-fan"]
  }]
}, {
  id: "pattern",
  label: "形态",
  icon: "xabcd",
  defaultTool: "xabcd",
  sections: [{
    label: "形态",
    tools: ["xabcd", "cypher", "head-shoulders", "abcd", "triangle-pattern", "three-drives"]
  }, {
    label: "艾略特波浪",
    tools: ["elliott-impulse", "elliott-correction", "elliott-triangle", "elliott-double-combo", "elliott-triple-combo"]
  }, {
    label: "循环",
    tools: ["cyclic-lines", "time-cycles", "sine-line"]
  }]
}, {
  id: "prediction",
  label: "预测和测量工具",
  icon: "long-position",
  defaultTool: "long-position",
  sections: [{
    label: "预测",
    tools: ["long-position", "short-position", "forecast", "bars-pattern", "ghost-feed", "sector"]
  }, {
    label: "基于成交量",
    tools: ["anchored-vwap", "fixed-range-volume", "anchored-volume-profile"]
  }, {
    label: "测量",
    tools: ["price-range", "date-range", "date-price-range"]
  }, {
    label: "更多",
    tools: ["projection", "measure"]
  }]
}, {
  id: "brush",
  label: "几何形状",
  icon: "brush",
  defaultTool: "brush",
  sections: [{
    label: "笔刷",
    tools: ["brush", "highlighter"]
  }, {
    label: "箭头",
    tools: ["arrow-marker", "arrow", "arrow-up", "arrow-down"]
  }, {
    label: "形状",
    tools: ["rectangle", "rotated-rectangle", "multi-point-path", "circle", "ellipse", "multi-point-polyline", "triangle", "arc", "curve", "double-curve"]
  }, {
    label: "更多",
    tools: ["path", "polyline", "arrow-left", "arrow-right"]
  }]
}, {
  id: "annotation",
  label: "注释工具",
  icon: "text",
  defaultTool: "text",
  sections: [{
    label: "文本和笔记",
    tools: ["text", "note", "price-note", "pin-note", "table", "callout", "comment", "price-label", "signpost", "flag"]
  }, {
    label: "内容",
    tools: ["image", "idea"]
  }, {
    label: "更多",
    tools: ["anchored-text", "anchored-note"]
  }]
}, {
  id: "icons",
  label: "图标",
  icon: "emoji",
  defaultTool: "emoji",
  sections: [{
    label: "表情符号",
    tools: ["emoji"]
  }, {
    label: "贴纸",
    tools: ["sticker"]
  }, {
    label: "图标",
    tools: ["icon"]
  }]
}];
function wm(t) {
  return cM.find(e => e.sections.some(n => n.tools.includes(t)))?.id ?? "trend";
}
const Rve = {
  "trend-line": "Alt + T",
  "horizontal-line": "Alt + H",
  "horizontal-ray": "Alt + J",
  "vertical-line": "Alt + V",
  "cross-line": "Alt + C",
  "fib-retracement": "Alt + F",
  rectangle: "Alt + Shift + R",
  text: "Alt + X"
};
const Uj = {
  emoji: ["😀", "😃", "😄", "😁", "😆", "😅", "😂", "🙂", "😉", "😊", "😍", "🥰", "😎", "🤓", "🤔", "🤨", "😐", "😏", "😴", "😮", "😲", "😳", "🥺", "😢", "😭", "😤", "😡", "🤯", "🥳", "😇", "🤩", "🤑", "👍", "👎", "👏", "🙌", "💪", "🙏", "👀", "🧠", "🐂", "🐻", "🐋", "🦅", "🐢", "🐇", "🌲", "🌵", "🍎", "🍋", "☕", "🍕", "⚽", "🏆", "🎯", "🎲", "🚀", "🛸", "✈️", "🚗", "💡", "🔥", "⚡", "💎", "❤️", "💚", "💙", "💜", "🚩", "🏁", "✅", "❌"],
  sticker: ["🚀", "🐂", "🐻", "💎", "🔥", "🎯", "💰", "🏆", "⚡", "🤑", "👀", "💪", "👍", "👎", "❤️", "🛑"],
  icon: ["↑", "↓", "←", "→", "↗", "↘", "↖", "↙", "↔", "↕", "✓", "✕", "＋", "−", "★", "☆", "●", "○", "■", "□", "▲", "▼", "◆", "◇", "⚑", "⚐", "!", "?", "$", "%", "€", "¥", "♠", "♣", "♥", "♦", "☀", "☁", "☂", "⚡"]
};
const xs = (t, e, n = 1.7) => `<circle cx="${t}" cy="${e}" r="${n}" fill="var(--drawing-icon-fill, var(--trading-market-panel))"/>`;
const de = (...t) => t.map(e => xs(e[0], e[1])).join("");
const j = t => `<path d="${t}"/>`;
const N7 = (t, e, n) => `<text x="${e}" y="${n}" fill="currentColor" stroke="none" font-family="Arial, sans-serif" font-size="6" text-anchor="middle">${t}</text>`;
const gy = (t, e) => j("M2 19 8 12l7 7 7-7") + de([2, 19], [8, 12], [15, 19], [22, 12]) + N7(t, 8, 7) + N7(e, 22, 7);
const Dve = {
  cursor: j("M5 3 19 12l-7 1-3 8z"),
  eraser: j("m3 16 11-13a2 2 0 0 1 3 0l5 5a2 2 0 0 1 0 3L12 22H8zM7 11l9 9M12 22h10"),
  crosshair: j("M12 1v7m0 8v7M1 12h7m8 0h7"),
  dot: "<circle cx=\"12\" cy=\"12\" r=\"3\" fill=\"currentColor\" stroke=\"none\"/>",
  demonstration: "<circle cx=\"12\" cy=\"12\" r=\"10\"/>" + j("m9 6 9 6-5 1-3 5z"),
  trend: j("M3 21 21 3") + de([3, 21], [21, 3]),
  ray: j("M4 20 22 2") + de([4, 20], [11, 13]),
  extended: j("M1 23 23 1") + de([7, 17], [16, 8]),
  "info-line": j("M3 21 21 3") + de([3, 21], [21, 3]) + "<rect x=\"14\" y=\"16\" width=\"9\" height=\"7\" rx=\"2\"/>",
  angle: j("M3 21h20M3 21 21 3M12 21a9 9 0 0 0-2.6-6.4") + de([3, 21], [21, 3]),
  horizontal: j("M2 12h20") + xs(12, 12),
  "horizontal-ray": j("M4 12h19") + xs(4, 12),
  vertical: j("M12 2v20") + xs(12, 12),
  "cross-line": j("M12 1v22M1 12h22") + xs(12, 12),
  channel: j("M3 18 17 4M9 24 23 10") + de([3, 18], [17, 4], [16, 17]),
  regression: j("M3 9 21 0v15L3 24zM3 16.5 21 7.5") + de([3, 16.5], [21, 7.5]),
  "flat-channel": j("M3 12 21 4M3 21h18") + de([3, 12], [21, 4], [3, 21], [21, 21]),
  "disjoint-channel": j("M3 9 21 3M3 15l18 6") + de([3, 9], [21, 3], [3, 15], [21, 21]),
  pitchfork: j("M3 9 11 1M3 21 17 7M15 21 23 13M3 9 15 21") + de([3, 9], [3, 21], [15, 21]),
  schiff: j("M4 9 12 1M6 18 18 6M16 21 24 13M4 9 16 21H1") + de([4, 9], [1, 21], [16, 21]),
  "modified-schiff": j("M4 9 12 1M5 21 18 8M16 21 24 13M4 9 16 21H1") + de([4, 9], [1, 21], [16, 21]),
  "inside-pitchfork": j("M4 21 10 1M10 16 15 4M16 21 21 8M6.8 12 16 21H1") + de([1, 21], [6.8, 12], [16, 21]),
  fib: j("M1 3h22M1 9h22M1 15h22M1 21h22") + de([22, 9], [1, 21]),
  "fib-extension": j("M2 11 18 3M2 11v6M2 17h21M2 21h21M2 24h21") + de([2, 11], [18, 3], [2, 17]),
  "fib-channel": j("M2 12 21 2M2 18 21 8M2 24 21 14") + de([2, 12], [21, 2], [2, 18]),
  "time-zone": j("M3 1v22M11 1v22M16 1v22M22 1v22M3 6l8 11") + de([3, 6], [11, 17]),
  "fib-trend-time": j("M2 5 8 21l6-1M15 1v22M19 1v22M23 1v22") + de([2, 5], [8, 21], [14, 20]),
  fan: j("M2 22 5 1M2 22 14 1M2 22 23 1M2 22l21-10M2 22h21M2 8h14M16 8v14") + de([2, 22], [16, 8]),
  "fib-circles": "<circle cx=\"13\" cy=\"11\" r=\"10\"/><circle cx=\"13\" cy=\"11\" r=\"7\"/><circle cx=\"13\" cy=\"11\" r=\"4\"/>" + de([3, 22], [21, 3]),
  spiral: j("M2 7C9-1 23 1 21 13c-2 13-20 11-16 0 3-9 15-6 12 1-2 5-9 3-6-1") + de([11, 13], [21, 6]),
  "fib-speed-arcs": j("M1 4a11 13 0 0 0 22 0M5 4a7 9 0 0 0 14 0M9 4a3 5 0 0 0 6 0M12 12v12") + de([12, 5], [12, 19]),
  wedge: j("M3 22V3M3 22h20M3 5a17 17 0 0 1 17 17M3 10a12 12 0 0 1 12 12M3 15a7 7 0 0 1 7 7") + de([3, 3], [3, 22], [23, 22]),
  pitchfan: j("M3 22 7 2M3 22 13 1M3 22 22 2M3 22l20-11M3 22h20M7 7l10 13") + de([3, 22], [7, 7], [17, 20]),
  gann: "<rect x=\"2\" y=\"2\" width=\"21\" height=\"21\"/>" + j("M9 2v21M16 2v21M2 9h21M2 16h21") + de([2, 23], [23, 2]),
  "gann-square": "<rect x=\"2\" y=\"2\" width=\"21\" height=\"21\"/>" + j("M9 2v21M16 2v21M2 9h21M2 16h21M2 23 23 2M2 2l21 21M2 23 13 2M2 23 23 13") + de([2, 23], [23, 2]),
  "gann-fixed": "<rect x=\"2\" y=\"2\" width=\"21\" height=\"21\"/>" + j("M9 2v21M16 2v21M2 9h21M2 16h21M2 23 23 2M2 2l21 21M2 23a21 21 0 0 1 21-21") + de([2, 23]),
  brush: j("M1 21c3-3 5-11 10-11a5.5 5.5 0 0 1 0 11zM17 5c-4 3-2 4 0 6s3 1 7-3"),
  text: j("M5 7V4h14v3M12 4v17M10 21h4"),
  xabcd: j("M3 22 6 4 11 11 18 5 21 18 11 11 3 22") + de([3, 22], [6, 4], [11, 11], [18, 5], [21, 18]),
  "long-position": j("M3 5h20M3 21h20M3 16h20M11 8v6h4") + de([3, 5], [3, 21]),
  "short-position": j("M3 4h20M3 20h20M3 9h20M16 12h-2a1.3 1.3 0 0 0 0 2.5h.8a1.3 1.3 0 0 1 0 2.5H12") + de([3, 4], [3, 20]),
  emoji: "<circle cx=\"12\" cy=\"12\" r=\"10.5\"/>" + j("M9 14.5a3.25 3.25 0 0 0 6 0") + "<circle cx=\"9.5\" cy=\"10.5\" r=\".8\" fill=\"currentColor\" stroke=\"none\"/><circle cx=\"14.5\" cy=\"10.5\" r=\".8\" fill=\"currentColor\" stroke=\"none\"/>",
  ruler: j("m1.5 17.5 16-16a1 1 0 0 1 1.4 0l4.6 4.6a1 1 0 0 1 0 1.4l-16 16a1 1 0 0 1-1.4 0l-4.6-4.6a1 1 0 0 1 0-1.4zM4.5 14.5l2 2M7.5 11.5l3 3M10.5 8.5l2 2M13.5 5.5l3 3M16.5 2.5l2 2"),
  magnet: j("M4 21V10a8 8 0 0 1 16 0v11h-5V10a3 3 0 0 0-6 0v11zM4 17h5M15 17h5"),
  "magnet-strong": j("M4 16V8a8 8 0 0 1 16 0v8h-5V8a3 3 0 0 0-6 0v8zM4 12h5M15 12h5M6.5 18l-2 3h3l-2 3M17.5 18l-2 3h3l-2 3"),
  pin: j("M2 14 14 2a2 2 0 0 1 3 0l2 2a2 2 0 0 1 0 3L7 19H2zM12 5l5 5M2 14l5 5") + "<rect x=\"16\" y=\"17\" width=\"7\" height=\"6\" rx=\"1\"/>" + j("M18 17v-3a2 2 0 0 1 4-1M19.5 20v1"),
  "pin-locked": j("M2 14 14 2a2 2 0 0 1 3 0l2 2a2 2 0 0 1 0 3L7 19H2zM12 5l5 5M2 14l5 5") + "<rect x=\"16\" y=\"17\" width=\"7\" height=\"6\" rx=\"1\"/>" + j("M18 17v-3a2 2 0 0 1 4 0v3M19.5 20v1"),
  trash: j("M3 5h18M8 5V3a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2M5 5l1.8 16a1 1 0 0 0 1 1h8.4a1 1 0 0 0 1-1L19 5"),
  camera: j("M3 6h4l2-3h6l2 3h4a1 1 0 0 1 1 1v13H2V7a1 1 0 0 1 1-1z") + "<circle cx=\"12\" cy=\"13\" r=\"4\"/>",
  star: j("m12 2 3 6.2 7 1-5 4.9 1.2 6.9-6.2-3.3L5.8 21 7 14.1 2 9.2l7-1z"),
  table: "<rect x=\"2\" y=\"3\" width=\"21\" height=\"18\"/>" + j("M2 9h21M2 15h21M9 3v18M16 3v18"),
  "pin-note": j("M12 23S4 13 4 9a8 8 0 0 1 16 0c0 4-8 14-8 14z") + "<circle cx=\"12\" cy=\"9\" r=\"3\"/>",
  "price-label": "<rect x=\"8\" y=\"2\" width=\"15\" height=\"13\"/>" + j("M8 15 2 22") + xs(2, 22),
  image: "<rect x=\"2\" y=\"3\" width=\"21\" height=\"18\" rx=\"1\"/><circle cx=\"8\" cy=\"8\" r=\"2\"/>" + j("m3 20 6-8 4 5 4-7 5 10"),
  idea: j("M8 17c0-5-4-5-4-9a8 8 0 0 1 16 0c0 4-4 4-4 9zM8 20h8M10 23h4"),
  "anchored-vwap": j("M1 18c7 0 7-10 12-10s5 5 10-3M5 2v14M3 5h4v6H3M15 4v17M13 11h4v6h-4"),
  "volume-profile": j("M3 2v21M3 4h6v3H3M3 10h11v3H3M3 16h7v3H3M21 2v21") + xs(21, 2),
  sector: j("M4 22V3a19 19 0 0 1 19 19z") + de([4, 22], [4, 3], [23, 22]),
  "time-cycles": j("M1 16a5.5 5.5 0 0 1 11 0 5.5 5.5 0 0 1 11 0") + de([1, 16], [12, 16]),
  "sine-line": j("M1 12C4 2 8 2 12 12s8 10 11 0") + de([6.5, 4.5], [17.5, 19.5]),
  "arrow-left": j("M2 12 11 3v5h11v8H11v5z"),
  "arrow-right": j("M22 12 13 3v5H2v8h11v5z"),
  magic: j("m4 22 13-13 3 3L7 25M14 12l3 3M6 1v6M3 4h6M18 1v5M15.5 3.5h5M21 17v6M18 20h6"),
  highlighter: j("m3 17 5-5 2-8 7 7-8 2-5 5zM10 4l3-3M17 11l5-5M2 20c5-2 6 4 11 0l10-7"),
  arrow: j("M3 21 21 3m-6 0h6v6") + de([3, 21], [12, 12]),
  "arrow-marker": j("m2 19 12-9-3-4 12-4-4 12-4-3-10 11z"),
  "arrow-up": j("m4 12 8-10 8 10h-5v10H9V12z"),
  "arrow-down": j("m4 12 8 10 8-10h-5V2H9v10z"),
  rectangle: "<rect x=\"4\" y=\"4\" width=\"16\" height=\"16\"/>" + de([4, 4], [20, 4], [4, 20], [20, 20]),
  "rotated-rectangle": j("m3 15 12-12 6 6L9 21z") + de([3, 15], [15, 3], [21, 9], [9, 21], [9, 9], [18, 6], [15, 15], [6, 18]),
  "multi-point-path": j("m2 19 6-11 6 10 8-11m-5 0h5v5") + de([2, 19], [8, 8], [14, 18]),
  path: j("M2 19c4-14 7 8 12-3S18 5 22 4"),
  circle: "<circle cx=\"12\" cy=\"12\" r=\"10\"/>" + de([12, 12], [22, 12]),
  ellipse: "<ellipse cx=\"12\" cy=\"12\" rx=\"10\" ry=\"8\"/>" + de([2, 12], [12, 4], [22, 12], [12, 20]),
  "multi-point-polyline": j("m3 20 2-12 9-5 7 7-2 10-9-4z") + de([3, 20], [5, 8], [14, 3], [21, 10], [19, 20], [10, 16]),
  polyline: j("m2 19 5-11 6 8 5-13 4 8") + de([2, 19], [7, 8], [13, 16], [18, 3], [22, 11]),
  triangle: j("M4 3 20 21H4z") + de([4, 3], [20, 21], [4, 21]),
  arc: j("M3 21 20 3v18zM3 21A17 18 0 0 1 20 3") + de([3, 21], [20, 3], [20, 21]),
  curve: j("M3 21Q5 6 20 3") + de([3, 21], [8, 8], [20, 3]),
  "double-curve": j("M3 21C25 23 0 2 21 3") + de([3, 21], [10, 20], [14, 4], [21, 3]),
  "anchored-text": j("M2 5V2h12v3M8 2v15M5 15h6M19 10v11m-4-4 4 4 4-4") + "<circle cx=\"19\" cy=\"7\" r=\"2\"/>",
  note: "<rect x=\"3\" y=\"3\" width=\"18\" height=\"14\"/>" + j("M8 8V6h8v2M12 6v8M10 14h4M12 17v5") + xs(12, 22),
  "anchored-note": "<rect x=\"2\" y=\"2\" width=\"16\" height=\"14\"/>" + j("M6 7V5h8v2M10 5v8M8 13h4M20 15v7m-3-3 3 3 3-3"),
  "price-note": "<rect x=\"3\" y=\"3\" width=\"18\" height=\"14\"/>" + j("M12 17v5") + xs(12, 22) + "<text x=\"12\" y=\"14\" fill=\"currentColor\" stroke=\"none\" font-family=\"Arial, sans-serif\" font-size=\"12\" text-anchor=\"middle\">$</text>",
  callout: j("M3 4h18v14H8l-5 4z"),
  comment: j("M3 19v-5a9 7 0 1 1 8 5z"),
  signpost: "<circle cx=\"12\" cy=\"10\" r=\"9\"/>" + j("m12 5 1.5 3 3.5.5-2.5 2.5.5 3.5-3-1.5-3 1.5.5-3.5L7 8.5l3.5-.5zM12 19v4"),
  flag: j("M3 23V3h18l-5 6 5 6H3"),
  cypher: j("m3 21 4-17 4 10 7-8 3 13L3 21M7 4l14 15") + de([3, 21], [7, 4], [11, 14], [18, 6], [21, 19]),
  "head-shoulders": j("m2 22 4-14 4 10 3-17 4 17 3-10 3 14M2 19h21") + de([2, 22], [6, 8], [10, 18], [13, 1], [17, 18], [20, 8], [23, 22]),
  abcd: j("M3 21 6 5l13 14 2-16M3 21l16-2M6 5l15-2") + de([3, 21], [6, 5], [19, 19], [21, 3]),
  "triangle-pattern": j("m3 3 20 9L3 22zM3 22 7 5l3 14 6-10") + de([3, 3], [3, 22], [7, 5], [10, 19], [16, 9]),
  "three-drives": j("m2 21 3-16 4 19 4-16 3 16 6-20M2 21 22 4M5 5l11 19") + de([2, 21], [5, 5], [9, 24], [13, 8], [16, 24], [22, 4]),
  "elliott-impulse": gy("1", "5"),
  "elliott-correction": gy("A", "C"),
  "elliott-triangle": gy("A", "E"),
  "elliott-double-combo": gy("W", "Y"),
  "elliott-triple-combo": gy("W", "Z"),
  "cyclic-lines": j("M3 2v20M8 2v20M13 2v20M19 2v20M23 2v20") + de([3, 12], [8, 12], [13, 12]),
  "gann-fan": j("M3 22 8 1M3 22 13 1M3 22 22 2M3 22l20-12M3 22l20-5M3 22h20") + de([3, 22], [13, 11]),
  "anchored-volume-profile": j("M21 2v21M21 5H12v3h9M21 11H6v3h15M21 17H12v3h9M3 12h3") + xs(3, 12),
  forecast: j("M4 4v16M2 8h4v7H2M11 2v20M9 5h4v10H9M18 5v14M16 8h4v3h-4M20 17l2 2-2 2"),
  bars: j("M3 7v13M1 10h4v7H1M9 3v20M7 7h4v11H7M15 5v17M13 8h4v6h-4M21 2v17M19 5h4v8h-4"),
  ghost: j("M2 13v9M1 16h2v4H1M7 10v11M6 13h2v5H6M12 6v13M11 8h2v4h-2M17 1v15M16 4h2v7h-2M22 5v14M21 8h2v4h-2M1 19 23 5"),
  "price-range": j("M3 3h18M3 21h18M12 3v18m-4-14 4-4 4 4") + de([21, 3], [3, 21]),
  "date-range": j("M3 3v18h18V3M3 12h18m-4-4 4 4-4 4") + de([3, 21], [21, 3]),
  "date-price-range": "<rect x=\"3\" y=\"3\" width=\"18\" height=\"18\"/>" + j("M12 4v16M4 12h16m-11-5 3-3 3 3m2 2 3 3-3 3") + de([3, 21], [21, 3]),
  measure: j("M3 21 21 3M6 16l3 3M15 5l4 4") + de([3, 21], [21, 3]),
  projection: j("M3 19 10 10l5 5 7-11") + "<path d=\"M3 23h19\" stroke-dasharray=\"2 2\"/>",
  lock: "<rect x=\"4\" y=\"10\" width=\"15\" height=\"11\" rx=\"2\"/>" + j("M7 10V6a4.5 4.5 0 0 1 9 0v4M11.5 14v3"),
  unlock: "<rect x=\"4\" y=\"10\" width=\"15\" height=\"11\" rx=\"2\"/>" + j("M8 10C6 8 5.5 6 7 4a4 4 0 0 1 6-1M11.5 14v3"),
  eye: j("M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z") + "<circle cx=\"12\" cy=\"12\" r=\"3\"/>",
  "eye-off": j("M2 2 22 22M8 6a11 11 0 0 1 4-1c6 0 10 7 10 7l-3 4M5 8l-3 4s4 7 10 7l4-1"),
  "drawings-visible": j("M2 8s4-6.5 9-6.5S20 8 20 8s-4 6.5-9 6.5S2 8 2 8zM12 23c2-2 2.5-4.5 5-4.5a2.25 2.25 0 0 1 0 4.5zM20.5 16q-2 2 0 3t3-2") + "<circle cx=\"11\" cy=\"8\" r=\"3\"/>",
  "drawings-hidden": j("M2 2 21 19M8 2h3c5 0 9 6 9 6l-3 4M5 4 2 8s4 6.5 9 6.5l4-1M12 23c2-2 2.5-4.5 5-4.5a2.25 2.25 0 0 1 0 4.5zM20.5 16q-2 2 0 3t3-2"),
  zoom: "<circle cx=\"10.5\" cy=\"10.5\" r=\"8\"/>" + j("m16.2 16.2 4.8 4.8M7 10.5h7M10.5 7v7"),
  "zoom-out": "<circle cx=\"10.5\" cy=\"10.5\" r=\"8\"/>" + j("m16.2 16.2 4.8 4.8M7 10.5h7"),
  undo: j("M9 7 4 12l5 5M5 12h8a6 6 0 0 1 6 6"),
  redo: j("m15 7 5 5-5 5m4-5h-8a6 6 0 0 0-6 6"),
  reset: j("M4 4v6h6M6 17a8 8 0 1 0-2-8"),
  color: j("m5 18 2-5L17 3a2 2 0 0 1 3 3L10 15zM4 22h16"),
  templates: "<rect x=\"3\" y=\"3\" width=\"7\" height=\"7\" rx=\"1\"/><rect x=\"14\" y=\"3\" width=\"7\" height=\"7\" rx=\"1\"/><rect x=\"3\" y=\"14\" width=\"7\" height=\"7\" rx=\"1\"/><rect x=\"14\" y=\"14\" width=\"7\" height=\"7\" rx=\"1\"/>"
};
function Hs(t) {
  const e = Dve[t];
  if (!e) {
    throw new Error(`Unknown drawing icon: ${t}`);
  }
  return `<svg viewBox="0 0 24 24" data-drawing-icon="${t}" aria-hidden="true">${e}</svg>`;
}
const _y = "var(--interaction-accent)";
const Nve = Object.freeze({
  color: "#2962ff",
  lineWidth: 2,
  lineStyle: "solid",
  opacity: 1,
  fillOpacity: 0
});
const Ove = {
  note: {
    color: "#787878",
    lineWidth: 1
  },
  "price-note": {
    color: "#2962ff",
    lineWidth: 1.5
  },
  callout: {
    color: "#0097a7",
    lineWidth: 2
  },
  signpost: {
    color: "#787878",
    lineWidth: 1
  },
  "regression-trend": {
    color: "#2962ff",
    lineWidth: 2,
    fillOpacity: 0.3
  },
  "parallel-channel": {
    fillOpacity: 0.2
  },
  "flat-top-bottom": {
    color: "#ff9800",
    fillOpacity: 0.2
  },
  "disjoint-channel": {
    color: "#089981",
    fillOpacity: 0.2
  },
  pitchfork: {
    color: "#f23645",
    fillOpacity: 0.2
  },
  "schiff-pitchfork": {
    color: "#f23645",
    fillOpacity: 0.2
  },
  "modified-schiff-pitchfork": {
    color: "#f23645",
    fillOpacity: 0.2
  },
  "inside-pitchfork": {
    color: "#f23645",
    fillOpacity: 0.2
  },
  pitchfan: {
    color: "#f23645",
    fillOpacity: 0.2
  },
  "gann-box": {
    color: "#153899",
    opacity: 0.8
  },
  "gann-square": {
    color: "#808080"
  },
  "gann-square-fixed": {
    color: "#808080"
  },
  "gann-fan": {
    color: "#00bcd4",
    fillOpacity: 0.2
  },
  "fib-retracement": {
    color: "#808080",
    fillOpacity: 0.2
  },
  "fib-trend-extension": {
    color: "#808080",
    fillOpacity: 0.2
  },
  "fib-channel": {
    color: "#808080",
    fillOpacity: 0.2
  },
  "fib-time-zone": {
    color: "#808080"
  },
  "fib-trend-time": {
    color: "#808080",
    fillOpacity: 0.2
  },
  "fib-speed-fan": {
    color: "#808080",
    fillOpacity: 0.2
  },
  "fib-spiral": {
    color: "#00bcd4"
  },
  "fib-circles": {
    color: "#808080",
    fillOpacity: 0.2
  },
  "fib-speed-arcs": {
    color: "#808080",
    fillOpacity: 0.2
  },
  "fib-wedge": {
    color: "#808080",
    fillOpacity: 0.2
  },
  brush: {
    color: "#00bcd4"
  },
  highlighter: {
    color: "#f23645",
    lineWidth: 20,
    opacity: 0.2
  },
  rectangle: {
    color: "#9c27b0",
    fillOpacity: 0.2
  },
  "rotated-rectangle": {
    color: "#4caf50",
    fillOpacity: 0.2
  },
  circle: {
    color: "#ff9800",
    fillOpacity: 0.2
  },
  ellipse: {
    color: "#f23645",
    fillOpacity: 0.2
  },
  triangle: {
    color: "#089981",
    fillOpacity: 0.2
  },
  arc: {
    color: "#e91e63",
    fillOpacity: 0.2
  },
  "double-curve": {
    color: "#673ab7"
  },
  "multi-point-polyline": {
    color: "#00bcd4",
    fillOpacity: 0.2
  },
  path: {
    color: "#00bcd4"
  },
  polyline: {
    color: "#00bcd4"
  },
  xabcd: {
    fillOpacity: 0.15
  },
  cypher: {
    fillOpacity: 0.15
  },
  abcd: {
    color: "#089981"
  },
  "head-shoulders": {
    color: "#089981",
    fillOpacity: 0.15
  },
  "triangle-pattern": {
    color: "#673ab7",
    fillOpacity: 0.15
  },
  "three-drives": {
    color: "#673ab7",
    fillOpacity: 0.5
  },
  "elliott-impulse": {
    color: "#3d85c6"
  },
  "elliott-correction": {
    color: "#3d85c6"
  },
  "elliott-triangle": {
    color: "#ff9800"
  },
  "elliott-double-combo": {
    color: "#6aa84f"
  },
  "elliott-triple-combo": {
    color: "#6aa84f"
  },
  "cyclic-lines": {
    color: "#80ccdb"
  },
  "time-cycles": {
    color: "#159980",
    fillOpacity: 0.5
  },
  "sine-line": {
    color: "#159980"
  },
  "long-position": {
    color: "#808080",
    lineWidth: 1,
    fillOpacity: 0.2
  },
  "short-position": {
    color: "#808080",
    lineWidth: 1,
    fillOpacity: 0.2
  },
  forecast: {
    color: "#2962ff",
    lineWidth: 2
  },
  "bars-pattern": {
    color: "#2962ff",
    lineWidth: 2
  },
  sector: {
    color: "#999999",
    lineWidth: 2,
    fillOpacity: 0.2
  },
  "date-range": {
    fillOpacity: 0.4
  },
  "price-range": {
    fillOpacity: 0.4
  },
  "date-price-range": {
    fillOpacity: 0.4
  },
  "anchored-vwap": {
    color: "#1e88e5",
    lineWidth: 1
  },
  "arrow-marker": {
    color: "#1e53e5"
  },
  "arrow-up": {
    color: "#089981"
  },
  "arrow-down": {
    color: "#cc2f3c"
  }
};
function xi(t) {
  return {
    ...Nve,
    ...Ove[t]
  };
}
function I0(t) {
  return {
    0: "#808080",
    0.236: "#f23645",
    0.382: "#ff9800",
    0.5: "#4caf50",
    0.618: "#089981",
    0.786: "#00bcd4",
    1: "#808080",
    1.618: "#2962ff",
    2.618: "#f23645",
    3.618: "#9c27b0",
    4.236: "#e91e63"
  }[t] ?? "#2962ff";
}
const di = t => ["cyclic-lines", "time-cycles", "sine-line"].includes(t);
const Bve = "#6aa84f80";
const Sk = t => /^#[\da-f]{6}([\da-f]{2})?$/i.test(t.textBackgroundColor ?? "") ? t.textBackgroundColor : Bve;
function dM(t, e) {
  return e.map((n, i) => t === "time-cycles" && i === 1 ? {
    ...n,
    price: e[0].price
  } : {
    ...n
  });
}
function Fve(t, e, n, i) {
  if (!e[n] || i.time === e[1 - n]?.time) {
    return dM(t, e);
  } else {
    return e.map((r, a) => ({
      ...(a === n ? i : r),
      ...(t === "time-cycles" ? {
        price: i.price
      } : {})
    }));
  }
}
function xL(t, e, n, i, r = false) {
  const a = Math.abs(e - t);
  const o = i ? t : Math.min(t, e);
  if (![t, e, n, a].every(Number.isFinite) || a < 0.000001 || n <= 0) {
    return [];
  }
  let s = r ? Math.floor(-o / a) : Math.ceil(-o / a);
  if (!i) {
    s = Math.max(0, s);
  }
  const c = Math.floor((n - o) / a);
  const d = Math.max(1, Math.ceil((c - s + 1) / 8192));
  const u = [];
  for (let h = s; h <= c; h += d) {
    u.push(o + h * a);
  }
  return u;
}
function qve(t, e, n) {
  const i = Math.abs(e.x - t.x);
  if (i < 0.000001) {
    return t.y;
  } else {
    return (t.y + e.y) / 2 + (t.y - e.y) / 2 * Math.cos((n - t.x) * Math.PI / i);
  }
}
function zj(t, e, n) {
  const i = Math.abs(e.x - t.x);
  if (![t.x, t.y, e.x, e.y, n].every(Number.isFinite) || i < 0.000001 || n <= 0) {
    return [];
  }
  const r = Math.min(16384, Math.max(1, Math.ceil(n / Math.min(2, i / 32))));
  const a = Array.from({
    length: r + 1
  }, (o, s) => n * s / r);
  a.push(...xL(t.x, e.x, n, true));
  return [...new Set(a)].sort((o, s) => o - s).map(o => ({
    x: o,
    y: qve(t, e, o)
  }));
}
function Uve(t, e, n, i) {
  const [r, a] = e;
  if (!r || !a || !di(t)) {
    return Infinity;
  }
  const o = Math.abs(a.x - r.x);
  if (o < 0.000001) {
    return Infinity;
  }
  if (t === "cyclic-lines") {
    const d = Math.min(r.x, a.x);
    const u = Math.max(0, Math.round((n.x - d) / o));
    return Math.abs(n.x - d - u * o);
  }
  if (t === "time-cycles") {
    const d = r.x + Math.floor((n.x - r.x) / o) * o;
    if (n.y > r.y) {
      return Math.min(Math.hypot(n.x - d, n.y - r.y), Math.hypot(n.x - d - o, n.y - r.y));
    } else {
      return Math.abs(Math.hypot(n.x - d - o / 2, n.y - r.y) - o / 2);
    }
  }
  const s = zj(r, a, i);
  let c = Infinity;
  for (let d = 1; d < s.length; d++) {
    const u = s[d - 1];
    const h = s[d];
    const p = h.x - u.x;
    const f = h.y - u.y;
    const m = Math.max(0, Math.min(1, ((n.x - u.x) * p + (n.y - u.y) * f) / (p * p + f * f || 1)));
    c = Math.min(c, Math.hypot(n.x - u.x - m * p, n.y - u.y - m * f));
  }
  return c;
}
function Hj(t, e, n, i = false) {
  const [r, a = r] = e;
  if (!r || !di(t.tool)) {
    return null;
  }
  const o = xi(t.tool);
  const s = t.color ?? o.color;
  const c = t.lineStyle === "dashed" ? "7 5" : t.lineStyle === "dotted" ? "2 4" : "";
  const d = `fill="none" stroke="${s}" stroke-width="${t.lineWidth ?? o.lineWidth}" stroke-dasharray="${c}" vector-effect="non-scaling-stroke"`;
  let u = "";
  let h = "";
  if (t.tool === "cyclic-lines") {
    const p = xL(r.x, a.x, n.width, false);
    if (!p.length && Math.abs(a.x - r.x) < 0.000001 && r.x >= 0 && r.x <= n.width) {
      p.push(r.x);
    }
    for (const f of p) {
      const m = `x1="${f}" y1="0" x2="${f}" y2="${n.height}"`;
      u += `<line data-cycle-line ${m} ${d}/>`;
      h += `<line class="trading-drawing-hit-target" ${m}/>`;
    }
    if (i) {
      const f = `x1="${r.x}" y1="${r.y}" x2="${a.x}" y2="${a.y}"`;
      u += `<line data-cycle-guide ${f} fill="none" stroke="#787b86" stroke-width="1" stroke-dasharray="4 4"/>`;
      h += `<line class="trading-drawing-hit-target" ${f}/>`;
    }
  } else if (t.tool === "time-cycles") {
    const p = Math.abs(a.x - r.x);
    const f = p / 2;
    for (const m of xL(r.x, a.x, n.width, true, true)) {
      const g = `M${m},${r.y} A${f},${f} 0 0 1 ${m + p},${r.y}`;
      u += `<path data-cycle-fill d="${g} Z" fill="${Sk(t)}" stroke="none" pointer-events="none"/><path data-cycle-arc d="${g}" ${d}/>`;
      h += `<path class="trading-drawing-hit-target" d="${g}"/>`;
    }
  } else {
    const p = zj(r, a, n.width);
    if (p.length) {
      const f = "M" + p.map(m => `${m.x},${m.y}`).join(" L");
      u = `<path data-cycle-sine d="${f}" ${d} stroke-linejoin="round"/>`;
      h = `<path class="trading-drawing-hit-target" d="${f}"/>`;
    }
  }
  return {
    body: u,
    hit: h
  };
}
const Wj = ["hlc3", "hl2", "ohlc4", "close", "open", "high", "low"];
const zve = Object.freeze({
  source: "hlc3",
  bandMode: "standard-deviation",
  multiplier: 1,
  showBands: true,
  bandColor: "#4caf50",
  fillOpacity: 0.05
});
const u$ = Object.freeze({
  rows: 24,
  rowLayout: "number",
  ticksPerRow: 1,
  widthPercent: 30,
  valueArea: 70,
  upColor: "#00bcd4",
  downColor: "#ec407a",
  backgroundColor: "#b2ebf2",
  backgroundOpacity: 0.15,
  showPoc: true
});
const G2 = (t, e) => typeof t == "string" && /^#[\da-f]{6}(?:[\da-f]{2})?$/i.test(t) ? t : e;
const Fh = (t, e, n, i) => typeof t == "number" && Number.isFinite(t) ? Math.max(n, Math.min(i, t)) : e;
function vc(t) {
  const e = t && typeof t == "object" ? t : {};
  return {
    source: Wj.includes(e.source) ? e.source : "hlc3",
    bandMode: e.bandMode === "percentage" ? "percentage" : "standard-deviation",
    multiplier: Fh(e.multiplier, 1, 0, 100),
    showBands: e.showBands !== false,
    bandColor: G2(e.bandColor, zve.bandColor),
    fillOpacity: Fh(e.fillOpacity, 0.05, 0, 1)
  };
}
function Gl(t) {
  const e = t && typeof t == "object" ? t : {};
  return {
    rows: Math.round(Fh(e.rows, 24, 1, 500)),
    rowLayout: e.rowLayout === "ticks" ? "ticks" : "number",
    ticksPerRow: Math.round(Fh(e.ticksPerRow, 1, 1, 1000000000)),
    widthPercent: Fh(e.widthPercent, 30, 1, 100),
    valueArea: Fh(e.valueArea, 70, 0, 100),
    upColor: G2(e.upColor, u$.upColor),
    downColor: G2(e.downColor, u$.downColor),
    backgroundColor: G2(e.backgroundColor, u$.backgroundColor),
    backgroundOpacity: Fh(e.backgroundOpacity, 0.15, 0, 1),
    showPoc: e.showPoc !== false
  };
}
function Al(t) {
  return t === "fixed-range-volume" || t === "anchored-volume-profile";
}
function Fr(t) {
  return t === "anchored-vwap" || Al(t);
}
function p5(t, e) {
  if (t.tool === "anchored-volume-profile" && t.points.length && e.length) {
    return [t.points[0], {
      time: e[e.length - 1].time,
      price: e[e.length - 1].close
    }];
  } else {
    return t.points;
  }
}
function yg(t, e) {
  if (!t.length || !Number.isFinite(e)) {
    return -1;
  }
  let n = 0;
  let i = t.length - 1;
  while (n < i) {
    const r = n + i >>> 1;
    if (t[r].time < e) {
      n = r + 1;
    } else {
      i = r;
    }
  }
  if (n > 0 && e - t[n - 1].time < t[n].time - e) {
    return n - 1;
  } else {
    return n;
  }
}
function f5(t, e = "hlc3") {
  if (e === "hlc3") {
    return (t.high + t.low + t.close) / 3;
  } else if (e === "hl2") {
    return (t.high + t.low) / 2;
  } else if (e === "ohlc4") {
    return (t.open + t.high + t.low + t.close) / 4;
  } else {
    return t[e];
  }
}
function kL(t, e, n) {
  const i = vc(n);
  const r = [];
  let a = 0;
  let o = 0;
  let s = 0;
  for (const c of t) {
    if (!Number.isFinite(c.time) || c.time < e) {
      continue;
    }
    const d = f5(c, i.source);
    const u = c.volume;
    if (!Number.isFinite(d)) {
      continue;
    }
    if (typeof u == "number" && Number.isFinite(u) && u > 0) {
      const f = a + u;
      const m = d - o;
      o += m * u / f;
      s += u * m * (d - o);
      a = f;
    }
    if (!a) {
      continue;
    }
    const h = Math.sqrt(Math.max(0, s / a));
    const p = i.multiplier * (i.bandMode === "percentage" ? Math.abs(o) / 100 : h);
    r.push({
      time: c.time,
      price: o,
      deviation: h,
      upper: o + p,
      lower: o - p
    });
  }
  return r;
}
function m5(t, e, n) {
  if (!t.points.length) {
    return [];
  }
  if (t.tool === "anchored-vwap") {
    const r = yg(e, t.points[0].time);
    if (r < 0) {
      return t.points;
    }
    const a = f5(e[r], vc(t.vwap).source);
    return [{
      time: e[r].time,
      price: Number.isFinite(a) ? a : t.points[0].price
    }];
  }
  if (t.tool === "anchored-volume-profile") {
    const r = n ?? g5(e, p5(t, e), t.volumeProfile);
    if (r) {
      return [{
        time: r.startTime,
        price: r.total > 0 ? r.poc : r.low
      }];
    } else {
      return t.points;
    }
  }
  const i = Vj(e, t.points);
  if (i) {
    return t.points.slice(0, 2).map((r, a) => ({
      time: e[yg(e, r.time)].time,
      price: a === (t.points[0].time <= t.points[1].time ? 0 : 1) ? i.high : i.low
    }));
  } else {
    return t.points;
  }
}
function Vj(t, e) {
  if (e.length < 2) {
    return null;
  }
  const n = e.map(s => yg(t, s.time));
  if (n.some(s => s < 0)) {
    return null;
  }
  const i = Math.min(...n);
  const r = Math.max(...n);
  let a = Infinity;
  let o = -Infinity;
  for (let s = i; s <= r; s++) {
    if (Number.isFinite(t[s].low) && Number.isFinite(t[s].high) && t[s].high >= t[s].low) {
      a = Math.min(a, t[s].low);
      o = Math.max(o, t[s].high);
    }
  }
  if (Number.isFinite(a) && Number.isFinite(o)) {
    return {
      start: i,
      end: r,
      low: a,
      high: o,
      startTime: t[i].time,
      endTime: t[r].time
    };
  } else {
    return null;
  }
}
function Hve(t, e, n, i = 0) {
  const r = Gl(n);
  if (e === t) {
    return {
      low: t,
      high: e,
      step: i > 0 ? i : Math.max(1, Math.abs(t)) * 1e-9,
      count: 1
    };
  }
  if (!(i > 0) || !Number.isFinite(i)) {
    return {
      low: t,
      high: e,
      step: (e - t) / r.rows,
      count: r.rows
    };
  }
  const a = Math.floor(t / i + 1e-7);
  const o = Math.ceil(e / i - 1e-7);
  const s = Math.max(1, o - a);
  const c = s / r.rows;
  const d = Math.max(1, Math.floor(c));
  const u = Math.max(1, Math.ceil(c));
  let h = r.rowLayout === "ticks" ? r.ticksPerRow : Math.abs(Math.ceil(s / d) - r.rows) <= Math.abs(Math.ceil(s / u) - r.rows) ? d : u;
  h = Math.max(h, Math.ceil(s / 5000));
  return {
    low: a * i,
    high: o * i,
    step: h * i,
    count: Math.ceil(s / h)
  };
}
function g5(t, e, n, i = {}) {
  const r = Vj(t, e);
  if (!r) {
    return null;
  }
  const a = Gl(n);
  const o = Hve(r.low, r.high, a, i.tickSize);
  const {
    step: s
  } = o;
  const c = Array.from({
    length: o.count
  }, (g, _) => ({
    low: o.low + _ * s,
    high: r.low === r.high ? o.low + s : Math.min(o.high, o.low + (_ + 1) * s),
    up: 0,
    down: 0,
    volume: 0,
    inValueArea: false
  }));
  let d = 0;
  for (const g of i.candles ?? t.slice(r.start, r.end + 1)) {
    const _ = g.volume;
    if (!Number.isFinite(g.low) || !Number.isFinite(g.high) || g.high < g.low || typeof _ != "number" || !Number.isFinite(_) || _ <= 0) {
      continue;
    }
    d += _;
    const y = Math.max(0, Math.min(c.length - 1, Math.floor((g.low - o.low) / s + 1e-9)));
    const w = Math.max(y, Math.min(c.length - 1, Math.ceil((g.high - o.low) / s - 1e-9) - 1));
    for (let b = y; b <= w; b++) {
      const S = c[b];
      const M = g.high === g.low ? _ : _ * Math.max(0, Math.min(S.high, g.high) - Math.max(S.low, g.low)) / (g.high - g.low);
      S.volume += M;
      if (r.start === r.end ? g.close > g.open : g.close >= g.open) {
        S.up += M;
      } else {
        S.down += M;
      }
    }
  }
  const u = Math.max(...c.map(g => g.volume));
  const h = c.findIndex(g => g.volume === u);
  let p = h;
  let f = h;
  let m = c[h].volume;
  for (c[h].inValueArea = d > 0; m < d * a.valueArea / 100 && (p > 0 || f < c.length - 1);) {
    const g = p > 0 ? c[p - 1].volume : -1;
    const _ = f < c.length - 1 ? c[f + 1].volume : -1;
    const y = _ > g || _ === g && f + 1 - h <= h - p + 1;
    const w = y ? f + 1 : p - 1;
    if (m + c[w].volume > d * a.valueArea / 100 + d * 1e-12) {
      break;
    }
    if (y) {
      f = w;
    } else {
      p = w;
    }
    c[w].inValueArea = true;
    m += c[w].volume;
  }
  return {
    ...r,
    options: a,
    bins: c,
    total: d,
    maxVolume: u,
    poc: r.low === r.high ? r.low : (c[h].high + c[h].low) / 2,
    vah: c[f].high,
    val: c[p].low,
    sourceLabel: i.sourceLabel ?? "",
    tickSize: i.tickSize ?? 0
  };
}
const xk = t => `${t.x},${t.y}`;
const kk = (t, e) => `<circle class="trading-drawing-handle" data-volume-handle ${e === undefined ? "data-vwap-selection-point style=\"stroke:#2962ff;pointer-events:none\"" : `data-drawing-handle-index="${e}" style="stroke:#2962ff"`} cx="${t.x}" cy="${t.y}" r="${e === undefined ? 4 : 6}" fill="var(--trading-market-panel)" stroke-width="1.5" vector-effect="non-scaling-stroke"/>`;
function Gj(t, e, n, i, r) {
  const a = vc(t.vwap);
  const s = kL(e, t.points[0].time, a).map(f => ({
    base: n(f),
    upper: n({
      time: f.time,
      price: f.upper
    }),
    lower: n({
      time: f.time,
      price: f.lower
    })
  })).filter(f => !!f.base && !!f.upper && !!f.lower);
  let c = "";
  let d = "";
  let u = "";
  const h = n(m5(t, e)[0]);
  if (i && h) {
    u = kk(h, 0);
  }
  if (!s.length) {
    return {
      body: h ? `<text x="${h.x + 10}" y="${h.y}" fill="var(--text-secondary)" font-size="12">暂无成交量数据</text>` : "",
      hit: h ? `<circle class="trading-drawing-hit-target" cx="${h.x}" cy="${h.y}" r="7"/>` : "",
      handles: u
    };
  }
  const p = f => `M${s.map(m => xk(m[f])).join(" L")}`;
  if (a.showBands) {
    c += `<path data-vwap-fill d="${p("upper")} L${[...s].reverse().map(f => xk(f.lower)).join(" L")} Z" fill="${a.bandColor}" fill-opacity="${a.fillOpacity}" stroke="none"/>`;
  }
  for (const f of a.showBands ? ["upper", "lower", "base"] : ["base"]) {
    const m = p(f);
    const g = f === "base" ? t.color ?? "#1e88e5" : a.bandColor;
    c += `<path data-vwap-line="${f}" d="${m}" fill="none" stroke="${g}" stroke-width="${t.lineWidth ?? 1}" stroke-dasharray="${t.lineStyle === "dashed" ? "7 5" : t.lineStyle === "dotted" ? "2 4" : ""}" vector-effect="non-scaling-stroke"/>`;
    d += `<path class="trading-drawing-hit-target" d="${m}"/>`;
  }
  if (i && s.length > 3) {
    const f = s.filter(m => m.base.x >= 0 && m.base.x <= r.width);
    for (const m of new Set([Math.floor((f.length - 1) * 0.27), Math.floor((f.length - 1) * 0.78)])) {
      const g = f[m];
      if (g) {
        for (const _ of a.showBands ? [g.base, g.upper, g.lower] : [g.base]) {
          if (_.y >= 0 && _.y <= r.height) {
            u += kk(_);
          }
        }
      }
    }
  }
  return {
    body: c,
    hit: d,
    handles: u
  };
}
function jj(t, e, n, i, r, a, o) {
  const s = t.tool === "anchored-volume-profile";
  const c = (r ? t.points : m5(t, e, o)).map(n);
  const d = c[0];
  const u = c[1] ?? d;
  if (!d || !u) {
    return {
      body: "",
      hit: "",
      handles: ""
    };
  }
  let h = i ? kk(d, 0) + (t.points.length > 1 ? kk(u, 1) : "") : "";
  if (r) {
    return {
      body: `<g data-volume-preview stroke="#787b86" stroke-width="1" fill="none"><path d="M${d.x},0 V${a.height}${s ? "" : ` M${u.x},0 V${a.height} M${xk(d)} L${xk(u)}`}"/></g>`,
      hit: "",
      handles: h
    };
  }
  const p = o ?? g5(e, p5(t, e), t.volumeProfile);
  if (!p) {
    return {
      body: "",
      hit: "",
      handles: h
    };
  }
  const {
    options: f
  } = p;
  const m = n({
    time: p.startTime,
    price: p.high
  });
  const g = n({
    time: p.endTime,
    price: p.low
  });
  if (!m || !g) {
    return {
      body: "",
      hit: "",
      handles: h
    };
  }
  const _ = Math.min(m.x, g.x);
  const y = Math.max(m.x, g.x);
  const w = Math.min(m.y, g.y);
  const b = Math.max(m.y, g.y);
  const S = Math.max(1, y - _);
  const M = Math.max(1, b - w);
  let I = `<title>${(R => R.replace(/[&<>"']/g, L => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    "\"": "&quot;",
    "'": "&#39;"
  })[L]))(p.sourceLabel)}</title><rect data-volume-background x="${_}" y="${w}" width="${S}" height="${M}" fill="${f.backgroundColor}" fill-opacity="${f.backgroundOpacity}"/>`;
  let P = `<rect class="trading-drawing-hit-target" x="${_}" y="${w}" width="${S}" height="${M}" fill="none"/>`;
  if (!p.total) {
    return {
      body: `${I}<text x="${_ + 10}" y="${w + 20}" fill="var(--text-secondary)" font-size="12">暂无成交量数据</text>`,
      hit: P,
      handles: h
    };
  }
  for (const R of p.bins) {
    const L = n({
      time: p.startTime,
      price: R.high
    });
    const D = n({
      time: p.startTime,
      price: R.low
    });
    if (!L || !D) {
      continue;
    }
    const O = Math.min(L.y, D.y);
    const U = Math.max(0.5, Math.abs(D.y - L.y) - 0.5);
    const G = (s ? a.width : S) * f.widthPercent / 100 / p.maxVolume;
    const B = R.up * G;
    const F = R.down * G;
    const N = R.inValueArea ? 0.75 : 0.4;
    const z = s ? a.width - B : _;
    const V = s ? a.width - B - F : _ + B;
    I += `<g data-volume-row fill-opacity="${N}"><rect x="${z}" y="${O}" width="${B}" height="${U}" fill="${f.upColor}"/><rect x="${V}" y="${O}" width="${F}" height="${U}" fill="${f.downColor}"/></g>`;
    P += `<rect class="trading-drawing-hit-target area" x="${Math.min(z, V)}" y="${O}" width="${B + F}" height="${U}"/>`;
  }
  const E = n({
    time: p.startTime,
    price: p.poc
  });
  if (E && f.showPoc) {
    I += `<line data-volume-poc x1="${s ? 0 : _}" y1="${E.y}" x2="${s ? a.width : y}" y2="${E.y}" stroke="var(--text-primary, #131722)" stroke-width="2"/>`;
    P += `<line class="trading-drawing-hit-target" x1="${s ? 0 : _}" y1="${E.y}" x2="${s ? a.width : y}" y2="${E.y}"/>`;
  }
  return {
    body: I,
    hit: P,
    handles: h
  };
}
const Yy = 20;
const vy = "#2962ff";
const Cd = "Arial, \"Microsoft YaHei\", sans-serif";
function TL(t) {
  const e = Math.abs(t);
  const n = e >= 1000 ? 2 : e >= 1 ? 3 : e >= 0.01 ? 4 : 6;
  return t.toLocaleString("en-US", {
    minimumFractionDigits: n,
    maximumFractionDigits: n
  });
}
function Kj(t, e) {
  const n = TL(t.points[0]?.price ?? 0);
  const i = Yj({
    ...t,
    bold: t.bold ?? true
  }, e, n);
  return {
    ...i,
    text: n,
    x: e.x + 12,
    y: e.y - i.height - 24,
    width: i.width + 16,
    height: i.height + 8,
    baseline: i.baseline + 4,
    padding: 12
  };
}
function j2(t) {
  return t.tool === "text" && t.source !== "strategy";
}
function Rl(t) {
  return t.tool === "note" && t.source !== "strategy";
}
function qr(t) {
  return t.tool === "price-note" && t.source !== "strategy";
}
function Dl(t) {
  return t.tool === "pin-note" && t.source !== "strategy";
}
function Nl(t) {
  return t.tool === "callout" && t.source !== "strategy";
}
function xo(t) {
  return t.tool === "comment" && t.source !== "strategy";
}
function Md(t) {
  return t.tool === "signpost" && t.source !== "strategy";
}
function Ur(t) {
  return t.tool === "table" && t.source !== "strategy";
}
function Vi(t) {
  return j2(t) || Rl(t) || Dl(t) || Nl(t) || xo(t) || Md(t) || Ur(t);
}
let Sm;
const H1 = new Map();
function Yj(t, e, n) {
  const i = t.fontSize ?? Yy;
  const r = i * 1.3;
  const a = `${t.italic ? "italic" : "normal"} ${t.bold ? 700 : 400} ${i}px ${Cd}`;
  const o = n.split(`
`);
  if (Sm === undefined && typeof document !== "undefined") {
    Sm = document.createElement("canvas").getContext("2d");
  }
  if (Sm) {
    Sm.font = a;
  }
  const s = Sm?.measureText("Mg中文");
  const c = s?.fontBoundingBoxAscent ?? i * 0.8;
  const d = s?.fontBoundingBoxDescent ?? i * 0.2;
  const u = o.map(h => {
    const p = `${a}
${h}`;
    let f = H1.get(p);
    if (f === undefined) {
      f = Sm?.measureText(h).width ?? Array.from(h).reduce((m, g) => m + i * (g.charCodeAt(0) > 255 ? 1 : 0.6), 0);
      if (H1.size >= 512) {
        H1.clear();
      }
      H1.set(p, f);
    }
    return f;
  });
  return {
    x: e.x - 4,
    y: e.y - i - 3,
    width: Math.ceil(Math.max(12, ...u)) + 8,
    height: o.length * r + 4,
    font: a,
    fontSize: i,
    lineHeight: r,
    lines: o,
    baseline: 2 + (r - c - d) / 2 + c,
    padding: 4
  };
}
function xd(t, e, n) {
  const i = e.at(-1);
  const r = qr(t);
  const a = Yj(r ? {
    ...t,
    fontSize: t.fontSize ?? 16,
    bold: t.bold ?? true
  } : t, i, n);
  if (Dl(t)) {
    return {
      ...a,
      x: i.x - 140,
      y: i.y - 64 - a.height,
      width: Math.max(280, a.width + 24),
      height: a.height + 20,
      baseline: a.baseline + 10,
      padding: 16
    };
  }
  if (Nl(t) || xo(t)) {
    const s = Math.max(64, a.width + 24);
    const c = a.height + 16;
    return {
      ...a,
      x: xo(t) ? i.x : i.x - s / 2,
      y: xo(t) ? i.y - c : i.y - c / 2,
      width: s,
      height: c,
      baseline: a.baseline + 8,
      padding: 16
    };
  }
  if (Md(t)) {
    const s = a.width + 16;
    const c = a.height + 8;
    return {
      ...a,
      x: i.x - s / 2,
      y: i.y - c,
      width: s,
      height: c,
      baseline: a.baseline + 4,
      padding: 12
    };
  }
  if (!Rl(t) && !r) {
    return a;
  }
  const o = a.height + 8;
  return {
    ...a,
    x: i.x,
    y: i.y - o / 2,
    width: a.width + 12,
    height: o,
    baseline: a.baseline + 4,
    padding: 10
  };
}
function Wve(t, e) {
  const {
    x: n,
    y: i,
    width: r,
    height: a
  } = t;
  const o = 10;
  const s = e.x < n + r / 2;
  const c = e.y < i + a / 2;
  const d = `L ${e.x} ${e.y}`;
  const u = e.x < n || e.x > n + r || e.y < i || e.y > i + a;
  return `M ${n + o} ${i} H ${n + r - o} ${u && !s && c ? d : `Q ${n + r} ${i}`} ${n + r} ${i + o} V ${i + a - o} ${u && !s && !c ? d : `Q ${n + r} ${i + a}`} ${n + r - o} ${i + a} H ${n + o} ${u && s && !c ? d : `Q ${n} ${i + a}`} ${n} ${i + a - o} V ${i + o} ${u && s && c ? d : `Q ${n} ${i}`} ${n + o} ${i} Z`;
}
const Vve = [0, 0.382, 0.618, 1, 1.382, 1.618, 2, 2.618, 3.618, 4.236];
function Gve(t, e, n) {
  return Vve.map(i => ({
    ratio: i,
    value: n + (e - t) * i
  }));
}
const Bm = t => t.replace(/[&<>"']/g, e => ({
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  "\"": "&quot;",
  "'": "&#39;"
})[e]);
const yy = t => `${t.x},${t.y}`;
const IMAGE_REF_PREFIX = "Velune-image:";
const IMAGE_STORAGE_PREFIX = "Velune.drawing-image.v1.";
function jve(t) {
  if (!/^data:image\/(?:png|jpeg|webp|gif);base64,[a-z\d+/=]+$/i.test(t) || t.length > 2000000) {
    throw new Error("图片过大或格式不支持");
  }
  const e = crypto.randomUUID();
  localStorage.setItem(IMAGE_STORAGE_PREFIX + e, t);
  return IMAGE_REF_PREFIX + e;
}
function _5(t) {
  if (t.startsWith(IMAGE_REF_PREFIX)) {
    try {
      const e = localStorage.getItem(IMAGE_STORAGE_PREFIX + t.slice(IMAGE_REF_PREFIX.length)) ?? "";
      if (/^data:image\/(?:png|jpeg|webp|gif);base64,[a-z\d+/=]+$/i.test(e)) {
        return e;
      } else {
        return "";
      }
    } catch {
      return "";
    }
  }
  try {
    const e = new URL(t);
    if (["http:", "https:"].includes(e.protocol)) {
      return e.href;
    } else {
      return "";
    }
  } catch {
    return "";
  }
}
const Kve = new Set(["fib-trend-time", "fib-speed-arcs", "gann-square-fixed", "cyclic-lines", "time-cycles", "sine-line", "anchored-vwap", "anchored-volume-profile", "sector"]);
function Yve(t) {
  const {
    drawing: e,
    points: n,
    bounds: i,
    color: r,
    candles: a,
    project: o
  } = t;
  if (di(e.tool)) {
    return Hj(e, n, i);
  }
  if (!Kve.has(e.tool) || !n.length) {
    return null;
  }
  const s = n[0];
  const c = n[1] ?? s;
  const d = n[2] ?? c;
  const u = e.source === "strategy" ? undefined : xi(e.tool);
  const h = e.lineStyle === "dashed" ? "7 5" : e.lineStyle === "dotted" ? "2 4" : "";
  const p = (w = r) => `fill="none" stroke="${w}" stroke-width="${e.lineWidth ?? u?.lineWidth ?? 1}" stroke-dasharray="${h}" vector-effect="non-scaling-stroke"`;
  let f = "";
  let m = "";
  const g = (w, b, S = r) => {
    f += `<line x1="${w.x}" y1="${w.y}" x2="${b.x}" y2="${b.y}" ${p(S)}/>`;
    m += `<line class="trading-drawing-hit-target" x1="${w.x}" y1="${w.y}" x2="${b.x}" y2="${b.y}"/>`;
  };
  const _ = (w, b = false, S = r) => {
    f += `<path d="${w}" ${p(S)}${b ? ` style="fill:${r};fill-opacity:${u?.fillOpacity ?? 0.07}"` : ""}/>`;
    m += `<path class="trading-drawing-hit-target" d="${w}"/>`;
  };
  const y = (w, b) => {
    f += `<text x="${w.x}" y="${w.y}" fill="${r}" font-size="11">${Bm(b)}</text>`;
  };
  if (e.tool === "fib-trend-time") {
    g(s, c);
    g(c, d);
    for (const {
      ratio: w,
      value: b
    } of Gve(s.x, c.x, d.x)) {
      if (!(b < 0) && !(b > i.width)) {
        g({
          x: b,
          y: 0
        }, {
          x: b,
          y: i.height
        }, u && !e.color ? I0(w) : r);
        y({
          x: b + 4,
          y: 18
        }, String(w));
      }
    }
  } else if (e.tool === "fib-speed-arcs") {
    g(s, c);
    const w = Math.hypot(c.x - s.x, c.y - s.y);
    for (const b of [0.236, 0.382, 0.5, 0.618, 0.786, 1]) {
      const S = w * b;
      if (S < 0.1) {
        continue;
      }
      const M = c.y <= s.y ? 0 : 1;
      _(`M${s.x - S},${s.y} A${S},${S} 0 0 ${M} ${s.x + S},${s.y}`, false, u && !e.color ? I0(b) : r);
      y({
        x: s.x + S + 3,
        y: s.y - 3
      }, String(b));
    }
  } else if (e.tool === "gann-square-fixed") {
    const w = Math.max(Math.abs(c.x - s.x), Math.abs(c.y - s.y), 1);
    const b = Math.sign(c.x - s.x) || 1;
    const S = Math.sign(c.y - s.y) || -1;
    const M = (T, I) => ({
      x: s.x + b * T * w,
      y: s.y + S * I * w
    });
    for (let T = 0; T <= 5; T++) {
      g(M(T / 5, 0), M(T / 5, 1));
      g(M(0, T / 5), M(1, T / 5));
    }
    for (const T of [0.125, 0.25, 0.5, 1]) {
      g(s, M(1, T));
      if (T !== 1) {
        g(s, M(T, 1));
      }
    }
    g(M(1, 0), M(0, 1));
    for (const T of [0.25, 0.5, 0.75, 1]) {
      _(`M${yy(M(T, 0))} A${T * w},${T * w} 0 0 ${b * S > 0 ? 1 : 0} ${yy(M(0, T))}`);
    }
  } else if (e.tool === "sector") {
    const w = Math.hypot(c.x - s.x, c.y - s.y);
    const b = Math.atan2(d.y - s.y, d.x - s.x);
    const S = {
      x: s.x + Math.cos(b) * w,
      y: s.y + Math.sin(b) * w
    };
    const M = Math.atan2(c.y - s.y, c.x - s.x);
    const T = (b - M + Math.PI * 2) % (Math.PI * 2);
    _(`M${yy(s)} L${yy(c)} A${w},${w} 0 ${T > Math.PI ? 1 : 0} 1 ${yy(S)} Z`, true);
  } else {
    if (e.tool === "anchored-vwap") {
      return Gj(e, a, o, false, i);
    }
    if (e.tool === "anchored-volume-profile") {
      return jj(e, a, o, false, false, i);
    }
  }
  return {
    body: f,
    hit: m
  };
}
function Xve(t, e, n) {
  const {
    x: i,
    y: r
  } = e;
  const a = t.fontSize ?? 16;
  const o = t.text ?? "";
  if (t.tool === "flag" && t.source !== "strategy") {
    return `<line x1="${i}" y1="${r}" x2="${i}" y2="${r - 30}" stroke="#787878" stroke-width="1"/><path d="M${i + 2},${r - 30} H${i + 27} L${i + 22},${r - 22.5} L${i + 27},${r - 15} H${i + 2} Z" fill="${t.color ?? "#2962ff"}"/>`;
  }
  if (["emoji", "sticker", "icon"].includes(t.tool)) {
    const s = t.fontSize ?? (t.tool === "sticker" ? 64 : 32);
    return `<text x="${i}" y="${r}" fill="${n}" font-size="${s}" text-anchor="middle" dominant-baseline="central">${Bm(o || "🙂")}</text>`;
  }
  if (t.tool === "table") {
    const s = (o || `项目 | 数值
价格 | 0`).split(`
`).slice(0, 12).map(h => h.split(/[|\t]/).slice(0, 6));
    const c = Math.max(...s.map(h => h.length));
    const d = Math.max(72, a * 6);
    const u = a + 16;
    return s.map((h, p) => Array.from({
      length: c
    }, (f, m) => `<rect x="${i + m * d}" y="${r + p * u}" width="${d}" height="${u}" fill="var(--trading-market-panel)" stroke="${n}"/><text x="${i + m * d + 6}" y="${r + p * u + a + 5}" fill="${n}" font-size="${a}">${Bm(h[m]?.trim() ?? "")}</text>`).join("")).join("");
  }
  if (t.tool === "image") {
    const s = _5(o);
    if (s) {
      return `<image href="${Bm(s)}" x="${i}" y="${r}" width="240" height="160" preserveAspectRatio="xMidYMid meet"/>`;
    } else {
      return `<rect x="${i}" y="${r}" width="240" height="160" fill="none" stroke="${n}"/><text x="${i + 12}" y="${r + 28}" fill="${n}">请输入图片链接</text>`;
    }
  }
  if (t.tool === "price-label") {
    if (t.source !== "strategy") {
      const d = Kj(t, e);
      const u = d.y + d.height;
      return `<path d="M${d.x + 5},${d.y} H${d.x + d.width - 5} Q${d.x + d.width},${d.y} ${d.x + d.width},${d.y + 5} V${u - 5} Q${d.x + d.width},${u} ${d.x + d.width - 5},${u} H${d.x + 22} L${i},${r} L${d.x + 6},${u} H${d.x + 5} Q${d.x},${u} ${d.x},${u - 5} V${d.y + 5} Q${d.x},${d.y} ${d.x + 5},${d.y} Z" fill="${t.textBackgroundColor ?? n}"/><circle cx="${i}" cy="${r}" r="2.5" fill="${n}"/><text x="${d.x + d.padding}" y="${d.y + d.baseline}" style="font-family:${Bm(Cd)}" fill="${t.textColor ?? "#ffffff"}" font-size="${d.fontSize}" font-weight="${t.bold === false ? 400 : 700}">${Bm(d.text)}</text>`;
    }
    const s = t.points[0]?.price.toLocaleString("en-US", {
      maximumFractionDigits: 6
    }) ?? "";
    const c = s.length * a * 0.62 + 18;
    return `<path d="M${i},${r} l8,-${a + 10} h${c} v${a + 18} h-${c} Z" fill="var(--trading-market-panel)" stroke="${n}"/><text x="${i + 14}" y="${r - 6}" fill="${n}" font-size="${a}">${s}</text>`;
  }
  if (t.tool === "arrow-left" || t.tool === "arrow-right") {
    const s = t.tool === "arrow-left" ? -1 : 1;
    return `<path d="M${i + s * 12},${r} l${-s * 12},-9 v5 h${-s * 10} v8 h${s * 10} v5 Z" fill="${n}"/>`;
  }
  return null;
}
class ImageDialog {
  dialog = null;
  generation = 0;
  get open() {
    return !!this.dialog?.open;
  }
  close() {
    this.generation++;
    this.dialog?.close();
    this.dialog?.remove();
    this.dialog = null;
  }
  show(e, n, i, r) {
    this.close();
    const a = this.generation;
    const o = document.createElement("dialog");
    o.className = "trading-drawing-image-dialog";
    o.setAttribute("aria-label", translateToLanguage("图片"));
    o.innerHTML = `<form><header><h2>图片</h2><button type="button" data-image-cancel aria-label="关闭">×</button></header>
      <button type="button" class="trading-image-select" data-image-select><img hidden alt="图片预览"><span data-image-prompt><strong>选择图片</strong><small>JPG, PNG或WEBP<br>最大图像大小2MB</small></span></button>
      <input type="file" accept="image/jpeg,image/png,image/webp" data-image-file hidden>
      <p data-image-error role="alert" hidden></p>
      <label class="trading-image-opacity">透明度<input type="range" min="0" max="100" step="1" value="100" aria-label="透明度" data-image-opacity></label>
      <footer><button type="button" data-image-cancel>取消</button><button type="submit" disabled>确认</button></footer></form>`;
    this.dialog = o;
    e.append(o);
    const s = o.querySelector("[data-image-file]");
    const c = o.querySelector("img");
    const d = o.querySelector("[data-image-prompt]");
    const u = o.querySelector("[data-image-opacity]");
    const h = o.querySelector("[type=\"submit\"]");
    const p = o.querySelector("[data-image-error]");
    let f = i;
    let m = "";
    let g = 0;
    const _ = () => {
      c.style.opacity = String(Number(u.value) / 100);
    };
    if (i) {
      c.src = _5(i.reference);
      c.hidden = false;
      d.hidden = true;
      u.value = String(i.opacity * 100);
      h.disabled = false;
      _();
    }
    const y = async w => {
      const b = ++g;
      p.hidden = true;
      h.disabled = true;
      try {
        if (!["image/jpeg", "image/png", "image/webp"].includes(w.type)) {
          throw new Error("请选择 JPG、PNG 或 WEBP 图片");
        }
        if (w.size > 2097152) {
          throw new Error("最大图像大小2MB");
        }
        const S = await createImageBitmap(w);
        try {
          if (a !== this.generation || b !== g) {
            return;
          }
          const M = Math.min(1, 1024 / Math.max(S.width, S.height));
          const T = document.createElement("canvas");
          T.width = Math.max(1, Math.round(S.width * M));
          T.height = Math.max(1, Math.round(S.height * M));
          T.getContext("2d").drawImage(S, 0, 0, T.width, T.height);
          m = T.toDataURL("image/webp", 0.85);
          const I = Math.min(1, 280 / S.width, 280 / S.height);
          f = {
            reference: "",
            opacity: Number(u.value) / 100,
            width: S.width * I,
            height: S.height * I
          };
          c.src = m;
          c.hidden = false;
          d.hidden = true;
          h.disabled = false;
          _();
        } finally {
          S.close();
        }
      } catch (S) {
        if (a !== this.generation || b !== g) {
          return;
        }
        p.textContent = translateToLanguage(S instanceof Error ? S.message : "无法载入图片");
        p.hidden = false;
        h.disabled = !f;
      }
    };
    o.querySelector("[data-image-select]").addEventListener("click", () => s.click());
    s.addEventListener("change", () => {
      const w = s.files?.[0];
      if (w) {
        y(w);
      }
      s.value = "";
    });
    u.addEventListener("input", _);
    o.querySelectorAll("[data-image-cancel]").forEach(w => w.addEventListener("click", () => this.close()));
    o.addEventListener("cancel", w => {
      w.preventDefault();
      this.close();
    });
    o.querySelector("form").addEventListener("submit", w => {
      w.preventDefault();
      if (!!f && !h.disabled) {
        try {
          const b = {
            ...f,
            reference: m ? jve(m) : f.reference,
            opacity: Number(u.value) / 100
          };
          this.close();
          n(b);
        } catch (b) {
          p.textContent = translateToLanguage(b instanceof Error ? b.message : "无法保存图片");
          p.hidden = false;
        }
      }
    });
    for (const w of ["pointerdown", "click", "dblclick", "keydown"]) {
      o.addEventListener(w, b => b.stopPropagation());
    }
    o.showModal();
    if (r) {
      y(r);
    }
  }
}

function eye(t) {
  const e = [];
  const n = [];
  const i = [];
  let r = 0;
  for (const a of t.matchAll(/\s([^\s"'<>/=]+)="([^"]*)"/g)) {
    const o = a.index + a[0].length - a[2].length - 1;
    i.push(t.slice(r, o));
    e.push(a[1]);
    n.push(a[2]);
    r = o + a[2].length;
  }
  i.push(t.slice(r));
  return {
    literals: i,
    names: e,
    values: n
  };
}
function tye(t, e) {
  const n = [];
  let i = 0;
  for (let r = 0; r < e.names.length; r++) {
    const a = e.literals[r];
    if (!t.startsWith(a, i)) {
      return null;
    }
    i += a.length;
    const o = t.indexOf("\"", i);
    if (o < 0) {
      return null;
    }
    n.push(t.slice(i, o));
    i = o;
  }
  if (t.slice(i) === e.literals.at(-1)) {
    return n;
  } else {
    return null;
  }
}
function nye(t, e) {
  const n = [t, ...t.querySelectorAll("*")].flatMap(i => Array.from(i.attributes, r => ({
    element: i,
    name: r.name
  })));
  if (n.length === e.names.length && n.every((i, r) => i.name === e.names[r])) {
    return n;
  } else {
    return null;
  }
}
function iye(t, e) {
  if (!e) {
    return null;
  }
  const n = [t, ...t.querySelectorAll("*")];
  if (!n.some(i => i.localName === "line") || n.some(i => !["g", "line"].includes(i.localName) || i.hasAttribute("transform") || i.localName === "line" && ["x1", "x2", "y1", "y2"].some(r => !i.hasAttribute(r)))) {
    return null;
  } else {
    return e.map(({
      element: i,
      name: r
    }) => i.localName === "line" ? r === "x1" || r === "x2" ? "x" : r === "y1" || r === "y2" ? "y" : null : null);
  }
}
function rye(t, e, n) {
  if (!t) {
    return null;
  }
  const i = {};
  for (let r = 0; r < n.length; r++) {
    const a = t[r];
    if (!a) {
      if (n[r] !== e[r]) {
        return null;
      }
      continue;
    }
    const o = Number(n[r]) - Number(e[r]);
    if (!Number.isFinite(o)) {
      return null;
    }
    if (i[a] === undefined) {
      i[a] = o;
    } else if (Math.abs(i[a] - o) > 1e-7) {
      return null;
    }
  }
  if (i.x === undefined || i.y === undefined) {
    return null;
  } else {
    return {
      x: i.x,
      y: i.y
    };
  }
}
function Zj(t, e) {
  if (t.nodeType !== e.nodeType || t.nodeName !== e.nodeName) {
    t.parentNode.replaceChild(e, t);
    return e;
  }
  if (t.nodeType === 1) {
    const n = t;
    const i = e;
    for (const a of Array.from(n.attributes)) {
      if (!i.hasAttribute(a.name)) {
        n.removeAttribute(a.name);
      }
    }
    for (const a of Array.from(i.attributes)) {
      if (n.getAttribute(a.name) !== a.value) {
        n.setAttribute(a.name, a.value);
      }
    }
    let r = t.firstChild;
    for (const a of Array.from(e.childNodes)) {
      if (!r) {
        t.appendChild(a);
      } else {
        const o = r.nextSibling;
        Zj(r, a);
        r = o;
      }
    }
    while (r) {
      const a = r.nextSibling;
      t.removeChild(r);
      r = a;
    }
  } else if (t.nodeValue !== e.nodeValue) {
    t.nodeValue = e.nodeValue;
  }
  return t;
}
class ManualDrawingLayer {
  groups = new Map();
  parser;
  root;
  viewportTransform = null;
  order = [];
  constructor(e) {
    this.root = e;
    this.parser = e.ownerDocument.createElementNS("http://www.w3.org/2000/svg", "g");
  }
  update(e, n) {
    this.rebaseViewport();
    const i = this.groups.get(e);
    if (i?.markup === n) {
      return;
    }
    if (i) {
      i.segment = undefined;
    }
    if (!n) {
      i?.node.remove();
      this.groups.delete(e);
      return;
    }
    const r = i?.bindings ? tye(n, i.template) : null;
    if (i?.bindings && r && r.every((d, u) => d === i.template.values[u] || !d.includes("&"))) {
      const d = rye(i.axes, i.template.values, r);
      if (d) {
        const h = (i.translation?.x ?? 0) + d.x;
        const p = (i.translation?.y ?? 0) + d.y;
        i.node.setAttribute("transform", `translate(${h} ${p})`);
        i.translation = {
          x: h,
          y: p
        };
        i.markup = n;
        i.template.values = r;
        return;
      }
      const u = i.translation !== null;
      if (u) {
        i.node.removeAttribute("transform");
        i.translation = null;
      }
      r.forEach((h, p) => {
        if (u || h !== i.template.values[p]) {
          const {
            element: f,
            name: m
          } = i.bindings[p];
          f.setAttribute(m, h);
        }
      });
      i.markup = n;
      i.template.values = r;
      return;
    }
    this.parser.innerHTML = n;
    const a = this.parser.firstElementChild;
    if (!a) {
      return;
    }
    const o = i ? Zj(i.node, a) : a;
    if (!i) {
      this.root.appendChild(o);
    }
    const s = eye(n);
    const c = nye(o, s);
    this.groups.set(e, {
      markup: n,
      node: o,
      template: s,
      bindings: c,
      axes: iye(o, c),
      translation: null
    });
  }
  rebaseViewport() {
    if (this.viewportTransform) {
      this.root.removeAttribute("transform");
      this.viewportTransform = null;
      for (const e of this.groups.values()) {
        if (!!e.segment && !!e.bindings) {
          e.node.removeAttribute("transform");
          e.translation = null;
          for (let n = 0; n < e.bindings.length; n++) {
            const {
              element: i,
              name: r
            } = e.bindings[n];
            if (r === "x1" || r === "x2" || r === "y1" || r === "y2") {
              const a = String(e.segment[r]);
              i.setAttribute(r, a);
              e.template.values[n] = a;
            }
          }
          e.markup = null;
        }
      }
    }
  }
  transformViewport(e) {
    if (!e.length || e.length !== this.order.length || !this.viewportTransform && this.root.hasAttribute("transform")) {
      return false;
    }
    const n = e[0].segment;
    const i = this.groups.get(e[0].id)?.segment;
    if (!n || !i || Math.abs(i.x2 - i.x1) < 1e-8 || Math.abs(i.y2 - i.y1) < 1e-8) {
      return false;
    }
    const r = (n.x2 - n.x1) / (i.x2 - i.x1);
    const a = (n.y2 - n.y1) / (i.y2 - i.y1);
    const o = n.x1 - r * i.x1;
    const s = n.y1 - a * i.y1;
    if (![r, a, o, s].every(Number.isFinite) || r <= 0 || a <= 0) {
      return false;
    }
    for (let c = 0; c < e.length; c++) {
      const d = e[c];
      const u = d.segment;
      const h = this.groups.get(d.id)?.segment;
      if (d.id !== this.order[c] || !u || !h || u.key !== h.key || Math.abs(u.x1 - (h.x1 * r + o)) > 1e-7 || Math.abs(u.x2 - (h.x2 * r + o)) > 1e-7 || Math.abs(u.y1 - (h.y1 * a + s)) > 1e-7 || Math.abs(u.y2 - (h.y2 * a + s)) > 1e-7) {
        return false;
      }
    }
    if (Math.abs(r - 1) > 1e-12 || Math.abs(a - 1) > 1e-12 || Math.abs(o) > 1e-9 || Math.abs(s) > 1e-9) {
      const c = this.viewportTransform ?? {
        sx: 1,
        sy: 1,
        x: 0,
        y: 0
      };
      const d = {
        sx: r * c.sx,
        sy: a * c.sy,
        x: r * c.x + o,
        y: a * c.y + s
      };
      this.root.setAttribute("transform", `matrix(${d.sx} 0 0 ${d.sy} ${d.x} ${d.y})`);
      this.viewportTransform = d;
    }
    for (const c of e) {
      this.groups.get(c.id).segment = c.segment;
    }
    return true;
  }
  updateSegment(e, n) {
    const i = this.groups.get(e);
    const r = i?.segment;
    if (!i?.bindings || !r || r.key !== n.key) {
      return false;
    }
    const a = n.x1 - r.x1;
    const o = n.y1 - r.y1;
    if (Math.abs(n.x2 - r.x2 - a) < 1e-7 && Math.abs(n.y2 - r.y2 - o) < 1e-7) {
      if (a || o) {
        const s = (i.translation?.x ?? 0) + a;
        const c = (i.translation?.y ?? 0) + o;
        i.node.setAttribute("transform", `translate(${s} ${c})`);
        i.translation = {
          x: s,
          y: c
        };
      }
    } else {
      if (i.translation) {
        i.node.removeAttribute("transform");
      }
      for (const {
        element: s,
        name: c
      } of i.bindings) {
        if (c === "x1" || c === "x2" || c === "y1" || c === "y2") {
          s.setAttribute(c, String(n[c]));
        }
      }
      i.translation = null;
    }
    for (let s = 0; s < i.bindings.length; s++) {
      const c = i.bindings[s].name;
      if (c === "x1" || c === "x2" || c === "y1" || c === "y2") {
        i.template.values[s] = String(n[c]);
      }
    }
    i.markup = null;
    i.segment = n;
    return true;
  }
  render(e) {
    if (this.transformViewport(e)) {
      return;
    }
    this.rebaseViewport();
    const n = new Set(e.map(r => r.id));
    for (const [r, a] of this.groups) {
      if (!n.has(r)) {
        a.node.remove();
        this.groups.delete(r);
      }
    }
    for (const {
      id: r,
      markup: a,
      segment: o,
      render: s
    } of e) {
      if (o && this.updateSegment(r, o)) {
        continue;
      }
      this.update(r, a ?? s?.() ?? "");
      const c = this.groups.get(r);
      if (c) {
        c.segment = o && c.axes && c.bindings?.every(({
          element: d,
          name: u
        }) => !["x1", "x2", "y1", "y2"].includes(u) || Number(d.getAttribute(u)) === o[u] && (d.getAttribute("vector-effect") === "non-scaling-stroke" || d.classList.contains("trading-drawing-hit-target"))) ? o : undefined;
      }
    }
    let i = this.root.firstElementChild;
    for (const {
      id: r
    } of e) {
      const a = this.groups.get(r)?.node;
      if (a) {
        if (a !== i) {
          this.root.insertBefore(a, i);
        }
        i = a.nextElementSibling;
      }
    }
    this.order = e.map(r => r.id);
  }
}
const oye = "[data-horizontal-line-add-text]:not([data-drawing-text-position=\"center\"])";
const sye = ".trading-drawing-geometry :is(line,polyline,polygon,rect,circle,ellipse,path)[stroke]";
function lye(t, e, n) {
  const i = n.x - e.x;
  const r = n.y - e.y;
  const a = Math.max(0, Math.min(1, ((t.x - e.x) * i + (t.y - e.y) * r) / (i * i + r * r || 1)));
  return Math.hypot(t.x - e.x - a * i, t.y - e.y - a * r);
}
function cye(t, e, n) {
  let i = 0;
  let r = 1;
  for (const [a, o, s, c] of [[t.x, e.x - t.x, n.left, n.right], [t.y, e.y - t.y, n.top, n.bottom]]) {
    if (Math.abs(o) < 1e-8) {
      if (a < s || a > c) {
        return null;
      }
      continue;
    }
    const d = (s - a) / o;
    const u = (c - a) / o;
    i = Math.max(i, Math.min(d, u));
    r = Math.min(r, Math.max(d, u));
  }
  if (i > r) {
    return null;
  } else {
    return [{
      x: t.x + (e.x - t.x) * i,
      y: t.y + (e.y - t.y) * i
    }, {
      x: t.x + (e.x - t.x) * r,
      y: t.y + (e.y - t.y) * r
    }];
  }
}
function dye(t, e, n) {
  let i = null;
  let r = -1;
  const a = [...t.querySelectorAll(sye)].filter(o => getComputedStyle(o).stroke !== "none");
  for (const o of a) {
    const s = getComputedStyle(o);
    if (s.stroke === "none" || s.stroke === "transparent" || +s.opacity == 0 || s.visibility === "hidden") {
      continue;
    }
    const c = o.getScreenCTM();
    if (!c) {
      continue;
    }
    const d = p => new DOMPoint(p.x, p.y).matrixTransform(c);
    const u = Math.max(7, (Number.parseFloat(s.strokeWidth) || 0) / 2 + 2);
    const h = (p, f, m) => {
      const g = cye(p, f, n);
      if (!g) {
        return;
      }
      const _ = lye(e, ...g);
      const y = o.classList.contains("trading-fibonacci-level-line") && _ <= 3 ? 1 : 0;
      if (_ > u || y < r || i && y === r && _ >= i.distance) {
        return;
      }
      let w = Math.atan2(f.y - p.y, f.x - p.x) * 180 / Math.PI;
      if (w > 90) {
        w -= 180;
      }
      if (w < -90) {
        w += 180;
      }
      i = {
        distance: _,
        angle: w,
        color: s.stroke,
        point: m ?? {
          x: (g[0].x + g[1].x) / 2,
          y: (g[0].y + g[1].y) / 2
        }
      };
      r = y;
    };
    if (o instanceof SVGLineElement) {
      h(d({
        x: o.x1.baseVal.value,
        y: o.y1.baseVal.value
      }), d({
        x: o.x2.baseVal.value,
        y: o.y2.baseVal.value
      }));
    } else if (o instanceof SVGPolylineElement || o instanceof SVGPolygonElement || o instanceof SVGRectElement) {
      const p = o instanceof SVGRectElement ? (() => {
        const f = o.x.baseVal.value;
        const m = o.y.baseVal.value;
        const g = o.width.baseVal.value;
        const _ = o.height.baseVal.value;
        return [{
          x: f,
          y: m
        }, {
          x: f + g,
          y: m
        }, {
          x: f + g,
          y: m + _
        }, {
          x: f,
          y: m + _
        }];
      })() : Array.from({
        length: o.points.numberOfItems
      }, (f, m) => o.points.getItem(m));
      if (!(o instanceof SVGPolylineElement) && p.length) {
        p.push(p[0]);
      }
      for (let f = 1; f < p.length; f++) {
        h(d(p[f - 1]), d(p[f]));
      }
    } else {
      const p = o.getTotalLength();
      if (!(p > 0) || !Number.isFinite(p)) {
        continue;
      }
      const f = Math.min(128, Math.max(16, Math.ceil(p / 12)));
      let m = 0;
      let g = Infinity;
      for (let w = 0; w <= f; w++) {
        const b = d(o.getPointAtLength(p * w / f));
        const S = Math.hypot(b.x - e.x, b.y - e.y);
        if (S < g) {
          g = S;
          m = p * w / f;
        }
      }
      let _ = p / f;
      for (let w = 0; w < 8; w++) {
        for (const b of [Math.max(0, m - _), Math.min(p, m + _)]) {
          const S = d(o.getPointAtLength(b));
          const M = Math.hypot(S.x - e.x, S.y - e.y);
          if (M < g) {
            g = M;
            m = b;
          }
        }
        _ /= 2;
      }
      const y = d(o.getPointAtLength(m));
      h(d(o.getPointAtLength(Math.max(0, m - 2))), d(o.getPointAtLength(Math.min(p, m + 2))), y);
    }
  }
  if (!a.length) {
    const o = t.querySelector(".trading-drawing-geometry :is(text,path,polygon)[fill]");
    if (o) {
      const s = o.getBoundingClientRect();
      if (e.x >= s.left && e.x <= s.right && e.y >= s.top && e.y <= s.bottom) {
        return {
          point: {
            x: (s.left + s.right) / 2,
            y: (s.top + s.bottom) / 2
          },
          angle: 0,
          distance: 0,
          color: getComputedStyle(o).fill
        };
      }
    }
  }
  return i;
}
class HoverDrawingText {
  pointer = null;
  active = null;
  frame = null;
  invalidated = false;
  destroyed = false;
  overlay;
  content;
  enabled;
  constructor(e, n, i) {
    this.overlay = e;
    this.content = n;
    this.enabled = i;
    document.addEventListener("pointermove", this.move);
    document.addEventListener("pointerout", this.leave);
    window.addEventListener("blur", this.reset);
  }
  clear() {
    this.active?.removeAttribute("data-line-hover");
    this.active = null;
  }
  reset = () => {
    this.pointer = null;
    this.clear();
  };
  leave = e => {
    if (!e.relatedTarget) {
      this.reset();
    }
  };
  move = e => {
    if (e.pointerType === "touch") {
      this.reset();
      return;
    }
    this.pointer = {
      x: e.clientX,
      y: e.clientY
    };
    this.queue();
  };
  queue() {
    if (!this.destroyed && this.frame === null) {
      this.frame = requestAnimationFrame(() => {
        this.frame = null;
        this.update();
      });
    }
  }
  refresh() {
    this.invalidated = true;
    if (this.pointer) {
      this.queue();
    }
  }
  update() {
    const e = this.invalidated;
    this.invalidated = false;
    if (!this.pointer || !this.enabled()) {
      this.clear();
      return;
    }
    const n = document.elementFromPoint(this.pointer.x, this.pointer.y);
    if (!n || !this.content.contains(n)) {
      this.clear();
      return;
    }
    const i = n.closest("[data-drawing-id]");
    const r = i?.querySelector(oye);
    if (!i || !r) {
      this.clear();
      return;
    }
    if (r === this.active && r.contains(n) && !e) {
      return;
    }
    const a = r.getScreenCTM();
    const o = r === this.active && r.contains(n) && a ? new DOMPoint(0, 0).matrixTransform(a) : this.pointer;
    const s = dye(i, o, this.overlay.getBoundingClientRect());
    const c = r.parentNode instanceof SVGGraphicsElement ? r.parentNode.getScreenCTM() : null;
    if (!s || !c) {
      this.clear();
      return;
    }
    const d = i.querySelector("[data-drawing-text-position=\"center\"]");
    const u = d?.getScreenCTM();
    if (d && u && +getComputedStyle(d).opacity > 0) {
      const p = new DOMPoint(0, 0).matrixTransform(u);
      if (Math.hypot(p.x - s.point.x, p.y - s.point.y) < 24) {
        this.clear();
        return;
      }
    }
    const h = new DOMPoint(s.point.x, s.point.y).matrixTransform(c.inverse());
    if (r !== this.active) {
      this.clear();
    }
    this.active = r;
    r.setAttribute("transform", `translate(${h.x} ${h.y}) rotate(${s.angle})`);
    r.style.color = s.color;
    r.setAttribute("data-line-hover", "true");
  }
  destroy() {
    this.destroyed = true;
    if (this.frame !== null) {
      cancelAnimationFrame(this.frame);
    }
    this.reset();
    document.removeEventListener("pointermove", this.move);
    document.removeEventListener("pointerout", this.leave);
    window.removeEventListener("blur", this.reset);
  }
}
function Tk(t = "") {
  const e = t.split(`
`).slice(0, 12).map(i => i.split(/[|\t]/).slice(0, 6));
  const n = Math.max(3, ...e.map(i => i.length));
  return Array.from({
    length: Math.max(3, e.length)
  }, (i, r) => Array.from({
    length: n
  }, (a, o) => e[r]?.[o] ?? ""));
}
function O7(t, e, n) {
  const i = Tk(t);
  i[e.row][e.column] = n.replace(/[|\t\r\n]/g, " ");
  return i.map(r => r.join("|")).join(`
`);
}
function ML(t, e) {
  const n = e[0];
  const i = e[1] ?? {
    x: n.x + 540,
    y: n.y + 144
  };
  const r = Tk(t.text);
  return {
    x: Math.min(n.x, i.x),
    y: Math.min(n.y, i.y),
    width: Math.max(36, Math.abs(i.x - n.x)),
    height: Math.max(24, Math.abs(i.y - n.y)),
    rows: r,
    columns: r[0].length
  };
}
function hye(t, e, n) {
  const i = ML(t, e);
  return {
    row: Math.max(0, Math.min(i.rows.length - 1, Math.floor((n.y - i.y) / (i.height / i.rows.length)))),
    column: Math.max(0, Math.min(i.columns - 1, Math.floor((n.x - i.x) / (i.width / i.columns))))
  };
}
class CrosshairOverlay {
  frame = null;
  pending = null;
  surface = null;
  destroyed = false;
  overlay;
  getSurface;
  constructor(e, n) {
    this.overlay = e;
    this.getSurface = n;
    e.addEventListener("pointerenter", this.queue);
    e.addEventListener("pointermove", this.queue);
    e.addEventListener("pointerdown", this.queue);
    e.addEventListener("pointerup", this.queue);
    e.addEventListener("pointerleave", this.clear);
    e.addEventListener("pointercancel", this.clear);
    window.addEventListener("blur", this.clear);
  }
  queue = e => {
    if (!this.destroyed && e.pointerType !== "touch" && e.isPrimary !== false) {
      this.pending = e;
      if (this.frame === null) {
        this.frame = window.requestAnimationFrame(this.flush);
      }
    }
  };
  flush = () => {
    this.frame = null;
    const e = this.pending;
    this.pending = null;
    if (!e || this.destroyed) {
      return;
    }
    const n = this.getSurface();
    if (!n?.isConnected || !this.overlay.isConnected) {
      this.clear();
      return;
    }
    const i = n.getBoundingClientRect();
    if (i.width <= 0 || i.height <= 0 || e.clientX < i.left || e.clientX >= i.right || e.clientY < i.top || e.clientY >= i.bottom) {
      this.clear();
      return;
    }
    const r = {
      clientX: e.clientX,
      clientY: e.clientY,
      screenX: e.screenX,
      screenY: e.screenY,
      ctrlKey: e.ctrlKey,
      shiftKey: e.shiftKey,
      altKey: e.altKey,
      metaKey: e.metaKey,
      view: window,
      bubbles: false,
      buttons: 0
    };
    if (n !== this.surface) {
      this.clear();
      this.surface = n;
      n.dispatchEvent(new MouseEvent("mouseenter", r));
    } else {
      n.dispatchEvent(new MouseEvent("mousemove", r));
    }
  };
  clear = () => {
    if (this.frame !== null) {
      window.cancelAnimationFrame(this.frame);
    }
    this.frame = null;
    this.pending = null;
    const e = this.surface;
    this.surface = null;
    if (e?.isConnected) {
      e.dispatchEvent(new MouseEvent("mouseleave", {
        view: window
      }));
    }
  };
  destroy() {
    if (!this.destroyed) {
      this.destroyed = true;
      this.clear();
      this.overlay.removeEventListener("pointerenter", this.queue);
      this.overlay.removeEventListener("pointermove", this.queue);
      this.overlay.removeEventListener("pointerdown", this.queue);
      this.overlay.removeEventListener("pointerup", this.queue);
      this.overlay.removeEventListener("pointerleave", this.clear);
      this.overlay.removeEventListener("pointercancel", this.clear);
      window.removeEventListener("blur", this.clear);
    }
  }
}
function fye(t) {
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
function mye(t) {
  const {
    start: e,
    end: n,
    first: i,
    second: r
  } = t;
  const a = Number.isFinite(t.precision) ? Math.max(0, Math.min(12, t.precision)) : 2;
  const o = n.price - e.price;
  const s = (g, _) => (Object.is(g, -0) ? 0 : g).toLocaleString("en-US", {
    minimumFractionDigits: _,
    maximumFractionDigits: _
  });
  const c = (g, _) => `${g > 0 ? "+" : ""}${s(g, _)}`;
  const d = e.price ? o / e.price * 100 : 0;
  const u = t.minMove > 0 ? t.minMove : 10 ** -a;
  const h = r.x - i.x;
  const p = r.y - i.y;
  let f = Math.atan2(-p, h) * 180 / Math.PI;
  if (f > 90) {
    f -= 180;
  }
  if (f < -90) {
    f += 180;
  }
  const m = t.bars === null ? "—" : s(Math.round(Math.abs(t.bars)), 0);
  return [`${c(o, a)} (${c(d, 2)}%), ${c(Math.round(o / u), 0)}`, translateWithEnglishFallback(`${m}根K线 (${fye(n.time - e.time)}), 距离: ${s(Math.round(Math.hypot(h, p)), 0)} px`), `${s(Number(f.toFixed(2)), 2)}°`];
}
const gye = ["M5 3h14M5 21h14M12 5v14m-4-11 4-4 4 4m-8 8 4 4 4-4", "M2 3v18M22 3v18M5 12h14m-11-4-4 4 4 4m8-8 4 4-4 4M10 5v4m4 6v4", "M4 20h17M4 20 13 3M10 9a12 12 0 0 1 5 11"];
let by;
function _ye(t, e, n, i, r = 1) {
  if (by === undefined && typeof document !== "undefined") {
    by = document.createElement("canvas").getContext("2d");
  }
  if (by) {
    by.font = "400 14px Inter, \"Segoe UI\", \"Microsoft YaHei\", sans-serif";
  }
  const a = Math.max(...t.map(T => by?.measureText(T).width ?? Array.from(T).length * 8));
  const o = Math.ceil(a) + 64;
  const s = 112;
  const c = 16;
  const d = {
    x: (e.x + n.x) / 2,
    y: (e.y + n.y) / 2
  };
  const u = (n.x - e.x) * (n.y - e.y) >= 0;
  const h = d.x + c;
  const p = d.x - o - c;
  const f = d.y - s - c;
  const m = d.y + c;
  const g = u ? [[h, f], [p, m]] : [[p, f], [h, m]];
  const [_, y] = g.find(([T, I]) => T >= 6 && I >= 6 && T + o <= i.width - 6 && I + s <= i.height - 6) ?? g[0];
  const w = Math.min(1, Math.max(0, i.width - 12) / o, Math.max(0, i.height - 12) / s);
  const b = Math.max(6, Math.min(_, i.width - o * w - 6));
  const S = Math.max(6, Math.min(y, i.height - s * w - 6));
  const M = T => T.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
  return `<g class="trading-info-line-card" data-i18n-skip transform="translate(${b} ${S}) scale(${w})" opacity="${r}"><rect class="trading-info-line-background" width="${o}" height="${s}" rx="5" />${t.map((T, I) => `<g transform="translate(0 ${24 + I * 32})"><path d="${gye[I]}" transform="translate(14 -10) scale(.833333)" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" /><text x="48" y="0" dominant-baseline="central" fill="currentColor" font-size="14" font-weight="400">${M(T)}</text></g>`).join("")}</g>`;
}
function vye(t, e) {
  const n = e.x - t.x;
  const i = e.y - t.y;
  const r = Math.hypot(n, i);
  const a = r === 0 ? 0 : Math.atan2(-i, n);
  const o = Number((a * 180 / Math.PI).toFixed(2));
  const s = Math.min(56, r);
  const c = {
    x: t.x + s,
    y: t.y
  };
  const d = r === 0 ? {
    ...t
  } : {
    x: t.x + s * n / r,
    y: t.y + s * i / r
  };
  const u = s > 0 && (i !== 0 || n < 0) ? `M ${c.x} ${c.y} A ${s} ${s} 0 0 ${a < 0 ? 1 : 0} ${d.x} ${d.y}` : "";
  return {
    angle: o,
    radius: s,
    baselineEnd: c,
    arcEnd: d,
    arcPath: u,
    label: `${Object.is(o, -0) ? "0.00" : o.toFixed(2)}°`,
    labelPosition: {
      x: c.x + 10,
      y: t.y
    }
  };
}
function yye(t, e, n, i) {
  const r = vye(t, e);
  return `<g class="trading-trend-angle-annotation" opacity="${i}"><g fill="none" stroke="${n}" stroke-width="1" stroke-dasharray="1 2"><line class="trading-trend-angle-baseline" x1="${t.x}" y1="${t.y}" x2="${r.baselineEnd.x}" y2="${r.baselineEnd.y}" />${r.arcPath ? `<path class="trading-trend-angle-arc" d="${r.arcPath}" />` : ""}</g><text class="trading-trend-angle-label" x="${r.labelPosition.x}" y="${r.labelPosition.y}" dominant-baseline="central" fill="${n}" font-size="12" font-weight="400">${r.label}</text></g>`;
}
const K2 = "#f23645";
const wy = "#2962ff";
const h$ = "#089981";
const W1 = (t, e) => ({
  x: (t.x + e.x) / 2,
  y: (t.y + e.y) / 2
});
const Cb = (t, e) => ({
  x: t.x + e.x,
  y: t.y + e.y
});
const p$ = (t, e) => ({
  x: t.x - e.x,
  y: t.y - e.y
});
const Y2 = t => Math.hypot(t.x, t.y);
function Cs(t) {
  return ["pitchfork", "schiff-pitchfork", "modified-schiff-pitchfork", "inside-pitchfork"].includes(t);
}
function bye(t, e) {
  const n = [];
  const i = [];
  const [r, a, o] = e;
  const s = r && a ? t === "pitchfork" ? r : t === "schiff-pitchfork" ? {
    x: r.x,
    y: (r.y + a.y) / 2
  } : W1(r, a) : r;
  const c = a && o ? W1(a, o) : a;
  const d = s && c ? p$(t === "inside-pitchfork" && o ? o : c, s) : {
    x: 0,
    y: 0
  };
  const u = (m, g, _, y = K2, w = false) => {
    if (Y2(p$(_, g)) > 1e-7) {
      n.push({
        part: m,
        from: g,
        to: _,
        color: y,
        ray: w
      });
    }
  };
  if (!r || !a || e.some(m => !Number.isFinite(m.x) || !Number.isFinite(m.y))) {
    return {
      lines: n,
      bands: i,
      origin: s,
      center: c,
      direction: d
    };
  }
  if (!o) {
    u("baseline", r, a, K2, t === "modified-schiff-pitchfork");
    return {
      lines: n,
      bands: i,
      origin: s,
      center: c,
      direction: d
    };
  }
  if (Y2(p$(a, o)) < 1e-7) {
    u("baseline", r, a);
    if (t === "schiff-pitchfork") {
      u("stem", s, a);
    }
    u("preview-ray", a, Cb(a, d), wy, true);
    return {
      lines: n,
      bands: i,
      origin: s,
      center: c,
      direction: d
    };
  }
  if (t !== "pitchfork") {
    u("baseline", r, a);
  }
  u("crossbar", a, o);
  if (Y2(d) < 1e-7) {
    return {
      lines: n,
      bands: i,
      origin: s,
      center: c,
      direction: d
    };
  }
  if (t === "inside-pitchfork") {
    u("stem", s, o);
  }
  const h = t === "inside-pitchfork" ? c : s;
  u("median", h, Cb(h, d), K2, true);
  const p = W1(c, a);
  const f = W1(c, o);
  for (const [m, g, _] of [["outer-b", a, wy], ["inner-b", p, h$], ["inner-c", f, h$], ["outer-c", o, wy]]) {
    u(m, g, Cb(g, d), _, true);
  }
  i.push({
    part: "outer-b",
    from: a,
    to: p,
    color: wy
  }, {
    part: "inner",
    from: p,
    to: f,
    color: h$
  }, {
    part: "outer-c",
    from: f,
    to: o,
    color: wy
  });
  return {
    lines: n,
    bands: i,
    origin: s,
    center: c,
    direction: d
  };
}
function wye(t, e, n) {
  const {
    width: i,
    height: r
  } = n;
  const a = Y2(e);
  if (a < 1e-7 || i <= 0 || r <= 0) {
    return [];
  }
  const o = {
    x: e.x / a,
    y: e.y / a
  };
  const s = [{
    x: 0,
    y: 0
  }, {
    x: i,
    y: 0
  }, {
    x: i,
    y: r
  }, {
    x: 0,
    y: r
  }];
  const c = Math.max(0, ...[t.from, t.to].flatMap(h => s.map(p => (p.x - h.x) * o.x + (p.y - h.y) * o.y))) + 1;
  const d = {
    x: o.x * c,
    y: o.y * c
  };
  let u = [t.from, t.to, Cb(t.to, d), Cb(t.from, d)];
  for (const [h, p, f] of [["x", 0, true], ["x", i, false], ["y", 0, true], ["y", r, false]]) {
    const m = [];
    const g = _ => f ? _[h] >= p : _[h] <= p;
    for (let _ = 0; _ < u.length; _++) {
      const y = u[_];
      const w = u[(_ + 1) % u.length];
      if (g(y)) {
        m.push(y);
      }
      if (g(y) !== g(w)) {
        const b = (p - y[h]) / (w[h] - y[h]);
        m.push({
          x: y.x + (w.x - y.x) * b,
          y: y.y + (w.y - y.y) * b
        });
      }
    }
    u = m;
  }
  return u;
}
function B7(t, e, n, i, r) {
  const a = bye(t, e);
  const o = i.lineWidth ?? 2;
  const s = i.lineStyle === "dashed" ? " stroke-dasharray=\"8 5\"" : i.lineStyle === "dotted" ? " stroke-dasharray=\"2 4\"" : "";
  const c = p => i.color && i.color.toLowerCase() !== K2 ? i.color : p;
  let d = "";
  let u = "";
  const h = [];
  for (const p of a.bands) {
    const f = wye(p, a.direction, n);
    if (f.length < 3) {
      continue;
    }
    const m = f.map(g => `${g.x},${g.y}`).join(" ");
    d += `<polygon data-pitchfork-fill="${p.part}" points="${m}" fill="${c(p.color)}" fill-opacity="0.2"/>`;
    u += `<polygon class="trading-drawing-hit-target area" points="${m}"/>`;
  }
  for (const p of a.lines) {
    const f = r(p.from, p.to, n, p.ray ? "ray" : "segment");
    if (!f) {
      continue;
    }
    h.push(f);
    const [m, g] = f;
    const _ = `x1="${m.x}" y1="${m.y}" x2="${g.x}" y2="${g.y}"`;
    d += `<line data-pitchfork-line="${p.part}" ${_} stroke="${c(p.color)}" stroke-width="${o}"${s} vector-effect="non-scaling-stroke"/>`;
    u += `<line class="trading-drawing-hit-target" ${_}/>`;
  }
  return {
    body: d,
    hit: u,
    segments: h,
    geometry: a
  };
}
const Sye = "#2962ff";
function Jj(t) {
  return t === "xabcd" || t === "cypher" || t === "abcd" || t === "three-drives";
}
function ji(t) {
  return Jj(t) || t === "head-shoulders" || t === "triangle-pattern";
}
function xye(t, e) {
  const [n, i, r, a, o] = e;
  const s = (c, d) => {
    const u = Math.abs(c / d);
    if (d !== 0 && Number.isFinite(u)) {
      return u;
    } else {
      return null;
    }
  };
  if (t === "abcd") {
    return [{
      chord: "AC",
      from: 0,
      to: 2,
      value: s(r - i, i - n)
    }, {
      chord: "BD",
      from: 1,
      to: 3,
      value: s(a - r, r - i)
    }].filter(c => c.to < e.length);
  } else if (t === "three-drives") {
    return [{
      chord: "24",
      from: 1,
      to: 3,
      value: s(e[3] - e[2], e[2] - e[1])
    }, {
      chord: "46",
      from: 3,
      to: 5,
      value: s(e[5] - e[4], e[4] - e[3])
    }].filter(c => c.to < e.length);
  } else {
    return [{
      chord: "XB",
      from: 0,
      to: 2,
      value: s(r - i, i - n)
    }, {
      chord: "AC",
      from: 1,
      to: 3,
      value: t === "cypher" ? s(a - n, i - n) : s(a - r, r - i)
    }, {
      chord: "BD",
      from: 2,
      to: 4,
      value: s(o - a, a - r)
    }, {
      chord: "XD",
      from: 0,
      to: 4,
      value: t === "cypher" ? s(o - a, a - n) : s(o - i, i - n)
    }].filter(c => c.to < e.length);
  }
}
function kye(t, e = 3) {
  if (t === null) {
    return "—";
  } else {
    return String(Number(t.toFixed(e)));
  }
}
function E0(t) {
  return t.textBackgroundColor ?? `${(t.color ?? xi(t.tool).color).slice(0, 7)}26`;
}
function Tye(t, e) {
  const [n, i, r, a] = t;
  if (!a || Math.abs(r.x - n.x) < 1e-7 || Math.abs(a.x - i.x) < 1e-7) {
    return null;
  }
  const o = (r.y - n.y) / (r.x - n.x);
  const s = (a.y - i.y) / (a.x - i.x);
  const c = f => ({
    x: f,
    y: n.y + (f - n.x) * o
  });
  const d = f => ({
    x: f,
    y: i.y + (f - i.x) * s
  });
  const u = Math.sign(a.x - n.x) || 1;
  let h = u > 0 ? e : 0;
  if (Math.abs(o - s) > 1e-7) {
    const f = (i.y - n.y + n.x * o - i.x * s) / (o - s);
    if (t.every(m => (f - m.x) * u >= 0) && (f - h) * u < 0) {
      h = f;
    }
  }
  const p = [c(n.x), c(h), d(h), d(n.x)];
  return {
    polygon: p,
    edges: [[p[0], p[1]], [p[3], p[2]], [p[3], p[0]]]
  };
}
function Cye(t, e) {
  const n = [];
  const i = t[2];
  const r = t[4];
  if (!i || !r || Math.hypot(r.x - i.x, r.y - i.y) < 1e-7) {
    return {
      polygons: n,
      neckline: null
    };
  }
  const a = p => (r.x - i.x) * (p.y - i.y) - (r.y - i.y) * (p.x - i.x);
  const o = Math.sign(a(t[3])) || -1;
  const s = (p, f) => {
    const m = a(p) - a(f);
    if (Math.abs(m) < 1e-7) {
      return null;
    }
    const g = a(p) / m;
    return {
      x: p.x + (f.x - p.x) * g,
      y: p.y + (f.y - p.y) * g
    };
  };
  for (const p of [[0, 1, 2], [2, 3, 4], [4, 5, 6]]) {
    if (p.some(g => !t[g])) {
      continue;
    }
    const f = p.map(g => t[g]);
    const m = [];
    for (let g = 0; g < f.length; g++) {
      const _ = f[g];
      const y = f[(g + 1) % f.length];
      const w = a(_) * o >= -1e-7;
      const b = a(y) * o >= -1e-7;
      if (w) {
        m.push(_);
      }
      if (w !== b) {
        const S = s(_, y);
        if (S) {
          m.push(S);
        }
      }
    }
    if (m.length >= 3) {
      n.push(m);
    }
  }
  if (Math.abs(r.x - i.x) < 1e-7) {
    return {
      polygons: n,
      neckline: [i, r]
    };
  }
  const c = p => ({
    x: p,
    y: i.y + (p - i.x) * (r.y - i.y) / (r.x - i.x)
  });
  const d = s(t[0], t[1]);
  const u = d && d.x >= Math.min(t[0].x, t[1].x) && d.x <= Math.max(t[0].x, t[1].x) ? d : c(t[0].x);
  const h = t[6] ? c(t[6].x) : c(r.x >= i.x ? e : 0);
  return {
    polygons: n,
    neckline: [u, h]
  };
}
function Mye(t, e, n = t.points.length, i = {
  width: 1200,
  height: 800
}, r = a => a) {
  if (!ji(t.tool)) {
    return {
      body: "",
      hit: ""
    };
  }
  const a = t.tool === "head-shoulders";
  const o = t.tool === "abcd";
  const s = t.tool === "triangle-pattern";
  const c = t.tool === "three-drives";
  const d = e.slice(0, a || c ? 7 : o || s ? 4 : 5);
  if (n < d.length && d.length > 1) {
    const R = d.at(-1);
    const L = d.at(-2);
    if (Math.hypot(R.x - L.x, R.y - L.y) < 0.5) {
      d.pop();
    }
  }
  if (!d.length || d.some(R => !Number.isFinite(R.x) || !Number.isFinite(R.y))) {
    return {
      body: "",
      hit: ""
    };
  }
  const u = t.color ?? xi(t.tool).color;
  const h = E0(t);
  const p = t.fontSize ?? 14;
  const f = p + 8;
  const m = t.lineWidth ?? 2;
  const g = t.lineStyle === "dashed" ? "8 5" : t.lineStyle === "dotted" ? "2 4" : "";
  const _ = R => R.map(L => `${L.x},${L.y}`).join(" ");
  const y = a ? Cye(d, i.width) : null;
  const w = s ? Tye(d, i.width) : null;
  const b = a ? y.polygons : s ? w ? [w.polygon] : [] : o || c ? [] : [[0, 1, 2], [2, 3, 4]].filter(R => R.every(L => L < d.length)).map(R => R.map(L => d[L]));
  const S = Jj(t.tool) ? xye(t.tool, t.points.slice(0, d.length).map(R => R.price)) : [];
  const M = d.slice(1).map((R, L) => [d[L], R]);
  let T = b.map((R, L) => `<polygon data-harmonic-fill="${a ? L : L === 0 ? "XAB" : "BCD"}" points="${_(R)}" fill="${h}" stroke="none"/>`).join("");
  T += d.length > 1 ? `<polyline data-harmonic-legs points="${_(d)}" fill="none" stroke="${u}" stroke-width="${m}"${g ? ` stroke-dasharray="${g}"` : ""} stroke-linejoin="round" vector-effect="non-scaling-stroke"/>` : "";
  T += S.map(({
    chord: R,
    from: L,
    to: D
  }) => {
    const O = d[L];
    const U = d[D];
    M.push([O, U]);
    return `<line data-harmonic-chord="${R}" x1="${O.x}" y1="${O.y}" x2="${U.x}" y2="${U.y}" stroke="${u}" stroke-width="${o || c ? m : 1}" stroke-dasharray="${o || c ? "2 6" : "1 3"}" vector-effect="non-scaling-stroke"/>`;
  }).join("");
  if (y?.neckline) {
    const [R, L] = y.neckline;
    M.push([R, L]);
    T += `<line data-head-shoulders-neckline x1="${R.x}" y1="${R.y}" x2="${L.x}" y2="${L.y}" stroke="${u}" stroke-width="${m}" stroke-dasharray="2 6" vector-effect="non-scaling-stroke"/>`;
  }
  if (w) {
    T += w.edges.map(([R, L], D) => {
      M.push([R, L]);
      return `<line data-triangle-boundary="${D}" x1="${R.x}" y1="${R.y}" x2="${L.x}" y2="${L.y}" stroke="${u}" stroke-width="${m}" stroke-dasharray="2 6" vector-effect="non-scaling-stroke"/>`;
    }).join("");
  }
  const I = [];
  const P = (R, L, D) => {
    const O = Array.from(R).reduce((B, F) => B + (/[^\u0000-\u00ff]/.test(F) ? 1 : 0.59), 0) * p;
    const U = Math.max(p + 4, O + 10);
    const G = {
      x: L.x - U / 2,
      y: L.y - f / 2,
      width: U
    };
    I.push(G);
    return `<g ${D} data-i18n-skip><rect x="${G.x}" y="${G.y}" width="${G.width}" height="${f}" rx="4" fill="${u}" stroke="none"/><text x="${L.x}" y="${L.y}" text-anchor="middle" dominant-baseline="central" fill="${t.textColor ?? "#ffffff"}" font-family="Arial, sans-serif" font-size="${p}" font-weight="${t.bold ? 700 : 500}"${t.italic ? " font-style=\"italic\"" : ""}>${R}</text></g>`;
  };
  T += S.map(({
    chord: R,
    from: L,
    to: D,
    value: O
  }) => P(kye(O, c ? 2 : 3), {
    x: (d[L].x + d[D].x) / 2,
    y: (d[L].y + d[D].y) / 2
  }, `data-harmonic-ratio="${R}"`)).join("");
  T += d.map((R, L) => {
    if (c || a && ![1, 3, 5].includes(L)) {
      return "";
    }
    const D = [d[L - 1], d[L + 1]].filter(Boolean);
    const O = D.length ? D.reduce((B, F) => B + F.y, 0) / D.length : R.y;
    const U = R.y > O;
    const G = a ? r({
      1: "左肩",
      3: "头部",
      5: "右肩"
    }[L]) : (o || s ? "ABCD" : "XABCD")[L];
    return P(G, {
      x: R.x,
      y: R.y + (U ? 1 : -1) * (f / 2 + 6)
    }, `data-harmonic-point="${L}"`);
  }).join("");
  const E = b.map(R => `<polygon class="trading-drawing-hit-target area" points="${_(R)}"/>`).join("") + M.map(([R, L]) => `<line class="trading-drawing-hit-target" x1="${R.x}" y1="${R.y}" x2="${L.x}" y2="${L.y}"/>`).join("") + I.map(R => `<rect class="trading-drawing-hit-target area" x="${R.x}" y="${R.y}" width="${R.width}" height="${f}"/>`).join("");
  return {
    body: T,
    hit: E
  };
}
const v5 = {
  "elliott-impulse": ["0", "1", "2", "3", "4", "5"],
  "elliott-correction": ["0", "A", "B", "C"],
  "elliott-triangle": ["0", "A", "B", "C", "D", "E"],
  "elliott-double-combo": ["0", "W", "X", "Y"],
  "elliott-triple-combo": ["0", "W", "X", "Y", "X", "Z"]
};
const y5 = 20;
const Aye = "#2962ff";
function Si(t) {
  return Object.hasOwn(v5, t);
}
function Iye(t) {
  return v5[t];
}
function Eye(t, e, n) {
  if (!Si(t.tool)) {
    return {
      body: "",
      hit: ""
    };
  }
  const i = v5[t.tool];
  const r = Math.max(0, Math.min(n.confirmedPointCount, i.length));
  const a = e.slice(0, n.draft ? Math.min(r + 1, i.length) : i.length);
  if (!a.length || a.some(m => !Number.isFinite(m.x) || !Number.isFinite(m.y))) {
    return {
      body: "",
      hit: ""
    };
  }
  const o = xi(t.tool);
  const s = t.color ?? o.color;
  const c = t.fontSize ?? y5;
  const d = t.lineWidth ?? o.lineWidth;
  const u = t.lineStyle === "dashed" ? "8 5" : t.lineStyle === "dotted" ? "2 4" : "";
  const h = a.map(m => `${m.x},${m.y}`).join(" ");
  let p = a.length > 1 ? `<polyline data-elliott-legs points="${h}" fill="none" stroke="${s}" stroke-width="${d}"${u ? ` stroke-dasharray="${u}"` : ""} stroke-linejoin="round" vector-effect="non-scaling-stroke"/>` : "";
  let f = a.slice(1).map((m, g) => `<line class="trading-drawing-hit-target" x1="${a[g].x}" y1="${a[g].y}" x2="${m.x}" y2="${m.y}"/>`).join("");
  p += a.map((m, g) => {
    if (n.draft && g >= r || g === 0 && !n.draft && !n.selected) {
      return "";
    }
    const _ = a[g - 1];
    const y = a[g + 1];
    const w = [_, y].filter(E => !!E && !!(Math.abs(E.y - m.y) > 0.5));
    const b = w.length ? w.reduce((E, R) => E + R.y, 0) / w.length : m.y;
    const S = m.y === b ? g % 2 === 0 : m.y > b;
    const M = m.y + (S ? 1 : -1) * (c / 2 + 12);
    const T = `(${i[g]})`;
    const I = T.length * c * 0.65 + 8;
    const P = c + 6;
    f += `<rect class="trading-drawing-hit-target area" data-elliott-label-hit="${g}" x="${m.x - I / 2}" y="${M - P / 2}" width="${I}" height="${P}"/>`;
    return `<text data-elliott-label="${g}" data-i18n-skip x="${m.x}" y="${M}" text-anchor="middle" dominant-baseline="central" fill="${t.textColor ?? s}" font-family="Arial, sans-serif" font-size="${c}" font-weight="${t.bold ? 700 : 400}"${t.italic ? " font-style=\"italic\"" : ""}>${T}</text>`;
  }).join("");
  return {
    body: p,
    hit: f
  };
}
const f$ = new WeakSet();
const F7 = new WeakMap();
function q7(t, e) {
  let n = t.querySelector("[data-chart-screenshot-notice]");
  if (!n) {
    n = document.createElement("div");
    n.className = "trading-chart-screenshot-notice";
    n.dataset.chartScreenshotNotice = "";
    n.setAttribute("data-i18n-drawing", "");
    n.setAttribute("role", "status");
    n.setAttribute("aria-live", "polite");
    t.append(n);
  }
  window.clearTimeout(F7.get(t));
  n.textContent = translateWithEnglishFallback(e, document.documentElement.dataset.language || "zh-CN");
  n.hidden = false;
  F7.set(t, window.setTimeout(() => {
    n.hidden = true;
  }, 4000));
}
async function $ye(t) {
  const e = t.closest("[data-trading-market-workspace]");
  const n = e?.querySelector(".trading-market-content");
  if (!e || !n || f$.has(e)) {
    return;
  }
  const i = t.querySelector("[data-drawing-action=\"screenshot\"]");
  const r = e.querySelector("[data-chart-screenshot-notice]");
  if (r) {
    r.hidden = true;
  }
  f$.add(e);
  if (i) {
    i.disabled = true;
    i.setAttribute("aria-busy", "true");
  }
  n.classList.add("trading-chart-capturing");
  try {
    if (!window.veluneDesktop?.captureTradingChart) {
      throw new Error("当前版本暂不支持图表截图");
    }
    await new Promise(s => requestAnimationFrame(() => requestAnimationFrame(() => s())));
    const a = n.getBoundingClientRect();
    if (!n.isConnected || a.width <= 0 || a.height <= 0) {
      throw new Error("交易图表截图区域无效");
    }
    const o = await window.veluneDesktop.captureTradingChart({
      destination: "desktop",
      rect: {
        x: a.x,
        y: a.y,
        width: a.width,
        height: a.height
      }
    });
    if (!o?.ok) {
      throw new Error(o?.message || "图表截图失败，请重试");
    }
    q7(e, o.copied === true ? "截图已经保存在桌面" : "截图已经保存在桌面，但复制到剪贴板失败，请重试");
  } catch (a) {
    console.warn("Trading chart screenshot failed", a);
    q7(e, "图表截图失败，请重试");
  } finally {
    n.classList.remove("trading-chart-capturing");
    f$.delete(e);
    if (i) {
      i.disabled = false;
      i.removeAttribute("aria-busy");
    }
  }
}
const eK = ["close", "open", "high", "low", "hl2", "hlc3", "ohlc4"];
const Pye = Object.freeze({
  source: "close",
  upperDeviation: 2,
  lowerDeviation: -2,
  useUpperDeviation: true,
  useLowerDeviation: true,
  showBase: true,
  showUpper: true,
  showLower: true,
  extendRight: false,
  showPearson: true,
  fillOpacity: 0.3,
  baseColor: "#f23645",
  upperColor: "#2962ff",
  lowerColor: "#2962ff",
  baseWidth: 1,
  upperWidth: 2,
  lowerWidth: 2,
  baseStyle: "dashed",
  upperStyle: "solid",
  lowerStyle: "solid"
});
function u_(t) {
  const e = {
    ...Pye
  };
  if (!t || typeof t != "object" || Array.isArray(t)) {
    return e;
  }
  const n = t;
  for (const i of Object.keys(e)) {
    const r = n[i];
    if (typeof e[i] == "boolean" && typeof r == "boolean") {
      Object.assign(e, {
        [i]: r
      });
    } else if (i === "source" && eK.includes(r)) {
      e.source = r;
    } else if (i.endsWith("Color") && typeof r == "string" && /^#[0-9a-f]{6}(?:[0-9a-f]{2})?$/i.test(r)) {
      Object.assign(e, {
        [i]: r
      });
    } else if (i.endsWith("Style") && ["solid", "dashed", "dotted"].includes(r)) {
      Object.assign(e, {
        [i]: r
      });
    } else if (typeof r == "number" && Number.isFinite(r)) {
      if (i.endsWith("Deviation") && Math.abs(r) <= 100) {
        Object.assign(e, {
          [i]: r
        });
      } else if (i.endsWith("Width") && r >= 0.5 && r <= 40) {
        Object.assign(e, {
          [i]: r
        });
      } else if (i === "fillOpacity" && r >= 0 && r <= 1) {
        e.fillOpacity = r;
      }
    }
  }
  return e;
}
function AL(t, e) {
  if (!t.length || !Number.isFinite(e)) {
    return -1;
  }
  let n = 0;
  let i = t.length - 1;
  while (n < i) {
    const r = n + i >>> 1;
    if (t[r].time < e) {
      n = r + 1;
    } else {
      i = r;
    }
  }
  if (n > 0 && e - t[n - 1].time < t[n].time - e) {
    return n - 1;
  } else {
    return n;
  }
}
function Lye(t, e) {
  if (e === "hl2") {
    return (t.high + t.low) / 2;
  } else if (e === "hlc3") {
    return (t.high + t.low + t.close) / 3;
  } else if (e === "ohlc4") {
    return (t.open + t.high + t.low + t.close) / 4;
  } else {
    return t[e];
  }
}
function xm(t, e, n) {
  if (e.length < 2) {
    return null;
  }
  const i = u_(n);
  const r = e.slice(0, 2).map(D => AL(t, D.time));
  const a = Math.min(...r);
  const o = Math.max(...r);
  const s = o - a + 1;
  if (a < 0 || s < 2) {
    return null;
  }
  const c = t.slice(a, o + 1).map(D => Lye(D, i.source));
  if (!c.every(Number.isFinite)) {
    return null;
  }
  const d = c[0];
  const u = c.reduce((D, O) => D + (O - d), 0) / s;
  const h = (s - 1) / 2;
  let p = 0;
  let f = 0;
  let m = 0;
  c.forEach((D, O) => {
    const U = O - h;
    const G = D - d - u;
    p += U * U;
    f += U * G;
    m += G * G;
  });
  const g = f / p;
  const _ = d + u - g * h;
  let y = 0;
  let w = 0;
  let b = 0;
  c.forEach((D, O) => {
    const U = _ + g * O;
    const G = t[a + O];
    y += (D - U) ** 2;
    w = Math.max(w, G.high - U);
    b = Math.max(b, U - G.low);
  });
  const S = Math.sqrt(y / (s - 1));
  const M = m === 0 ? 0 : Math.min(1, Math.abs(f / Math.sqrt(p * m)));
  const T = i.useUpperDeviation ? i.upperDeviation * S : w;
  const I = i.useLowerDeviation ? i.lowerDeviation * S : -b;
  if (![_, g, S, T, I].every(Number.isFinite)) {
    return null;
  }
  const P = [a, o].map((D, O) => ({
    time: t[D].time,
    price: _ + g * (O ? s - 1 : 0)
  }));
  const E = P.map(D => ({
    ...D,
    price: D.price + T
  }));
  const R = P.map(D => ({
    ...D,
    price: D.price + I
  }));
  const L = r[0] <= r[1] ? P : [...P].reverse();
  return {
    base: P,
    upper: E,
    lower: R,
    anchors: L,
    slope: g,
    deviation: S,
    pearson: M,
    count: s,
    start: a,
    end: o,
    options: i
  };
}
function Rye(t, e, n, i) {
  const r = [t.base, t.upper, t.lower].map(S => S.map(n));
  if (r.some(S => S.some(M => !M))) {
    return null;
  }
  const [a, o, s] = r;
  const c = t.options;
  const d = S => {
    const [M, T] = S;
    if (!c.extendRight || T.x >= i || T.x === M.x) {
      return S;
    } else {
      return [M, {
        x: i,
        y: T.y + (T.y - M.y) * (i - T.x) / (T.x - M.x)
      }];
    }
  };
  const [u, h, p] = [a, o, s].map(d);
  const f = S => S.map(M => `${M.x},${M.y}`).join(" ");
  const m = (S, M, T) => `<polygon data-regression-fill="${T}" points="${f([u[0], u[1], S[1], S[0]])}" fill="${M}" fill-opacity="${c.fillOpacity}"/>`;
  const g = (S, M) => {
    const T = e.color ?? c[`${M}Color`];
    const I = e.lineWidth ?? c[`${M}Width`];
    const P = e.lineStyle ?? c[`${M}Style`];
    const E = P === "dashed" ? "5 5" : P === "dotted" ? "1 3" : "";
    return `<line data-regression-line="${M}" x1="${S[0].x}" y1="${S[0].y}" x2="${S[1].x}" y2="${S[1].y}" stroke="${T}" stroke-width="${I}" stroke-dasharray="${E}" vector-effect="non-scaling-stroke"/>`;
  };
  const _ = c.showUpper ? h : u;
  const y = c.showLower ? p : u;
  const w = `<polygon class="trading-drawing-hit-target area" points="${f([_[0], _[1], y[1], y[0]])}"/><line class="trading-drawing-hit-target" x1="${u[0].x}" y1="${u[0].y}" x2="${u[1].x}" y2="${u[1].y}"/>`;
  return {
    body: (c.showUpper ? m(h, e.color ?? c.upperColor, "upper") : "") + (c.showLower ? m(p, e.color ?? c.baseColor, "lower") : "") + (c.showBase ? g(u, "base") : "") + (c.showUpper ? g(h, "upper") : "") + (c.showLower ? g(p, "lower") : "") + (c.showPearson ? `<text data-regression-pearson x="${s[0].x}" y="${s[0].y + 20}" text-anchor="middle" fill="${e.color ?? c.upperColor}" font-size="12">${Number(t.pearson.toPrecision(16))}</text>` : ""),
    hit: w,
    base: a,
    upper: o,
    lower: s
  };
}
function Dye(t, e, n, i, r) {
  const a = document.createElement("dialog");
  a.className = "trading-horizontal-line-dialog trading-regression-dialog";
  a.dataset.i18nDrawing = "";
  a.setAttribute("aria-label", "回归趋势");
  const o = u_(t.regression);
  const s = `regression-${crypto.randomUUID()}`;
  const c = (m, g) => `<label class="trading-line-settings-check"><input type="checkbox" name="${m}"><span>${g}</span></label>`;
  const d = (m, g, _, y, w = "any") => `<label class="trading-line-settings-row"><span>${g}</span><input type="number" name="${m}" min="${_}" max="${y}" step="${w}" required aria-label="${g}"></label>`;
  a.innerHTML = `<form>
    <header><h2>回归趋势</h2><button type="button" data-line-cancel aria-label="关闭">×</button></header>
    <div class="trading-line-settings-tabs" role="tablist" aria-label="绘图设置">${[["inputs", "参数"], ["style", "样式"], ["coordinates", "坐标"]].map(([m, g]) => `<button type="button" role="tab" data-line-tab="${m}" id="${s}-${m}-tab" aria-controls="${s}-${m}">${g}</button>`).join("")}</div>
    <section role="tabpanel" data-line-panel="inputs" id="${s}-inputs" aria-labelledby="${s}-inputs-tab">
      ${d("upperDeviation", "上方偏差", -100, 100)}${d("lowerDeviation", "下方偏差", -100, 100)}
      ${c("useUpperDeviation", "使用上方偏差")}${c("useLowerDeviation", "使用下方偏差")}
      <label class="trading-line-settings-row"><span>来源</span><select name="source" aria-label="来源">${eK.map((m, g) => `<option value="${m}">${["收盘价", "开盘价", "最高价", "最低价", "(H + L) / 2", "(H + L + desktopBridge) / 3", "(O + H + L + desktopBridge) / 4"][g]}</option>`).join("")}</select></label>
    </section>
    <section role="tabpanel" data-line-panel="style" id="${s}-style" aria-labelledby="${s}-style-tab" hidden>
      ${["base", "upper", "lower"].map((m, g) => `<div class="trading-line-settings-row">${c(["showBase", "showUpper", "showLower"][g], ["基准线", "上轨", "下轨"][g])}${renderColorPickerInput(t.color ?? o[`${m}Color`], `name="${m}Color" aria-label="${["基准线颜色", "上轨颜色", "下轨颜色"][g]}"`)}<select name="${m}Width" aria-label="线宽">${[0.5, 1, 2, 3, 4, 5, 8].map(_ => `<option value="${_}">${_}px</option>`).join("")}</select><select name="${m}Style" aria-label="线型"><option value="solid">实线</option><option value="dashed">虚线</option><option value="dotted">点线</option></select></div>`).join("")}
      ${d("fillOpacity", "填充不透明度", 0, 1, ".05")}
      ${c("extendRight", "向右延长")}${c("showPearson", "Pearson’s R")}
    </section>
    <section role="tabpanel" data-line-panel="coordinates" id="${s}-coordinates" aria-labelledby="${s}-coordinates-tab" hidden>
      ${[0, 1].map(m => `<label class="trading-line-settings-row"><span>${m ? "终点时间 (UTC+8)" : "起点时间 (UTC+8)"}</span><input name="time${m}" type="datetime-local" step="1" required></label>`).join("")}
      <p>两个端点只选择 K 线区间，价格由回归计算。</p>
    </section>
    <footer><button type="button" data-line-cancel>取消</button><button type="submit" class="primary">确认</button></footer>
  </form>`;
  const u = a.querySelector("form");
  const h = m => u.elements.namedItem(m);
  for (const [m, g] of Object.entries(o)) {
    const _ = h(m);
    if (typeof g == "boolean") {
      _.checked = g;
    } else {
      const y = m.replace(/Color|Width|Style$/, "");
      const w = m.endsWith("Color") ? t.color : m.endsWith("Width") ? t.lineWidth : m.endsWith("Style") ? t.lineStyle : undefined;
      const b = ["base", "upper", "lower"].includes(y) ? w ?? g : g;
      if (_ instanceof HTMLSelectElement && ![..._.options].some(S => S.value === String(b))) {
        _.add(new Option(String(b), String(b)));
      }
      _.value = String(b);
    }
  }
  t.points.slice(0, 2).forEach((m, g) => {
    h(`time${g}`).value = new Date((m.time + 28800) * 1000).toISOString().slice(0, 19);
  });
  const p = [...a.querySelectorAll("[data-line-tab]")];
  const f = m => {
    for (const g of p) {
      g.setAttribute("aria-selected", String(g === m));
      g.tabIndex = g === m ? 0 : -1;
    }
    a.querySelectorAll("[data-line-panel]").forEach(g => {
      g.hidden = g.dataset.linePanel !== m.dataset.lineTab;
    });
  };
  a.addEventListener("click", m => {
    const g = m.target instanceof Element ? m.target.closest("button") : null;
    if (g?.hasAttribute("data-line-cancel")) {
      n();
    }
    if (g?.dataset.lineTab) {
      f(g);
    }
  });
  a.addEventListener("keydown", m => {
    const g = p.indexOf(m.target);
    if (g < 0 || !["ArrowLeft", "ArrowRight", "Home", "End"].includes(m.key)) {
      return;
    }
    m.preventDefault();
    const _ = m.key === "Home" ? 0 : m.key === "End" ? p.length - 1 : (g + (m.key === "ArrowLeft" ? -1 : 1) + p.length) % p.length;
    f(p[_]);
    p[_].focus();
  });
  u.addEventListener("invalid", m => {
    const g = m.target.closest("[data-line-panel]");
    const _ = p.find(y => y.dataset.lineTab === g?.dataset.linePanel);
    if (_) {
      f(_);
    }
  }, true);
  u.addEventListener("submit", m => {
    m.preventDefault();
    const g = {};
    for (const [w, b] of Object.entries(o)) {
      g[w] = typeof b == "boolean" ? h(w).checked : typeof b == "number" ? Number(h(w).value) : h(w).value;
    }
    const _ = t.points.slice(0, 2).map((w, b) => ({
      ...w,
      time: Date.parse(`${h(`time${b}`).value}+08:00`) / 1000
    }));
    if (_.some(w => !Number.isFinite(w.time)) || _[0].time === _[1].time) {
      f(p[2]);
      h("time1").setCustomValidity("回归趋势至少需要两根有效 K 线");
      u.reportValidity();
      return;
    }
    const y = {
      ...t,
      points: _,
      regression: u_(g),
      color: undefined,
      lineWidth: undefined,
      lineStyle: undefined
    };
    n();
    e(y);
  });
  h("time1").addEventListener("input", () => h("time1").setCustomValidity(""));
  h("time0").addEventListener("input", () => h("time1").setCustomValidity(""));
  a.addEventListener("cancel", m => {
    m.preventDefault();
    n();
  });
  a.addEventListener("close", () => {
    if (r?.isConnected) {
      r.focus();
    }
  });
  i.append(a);
  a.showModal();
  f(p[0]);
  p[0].focus();
  return a;
}
function Nye(t, e, n, i, r) {
  const a = t.tool === "anchored-vwap";
  const o = a ? "锚定VWAP" : t.tool === "fixed-range-volume" ? "固定范围成交量分布图" : "锚定成交量分布图";
  const s = a ? vc(t.vwap) : Gl(t.volumeProfile);
  const c = document.createElement("dialog");
  c.className = "trading-horizontal-line-dialog trading-volume-settings-dialog";
  c.dataset.i18nDrawing = "";
  c.setAttribute("aria-label", o);
  const d = `volume-${crypto.randomUUID()}`;
  const u = (T, I) => `<label class="trading-line-settings-check"><input name="${T}" type="checkbox"><span>${I}</span></label>`;
  const h = (T, I, P, E, R = "any") => `<label class="trading-line-settings-row"><span>${I}</span><input name="${T}" type="number" min="${P}" max="${E}" step="${R}" required aria-label="${I}"></label>`;
  const p = (T, I, P) => `<label class="trading-line-settings-row"><span>${I}</span>${renderColorPickerInput(P, `name="${T}" aria-label="${I}"`)}</label>`;
  const f = (T, I, P) => `<label class="trading-line-settings-row"><span>${I}</span><select name="${T}" aria-label="${I}">${P.map(([E, R]) => `<option value="${E}">${R}</option>`).join("")}</select></label>`;
  const m = a ? f("source", "来源", Wj.map(T => [T, T.toUpperCase()])) + f("bandMode", "偏差带计算方式", [["standard-deviation", "标准差"], ["percentage", "百分比"]]) + h("multiplier", "偏差带倍数", 0, 100) + u("showBands", "显示上下轨") : f("rowLayout", "行布局", [["number", "行数"], ["ticks", "每行跳动数"]]) + h("rows", "价格档数", 1, 500, "1") + h("ticksPerRow", "每行跳动数", 1, 1000000000, "1") + h("valueArea", "价值区域成交量 (%)", 0, 100) + h("widthPercent", "柱状图宽度 (%)", 1, 100);
  const g = a ? p("color", "线条颜色", t.color ?? "#1e88e5") + h("lineWidth", "线宽", 1, 8, "1") + f("lineStyle", "线型", [["solid", "实线"], ["dashed", "虚线"], ["dotted", "点线"]]) + p("bandColor", "上下轨颜色", vc(t.vwap).bandColor) + h("fillOpacity", "填充不透明度", 0, 1, ".01") + u("showPriceLabel", "价格标签") : p("upColor", "上涨成交量颜色", Gl(t.volumeProfile).upColor) + p("downColor", "下跌成交量颜色", Gl(t.volumeProfile).downColor) + p("backgroundColor", "背景颜色", Gl(t.volumeProfile).backgroundColor) + h("backgroundOpacity", "填充不透明度", 0, 1, ".01") + u("showPoc", "显示 POC");
  const _ = t.tool === "fixed-range-volume" ? 2 : 1;
  c.innerHTML = `<form><header><h2>${o}</h2><button type="button" data-line-cancel aria-label="关闭">×</button></header>
    <div class="trading-line-settings-tabs" role="tablist" aria-label="绘图设置">${[["inputs", "参数"], ["style", "样式"], ["coordinates", "坐标"]].map(([T, I]) => `<button type="button" role="tab" data-line-tab="${T}" id="${d}-${T}-tab" aria-controls="${d}-${T}">${I}</button>`).join("")}</div>
    <section role="tabpanel" data-line-panel="inputs" id="${d}-inputs" aria-labelledby="${d}-inputs-tab">${m}</section>
    <section role="tabpanel" data-line-panel="style" id="${d}-style" aria-labelledby="${d}-style-tab" hidden>${g}</section>
    <section role="tabpanel" data-line-panel="coordinates" id="${d}-coordinates" aria-labelledby="${d}-coordinates-tab" hidden>${Array.from({
    length: _
  }, (T, I) => `<label class="trading-line-settings-row"><span>${I ? "终点时间 (UTC+8)" : "起点时间 (UTC+8)"}</span><input name="time${I}" type="datetime-local" step="1" required></label>`).join("")}<p>时间吸附到已有 K 线，价格由行情数据计算。</p></section>
    <footer><button type="button" data-line-cancel>取消</button><button type="submit" class="primary">确认</button></footer></form>`;
  const y = c.querySelector("form");
  const w = T => y.elements.namedItem(T);
  const b = {
    ...s,
    ...(a ? {
      color: t.color ?? "#1e88e5",
      lineWidth: t.lineWidth ?? 1,
      lineStyle: t.lineStyle ?? "solid",
      showPriceLabel: t.showPriceLabel !== false
    } : {})
  };
  for (const [T, I] of Object.entries(b)) {
    if (typeof I == "boolean") {
      w(T).checked = I;
    } else {
      w(T).value = String(I);
    }
  }
  if (!a) {
    const T = () => {
      w("rows").closest("label").hidden = w("rowLayout").value === "ticks";
      w("ticksPerRow").closest("label").hidden = w("rowLayout").value !== "ticks";
    };
    w("rowLayout").addEventListener("change", T);
    T();
  }
  t.points.slice(0, _).forEach((T, I) => {
    w(`time${I}`).value = new Date((T.time + 28800) * 1000).toISOString().slice(0, 19);
  });
  const S = [...c.querySelectorAll("[data-line-tab]")];
  const M = T => {
    S.forEach(I => {
      I.setAttribute("aria-selected", String(I === T));
      I.tabIndex = I === T ? 0 : -1;
    });
    c.querySelectorAll("[data-line-panel]").forEach(I => {
      I.hidden = I.dataset.linePanel !== T.dataset.lineTab;
    });
  };
  c.addEventListener("click", T => {
    const I = T.target.closest("button");
    if (I?.hasAttribute("data-line-cancel")) {
      n();
    }
    if (I?.dataset.lineTab) {
      M(I);
    }
  });
  c.addEventListener("keydown", T => {
    const I = S.indexOf(T.target);
    if (I < 0 || !["ArrowLeft", "ArrowRight", "Home", "End"].includes(T.key)) {
      return;
    }
    T.preventDefault();
    const P = T.key === "Home" ? 0 : T.key === "End" ? S.length - 1 : (I + (T.key === "ArrowLeft" ? -1 : 1) + S.length) % S.length;
    M(S[P]);
    S[P].focus();
  });
  y.addEventListener("invalid", T => {
    const I = T.target.closest("[data-line-panel]");
    const P = S.find(E => E.dataset.lineTab === I?.dataset.linePanel);
    if (P) {
      M(P);
    }
  }, true);
  y.addEventListener("submit", T => {
    T.preventDefault();
    const I = {};
    for (const [R, L] of Object.entries(b)) {
      I[R] = typeof L == "boolean" ? w(R).checked : typeof L == "number" ? Number(w(R).value) : w(R).value;
    }
    const P = t.points.slice(0, _).map((R, L) => ({
      ...R,
      time: Date.parse(`${w(`time${L}`).value}+08:00`) / 1000
    }));
    if (P.some(R => !Number.isFinite(R.time))) {
      return;
    }
    const E = {
      ...t,
      points: P,
      ...(a ? {
        vwap: vc(I),
        color: String(I.color),
        lineWidth: Number(I.lineWidth),
        lineStyle: I.lineStyle,
        showPriceLabel: !!I.showPriceLabel
      } : {
        volumeProfile: Gl(I)
      })
    };
    n();
    e(E);
  });
  c.addEventListener("cancel", T => {
    T.preventDefault();
    n();
  });
  c.addEventListener("close", () => {
    if (r?.isConnected) {
      r.focus();
    }
  });
  i.append(c);
  c.showModal();
  M(S[0]);
  S[0].focus();
  return c;
}
function Oye(t, e, n, i, r) {
  const a = document.createElement("dialog");
  a.className = "trading-horizontal-line-dialog";
  a.dataset.i18nDrawing = "";
  const o = zs(t.position);
  const s = tc(t);
  const c = (f, m, g = "0", _ = "any") => `<label class="trading-line-settings-row"><span>${m}</span><input name="${f}" type="number" min="${g}" step="${_}" required aria-label="${m}"></label>`;
  a.innerHTML = `<form><header><h2>${t.tool === "short-position" ? "空头仓位" : "多头仓位"}</h2><button type="button" data-line-cancel aria-label="关闭">×</button></header>
    <div class="trading-line-settings-tabs" role="tablist">${[["inputs", "参数"], ["style", "样式"], ["coordinates", "坐标"]].map(([f, m]) => `<button type="button" role="tab" data-line-tab="${f}">${m}</button>`).join("")}</div>
    <section data-line-panel="inputs">${c("accountSize", "账户资金", ".01")}${c("risk", "风险")}
      <label class="trading-line-settings-row"><span>风险单位</span><select name="riskMode"><option value="percent">%</option><option value="amount">金额</option></select></label>
      ${c("leverage", "杠杆（0 表示不限制）")}${c("lotSize", "每手数量", ".00000001")}${c("pointValue", "点值", ".00000001")}${c("tickSize", "最小变动价位", ".00000001")}${c("quantityPrecision", "数量精度", "0", "1")}</section>
    <section data-line-panel="style" hidden>${["profitColor", "lossColor"].map((f, m) => `<label class="trading-line-settings-row"><span>${m ? "止损颜色" : "目标颜色"}</span>${renderColorPickerInput(o[f], `name="${f}"`)}</label>`).join("")}
      ${c("fillOpacity", "填充不透明度", "0", ".05")}${c("fontSize", "字号", "10", "1")}
      <label class="trading-line-settings-check"><input name="alwaysShowStats" type="checkbox"><span>始终显示统计</span></label></section>
    <section data-line-panel="coordinates" hidden>${c("entry", "入场价格", ".00000001")}${c("target", "目标价格", ".00000001")}${c("stop", "止损价格", ".00000001")}
      ${[0, 1].map(f => `<label class="trading-line-settings-row"><span>${f ? "终点时间 (UTC+8)" : "起点时间 (UTC+8)"}</span><input name="time${f}" type="datetime-local" step="1" required></label>`).join("")}</section>
    <footer><button type="button" data-line-cancel>取消</button><button class="primary" type="submit">确认</button></footer></form>`;
  const d = a.querySelector("form");
  const u = f => d.elements.namedItem(f);
  for (const [f, m] of Object.entries(o)) {
    if (typeof m == "boolean") {
      u(f).checked = m;
    } else {
      u(f).value = String(m);
    }
  }
  for (const [f, m] of Object.entries({
    entry: s[0].price,
    target: s[2].price,
    stop: s[3].price,
    fontSize: t.fontSize ?? 12
  })) {
    u(f).value = String(m);
  }
  u("fillOpacity").max = "1";
  u("quantityPrecision").max = "8";
  u("fontSize").max = "36";
  for (const f of [0, 1]) {
    u(`time${f}`).value = new Date((s[f].time + 28800) * 1000).toISOString().slice(0, 19);
  }
  const h = [...a.querySelectorAll("[data-line-tab]")];
  const p = f => {
    h.forEach(m => {
      m.setAttribute("aria-selected", String(m.dataset.lineTab === f));
      m.tabIndex = m.dataset.lineTab === f ? 0 : -1;
    });
    a.querySelectorAll("[data-line-panel]").forEach(m => m.hidden = m.dataset.linePanel !== f);
  };
  a.addEventListener("click", f => {
    const m = f.target.closest("button");
    if (m?.hasAttribute("data-line-cancel")) {
      n();
    }
    if (m?.dataset.lineTab) {
      p(m.dataset.lineTab);
    }
  });
  a.addEventListener("keydown", f => {
    const m = h.indexOf(f.target);
    if (m < 0 || !["ArrowLeft", "ArrowRight"].includes(f.key)) {
      return;
    }
    f.preventDefault();
    const g = h[(m + (f.key === "ArrowLeft" ? 2 : 1)) % 3];
    p(g.dataset.lineTab);
    g.focus();
  });
  d.addEventListener("invalid", f => p(f.target.closest("[data-line-panel]").dataset.linePanel), true);
  d.addEventListener("input", () => {
    u("entry").setCustomValidity("");
    u("time1").setCustomValidity("");
  });
  d.addEventListener("submit", f => {
    f.preventDefault();
    const m = Number(u("entry").value);
    const g = Number(u("target").value);
    const _ = Number(u("stop").value);
    const y = t.tool === "short-position" ? -1 : 1;
    if (y * (g - m) <= 0 || y * (m - _) <= 0) {
      u("entry").setCustomValidity("入场价格必须位于目标与止损之间");
      d.reportValidity();
      return;
    }
    const w = [0, 1].map(M => Date.parse(u(`time${M}`).value + "+08:00") / 1000);
    if (!w.every(Number.isFinite) || w[1] <= w[0]) {
      u("time1").setCustomValidity("终点时间必须晚于起点时间");
      d.reportValidity();
      return;
    }
    const b = {};
    for (const [M, T] of Object.entries(o)) {
      b[M] = typeof T == "boolean" ? u(M).checked : typeof T == "number" ? Number(u(M).value) : u(M).value;
    }
    const S = {
      ...t,
      position: zs(b),
      fontSize: Number(u("fontSize").value),
      points: [{
        time: w[0],
        price: m
      }, {
        time: w[1],
        price: m
      }, {
        time: w[0],
        price: g
      }, {
        time: w[0],
        price: _
      }]
    };
    n();
    e(S);
  });
  a.addEventListener("cancel", f => {
    f.preventDefault();
    n();
  });
  a.addEventListener("close", () => {
    if (r?.isConnected) {
      r.focus();
    }
  });
  i.append(a);
  a.showModal();
  p("inputs");
  h[0].focus();
  return a;
}
const U7 = "<svg viewBox=\"0 0 24 24\" aria-hidden=\"true\"><path d=\"m6 9 6 6 6-6\"/></svg>";
const Sy = (t = 1, e = "solid") => `<i class="fib-line-sample" style="border-top-width:${t}px;border-top-style:${e}"></i>`;
const Bye = t => t.replace(/[&<>"']/g, e => ({
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  "\"": "&quot;",
  "'": "&#39;"
})[e]);
function Fye(t, e, n, i, r, a) {
  const s = {
    "gann-fan": "江恩扇",
    "gann-square": "江恩正方",
    "gann-square-fixed": "固定江恩正方",
    "gann-box": "江恩箱",
    pitchfan: "倾斜扇形",
    "fib-wedge": "斐波那契楔形",
    "fib-speed-arcs": "斐波那契速度阻力弧",
    "fib-spiral": "斐波那契螺旋",
    "fib-circles": "斐波那契圈",
    "fib-retracement": "斐波那契回撤",
    "fib-trend-extension": "斐波那契趋势扩展",
    "fib-channel": "斐波那契通道",
    "fib-time-zone": "斐波那契时区",
    "fib-speed-fan": "斐波那契速度阻力扇",
    "fib-trend-time": "斐波那契趋势时间"
  }[t.tool] ?? t.tool;
  const c = t.tool === "fib-retracement" ? "Velune.fibonacci-templates.v1" : "Velune.fibonacci-templates.v1." + t.tool;
  const d = document.createElement("dialog");
  d.className = "trading-horizontal-line-dialog trading-fib-dialog";
  d.dataset.i18nDrawing = "";
  d.setAttribute("aria-label", s);
  const u = `fib-${crypto.randomUUID()}`;
  let h = fo(t);
  const p = (N, z) => `<label class="fib-check"><input type="checkbox" name="${N}" aria-label="${z}"><span>${z}</span></label>`;
  const f = (N, z, V, K = "") => `<button type="button" class="fib-control ${K}" data-fib-menu="${N}" aria-label="${z}" aria-haspopup="menu" aria-expanded="false">${V}</button>`;
  d.innerHTML = `<form novalidate>
    <header><div class="fib-title"><h2>${s}</h2><input name="drawingName" maxlength="80" aria-label="绘图名称" hidden><button type="button" data-fib-rename aria-label="重命名"><svg viewBox="0 0 24 24"><path d="m15 4 5 5M4 20l1-6L16 3a2 2 0 0 1 3 0l2 2a2 2 0 0 1 0 3L10 19Z"/></svg></button></div><button type="button" data-line-cancel aria-label="关闭"><svg viewBox="0 0 24 24"><path d="m5 5 14 14M19 5 5 19"/></svg></button></header>
    <div class="trading-line-settings-tabs" role="tablist" aria-label="绘图设置">${[["style", "样式"], ["coordinates", "坐标"], ["visibility", "可见范围"]].map(([N, z]) => `<button type="button" role="tab" data-line-tab="${N}" id="${u}-${N}-tab" aria-controls="${u}-${N}">${z}</button>`).join("")}</div>
    <div class="fib-scroll">
      <section role="tabpanel" data-line-panel="style" id="${u}-style" aria-labelledby="${u}-style-tab">
        <div class="fib-setting-row">${p("trendVisible", "趋势线")}<button type="button" class="fib-control fib-trend-control" data-fib-trend aria-label="趋势线样式" aria-haspopup="dialog" aria-expanded="false"><b></b>${Sy(2, "dashed")}</button></div>
        <div class="fib-setting-row"><span>档位线</span><div class="fib-controls">${f("width", "选择线宽", Sy(2), "fib-width-control")}${f("style", "选择样式", Sy(), "fib-style-control")}</div></div>
        <div class="fib-setting-row"><span>延伸</span>${f("extension", "延伸", `<span data-fib-extension-label></span>${U7}`, "fib-extension-control")}</div>
        <div class="fib-setting-row" data-spiral-option>${p("counterclockwise", "逆时针")}</div><div class="fib-setting-row" data-arcs-option>${p("fullCircles", "完整圆")}</div><div class="fib-setting-row" data-gann-square-option>${p("gannFanVisible", "扇线")}${p("gannArcsVisible", "弧线")}</div><div class="fib-levels">${h.levels.map((N, z) => `<div class="fib-level" data-fib-level="${z}"><input type="checkbox" name="enabled${z}" aria-label="启用档位 ${z + 1}"><input type="number" name="level${z}" step="any" min="-1000" max="1000" required aria-label="档位 ${z + 1}">${renderColorPickerInput(N.color, `name="color${z}" aria-label="档位颜色 ${z + 1}"`)}</div>`).join("")}</div>
        <div class="fib-extra"><div class="fib-setting-row">${p("fillVisible", "背景填充")}<label class="fib-fill-opacity"><input name="fillOpacity" type="range" min="0" max="100" aria-label="背景不透明度"><output></output></label></div><div class="fib-controls">${p("showLevels", "显示档位")}${p("showPrices", "显示价格")}</div></div>
      </section>
      <section role="tabpanel" data-line-panel="coordinates" id="${u}-coordinates" aria-labelledby="${u}-coordinates-tab" hidden>
        ${t.points.map((N, z) => `<fieldset><legend>#${z + 1}</legend><label class="fib-coordinate"><span>价格</span><input type="number" name="price${z}" step="any" ${!t.drawingScope || t.drawingScope === "main" ? "min=\"0.000000000001\"" : ""} required aria-label="价格 #${z + 1}"></label><label class="fib-coordinate"><span>时间 (UTC+8)</span><input type="datetime-local" name="time${z}" step="1" min="2000-01-01T08:00" max="2100-01-01T08:00" required aria-label="时间 #${z + 1}"></label></fieldset>`).join("")}
      </section>
      <section role="tabpanel" data-line-panel="visibility" id="${u}-visibility" aria-labelledby="${u}-visibility-tab" hidden>
        <p class="fib-help">在以下时间周期显示</p>${Gy.map((N, z) => `<div class="fib-visibility-row">${p(`visible-${N}`, ["秒", "分钟", "小时", "天", "周", "月"][z])}<input name="min-${N}" type="number" min="1" max="${[59, 59, 24, 366, 52, 12][z]}" step="1" required aria-label="最小周期 ${z + 1}"><span>—</span><input name="max-${N}" type="number" min="1" max="${[59, 59, 24, 366, 52, 12][z]}" step="1" required aria-label="最大周期 ${z + 1}"></div>`).join("")}
      </section>
    </div>
    <footer>${f("template", "模板", `<span>模板</span>${U7}`, "fib-template-control")}<button type="button" data-line-cancel>取消</button><button type="submit" class="primary">确认</button></footer>
  </form>`;
  if (!["fib-retracement", "fib-trend-extension", "fib-channel"].includes(t.tool)) {
    d.querySelector("[data-fib-menu=\"extension\"]").closest(".fib-setting-row").hidden = true;
    d.querySelector("[name=\"showPrices\"]").closest("label").hidden = true;
  }
  d.querySelector("[data-spiral-option]").hidden = t.tool !== "fib-spiral";
  if (t.tool === "fib-spiral") {
    d.querySelector(".fib-levels").hidden = true;
    d.querySelector(".fib-extra").hidden = true;
  }
  d.querySelector("[data-arcs-option]").hidden = t.tool !== "fib-speed-arcs";
  if (t.tool === "pitchfan") {
    d.querySelector("[name=\"showLevels\"]").closest("label").hidden = true;
  }
  if (["gann-box", "gann-fan", "fib-channel"].includes(t.tool)) {
    d.querySelector("[name=\"trendVisible\"]").closest(".fib-setting-row").hidden = true;
  }
  const m = {
    "fib-speed-fan": "网格",
    "fib-spiral": "半径线",
    "fib-wedge": "边界线",
    pitchfan: "连接线",
    "gann-square": "边框",
    "gann-square-fixed": "边框"
  };
  if (m[t.tool]) {
    d.querySelector("[name=\"trendVisible\"]").setAttribute("aria-label", m[t.tool]);
    d.querySelector("[name=\"trendVisible\"]").nextElementSibling.textContent = m[t.tool];
  }
  if (t.tool.startsWith("gann-square")) {
    d.querySelector("[data-fib-trend]").hidden = true;
  }
  d.querySelector("[data-gann-square-option]").hidden = !t.tool.startsWith("gann-square");
  if (t.tool === "gann-square-fixed") {
    d.querySelector("[name=\"showLevels\"]").closest("label").hidden = true;
  }
  if (t.tool === "gann-square") {
    d.querySelector("[name=\"showLevels\"]").nextElementSibling.textContent = "范围和比率";
  }
  const g = d.querySelector("form");
  const _ = N => g.elements.namedItem(N);
  const y = d.querySelector("[data-fib-trend]");
  const w = [...d.querySelectorAll("[data-line-tab]")];
  const b = new AbortController();
  let S = null;
  let M = null;
  const T = (N = false) => {
    const z = M;
    S?.remove();
    S = null;
    M?.setAttribute("aria-expanded", "false");
    M = null;
    if (N) {
      z?.focus({
        preventScroll: true
      });
    }
  };
  const I = N => {
    T();
    dismissColorPickerIfOutside(d);
    w.forEach(z => {
      z.setAttribute("aria-selected", String(z === N));
      z.tabIndex = z === N ? 0 : -1;
    });
    d.querySelectorAll("[data-line-panel]").forEach(z => {
      z.hidden = z.dataset.linePanel !== N.dataset.lineTab;
    });
    d.querySelector(".fib-scroll").scrollTop = 0;
  };
  const P = () => {
    y.disabled = !_("trendVisible").checked;
    y.querySelector("b").style.background = h.trendColor;
    y.querySelector("i").style.cssText = `border-top-width:${h.trendWidth}px;border-top-style:${h.trendStyle};color:${h.trendColor}`;
    d.querySelector("[data-fib-menu=\"width\"] i").style.borderTopWidth = `${h.lineWidth}px`;
    d.querySelector("[data-fib-menu=\"style\"] i").style.borderTopStyle = h.lineStyle;
    const N = [h.extendLeft ? "左侧延长线" : "", h.extendRight ? "向右延长线" : ""].filter(Boolean);
    const z = d.querySelector("[data-fib-extension-label]");
    z.textContent = N.length === 2 ? "左侧延长线, ..." : N[0] || "不延伸";
    h.levels.forEach((V, K) => {
      const W = _(`enabled${K}`).checked;
      _(`level${K}`).disabled = _(`color${K}`).disabled = !W;
      d.querySelector(`[data-fib-level="${K}"]`).dataset.disabled = String(!W);
    });
    Gy.forEach(V => {
      _(`min-${V}`).disabled = _(`max-${V}`).disabled = !_(`visible-${V}`).checked;
    });
    _("fillOpacity").disabled = !_("fillVisible").checked;
    d.querySelector("output").textContent = `${_("fillOpacity").value}%`;
    translateDomTree(d);
  };
  const E = () => {
    _("drawingName").value = h.name;
    const N = d.querySelector("h2");
    if (h.name) {
      N.dataset.i18nSkip = "";
    } else {
      delete N.dataset.i18nSkip;
    }
    N.textContent = h.name || s;
    for (const z of ["trendVisible", "fillVisible", "showLevels", "showPrices", "counterclockwise", "fullCircles", "gannFanVisible", "gannArcsVisible"]) {
      _(z).checked = h[z];
    }
    _("fillOpacity").value = String(Math.round(h.fillOpacity * 100));
    h.levels.forEach((z, V) => {
      _(`enabled${V}`).checked = z.enabled;
      _(`level${V}`).value = String(z.value);
      _(`color${V}`).value = z.color;
      _(`color${V}`).style.setProperty("--color-value", z.color);
    });
    Gy.forEach(z => {
      const V = h.visibility[z];
      _(`visible-${z}`).checked = V.enabled;
      _(`min-${z}`).value = String(V.min);
      _(`max-${z}`).value = String(V.max);
    });
    P();
  };
  t.points.forEach((N, z) => {
    _(`price${z}`).value = String(N.price);
    _(`time${z}`).value = new Date((N.time + 28800) * 1000).toISOString().slice(0, 19);
  });
  const R = () => {
    h.name = _("drawingName").value.trim();
    for (const N of ["trendVisible", "fillVisible", "showLevels", "showPrices", "counterclockwise", "fullCircles", "gannFanVisible", "gannArcsVisible"]) {
      h[N] = _(N).checked;
    }
    h.fillOpacity = Number(_("fillOpacity").value) / 100;
    h.levels.forEach((N, z) => {
      N.enabled = _(`enabled${z}`).checked;
      N.value = Number(_(`level${z}`).value);
      N.color = _(`color${z}`).value;
    });
    Gy.forEach(N => {
      const z = _(`min-${N}`);
      const V = _(`max-${N}`);
      h.visibility[N] = {
        enabled: _(`visible-${N}`).checked,
        min: Number(z.value),
        max: Number(V.value)
      };
      V.setCustomValidity(_(`visible-${N}`).checked && Number(z.value) > Number(V.value) ? "最大周期不能小于最小周期" : "");
    });
    return {
      ...t,
      fibonacci: gp(h, t.tool),
      color: undefined,
      lineWidth: undefined,
      lineStyle: undefined,
      points: t.points.map((N, z) => {
        const V = Date.parse(`${_(`time${z}`).value}+08:00`) / 1000;
        return {
          ...N,
          price: Number(_(`price${z}`).value),
          time: V === Math.floor(N.time) ? N.time : V
        };
      })
    };
  };
  const L = () => [...g.querySelectorAll("input")].every(N => N.disabled || N.validity.valid);
  const D = () => {
    const N = R();
    P();
    if (L()) {
      a?.(N);
    }
  };
  g.addEventListener("input", D);
  g.addEventListener("change", D);
  const O = () => {
    if (!S || !M) {
      return;
    }
    const N = M.getBoundingClientRect();
    const z = S.getBoundingClientRect();
    S.style.left = `${Math.max(8, Math.min(N.left, innerWidth - z.width - 8))}px`;
    S.style.top = `${Math.max(8, Math.min(N.bottom + z.height + 4 < innerHeight ? N.bottom + 4 : N.top - z.height - 4, innerHeight - z.height - 8))}px`;
  };
  let U = [];
  try {
    const N = JSON.parse(localStorage.getItem(c) || "[]");
    if (Array.isArray(N)) {
      U = N.filter(z => typeof z?.name == "string").slice(0, 20).map(z => ({
        name: z.name.slice(0, 60),
        options: gp(z.options, t.tool)
      }));
    }
  } catch {}
  const G = N => {
    if (M === N) {
      T(true);
      return;
    }
    T();
    dismissColorPickerIfOutside(d);
    M = N;
    const z = N.dataset.fibMenu;
    S = document.createElement("div");
    S.className = `fib-popup fib-popup-${z}`;
    S.popover = "manual";
    S.dataset.i18nDrawing = "";
    S.setAttribute("role", "menu");
    S.setAttribute("aria-label", N.getAttribute("aria-label") || "绘图设置");
    if (z === "width") {
      S.innerHTML = [1, 2, 3, 4].map(V => `<button type="button" role="menuitemradio" aria-checked="${V === h.lineWidth}" aria-label="${V}px" data-fib-width="${V}">${Sy(V)}</button>`).join("");
    }
    if (z === "style") {
      S.innerHTML = ["solid", "dashed", "dotted"].map((V, K) => `<button type="button" role="menuitemradio" aria-checked="${V === h.lineStyle}" data-fib-style="${V}">${Sy(V === "dotted" ? 2 : 1, V)}<span>${["实线", "短虚线", "点虚线"][K]}</span></button>`).join("");
    }
    if (z === "extension") {
      S.innerHTML = ["extendLeft", "extendRight"].map((V, K) => `<button type="button" role="menuitemcheckbox" aria-checked="${h[V]}" data-fib-extension="${V}"><b class="fib-menu-check"></b><span>${["左侧延长线", "向右延长线"][K]}</span></button>`).join("");
    }
    if (z === "template") {
      S.innerHTML = `<button type="button" role="menuitem" data-fib-default>恢复默认</button>${U.map((V, K) => `<button type="button" role="menuitem" data-fib-template="${K}"><span data-i18n-skip>${Bye(V.name)}</span></button>`).join("")}<div class="fib-template-save"><input maxlength="60" placeholder="模板名称" aria-label="模板名称"><button type="button" data-fib-save>保存为模板</button><span role="status"></span></div>`;
    }
    d.append(S);
    S.showPopover();
    N.setAttribute("aria-expanded", "true");
    S.addEventListener("pointerdown", V => V.stopPropagation());
    S.addEventListener("click", V => {
      V.stopPropagation();
      const K = V.target.closest("button");
      if (K) {
        if (K.dataset.fibWidth) {
          h.lineWidth = Number(K.dataset.fibWidth);
          D();
          T(true);
        } else if (K.dataset.fibStyle) {
          h.lineStyle = K.dataset.fibStyle;
          D();
          T(true);
        } else if (K.dataset.fibExtension) {
          const W = K.dataset.fibExtension;
          h[W] = !h[W];
          K.setAttribute("aria-checked", String(h[W]));
          D();
        } else if (K.hasAttribute("data-fib-default") || K.dataset.fibTemplate !== undefined) {
          const W = _("drawingName").value;
          h = gp(K.hasAttribute("data-fib-default") ? undefined : U[Number(K.dataset.fibTemplate)].options, t.tool);
          h.name = W;
          E();
          D();
          T(true);
        } else if (K.hasAttribute("data-fib-save")) {
          const W = S.querySelector("input");
          const Q = W.value.trim();
          if (!Q) {
            W.focus();
            return;
          }
          const oe = R();
          if (!L()) {
            T();
            g.reportValidity();
            return;
          }
          const xe = [...U.filter(ht => ht.name !== Q), {
            name: Q,
            options: {
              ...oe.fibonacci,
              name: ""
            }
          }].slice(-20);
          try {
            localStorage.setItem(c, JSON.stringify(xe));
            U = xe;
            T(true);
          } catch {
            S.querySelector("[role=\"status\"]").textContent = "模板保存失败";
            translateDomTree(S);
          }
        }
      }
    });
    translateDomTree(S);
    O();
    S.querySelector("button")?.focus({
      preventScroll: true
    });
  };
  document.addEventListener("pointerdown", N => {
    if (S && N.target instanceof Node && !S.contains(N.target) && !M?.contains(N.target)) {
      T();
    }
  }, {
    capture: true,
    signal: b.signal
  });
  document.addEventListener("keydown", N => {
    if (!S) {
      return;
    }
    if (N.key === "Escape") {
      N.preventDefault();
      N.stopImmediatePropagation();
      T(true);
      return;
    }
    if (N.target instanceof HTMLInputElement) {
      if (N.key === "Enter") {
        N.preventDefault();
        S.querySelector("[data-fib-save]")?.click();
      }
      return;
    }
    const z = [...S.querySelectorAll("button")];
    const V = z.indexOf(document.activeElement);
    if (V >= 0 && (N.key === "Enter" || N.key === " ")) {
      N.preventDefault();
      N.stopImmediatePropagation();
      z[V].click();
      return;
    }
    if (["ArrowDown", "ArrowUp", "Home", "End"].includes(N.key)) {
      N.preventDefault();
      z[N.key === "Home" ? 0 : N.key === "End" ? z.length - 1 : (V + (N.key === "ArrowUp" ? -1 : 1) + z.length) % z.length]?.focus();
    }
  }, {
    capture: true,
    signal: b.signal
  });
  d.querySelector(".fib-scroll").addEventListener("scroll", () => T());
  window.addEventListener("resize", () => {
    T();
    dismissColorPickerIfOutside(d);
    d.style.removeProperty("left");
    d.style.removeProperty("top");
    d.style.removeProperty("margin");
  }, {
    signal: b.signal
  });
  d.addEventListener("click", N => {
    const z = N.target.closest("button");
    if (z?.hasAttribute("data-line-cancel")) {
      n();
    } else if (z?.dataset.lineTab) {
      I(z);
    } else if (z?.dataset.fibMenu) {
      G(z);
    } else if (z?.hasAttribute("data-fib-trend")) {
      T();
      openColorPicker({
        anchor: y,
        value: h.trendColor,
        onChange: V => {
          h.trendColor = V;
          D();
        },
        line: {
          width: h.trendWidth,
          style: h.trendStyle,
          onChange: (V, K) => {
            h.trendWidth = V;
            h.trendStyle = K;
            D();
          }
        }
      });
    } else if (z?.hasAttribute("data-fib-rename")) {
      _("drawingName").hidden = false;
      d.querySelector("h2").hidden = true;
      _("drawingName").focus();
      _("drawingName").select();
    }
  });
  _("drawingName").addEventListener("blur", () => {
    h.name = _("drawingName").value.trim();
    _("drawingName").hidden = true;
    d.querySelector("h2").hidden = false;
    E();
  });
  d.addEventListener("keydown", N => {
    if (N.target === _("drawingName") && N.key === "Enter") {
      N.preventDefault();
      _("drawingName").blur();
      return;
    }
    const z = w.indexOf(N.target);
    if (z < 0 || !["ArrowLeft", "ArrowRight", "Home", "End"].includes(N.key)) {
      return;
    }
    N.preventDefault();
    const V = N.key === "Home" ? 0 : N.key === "End" ? w.length - 1 : (z + (N.key === "ArrowLeft" ? -1 : 1) + w.length) % w.length;
    I(w[V]);
    w[V].focus();
  });
  g.addEventListener("invalid", N => {
    const z = N.target.closest("[data-line-panel]");
    const V = w.find(K => K.dataset.lineTab === z?.dataset.linePanel);
    if (V) {
      I(V);
    }
  }, true);
  g.addEventListener("submit", N => {
    N.preventDefault();
    T();
    dismissColorPickerIfOutside(d);
    const z = R();
    if (g.reportValidity()) {
      n();
      e(z);
    }
  });
  d.addEventListener("cancel", N => {
    N.preventDefault();
    n();
  });
  d.addEventListener("fib-settings-dispose", () => {
    b.abort();
    T();
    dismissColorPickerIfOutside(d);
    a?.(null);
  }, {
    once: true
  });
  d.addEventListener("close", () => {
    if (r?.isConnected) {
      r.focus({
        preventScroll: true
      });
    }
  });
  const B = d.querySelector("header");
  let F = null;
  B.addEventListener("pointerdown", N => {
    if (N.button !== 0 || N.target.closest("button,input")) {
      return;
    }
    const z = d.getBoundingClientRect();
    F = {
      x: N.clientX,
      y: N.clientY,
      left: z.left,
      top: z.top
    };
    T();
    dismissColorPickerIfOutside(d);
    B.setPointerCapture(N.pointerId);
    N.preventDefault();
  });
  B.addEventListener("pointermove", N => {
    if (F) {
      d.style.margin = "0";
      d.style.left = `${Math.max(8, Math.min(innerWidth - d.offsetWidth - 8, F.left + N.clientX - F.x))}px`;
      d.style.top = `${Math.max(8, Math.min(innerHeight - d.offsetHeight - 8, F.top + N.clientY - F.y))}px`;
    }
  });
  B.addEventListener("lostpointercapture", () => {
    F = null;
  });
  i.append(d);
  E();
  d.showModal();
  I(w[0]);
  w[0].focus();
  return d;
}
const tK = t => ["gann-box", "gann-square-fixed", "gann-square", "gann-fan"].includes(t);
function qye(t, e = true) {
  const [n, i] = t;
  if (!n || !i) {
    return null;
  }
  const r = Math.hypot(i.x - n.x, i.y - n.y);
  return {
    origin: n,
    width: e ? r * 5 * (i.x < n.x ? -1 : 1) : i.x - n.x,
    height: e ? r * 5 * (i.y < n.y ? -1 : 1) : i.y - n.y,
    unit: r
  };
}
function Uye(t, e) {
  const [n, i] = t;
  if (!n || !i) {
    return [];
  } else {
    return fo(e).levels.filter(r => r.enabled).sort((r, a) => r.value - a.value).map(r => ({
      ...r,
      x: n.x + (i.x - n.x) * r.value,
      y: n.y + (i.y - n.y) * r.value
    }));
  }
}
function zye(t, e, n, i, r = 0) {
  if (t.tool === "gann-fan") {
    return Wye(t, e, n, i);
  }
  if (t.tool.startsWith("gann-square")) {
    return Vye(t, e, n, i, r);
  }
  const a = fo(t);
  const o = [];
  let s = "";
  let c = "";
  const [d, u] = e;
  const h = Uye(e, t);
  const p = (g, _, y, w) => {
    const b = i(g, _, n, "segment");
    if (!b) {
      return;
    }
    o.push(b);
    const S = `x1="${b[0].x}" y1="${b[0].y}" x2="${b[1].x}" y2="${b[1].y}"`;
    s += `<line data-gann-line="${w}" ${S} stroke="${y}" stroke-width="${a.lineWidth}"${a.lineStyle === "solid" ? "" : ` stroke-dasharray="${a.lineStyle === "dashed" ? "8 6" : "2 4"}"`}/>`;
    c += `<line class="trading-drawing-hit-target" ${S} stroke="transparent" stroke-width="12" pointer-events="stroke"/>`;
  };
  const f = (g, _, y, w, b) => {
    const S = Math.max(0, Math.min(g, y));
    const M = Math.max(0, Math.min(_, w));
    const T = Math.min(n.width, Math.max(g, y));
    const I = Math.min(n.height, Math.max(_, w));
    if (T > S && I > M) {
      s += `<rect class="trading-fibonacci-band" data-gann-band x="${S}" y="${M}" width="${T - S}" height="${I - M}" fill="${b}" fill-opacity="${a.fillOpacity}"/>`;
    }
  };
  const m = (g, _, y, w = "middle") => {
    if (_.x >= 0 && _.y >= 0 && _.x <= n.width && _.y <= n.height) {
      s += `<text class="trading-fibonacci-label" x="${_.x}" y="${_.y}" fill="${y}" text-anchor="${w}" dominant-baseline="central">${g}</text>`;
    }
  };
  if (d && u) {
    if (a.fillVisible) {
      for (let g = 1; g < h.length; g++) {
        const _ = h[g - 1];
        const y = h[g];
        f(_.x, d.y, y.x, u.y, y.color);
        f(d.x, _.y, u.x, y.y, y.color);
      }
    }
    for (const g of h) {
      p({
        x: g.x,
        y: d.y
      }, {
        x: g.x,
        y: u.y
      }, g.color, `time-${g.value}`);
      p({
        x: d.x,
        y: g.y
      }, {
        x: u.x,
        y: g.y
      }, g.color, `price-${g.value}`);
      if (a.showLevels) {
        m(String(g.value), {
          x: g.x,
          y: Math.min(d.y, u.y) - 14
        }, g.color);
        m(String(g.value), {
          x: g.x,
          y: Math.max(d.y, u.y) + 14
        }, g.color);
        m(String(g.value), {
          x: Math.min(d.x, u.x) - 9,
          y: g.y
        }, g.color, "end");
        m(String(g.value), {
          x: Math.max(d.x, u.x) + 9,
          y: g.y
        }, g.color, "start");
      }
    }
  }
  return {
    body: s,
    hit: c,
    segments: o,
    geometry: {
      options: a,
      levels: [],
      connectors: [],
      grid: h
    }
  };
}
function Hye(t, e) {
  const [n, i] = t;
  if (!n || !i) {
    return [];
  }
  const r = i.x - n.x;
  const a = i.y - n.y;
  if (Math.abs(r) < 0.000001 || Math.abs(a) < 0.000001) {
    return [];
  } else {
    return fo(e).levels.filter(o => o.enabled && o.value > 0).sort((o, s) => s.value - o.value).map(o => ({
      ...o,
      from: n,
      to: o.value >= 1 ? {
        x: i.x,
        y: n.y + a / o.value
      } : {
        x: n.x + r * o.value,
        y: i.y
      },
      label: o.value >= 1 ? `${o.value}/1` : `1/${Number((1 / o.value).toFixed(6))}`
    }));
  }
}
function Wye(t, e, n, i) {
  const r = fo(t);
  const a = Hye(e, t);
  const o = [];
  let s = "";
  let c = "";
  const d = e[0];
  if (!d) {
    return {
      body: s,
      hit: c,
      segments: o,
      geometry: {
        options: r,
        levels: [],
        connectors: []
      }
    };
  }
  const u = Math.max(1, ...[{
    x: 0,
    y: 0
  }, {
    x: n.width,
    y: 0
  }, {
    x: n.width,
    y: n.height
  }, {
    x: 0,
    y: n.height
  }].map(p => Math.hypot(p.x - d.x, p.y - d.y))) * 4;
  const h = p => {
    const f = u / Math.max(1e-9, Math.hypot(p.x - d.x, p.y - d.y));
    return {
      x: d.x + (p.x - d.x) * f,
      y: d.y + (p.y - d.y) * f
    };
  };
  if (r.fillVisible) {
    for (let p = 0; p < a.length - 1; p++) {
      const f = h(a[p].to);
      const m = h(a[p + 1].to);
      const g = a[p].value >= 1 ? a[p].color : a[p + 1].color;
      s += `<path class="trading-fibonacci-band" data-gann-fan-band="${p}" d="M${d.x},${d.y} L${f.x},${f.y} L${m.x},${m.y} Z" fill="${g}" fill-opacity="${r.fillOpacity}"/>`;
    }
  }
  for (const p of a) {
    const f = i(d, h(p.to), n, "segment");
    if (!f) {
      continue;
    }
    o.push(f);
    const m = `x1="${f[0].x}" y1="${f[0].y}" x2="${f[1].x}" y2="${f[1].y}"`;
    s += `<line data-gann-fan-ray="${p.label}" ${m} stroke="${p.color}" stroke-width="${r.lineWidth}"${r.lineStyle === "solid" ? "" : ` stroke-dasharray="${r.lineStyle === "dashed" ? "8 6" : "2 4"}"`}/>`;
    c += `<line class="trading-drawing-hit-target" ${m} stroke="transparent" stroke-width="12" pointer-events="stroke"/>`;
    if (r.showLevels && p.to.x >= 0 && p.to.x <= n.width && p.to.y >= 0 && p.to.y <= n.height) {
      s += `<text class="trading-fibonacci-label" x="${p.to.x + 7}" y="${p.to.y - 3}" fill="${p.color}" dominant-baseline="central">${p.label}</text>`;
    }
  }
  return {
    body: s,
    hit: c,
    segments: o,
    geometry: {
      options: r,
      levels: [],
      connectors: [],
      rays: a
    }
  };
}
function Vye(t, e, n, i, r = 0) {
  const a = t.tool === "gann-square-fixed";
  const o = fo(t);
  const s = qye(e, a);
  const c = [];
  let d = "";
  let u = "";
  if (!s || s.unit < 0.000001) {
    return {
      body: d,
      hit: u,
      segments: c,
      geometry: {
        options: o,
        levels: [],
        connectors: []
      }
    };
  }
  const {
    origin: h,
    width: p,
    height: f
  } = s;
  const m = (R, L) => ({
    x: h.x + p * R / 5,
    y: h.y + f * L / 5
  });
  const g = Math.min(h.x, h.x + p);
  const _ = Math.min(h.y, h.y + f);
  const y = Math.abs(p);
  const w = Math.abs(f);
  const b = "gann-square-" + t.id.replace(/[^a-zA-Z0-9_-]/g, "");
  d += `<defs><clipPath id="${b}"><rect x="${g}" y="${_}" width="${y}" height="${w}"/></clipPath></defs><g clip-path="url(#${b})">`;
  const S = R => R.map((L, D) => `${D ? "L" : "M"}${L.x},${L.y}`).join(" ");
  const M = o.lineStyle === "solid" ? "" : ` stroke-dasharray="${o.lineStyle === "dashed" ? "8 6" : "2 4"}"`;
  const T = (R, L, D) => {
    d += `<path data-gann-square="${D}" d="${S(R)}" fill="none" stroke="${L}" stroke-width="${o.lineWidth}"${M}/>`;
    for (let O = 1; O < R.length; O++) {
      const U = i({
        x: R[O - 1].x - g,
        y: R[O - 1].y - _
      }, {
        x: R[O].x - g,
        y: R[O].y - _
      }, {
        width: y,
        height: w
      }, "segment");
      if (!U) {
        continue;
      }
      const G = i({
        x: U[0].x + g,
        y: U[0].y + _
      }, {
        x: U[1].x + g,
        y: U[1].y + _
      }, n, "segment");
      if (G) {
        c.push(G);
      }
    }
    u += `<path class="trading-drawing-hit-target" d="${S(R)}" fill="none" stroke="transparent" stroke-width="12" pointer-events="stroke" clip-path="url(#${b})"/>`;
  };
  const I = o.levels.filter(R => R.enabled && R.value > 0 && R.value <= 5).sort((R, L) => R.value - L.value);
  const P = R => Array.from({
    length: 181
  }, (L, D) => m(R * Math.cos(D * Math.PI / 360), R * Math.sin(D * Math.PI / 360)));
  let E = [];
  if (o.fillVisible) {
    for (const R of I) {
      const L = P(R.value);
      const D = ` L${h.x},${h.y} Z`;
      d += `<path class="trading-fibonacci-band" data-gann-square-band="${R.value}" d="${S(L)}${D} ${E.length ? S(E) + D : ""}" fill="${R.color}" fill-opacity="${o.fillOpacity}" fill-rule="evenodd"/>`;
      E = L;
    }
  }
  for (const R of I) {
    if (R.value < 5) {
      T([m(R.value, 0), m(R.value, 5)], R.color, "vertical-" + R.value);
      T([m(0, R.value), m(5, R.value)], R.color, "horizontal-" + R.value);
    }
    if (o.gannArcsVisible) {
      T(P(R.value), R.color, "arc-" + R.value);
      T(P(Math.hypot(R.value, 1)), R.color, "arc-diagonal-" + R.value);
      if (R.value === 1) {
        T(P(1.5), R.color, "arc-1.5");
      }
    }
  }
  if (o.gannFanVisible) {
    for (const [R, L] of [[0.5, "#00bcd4"], [1, "#4caf50"], [2, "#089981"]]) {
      T([h, m(R <= 1 ? 5 : 5 / R, R <= 1 ? R * 5 : 5)], t.color ?? L, "fan-" + R);
    }
  }
  if (o.trendVisible && o.levels[0]?.enabled) {
    T([m(0, 0), m(5, 0), m(5, 5), m(0, 5), m(0, 0)], o.levels[0].color, "border");
  }
  d += "</g>";
  if (!a && o.showLevels) {
    const R = Math.round(Math.abs(r));
    const L = t.points[1].price - t.points[0].price;
    const D = [{
      x: g + y + 12,
      y: _ - 14,
      text: String(R),
      anchor: "start"
    }, {
      x: g - 12,
      y: _ + w + 20,
      text: L.toFixed(2),
      anchor: "end"
    }, {
      x: g + y + 12,
      y: _ + w + 20,
      text: R > 0 ? (Math.abs(L) / R).toFixed(7) : "—",
      anchor: "start"
    }];
    for (const O of D) {
      d += `<text class="trading-fibonacci-label" data-gann-measurement x="${O.x}" y="${O.y}" fill="${o.trendColor}" text-anchor="${O.anchor}" dominant-baseline="central">${O.text}</text>`;
    }
  }
  return {
    body: d,
    hit: u,
    segments: c,
    geometry: {
      options: o,
      levels: [],
      connectors: [],
      square: s
    }
  };
}
const $0 = t => ["fib-trend-extension", "fib-channel", "fib-trend-time", "fib-wedge", "pitchfan"].includes(t);
const Il = t => tK(t) || Ej(t) || $0(t) || t === "fib-time-zone" || t === "fib-speed-fan";
const P0 = t => Number.isFinite(t.x) && Number.isFinite(t.y);
const h_ = (t, e, n) => ({
  x: t.x + (e.x - t.x) * n,
  y: t.y + (e.y - t.y) * n
});
function Gye(t, e, n, i, r) {
  const a = fo(t);
  const o = [];
  const s = [];
  const [c, d, u] = e;
  if (!c || !d || e.some(p => !P0(p))) {
    return {
      options: a,
      levels: o,
      connectors: s
    };
  }
  const h = a.levels.filter(p => p.enabled).sort((p, f) => p.value - f.value);
  if (t.tool === "fib-trend-time") {
    if (a.trendVisible) {
      s.push([c, d]);
      if (u) {
        s.push([d, u]);
      }
    }
    if (u) {
      for (const p of h) {
        const f = u.x + (d.x - c.x) * p.value;
        o.push({
          ...p,
          from: {
            x: f,
            y: 0
          },
          to: {
            x: f,
            y: n.height
          },
          price: null
        });
      }
    }
  } else if (t.tool === "fib-time-zone") {
    const p = d.x - c.x;
    for (const f of h.filter(m => Math.abs(p) > 1e-7 || m.value === 0)) {
      const m = c.x + p * f.value;
      o.push({
        ...f,
        color: Math.abs(p) <= 1e-7 && !t.color ? "#2962ff" : f.color,
        from: {
          x: m,
          y: 0
        },
        to: {
          x: m,
          y: n.height
        },
        price: null
      });
    }
    if (a.trendVisible && Math.hypot(d.x - c.x, d.y - c.y) > 1e-7) {
      s.push([c, d]);
    }
  } else if (t.tool === "fib-trend-extension") {
    if (a.trendVisible) {
      s.push([c, d]);
      if (u) {
        s.push([d, u]);
      }
    }
    if (u && t.points.length >= 3) {
      const p = a.extendLeft ? 0 : Math.min(d.x, u.x);
      const f = a.extendRight ? n.width : Math.max(d.x, u.x);
      const m = t.points[1].price - t.points[0].price;
      for (const g of h) {
        const _ = t.points[2].price + m * g.value;
        const y = i(_);
        if (y !== null && Number.isFinite(y) && Number.isFinite(_)) {
          o.push({
            ...g,
            price: _,
            from: {
              x: p,
              y
            },
            to: {
              x: f,
              y
            }
          });
        }
      }
    }
  } else if (t.tool === "fib-channel") {
    if (!u) {
      s.push([c, d]);
    } else {
      const p = d.x - c.x;
      const f = d.y - c.y;
      const m = {
        x: u.x - c.x,
        y: u.y - c.y
      };
      const g = Math.abs(p * m.y - f * m.x) < 1e-7;
      for (const y of h.filter(w => !g || w.value === 0)) {
        const w = {
          x: c.x + m.x * y.value,
          y: c.y + m.y * y.value
        };
        const b = {
          x: d.x + m.x * y.value,
          y: d.y + m.y * y.value
        };
        o.push({
          ...y,
          from: w,
          to: b,
          price: r(w.y)
        });
      }
      const _ = p * p + f * f;
      if (_ > 1e-12 && (a.extendLeft || a.extendRight)) {
        const y = [{
          x: 0,
          y: 0
        }, {
          x: n.width,
          y: 0
        }, {
          x: n.width,
          y: n.height
        }, {
          x: 0,
          y: n.height
        }];
        const w = o.flatMap(T => y.map(I => ((I.x - T.from.x) * p + (I.y - T.from.y) * f) / _));
        const b = p >= 0;
        const S = (b ? a.extendLeft : a.extendRight) ? Math.min(0, ...w) - 1 : 0;
        const M = (b ? a.extendRight : a.extendLeft) ? Math.max(1, ...w) + 1 : 1;
        for (const T of o) {
          const I = T.from;
          const P = T.to;
          T.from = h_(I, P, S);
          T.to = h_(I, P, M);
        }
      }
    }
  }
  return {
    options: a,
    levels: o,
    connectors: s
  };
}
function b5(t, e) {
  for (const [n, i, r] of [["x", 0, true], ["x", e.width, false], ["y", 0, true], ["y", e.height, false]]) {
    const a = [];
    const o = s => r ? s[n] >= i : s[n] <= i;
    for (let s = 0; s < t.length; s++) {
      const c = t[s];
      const d = t[(s + 1) % t.length];
      if (o(c)) {
        a.push(c);
      }
      if (o(c) !== o(d)) {
        a.push(h_(c, d, (i - c[n]) / (d[n] - c[n])));
      }
    }
    t = a;
  }
  return t;
}
function z7(t, e, n, i, r, a, o, s = 0) {
  if (tK(t.tool)) {
    return zye(t, e, n, o, s);
  }
  if (Ej(t.tool)) {
    return P_e(t, e, n, o);
  }
  if (t.tool === "pitchfan") {
    return Kye(t, e, n, o);
  }
  if (t.tool === "fib-speed-fan") {
    return Xye(t, e, n, o);
  }
  const c = Gye(t, e, n, i, r);
  const {
    options: d,
    levels: u,
    connectors: h
  } = c;
  const p = t.tool === "fib-channel";
  const f = t.tool === "fib-time-zone" || t.tool === "fib-trend-time";
  let m = "";
  let g = "";
  const _ = [];
  const y = ([S, M]) => `x1="${S.x}" y1="${S.y}" x2="${M.x}" y2="${M.y}"`;
  const w = (S, M) => `stroke-width="${S}" vector-effect="non-scaling-stroke"${M === "solid" ? "" : ` stroke-dasharray="${M === "dashed" ? "8 6" : "2 4"}"`}`;
  const b = S => {
    _.push(S);
    g += `<line class="trading-drawing-hit-target" ${y(S)} stroke="transparent" stroke-width="12" fill="none" pointer-events="stroke"/>`;
  };
  if (d.fillVisible) {
    for (let S = 0; S + 1 < u.length; S++) {
      const M = u[S];
      const T = u[S + 1];
      const I = b5([M.from, M.to, T.to, T.from], n);
      const P = Math.abs(I.reduce((R, L, D) => {
        const O = I[(D + 1) % I.length];
        return R + L.x * O.y - O.x * L.y;
      }, 0));
      if (I.length < 3 || P < 1e-7) {
        continue;
      }
      const E = p || t.tool === "fib-time-zone" ? M : T;
      m += `<polygon class="trading-fibonacci-band" data-fibonacci-band="${E.value}" points="${I.map(R => `${R.x},${R.y}`).join(" ")}" fill="${E.color}" fill-opacity="${d.fillOpacity}"/>`;
    }
  }
  for (const S of h) {
    const M = o(...S, n, "segment");
    if (M) {
      m += `<line class="trading-fibonacci-connector" ${y(M)} stroke="${d.trendColor}" ${w(p ? d.lineWidth : d.trendWidth, p ? d.lineStyle : d.trendStyle)}/>`;
      b(M);
    }
  }
  for (const S of u) {
    const M = o(S.from, S.to, n, "segment");
    if (!M) {
      continue;
    }
    m += `<g class="trading-fibonacci-level" data-fibonacci-level="${S.value}"><line class="trading-fibonacci-level-line" ${y(M)} stroke="${S.color}" ${w(d.lineWidth, d.lineStyle)}/>`;
    const T = M[0].x <= M[1].x ? M[0] : M[1];
    const I = !f && (d.extendLeft || T.x < 140);
    const P = p ? r(T.y) : S.price;
    const E = `${d.showLevels ? S.value : ""}${!f && d.showPrices && P !== null && Number.isFinite(P) ? `${d.showLevels ? " " : ""}(${a(P)})` : ""}`;
    if (E) {
      m += `<text class="trading-fibonacci-label" x="${T.x + (f || I ? 8 : -8)}" y="${f ? n.height - 8 : T.y}" text-anchor="${f || I ? "start" : "end"}" dominant-baseline="central" fill="${S.color}">${E}</text>`;
    }
    m += "</g>";
    b(M);
  }
  return {
    body: m,
    hit: g,
    segments: _,
    geometry: c
  };
}
function jye(t, e) {
  const [n, i, r] = t;
  if (!n || !i) {
    return [];
  } else if (!r || Math.hypot(r.x - i.x, r.y - i.y) < 0.000001) {
    return [{
      from: n,
      to: i,
      value: 0.5,
      color: e.trendColor
    }];
  } else {
    return e.levels.filter(a => a.enabled).sort((a, o) => a.value - o.value).map(a => ({
      ...a,
      from: n,
      to: h_(i, r, a.value)
    }));
  }
}
function Kye(t, e, n, i) {
  const r = fo(t);
  const a = jye(e, r);
  const o = [];
  let s = "";
  let c = "";
  const d = e[0];
  const u = d ? Math.max(1, ...[{
    x: 0,
    y: 0
  }, {
    x: n.width,
    y: 0
  }, {
    x: n.width,
    y: n.height
  }, {
    x: 0,
    y: n.height
  }].map(f => Math.hypot(f.x - d.x, f.y - d.y))) * 4 : 1;
  const h = f => h_(d, f, u / Math.max(1e-9, Math.hypot(f.x - d.x, f.y - d.y)));
  const p = (f, m, g, _, y = r.lineWidth, w = r.lineStyle) => {
    const b = i(f, m, n, "segment");
    if (!b) {
      return;
    }
    o.push(b);
    const S = `x1="${b[0].x}" y1="${b[0].y}" x2="${b[1].x}" y2="${b[1].y}"`;
    s += `<line data-pitchfan-line="${_}" ${S} stroke="${g}" stroke-width="${y}"${w === "solid" ? "" : ` stroke-dasharray="${w === "dashed" ? "8 6" : "2 4"}"`}/>`;
    c += `<line class="trading-drawing-hit-target" ${S} stroke="transparent" stroke-width="12" pointer-events="stroke"/>`;
  };
  if (r.fillVisible && a.length > 1) {
    for (let f = 0; f < a.length - 1; f++) {
      const m = b5([d, h(a[f].to), h(a[f + 1].to)], n);
      const g = a[f].value < 0.5 ? a[f].color : a[f + 1].color;
      if (m.length >= 3) {
        s += `<polygon class="trading-fibonacci-band" data-pitchfan-band="${f}" points="${m.map(_ => `${_.x},${_.y}`).join(" ")}" fill="${g}" fill-opacity="${r.fillOpacity}"/>`;
      }
    }
  }
  for (const f of a) {
    if (Math.hypot(f.to.x - d.x, f.to.y - d.y) > 0.000001) {
      p(d, h(f.to), f.color, String(f.value));
    }
  }
  if (e[2] && r.trendVisible) {
    p(e[1], e[2], r.trendColor, "crossbar", r.trendWidth, r.trendStyle);
  }
  return {
    body: s,
    hit: c,
    segments: o,
    geometry: {
      options: r,
      levels: [],
      connectors: [],
      rays: a
    }
  };
}
function Yye(t, e) {
  const [n, i] = t;
  const r = [];
  if (!n || !i || !P0(n) || !P0(i) || Math.abs(i.x - n.x) < 1e-7 || Math.abs(i.y - n.y) < 1e-7) {
    return r;
  }
  for (const a of e.levels.filter(o => o.enabled).sort((o, s) => s.value - o.value)) {
    r.push({
      ...a,
      family: "price",
      from: n,
      to: {
        x: i.x,
        y: n.y + (1 - a.value) * (i.y - n.y)
      }
    });
    r.push({
      ...a,
      family: "time",
      from: n,
      to: {
        x: n.x + (1 - a.value) * (i.x - n.x),
        y: i.y
      }
    });
  }
  return r;
}
function Xye(t, e, n, i) {
  const r = fo(t);
  const a = Yye(e, r);
  const [o, s] = e;
  const c = [];
  let d = "";
  let u = "";
  const h = ([m, g]) => `x1="${m.x}" y1="${m.y}" x2="${g.x}" y2="${g.y}"`;
  const p = (m, g, _, y, w, b = true, S = r.lineStyle) => {
    const M = i(m, g, n, "segment");
    if (!M) {
      return;
    }
    const T = S === "solid" ? "" : ` stroke-dasharray="${S === "dashed" ? "8 6" : "2 4"}"`;
    d += `<line ${w} ${h(M)} stroke="${_}" stroke-width="${y}"${T} vector-effect="non-scaling-stroke"/>`;
    if (b) {
      c.push(M);
      u += `<line class="trading-drawing-hit-target" ${h(M)} stroke="transparent" stroke-width="12" pointer-events="stroke"/>`;
    }
  };
  const f = (m, g, _) => {
    if (!r.showLevels || g.x < 0 || g.x > n.width || g.y < 0 || g.y > n.height) {
      return "";
    }
    const y = r.levels.find(w => w.value === m)?.color ?? "#808080";
    return `<text class="trading-fibonacci-label" x="${g.x}" y="${g.y}" text-anchor="${_}" dominant-baseline="central" fill="${y}">${m}</text>`;
  };
  if (o && s && P0(o) && P0(s)) {
    const m = [{
      x: 0,
      y: 0
    }, {
      x: n.width,
      y: 0
    }, {
      x: n.width,
      y: n.height
    }, {
      x: 0,
      y: n.height
    }];
    const g = Math.max(1, ...m.map(y => Math.hypot(y.x - o.x, y.y - o.y))) * 4;
    const _ = y => {
      const w = Math.hypot(y.x - o.x, y.y - o.y);
      return h_(o, y, g / w);
    };
    if (r.fillVisible) {
      for (const y of ["price", "time"]) {
        const w = a.filter(b => b.family === y);
        for (let b = 0; b + 1 < w.length; b++) {
          const S = b5([o, _(w[b].to), _(w[b + 1].to)], n);
          if (S.length >= 3) {
            d += `<polygon class="trading-fibonacci-band" data-fibonacci-fan-band="${y}-${w[b].value}" points="${S.map(M => `${M.x},${M.y}`).join(" ")}" fill="${w[b].color}" fill-opacity="${r.fillOpacity}"/>`;
          }
        }
      }
    }
    for (const y of a) {
      const w = y.to;
      if (r.trendVisible) {
        p(y.family === "price" ? {
          x: o.x,
          y: w.y
        } : {
          x: w.x,
          y: o.y
        }, w, r.trendColor, r.trendWidth, "data-fibonacci-fan-grid", false, r.trendStyle);
      }
    }
    for (const y of a) {
      if (y.family !== "time" || y.value !== 0) {
        p(o, _(y.to), y.color, r.lineWidth, `data-fibonacci-fan-ray="${y.family}" data-fibonacci-level="${y.value}"`);
      }
    }
    for (const y of a) {
      if (y.family === "price") {
        d += f(y.value, {
          x: Math.min(o.x, s.x) - 9,
          y: y.to.y
        }, "end");
        if (y.value !== 1) {
          d += f(y.value, {
            x: Math.max(o.x, s.x) + 9,
            y: y.to.y
          }, "start");
        }
      } else {
        d += f(y.value, {
          x: y.to.x,
          y: Math.min(o.y, s.y) - 16
        }, "middle");
        if (y.value !== 1) {
          d += f(y.value, {
            x: y.to.x,
            y: Math.max(o.y, s.y) + 16
          }, "middle");
        }
      }
    }
    if (!a.length) {
      p(o, s, r.trendColor, r.lineWidth, "class=\"trading-fibonacci-connector\"");
    }
  }
  return {
    body: d,
    hit: u,
    segments: c,
    geometry: {
      options: r,
      levels: [],
      connectors: [],
      rays: a
    }
  };
}
const Qye = 28800;
function w5(t) {
  return {
    ...(normalizeHexColor(t.textColor) ? {
      textColor: normalizeHexColor(t.textColor)
    } : {}),
    ...(t.italic === true ? {
      italic: true
    } : {}),
    ...(["left", "center", "right"].includes(t.textAlign ?? "") ? {
      textAlign: t.textAlign
    } : {}),
    ...(["top", "middle", "bottom"].includes(t.textVerticalAlign ?? "") ? {
      textVerticalAlign: t.textVerticalAlign
    } : {}),
    ...(typeof t.showPriceLabel == "boolean" ? {
      showPriceLabel: t.showPriceLabel
    } : {})
  };
}
const nK = "<svg viewBox=\"0 0 24 24\" aria-hidden=\"true\"><path d=\"m10 3-.6 2.4-2 .9-2.2-.7-2 3.4L5 10.7v2.6L3.2 15l2 3.4 2.2-.7 2 .9.6 2.4h4l.6-2.4 2-.9 2.2.7 2-3.4-1.8-1.7v-2.6L20.8 9l-2-3.4-2.2.7-2-.9L14 3Z\"/><circle cx=\"12\" cy=\"12\" r=\"3\"/></svg>";
class HorizontalLineSettings {
  dialog = null;
  get open() {
    return !!this.dialog?.open;
  }
  close() {
    this.dialog?.dispatchEvent(new Event("fib-settings-dispose"));
    if (this.dialog) {
      dismissColorPickerIfOutside(this.dialog);
    }
    this.dialog?.close();
    this.dialog?.remove();
    this.dialog = null;
  }
  show(e, n, i, r, a = "style", o = "水平线", s) {
    this.close();
    const c = a === "text";
    if (!c && Fr(e.tool)) {
      this.dialog = Nye(e, n, () => this.close(), i, r);
      return;
    }
    if (!c && wo(e.tool)) {
      this.dialog = Oye(e, n, () => this.close(), i, r);
      return;
    }
    if ((e.tool === "fib-retracement" || Il(e.tool)) && a !== "text") {
      this.dialog = Fye(e, n, () => this.close(), i, r, s);
      return;
    }
    if (!c && e.tool === "regression-trend") {
      this.dialog = Dye(e, n, () => this.close(), i, r);
      return;
    }
    const d = document.createElement("dialog");
    this.dialog = d;
    d.className = "trading-horizontal-line-dialog";
    d.dataset.i18nDrawing = "";
    d.setAttribute("aria-label", o);
    const u = e.tool === "horizontal-line";
    const h = ji(e.tool);
    const p = Si(e.tool);
    const f = di(e.tool);
    const m = isRangeMeasureTool(e.tool);
    const g = m || e.tool === "time-cycles" || h && !["abcd", "three-drives"].includes(e.tool);
    const _ = m ? bk(e) : e.tool === "time-cycles" ? Sk(e) : E0(e);
    const y = e.points[0];
    const w = e.points.at(-1);
    const b = e.tool === "multi-point-polyline" && e.points.length > 3 && y.time === w.time && y.price === w.price;
    const S = b ? e.points.slice(0, -1) : f ? dM(e.tool, e.points) : e.points;
    const M = S.map(F => ({
      price: String(F.price),
      time: new Date((F.time + Qye) * 1000).toISOString().slice(0, 19)
    }));
    let T = 0;
    const I = `horizontal-line-${crypto.randomUUID()}`;
    d.innerHTML = `
      <form>
        <header><h2>水平线</h2><button type="button" data-line-cancel aria-label="关闭"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg></button></header>
        <div class="trading-line-settings-tabs" role="tablist" aria-label="绘图设置">
          ${[["style", "样式"], ["text", "文本"], ["coordinates", "坐标"]].map(([F, N], z) => `<button type="button" role="tab" id="${I}-${F}-tab" aria-controls="${I}-${F}" aria-selected="${z === 0}" tabindex="${z === 0 ? 0 : -1}" data-line-tab="${F}">${N}</button>`).join("")}
        </div>
        <section role="tabpanel" id="${I}-style" aria-labelledby="${I}-style-tab" data-line-panel="style">
          <div class="trading-line-settings-row"><span>线条</span><div class="trading-line-settings-controls">${renderColorPickerInput(e.color ?? xi(e.tool).color, "name=\"color\" aria-label=\"线条颜色\"")}<select name="lineStyle" aria-label="选择样式"><option value="solid">实线</option><option value="dashed">虚线</option><option value="dotted">点线</option></select><select name="lineWidth" class="line-width-select" aria-label="选择线宽">${[1, 2, 3, 4].map(F => `<option value="${F}" class="line-width-option" style="--line-width:${F}px">${F}px</option>`).join("")}</select></div></div>
          <label class="trading-line-settings-check"><input name="showPriceLabel" type="checkbox"><span>价格标签</span></label>
          ${g ? `<div class="trading-line-settings-row"><label class="trading-line-settings-check"><input name="patternBackground" type="checkbox"><span>背景</span></label>${renderColorPickerInput(_, "name=\"patternFill\" aria-label=\"背景颜色\"")}</div>` : ""}
        </section>
        <section role="tabpanel" id="${I}-text" aria-labelledby="${I}-text-tab" data-line-panel="text" hidden>
          <div class="trading-line-text-controls">${renderColorPickerInput(e.textColor ?? e.color ?? xi(e.tool).color, "name=\"textColor\" aria-label=\"文本颜色\"")}<select name="fontSize" aria-label="字体大小">${[8, 9, 10, 11, 12, 14, 16, 18, 20, 24, 28, 36].map(F => `<option value="${F}">${F}</option>`).join("")}</select><button type="button" data-line-toggle="bold" aria-label="加粗" aria-pressed="false"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 12h8a4 4 0 0 1 0 8H6V4h7a4 4 0 0 1 0 8"/></svg></button><button type="button" data-line-toggle="italic" aria-label="斜体" aria-pressed="false"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 4h9M5 20h9M15 4 9 20"/></svg></button></div>
          <textarea name="text" maxlength="240" aria-label="文本输入" placeholder="请输入内容…"></textarea>
          <div class="trading-line-settings-row"><span>文字对齐</span><div class="trading-line-settings-controls"><select name="textVerticalAlign" aria-label="文字垂直对齐"><option value="top">顶部</option><option value="middle">中间</option><option value="bottom">底部</option></select><select name="textAlign" aria-label="文字水平对齐"><option value="left">左</option><option value="center">中心</option><option value="right">右</option></select></div></div>
        </section>
        <section role="tabpanel" id="${I}-coordinates" aria-labelledby="${I}-coordinates-tab" data-line-panel="coordinates" hidden>
          ${S.length > 1 ? `<label class="trading-line-settings-row"><span>端点</span><select name="coordinatePoint" aria-label="端点">${S.map((F, N) => `<option value="${N}">#${N + 1}</option>`).join("")}</select></label>` : ""}
          <label class="trading-line-settings-row"><span>价格</span><input name="price" type="number" step="any" required aria-label="价格"></label>
          ${u ? "" : "<label class=\"trading-line-settings-row\"><span>时间 (UTC+8)</span><input name=\"time\" type=\"datetime-local\" step=\"1\" min=\"2000-01-01T08:00\" max=\"2100-01-01T08:00\" required aria-label=\"时间 (UTC+8)\"></label>"}
        </section>
        <footer><button type="button" data-line-cancel>取消</button><button type="submit" class="primary">确认</button></footer>
      </form>`;
    const P = d.querySelector("form");
    d.querySelector("h2").textContent = o;
    const E = F => P.elements.namedItem(F);
    const R = xi(e.tool);
    const L = {
      color: e.color ?? R.color,
      lineStyle: e.lineStyle ?? R.lineStyle ?? "solid",
      lineWidth: e.lineWidth ?? R.lineWidth ?? 2,
      textColor: e.textColor ?? (c ? e.color ?? R.color : m ? "#131722" : h ? "#ffffff" : e.color ?? R.color),
      fontSize: e.fontSize ?? (p ? y5 : h || m ? 14 : 12),
      text: e.text ?? "",
      textAlign: e.textAlign ?? "center",
      textVerticalAlign: e.textVerticalAlign ?? "top",
      price: e.points[0].price
    };
    for (const [F, N] of Object.entries(L)) {
      const z = E(F);
      if (z instanceof HTMLSelectElement && ![...z.options].some(V => V.value === String(N))) {
        const V = new Option(F === "lineWidth" ? `${N}px` : String(N), String(N));
        if (F === "lineWidth") {
          V.className = "line-width-option";
          V.style.setProperty("--line-width", `${N}px`);
        }
        z.add(V);
      }
      z.value = String(N);
    }
    E("showPriceLabel").checked = e.showPriceLabel !== false;
    if (g) {
      E("patternBackground").checked = !_.endsWith("00");
    }
    if (h) {
      if (g) {
        E("patternBackground").checked = !/^#[\da-f]{6}00$/i.test(E0(e));
      }
      if (!["head-shoulders", "three-drives"].includes(e.tool)) {
        d.querySelectorAll("[name=\"coordinatePoint\"] option").forEach((F, N) => {
          F.textContent = (e.tool === "abcd" || e.tool === "triangle-pattern" ? "ABCD" : "XABCD")[N];
        });
      }
    }
    if (!u) {
      E("time").value = M[0].time;
    }
    if (Si(e.tool)) {
      const F = Iye(e.tool);
      d.querySelectorAll("[name=\"coordinatePoint\"] option").forEach((N, z) => {
        N.textContent = `#${z} (${F[z]})`;
      });
    }
    if (!e.drawingScope || e.drawingScope === "main") {
      E("price").min = String(Number.MIN_VALUE);
    }
    for (const F of ["bold", "italic"]) {
      d.querySelector(`[data-line-toggle="${F}"]`)?.setAttribute("aria-pressed", String(!!e[F]));
    }
    const D = [...d.querySelectorAll("[data-line-tab]")];
    if (c) {
      for (const F of D) {
        F.hidden = F.dataset.lineTab !== "text";
      }
      for (const F of d.querySelectorAll("[data-line-panel]:not([data-line-panel=\"text\"])")) {
        F.querySelectorAll("input, select").forEach(N => {
          N.disabled = true;
        });
      }
    }
    const O = F => {
      for (const N of D) {
        N.setAttribute("aria-selected", String(N === F));
        N.tabIndex = N === F ? 0 : -1;
      }
      d.querySelectorAll("[data-line-panel]").forEach(N => {
        N.hidden = N.dataset.linePanel !== F.dataset.lineTab;
      });
    };
    const U = () => {
      M[T] = {
        price: E("price").value,
        time: u ? M[T].time : E("time").value
      };
      if (e.tool === "time-cycles") {
        M.forEach(F => {
          F.price = E("price").value;
        });
      }
    };
    const G = F => {
      T = F;
      if (f) {
        E("time").setCustomValidity("");
      }
      E("price").value = M[F].price;
      if (!u) {
        E("time").value = M[F].time;
      }
      if (S.length > 1) {
        E("coordinatePoint").value = String(F);
      }
    };
    E("coordinatePoint")?.addEventListener("change", () => {
      U();
      G(Number(E("coordinatePoint").value));
    });
    d.addEventListener("click", F => {
      const N = F.target instanceof Element ? F.target.closest("button") : null;
      if (N?.hasAttribute("data-line-cancel")) {
        this.close();
      }
      if (N?.dataset.lineTab) {
        O(N);
      }
      if (N?.dataset.lineToggle) {
        N.setAttribute("aria-pressed", String(N.getAttribute("aria-pressed") !== "true"));
      }
    });
    d.addEventListener("keydown", F => {
      const N = D.filter(K => !K.hidden);
      const z = N.indexOf(F.target);
      if (z < 0 || !["ArrowLeft", "ArrowRight", "Home", "End"].includes(F.key)) {
        return;
      }
      F.preventDefault();
      const V = F.key === "Home" ? 0 : F.key === "End" ? N.length - 1 : (z + (F.key === "ArrowLeft" ? -1 : 1) + N.length) % N.length;
      O(N[V]);
      N[V].focus();
    });
    P.addEventListener("invalid", () => O(D[2]), true);
    if (f) {
      E("time").addEventListener("input", () => E("time").setCustomValidity(""));
    }
    P.addEventListener("submit", F => {
      F.preventDefault();
      if (c) {
        const V = {
          ...e,
          text: E("text").value.slice(0, 240),
          textColor: E("textColor").value,
          fontSize: Number(E("fontSize").value),
          bold: d.querySelector("[data-line-toggle=\"bold\"]")?.getAttribute("aria-pressed") === "true",
          italic: d.querySelector("[data-line-toggle=\"italic\"]")?.getAttribute("aria-pressed") === "true",
          textAlign: E("textAlign").value,
          textVerticalAlign: E("textVerticalAlign").value
        };
        this.close();
        n(V);
        return;
      }
      U();
      const N = e.points.map(V => ({
        ...V
      }));
      for (const [V, K] of M.entries()) {
        const W = Number(K.price);
        const Q = Date.parse(`${K.time}+08:00`) / 1000;
        const oe = u || Q === Math.floor(N[V].time) ? N[V].time : Q;
        if (!K.price.trim() || !Number.isFinite(W) || !Number.isFinite(oe) || (e.drawingScope === "main" || !e.drawingScope) && W <= 0 || oe < 946684800 || oe > 4102444800) {
          O(D[2]);
          G(V);
          P.reportValidity();
          return;
        }
        N[V] = {
          ...N[V],
          price: W,
          time: oe
        };
      }
      if (b) {
        N[N.length - 1] = {
          ...N[0]
        };
      }
      if (f && N[0]?.time === N[1]?.time) {
        O(D[2]);
        G(1);
        E("time").setCustomValidity("两个端点必须选择不同时间");
        P.reportValidity();
        return;
      }
      const z = {
        ...e,
        color: E("color").value,
        lineStyle: E("lineStyle").value,
        lineWidth: Number(E("lineWidth").value),
        text: E("text").value.slice(0, 240),
        textColor: E("textColor").value,
        fontSize: Number(E("fontSize").value),
        bold: d.querySelector("[data-line-toggle=\"bold\"]")?.getAttribute("aria-pressed") === "true",
        italic: d.querySelector("[data-line-toggle=\"italic\"]")?.getAttribute("aria-pressed") === "true",
        textAlign: E("textAlign").value,
        textVerticalAlign: E("textVerticalAlign").value,
        showPriceLabel: E("showPriceLabel").checked,
        points: N
      };
      if ((p || m) && e.textColor === undefined && E("textColor").value === L.textColor) {
        delete z.textColor;
      }
      if (g) {
        const V = E("patternFill").value;
        const K = E("patternBackground").checked;
        z.textBackgroundColor = K ? /^#[\da-f]{6}00$/i.test(V) ? `${V.slice(0, 7)}${e.tool === "time-cycles" ? "80" : "26"}` : V : `${V.slice(0, 7)}00`;
      }
      this.close();
      n(z);
    });
    d.addEventListener("cancel", F => {
      F.preventDefault();
      this.close();
    });
    d.addEventListener("close", () => {
      if (r?.isConnected) {
        r.focus();
      }
    });
    i.append(d);
    d.showModal();
    const B = D.find(F => F.dataset.lineTab === a) ?? D[0];
    O(B);
    if (a === "text") {
      E("text").focus({
        preventScroll: true
      });
    } else {
      B.focus();
    }
  }
}
const Jye = "Velune.drawings.v1";
const DRAWINGS_LEGACY_V1_KEY = "Velune.trading-market.drawings.v1";
const tbe = "Velune.drawings.v2.";
const DRAWINGS_LEGACY_PREFIX = "Velune.trading-market.drawings.v2.";
const S5 = 1200;
const H7 = "#787b86";
const W7 = "#b2b5be";
const V7 = "#4b5563";
const G7 = "#d5dae1";
const ks = 16;
const Hd = 10;
const ibe = 200;
const rbe = 320;
const IL = 10;
const Ba = 6;
const j7 = 12;
const Tl = 8;
const m$ = 28;
const abe = 40;
const iK = [10, 11, 12, 14, 16, 18, 20, 24, 28, 36];
const Xy = [8, 9, ...iK];
const rK = 1;
const K7 = 5;
const obe = 7;
const sbe = 3;
const Y7 = new WeakMap();
const X7 = new WeakMap();
function $n(t, e) {
  if (Y7.get(t) !== e) {
    t.innerHTML = e;
    Y7.set(t, e);
  }
}
function X2(t) {
  return String(t ?? "").trim() || "velune-unassigned";
}
function Ul(e) {
  return `${tbe}${encodeURIComponent(X2(e))}`;
}
const aK = [4.236, 3.618, 2.618, 1.618, 1, 0.786, 0.618, 0.5, 0.382, 0.236, 0].map(t => ({
  ratio: t,
  label: String(t),
  color: I0(t)
}));
function lbe(t, e) {
  return aK.map(n => ({
    ...n,
    price: e + (t - e) * n.ratio
  }));
}
function Qy(t, e = false) {
  if (!Number.isFinite(t)) {
    return "--";
  }
  const n = Math.abs(t);
  const i = n >= 1000 ? 2 : n >= 1 ? 3 : n >= 0.01 ? 4 : 6;
  if (e) {
    return t.toLocaleString("en-US", {
      minimumFractionDigits: i,
      maximumFractionDigits: i
    });
  } else {
    return t.toFixed(i);
  }
}
const cbe = {
  "elliott-double-combo": 4,
  "elliott-triple-combo": 6,
  xabcd: 5,
  cypher: 5,
  "head-shoulders": 7,
  abcd: 4,
  "triangle-pattern": 4,
  "three-drives": 7,
  "elliott-impulse": 6,
  "elliott-correction": 4,
  "elliott-triangle": 6
};
function x5(t) {
  if (t.id === "ghost-feed") {
    return 6;
  }
  if (t.freehand || Gr(t.id)) {
    return 0;
  }
  if (Cs(t.id) || $0(t.id) || t.id === "sector" || t.id === "parallel-channel" || t.id === "rotated-rectangle" || li(t.id)) {
    return 3;
  }
  if (["anchored-vwap", "anchored-volume-profile", "price-label"].includes(t.id)) {
    return 1;
  }
  const e = cbe[t.id];
  return e || (t.id === "price-note" || t.id === "note" || t.id === "callout" || t.id === "arrow-marker" ? 2 : t.kind === "triangle" ? 3 : t.kind === "horizontal" || t.kind === "horizontal-ray" || t.kind === "vertical" || t.kind === "cross" || t.kind === "text" || t.kind === "marker" ? 1 : 2);
}
function Q2(t) {
  if (t.freehand) {
    return "drag";
  }
  if (Gr(t.id)) {
    return "multi-click";
  }
  const e = x5(t);
  if (e === 1) {
    return "single-click";
  } else if (e === 2) {
    return "two-click";
  } else if (e === 3) {
    return "three-click";
  } else {
    return "multi-click";
  }
}
function Gr(t) {
  return t === "multi-point-path" || t === "multi-point-polyline";
}
function g$(t) {
  const e = t.points[0];
  const n = t.points.at(-1);
  return t.tool === "multi-point-polyline" && t.points.length > 3 && e.time === n?.time && e.price === n?.price;
}
const Y = (t, e, n, i, r, a = false) => ({
  id: t,
  label: e,
  group: n,
  kind: i,
  icon: r,
  freehand: a
});
const oK = [Y("cursor", "箭头", "cursor", "cursor", "cursor"), Y("crosshair", "十字线", "cursor", "cursor", "crosshair"), Y("eraser", "橡皮擦", "cursor", "eraser", "eraser"), Y("trend-line", "趋势线", "trend", "line", "trend"), Y("ray", "射线", "trend", "ray", "ray"), Y("extended-line", "延长线", "trend", "extended", "extended"), Y("info-line", "信息线", "trend", "measure", "info-line"), Y("trend-angle", "趋势角度", "trend", "measure", "angle"), Y("horizontal-line", "水平线", "trend", "horizontal", "horizontal"), Y("horizontal-ray", "水平射线", "trend", "horizontal-ray", "horizontal-ray"), Y("vertical-line", "垂直线", "trend", "vertical", "vertical"), Y("cross-line", "横线", "trend", "cross", "cross-line"), Y("arrow", "箭头", "trend", "arrow", "arrow"), Y("parallel-channel", "平行通道", "channel", "channel", "channel"), Y("regression-trend", "回归趋势", "channel", "channel", "regression"), Y("flat-top-bottom", "平顶/平底", "channel", "channel", "flat-channel"), Y("disjoint-channel", "不相交通道", "channel", "channel", "disjoint-channel"), Y("pitchfork", "分叉线", "channel", "pitchfork", "pitchfork"), Y("schiff-pitchfork", "希夫干草叉", "channel", "pitchfork", "schiff"), Y("modified-schiff-pitchfork", "改良希夫干草叉", "channel", "pitchfork", "modified-schiff"), Y("inside-pitchfork", "内部分叉线", "channel", "pitchfork", "inside-pitchfork"), Y("gann-box", "江恩箱", "gann-fib", "gann", "gann"), Y("gann-square", "江恩正方", "gann-fib", "gann", "gann-square"), Y("gann-fan", "江恩扇", "gann-fib", "gann", "gann-fan"), Y("fib-retracement", "斐波那契回撤", "gann-fib", "fib", "fib"), Y("fib-trend-extension", "斐波那契趋势扩展", "gann-fib", "fib", "fib-extension"), Y("fib-speed-fan", "斐波那契速度阻力扇", "gann-fib", "gann", "fan"), Y("fib-time-zone", "斐波那契时区", "gann-fib", "fib-time", "time-zone"), Y("fib-circles", "斐波那契圈", "gann-fib", "fib-circle", "fib-circles"), Y("fib-spiral", "斐波那契螺旋", "gann-fib", "fib-circle", "spiral"), Y("fib-channel", "斐波那契通道", "gann-fib", "fib", "fib-channel"), Y("fib-wedge", "斐波那契楔形", "gann-fib", "gann", "wedge"), Y("pitchfan", "倾斜扇形", "gann-fib", "gann", "pitchfan"), Y("brush", "笔刷", "brush", "freehand", "brush", true), Y("highlighter", "荧光笔", "brush", "freehand", "highlighter", true), Y("path", "自由路径", "brush", "freehand", "path", true), Y("rectangle", "矩形", "geometry", "rectangle", "rectangle"), Y("rotated-rectangle", "旋转矩形", "geometry", "rotated-rectangle", "rotated-rectangle"), Y("circle", "圆", "geometry", "ellipse", "circle"), Y("ellipse", "椭圆", "geometry", "ellipse", "ellipse"), Y("triangle", "三角形", "geometry", "triangle", "triangle"), Y("arc", "弧形", "geometry", "arc", "arc"), Y("curve", "曲线", "geometry", "curve", "curve"), Y("double-curve", "双曲线", "geometry", "curve", "double-curve"), Y("polyline", "预设折线", "geometry", "polyline", "polyline"), Y("text", "文字", "annotation", "text", "text"), Y("anchored-text", "锚定文本", "annotation", "text", "anchored-text"), Y("note", "笔记", "annotation", "text", "note"), Y("price-note", "价格笔记", "annotation", "text", "price-note"), Y("signpost", "指示牌", "annotation", "text", "signpost"), Y("callout", "标注", "annotation", "text", "callout"), Y("comment", "评论", "annotation", "text", "comment"), Y("arrow-marker", "箭头标记", "annotation", "marker", "arrow-marker"), Y("arrow-up", "向上箭头", "annotation", "marker", "arrow-up"), Y("arrow-down", "向下箭头", "annotation", "marker", "arrow-down"), Y("flag", "旗标", "annotation", "marker", "flag"), Y("xabcd", "XABCD 形态", "pattern", "pattern", "xabcd"), Y("cypher", "赛福形态", "pattern", "pattern", "cypher"), Y("head-shoulders", "头肩形态", "pattern", "pattern", "head-shoulders"), Y("abcd", "ABCD 形态", "pattern", "pattern", "abcd"), Y("triangle-pattern", "三角形态", "pattern", "pattern", "triangle-pattern"), Y("three-drives", "三驱形态", "pattern", "pattern", "three-drives"), Y("elliott-impulse", "艾略特脉冲波（1·2·3·4·5）", "pattern", "pattern", "elliott-impulse"), Y("elliott-correction", "艾略特修正浪（A·B·desktopBridge）", "pattern", "pattern", "elliott-correction"), Y("elliott-triangle", "艾略特三角波（A·B·desktopBridge·D·E）", "pattern", "pattern", "elliott-triangle"), Y("cyclic-lines", "循环线", "pattern", "fib-time", "cyclic-lines"), Y("long-position", "多头仓位", "prediction", "position", "long-position"), Y("short-position", "空头仓位", "prediction", "position", "short-position"), Y("forecast", "仓位预测", "prediction", "projection", "forecast"), Y("date-range", "日期范围", "prediction", "range", "date-range"), Y("price-range", "价格范围", "prediction", "range", "price-range"), Y("date-price-range", "日期和价格范围", "prediction", "measure", "date-price-range"), Y("bars-pattern", "K线形态", "prediction", "projection", "bars"), Y("ghost-feed", "模拟K线", "prediction", "projection", "ghost"), Y("projection", "价格投影", "prediction", "projection", "projection"), Y("fixed-range-volume", "固定范围成交量分布图", "prediction", "range", "volume-profile"), Y("measure", "测量", "prediction", "measure", "ruler"), Y("multi-point-path", "路径", "geometry", "polyline", "multi-point-path"), Y("multi-point-polyline", "折线", "geometry", "polyline", "multi-point-polyline"), Y("magic", "魔法", "cursor", "cursor", "magic"), Y("dot", "圆点", "cursor", "cursor", "dot"), Y("demonstration", "荧光笔光标", "cursor", "cursor", "demonstration"), Y("fib-trend-time", "斐波那契趋势时间", "gann-fib", "fib-time", "fib-trend-time"), Y("fib-speed-arcs", "斐波那契速度阻力弧", "gann-fib", "fib-circle", "fib-speed-arcs"), Y("gann-square-fixed", "固定江恩正方", "gann-fib", "gann", "gann-fixed"), Y("elliott-double-combo", "艾略特双重组合浪（W·X·Y）", "pattern", "pattern", "elliott-double-combo"), Y("elliott-triple-combo", "艾略特三重组合浪（W·X·Y·X·Z）", "pattern", "pattern", "elliott-triple-combo"), Y("time-cycles", "时间循环", "pattern", "fib-time", "time-cycles"), Y("sine-line", "正弦线", "pattern", "curve", "sine-line"), Y("anchored-vwap", "锚定VWAP", "prediction", "line", "anchored-vwap"), Y("anchored-volume-profile", "锚定成交量分布图", "prediction", "range", "anchored-volume-profile"), Y("sector", "扇形", "prediction", "arc", "sector"), Y("anchored-note", "锚定笔记", "annotation", "text", "anchored-note"), Y("pin-note", "置顶", "annotation", "text", "pin-note"), Y("table", "表格", "annotation", "text", "table"), Y("price-label", "价格标签", "annotation", "marker", "price-label"), Y("image", "图片", "annotation", "text", "image"), Y("idea", "观点", "annotation", "text", "idea"), Y("arrow-left", "向左箭头", "annotation", "marker", "arrow-left"), Y("arrow-right", "向右箭头", "annotation", "marker", "arrow-right"), Y("emoji", "表情符号", "icons", "marker", "emoji"), Y("sticker", "贴纸", "icons", "marker", "emoji"), Y("icon", "图标", "icons", "marker", "emoji")];
const Ck = cM;
function Te(t) {
  return oK.find(e => e.id === t) ?? null;
}
function El(t) {
  const e = Te(t);
  return !!e && !["cursor", "eraser", "text"].includes(e.kind) && !["emoji", "sticker", "icon"].includes(e.id);
}
function dbe(t) {
  const e = Te(t);
  return !!e && !!["line", "ray", "extended", "horizontal", "horizontal-ray", "vertical", "cross", "arrow", "channel", "pitchfork", "gann", "fib", "fib-time", "freehand", "polyline", "curve", "pattern", "projection", "measure"].includes(e.kind) && !["gann-box", "gann-square", "gann-square-fixed", "sector", "bars-pattern", "ghost-feed", "date-price-range"].includes(e.id) || t === "fib-spiral" || t === "fib-speed-arcs";
}
function Zy(t) {
  return t.source === "strategy" && t.strategyId === "price-action" && t.id.includes("-candlestick-pattern-label-");
}
function EL(t) {
  return t.source === "strategy" && t.strategyId === "price-action" && t.tool === "ellipse" && t.id.includes("-candlestick-pattern-") && !t.id.includes("-candlestick-pattern-label-");
}
function ube(t) {
  return t.source === "strategy" && t.strategyId === "gann-theory" && t.tool === "rectangle";
}
function Q7(t) {
  if (Zy(t)) {
    return 2;
  } else if (EL(t)) {
    return 1;
  } else {
    return 0;
  }
}
function Z7(t, e) {
  return t.x >= 0 && t.x <= e.width && t.y >= 0 && t.y <= e.height;
}
function J7(t, e, n, i) {
  const r = t.map(c => ({
    ...c
  }));
  const a = Math.max(e, 0);
  while (r.length <= a) {
    r.push({
      ...i
    });
  }
  r[a] = {
    ...i
  };
  const o = Math.min(a + 1, Math.max(n, 1));
  const s = o >= n;
  if (!s) {
    r.push({
      ...i
    });
  }
  return {
    points: r,
    confirmedPointCount: o,
    complete: s
  };
}
function hbe(t, e, n) {
  const i = Math.min(Math.max(Math.trunc(e), 0), t.length);
  const r = Math.max(i - 1, 0);
  if (r === 0) {
    return {
      points: [],
      confirmedPointCount: 0,
      complete: false
    };
  } else {
    return {
      points: [...t.slice(0, r).map(a => ({
        ...a
      })), {
        ...n
      }],
      confirmedPointCount: r,
      complete: false
    };
  }
}
function sK(t, e) {
  const n = e[0];
  if (!n || t.kind === "text" || t.kind === "marker" && t.id !== "arrow-marker") {
    return [];
  }
  if (t.kind === "horizontal") {
    return [{
      point: n,
      showPrice: true,
      showTime: false
    }];
  }
  if (t.kind === "vertical") {
    return [{
      point: n,
      showPrice: false,
      showTime: true
    }];
  }
  if (t.kind === "horizontal-ray" || t.kind === "cross") {
    return [{
      point: n,
      showPrice: true,
      showTime: true
    }];
  }
  if (t.kind === "triangle" || t.kind === "pattern" || t.id === "rotated-rectangle" || Cs(t.id) || $0(t.id)) {
    return e.map(a => ({
      point: a,
      showPrice: true,
      showTime: true
    }));
  }
  if (li(t.id) && e.length >= 3) {
    return [0, 1, 2, 3].map(o => NL(t.id, e, o)).map(o => ({
      point: o,
      showPrice: true,
      showTime: true
    }));
  }
  const i = e[e.length - 1] ?? n;
  return (n.time === i.time && n.price === i.price ? [n] : [n, i]).map(a => ({
    point: a,
    showPrice: true,
    showTime: true
  }));
}
function pbe(t, e) {
  if (t.kind === "horizontal") {
    return sK(t, e);
  } else {
    return [];
  }
}
function eq(t) {
  return Qy(t);
}
function fbe(t, e) {
  const n = new Date((t + e) * 1000);
  const i = r => String(r).padStart(2, "0");
  return `${n.getUTCFullYear()}-${i(n.getUTCMonth() + 1)}-${i(n.getUTCDate())} ${i(n.getUTCHours())}:${i(n.getUTCMinutes())}`;
}
function ui(t) {
  if (typeof t == "number" && Number.isFinite(t)) {
    return t;
  } else {
    return null;
  }
}
function mbe(t, e) {
  if (!Number.isFinite(t)) {
    return null;
  }
  const n = Math.floor(t);
  const i = Math.ceil(t);
  const r = ui(e(n));
  if (n === i) {
    return r;
  }
  const a = ui(e(i));
  if (r === null || a === null) {
    return r ?? a;
  } else {
    return r + (a - r) * (t - n);
  }
}
function gbe(t, e, n) {
  if (!Number.isFinite(t)) {
    return null;
  }
  const i = ui(e(t));
  if (i === null) {
    return null;
  }
  const r = Math.floor(i);
  const a = ui(n(r));
  const o = ui(n(r + 1));
  if (a === null || o === null || o === a) {
    return i;
  } else {
    return r + (t - a) / (o - a);
  }
}
function _be(t, e) {
  return {
    cx: (t.x + e.x) / 2,
    cy: (t.y + e.y) / 2,
    rx: Math.abs(e.x - t.x) / 2,
    ry: Math.abs(e.y - t.y) / 2
  };
}
function L0(t, e) {
  if (t.length < 2) {
    return 60;
  }
  if (e === "start") {
    for (let n = 1; n < t.length; n += 1) {
      const i = t[n].time - t[n - 1].time;
      if (Number.isFinite(i) && i > 0) {
        return i;
      }
    }
  } else {
    for (let n = t.length - 1; n > 0; n -= 1) {
      const i = t[n].time - t[n - 1].time;
      if (Number.isFinite(i) && i > 0) {
        return i;
      }
    }
  }
  return 60;
}
function V1(t, e) {
  if (!t.length || !Number.isFinite(e)) {
    return null;
  }
  const n = t.length - 1;
  if (e <= 0) {
    return t[0].time + e * L0(t, "start");
  }
  if (e >= n) {
    return t[n].time + (e - n) * L0(t, "end");
  }
  const i = Math.floor(e);
  const r = Math.ceil(e);
  const a = t[i].time;
  const o = t[r].time;
  return a + (o - a) * (e - i);
}
function Wn(t, e) {
  if (!t.length || !Number.isFinite(e)) {
    return null;
  }
  const n = t.length - 1;
  if (e <= t[0].time) {
    return (e - t[0].time) / L0(t, "start");
  }
  if (e >= t[n].time) {
    return n + (e - t[n].time) / L0(t, "end");
  }
  let i = 0;
  let r = n;
  while (r - i > 1) {
    const c = Math.floor((i + r) / 2);
    if (t[c].time <= e) {
      i = c;
    } else {
      r = c;
    }
  }
  const a = t[i].time;
  const s = t[r].time - a;
  if (s > 0) {
    return i + (e - a) / s;
  } else {
    return i;
  }
}
function vbe(t, e) {
  if (t.length < 2 || e.length < 2) {
    return false;
  }
  const n = Wn(t, e[0].time);
  const i = Wn(t, e[e.length - 1].time);
  if (n === null || i === null) {
    return false;
  } else {
    return Math.abs(i - n) < 1.5;
  }
}
function ybe(t, e) {
  const n = e.price - t.price;
  return {
    seconds: Math.round(e.time - t.time),
    priceChange: n,
    percentChange: t.price ? n / t.price * 100 : 0
  };
}
function $L(t, e, n, i = 8) {
  return {
    x: Math.min(Math.max(t.x, i), Math.max(i, e.width - n.width - i)),
    y: Math.min(Math.max(t.y, i), Math.max(i, e.height - n.height - i))
  };
}
function bbe(t, e, n, i = "auto") {
  const o = t.x - n.width - 6;
  const s = i === "left" ? Math.max(8, o) : o >= 8 ? o : t.x + t.width + 6;
  const c = t.y + (t.height - n.height) / 2;
  return $L({
    x: s,
    y: c
  }, e, n);
}
function tq(t, e) {
  const n = Number(t);
  const i = Number.isFinite(n) ? n : Hd;
  if (e === "increase") {
    return Xy.find(r => r > i) ?? Xy.at(-1);
  } else {
    return [...Xy].reverse().find(r => r < i) ?? Xy[0];
  }
}
function wbe(t) {
  const e = cM.find(n => n.id === t.id)?.sections ?? [];
  if (t.id === "icons") {
    return `<section class="trading-drawing-tool-menu trading-drawing-symbol-menu" data-drawing-tool-menu="icons" role="menu" aria-label="图标" hidden>
    <div class="trading-drawing-symbol-categories" aria-label="表情分类">${["😀", "🐻", "🍎", "⚽", "🚀", "💡", "❤️", "🚩"].map((n, i) => `<button type="button" data-drawing-action="symbol-category" data-symbol-category="${i}" aria-label="${["笑脸和人物", "动物和自然", "食物和饮料", "活动", "旅行", "物品", "符号", "旗帜"][i]}">${n}</button>`).join("")}</div>
    <div class="trading-drawing-symbol-grid" data-drawing-symbol-grid>${PL("emoji")}</div>
    <footer role="tablist">${["emoji", "sticker", "icon"].map((n, i) => `<button type="button" role="tab" aria-selected="${i === 0}" data-drawing-action="symbol-tab" data-symbol-tab="${n}">${["表情符号", "贴纸", "图标"][i]}</button>`).join("")}</footer>
  </section>`;
  } else {
    return `
    <section class="trading-drawing-tool-menu" data-drawing-tool-menu="${t.id}" role="menu" aria-label="${t.label}" hidden>
      <div class="trading-drawing-menu-scroll">
        ${e.map(n => `<div class="trading-drawing-menu-section">${n.label ? `<h3 data-i18n-drawing-section>${n.label}</h3>` : ""}${n.tools.map(i => {
      const r = Te(i);
      const a = Rve[i];
      const o = Gr(i) ? "连续点击设置端点；右键撤销上一端点；双击、Enter 或 Esc 完成；折线点击起点闭合" : r.freehand ? "按住鼠标拖动绘制" : `依次点击图表设置 ${x5(r)} 个端点；完成后可拖动端点调整`;
      return `<div class="trading-drawing-menu-row">
            <button type="button" role="menuitemradio" aria-checked="false" data-drawing-action="select-tool" data-drawing-tool="${i}" title="${r.label}">
              ${Hs(r.icon)}<span>${r.label}${a ? `<i class="trading-drawing-tool-help" title="${o}" aria-label="${o}">?</i>` : ""}</span><kbd>${a ?? ""}</kbd>
            </button>
            ${t.id !== "cursor" ? `<button type="button" class="trading-drawing-favorite" data-drawing-action="toggle-favorite" data-favorite-tool="${i}" aria-pressed="false" aria-label="收藏${r.label}" title="添加到收藏">${Hs("star")}</button>` : ""}
          </div>`;
    }).join("")}</div>`).join("")}
        ${t.id === "prediction" ? `<div class="trading-drawing-menu-section"><h3 data-i18n-drawing-section>视图与历史</h3>${[["zoom-out", "缩小", "zoom-out"], ["undo", "撤销绘图", "undo"], ["redo", "重做绘图", "redo"]].map(([n, i, r]) => `<button type="button" class="trading-drawing-menu-action" role="menuitem" data-drawing-action="${n}">${Hs(r)}<span>${i}</span><kbd>${n === "undo" ? "Ctrl + Z" : n === "redo" ? "Ctrl + Y" : ""}</kbd></button>`).join("")}</div>` : ""}
      </div>
    </section>
  `;
  }
}
function PL(t) {
  return Uj[t].map(e => `<button type="button" role="menuitem" data-drawing-action="select-symbol" data-symbol-tool="${t}" data-symbol-glyph="${e}" aria-label="${e}">${e}</button>`).join("");
}
function kd(t, e, n, i = "") {
  return `
    <button type="button" class="trading-drawing-action" data-drawing-action="${t}" aria-label="${e}" title="${e}" ${i}>
      ${Hs(n)}
    </button>
  `;
}
function Sbe() {
  return `
    <aside class="trading-drawing-toolbar" data-drawing-toolbar data-i18n-drawing aria-label="K线绘图工具">
      <div class="trading-drawing-toolbar-scroll">
        ${Ck.map(t => `
          <div class="trading-drawing-group" data-drawing-group="${t.id}">
            <button type="button" class="trading-drawing-primary" data-drawing-action="select-group-tool" data-drawing-group-id="${t.id}" data-drawing-tool="${t.defaultTool}" aria-pressed="false" aria-label="${t.label}" title="${t.label}">
              ${Hs(t.icon)}
            </button>
            <button type="button" class="trading-drawing-disclosure" data-drawing-action="toggle-tool-menu" data-drawing-group-id="${t.id}" aria-label="展开${t.label}" aria-haspopup="menu" aria-expanded="false">
            <svg viewBox="0 0 8 8" aria-hidden="true"><path d="m3 2 2 2-2 2"/></svg>
            </button>
          </div>
        `).join("")}
        <div class="trading-drawing-divider" aria-hidden="true"></div>
        ${kd("measure", "快速测量（Shift + 点击或拖动）", "ruler", "aria-pressed=\"false\"")}
        ${kd("zoom-in", "框选放大（点击起点和终点，或拖动框选）", "zoom", "aria-pressed=\"false\"")}
        <div class="trading-drawing-divider" aria-hidden="true"></div>
        <div class="trading-drawing-group trading-drawing-magnet-group" data-drawing-group="magnet">
          ${kd("toggle-magnet", "弱磁铁", "magnet", "aria-pressed=\"false\"")}
          <button type="button" class="trading-drawing-disclosure" data-drawing-action="toggle-tool-menu" data-drawing-group-id="magnet" aria-label="磁铁模式" aria-haspopup="menu" aria-expanded="false"><svg viewBox="0 0 8 8" aria-hidden="true"><path d="m3 2 2 2-2 2"/></svg></button>
        </div>
        ${kd("toggle-stay", "保持绘图模式", "pin", "aria-pressed=\"false\"")}
        ${kd("toggle-lock", "锁定全部绘图", "unlock", "aria-pressed=\"false\"")}
        ${kd("screenshot", "截图并保存到桌面", "camera")}
        ${kd("toggle-visibility", "隐藏全部绘图", "drawings-visible", "aria-pressed=\"false\"")}
        <div class="trading-drawing-divider" aria-hidden="true"></div>
        ${kd("clear", "清空本窗口所有绘图", "trash")}
      </div>
      ${Ck.map(wbe).join("")}
      <section class="trading-drawing-tool-menu trading-drawing-magnet-menu" data-drawing-tool-menu="magnet" role="menu" aria-label="磁铁模式" hidden>
        <button type="button" role="menuitemradio" aria-checked="false" data-drawing-action="set-magnet-mode" data-magnet-mode="weak">${Hs("magnet")}<span>弱磁铁</span></button>
        <button type="button" role="menuitemradio" aria-checked="false" data-drawing-action="set-magnet-mode" data-magnet-mode="strong">${Hs("magnet-strong")}<span>强磁铁</span></button>
        <div class="trading-drawing-magnet-divider" role="separator"></div>
        <button type="button" role="menuitemcheckbox" aria-checked="false" data-drawing-action="toggle-magnet-indicators"><span>吸附到指标</span><span class="trading-drawing-magnet-switch" aria-hidden="true"></span></button>
      </section>
      <div class="trading-drawing-favorites-bar" data-drawing-favorites-bar aria-label="收藏的绘图工具" hidden></div>
      <p class="trading-drawing-status" data-drawing-status aria-live="polite">光标</p>
    </aside>
    <dialog
      class="trading-drawing-clear-dialog"
      data-drawing-clear-dialog
      data-i18n-drawing
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="trading-drawing-clear-title"

    >
      <header>
        <h2 id="trading-drawing-clear-title">清空本窗口所有绘图？</h2>
      </header>
      <p id="trading-drawing-clear-description">本窗口的手动绘图及历史记录都将被永久删除，其他窗口不受影响。此操作无法撤销。</p>
      <footer>
        <button type="button" data-drawing-clear-action="cancel">取消</button>
        <button type="button" class="danger" data-drawing-clear-action="confirm">确认清空</button>
      </footer>
    </dialog>
  `;
}
function Qi(t) {
  return `<svg viewBox="0 0 24 24" aria-hidden="true">${{
    eye: "<path d=\"M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z\"/><circle cx=\"12\" cy=\"12\" r=\"3\"/>",
    "eye-closed": "<path d=\"M3 8s3 6 9 6 9-6 9-6M5 11l-2 3M9 14l-1 4M15 14l1 4M19 11l2 3\"/>",
    reset: "<path d=\"M4 5v5h5M4.5 10a8 8 0 1 1 1.8 8\"/>",
    color: "<path d=\"m5 15 10-10a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4Zm8-8 3 3\"/>",
    lock: "<rect x=\"5\" y=\"10\" width=\"14\" height=\"11\" rx=\"2\"/><path d=\"M8 10V7a4 4 0 0 1 8 0v3M12 14v3\"/>",
    unlock: "<rect x=\"5\" y=\"10\" width=\"14\" height=\"11\" rx=\"2\"/><path d=\"M8 10V7a4 4 0 0 1 7.5-2M12 14v3\"/>",
    trash: "<path d=\"M4 6h16M9 6V4h6v2M6 6l1 14h10l1-14M10 10v6M14 10v6\"/>",
    templates: "<rect x=\"4\" y=\"4\" width=\"6\" height=\"6\" rx=\"1\"/><rect x=\"14\" y=\"4\" width=\"6\" height=\"6\" rx=\"1\"/><rect x=\"4\" y=\"14\" width=\"6\" height=\"6\" rx=\"1\"/><rect x=\"14\" y=\"14\" width=\"6\" height=\"6\" rx=\"1\"/>"
  }[t]}</svg>`;
}
function vn(t, e, n, i = "") {
  return `
    <button type="button" class="trading-drawing-selection-action" data-drawing-selection-action="${t}" aria-label="${e}" title="${e}" ${i}>
      ${n}
    </button>
  `;
}
function xbe() {
  return `
    <div class="trading-drawing-selection" data-drawing-selection data-i18n-drawing role="toolbar" aria-label="绘图选项" hidden>
      <button type="button" class="trading-chart-toolbar-close" data-drawing-selection-action="hide-toolbar" aria-label="隐藏绘图工具栏（重新选中图形可恢复）" title="隐藏绘图工具栏（重新选中图形可恢复）"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="m6 6 8 8m0-8-8 8"/></svg></button>
      <span class="trading-drawing-selection-grip" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i></span>
      <div class="trading-drawing-selection-mode" data-drawing-selection-mode="drawing">
        ${vn("reset", "恢复默认", Qi("reset"))}
        <div class="trading-drawing-selection-menu-wrap">
          ${vn("toggle-color", "选择颜色", Qi("color") + "<span class=\"trading-drawing-color-indicator\" data-drawing-current-color></span>", "aria-haspopup=\"dialog\" aria-expanded=\"false\"")}
        </div>
        <div class="trading-drawing-selection-menu-wrap">
          ${vn("toggle-style", "选择样式", "<span class=\"trading-drawing-line-preview\" data-drawing-style-preview></span>", "aria-haspopup=\"menu\" aria-expanded=\"false\"")}
          <div class="trading-drawing-selection-popover compact" data-drawing-selection-popover="style" role="menu" aria-label="选择样式" hidden>
            ${["solid", "dotted", "dashed"].map(t => `<button type="button" data-drawing-selection-action="set-style" data-drawing-style="${t}" role="menuitemradio" aria-checked="false" aria-label="${t === "solid" ? "实线" : t === "dotted" ? "点线" : "虚线"}"><span class="trading-drawing-line-preview ${t}"></span></button>`).join("")}
          </div>
        </div>
        <div class="trading-drawing-selection-menu-wrap">
          ${vn("toggle-width", "选择线宽", "<span class=\"trading-drawing-width-preview\" data-drawing-width-preview></span><span class=\"trading-drawing-width-value\" data-drawing-width-value>2px</span>", "aria-haspopup=\"menu\" aria-expanded=\"false\"")}
          <div class="trading-drawing-selection-popover compact" data-drawing-selection-popover="width" role="menu" aria-label="选择线宽" hidden>
            ${[1, 2, 3, 4].map(t => `<button type="button" class="line-width-option" style="--line-width:${t}px" data-drawing-selection-action="set-width" data-drawing-width="${t}" role="menuitemradio" aria-checked="false" aria-label="${t} 像素">${t}px</button>`).join("")}
          </div>
        </div>
        ${vn("settings", "绘图设置", nK, "data-horizontal-line-settings hidden aria-haspopup=\"dialog\"")}
        ${vn("pattern-fill", "背景颜色", "<span class=\"trading-drawing-background-symbol\"></span><span class=\"trading-drawing-color-indicator\" data-pattern-fill-color></span>", "data-harmonic-style-control hidden aria-haspopup=\"dialog\"")}
        ${vn("pattern-label", "文本颜色", "<span class=\"trading-drawing-text-symbol\">T</span>", "data-harmonic-style-control hidden aria-haspopup=\"dialog\"")}
        ${vn("toggle-lock", "锁定", Qi("lock"), "aria-pressed=\"false\"")}
        ${vn("toggle-visibility", "隐藏此画线", Qi("eye"), "aria-pressed=\"false\"")}
        ${vn("delete", "删除", Qi("trash"))}
      </div>
      <div class="trading-drawing-selection-mode text" data-drawing-selection-mode="text" hidden>
        ${vn("reset-text", "恢复默认文本样式", Qi("templates"))}
        <div class="trading-drawing-selection-menu-wrap">
          ${vn("edit-text", "文本输入", Qi("color"), "aria-haspopup=\"dialog\" aria-expanded=\"false\"")}
          <div class="trading-drawing-selection-popover text-input" data-drawing-selection-popover="text-input" role="dialog" aria-label="文本输入" hidden>
            <header><strong data-drawing-text-input-title>文本输入</strong>${vn("close-text-input", "关闭文本输入", "×")}</header>
            <textarea data-drawing-text-input maxlength="240" placeholder="请输入内容…"></textarea>
            <footer>
              <button type="button" data-drawing-selection-action="clear-text">清空</button>
              <button type="button" class="primary" data-drawing-selection-action="confirm-text">确定</button>
            </footer>
          </div>
        </div>
        <div class="trading-drawing-selection-menu-wrap">
          ${vn("toggle-text-color", "文本颜色", "<span class=\"trading-drawing-text-symbol\">A</span>", "aria-haspopup=\"dialog\" aria-expanded=\"false\"")}
        </div>
        <div class="trading-drawing-selection-menu-wrap">
          ${vn("toggle-text-background", "背景颜色", "<span class=\"trading-drawing-background-symbol\"></span>", "aria-haspopup=\"dialog\" aria-expanded=\"false\"")}
        </div>
        <div class="trading-drawing-selection-menu-wrap font-size">
          ${vn("toggle-font-size", "字体大小", "<span class=\"trading-drawing-font-size\" data-drawing-font-size-label>16</span>", "aria-haspopup=\"menu\" aria-expanded=\"false\"")}
          <div class="trading-drawing-selection-popover compact font-size" data-drawing-selection-popover="font-size" role="menu" aria-label="字体大小" hidden>
            ${iK.map(t => `<button type="button" data-drawing-selection-action="set-font-size" data-drawing-font-size="${t}" role="menuitemradio" aria-checked="false">${t}</button>`).join("")}
          </div>
        </div>
        ${vn("toggle-bold", "加粗", "<span class=\"trading-drawing-bold-symbol\">B</span>", "aria-pressed=\"false\"")}
        ${vn("toggle-lock", "锁定", Qi("lock"), "aria-pressed=\"false\"")}
        ${vn("toggle-visibility", "隐藏此画线", Qi("eye"), "aria-pressed=\"false\"")}
        ${vn("delete", "删除", Qi("trash"))}
      </div>
    </div>
  `;
}
function k5() {
  return `
    <svg class="trading-drawing-layer" data-drawing-layer data-i18n-drawing aria-label="K线绘图画布" role="img">
      <defs>
        <marker id="trading-drawing-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
          <path d="M 0 0 L 10 5 L 0 10 z" fill="context-stroke" stroke="none" />
        </marker>
      </defs>
      <g data-trading-order-lines aria-label="账户持仓与委托线"></g>
      <g data-drawing-content></g>
      <g data-strategy-drawing-content aria-label="策略绘图"></g>
      <g data-strategy-text-hit-content aria-label="文字标注字号调节"></g>
      <g data-strategy-drawing-cursor aria-hidden="true"></g>
    </svg>
    <div class="trading-order-position-cards" data-trading-order-position-cards></div>
    <div class="trading-drawing-axis-markers" data-drawing-axis-markers aria-hidden="true"></div>
    <div class="trading-strategy-text-size-toolbar" data-i18n-drawing data-strategy-text-size-toolbar role="toolbar" aria-label="画线显示与字号" hidden title="拖动可移动字号工具栏">
      <button type="button" data-strategy-text-size-action="decrease" aria-label="缩小当前图表全部标注文字" title="缩小当前图表全部标注文字"><span aria-hidden="true">A−</span></button>
      <button type="button" data-strategy-text-size-action="increase" aria-label="放大当前图表全部标注文字" title="放大当前图表全部标注文字"><span aria-hidden="true">A+</span></button>
      <button type="button" data-strategy-text-size-action="toggle-visibility" aria-label="隐藏当前窗口画线" title="隐藏当前窗口画线" aria-pressed="false">${Qi("eye")}</button>
      <button type="button" class="trading-strategy-text-size-toolbar-dismiss trading-chart-toolbar-close" data-strategy-text-size-action="dismiss" aria-label="隐藏字号调节（移出图表后重新进入可恢复）" title="隐藏字号调节（移出图表后重新进入可恢复）"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="m6 6 8 8m0-8-8 8"/></svg></button>
    </div>
    ${xbe()}
  `;
}
function km() {
  return document.documentElement.getAttribute("data-theme") === "dark";
}
function Ue(t) {
  return t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#039;");
}
function T5(t) {
  if (!t || typeof t != "object") {
    return false;
  }
  const e = t;
  return Number.isFinite(e.time) && Number.isFinite(e.price);
}
function ic(t) {
  if (typeof t == "string" && /^#[0-9a-f]{6}(?:[0-9a-f]{2})?$/i.test(t)) {
    return t.toLowerCase();
  } else {
    return undefined;
  }
}
function LL(t) {
  const e = ic(t.color);
  const n = ic(t.textBackgroundColor);
  const i = eS(t.lineStyle);
  const r = tS(t.lineWidth);
  const a = Gp(t.fontSize);
  return {
    ...w5(t),
    ...(t.regression ? {
      regression: u_(t.regression)
    } : {}),
    ...(t.vwap ? {
      vwap: vc(t.vwap)
    } : {}),
    ...(t.volumeProfile ? {
      volumeProfile: Gl(t.volumeProfile)
    } : {}),
    ...(t.position ? {
      position: zs(t.position)
    } : {}),
    ...(t.fibonacci ? {
      fibonacci: gp(t.fibonacci, t.tool)
    } : {}),
    ...(e ? {
      color: e
    } : {}),
    ...(n ? {
      textBackgroundColor: n
    } : {}),
    ...(a ? {
      fontSize: a
    } : {}),
    ...(t.bold ? {
      bold: true
    } : {}),
    ...(i ? {
      lineStyle: i
    } : {}),
    ...(r !== undefined ? {
      lineWidth: r
    } : {})
  };
}
function kbe(t, e) {
  if (!t || typeof t != "object" || Array.isArray(t)) {
    return {};
  }
  const n = t;
  return LL({
    tool: e,
    ...w5(n),
    regression: n.regression,
    vwap: n.vwap,
    volumeProfile: n.volumeProfile,
    position: n.position,
    fibonacci: n.fibonacci,
    color: n.color,
    textBackgroundColor: n.textBackgroundColor,
    fontSize: n.fontSize,
    bold: n.bold,
    lineStyle: n.lineStyle,
    lineWidth: n.lineWidth
  });
}
const lK = {
  "chan-pen": "--trading-strategy-chan-pen",
  "chan-center": "--trading-strategy-chan-center",
  "chan-top": "--trading-strategy-chan-top",
  "chan-bottom": "--trading-strategy-chan-bottom",
  "chan-note": "--trading-strategy-chan-note",
  "order-flow-buy": "--trading-strategy-order-flow-buy",
  "order-flow-sell": "--trading-strategy-order-flow-sell",
  "order-flow-poc": "--trading-strategy-order-flow-poc",
  "order-flow-note": "--trading-strategy-order-flow-note",
  "order-flow-structure-bull": "--trading-strategy-order-flow-structure-bull",
  "order-flow-structure-bear": "--trading-strategy-order-flow-structure-bear",
  "order-flow-ob-bull": "--trading-strategy-order-flow-ob-bull",
  "order-flow-ob-bear": "--trading-strategy-order-flow-ob-bear",
  "order-flow-fvg-bull": "--trading-strategy-order-flow-fvg-bull",
  "order-flow-fvg-bear": "--trading-strategy-order-flow-fvg-bear",
  "order-flow-liquidity": "--trading-strategy-order-flow-liquidity",
  "order-flow-equilibrium": "--trading-strategy-order-flow-equilibrium",
  "order-flow-ote": "--trading-strategy-order-flow-ote",
  "wave-primary": "--trading-strategy-wave-primary",
  "wave-correction": "--trading-strategy-wave-correction",
  "wave-alternative": "--trading-strategy-wave-alternative",
  "wave-fibonacci": "--trading-strategy-wave-fibonacci",
  "wave-note": "--trading-strategy-wave-note",
  "wyckoff-range": "--trading-strategy-wyckoff-range",
  "wyckoff-demand": "--trading-strategy-wyckoff-demand",
  "wyckoff-supply": "--trading-strategy-wyckoff-supply",
  "wyckoff-phase": "--trading-strategy-wyckoff-phase",
  "wyckoff-event-bull": "--trading-strategy-wyckoff-event-bull",
  "wyckoff-event-bear": "--trading-strategy-wyckoff-event-bear",
  "wyckoff-projection": "--trading-strategy-wyckoff-projection",
  "wyckoff-note": "--trading-strategy-wyckoff-note",
  "price-action-trend": "--trading-strategy-price-action-trend",
  "price-action-support": "--trading-strategy-price-action-support",
  "price-action-resistance": "--trading-strategy-price-action-resistance",
  "price-action-note": "--trading-strategy-price-action-note",
  "strategy-primary": "--trading-strategy-strategy-primary",
  "strategy-support": "--trading-strategy-strategy-support",
  "strategy-resistance": "--trading-strategy-strategy-resistance",
  "strategy-entry": "--trading-strategy-strategy-entry",
  "strategy-stop": "--trading-strategy-strategy-stop",
  "strategy-target": "--trading-strategy-strategy-target",
  "strategy-note": "--trading-strategy-strategy-note"
};
const cK = new Set(["path", "rectangle", "circle", "ellipse", "arrow-up", "arrow-down", "note", "text"]);
const dK = new Set(Object.keys(lK));
function $l(t, e, n) {
  return t.symbol === e && t.interval === n;
}
function matchesDrawingContext(t, e, n, i = "main") {
  return t.symbol === e && (t.drawingScope || "main") === C5(i);
}
function C5(t) {
  return String(t || "main").trim().slice(0, 80) || "main";
}
function RL(t, e, n, i = []) {
  return [...t.filter(r => !$l(r, e, n)), ...i];
}
function Tbe(t) {
  const e = t ? lK[t] : undefined;
  if (e) {
    return `var(${e})`;
  } else {
    return undefined;
  }
}
function eS(t) {
  if (t === "solid" || t === "dashed" || t === "dotted") {
    return t;
  } else {
    return undefined;
  }
}
function sanitizeConditionRef(t) {
  if (t == null) {
    return;
  }
  const e = t;
  if (!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(e.conditionId) || !Number.isSafeInteger(e.revision) || e.revision < 1 || !/^[a-f0-9]{64}$/.test(e.conditionHash)) {
    throw new TypeError("Condition reference is invalid");
  }
  return {
    conditionId: e.conditionId,
    revision: e.revision,
    conditionHash: e.conditionHash
  };
}
function tS(t) {
  const e = Number(t);
  if (Number.isFinite(e) && e >= 0.5 && e <= 40) {
    return e;
  } else {
    return undefined;
  }
}
function Gp(t) {
  const e = Number(t);
  if (Xy.includes(e)) {
    return e;
  } else {
    return undefined;
  }
}
function Cbe(t) {
  if (!t || typeof t != "object") {
    return;
  }
  const e = t;
  if (!!Number.isFinite(e.x) && !!Number.isFinite(e.y) && !(e.x < 0) && !(e.x > 1) && !(e.y < 0) && !(e.y > 1)) {
    return {
      x: e.x,
      y: e.y
    };
  }
}
function uK(e) {
  const n = Ul(e);
  const i = Jye;
  let r = window.localStorage.getItem(n);
  if (r === null) {
    const o = window.localStorage.getItem(i);
    if (o !== null) {
      r = o;
      window.localStorage.setItem(n, o);
      window.localStorage.removeItem(i);
    }
  }
  if (r === null) {
    const legacyKey = `${DRAWINGS_LEGACY_PREFIX}${encodeURIComponent(X2(e))}`;
    const legacyRaw = window.localStorage.getItem(legacyKey) ?? window.localStorage.getItem(DRAWINGS_LEGACY_V1_KEY);
    if (legacyRaw !== null) {
      r = legacyRaw;
      try {
        window.localStorage.setItem(n, legacyRaw);
      } catch {}
    }
  }
  const a = JSON.parse(r || "[]");
  if (Array.isArray(a)) {
    return a;
  } else {
    return [];
  }
}
function nq(t) {
  try {
    return uK(t).flatMap(n => {
      if (!n || typeof n != "object") {
        return [];
      }
      const i = n;
      const r = Te(i.tool);
      if (!r || r.kind === "cursor" || r.kind === "eraser") {
        return [];
      }
      const a = Array.isArray(i.points) ? i.points.filter(T5).slice(0, 4000) : [];
      const o = Q2(r) === "single-click" && !["table", "image"].includes(r.id) ? a.slice(0, 1) : a;
      if (o.length) {
        return [{
          id: String(i.id || crypto.randomUUID()),
          symbol: String(i.symbol || ""),
          interval: typeof i.interval == "string" && i.interval.trim() ? i.interval.trim().slice(0, 24) : undefined,
          drawingScope: C5(i.drawingScope),
          tool: r.id,
          points: wo(r.id) ? tc({
            tool: r.id,
            points: o,
            position: i.position
          }) : di(r.id) ? dM(r.id, o) : o,
          text: typeof i.text == "string" ? i.text.slice(0, 240) : undefined,
          ...(typeof i.imageOpacity == "number" && Number.isFinite(i.imageOpacity) ? {
            imageOpacity: Math.max(0, Math.min(1, i.imageOpacity))
          } : {}),
          ...w5(i),
          ...(i.regression ? {
            regression: u_(i.regression)
          } : {}),
          ...(i.vwap ? {
            vwap: vc(i.vwap)
          } : {}),
          ...(i.volumeProfile ? {
            volumeProfile: Gl(i.volumeProfile)
          } : {}),
          ...(i.position ? {
            position: zs(i.position)
          } : {}),
          ...(i.barsPattern ? {
            barsPattern: H_e(i.barsPattern)
          } : {}),
          ...(i.fibonacci ? {
            fibonacci: gp(i.fibonacci, r.id)
          } : {}),
          locked: i.locked === true,
          color: ic(i.color),
          textBackgroundColor: ic(i.textBackgroundColor),
          fontSize: Gp(i.fontSize),
          bold: i.bold === true,
          lineStyle: eS(i.lineStyle),
          lineWidth: tS(i.lineWidth),
          viewportAnchor: ["anchored-text", "anchored-note"].includes(r.id) ? Cbe(i.viewportAnchor) : undefined
        }];
      } else {
        return [];
      }
    }).slice(-600);
  } catch {
    return [];
  }
}
function DL(t) {
  try {
    return uK(t).flatMap(n => {
      if (!n || typeof n != "object") {
        return [];
      }
      const i = n;
      const r = typeof i.id == "string" ? i.id.trim().slice(0, 160) : "";
      const a = typeof i.symbol == "string" ? i.symbol.trim().slice(0, 120) : "";
      const o = typeof i.interval == "string" ? i.interval.trim().slice(0, 24) : "";
      const s = i.colorToken;
      const c = typeof i.strategyId == "string" && /^[a-z][a-z0-9-]{1,63}$/.test(i.strategyId) ? i.strategyId : undefined;
      if (!r || !a || !o || i.source !== "strategy" || !cK.has(i.tool) || !dK.has(s) || String(s).startsWith("strategy-") && !c) {
        return [];
      }
      const d = Array.isArray(i.points) ? i.points.filter(T5).slice(0, 64) : [];
      if (d.length) {
        return [{
          id: r,
          strategyId: c,
          symbol: a,
          interval: o,
          tool: i.tool,
          points: d,
          text: typeof i.text == "string" ? i.text.slice(0, 120) : undefined,
          locked: true,
          source: "strategy",
          conditionRef: sanitizeConditionRef(i.conditionRef),
          colorToken: s,
          lineStyle: eS(i.lineStyle),
          lineWidth: tS(i.lineWidth),
          fontSize: Gp(i.fontSize),
          bold: i.bold === true
        }];
      } else {
        return [];
      }
    }).slice(-S5);
  } catch {
    return [];
  }
}
function Mbe(t) {
  const e = Math.abs(t);
  if (e >= 86400) {
    return `${(e / 86400).toFixed(1)}天`;
  } else if (e >= 3600) {
    return `${(e / 3600).toFixed(1)}小时`;
  } else if (e >= 60) {
    return `${Math.round(e / 60)}分钟`;
  } else {
    return `${Math.round(e)}秒`;
  }
}
function hK(t, e = false) {
  if (t === "dotted") {
    return "2 4";
  } else if (t === "dashed" || !t && e) {
    return "7 5";
  } else {
    return "";
  }
}
function Ct(t, e = rK) {
  const n = hK(t.style, t.dashed);
  return `stroke-width="${t.width ?? e}"${n ? ` stroke-dasharray="${n}"` : ""} vector-effect="non-scaling-stroke"`;
}
function qe(t, e, n, i = {}) {
  return `<line x1="${t.x}" y1="${t.y}" x2="${e.x}" y2="${e.y}" stroke="${n}" ${Ct(i)} ${i.arrow ? "marker-end=\"url(#trading-drawing-arrow)\"" : ""} opacity="${i.opacity ?? 1}" />`;
}
function Xi(t, e, n, i) {
  const r = e.x - t.x;
  const a = e.y - t.y;
  if (Math.abs(r) < 0.0001 && Math.abs(a) < 0.0001) {
    return [t, e];
  }
  let o = i === "extended" ? Number.NEGATIVE_INFINITY : 0;
  let s = i === "segment" ? 1 : Number.POSITIVE_INFINITY;
  const c = (d, u, h, p) => {
    if (Math.abs(u) < 0.0001) {
      return d >= h && d <= p;
    }
    let f = (h - d) / u;
    let m = (p - d) / u;
    if (f > m) {
      [f, m] = [m, f];
    }
    o = Math.max(o, f);
    s = Math.min(s, m);
    return o <= s;
  };
  if (!c(t.x, r, 0, n.width) || !c(t.y, a, 0, n.height)) {
    return null;
  } else {
    return [{
      x: t.x + o * r,
      y: t.y + o * a
    }, {
      x: t.x + s * r,
      y: t.y + s * a
    }];
  }
}
function pK(t, e, n) {
  const i = e.x - t.x;
  const r = e.y - t.y;
  const a = Math.max(Math.hypot(i, r), 1);
  return {
    x: -r / a * n,
    y: i / a * n
  };
}
function tg(t, e, n) {
  const i = e.x - t.x;
  const r = e.y - t.y;
  const a = n ? Math.abs(i) < 0.000001 ? {
    x: n.x - t.x,
    y: 0
  } : {
    x: 0,
    y: n.y - (t.y + r * (n.x - t.x) / i)
  } : pK(t, e, Math.max(20, Math.min(Math.hypot(i, r) * 0.2, 72)));
  return [t, e, {
    x: e.x + a.x,
    y: e.y + a.y
  }, {
    x: t.x + a.x,
    y: t.y + a.y
  }];
}
function A5(t, e, n = e) {
  return [t, e, {
    x: e.x,
    y: n.y
  }, {
    x: t.x,
    y: n.y
  }];
}
function li(t) {
  return t === "flat-top-bottom" || t === "disjoint-channel";
}
function Mk(t, e, n = e, i) {
  return [t, e, {
    x: e.x,
    y: n.y
  }, i ?? {
    x: t.x,
    y: n.y + e.y - t.y
  }];
}
function NL(t, e, n) {
  if (n < 2) {
    return e[n];
  }
  const i = (e[2] ?? e[1]).price;
  return {
    time: e[n === 3 ? 0 : 1].time,
    price: n === 3 && t === "disjoint-channel" ? i + e[1].price - e[0].price : i
  };
}
function Abe(t, e, n, i) {
  const r = e.map(a => ({
    ...a
  }));
  if (t === "disjoint-channel") {
    if (n === 1) {
      r[2].price -= i.price - r[1].price;
    }
    if (n < 2) {
      r[n] = {
        ...i
      };
    } else if (n === 3) {
      r[0] = {
        time: i.time,
        price: r[1].price + r[2].price - i.price
      };
    } else {
      r[2].price = i.price;
    }
    r[2].time = r[1].time;
    return r;
  } else {
    if (n < 2) {
      r[n] = {
        ...i
      };
    } else {
      r[n === 3 ? 0 : 1].time = i.time;
      r[2] = {
        time: r[1].time,
        price: i.price
      };
    }
    r[2] = {
      time: r[1].time,
      price: (r[2] ?? r[1]).price
    };
    return r;
  }
}
function OL(t, e, n = 6) {
  const i = Math.min(t.x, e.x);
  const r = Math.max(t.x, e.x);
  const a = Math.min(t.y, e.y);
  const o = Math.max(t.y, e.y);
  const s = Math.max(r - i, 1);
  const c = [0.82, 0.18, 0.68, 0.08, 0.75, 0.28, 0.9, 0.4];
  return Array.from({
    length: n
  }, (d, u) => ({
    x: i + s * u / Math.max(n - 1, 1),
    y: a + (o - a) * c[u % c.length]
  }));
}
function _r(t) {
  return t.map(e => `${e.x},${e.y}`).join(" ");
}
function fK(t, e) {
  if (/\s/u.test(t)) {
    return e * 0.35;
  } else if (/[\x00-\xff]/u.test(t)) {
    return e * (/[MW@#%&]/u.test(t) ? 0.88 : 0.62);
  } else {
    return e;
  }
}
function Z2(t, e) {
  return Array.from(t).reduce((n, i) => n + fK(i, e), 0);
}
function jl(t, e = ks, n = Number.POSITIVE_INFINITY) {
  const i = Number.isFinite(n) ? Math.max(1, n) : Number.POSITIVE_INFINITY;
  const r = [];
  for (const d of String(t || "").split(/\r?\n/)) {
    let u = "";
    let h = 0;
    const p = d.match(/[A-Za-z0-9][A-Za-z0-9,.'’:/+\-]*|\s+|[^\s]/gu) ?? [];
    for (const f of p) {
      const m = Z2(f, e);
      if (!u || !(h + m > i) || !(r.push(u.trimEnd()), u = "", h = 0, !f.trim())) {
        for (const g of Array.from(f)) {
          const _ = fK(g, e);
          if (u && h + _ > i) {
            r.push(u);
            u = g;
            h = _;
          } else {
            u += g;
            h += _;
          }
        }
      }
    }
    r.push(u);
  }
  const a = (r.length ? r : [""]).slice(0, 8);
  if (r.length > a.length) {
    let d = a.at(-1) ?? "";
    while (d && Z2(`${d}…`, e) > i) {
      d = Array.from(d).slice(0, -1).join("");
    }
    a[a.length - 1] = `${d}…`;
  }
  const o = a.map(d => Math.min(i, Z2(d, e)));
  const s = Math.round(e * 1.3 * 10) / 10;
  const c = Math.max(8, ...o);
  return {
    lines: a,
    lineWidths: o,
    lineHeight: s,
    width: c,
    height: Math.max(e, a.length * s)
  };
}
let xy;
function Ibe(t, e, n) {
  const i = jl(t.text ?? "", e, n);
  if (xy === undefined && typeof document !== "undefined") {
    xy = document.createElement("canvas").getContext("2d");
  }
  if (xy) {
    xy.font = `${t.italic ? "italic" : "normal"} ${t.bold ? 700 : 400} ${e}px Inter, "Segoe UI", "Microsoft YaHei", sans-serif`;
    i.lineWidths = i.lines.map(r => xy.measureText(r).width);
    i.width = Math.max(8, ...i.lineWidths);
  }
  return i;
}
function Ebe(t, e, n) {
  if (!e.length || !El(t.tool)) {
    return null;
  }
  const i = e[0];
  const r = e.at(-1);
  const a = Te(t.tool).kind;
  if (a === "horizontal" || a === "cross") {
    return [{
      x: 0,
      y: i.y
    }, {
      x: n.width,
      y: i.y
    }];
  }
  if (a === "horizontal-ray") {
    if (i.x <= n.width) {
      return [{
        x: Math.max(0, i.x),
        y: i.y
      }, {
        x: n.width,
        y: i.y
      }];
    } else {
      return null;
    }
  }
  if (a === "vertical") {
    if (i.x >= 0 && i.x <= n.width) {
      return [{
        x: i.x,
        y: 0
      }, {
        x: i.x,
        y: n.height
      }];
    } else {
      return null;
    }
  }
  if (t.textVerticalAlign === "middle" && a === "channel" && e.length >= 3) {
    const h = t.tool === "parallel-channel" ? tg(i, e[1], e[2]) : t.tool === "flat-top-bottom" ? A5(i, e[1], e[2]) : t.tool === "disjoint-channel" ? Mk(i, e[1], e[2], e[3]) : null;
    if (h) {
      const p = (m, g) => ({
        x: (m.x + g.x) / 2,
        y: (m.y + g.y) / 2
      });
      const f = Xi(p(h[0], h[3]), p(h[1], h[2]), n, "segment");
      if (f) {
        if (f[0].x > f[1].x || f[0].x === f[1].x && f[0].y > f[1].y) {
          return [f[1], f[0]];
        } else {
          return f;
        }
      }
    }
  }
  if (t.tool !== "anchored-vwap" && (["line", "ray", "extended", "arrow", "channel", "pitchfork", "measure", "rotated-rectangle"].includes(a) || t.tool === "arrow-marker")) {
    const h = t.tool === "parallel-channel" || t.tool === "rotated-rectangle" || li(t.tool) ? e[1] ?? i : r;
    const p = e.length > 1 ? Xi(i, h, n, a === "ray" ? "ray" : a === "extended" ? "extended" : "segment") : [i, i];
    if (p && (p[0].x > p[1].x || p[0].x === p[1].x && p[0].y > p[1].y)) {
      return [p[1], p[0]];
    } else {
      return p;
    }
  }
  if (["arc", "curve", "double-curve"].includes(t.tool)) {
    const [h, p] = i.x > r.x ? [r, i] : [i, r];
    const f = {
      x: (h.x + p.x) / 2,
      y: Math.min(h.y, p.y) - (t.tool === "arc" ? Math.abs(p.x - h.x) / 3 : Math.max(Math.abs(p.x - h.x) * 0.28, 18))
    };
    const m = t.textAlign === "left" ? 0.1 : t.textAlign === "right" ? 0.9 : 0.5;
    const g = {
      x: (1 - m) ** 2 * h.x + (1 - m) * 2 * m * f.x + m * m * p.x,
      y: (1 - m) ** 2 * h.y + (1 - m) * 2 * m * f.y + m * m * p.y
    };
    const _ = (1 - m) * (f.x - h.x) + m * (p.x - f.x);
    const y = (1 - m) * (f.y - h.y) + m * (p.y - f.y);
    const w = 8 / (Math.hypot(_, y) || 1);
    return [{
      x: g.x - _ * w,
      y: g.y - y * w
    }, {
      x: g.x + _ * w,
      y: g.y + y * w
    }];
  }
  if (a === "freehand" || a === "polyline" || a === "pattern" || t.tool === "anchored-vwap") {
    const h = a === "polyline" && !Gr(t.tool) ? OL(i, r, 5) : e;
    const p = h[0].x > h.at(-1).x ? [...h].reverse() : h;
    const f = p.slice(1).flatMap((_, y) => {
      const w = Xi(p[y], _, n, "segment");
      if (w) {
        return [{
          span: w,
          length: Math.hypot(w[1].x - w[0].x, w[1].y - w[0].y)
        }];
      } else {
        return [];
      }
    }).filter(_ => _.length > 0);
    let g = f.reduce((_, y) => _ + y.length, 0) * (t.textAlign === "left" ? 0 : t.textAlign === "right" ? 1 : 0.5);
    for (const _ of f) {
      if (g <= _.length) {
        const [y, w] = _.span;
        if (!t.textAlign || t.textAlign === "center") {
          const b = g / _.length;
          const S = {
            x: y.x + (w.x - y.x) * b,
            y: y.y + (w.y - y.y) * b
          };
          const M = y.x > w.x || y.x === w.x && y.y > w.y ? -1 : 1;
          const T = (w.x - y.x) / _.length * 8 * M;
          const I = (w.y - y.y) / _.length * 8 * M;
          return [{
            x: S.x - T,
            y: S.y - I
          }, {
            x: S.x + T,
            y: S.y + I
          }];
        }
        if (y.x > w.x || y.x === w.x && y.y > w.y) {
          return [w, y];
        } else {
          return [y, w];
        }
      }
      g -= _.length;
    }
  }
  let o = Math.min(...e.map(h => h.x));
  let s = Math.max(...e.map(h => h.x));
  let c = Math.min(...e.map(h => h.y));
  let d = Math.max(...e.map(h => h.y));
  if (t.tool === "circle") {
    const h = Ik(i, r);
    o = h.cx - h.radius;
    s = h.cx + h.radius;
    c = h.cy - h.radius;
    d = h.cy + h.radius;
  }
  if (s < 0 || o > n.width || d < 0 || c > n.height) {
    return null;
  }
  const u = (Math.max(0, c) + Math.min(n.height, d)) / 2;
  return [{
    x: Math.max(0, o),
    y: u
  }, {
    x: Math.min(n.width, s),
    y: u
  }];
}
function Tm(t, e, n, i) {
  const r = Ebe(t, e, n);
  if (!r || !t.text?.trim() || n.width <= 24) {
    return null;
  }
  const a = Gp(t.fontSize) ?? 12;
  const o = Ibe(t, a, n.width - 24);
  const s = i?.width ?? o.width;
  const c = i?.height ?? o.height;
  const d = t.textAlign ?? "center";
  const u = t.textVerticalAlign ?? "top";
  const [h, p] = r;
  const f = p.x - h.x;
  const m = p.y - h.y;
  const g = Math.hypot(f, m);
  const _ = g ? f / g : 1;
  const y = g ? m / g : 0;
  const w = Math.atan2(y, _) * 180 / Math.PI;
  const b = d === "left" ? 0 : d === "right" ? -s : -s / 2;
  const S = u === "middle" ? -c / 2 : u === "bottom" ? 6 : -c - 6;
  const M = Math.min(8, g / 2);
  let T = d === "left" ? M : d === "right" ? g - M : g / 2;
  const I = [b, b + s].flatMap(D => [S, S + c].map(O => ({
    x: _ * D - y * O,
    y: y * D + _ * O
  })));
  let P = 0;
  let E = g;
  for (const [D, O, U] of [["x", _, n.width], ["y", y, n.height]]) {
    if (Math.abs(O) < 1e-9) {
      continue;
    }
    const G = I.map(N => N[D]);
    const B = (4 - h[D] - Math.min(...G)) / O;
    const F = (U - 4 - h[D] - Math.max(...G)) / O;
    P = Math.max(P, Math.min(B, F));
    E = Math.min(E, Math.max(B, F));
  }
  if (P <= E) {
    T = Math.max(P, Math.min(E, T));
  }
  const R = h.x + _ * T;
  const L = h.y + y * T;
  if (L < 0 || L > n.height) {
    return null;
  } else {
    return {
      x: R,
      y: L,
      left: R + b,
      top: L + S,
      angle: w,
      fontSize: a,
      layout: o,
      anchor: d === "left" ? "start" : d === "right" ? "end" : "middle",
      vertical: u
    };
  }
}
function $be(t, e, n, i = false) {
  if (!e) {
    return "";
  }
  const {
    x: r,
    y: a,
    left: o,
    top: s,
    angle: c,
    fontSize: d,
    layout: u,
    anchor: h
  } = e;
  const p = `<text class="trading-horizontal-line-text" data-i18n-skip fill="${ic(t.textColor) ?? n}" font-size="${d}" font-weight="${t.bold ? 700 : 400}" font-style="${t.italic ? "italic" : "normal"}" text-anchor="${h}">${u.lines.map((m, g) => `<tspan x="${r}" y="${s + d + g * u.lineHeight}">${Ue(m)}</tspan>`).join("")}</text>`;
  const f = i ? `<rect class="trading-drawing-hit-target area" data-horizontal-line-edit-text="${Ue(t.id)}" role="button" tabindex="0" aria-label="${Ue(translateToLanguage("文本输入"))}" x="${o - 4}" y="${s - 2}" width="${u.width + 8}" height="${u.height + 4}"/>` : "";
  return `<g class="trading-drawing-label" transform="rotate(${c} ${r} ${a})">${p}${f}</g>`;
}
function Pbe(t, e, n, i = false) {
  const {
    x: r,
    y: a,
    left: o,
    top: s,
    angle: c,
    fontSize: d,
    layout: u
  } = e;
  const h = Math.max(4, d * 0.3);
  return `<defs><mask id="${t}" maskUnits="userSpaceOnUse" x="0" y="0" width="${n.width}" height="${n.height}" style="mask-type:luminance"><rect width="${n.width}" height="${n.height}" fill="white"/><rect${i ? " class=\"trading-drawing-add-text-mask\"" : ""} x="${o - h}" y="${s - 2}" width="${u.width + h * 2}" height="${u.height + 4}" fill="black" transform="rotate(${c} ${r} ${a})"/></mask></defs>`;
}
function Lbe(t, e, n, i, r = Hd) {
  const a = String(n || "").replace(/\s+/g, " ").trim();
  if (!a || i.width <= 0 || i.height <= 0) {
    return null;
  }
  const o = 6;
  const s = 5;
  const c = 3;
  const d = Math.min(t.x, e.x);
  const u = Math.max(t.x, e.x);
  const h = Math.min(t.y, e.y);
  const p = Math.max(t.y, e.y);
  const f = Math.max(24, i.width - o * 2 - s * 2);
  const m = Math.max(0, u - d);
  const g = Math.min(180, f, Math.max(56, m - s * 2));
  const _ = jl(a, r, g);
  const y = Math.max(1, Math.min(i.width - o * 2, _.width + s * 2));
  const w = _.height + c * 2;
  const b = Math.max(o, i.width - y - o);
  const S = Math.min(Math.max(d + 4, o), b);
  const M = h + 4;
  const T = h - w - 3;
  const I = M + w <= p - 2 || T < o ? M : T;
  const P = Math.max(o, i.height - w - o);
  const E = Math.min(Math.max(I, o), P);
  return {
    x: S,
    y: E,
    width: y,
    height: w,
    paddingX: s,
    paddingY: c,
    fontSize: r,
    layout: _
  };
}
function Rbe(t, e, n, i, r, a = Hd) {
  const o = Lbe(t, e, n, r, a);
  if (!o) {
    return "";
  }
  const s = o.x + o.paddingX;
  const c = o.y + o.paddingY + o.fontSize;
  const d = o.layout.lines.map((u, h) => `<tspan x="${s}" y="${c + h * o.layout.lineHeight}">${Ue(u)}</tspan>`).join("");
  return `<g class="trading-drawing-region-label" pointer-events="none"><rect x="${o.x}" y="${o.y}" width="${o.width}" height="${o.height}" rx="3" fill="var(--trading-market-panel)" fill-opacity="0.92" stroke="${i}" stroke-width="0.8" vector-effect="non-scaling-stroke" /><text fill="${i}" font-size="${o.fontSize}" font-weight="600">${d}</text></g>`;
}
function I5(t, e, n) {
  const i = Math.max(1, Math.min(rbe, n.width - Ba * 2));
  const r = jl(t, e, Math.max(1, i - IL * 2));
  return {
    layout: r,
    boxWidth: Math.min(i, Math.max(Math.min(86, i), r.width + IL * 2)),
    boxHeight: Math.max(34, r.height + 16)
  };
}
function Dbe(t, e, n) {
  const i = Math.max(1, Math.min(ibe, n.width - Ba * 2));
  const r = jl(t, e, i);
  return {
    layout: r,
    boxWidth: r.width,
    boxHeight: r.height
  };
}
function Ak(t, e, n) {
  return Math.min(Math.max(t, Ba), Math.max(Ba, n - e - Ba));
}
function mK(t, e, n, i) {
  const r = Ak(i?.x ?? t.x, e.boxWidth, n.width);
  const a = t.y - e.boxHeight - 10;
  const o = t.y + 10;
  const s = Ak(i?.y ?? (a >= Ba ? a : o), e.boxHeight, n.height);
  const c = r + e.boxWidth;
  const d = s + e.boxHeight;
  let u = {
    x: Math.min(Math.max(t.x, r), c),
    y: Math.min(Math.max(t.y, s), d)
  };
  if (t.x >= r && t.x <= c && t.y >= s && t.y <= d) {
    u = [{
      distance: t.x - r,
      point: {
        x: r,
        y: t.y
      }
    }, {
      distance: c - t.x,
      point: {
        x: c,
        y: t.y
      }
    }, {
      distance: t.y - s,
      point: {
        x: t.x,
        y: s
      }
    }, {
      distance: d - t.y,
      point: {
        x: t.x,
        y: d
      }
    }].sort((p, f) => p.distance - f.distance)[0].point;
  }
  return {
    ...e,
    boxLeft: r,
    boxTop: s,
    connectorPoint: u,
    textStartPoint: {
      x: r,
      y: s + e.layout.lineHeight / 2
    }
  };
}
function G1(t, e, n, i, r) {
  return mK(t, I5(e, n, i), i, r);
}
function iq(t, e, n = 0) {
  return t.x < e.x + e.width + n && t.x + t.width + n > e.x && t.y < e.y + e.height + n && t.y + t.height + n > e.y;
}
function Nbe(t, e) {
  const n = Math.max(0, Math.min(t.x + t.width, e.x + e.width) - Math.max(t.x, e.x));
  const i = Math.max(0, Math.min(t.y + t.height, e.y + e.height) - Math.max(t.y, e.y));
  return n * i;
}
function Obe(t, e, n, i = []) {
  const a = Math.max(1, Math.ceil(e.width / 8));
  const o = Math.max(1, Math.ceil(e.height / 8));
  const s = new Uint8Array(a * o);
  for (const f of n) {
    const m = Math.max(0, Math.floor((f.x - Tl) / 8));
    const g = Math.min(a - 1, Math.floor((f.x + f.width + Tl) / 8));
    const _ = Math.max(0, Math.floor((f.y - Tl) / 8));
    const y = Math.min(o - 1, Math.floor((f.y + f.height + Tl) / 8));
    for (let w = _; w <= y; w += 1) {
      for (let b = m; b <= g; b += 1) {
        s[w * a + b] = 1;
      }
    }
  }
  const c = a + 1;
  const d = new Uint32Array(c * (o + 1));
  for (let f = 1; f <= o; f += 1) {
    let m = 0;
    for (let g = 1; g <= a; g += 1) {
      m += s[(f - 1) * a + g - 1];
      d[f * c + g] = d[(f - 1) * c + g] + m;
    }
  }
  const u = f => {
    const m = Math.max(0, Math.floor(f.x / 8));
    const g = Math.min(a, Math.ceil((f.x + f.width) / 8));
    const _ = Math.max(0, Math.floor(f.y / 8));
    const y = Math.min(o, Math.ceil((f.y + f.height) / 8));
    return d[y * c + g] - d[_ * c + g] - d[y * c + m] + d[_ * c + m];
  };
  const h = [];
  const p = [];
  for (const [f, m] of t.entries()) {
    const g = Dbe(m.text, m.fontSize, e);
    const _ = Number.isFinite(m.maxLeaderDistance) ? Math.max(m$, Number(m.maxLeaderDistance)) : Number.POSITIVE_INFINITY;
    const y = Ba;
    const w = Math.max(y, e.width - g.boxWidth - Ba);
    const b = Math.min(Math.max(Ba, abe), Math.max(Ba, e.height - g.boxHeight - Ba));
    const S = Math.max(b, e.height - g.boxHeight - Ba);
    const M = [];
    const T = new Set();
    const I = (D, O) => {
      const U = {
        x: Math.min(Math.max(D, y), w),
        y: Math.min(Math.max(O, b), S)
      };
      if (Number.isFinite(_) && Math.abs(U.x - m.anchor.x) > _) {
        return;
      }
      const G = `${Math.round(U.x * 10)}:${Math.round(U.y * 10)}`;
      if (!T.has(G)) {
        T.add(G);
        M.push(U);
      }
    };
    for (const D of [m$, 56, 96, 152, 224, 320].filter(O => O <= _)) {
      I(m.anchor.x + D, m.anchor.y - g.boxHeight / 2);
      I(m.anchor.x - g.boxWidth - D, m.anchor.y - g.boxHeight / 2);
      I(m.anchor.x - g.boxWidth / 2, m.anchor.y - g.boxHeight - D);
      I(m.anchor.x - g.boxWidth / 2, m.anchor.y + D);
      I(m.anchor.x + D, m.anchor.y - g.boxHeight - D / 2);
      I(m.anchor.x + D, m.anchor.y + D / 2);
      I(m.anchor.x - g.boxWidth - D, m.anchor.y + D / 2);
    }
    if (m.avoidBoxInteriors) {
      for (const D of i) {
        I(D.x + D.width + Tl, m.anchor.y - g.boxHeight / 2);
        I(D.x - g.boxWidth - Tl, m.anchor.y - g.boxHeight / 2);
        I(m.anchor.x - g.boxWidth / 2, D.y - g.boxHeight - Tl);
        I(m.anchor.x - g.boxWidth / 2, D.y + D.height + Tl);
      }
    }
    const P = Math.max(36, Math.min(96, g.boxWidth * 0.4));
    const E = Math.max(28, Math.min(72, g.boxHeight + j7));
    for (let D = b; D <= S; D += E) {
      for (let O = y; O <= w; O += P) {
        I(O, D);
      }
      I(w, D);
    }
    I(y, S);
    I(w, S);
    const L = M.map((D, O) => {
      const U = mK(m.anchor, g, e, D);
      const G = {
        x: U.boxLeft,
        y: U.boxTop,
        width: U.boxWidth,
        height: U.boxHeight
      };
      const B = p.some(ht => iq(G, ht, j7));
      const F = u(G);
      const N = F > 0;
      const z = m.avoidBoxInteriors && i.some(ht => iq(G, ht, Tl));
      const V = p.reduce((ht, ri) => ht + Nbe(G, ri), 0);
      const K = Math.hypot(m.anchor.x - U.textStartPoint.x, m.anchor.y - U.textStartPoint.y);
      const W = U.textStartPoint.x < m.anchor.x + m$;
      const Q = Math.abs(m.anchor.y - U.textStartPoint.y);
      const oe = Math.max(14, m.fontSize * 1.8);
      const xe = Math.max(0, oe - Q) * 5000;
      return {
        geometry: U,
        rect: G,
        boxCollision: z,
        score: (B ? 1000000000 : 0) + (N ? 1000000 : 0) + V * 10000 + F * 100 + (W ? 100000 : 0) + xe + K + f * 0.001 + O * 0.000001
      };
    }).sort((D, O) => D.score - O.score).find(D => !D.boxCollision);
    if (L) {
      p.push(L.rect);
      h.push({
        id: m.id,
        geometry: L.geometry
      });
    }
  }
  return h;
}
function _$(t, e, n, i) {
  const r = I5(e, n, i);
  return {
    ...r,
    boxLeft: Ak(t.x + 9, r.boxWidth, i.width),
    boxTop: Ak(t.y - r.boxHeight / 2, r.boxHeight, i.height)
  };
}
function v$(t, e) {
  return {
    x: Math.min(Math.max(t.x / Math.max(e.width, 1), 0), 1),
    y: Math.min(Math.max(t.y / Math.max(e.height, 1), 0), 1)
  };
}
function y$(t, e) {
  return {
    x: Math.min(Math.max(t.x, 0), 1) * Math.max(e.width, 1),
    y: Math.min(Math.max(t.y, 0), 1) * Math.max(e.height, 1)
  };
}
function Ik(t, e) {
  return {
    cx: t.x,
    cy: t.y,
    radius: Math.max(Math.hypot(e.x - t.x, e.y - t.y), 1)
  };
}
function gK(t, e, n) {
  if (n) {
    return [t, e, n];
  } else {
    return [{
      x: (t.x + e.x) / 2,
      y: t.y
    }, {
      x: t.x,
      y: e.y
    }, e];
  }
}
function _K(t, e) {
  const n = e.x - t.x;
  const i = e.y - t.y;
  const r = (a, o) => ({
    x: t.x + n * a - i * o,
    y: t.y + i * a + n * o
  });
  return [t, r(0.8, -0.075), r(0.76, -0.16), e, r(0.76, 0.16), r(0.8, 0.075)];
}
function vK(t, e) {
  const n = e === "arrow-up" ? 1 : -1;
  return [[0, -11], [10.5, 1], [5, 1], [5, 11], [-5, 11], [-5, 1], [-10.5, 1]].map(([i, r]) => ({
    x: t.x + i,
    y: t.y + r * n
  }));
}
function Bbe(t, e, n, i) {
  if (t.id === "arrow-marker") {
    return {
      type: "polygon",
      points: _K(e, n)
    };
  }
  if (t.id === "arrow-up" || t.id === "arrow-down") {
    return {
      type: "polygon",
      points: vK(e, t.id)
    };
  }
  const r = Math.min(e.x, n.x);
  const a = Math.min(e.y, n.y);
  const o = Math.abs(n.x - e.x);
  const s = Math.abs(n.y - e.y);
  if (t.kind === "rectangle" || t.kind === "position" || t.kind === "range" || t.kind === "gann" && !t.id.includes("fan") && t.id !== "fib-wedge") {
    return {
      type: "rect",
      x: r,
      y: a,
      width: o,
      height: s
    };
  }
  if (t.kind === "ellipse") {
    if (t.id === "circle") {
      const d = Ik(e, n);
      return {
        type: "circle",
        cx: d.cx,
        cy: d.cy,
        radius: d.radius
      };
    }
    const c = o / 2;
    return {
      type: "ellipse",
      cx: (e.x + n.x) / 2,
      cy: (e.y + n.y) / 2,
      rx: c,
      ry: s / 2
    };
  }
  if (t.kind === "triangle") {
    return {
      type: "polygon",
      points: gK(e, n, i)
    };
  } else if (t.kind === "rotated-rectangle") {
    return {
      type: "polygon",
      points: _p(e, n, i).corners
    };
  } else if (t.kind === "channel") {
    return {
      type: "polygon",
      points: t.id === "disjoint-channel" ? Mk(e, n, i) : t.id === "flat-top-bottom" ? A5(e, n, i) : tg(e, n, t.id === "parallel-channel" ? i : undefined)
    };
  } else if (t.kind === "fib-circle" && t.id !== "fib-spiral") {
    return {
      type: "circle",
      cx: e.x,
      cy: e.y,
      radius: Math.max(Math.hypot(n.x - e.x, n.y - e.y), 1)
    };
  } else {
    return null;
  }
}
function rq(t) {
  if (t.type === "rect") {
    return `<rect class="trading-drawing-hit-target area" x="${t.x}" y="${t.y}" width="${t.width}" height="${t.height}" />`;
  } else if (t.type === "ellipse") {
    return `<ellipse class="trading-drawing-hit-target area" cx="${t.cx}" cy="${t.cy}" rx="${t.rx}" ry="${t.ry}" />`;
  } else if (t.type === "circle") {
    return `<circle class="trading-drawing-hit-target area" cx="${t.cx}" cy="${t.cy}" r="${t.radius}" />`;
  } else {
    return `<polygon class="trading-drawing-hit-target area" points="${_r(t.points)}" />`;
  }
}
function Fbe(t) {
  return {
    bubbles: true,
    cancelable: true,
    composed: true,
    altKey: t.altKey,
    buttons: t.buttons,
    clientX: t.clientX,
    clientY: t.clientY,
    ctrlKey: t.ctrlKey,
    deltaMode: t.deltaMode,
    deltaX: t.deltaX,
    deltaY: t.deltaY,
    deltaZ: t.deltaZ,
    metaKey: t.metaKey,
    screenX: t.screenX,
    screenY: t.screenY,
    shiftKey: t.shiftKey
  };
}
function qbe(t, e) {
  return t;
}
