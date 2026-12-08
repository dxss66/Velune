"use strict";
// Bundled chart rendering engine (canvas series, scales and panes).
function ct(t) {
  var e = t.width;
  var n = t.height;
  if (e < 0) {
    throw new Error("Negative width is not allowed for Size");
  }
  if (n < 0) {
    throw new Error("Negative height is not allowed for Size");
  }
  return {
    width: e,
    height: n
  };
}
function mp(t, e) {
  return t.width === e.width && t.height === e.height;
}
var yhe = function () {
  function t(e) {
    var n = this;
    this._resolutionListener = function () {
      return n._onResolutionChanged();
    };
    this._resolutionMediaQueryList = null;
    this._observers = [];
    this._window = e;
    this._installResolutionListener();
  }
  t.prototype.dispose = function () {
    this._uninstallResolutionListener();
    this._window = null;
  };
  Object.defineProperty(t.prototype, "value", {
    get: function () {
      return this._window.devicePixelRatio;
    },
    enumerable: false,
    configurable: true
  });
  t.prototype.subscribe = function (e) {
    var n = this;
    var i = {
      next: e
    };
    this._observers.push(i);
    return {
      unsubscribe: function () {
        n._observers = n._observers.filter(function (r) {
          return r !== i;
        });
      }
    };
  };
  t.prototype._installResolutionListener = function () {
    if (this._resolutionMediaQueryList !== null) {
      throw new Error("Resolution listener is already installed");
    }
    var e = this._window.devicePixelRatio;
    this._resolutionMediaQueryList = this._window.matchMedia(`all and (resolution: ${e}dppx)`);
    this._resolutionMediaQueryList.addListener(this._resolutionListener);
  };
  t.prototype._uninstallResolutionListener = function () {
    if (this._resolutionMediaQueryList !== null) {
      this._resolutionMediaQueryList.removeListener(this._resolutionListener);
      this._resolutionMediaQueryList = null;
    }
  };
  t.prototype._reinstallResolutionListener = function () {
    this._uninstallResolutionListener();
    this._installResolutionListener();
  };
  t.prototype._onResolutionChanged = function () {
    var e = this;
    this._observers.forEach(function (n) {
      return n.next(e._window.devicePixelRatio);
    });
    this._reinstallResolutionListener();
  };
  return t;
}();
function bhe(t) {
  return new yhe(t);
}
var whe = function () {
  function t(e, n, i) {
    this._canvasElement = null;
    this._bitmapSizeChangedListeners = [];
    this._suggestedBitmapSize = null;
    this._suggestedBitmapSizeChangedListeners = [];
    this._devicePixelRatioObservable = null;
    this._canvasElementResizeObserver = null;
    this._canvasElement = e;
    this._canvasElementClientSize = ct({
      width: this._canvasElement.clientWidth,
      height: this._canvasElement.clientHeight
    });
    this._transformBitmapSize = n ?? function (a) {
      return a;
    };
    this._allowResizeObserver = i?.allowResizeObserver ?? true;
    this._chooseAndInitObserver();
  }
  t.prototype.dispose = function () {
    var e;
    var n;
    if (this._canvasElement === null) {
      throw new Error("Object is disposed");
    }
    if ((e = this._canvasElementResizeObserver) !== null && e !== undefined) {
      e.disconnect();
    }
    this._canvasElementResizeObserver = null;
    if ((n = this._devicePixelRatioObservable) !== null && n !== undefined) {
      n.dispose();
    }
    this._devicePixelRatioObservable = null;
    this._suggestedBitmapSizeChangedListeners.length = 0;
    this._bitmapSizeChangedListeners.length = 0;
    this._canvasElement = null;
  };
  Object.defineProperty(t.prototype, "canvasElement", {
    get: function () {
      if (this._canvasElement === null) {
        throw new Error("Object is disposed");
      }
      return this._canvasElement;
    },
    enumerable: false,
    configurable: true
  });
  Object.defineProperty(t.prototype, "canvasElementClientSize", {
    get: function () {
      return this._canvasElementClientSize;
    },
    enumerable: false,
    configurable: true
  });
  Object.defineProperty(t.prototype, "bitmapSize", {
    get: function () {
      return ct({
        width: this.canvasElement.width,
        height: this.canvasElement.height
      });
    },
    enumerable: false,
    configurable: true
  });
  t.prototype.resizeCanvasElement = function (e) {
    this._canvasElementClientSize = ct(e);
    this.canvasElement.style.width = `${this._canvasElementClientSize.width}px`;
    this.canvasElement.style.height = `${this._canvasElementClientSize.height}px`;
    this._invalidateBitmapSize();
  };
  t.prototype.subscribeBitmapSizeChanged = function (e) {
    this._bitmapSizeChangedListeners.push(e);
  };
  t.prototype.unsubscribeBitmapSizeChanged = function (e) {
    this._bitmapSizeChangedListeners = this._bitmapSizeChangedListeners.filter(function (n) {
      return n !== e;
    });
  };
  Object.defineProperty(t.prototype, "suggestedBitmapSize", {
    get: function () {
      return this._suggestedBitmapSize;
    },
    enumerable: false,
    configurable: true
  });
  t.prototype.subscribeSuggestedBitmapSizeChanged = function (e) {
    this._suggestedBitmapSizeChangedListeners.push(e);
  };
  t.prototype.unsubscribeSuggestedBitmapSizeChanged = function (e) {
    this._suggestedBitmapSizeChangedListeners = this._suggestedBitmapSizeChangedListeners.filter(function (n) {
      return n !== e;
    });
  };
  t.prototype.applySuggestedBitmapSize = function () {
    if (this._suggestedBitmapSize !== null) {
      var e = this._suggestedBitmapSize;
      this._suggestedBitmapSize = null;
      this._resizeBitmap(e);
      this._emitSuggestedBitmapSizeChanged(e, this._suggestedBitmapSize);
    }
  };
  t.prototype._resizeBitmap = function (e) {
    var n = this.bitmapSize;
    if (!mp(n, e)) {
      this.canvasElement.width = e.width;
      this.canvasElement.height = e.height;
      this._emitBitmapSizeChanged(n, e);
    }
  };
  t.prototype._emitBitmapSizeChanged = function (e, n) {
    var i = this;
    this._bitmapSizeChangedListeners.forEach(function (r) {
      return r.call(i, e, n);
    });
  };
  t.prototype._suggestNewBitmapSize = function (e) {
    var n = this._suggestedBitmapSize;
    var i = ct(this._transformBitmapSize(e, this._canvasElementClientSize));
    var r = mp(this.bitmapSize, i) ? null : i;
    if ((n !== null || r !== null) && (n === null || r === null || !mp(n, r))) {
      this._suggestedBitmapSize = r;
      this._emitSuggestedBitmapSizeChanged(n, r);
    }
  };
  t.prototype._emitSuggestedBitmapSizeChanged = function (e, n) {
    var i = this;
    this._suggestedBitmapSizeChangedListeners.forEach(function (r) {
      return r.call(i, e, n);
    });
  };
  t.prototype._chooseAndInitObserver = function () {
    var e = this;
    if (!this._allowResizeObserver) {
      this._initDevicePixelRatioObservable();
      return;
    }
    xhe().then(function (n) {
      if (n) {
        return e._initResizeObserver();
      } else {
        return e._initDevicePixelRatioObservable();
      }
    });
  };
  t.prototype._initDevicePixelRatioObservable = function () {
    var e = this;
    if (this._canvasElement !== null) {
      var n = g9(this._canvasElement);
      if (n === null) {
        throw new Error("No window is associated with the canvas");
      }
      this._devicePixelRatioObservable = bhe(n);
      this._devicePixelRatioObservable.subscribe(function () {
        return e._invalidateBitmapSize();
      });
      this._invalidateBitmapSize();
    }
  };
  t.prototype._invalidateBitmapSize = function () {
    if (this._canvasElement !== null) {
      var i = g9(this._canvasElement);
      if (i !== null) {
        var r = this._devicePixelRatioObservable?.value ?? i.devicePixelRatio;
        var a = this._canvasElement.getClientRects();
        var o = a[0] !== undefined ? khe(a[0], r) : ct({
          width: this._canvasElementClientSize.width * r,
          height: this._canvasElementClientSize.height * r
        });
        this._suggestNewBitmapSize(o);
      }
    }
  };
  t.prototype._initResizeObserver = function () {
    var e = this;
    if (this._canvasElement !== null) {
      this._canvasElementResizeObserver = new ResizeObserver(function (n) {
        var i = n.find(function (o) {
          return o.target === e._canvasElement;
        });
        if (!!i && !!i.devicePixelContentBoxSize && !!i.devicePixelContentBoxSize[0]) {
          var r = i.devicePixelContentBoxSize[0];
          var a = ct({
            width: r.inlineSize,
            height: r.blockSize
          });
          e._suggestNewBitmapSize(a);
        }
      });
      this._canvasElementResizeObserver.observe(this._canvasElement, {
        box: "device-pixel-content-box"
      });
    }
  };
  return t;
}();
function She(t, e) {
  return new whe(t, e.transform, e.options);
}
function g9(t) {
  return t.ownerDocument.defaultView;
}
function xhe() {
  return new Promise(function (t) {
    var e = new ResizeObserver(function (n) {
      t(n.every(function (i) {
        return "devicePixelContentBoxSize" in i;
      }));
      e.disconnect();
    });
    e.observe(document.body, {
      box: "device-pixel-content-box"
    });
  }).catch(function () {
    return false;
  });
}
function khe(t, e) {
  return ct({
    width: Math.round(t.left * e + t.width * e) - Math.round(t.left * e),
    height: Math.round(t.top * e + t.height * e) - Math.round(t.top * e)
  });
}
var The = function () {
  function t(e, n, i) {
    if (n.width === 0 || n.height === 0) {
      throw new TypeError("Rendering target could only be created on a media with positive width and height");
    }
    this._mediaSize = n;
    if (i.width === 0 || i.height === 0) {
      throw new TypeError("Rendering target could only be created using a bitmap with positive integer width and height");
    }
    this._bitmapSize = i;
    this._context = e;
  }
  t.prototype.useMediaCoordinateSpace = function (e) {
    try {
      this._context.save();
      this._context.setTransform(1, 0, 0, 1, 0, 0);
      this._context.scale(this._horizontalPixelRatio, this._verticalPixelRatio);
      return e({
        context: this._context,
        mediaSize: this._mediaSize
      });
    } finally {
      this._context.restore();
    }
  };
  t.prototype.useBitmapCoordinateSpace = function (e) {
    try {
      this._context.save();
      this._context.setTransform(1, 0, 0, 1, 0, 0);
      return e({
        context: this._context,
        mediaSize: this._mediaSize,
        bitmapSize: this._bitmapSize,
        horizontalPixelRatio: this._horizontalPixelRatio,
        verticalPixelRatio: this._verticalPixelRatio
      });
    } finally {
      this._context.restore();
    }
  };
  Object.defineProperty(t.prototype, "_horizontalPixelRatio", {
    get: function () {
      return this._bitmapSize.width / this._mediaSize.width;
    },
    enumerable: false,
    configurable: true
  });
  Object.defineProperty(t.prototype, "_verticalPixelRatio", {
    get: function () {
      return this._bitmapSize.height / this._mediaSize.height;
    },
    enumerable: false,
    configurable: true
  });
  return t;
}();
function Up(t, e) {
  var n = t.canvasElementClientSize;
  if (n.width === 0 || n.height === 0) {
    return null;
  }
  var i = t.bitmapSize;
  if (i.width === 0 || i.height === 0) {
    return null;
  }
  var r = t.canvasElement.getContext("2d", e);
  if (r === null) {
    return null;
  } else {
    return new The(r, n, i);
  }
}
const Che = {
  color: "#2196f3"
};
const PG = {
  title: "",
  visible: true,
  lastValueVisible: true,
  priceLineVisible: true,
  priceLineSource: 0,
  priceLineWidth: 1,
  priceLineColor: "",
  priceLineStyle: 2,
  baseLineVisible: true,
  baseLineWidth: 1,
  baseLineColor: "#B2B5BE",
  baseLineStyle: 0,
  priceFormat: {
    type: "price",
    precision: 2,
    minMove: 0.01
  }
};
var oa;
(function (t) {
  t[t.Solid = 0] = "Solid";
  t[t.Dotted = 1] = "Dotted";
  t[t.Dashed = 2] = "Dashed";
  t[t.LargeDashed = 3] = "LargeDashed";
  t[t.SparseDotted = 4] = "SparseDotted";
})(oa ||= {});
function ku(t, e) {
  const i = {
    0: [],
    1: [t.lineWidth, t.lineWidth],
    2: [t.lineWidth * 2, t.lineWidth * 2],
    3: [t.lineWidth * 6, t.lineWidth * 6],
    4: [t.lineWidth, t.lineWidth * 4]
  }[e];
  t.setLineDash(i);
}
function LG(t, e, n, i) {
  t.beginPath();
  const r = t.lineWidth % 2 ? 0.5 : 0;
  t.moveTo(n, e + r);
  t.lineTo(i, e + r);
  t.stroke();
}
function Mhe(t, e, n, i) {
  t.beginPath();
  const r = t.lineWidth % 2 ? 0.5 : 0;
  t.moveTo(e + r, n);
  t.lineTo(e + r, i);
  t.stroke();
}
function Ahe(t, e) {
  t.save();
  if (t.lineWidth % 2) {
    t.translate(0.5, 0.5);
  }
  e();
  t.restore();
}
function qt(t, e) {
  if (!t) {
    throw new Error("Assertion failed" + (e ? ": " + e : ""));
  }
}
function Ir(t) {
  if (t === undefined) {
    throw new Error("Value is undefined");
  }
  return t;
}
function X(t) {
  if (t === null) {
    throw new Error("Value is null");
  }
  return t;
}
function zd(t) {
  return X(Ir(t));
}
class hn {
  constructor() {
    this._private__listeners = [];
  }
  _internal_subscribe(e, n, i) {
    const r = {
      _internal_callback: e,
      _internal_linkedObject: n,
      _internal_singleshot: i === true
    };
    this._private__listeners.push(r);
  }
  _internal_unsubscribe(e) {
    const n = this._private__listeners.findIndex(i => e === i._internal_callback);
    if (n > -1) {
      this._private__listeners.splice(n, 1);
    }
  }
  _internal_unsubscribeAll(e) {
    this._private__listeners = this._private__listeners.filter(n => n._internal_linkedObject !== e);
  }
  _internal_fire(e, n, i) {
    const r = [...this._private__listeners];
    this._private__listeners = this._private__listeners.filter(a => !a._internal_singleshot);
    r.forEach(a => a._internal_callback(e, n, i));
  }
  _internal_hasListeners() {
    return this._private__listeners.length > 0;
  }
  _internal_destroy() {
    this._private__listeners = [];
  }
}
function sa(t, ...e) {
  for (const n of e) {
    for (const i in n) {
      if (n[i] !== undefined && !!Object.prototype.hasOwnProperty.call(n, i) && !["__proto__", "constructor", "prototype"].includes(i)) {
        if (typeof n[i] != "object" || t[i] === undefined || Array.isArray(n[i])) {
          t[i] = n[i];
        } else {
          sa(t[i], n[i]);
        }
      }
    }
  }
  return t;
}
function zp(t) {
  return typeof t == "number" && isFinite(t);
}
function w0(t) {
  return typeof t == "number" && t % 1 === 0;
}
function Jw(t) {
  return typeof t == "string";
}
function P1(t) {
  return typeof t == "boolean";
}
function ec(t) {
  const e = t;
  if (!e || typeof e != "object") {
    return e;
  }
  let n;
  if (Array.isArray(e)) {
    n = [];
  } else {
    n = {};
  }
  let i;
  let r;
  for (i in e) {
    if (e.hasOwnProperty(i)) {
      r = e[i];
      if (r && typeof r == "object") {
        n[i] = ec(r);
      } else {
        n[i] = r;
      }
    }
  }
  return n;
}
function v9(t) {
  return t !== null;
}
function S0(t) {
  if (t === null) {
    return undefined;
  } else {
    return t;
  }
}
const RG = "-apple-system, BlinkMacSystemFont, 'Trebuchet MS', Roboto, Ubuntu, sans-serif";
function x0(t, e, n) {
  if (n !== undefined) {
    n = `${n} `;
  } else {
    n = "";
  }
  if (e === undefined) {
    e = RG;
  }
  return `${n}${t}px ${e}`;
}
class Ihe {
  constructor(e) {
    this._private__rendererOptions = {
      _internal_borderSize: 1,
      _internal_tickLength: 5,
      _internal_fontSize: NaN,
      _internal_font: "",
      _internal_fontFamily: "",
      _internal_color: "",
      _internal_paneBackgroundColor: "",
      _internal_paddingBottom: 0,
      _internal_paddingInner: 0,
      _internal_paddingOuter: 0,
      _internal_paddingTop: 0,
      _internal_baselineOffset: 0
    };
    this._private__chartModel = e;
  }
  _internal_options() {
    const e = this._private__rendererOptions;
    const n = this._private__fontSize();
    const i = this._private__fontFamily();
    if (e._internal_fontSize !== n || e._internal_fontFamily !== i) {
      e._internal_fontSize = n;
      e._internal_fontFamily = i;
      e._internal_font = x0(n, i);
      e._internal_paddingTop = 2.5 / 12 * n;
      e._internal_paddingBottom = e._internal_paddingTop;
      e._internal_paddingInner = n / 12 * e._internal_tickLength;
      e._internal_paddingOuter = n / 12 * e._internal_tickLength;
      e._internal_baselineOffset = 0;
    }
    e._internal_color = this._private__textColor();
    e._internal_paneBackgroundColor = this._private__paneBackgroundColor();
    return this._private__rendererOptions;
  }
  _private__textColor() {
    return this._private__chartModel._internal_options().layout.textColor;
  }
  _private__paneBackgroundColor() {
    return this._private__chartModel._internal_backgroundTopColor();
  }
  _private__fontSize() {
    return this._private__chartModel._internal_options().layout.fontSize;
  }
  _private__fontFamily() {
    return this._private__chartModel._internal_options().layout.fontFamily;
  }
}
function NE(t) {
  if (t < 0) {
    return 0;
  } else if (t > 255) {
    return 255;
  } else {
    return Math.round(t) || 0;
  }
}
function Ehe(t) {
  if (t <= 0 || t > 1) {
    return Math.min(Math.max(t, 0), 1);
  } else {
    return Math.round(t * 10000) / 10000;
  }
}
function y9(t) {
  return t[0] * 0.199 + t[1] * 0.687 + t[2] * 0.114;
}
function $he(t) {
  const e = document.createElement("div");
  e.style.display = "none";
  document.body.appendChild(e);
  e.style.color = t;
  const n = window.getComputedStyle(e).color;
  document.body.removeChild(e);
  return n;
}
class Phe {
  constructor(e, n) {
    this._private__rgbaCache = new Map();
    this._private__customParsers = e;
    if (n) {
      this._private__rgbaCache = n;
    }
  }
  _internal_applyAlpha(e, n) {
    if (e === "transparent") {
      return e;
    }
    const i = this._private__parseColor(e);
    const r = i[3];
    return `rgba(${i[0]}, ${i[1]}, ${i[2]}, ${n * r})`;
  }
  _internal_generateContrastColors(e) {
    const n = this._private__parseColor(e);
    return {
      _internal_background: `rgb(${n[0]}, ${n[1]}, ${n[2]})`,
      _internal_foreground: y9(n) > 160 ? "black" : "white"
    };
  }
  _internal_colorStringToGrayscale(e) {
    return y9(this._private__parseColor(e));
  }
  _internal_gradientColorAtPercent(e, n, i) {
    const [r, a, o, s] = this._private__parseColor(e);
    const [c, d, u, h] = this._private__parseColor(n);
    const p = [NE(r + i * (c - r)), NE(a + i * (d - a)), NE(o + i * (u - o)), Ehe(s + i * (h - s))];
    return `rgba(${p[0]}, ${p[1]}, ${p[2]}, ${p[3]})`;
  }
  _private__parseColor(e) {
    const n = this._private__rgbaCache.get(e);
    if (n) {
      return n;
    }
    const r = $he(e).match(/^rgba?\s*\((\d+),\s*(\d+),\s*(\d+)(?:,\s*(\d*\.?\d+))?\)$/);
    if (!r) {
      if (this._private__customParsers.length) {
        for (const o of this._private__customParsers) {
          const s = o(e);
          if (s) {
            this._private__rgbaCache.set(e, s);
            return s;
          }
        }
      }
      throw new Error(`Failed to parse color: ${e}`);
    }
    const a = [parseInt(r[1], 10), parseInt(r[2], 10), parseInt(r[3], 10), r[4] ? parseFloat(r[4]) : 1];
    this._private__rgbaCache.set(e, a);
    return a;
  }
}
class DG {
  constructor() {
    this._private__renderers = [];
  }
  _internal_setRenderers(e) {
    this._private__renderers = e;
  }
  _internal_draw(e, n, i) {
    this._private__renderers.forEach(r => {
      r._internal_draw(e, n, i);
    });
  }
}
class gl {
  _internal_draw(e, n, i) {
    e.useBitmapCoordinateSpace(r => this._internal__drawImpl(r, n, i));
  }
}
class Lhe extends gl {
  constructor() {
    super(...arguments);
    this._internal__data = null;
  }
  _internal_setData(e) {
    this._internal__data = e;
  }
  _internal__drawImpl({
    context: e,
    horizontalPixelRatio: n,
    verticalPixelRatio: i
  }) {
    if (this._internal__data === null || this._internal__data._internal_visibleRange === null) {
      return;
    }
    const r = this._internal__data._internal_visibleRange;
    const a = this._internal__data;
    const s = Math.max(1, Math.floor(n)) % 2 / 2;
    const c = d => {
      e.beginPath();
      for (let u = r.to - 1; u >= r.from; --u) {
        const h = a._internal_items[u];
        const p = Math.round(h._internal_x * n) + s;
        const f = h._internal_y * i;
        const m = d * i + s;
        e.moveTo(p, f);
        e.arc(p, f, m, 0, Math.PI * 2);
      }
      e.fill();
    };
    if (a._internal_lineWidth > 0) {
      e.fillStyle = a._internal_backColor;
      c(a._internal_radius + a._internal_lineWidth);
    }
    e.fillStyle = a._internal_lineColor;
    c(a._internal_radius);
  }
}
function Rhe() {
  return {
    _internal_items: [{
      _internal_x: 0,
      _internal_y: 0,
      _internal_time: 0,
      _internal_price: 0
    }],
    _internal_lineColor: "",
    _internal_backColor: "",
    _internal_radius: 0,
    _internal_lineWidth: 0,
    _internal_visibleRange: null
  };
}
const Dhe = {
  from: 0,
  to: 1
};
class Nhe {
  constructor(e, n, i) {
    this._private__compositeRenderer = new DG();
    this._private__markersRenderers = [];
    this._private__markersData = [];
    this._private__invalidated = true;
    this._private__chartModel = e;
    this._private__crosshair = n;
    this._private__pane = i;
    this._private__compositeRenderer._internal_setRenderers(this._private__markersRenderers);
  }
  _internal_update(e) {
    this._private__createMarkerRenderersIfNeeded();
    this._private__invalidated = true;
  }
  _internal_renderer() {
    if (this._private__invalidated) {
      this._private__updateImpl();
      this._private__invalidated = false;
    }
    return this._private__compositeRenderer;
  }
  _private__createMarkerRenderersIfNeeded() {
    const e = this._private__pane._internal_orderedSources();
    if (e.length !== this._private__markersRenderers.length) {
      this._private__markersData = e.map(Rhe);
      this._private__markersRenderers = this._private__markersData.map(n => {
        const i = new Lhe();
        i._internal_setData(n);
        return i;
      });
      this._private__compositeRenderer._internal_setRenderers(this._private__markersRenderers);
    }
  }
  _private__updateImpl() {
    const e = this._private__crosshair._internal_options().mode === 2 || !this._private__crosshair._internal_visible();
    const n = this._private__pane._internal_orderedSeries();
    const i = this._private__crosshair._internal_appliedIndex();
    const r = this._private__chartModel._internal_timeScale();
    this._private__createMarkerRenderersIfNeeded();
    n.forEach((a, o) => {
      const s = this._private__markersData[o];
      const c = a._internal_markerDataAtIndex(i);
      const d = a._internal_firstValue();
      if (e || c === null || !a._internal_visible() || d === null) {
        s._internal_visibleRange = null;
        return;
      }
      s._internal_lineColor = c._internal_backgroundColor;
      s._internal_radius = c._internal_radius;
      s._internal_lineWidth = c._internal_borderWidth;
      s._internal_items[0]._internal_price = c._internal_price;
      s._internal_items[0]._internal_y = a._internal_priceScale()._internal_priceToCoordinate(c._internal_price, d._internal_value);
      s._internal_backColor = c._internal_borderColor ?? this._private__chartModel._internal_backgroundColorAtYPercentFromTop(s._internal_items[0]._internal_y / a._internal_priceScale()._internal_height());
      s._internal_items[0]._internal_time = i;
      s._internal_items[0]._internal_x = r._internal_indexToCoordinate(i);
      s._internal_visibleRange = Dhe;
    });
  }
}
class Ohe extends gl {
  constructor(e) {
    super();
    this._private__data = e;
  }
  _internal__drawImpl({
    context: e,
    bitmapSize: n,
    horizontalPixelRatio: i,
    verticalPixelRatio: r
  }) {
    if (this._private__data === null) {
      return;
    }
    const a = this._private__data._internal_vertLine._internal_visible;
    const o = this._private__data._internal_horzLine._internal_visible;
    if (!a && !o) {
      return;
    }
    const s = Math.round(this._private__data._internal_x * i);
    const c = Math.round(this._private__data._internal_y * r);
    e.lineCap = "butt";
    if (a && s >= 0) {
      e.lineWidth = Math.floor(this._private__data._internal_vertLine._internal_lineWidth * i);
      e.strokeStyle = this._private__data._internal_vertLine._internal_color;
      e.fillStyle = this._private__data._internal_vertLine._internal_color;
      ku(e, this._private__data._internal_vertLine._internal_lineStyle);
      Mhe(e, s, 0, n.height);
    }
    if (o && c >= 0) {
      e.lineWidth = Math.floor(this._private__data._internal_horzLine._internal_lineWidth * r);
      e.strokeStyle = this._private__data._internal_horzLine._internal_color;
      e.fillStyle = this._private__data._internal_horzLine._internal_color;
      ku(e, this._private__data._internal_horzLine._internal_lineStyle);
      LG(e, c, 0, n.width);
    }
  }
}
class Bhe {
  constructor(e, n) {
    this._private__invalidated = true;
    this._private__rendererData = {
      _internal_vertLine: {
        _internal_lineWidth: 1,
        _internal_lineStyle: 0,
        _internal_color: "",
        _internal_visible: false
      },
      _internal_horzLine: {
        _internal_lineWidth: 1,
        _internal_lineStyle: 0,
        _internal_color: "",
        _internal_visible: false
      },
      _internal_x: 0,
      _internal_y: 0
    };
    this._private__renderer = new Ohe(this._private__rendererData);
    this._private__source = e;
    this._private__pane = n;
  }
  _internal_update() {
    this._private__invalidated = true;
  }
  _internal_renderer(e) {
    if (this._private__invalidated) {
      this._private__updateImpl();
      this._private__invalidated = false;
    }
    return this._private__renderer;
  }
  _private__updateImpl() {
    const e = this._private__source._internal_visible();
    const n = this._private__pane._internal_model()._internal_options().crosshair;
    const i = this._private__rendererData;
    if (n.mode === 2) {
      i._internal_horzLine._internal_visible = false;
      i._internal_vertLine._internal_visible = false;
      return;
    }
    i._internal_horzLine._internal_visible = e && this._private__source._internal_horzLineVisible(this._private__pane);
    i._internal_vertLine._internal_visible = e && this._private__source._internal_vertLineVisible();
    i._internal_horzLine._internal_lineWidth = n.horzLine.width;
    i._internal_horzLine._internal_lineStyle = n.horzLine.style;
    i._internal_horzLine._internal_color = n.horzLine.color;
    i._internal_vertLine._internal_lineWidth = n.vertLine.width;
    i._internal_vertLine._internal_lineStyle = n.vertLine.style;
    i._internal_vertLine._internal_color = n.vertLine.color;
    i._internal_x = this._private__source._internal_appliedX();
    i._internal_y = this._private__source._internal_appliedY();
  }
}
function Fhe(t, e, n, i, r, a) {
  t.fillRect(e + a, n, i - a * 2, a);
  t.fillRect(e + a, n + r - a, i - a * 2, a);
  t.fillRect(e, n, a, r);
  t.fillRect(e + i - a, n, a, r);
}
function nM(t, e, n, i, r, a) {
  t.save();
  t.globalCompositeOperation = "copy";
  t.fillStyle = a;
  t.fillRect(e, n, i, r);
  t.restore();
}
function qhe(t, e) {
  return t.map(n => n === 0 ? n : n + e);
}
function b9(t, e, n, i, r, a) {
  t.beginPath();
  if (t.roundRect) {
    t.roundRect(e, n, i, r, a);
    return;
  }
  t.lineTo(e + i - a[1], n);
  if (a[1] !== 0) {
    t.arcTo(e + i, n, e + i, n + a[1], a[1]);
  }
  t.lineTo(e + i, n + r - a[2]);
  if (a[2] !== 0) {
    t.arcTo(e + i, n + r, e + i - a[2], n + r, a[2]);
  }
  t.lineTo(e + a[3], n + r);
  if (a[3] !== 0) {
    t.arcTo(e, n + r, e, n + r - a[3], a[3]);
  }
  t.lineTo(e, n + a[0]);
  if (a[0] !== 0) {
    t.arcTo(e, n, e + a[0], n, a[0]);
  }
}
function w9(t, e, n, i, r, a, o = 0, s = [0, 0, 0, 0], c = "") {
  t.save();
  if (!o || !c || c === a) {
    b9(t, e, n, i, r, s);
    t.fillStyle = a;
    t.fill();
    t.restore();
    return;
  }
  const d = o / 2;
  const u = qhe(s, -d);
  b9(t, e + d, n + d, i - o, r - o, u);
  if (a !== "transparent") {
    t.fillStyle = a;
    t.fill();
  }
  if (c !== "transparent") {
    t.lineWidth = o;
    t.strokeStyle = c;
    t.closePath();
    t.stroke();
  }
  t.restore();
}
function NG(t, e, n, i, r, a, o) {
  t.save();
  t.globalCompositeOperation = "copy";
  const s = t.createLinearGradient(0, 0, 0, r);
  s.addColorStop(0, a);
  s.addColorStop(1, o);
  t.fillStyle = s;
  t.fillRect(e, n, i, r);
  t.restore();
}
class S9 {
  constructor(e, n) {
    this._internal_setData(e, n);
  }
  _internal_setData(e, n) {
    this._private__data = e;
    this._private__commonData = n;
  }
  _internal_height(e, n) {
    if (this._private__data._internal_visible) {
      return e._internal_fontSize + e._internal_paddingTop + e._internal_paddingBottom;
    } else {
      return 0;
    }
  }
  _internal_draw(e, n, i, r) {
    if (!this._private__data._internal_visible || this._private__data._internal_text.length === 0) {
      return;
    }
    const a = this._private__data._internal_color;
    const o = this._private__commonData._internal_background;
    const s = e.useBitmapCoordinateSpace(c => {
      const d = c.context;
      d.font = n._internal_font;
      const u = this._private__calculateGeometry(c, n, i, r);
      const h = u._internal_bitmap;
      if (u._internal_alignRight) {
        w9(d, h._internal_xOutside, h._internal_yTop, h._internal_totalWidth, h._internal_totalHeight, o, h._internal_horzBorder, [h._internal_radius, 0, 0, h._internal_radius], o);
      } else {
        w9(d, h._internal_xInside, h._internal_yTop, h._internal_totalWidth, h._internal_totalHeight, o, h._internal_horzBorder, [0, h._internal_radius, h._internal_radius, 0], o);
      }
      if (this._private__data._internal_tickVisible) {
        d.fillStyle = a;
        d.fillRect(h._internal_xInside, h._internal_yMid, h._internal_xTick - h._internal_xInside, h._internal_tickHeight);
      }
      if (this._private__data._internal_borderVisible) {
        d.fillStyle = n._internal_paneBackgroundColor;
        d.fillRect(u._internal_alignRight ? h._internal_right - h._internal_horzBorder : 0, h._internal_yTop, h._internal_horzBorder, h._internal_yBottom - h._internal_yTop);
      }
      return u;
    });
    e.useMediaCoordinateSpace(({
      context: c
    }) => {
      const d = s._internal_media;
      c.font = n._internal_font;
      c.textAlign = s._internal_alignRight ? "right" : "left";
      c.textBaseline = "middle";
      c.fillStyle = a;
      c.fillText(this._private__data._internal_text, d._internal_xText, (d._internal_yTop + d._internal_yBottom) / 2 + d._internal_textMidCorrection);
    });
  }
  _private__calculateGeometry(e, n, i, r) {
    const {
      context: a,
      bitmapSize: o,
      mediaSize: s,
      horizontalPixelRatio: c,
      verticalPixelRatio: d
    } = e;
    const u = this._private__data._internal_tickVisible || !this._private__data._internal_moveTextToInvisibleTick ? n._internal_tickLength : 0;
    const h = this._private__data._internal_separatorVisible ? n._internal_borderSize : 0;
    const p = n._internal_paddingTop + this._private__commonData._internal_additionalPaddingTop;
    const f = n._internal_paddingBottom + this._private__commonData._internal_additionalPaddingBottom;
    const m = n._internal_paddingInner;
    const g = n._internal_paddingOuter;
    const _ = this._private__data._internal_text;
    const y = n._internal_fontSize;
    const w = i._internal_yMidCorrection(a, _);
    const b = Math.ceil(i._internal_measureText(a, _));
    const S = y + p + f;
    const M = n._internal_borderSize + m + g + b + u;
    const T = Math.max(1, Math.floor(d));
    let I = Math.round(S * d);
    if (I % 2 !== T % 2) {
      I += 1;
    }
    const P = h > 0 ? Math.max(1, Math.floor(h * c)) : 0;
    const E = Math.round(M * c);
    const R = Math.round(u * c);
    const L = this._private__commonData._internal_fixedCoordinate ?? this._private__commonData._internal_renderCoordinate ?? this._private__commonData._internal_coordinate;
    const D = Math.round(L * d) - Math.floor(d * 0.5);
    const O = Math.floor(D + T / 2 - I / 2);
    const U = O + I;
    const G = r === "right";
    const B = G ? s.width - h : h;
    const F = G ? o.width - P : P;
    let N;
    let z;
    let V;
    if (G) {
      N = F - E;
      z = F - R;
      V = B - u - m - h;
    } else {
      N = F + E;
      z = F + R;
      V = B + u + m;
    }
    return {
      _internal_alignRight: G,
      _internal_bitmap: {
        _internal_yTop: O,
        _internal_yMid: D,
        _internal_yBottom: U,
        _internal_totalWidth: E,
        _internal_totalHeight: I,
        _internal_radius: c * 2,
        _internal_horzBorder: P,
        _internal_xOutside: N,
        _internal_xInside: F,
        _internal_xTick: z,
        _internal_tickHeight: T,
        _internal_right: o.width
      },
      _internal_media: {
        _internal_yTop: O / d,
        _internal_yBottom: U / d,
        _internal_xText: V,
        _internal_textMidCorrection: w
      }
    };
  }
}
class iM {
  constructor(e) {
    this._private__commonRendererData = {
      _internal_coordinate: 0,
      _internal_background: "#000",
      _internal_additionalPaddingBottom: 0,
      _internal_additionalPaddingTop: 0
    };
    this._private__axisRendererData = {
      _internal_text: "",
      _internal_visible: false,
      _internal_tickVisible: true,
      _internal_moveTextToInvisibleTick: false,
      _internal_borderColor: "",
      _internal_color: "#FFF",
      _internal_borderVisible: false,
      _internal_separatorVisible: false
    };
    this._private__paneRendererData = {
      _internal_text: "",
      _internal_visible: false,
      _internal_tickVisible: false,
      _internal_moveTextToInvisibleTick: true,
      _internal_borderColor: "",
      _internal_color: "#FFF",
      _internal_borderVisible: true,
      _internal_separatorVisible: true
    };
    this._private__invalidated = true;
    this._private__axisRenderer = new (e || S9)(this._private__axisRendererData, this._private__commonRendererData);
    this._private__paneRenderer = new (e || S9)(this._private__paneRendererData, this._private__commonRendererData);
  }
  _internal_text() {
    this._private__updateRendererDataIfNeeded();
    return this._private__axisRendererData._internal_text;
  }
  _internal_coordinate() {
    this._private__updateRendererDataIfNeeded();
    return this._private__commonRendererData._internal_coordinate;
  }
  _internal_update() {
    this._private__invalidated = true;
  }
  _internal_height(e, n = false) {
    return Math.max(this._private__axisRenderer._internal_height(e, n), this._private__paneRenderer._internal_height(e, n));
  }
  _internal_getFixedCoordinate() {
    return this._private__commonRendererData._internal_fixedCoordinate ?? null;
  }
  _internal_getRenderCoordinate() {
    return this._private__commonRendererData._internal_fixedCoordinate ?? this._private__commonRendererData._internal_renderCoordinate ?? this._internal_coordinate();
  }
  _internal_setRenderCoordinate(e) {
    this._private__commonRendererData._internal_renderCoordinate = e ?? undefined;
  }
  _internal_isVisible() {
    this._private__updateRendererDataIfNeeded();
    return this._private__axisRendererData._internal_visible || this._private__paneRendererData._internal_visible;
  }
  _internal_isAxisLabelVisible() {
    this._private__updateRendererDataIfNeeded();
    return this._private__axisRendererData._internal_visible;
  }
  _internal_renderer(e) {
    this._private__updateRendererDataIfNeeded();
    this._private__axisRendererData._internal_tickVisible = this._private__axisRendererData._internal_tickVisible && e._internal_options().ticksVisible;
    this._private__paneRendererData._internal_tickVisible = this._private__paneRendererData._internal_tickVisible && e._internal_options().ticksVisible;
    this._private__axisRenderer._internal_setData(this._private__axisRendererData, this._private__commonRendererData);
    this._private__paneRenderer._internal_setData(this._private__paneRendererData, this._private__commonRendererData);
    return this._private__axisRenderer;
  }
  _internal_paneRenderer() {
    this._private__updateRendererDataIfNeeded();
    this._private__axisRenderer._internal_setData(this._private__axisRendererData, this._private__commonRendererData);
    this._private__paneRenderer._internal_setData(this._private__paneRendererData, this._private__commonRendererData);
    return this._private__paneRenderer;
  }
  _private__updateRendererDataIfNeeded() {
    if (this._private__invalidated) {
      this._private__axisRendererData._internal_tickVisible = true;
      this._private__paneRendererData._internal_tickVisible = false;
      this._internal__updateRendererData(this._private__axisRendererData, this._private__paneRendererData, this._private__commonRendererData);
    }
  }
}
class Uhe extends iM {
  constructor(e, n, i) {
    super();
    this._private__source = e;
    this._private__priceScale = n;
    this._private__valueProvider = i;
  }
  _internal__updateRendererData(e, n, i) {
    e._internal_visible = false;
    if (this._private__source._internal_options().mode === 2) {
      return;
    }
    const r = this._private__source._internal_options().horzLine;
    if (!r.labelVisible) {
      return;
    }
    const a = this._private__priceScale._internal_firstValue();
    if (!this._private__source._internal_visible() || this._private__priceScale._internal_isEmpty() || a === null) {
      return;
    }
    const o = this._private__priceScale._internal_colorParser()._internal_generateContrastColors(r.labelBackgroundColor);
    i._internal_background = o._internal_background;
    e._internal_color = o._internal_foreground;
    const s = 2 / 12 * this._private__priceScale._internal_fontSize();
    i._internal_additionalPaddingTop = s;
    i._internal_additionalPaddingBottom = s;
    const c = this._private__valueProvider(this._private__priceScale);
    i._internal_coordinate = c._internal_coordinate;
    e._internal_text = this._private__priceScale._internal_formatPrice(c._internal_price, a);
    e._internal_visible = true;
  }
}
const zhe = /[1-9]/g;
const Hhe = 2;
class OG {
  constructor() {
    this._private__data = null;
  }
  _internal_setData(e) {
    this._private__data = e;
  }
  _internal_draw(e, n) {
    if (this._private__data === null || this._private__data._internal_visible === false || this._private__data._internal_text.length === 0) {
      return;
    }
    const i = e.useMediaCoordinateSpace(({
      context: f
    }) => {
      f.font = n._internal_font;
      return Math.round(n._internal_widthCache._internal_measureText(f, X(this._private__data)._internal_text, zhe));
    });
    if (i <= 0) {
      return;
    }
    const r = n._internal_paddingHorizontal;
    const a = i + r * 2;
    const o = a / 2;
    const s = this._private__data._internal_width;
    let c = this._private__data._internal_coordinate;
    let d = Math.floor(c - o) + 0.5;
    if (d < 0) {
      c = c + Math.abs(0 - d);
      d = Math.floor(c - o) + 0.5;
    } else if (d + a > s) {
      c = c - Math.abs(s - (d + a));
      d = Math.floor(c - o) + 0.5;
    }
    const u = d + a;
    const h = 0;
    const p = Math.ceil(h + n._internal_borderSize + n._internal_tickLength + n._internal_paddingTop + n._internal_fontSize + n._internal_paddingBottom);
    e.useBitmapCoordinateSpace(({
      context: f,
      horizontalPixelRatio: m,
      verticalPixelRatio: g
    }) => {
      const _ = X(this._private__data);
      f.fillStyle = _._internal_background;
      const y = Math.round(d * m);
      const w = Math.round(h * g);
      const b = Math.round(u * m);
      const S = Math.round(p * g);
      const M = Math.round(Hhe * m);
      f.beginPath();
      f.moveTo(y, w);
      f.lineTo(y, S - M);
      f.arcTo(y, S, y + M, S, M);
      f.lineTo(b - M, S);
      f.arcTo(b, S, b, S - M, M);
      f.lineTo(b, w);
      f.fill();
      if (_._internal_tickVisible) {
        const T = Math.round(_._internal_coordinate * m);
        const I = w;
        const P = Math.round((I + n._internal_tickLength) * g);
        f.fillStyle = _._internal_color;
        const E = Math.max(1, Math.floor(m));
        const R = Math.floor(m * 0.5);
        f.fillRect(T - R, I, E, P - I);
      }
    });
    e.useMediaCoordinateSpace(({
      context: f
    }) => {
      const m = X(this._private__data);
      const g = h + n._internal_borderSize + n._internal_tickLength + n._internal_paddingTop + n._internal_fontSize / 2;
      f.font = n._internal_font;
      f.textAlign = "left";
      f.textBaseline = "middle";
      f.fillStyle = m._internal_color;
      const _ = n._internal_widthCache._internal_yMidCorrection(f, "Apr0");
      f.translate(d + r, g + _);
      f.fillText(m._internal_text, 0, 0);
    });
  }
}
class Whe {
  constructor(e, n, i) {
    this._private__invalidated = true;
    this._private__renderer = new OG();
    this._private__rendererData = {
      _internal_visible: false,
      _internal_background: "#4c525e",
      _internal_color: "white",
      _internal_text: "",
      _internal_width: 0,
      _internal_coordinate: NaN,
      _internal_tickVisible: true
    };
    this._private__crosshair = e;
    this._private__model = n;
    this._private__valueProvider = i;
  }
  _internal_update() {
    this._private__invalidated = true;
  }
  _internal_renderer() {
    if (this._private__invalidated) {
      this._private__updateImpl();
      this._private__invalidated = false;
    }
    this._private__renderer._internal_setData(this._private__rendererData);
    return this._private__renderer;
  }
  _private__updateImpl() {
    const e = this._private__rendererData;
    e._internal_visible = false;
    if (this._private__crosshair._internal_options().mode === 2) {
      return;
    }
    const n = this._private__crosshair._internal_options().vertLine;
    if (!n.labelVisible) {
      return;
    }
    const i = this._private__model._internal_timeScale();
    if (i._internal_isEmpty()) {
      return;
    }
    e._internal_width = i._internal_width();
    const r = this._private__valueProvider();
    if (r === null) {
      return;
    }
    e._internal_coordinate = r._internal_coordinate;
    const a = i._internal_indexToTimeScalePoint(this._private__crosshair._internal_appliedIndex());
    e._internal_text = i._internal_formatDateTime(X(a));
    e._internal_visible = true;
    const o = this._private__model._internal_colorParser()._internal_generateContrastColors(n.labelBackgroundColor);
    e._internal_background = o._internal_background;
    e._internal_color = o._internal_foreground;
    e._internal_tickVisible = i._internal_options().ticksVisible;
  }
}
class BG {
  constructor() {
    this._internal__priceScale = null;
    this._private__zorder = 0;
  }
  _internal_zorder() {
    return this._private__zorder;
  }
  _internal_setZorder(e) {
    this._private__zorder = e;
  }
  _internal_priceScale() {
    return this._internal__priceScale;
  }
  _internal_setPriceScale(e) {
    this._internal__priceScale = e;
  }
  _internal_labelPaneViews(e) {
    return [];
  }
  _internal_timeAxisViews() {
    return [];
  }
  _internal_visible() {
    return true;
  }
}
var dk;
(function (t) {
  t[t.Normal = 0] = "Normal";
  t[t.Magnet = 1] = "Magnet";
  t[t.Hidden = 2] = "Hidden";
  t[t.MagnetOHLC = 3] = "MagnetOHLC";
})(dk ||= {});
class Vhe extends BG {
  constructor(e, n) {
    super();
    this._private__pane = null;
    this._private__price = NaN;
    this._private__index = 0;
    this._private__visible = false;
    this._private__priceAxisViews = new Map();
    this._private__subscribed = false;
    this._private__crosshairPaneViewCache = new WeakMap();
    this._private__markersPaneViewCache = new WeakMap();
    this._private__x = NaN;
    this._private__y = NaN;
    this._private__originX = NaN;
    this._private__originY = NaN;
    this._private__model = e;
    this._private__options = n;
    const i = (o, s) => c => {
      const d = s();
      const u = o();
      if (c === X(this._private__pane)._internal_defaultPriceScale()) {
        return {
          _internal_price: u,
          _internal_coordinate: d
        };
      }
      {
        const h = X(c._internal_firstValue());
        return {
          _internal_price: c._internal_coordinateToPrice(d, h),
          _internal_coordinate: d
        };
      }
    };
    const r = (o, s) => () => {
      const c = this._private__model._internal_timeScale()._internal_indexToTime(o());
      const d = s();
      if (!c || !Number.isFinite(d)) {
        return null;
      } else {
        return {
          _internal_time: c,
          _internal_coordinate: d
        };
      }
    };
    this._private__currentPosPriceProvider = i(() => this._private__price, () => this._private__y);
    const a = r(() => this._private__index, () => this._internal_appliedX());
    this._private__timeAxisView = new Whe(this, e, a);
  }
  _internal_options() {
    return this._private__options;
  }
  _internal_saveOriginCoord(e, n) {
    this._private__originX = e;
    this._private__originY = n;
  }
  _internal_clearOriginCoord() {
    this._private__originX = NaN;
    this._private__originY = NaN;
  }
  _internal_originCoordX() {
    return this._private__originX;
  }
  _internal_originCoordY() {
    return this._private__originY;
  }
  _internal_setPosition(e, n, i) {
    this._private__subscribed ||= true;
    this._private__visible = true;
    this._private__tryToUpdateViews(e, n, i);
  }
  _internal_appliedIndex() {
    return this._private__index;
  }
  _internal_appliedX() {
    return this._private__x;
  }
  _internal_appliedY() {
    return this._private__y;
  }
  _internal_visible() {
    return this._private__visible;
  }
  _internal_clearPosition() {
    this._private__visible = false;
    this._private__setIndexToLastSeriesBarIndex();
    this._private__price = NaN;
    this._private__x = NaN;
    this._private__y = NaN;
    this._private__pane = null;
    this._internal_clearOriginCoord();
    this._internal_updateAllViews();
  }
  _internal_snapToVisibleSeriesIfNeeded(e) {
    if (!this._private__options.doNotSnapToHiddenSeriesIndices) {
      return e;
    }
    const n = this._private__model;
    const i = n._internal_timeScale();
    let r = null;
    let a = null;
    for (const u of n._internal_visibleSerieses()) {
      const h = u._internal_bars()._internal_search(e, -1);
      if (h) {
        if (h._internal_index === e) {
          return e;
        }
        if (r === null || h._internal_index > r) {
          r = h._internal_index;
        }
      }
      const p = u._internal_bars()._internal_search(e, 1);
      if (p) {
        if (p._internal_index === e) {
          return e;
        }
        if (a === null || p._internal_index < a) {
          a = p._internal_index;
        }
      }
    }
    const o = [r, a].filter(v9);
    if (o.length === 0) {
      return e;
    }
    const s = i._internal_indexToCoordinate(e);
    const c = o.map(u => Math.abs(s - i._internal_indexToCoordinate(u)));
    const d = c.indexOf(Math.min(...c));
    return o[d];
  }
  _internal_paneViews(e) {
    let n = this._private__crosshairPaneViewCache.get(e);
    if (!n) {
      n = new Bhe(this, e);
      this._private__crosshairPaneViewCache.set(e, n);
    }
    let i = this._private__markersPaneViewCache.get(e);
    if (!i) {
      i = new Nhe(this._private__model, this, e);
      this._private__markersPaneViewCache.set(e, i);
    }
    return [n, i];
  }
  _internal_horzLineVisible(e) {
    return e === this._private__pane && this._private__options.horzLine.visible;
  }
  _internal_vertLineVisible() {
    return this._private__options.vertLine.visible;
  }
  _internal_priceAxisViews(e, n) {
    if (!this._private__visible || this._private__pane !== e) {
      this._private__priceAxisViews.clear();
    }
    const i = [];
    if (this._private__pane === e) {
      i.push(this._private__createPriceAxisViewOnDemand(this._private__priceAxisViews, n, this._private__currentPosPriceProvider));
    }
    return i;
  }
  _internal_timeAxisViews() {
    if (this._private__visible) {
      return [this._private__timeAxisView];
    } else {
      return [];
    }
  }
  _internal_pane() {
    return this._private__pane;
  }
  _internal_updateAllViews() {
    this._private__model._internal_panes().forEach(e => {
      this._private__crosshairPaneViewCache.get(e)?._internal_update();
      this._private__markersPaneViewCache.get(e)?._internal_update();
    });
    this._private__priceAxisViews.forEach(e => e._internal_update());
    this._private__timeAxisView._internal_update();
  }
  _private__priceScaleByPane(e) {
    if (e && !e._internal_defaultPriceScale()._internal_isEmpty()) {
      return e._internal_defaultPriceScale();
    } else {
      return null;
    }
  }
  _private__tryToUpdateViews(e, n, i) {
    if (this._private__tryToUpdateData(e, n, i)) {
      this._internal_updateAllViews();
    }
  }
  _private__tryToUpdateData(e, n, i) {
    const r = this._private__x;
    const a = this._private__y;
    const o = this._private__price;
    const s = this._private__index;
    const c = this._private__pane;
    const d = this._private__priceScaleByPane(i);
    this._private__index = e;
    this._private__x = isNaN(e) ? NaN : this._private__model._internal_timeScale()._internal_indexToCoordinate(e);
    this._private__pane = i;
    const u = d !== null ? d._internal_firstValue() : null;
    if (d !== null && u !== null) {
      this._private__price = n;
      this._private__y = d._internal_priceToCoordinate(n, u);
    } else {
      this._private__price = NaN;
      this._private__y = NaN;
    }
    return r !== this._private__x || a !== this._private__y || s !== this._private__index || o !== this._private__price || c !== this._private__pane;
  }
  _private__setIndexToLastSeriesBarIndex() {
    const e = this._private__model._internal_serieses().map(i => i._internal_bars()._internal_lastIndex()).filter(v9);
    const n = e.length === 0 ? null : Math.max(...e);
    this._private__index = n !== null ? n : NaN;
  }
  _private__createPriceAxisViewOnDemand(e, n, i) {
    let r = e.get(n);
    if (r === undefined) {
      r = new Uhe(this, n, i);
      e.set(n, r);
    }
    return r;
  }
}
function rM(t) {
  return t === "left" || t === "right";
}
function Ghe(t, e) {
  if (t === undefined) {
    return e;
  }
  const n = Math.max(t._internal_level, e._internal_level);
  const i = t._internal_autoScale || e._internal_autoScale;
  return {
    _internal_level: n,
    _internal_autoScale: i
  };
}
class ci {
  constructor(e) {
    this._private__invalidatedPanes = new Map();
    this._private__timeScaleInvalidations = [];
    this._private__globalLevel = e;
  }
  _internal_invalidatePane(e, n) {
    const i = this._private__invalidatedPanes.get(e);
    const r = Ghe(i, n);
    this._private__invalidatedPanes.set(e, r);
  }
  _internal_fullInvalidation() {
    return this._private__globalLevel;
  }
  _internal_invalidateForPane(e) {
    const n = this._private__invalidatedPanes.get(e);
    if (n === undefined) {
      return {
        _internal_level: this._private__globalLevel
      };
    } else {
      return {
        _internal_level: Math.max(this._private__globalLevel, n._internal_level),
        _internal_autoScale: n._internal_autoScale
      };
    }
  }
  _internal_setFitContent() {
    this._internal_stopTimeScaleAnimation();
    this._private__timeScaleInvalidations = [{
      _internal_type: 0
    }];
  }
  _internal_applyRange(e) {
    this._internal_stopTimeScaleAnimation();
    this._private__timeScaleInvalidations = [{
      _internal_type: 1,
      _internal_value: e
    }];
  }
  _internal_setTimeScaleAnimation(e) {
    this._private__removeTimeScaleAnimation();
    this._private__timeScaleInvalidations.push({
      _internal_type: 5,
      _internal_value: e
    });
  }
  _internal_stopTimeScaleAnimation() {
    this._private__removeTimeScaleAnimation();
    this._private__timeScaleInvalidations.push({
      _internal_type: 6
    });
  }
  _internal_resetTimeScale() {
    this._internal_stopTimeScaleAnimation();
    this._private__timeScaleInvalidations = [{
      _internal_type: 4
    }];
  }
  _internal_setBarSpacing(e) {
    this._internal_stopTimeScaleAnimation();
    this._private__timeScaleInvalidations.push({
      _internal_type: 2,
      _internal_value: e
    });
  }
  _internal_setRightOffset(e) {
    this._internal_stopTimeScaleAnimation();
    this._private__timeScaleInvalidations.push({
      _internal_type: 3,
      _internal_value: e
    });
  }
  _internal_timeScaleInvalidations() {
    return this._private__timeScaleInvalidations;
  }
  _internal_merge(e) {
    for (const n of e._private__timeScaleInvalidations) {
      this._private__applyTimeScaleInvalidation(n);
    }
    this._private__globalLevel = Math.max(this._private__globalLevel, e._private__globalLevel);
    e._private__invalidatedPanes.forEach((n, i) => {
      this._internal_invalidatePane(i, n);
    });
  }
  static _internal_light() {
    return new ci(2);
  }
  static _internal_full() {
    return new ci(3);
  }
  _private__applyTimeScaleInvalidation(e) {
    switch (e._internal_type) {
      case 0:
        this._internal_setFitContent();
        break;
      case 1:
        this._internal_applyRange(e._internal_value);
        break;
      case 2:
        this._internal_setBarSpacing(e._internal_value);
        break;
      case 3:
        this._internal_setRightOffset(e._internal_value);
        break;
      case 4:
        this._internal_resetTimeScale();
        break;
      case 5:
        this._internal_setTimeScaleAnimation(e._internal_value);
        break;
      case 6:
        this._private__removeTimeScaleAnimation();
    }
  }
  _private__removeTimeScaleAnimation() {
    const e = this._private__timeScaleInvalidations.findIndex(n => n._internal_type === 5);
    if (e !== -1) {
      this._private__timeScaleInvalidations.splice(e, 1);
    }
  }
}
class FG {
  formatTickmarks(e) {
    return e.map(n => this.format(n));
  }
}
const x9 = {
  _internal_decimalSign: "."
};
function _c(t, e) {
  if (!zp(t)) {
    return "n/a";
  }
  if (!w0(e)) {
    throw new TypeError("invalid length");
  }
  if (e < 0 || e > 16) {
    throw new TypeError("invalid length");
  }
  if (e === 0) {
    return t.toString();
  } else {
    return ("0000000000000000" + t.toString()).slice(-e);
  }
}
class aM extends FG {
  constructor(e, n) {
    super();
    n ||= 1;
    if (!zp(e) || !w0(e)) {
      e = 100;
    }
    if (e < 0) {
      throw new TypeError("invalid base");
    }
    this._private__priceScale = e;
    this._private__minMove = n;
    this._private__calculateDecimal();
  }
  format(e) {
    const n = e < 0 ? "−" : "";
    e = Math.abs(e);
    return n + this._private__formatAsDecimal(e);
  }
  _private__calculateDecimal() {
    this._internal__fractionalLength = 0;
    if (this._private__priceScale > 0 && this._private__minMove > 0) {
      let e = this._private__priceScale;
      while (e > 1) {
        e /= 10;
        this._internal__fractionalLength++;
      }
    }
  }
  _private__formatAsDecimal(e) {
    const n = this._private__priceScale / this._private__minMove;
    let i = Math.floor(e);
    let r = "";
    const a = this._internal__fractionalLength !== undefined ? this._internal__fractionalLength : NaN;
    if (n > 1) {
      let o = +(Math.round(e * n) - i * n).toFixed(this._internal__fractionalLength);
      if (o >= n) {
        o -= n;
        i += 1;
      }
      r = x9._internal_decimalSign + _c(+o.toFixed(this._internal__fractionalLength) * this._private__minMove, a);
    } else {
      i = Math.round(i * n) / n;
      if (a > 0) {
        r = x9._internal_decimalSign + _c(0, a);
      }
    }
    return i.toFixed(0) + r;
  }
}
class qG extends aM {
  constructor(e = 100) {
    super(e);
  }
  format(e) {
    return `${super.format(e)}%`;
  }
}
class jhe extends FG {
  constructor(e) {
    super();
    this._private__precision = e;
  }
  format(e) {
    let n = "";
    if (e < 0) {
      n = "-";
      e = -e;
    }
    if (e < 995) {
      return n + this._private__formatNumber(e);
    } else if (e < 999995) {
      return n + this._private__formatNumber(e / 1000) + "K";
    } else if (e < 999999995) {
      e = Math.round(e / 1000) * 1000;
      return n + this._private__formatNumber(e / 1000000) + "M";
    } else {
      e = Math.round(e / 1000000) * 1000000;
      return n + this._private__formatNumber(e / 1000000000) + "B";
    }
  }
  _private__formatNumber(e) {
    let n;
    const i = Math.pow(10, this._private__precision);
    e = Math.round(e * i) / i;
    if (e >= 1e-15 && e < 1) {
      n = e.toFixed(this._private__precision).replace(/\.?0+$/, "");
    } else {
      n = String(e);
    }
    return n.replace(/(\.[1-9]*)0+$/, (r, a) => a);
  }
}
const Khe = /[2-9]/g;
class k0 {
  constructor(e = 50) {
    this._private__actualSize = 0;
    this._private__usageTick = 1;
    this._private__oldestTick = 1;
    this._private__tick2Labels = {};
    this._private__cache = new Map();
    this._private__maxSize = e;
  }
  _internal_reset() {
    this._private__actualSize = 0;
    this._private__cache.clear();
    this._private__usageTick = 1;
    this._private__oldestTick = 1;
    this._private__tick2Labels = {};
  }
  _internal_measureText(e, n, i) {
    return this._private__getMetrics(e, n, i).width;
  }
  _internal_yMidCorrection(e, n, i) {
    const r = this._private__getMetrics(e, n, i);
    return ((r.actualBoundingBoxAscent || 0) - (r.actualBoundingBoxDescent || 0)) / 2;
  }
  _private__getMetrics(e, n, i) {
    const r = i || Khe;
    const a = String(n).replace(r, "0");
    if (this._private__cache.has(a)) {
      return Ir(this._private__cache.get(a))._internal_metrics;
    }
    if (this._private__actualSize === this._private__maxSize) {
      const s = this._private__tick2Labels[this._private__oldestTick];
      delete this._private__tick2Labels[this._private__oldestTick];
      this._private__cache.delete(s);
      this._private__oldestTick++;
      this._private__actualSize--;
    }
    e.save();
    e.textBaseline = "middle";
    const o = e.measureText(a);
    e.restore();
    if (o.width !== 0 || !n.length) {
      this._private__cache.set(a, {
        _internal_metrics: o,
        _internal_tick: this._private__usageTick
      });
      this._private__tick2Labels[this._private__usageTick] = a;
      this._private__actualSize++;
      this._private__usageTick++;
    }
    return o;
  }
}
class Yhe {
  constructor(e) {
    this._private__priceAxisViewRenderer = null;
    this._private__rendererOptions = null;
    this._private__align = "right";
    this._private__textWidthCache = e;
  }
  _internal_setParams(e, n, i) {
    this._private__priceAxisViewRenderer = e;
    this._private__rendererOptions = n;
    this._private__align = i;
  }
  _internal_draw(e) {
    if (this._private__rendererOptions !== null && this._private__priceAxisViewRenderer !== null) {
      this._private__priceAxisViewRenderer._internal_draw(e, this._private__rendererOptions, this._private__textWidthCache, this._private__align);
    }
  }
}
class UG {
  constructor(e, n, i) {
    this._private__priceAxisView = e;
    this._private__textWidthCache = new k0(50);
    this._private__dataSource = n;
    this._private__chartModel = i;
    this._private__fontSize = -1;
    this._private__renderer = new Yhe(this._private__textWidthCache);
  }
  _internal_renderer() {
    const e = this._private__chartModel._internal_paneForSource(this._private__dataSource);
    if (e === null) {
      return null;
    }
    const n = e._internal_isOverlay(this._private__dataSource) ? e._internal_defaultVisiblePriceScale() : this._private__dataSource._internal_priceScale();
    if (n === null) {
      return null;
    }
    const i = e._internal_priceScalePosition(n);
    if (i === "overlay") {
      return null;
    }
    const r = this._private__chartModel._internal_priceAxisRendererOptions();
    if (r._internal_fontSize !== this._private__fontSize) {
      this._private__fontSize = r._internal_fontSize;
      this._private__textWidthCache._internal_reset();
    }
    this._private__renderer._internal_setParams(this._private__priceAxisView._internal_paneRenderer(), r, i);
    return this._private__renderer;
  }
}
class Xhe extends gl {
  constructor() {
    super(...arguments);
    this._private__data = null;
  }
  _internal_setData(e) {
    this._private__data = e;
  }
  _internal_hitTest(e, n) {
    if (!this._private__data?._internal_visible) {
      return null;
    }
    const {
      _internal_y: i,
      _internal_lineWidth: r,
      _internal_externalId: a
    } = this._private__data;
    if (n >= i - r - 7 && n <= i + r + 7) {
      return {
        _internal_hitTestData: this._private__data,
        _internal_externalId: a
      };
    } else {
      return null;
    }
  }
  _internal__drawImpl({
    context: e,
    bitmapSize: n,
    horizontalPixelRatio: i,
    verticalPixelRatio: r
  }) {
    if (this._private__data === null || this._private__data._internal_visible === false) {
      return;
    }
    const a = Math.round(this._private__data._internal_y * r);
    if (!(a < 0) && !(a > n.height)) {
      e.lineCap = "butt";
      e.strokeStyle = this._private__data._internal_color;
      e.lineWidth = Math.floor(this._private__data._internal_lineWidth * i);
      ku(e, this._private__data._internal_lineStyle);
      LG(e, a, 0, n.width);
    }
  }
}
class G3 {
  constructor(e) {
    this._internal__lineRendererData = {
      _internal_y: 0,
      _internal_color: "rgba(0, 0, 0, 0)",
      _internal_lineWidth: 1,
      _internal_lineStyle: 0,
      _internal_visible: false
    };
    this._internal__lineRenderer = new Xhe();
    this._private__invalidated = true;
    this._internal__series = e;
    this._internal__model = e._internal_model();
    this._internal__lineRenderer._internal_setData(this._internal__lineRendererData);
  }
  _internal_update() {
    this._private__invalidated = true;
  }
  _internal_renderer() {
    if (this._internal__series._internal_visible()) {
      if (this._private__invalidated) {
        this._internal__updateImpl();
        this._private__invalidated = false;
      }
      return this._internal__lineRenderer;
    } else {
      return null;
    }
  }
}
class Qhe extends G3 {
  constructor(e) {
    super(e);
  }
  _internal__updateImpl() {
    this._internal__lineRendererData._internal_visible = false;
    const e = this._internal__series._internal_priceScale();
    const n = e._internal_mode()._internal_mode;
    if (n !== 2 && n !== 3) {
      return;
    }
    const i = this._internal__series._internal_options();
    if (!i.baseLineVisible || !this._internal__series._internal_visible()) {
      return;
    }
    const r = this._internal__series._internal_firstValue();
    if (r !== null) {
      this._internal__lineRendererData._internal_visible = true;
      this._internal__lineRendererData._internal_y = e._internal_priceToCoordinate(r._internal_value, r._internal_value);
      this._internal__lineRendererData._internal_color = i.baseLineColor;
      this._internal__lineRendererData._internal_lineWidth = i.baseLineWidth;
      this._internal__lineRendererData._internal_lineStyle = i.baseLineStyle;
    }
  }
}
class Zhe extends gl {
  constructor() {
    super(...arguments);
    this._private__data = null;
  }
  _internal_setData(e) {
    this._private__data = e;
  }
  _internal_data() {
    return this._private__data;
  }
  _internal__drawImpl({
    context: e,
    horizontalPixelRatio: n,
    verticalPixelRatio: i
  }) {
    const r = this._private__data;
    if (r === null) {
      return;
    }
    const a = Math.max(1, Math.floor(n));
    const o = a % 2 / 2;
    const s = Math.round(r._internal_center.x * n) + o;
    const c = r._internal_center.y * i;
    e.fillStyle = r._internal_seriesLineColor;
    e.beginPath();
    const d = Math.max(2, r._internal_seriesLineWidth * 1.5) * n;
    e.arc(s, c, d, 0, Math.PI * 2, false);
    e.fill();
    e.fillStyle = r._internal_fillColor;
    e.beginPath();
    e.arc(s, c, r._internal_radius * n, 0, Math.PI * 2, false);
    e.fill();
    e.lineWidth = a;
    e.strokeStyle = r._internal_strokeColor;
    e.beginPath();
    e.arc(s, c, r._internal_radius * n + a / 2, 0, Math.PI * 2, false);
    e.stroke();
  }
}
const Jhe = [{
  _internal_start: 0,
  _internal_end: 0.25,
  _internal_startRadius: 4,
  _internal_endRadius: 10,
  _internal_startFillAlpha: 0.25,
  _internal_endFillAlpha: 0,
  _internal_startStrokeAlpha: 0.4,
  _internal_endStrokeAlpha: 0.8
}, {
  _internal_start: 0.25,
  _internal_end: 0.525,
  _internal_startRadius: 10,
  _internal_endRadius: 14,
  _internal_startFillAlpha: 0,
  _internal_endFillAlpha: 0,
  _internal_startStrokeAlpha: 0.8,
  _internal_endStrokeAlpha: 0
}, {
  _internal_start: 0.525,
  _internal_end: 1,
  _internal_startRadius: 14,
  _internal_endRadius: 14,
  _internal_startFillAlpha: 0,
  _internal_endFillAlpha: 0,
  _internal_startStrokeAlpha: 0,
  _internal_endStrokeAlpha: 0
}];
function epe(t, e, n) {
  return e + (n - e) * t;
}
class tpe {
  constructor(e) {
    this._private__renderer = new Zhe();
    this._private__invalidated = true;
    this._private__stageInvalidated = true;
    this._private__startTime = performance.now();
    this._private__endTime = this._private__startTime - 1;
    this._private__series = e;
  }
  _internal_onDataCleared() {
    this._private__endTime = this._private__startTime - 1;
    this._internal_update();
  }
  _internal_onNewRealtimeDataReceived() {
    this._internal_update();
    if (this._private__series._internal_options().lastPriceAnimation === 2) {
      const e = performance.now();
      const n = this._private__endTime - e;
      if (n > 0) {
        if (n < 650) {
          this._private__endTime += 2600;
        }
        return;
      }
      this._private__startTime = e;
      this._private__endTime = e + 2600;
    }
  }
  _internal_update() {
    this._private__invalidated = true;
  }
  _internal_invalidateStage() {
    this._private__stageInvalidated = true;
  }
  _internal_visible() {
    return this._private__series._internal_options().lastPriceAnimation !== 0;
  }
  _internal_animationActive() {
    switch (this._private__series._internal_options().lastPriceAnimation) {
      case 0:
        return false;
      case 1:
        return true;
      case 2:
        return performance.now() <= this._private__endTime;
    }
  }
  _internal_renderer() {
    if (this._private__invalidated) {
      this._private__updateImpl();
      this._private__invalidated = false;
      this._private__stageInvalidated = false;
    } else if (this._private__stageInvalidated) {
      this._private__updateRendererDataStage();
      this._private__stageInvalidated = false;
    }
    return this._private__renderer;
  }
  _private__updateImpl() {
    this._private__renderer._internal_setData(null);
    const e = this._private__series._internal_model()._internal_timeScale();
    const n = e._internal_visibleStrictRange();
    const i = this._private__series._internal_firstValue();
    if (n === null || i === null) {
      return;
    }
    const r = this._private__series._internal_lastValueData(true);
    if (r._internal_noData || !n._internal_contains(r._internal_index)) {
      return;
    }
    const a = {
      x: e._internal_indexToCoordinate(r._internal_index),
      y: this._private__series._internal_priceScale()._internal_priceToCoordinate(r._internal_price, i._internal_value)
    };
    const o = r._internal_color;
    const s = this._private__series._internal_options().lineWidth;
    const c = this._private__animationData(this._private__duration(), o);
    this._private__renderer._internal_setData({
      _internal_seriesLineColor: o,
      _internal_seriesLineWidth: s,
      _internal_fillColor: c._internal_fillColor,
      _internal_strokeColor: c._internal_strokeColor,
      _internal_radius: c._internal_radius,
      _internal_center: a
    });
  }
  _private__updateRendererDataStage() {
    const e = this._private__renderer._internal_data();
    if (e !== null) {
      const n = this._private__animationData(this._private__duration(), e._internal_seriesLineColor);
      e._internal_fillColor = n._internal_fillColor;
      e._internal_strokeColor = n._internal_strokeColor;
      e._internal_radius = n._internal_radius;
    }
  }
  _private__duration() {
    if (this._internal_animationActive()) {
      return performance.now() - this._private__startTime;
    } else {
      return 2599;
    }
  }
  _private__color(e, n, i, r) {
    const a = i + (r - i) * n;
    return this._private__series._internal_model()._internal_colorParser()._internal_applyAlpha(e, a);
  }
  _private__animationData(e, n) {
    const i = e % 2600 / 2600;
    let r;
    for (const o of Jhe) {
      if (i >= o._internal_start && i <= o._internal_end) {
        r = o;
        break;
      }
    }
    qt(r !== undefined, "Last price animation internal logic error");
    const a = (i - r._internal_start) / (r._internal_end - r._internal_start);
    return {
      _internal_fillColor: this._private__color(n, a, r._internal_startFillAlpha, r._internal_endFillAlpha),
      _internal_strokeColor: this._private__color(n, a, r._internal_startStrokeAlpha, r._internal_endStrokeAlpha),
      _internal_radius: epe(a, r._internal_startRadius, r._internal_endRadius)
    };
  }
}
class npe extends G3 {
  constructor(e) {
    super(e);
  }
  _internal__updateImpl() {
    const e = this._internal__lineRendererData;
    e._internal_visible = false;
    const n = this._internal__series._internal_options();
    if (!n.priceLineVisible || !this._internal__series._internal_visible()) {
      return;
    }
    const i = this._internal__series._internal_lastValueData(n.priceLineSource === 0);
    if (!i._internal_noData) {
      e._internal_visible = true;
      e._internal_y = i._internal_coordinate;
      e._internal_color = this._internal__series._internal_priceLineColor(i._internal_color);
      e._internal_lineWidth = n.priceLineWidth;
      e._internal_lineStyle = n.priceLineStyle;
    }
  }
}
class ipe extends iM {
  constructor(e) {
    super();
    this._private__source = e;
  }
  _internal__updateRendererData(e, n, i) {
    e._internal_visible = false;
    n._internal_visible = false;
    const r = this._private__source;
    if (!r._internal_visible()) {
      return;
    }
    const a = r._internal_options();
    const o = a.lastValueVisible;
    const s = r._internal_title() !== "";
    const c = a.seriesLastValueMode === 0;
    const d = r._internal_lastValueData(false);
    if (d._internal_noData) {
      return;
    }
    if (o) {
      e._internal_text = this._internal__axisText(d, o, c);
      e._internal_visible = e._internal_text.length !== 0;
    }
    if (s || c) {
      n._internal_text = this._internal__paneText(d, o, s, c);
      n._internal_visible = n._internal_text.length > 0;
    }
    const u = r._internal_priceLineColor(d._internal_color);
    const h = this._private__source._internal_model()._internal_colorParser()._internal_generateContrastColors(u);
    i._internal_background = h._internal_background;
    i._internal_coordinate = d._internal_coordinate;
    n._internal_borderColor = r._internal_model()._internal_backgroundColorAtYPercentFromTop(d._internal_coordinate / r._internal_priceScale()._internal_height());
    e._internal_borderColor = u;
    e._internal_color = h._internal_foreground;
    n._internal_color = h._internal_foreground;
  }
  _internal__paneText(e, n, i, r) {
    let a = "";
    const o = this._private__source._internal_title();
    if (i && o.length !== 0) {
      a += `${o} `;
    }
    if (n && r) {
      a += this._private__source._internal_priceScale()._internal_isPercentage() ? e._internal_formattedPriceAbsolute : e._internal_formattedPricePercentage;
    }
    return a.trim();
  }
  _internal__axisText(e, n, i) {
    if (n) {
      if (i) {
        if (this._private__source._internal_priceScale()._internal_isPercentage()) {
          return e._internal_formattedPricePercentage;
        } else {
          return e._internal_formattedPriceAbsolute;
        }
      } else {
        return e._internal_text;
      }
    } else {
      return "";
    }
  }
}
function k9(t, e, n, i) {
  const r = Number.isFinite(e);
  const a = Number.isFinite(n);
  if (r && a) {
    return t(e, n);
  } else if (!r && !a) {
    return i;
  } else if (r) {
    return e;
  } else {
    return n;
  }
}
class ar {
  constructor(e, n) {
    this._private__minValue = e;
    this._private__maxValue = n;
  }
  _internal_equals(e) {
    if (e === null) {
      return false;
    } else {
      return this._private__minValue === e._private__minValue && this._private__maxValue === e._private__maxValue;
    }
  }
  _internal_clone() {
    return new ar(this._private__minValue, this._private__maxValue);
  }
  _internal_minValue() {
    return this._private__minValue;
  }
  _internal_maxValue() {
    return this._private__maxValue;
  }
  _internal_length() {
    return this._private__maxValue - this._private__minValue;
  }
  _internal_isEmpty() {
    return this._private__maxValue === this._private__minValue || Number.isNaN(this._private__maxValue) || Number.isNaN(this._private__minValue);
  }
  _internal_merge(e) {
    if (e === null) {
      return this;
    } else {
      return new ar(k9(Math.min, this._internal_minValue(), e._internal_minValue(), -Infinity), k9(Math.max, this._internal_maxValue(), e._internal_maxValue(), Infinity));
    }
  }
  _internal_scaleAroundCenter(e) {
    if (!zp(e) || this._private__maxValue - this._private__minValue === 0) {
      return;
    }
    const i = (this._private__maxValue + this._private__minValue) * 0.5;
    let r = this._private__maxValue - i;
    let a = this._private__minValue - i;
    r *= e;
    a *= e;
    this._private__maxValue = i + r;
    this._private__minValue = i + a;
  }
  _internal_shift(e) {
    if (zp(e)) {
      this._private__maxValue += e;
      this._private__minValue += e;
    }
  }
  _internal_toRaw() {
    return {
      minValue: this._private__minValue,
      maxValue: this._private__maxValue
    };
  }
  static _internal_fromRaw(e) {
    if (e === null) {
      return null;
    } else {
      return new ar(e.minValue, e.maxValue);
    }
  }
}
class uk {
  constructor(e, n) {
    this._private__priceRange = e;
    this._private__margins = n || null;
  }
  _internal_priceRange() {
    return this._private__priceRange;
  }
  _internal_margins() {
    return this._private__margins;
  }
  _internal_toRaw() {
    return {
      priceRange: this._private__priceRange === null ? null : this._private__priceRange._internal_toRaw(),
      margins: this._private__margins || undefined
    };
  }
  static _internal_fromRaw(e) {
    if (e === null) {
      return null;
    } else {
      return new uk(ar._internal_fromRaw(e.priceRange), e.margins);
    }
  }
}
const rpe = [2, 4, 8, 16, 32, 64, 128, 256, 512];
const T9 = 512;
const ape = 1;
const ope = {
  _internal_missingPriceValueBuilder: "Custom series with conflation reducer must have a priceValueBuilder method"
};
class spe extends G3 {
  constructor(e, n) {
    super(e);
    this._private__priceLine = n;
  }
  _internal__updateImpl() {
    const e = this._internal__lineRendererData;
    e._internal_visible = false;
    const n = this._private__priceLine._internal_options();
    if (!this._internal__series._internal_visible() || !n.lineVisible) {
      return;
    }
    const i = this._private__priceLine._internal_yCoord();
    if (i !== null) {
      e._internal_visible = true;
      e._internal_y = i;
      e._internal_color = n.color;
      e._internal_lineWidth = n.lineWidth;
      e._internal_lineStyle = n.lineStyle;
      e._internal_externalId = this._private__priceLine._internal_options().id;
    }
  }
}
class lpe extends iM {
  constructor(e, n) {
    super();
    this._private__series = e;
    this._private__priceLine = n;
  }
  _internal__updateRendererData(e, n, i) {
    e._internal_visible = false;
    n._internal_visible = false;
    const r = this._private__priceLine._internal_options();
    const a = r.axisLabelVisible;
    const o = r.title !== "";
    const s = this._private__series;
    if (!a || !s._internal_visible()) {
      return;
    }
    const c = this._private__priceLine._internal_yCoord();
    if (c === null) {
      return;
    }
    if (o) {
      n._internal_text = r.title;
      n._internal_visible = true;
    }
    n._internal_borderColor = s._internal_model()._internal_backgroundColorAtYPercentFromTop(c / s._internal_priceScale()._internal_height());
    e._internal_text = this._private__formatPrice(r.price);
    e._internal_visible = true;
    const d = this._private__series._internal_model()._internal_colorParser()._internal_generateContrastColors(r.axisLabelColor || r.color);
    i._internal_background = d._internal_background;
    const u = r.axisLabelTextColor || d._internal_foreground;
    e._internal_color = u;
    n._internal_color = u;
    i._internal_coordinate = c;
  }
  _private__formatPrice(e) {
    const n = this._private__series._internal_firstValue();
    if (n === null) {
      return "";
    } else {
      return this._private__series._internal_priceScale()._internal_formatPrice(e, n._internal_value);
    }
  }
}
class cpe {
  constructor(e, n) {
    this._private__series = e;
    this._private__options = n;
    this._private__priceLineView = new spe(e, this);
    this._private__priceAxisView = new lpe(e, this);
    this._private__panePriceAxisView = new UG(this._private__priceAxisView, e, e._internal_model());
  }
  _internal_applyOptions(e) {
    sa(this._private__options, e);
    this._internal_update();
    this._private__series._internal_model()._internal_lightUpdate();
  }
  _internal_options() {
    return this._private__options;
  }
  _internal_paneView() {
    return this._private__priceLineView;
  }
  _internal_labelPaneView() {
    return this._private__panePriceAxisView;
  }
  _internal_priceAxisView() {
    return this._private__priceAxisView;
  }
  _internal_update() {
    this._private__priceLineView._internal_update();
    this._private__priceAxisView._internal_update();
  }
  _internal_yCoord() {
    const e = this._private__series;
    const n = e._internal_priceScale();
    if (e._internal_model()._internal_timeScale()._internal_isEmpty() || n._internal_isEmpty()) {
      return null;
    }
    const r = e._internal_firstValue();
    if (r === null) {
      return null;
    } else {
      return n._internal_priceToCoordinate(this._private__options.price, r._internal_value);
    }
  }
}
class dpe {
  constructor() {
    this._private__dataCache = new WeakMap();
  }
  _internal_calculateConflationLevelWithSmoothing(e, n, i) {
    const r = ape / n * i;
    if (e >= r) {
      return 1;
    }
    const a = r / e;
    const o = Math.pow(2, Math.floor(Math.log2(a)));
    return Math.min(o, T9);
  }
  _internal_conflateByFactor(e, n, i, r = false, a) {
    if (e.length === 0 || n <= 1) {
      return e;
    }
    const o = this._private__normalizeConflationLevel(n);
    if (o <= 1) {
      return e;
    }
    const s = this._private__getValidatedCacheEntry(e);
    let c = s._internal_levelResults.get(o);
    if (c === undefined) {
      c = this._private__buildRecursively(e, o, i, r, a, s._internal_levelResults);
      s._internal_levelResults.set(o, c);
    }
    return c;
  }
  _internal_updateLastConflatedChunk(e, n, i, r, a = false, o) {
    if (i < 1 || e.length === 0) {
      return e;
    }
    const s = this._private__getValidatedCacheEntry(e);
    const c = s._internal_levelResults.get(i);
    if (!c) {
      return this._internal_conflateByFactor(e, i, r, a, o);
    }
    const d = this._private__updateLastChunkInCache(e, n, i, c, a, r, o);
    s._internal_levelResults.set(i, d);
    return d;
  }
  _private__normalizeConflationLevel(e) {
    if (e <= 2) {
      return 2;
    }
    for (const n of rpe) {
      if (e <= n) {
        return n;
      }
    }
    return T9;
  }
  _private__getDataVersion(e) {
    if (e.length === 0) {
      return 0;
    }
    const n = e[0];
    const i = e[e.length - 1];
    return e.length * 31 + n._internal_index * 17 + i._internal_index * 13;
  }
  _private__buildRecursively(e, n, i, r = false, a, o = new Map()) {
    if (n === 2) {
      return this._private__buildLevelFromOriginal(e, 2, i, r, a);
    }
    const s = n / 2;
    let c = o.get(s);
    if (!c) {
      c = this._private__buildRecursively(e, s, i, r, a, o);
      o.set(s, c);
    }
    return this._private__buildLevelFromPrevious(c, i, r, a);
  }
  _private__buildLevelFromOriginal(e, n, i, r = false, a) {
    const o = this._private__buildChunksFromData(e, n, i, r, a);
    return this._private__chunksToSeriesPlotRows(o, r);
  }
  _private__buildLevelFromPrevious(e, n, i = false, r) {
    const a = this._private__buildChunksFromData(e, 2, n, i, r);
    return this._private__chunksToSeriesPlotRows(a, i);
  }
  _private__buildChunksFromData(e, n, i, r = false, a) {
    const o = [];
    for (let s = 0; s < e.length; s += n) {
      if (e.length - s >= n) {
        const d = this._private__mergeTwoRows(e[s], e[s + 1], i, r, a);
        d._internal_isRemainder = false;
        o.push(d);
      } else if (o.length === 0) {
        o.push(this._private__plotRowToChunk(e[s], true));
      } else {
        const d = o[o.length - 1];
        o[o.length - 1] = this._private__mergeChunkAndRow(d, e[s], i, r, a);
      }
    }
    return o;
  }
  _private__sumCount(e, n) {
    return (e ?? 1) + (n ?? 1);
  }
  _private__mergeTwoRows(e, n, i, r = false, a) {
    if (!r || !i || !a) {
      const h = e._internal_value[1] > n._internal_value[1] ? e._internal_value[1] : n._internal_value[1];
      const p = e._internal_value[2] < n._internal_value[2] ? e._internal_value[2] : n._internal_value[2];
      return {
        _internal_startIndex: e._internal_index,
        _internal_endIndex: n._internal_index,
        _internal_startTime: e._internal_time,
        _internal_endTime: n._internal_time,
        _internal_open: e._internal_value[0],
        _internal_high: h,
        _internal_low: p,
        _internal_close: n._internal_value[3],
        _internal_originalDataCount: this._private__sumCount(e._internal_originalDataCount, n._internal_originalDataCount),
        _internal_conflatedData: undefined,
        _internal_isRemainder: false
      };
    }
    const o = this._private__convertToContext(e, a);
    const s = this._private__convertToContext(n, a);
    const c = i(o, s);
    const d = a(c);
    const u = d.length ? d[d.length - 1] : 0;
    return {
      _internal_startIndex: e._internal_index,
      _internal_endIndex: n._internal_index,
      _internal_startTime: e._internal_time,
      _internal_endTime: n._internal_time,
      _internal_open: e._internal_value[0],
      _internal_high: Math.max(e._internal_value[1], u),
      _internal_low: Math.min(e._internal_value[2], u),
      _internal_close: u,
      _internal_originalDataCount: this._private__sumCount(e._internal_originalDataCount, n._internal_originalDataCount),
      _internal_conflatedData: c,
      _internal_isRemainder: false
    };
  }
  _private__mergeChunkAndRow(e, n, i, r = false, a) {
    if (!r || !i || !a) {
      return {
        _internal_startIndex: e._internal_startIndex,
        _internal_endIndex: n._internal_index,
        _internal_startTime: e._internal_startTime,
        _internal_endTime: n._internal_time,
        _internal_open: e._internal_open,
        _internal_high: e._internal_high > n._internal_value[1] ? e._internal_high : n._internal_value[1],
        _internal_low: e._internal_low < n._internal_value[2] ? e._internal_low : n._internal_value[2],
        _internal_close: n._internal_value[3],
        _internal_originalDataCount: e._internal_originalDataCount + (n._internal_originalDataCount ?? 1),
        _internal_conflatedData: e._internal_conflatedData,
        _internal_isRemainder: false
      };
    }
    const o = e._internal_conflatedData;
    const s = this._private__convertToContext(n, a);
    const c = o ? {
      data: o,
      index: e._internal_startIndex,
      originalTime: e._internal_startTime,
      time: e._internal_startTime,
      priceValues: a(o)
    } : null;
    const d = c ? i(c, s) : s.data;
    const u = c ? a(d) : s.priceValues;
    const h = u.length ? u[u.length - 1] : 0;
    return {
      _internal_startIndex: e._internal_startIndex,
      _internal_endIndex: n._internal_index,
      _internal_startTime: e._internal_startTime,
      _internal_endTime: n._internal_time,
      _internal_open: e._internal_open,
      _internal_high: Math.max(e._internal_high, h),
      _internal_low: Math.min(e._internal_low, h),
      _internal_close: h,
      _internal_originalDataCount: e._internal_originalDataCount + (n._internal_originalDataCount ?? 1),
      _internal_conflatedData: d,
      _internal_isRemainder: false
    };
  }
  _private__mergeRangeWithOverride(e, n, i, r, a, o, s = false, c) {
    const d = n === r ? a : e[n];
    if (i - n === 1) {
      return this._private__plotRowToChunk(d, true);
    }
    const u = n + 1 === r ? a : e[n + 1];
    let h = this._private__mergeTwoRows(d, u, o, s, c);
    for (let p = n + 2; p < i; p++) {
      const f = p === r ? a : e[p];
      h = this._private__mergeChunkAndRow(h, f, o, s, c);
    }
    return h;
  }
  _private__convertToContext(e, n) {
    const i = e._internal_data ?? {};
    return {
      data: e._internal_data,
      index: e._internal_index,
      originalTime: e._internal_originalTime,
      time: e._internal_time,
      priceValues: n(i)
    };
  }
  _private__chunkToSeriesPlotRow(e, n = false) {
    const i = n === true;
    const r = !!e._internal_conflatedData;
    const a = {
      _internal_index: e._internal_startIndex,
      _internal_time: e._internal_startTime,
      _internal_originalTime: e._internal_startTime,
      _internal_value: [i ? e._internal_close : e._internal_open, e._internal_high, e._internal_low, e._internal_close],
      _internal_originalDataCount: e._internal_originalDataCount
    };
    const o = i ? r ? e._internal_conflatedData : {
      _internal_time: e._internal_startTime
    } : undefined;
    return {
      ...a,
      _internal_data: o
    };
  }
  _private__chunksToSeriesPlotRows(e, n = false) {
    return e.map(i => this._private__chunkToSeriesPlotRow(i, n));
  }
  _private__updateLastChunkInCache(e, n, i, r, a = false, o, s) {
    if (r.length === 0) {
      return r;
    }
    const c = e.length - 1;
    const d = Math.floor(c / i) * i;
    if (Math.min(d + i, e.length) - d < i && e.length > i) {
      const f = e.slice();
      f[f.length - 1] = n;
      return this._internal_conflateByFactor(f, i, o, a, s);
    }
    const h = Math.floor((c - 1) / i);
    const p = Math.floor(c / i);
    if (h === p || r.length === 1) {
      const f = Math.min(d + i, e.length);
      const m = f - d;
      if (m <= 0) {
        return r;
      }
      const g = m === 1 ? this._private__plotRowToChunk(d === c ? n : e[d], true) : this._private__mergeRangeWithOverride(e, d, f, c, n, o, a, s);
      r[r.length - 1] = this._private__chunkToSeriesPlotRow(g, a);
      return r;
    } else {
      const f = e.slice();
      f[f.length - 1] = n;
      return this._internal_conflateByFactor(f, i, o, a, s);
    }
  }
  _private__plotRowToChunk(e, n = false) {
    return {
      _internal_startIndex: e._internal_index,
      _internal_endIndex: e._internal_index,
      _internal_startTime: e._internal_time,
      _internal_endTime: e._internal_time,
      _internal_open: e._internal_value[0],
      _internal_high: e._internal_value[1],
      _internal_low: e._internal_value[2],
      _internal_close: e._internal_value[3],
      _internal_originalDataCount: e._internal_originalDataCount ?? 1,
      _internal_conflatedData: e._internal_data,
      _internal_isRemainder: n
    };
  }
  _private__getValidatedCacheEntry(e) {
    const n = this._private__ensureCacheEntry(e);
    const i = this._private__getDataVersion(e);
    if (n._internal_version !== i) {
      n._internal_levelResults.clear();
      n._internal_version = i;
    }
    return n;
  }
  _private__ensureCacheEntry(e) {
    let n = this._private__dataCache.get(e);
    if (n === undefined) {
      n = {
        _internal_version: this._private__getDataVersion(e),
        _internal_levelResults: new Map()
      };
      this._private__dataCache.set(e, n);
    }
    return n;
  }
}
class upe extends BG {
  constructor(e) {
    super();
    this._private__model = e;
  }
  _internal_model() {
    return this._private__model;
  }
}
const hpe = {
  Bar: (t, e, n, i) => {
    const r = e.upColor;
    const a = e.downColor;
    const o = X(t(n, i));
    const s = zd(o._internal_value[0]) <= zd(o._internal_value[3]);
    return {
      _internal_barColor: o._internal_color ?? (s ? r : a)
    };
  },
  Candlestick: (t, e, n, i) => {
    const r = e.upColor;
    const a = e.downColor;
    const o = e.borderUpColor;
    const s = e.borderDownColor;
    const c = e.wickUpColor;
    const d = e.wickDownColor;
    const u = X(t(n, i));
    const h = zd(u._internal_value[0]) <= zd(u._internal_value[3]);
    return {
      _internal_barColor: u._internal_color ?? (h ? r : a),
      _internal_barBorderColor: u._internal_borderColor ?? (h ? o : s),
      _internal_barWickColor: u._internal_wickColor ?? (h ? c : d)
    };
  },
  Custom: (t, e, n, i) => ({
    _internal_barColor: X(t(n, i))._internal_color ?? e.color
  }),
  Area: (t, e, n, i) => {
    const r = X(t(n, i));
    return {
      _internal_barColor: r._internal_lineColor ?? e.lineColor,
      _internal_lineColor: r._internal_lineColor ?? e.lineColor,
      _internal_topColor: r._internal_topColor ?? e.topColor,
      _internal_bottomColor: r._internal_bottomColor ?? e.bottomColor
    };
  },
  Baseline: (t, e, n, i) => {
    const r = X(t(n, i));
    return {
      _internal_barColor: r._internal_value[3] >= e.baseValue.price ? e.topLineColor : e.bottomLineColor,
      _internal_topLineColor: r._internal_topLineColor ?? e.topLineColor,
      _internal_bottomLineColor: r._internal_bottomLineColor ?? e.bottomLineColor,
      _internal_topFillColor1: r._internal_topFillColor1 ?? e.topFillColor1,
      _internal_topFillColor2: r._internal_topFillColor2 ?? e.topFillColor2,
      _internal_bottomFillColor1: r._internal_bottomFillColor1 ?? e.bottomFillColor1,
      _internal_bottomFillColor2: r._internal_bottomFillColor2 ?? e.bottomFillColor2
    };
  },
  Line: (t, e, n, i) => {
    const r = X(t(n, i));
    return {
      _internal_barColor: r._internal_color ?? e.color,
      _internal_lineColor: r._internal_color ?? e.color
    };
  },
  Histogram: (t, e, n, i) => ({
    _internal_barColor: X(t(n, i))._internal_color ?? e.color
  })
};
class ppe {
  constructor(e) {
    this._private__findBar = (n, i) => i !== undefined ? i._internal_value : this._private__series._internal_bars()._internal_valueAt(n);
    this._private__series = e;
    this._private__styleGetter = hpe[e._internal_seriesType()];
  }
  _internal_barStyle(e, n) {
    return this._private__styleGetter(this._private__findBar, this._private__series._internal_options(), e, n);
  }
}
function zG(t, e, n, i, r = 0, a = e.length) {
  let o = a - r;
  while (o > 0) {
    const s = o >> 1;
    const c = r + s;
    if (i(e[c], n) === t) {
      r = c + 1;
      o -= s + 1;
    } else {
      o = s;
    }
  }
  return r;
}
const l_ = zG.bind(null, true);
const HG = zG.bind(null, false);
const Sd = 30;
class fpe {
  constructor() {
    this._private__items = [];
    this._private__minMaxCache = new Map();
    this._private__rowSearchCache = new Map();
    this._private__indices = [];
  }
  _internal_last() {
    if (this._internal_size() > 0) {
      return this._private__items[this._private__items.length - 1];
    } else {
      return null;
    }
  }
  _internal_firstIndex() {
    if (this._internal_size() > 0) {
      return this._private__indexAt(0);
    } else {
      return null;
    }
  }
  _internal_lastIndex() {
    if (this._internal_size() > 0) {
      return this._private__indexAt(this._private__items.length - 1);
    } else {
      return null;
    }
  }
  _internal_size() {
    return this._private__items.length;
  }
  _internal_isEmpty() {
    return this._internal_size() === 0;
  }
  _internal_contains(e) {
    return this._private__search(e, 0) !== null;
  }
  _internal_valueAt(e) {
    return this._internal_search(e);
  }
  _internal_search(e, n = 0) {
    const i = this._private__search(e, n);
    if (i === null) {
      return null;
    } else {
      return {
        ...this._private__valueAt(i),
        _internal_index: this._private__indexAt(i)
      };
    }
  }
  _internal_rows() {
    return this._private__items;
  }
  _internal_minMaxOnRangeCached(e, n, i) {
    if (this._internal_isEmpty()) {
      return null;
    }
    let r = null;
    for (const a of i) {
      const o = this._private__minMaxOnRangeCachedImpl(e, n, a);
      r = L1(r, o);
    }
    return r;
  }
  _internal_setData(e) {
    this._private__rowSearchCache.clear();
    this._private__minMaxCache.clear();
    this._private__items = e;
    this._private__indices = e.map(n => n._internal_index);
  }
  _internal_indices() {
    return this._private__indices;
  }
  _private__indexAt(e) {
    return this._private__items[e]._internal_index;
  }
  _private__valueAt(e) {
    return this._private__items[e];
  }
  _private__search(e, n) {
    const i = this._private__bsearch(e);
    if (i === null && n !== 0) {
      switch (n) {
        case -1:
          return this._private__searchNearestLeft(e);
        case 1:
          return this._private__searchNearestRight(e);
        default:
          throw new TypeError("Unknown search mode");
      }
    }
    return i;
  }
  _private__searchNearestLeft(e) {
    let n = this._private__lowerbound(e);
    if (n > 0) {
      n = n - 1;
    }
    if (n !== this._private__items.length && this._private__indexAt(n) < e) {
      return n;
    } else {
      return null;
    }
  }
  _private__searchNearestRight(e) {
    const n = this._private__upperbound(e);
    if (n !== this._private__items.length && e < this._private__indexAt(n)) {
      return n;
    } else {
      return null;
    }
  }
  _private__bsearch(e) {
    const n = this._private__lowerbound(e);
    if (n !== this._private__items.length && !(e < this._private__items[n]._internal_index)) {
      return n;
    } else {
      return null;
    }
  }
  _private__lowerbound(e) {
    return l_(this._private__items, e, (n, i) => n._internal_index < i);
  }
  _private__upperbound(e) {
    return HG(this._private__items, e, (n, i) => n._internal_index > i);
  }
  _private__plotMinMax(e, n, i) {
    let r = null;
    for (let a = e; a < n; a++) {
      const s = this._private__items[a]._internal_value[i];
      if (!Number.isNaN(s)) {
        if (r === null) {
          r = {
            _internal_min: s,
            _internal_max: s
          };
        } else {
          if (s < r._internal_min) {
            r._internal_min = s;
          }
          if (s > r._internal_max) {
            r._internal_max = s;
          }
        }
      }
    }
    return r;
  }
  _private__minMaxOnRangeCachedImpl(e, n, i) {
    if (this._internal_isEmpty()) {
      return null;
    }
    let r = null;
    const a = X(this._internal_firstIndex());
    const o = X(this._internal_lastIndex());
    const s = Math.max(e, a);
    const c = Math.min(n, o);
    const d = Math.ceil(s / Sd) * Sd;
    const u = Math.max(d, Math.floor(c / Sd) * Sd);
    {
      const p = this._private__lowerbound(s);
      const f = this._private__upperbound(Math.min(c, d, n));
      const m = this._private__plotMinMax(p, f, i);
      r = L1(r, m);
    }
    let h = this._private__minMaxCache.get(i);
    if (h === undefined) {
      h = new Map();
      this._private__minMaxCache.set(i, h);
    }
    for (let p = Math.max(d + 1, s); p < u; p += Sd) {
      const f = Math.floor(p / Sd);
      let m = h.get(f);
      if (m === undefined) {
        const g = this._private__lowerbound(f * Sd);
        const _ = this._private__upperbound((f + 1) * Sd - 1);
        m = this._private__plotMinMax(g, _, i);
        h.set(f, m);
      }
      r = L1(r, m);
    }
    {
      const p = this._private__lowerbound(u);
      const f = this._private__upperbound(c);
      const m = this._private__plotMinMax(p, f, i);
      r = L1(r, m);
    }
    return r;
  }
}
function L1(t, e) {
  if (t === null) {
    return e;
  }
  if (e === null) {
    return t;
  }
  {
    const n = Math.min(t._internal_min, e._internal_min);
    const i = Math.max(t._internal_max, e._internal_max);
    return {
      _internal_min: n,
      _internal_max: i
    };
  }
}
function OE() {
  return new fpe();
}
const hk = {
  setLineStyle: ku
};
class mpe {
  constructor(e) {
    this._private__baseRenderer = e;
  }
  _internal_draw(e, n, i) {
    this._private__baseRenderer.draw(e, hk);
  }
  _internal_drawBackground(e, n, i) {
    this._private__baseRenderer.drawBackground?.(e, hk);
  }
}
class gpe {
  constructor(e) {
    this._private__cache = null;
    this._private__paneView = e;
  }
  _internal_renderer() {
    const e = this._private__paneView.renderer();
    if (e === null) {
      return null;
    }
    if (this._private__cache?._internal_base === e) {
      return this._private__cache._internal_wrapper;
    }
    const n = new mpe(e);
    this._private__cache = {
      _internal_base: e,
      _internal_wrapper: n
    };
    return n;
  }
  _internal_zOrder() {
    return this._private__paneView.zOrder?.() ?? "normal";
  }
}
class WG {
  constructor(e) {
    this._private__paneViewsCache = null;
    this._internal__primitive = e;
  }
  _internal_primitive() {
    return this._internal__primitive;
  }
  _internal_updateAllViews() {
    this._internal__primitive.updateAllViews?.();
  }
  _internal_paneViews() {
    const e = this._internal__primitive.paneViews?.() ?? [];
    if (this._private__paneViewsCache?._internal_base === e) {
      return this._private__paneViewsCache._internal_wrapper;
    }
    const n = e.map(i => new gpe(i));
    this._private__paneViewsCache = {
      _internal_base: e,
      _internal_wrapper: n
    };
    return n;
  }
  _internal_hitTest(e, n) {
    return this._internal__primitive.hitTest?.(e, n) ?? null;
  }
}
let _pe = class extends WG {
  _internal_labelPaneViews() {
    return [];
  }
};
class vpe {
  constructor(e) {
    this._private__baseRenderer = e;
  }
  _internal_draw(e, n, i) {
    this._private__baseRenderer.draw(e, hk);
  }
  _internal_drawBackground(e, n, i) {
    this._private__baseRenderer.drawBackground?.(e, hk);
  }
}
class M9 {
  constructor(e) {
    this._private__cache = null;
    this._private__paneView = e;
  }
  _internal_renderer() {
    const e = this._private__paneView.renderer();
    if (e === null) {
      return null;
    }
    if (this._private__cache?._internal_base === e) {
      return this._private__cache._internal_wrapper;
    }
    const n = new vpe(e);
    this._private__cache = {
      _internal_base: e,
      _internal_wrapper: n
    };
    return n;
  }
  _internal_zOrder() {
    return this._private__paneView.zOrder?.() ?? "normal";
  }
}
function VG(t) {
  return {
    _internal_text: t.text(),
    _internal_coordinate: t.coordinate(),
    _internal_fixedCoordinate: t.fixedCoordinate?.(),
    _internal_color: t.textColor(),
    _internal_background: t.backColor(),
    _internal_visible: t.visible?.() ?? true,
    _internal_tickVisible: t.tickVisible?.() ?? true
  };
}
class ype {
  constructor(e, n) {
    this._private__renderer = new OG();
    this._private__baseView = e;
    this._private__timeScale = n;
  }
  _internal_renderer() {
    this._private__renderer._internal_setData({
      _internal_width: this._private__timeScale._internal_width(),
      ...VG(this._private__baseView)
    });
    return this._private__renderer;
  }
}
class bpe extends iM {
  constructor(e, n) {
    super();
    this._private__baseView = e;
    this._private__priceScale = n;
  }
  _internal__updateRendererData(e, n, i) {
    const r = VG(this._private__baseView);
    i._internal_background = r._internal_background;
    e._internal_color = r._internal_color;
    const a = 2 / 12 * this._private__priceScale._internal_fontSize();
    i._internal_additionalPaddingTop = a;
    i._internal_additionalPaddingBottom = a;
    i._internal_coordinate = r._internal_coordinate;
    i._internal_fixedCoordinate = r._internal_fixedCoordinate;
    e._internal_text = r._internal_text;
    e._internal_visible = r._internal_visible;
    e._internal_tickVisible = r._internal_tickVisible;
  }
}
class wpe extends WG {
  constructor(e, n) {
    super(e);
    this._private__timeAxisViewsCache = null;
    this._private__priceAxisViewsCache = null;
    this._private__priceAxisPaneViewsCache = null;
    this._private__timeAxisPaneViewsCache = null;
    this._private__series = n;
  }
  _internal_timeAxisViews() {
    const e = this._internal__primitive.timeAxisViews?.() ?? [];
    if (this._private__timeAxisViewsCache?._internal_base === e) {
      return this._private__timeAxisViewsCache._internal_wrapper;
    }
    const n = this._private__series._internal_model()._internal_timeScale();
    const i = e.map(r => new ype(r, n));
    this._private__timeAxisViewsCache = {
      _internal_base: e,
      _internal_wrapper: i
    };
    return i;
  }
  _internal_priceAxisViews() {
    const e = this._internal__primitive.priceAxisViews?.() ?? [];
    if (this._private__priceAxisViewsCache?._internal_base === e) {
      return this._private__priceAxisViewsCache._internal_wrapper;
    }
    const n = this._private__series._internal_priceScale();
    const i = e.map(r => new bpe(r, n));
    this._private__priceAxisViewsCache = {
      _internal_base: e,
      _internal_wrapper: i
    };
    return i;
  }
  _internal_priceAxisPaneViews() {
    const e = this._internal__primitive.priceAxisPaneViews?.() ?? [];
    if (this._private__priceAxisPaneViewsCache?._internal_base === e) {
      return this._private__priceAxisPaneViewsCache._internal_wrapper;
    }
    const n = e.map(i => new M9(i));
    this._private__priceAxisPaneViewsCache = {
      _internal_base: e,
      _internal_wrapper: n
    };
    return n;
  }
  _internal_timeAxisPaneViews() {
    const e = this._internal__primitive.timeAxisPaneViews?.() ?? [];
    if (this._private__timeAxisPaneViewsCache?._internal_base === e) {
      return this._private__timeAxisPaneViewsCache._internal_wrapper;
    }
    const n = e.map(i => new M9(i));
    this._private__timeAxisPaneViewsCache = {
      _internal_base: e,
      _internal_wrapper: n
    };
    return n;
  }
  _internal_autoscaleInfo(e, n) {
    return this._internal__primitive.autoscaleInfo?.(e, n) ?? null;
  }
}
function BE(t, e, n, i) {
  t.forEach(r => {
    e(r).forEach(a => {
      if (a._internal_zOrder() === n) {
        i.push(a);
      }
    });
  });
}
function FE(t) {
  return t._internal_paneViews();
}
function Spe(t) {
  return t._internal_priceAxisPaneViews();
}
function xpe(t) {
  return t._internal_timeAxisPaneViews();
}
const kpe = ["Area", "Line", "Baseline"];
class oM extends upe {
  constructor(e, n, i, r, a) {
    super(e);
    this._private__data = OE();
    this._private__priceLineView = new npe(this);
    this._private__customPriceLines = [];
    this._private__baseHorizontalLineView = new Qhe(this);
    this._private__lastPriceAnimationPaneView = null;
    this._private__barColorerCache = null;
    this._private__animationTimeoutId = null;
    this._private__primitives = [];
    this._private__dataConflater = new dpe();
    this._private__conflationByFactorCache = new Map();
    this._private__customConflationReducer = null;
    this._private__options = i;
    this._private__seriesType = n;
    const o = new ipe(this);
    this._private__priceAxisViews = [o];
    this._private__panePriceAxisView = new UG(o, this, e);
    if (kpe.includes(this._private__seriesType)) {
      this._private__lastPriceAnimationPaneView = new tpe(this);
    }
    this._private__recreateFormatter();
    this._private__paneView = r(this, this._internal_model(), a);
    if (this._private__seriesType === "Custom") {
      const s = this._private__paneView;
      if (s._internal_conflationReducer) {
        this._internal_setCustomConflationReducer(s._internal_conflationReducer);
      }
    }
  }
  _internal_destroy() {
    if (this._private__animationTimeoutId !== null) {
      clearTimeout(this._private__animationTimeoutId);
    }
  }
  _internal_priceLineColor(e) {
    return this._private__options.priceLineColor || e;
  }
  _internal_lastValueData(e) {
    const n = {
      _internal_noData: true
    };
    const i = this._internal_priceScale();
    if (this._internal_model()._internal_timeScale()._internal_isEmpty() || i._internal_isEmpty() || this._private__data._internal_isEmpty()) {
      return n;
    }
    const r = this._internal_model()._internal_timeScale()._internal_visibleStrictRange();
    const a = this._internal_firstValue();
    if (r === null || a === null) {
      return n;
    }
    let o;
    let s;
    if (e) {
      const p = this._private__data._internal_last();
      if (p === null) {
        return n;
      }
      o = p;
      s = p._internal_index;
    } else {
      const p = this._private__data._internal_search(r._internal_right(), -1);
      if (p === null || (o = this._private__data._internal_valueAt(p._internal_index), o === null)) {
        return n;
      }
      s = p._internal_index;
    }
    const c = o._internal_value[3];
    const u = this._internal_barColorer()._internal_barStyle(s, {
      _internal_value: o
    });
    const h = i._internal_priceToCoordinate(c, a._internal_value);
    return {
      _internal_noData: false,
      _internal_price: c,
      _internal_text: i._internal_formatPrice(c, a._internal_value),
      _internal_formattedPriceAbsolute: i._internal_formatPriceAbsolute(c),
      _internal_formattedPricePercentage: i._internal_formatPricePercentage(c, a._internal_value),
      _internal_color: u._internal_barColor,
      _internal_coordinate: h,
      _internal_index: s
    };
  }
  _internal_barColorer() {
    if (this._private__barColorerCache !== null) {
      return this._private__barColorerCache;
    } else {
      this._private__barColorerCache = new ppe(this);
      return this._private__barColorerCache;
    }
  }
  _internal_options() {
    return this._private__options;
  }
  _internal_applyOptions(e) {
    const n = this._internal_model();
    const {
      priceScaleId: i,
      visible: r,
      priceFormat: a
    } = e;
    if (i !== undefined && i !== this._private__options.priceScaleId) {
      n._internal_moveSeriesToScale(this, i);
    }
    if (r !== undefined && r !== this._private__options.visible) {
      n._internal_invalidateVisibleSeries();
    }
    const o = e.conflationThresholdFactor !== undefined;
    sa(this._private__options, e);
    if (o) {
      this._private__conflationByFactorCache.clear();
      this._internal_model()._internal_lightUpdate();
    }
    if (a !== undefined) {
      this._private__recreateFormatter();
      n._internal_fullUpdate();
    }
    n._internal_updateSource(this);
    n._internal_updateCrosshair();
    this._private__paneView._internal_update("options");
  }
  _internal_setData(e, n) {
    this._private__data._internal_setData(e);
    this._private__conflationByFactorCache.clear();
    const r = this._internal_model()._internal_timeScale()._internal_options();
    if (r.enableConflation && r.precomputeConflationOnInit) {
      this._private__precomputeConflationLevels(r.precomputeConflationPriority);
    }
    this._private__paneView._internal_update("data");
    if (this._private__lastPriceAnimationPaneView !== null) {
      if (n && n._internal_lastBarUpdatedOrNewBarsAddedToTheRight) {
        this._private__lastPriceAnimationPaneView._internal_onNewRealtimeDataReceived();
      } else if (e.length === 0) {
        this._private__lastPriceAnimationPaneView._internal_onDataCleared();
      }
    }
    const a = this._internal_model()._internal_paneForSource(this);
    this._internal_model()._internal_recalculatePane(a);
    this._internal_model()._internal_updateSource(this);
    this._internal_model()._internal_updateCrosshair();
    this._internal_model()._internal_lightUpdate();
  }
  _internal_createPriceLine(e) {
    const n = new cpe(this, e);
    this._private__customPriceLines.push(n);
    this._internal_model()._internal_updateSource(this);
    return n;
  }
  _internal_removePriceLine(e) {
    const n = this._private__customPriceLines.indexOf(e);
    if (n !== -1) {
      this._private__customPriceLines.splice(n, 1);
    }
    this._internal_model()._internal_updateSource(this);
  }
  _internal_priceLines() {
    return this._private__customPriceLines;
  }
  _internal_seriesType() {
    return this._private__seriesType;
  }
  _internal_firstValue() {
    const e = this._internal_firstBar();
    if (e === null) {
      return null;
    } else {
      return {
        _internal_value: e._internal_value[3],
        _internal_timePoint: e._internal_time
      };
    }
  }
  _internal_firstBar() {
    const e = this._internal_model()._internal_timeScale()._internal_visibleStrictRange();
    if (e === null) {
      return null;
    }
    const n = e._internal_left();
    return this._private__data._internal_search(n, 1);
  }
  _internal_bars() {
    return this._private__data;
  }
  _internal_setCustomConflationReducer(e) {
    this._private__customConflationReducer = e;
    this._private__conflationByFactorCache.clear();
  }
  _internal_isConflationEnabled() {
    if (this._internal_model()._internal_timeScale()._internal_options().enableConflation) {
      return this._private__calculateConflationFactor() > 1;
    } else {
      return false;
    }
  }
  _internal_updateLastConflatedChunk(e) {
    if (!this._internal_isConflationEnabled()) {
      return;
    }
    const n = this._private__calculateConflationFactor();
    if (!this._private__conflationByFactorCache.has(n)) {
      return;
    }
    const i = this._private__seriesType === "Custom";
    const r = i && this._private__customConflationReducer || undefined;
    const a = i && this._private__paneView._internal_priceValueBuilder ? c => {
      const d = this._private__paneView;
      const u = c;
      const h = d._internal_priceValueBuilder(u);
      if (Array.isArray(h)) {
        return h;
      } else {
        return [typeof h == "number" ? h : 0];
      }
    } : undefined;
    const o = this._private__dataConflater._internal_updateLastConflatedChunk(this._private__data._internal_rows(), e, n, r, i, a);
    const s = OE();
    s._internal_setData(o);
    this._private__conflationByFactorCache.set(n, s);
  }
  _internal_conflatedBars() {
    const n = this._internal_model()._internal_timeScale()._internal_options().enableConflation;
    if (this._private__seriesType === "Custom" && this._private__customConflationReducer === null) {
      return this._private__data;
    }
    if (!n) {
      return this._private__data;
    }
    const i = this._private__calculateConflationFactor();
    const r = this._private__conflationByFactorCache.get(i);
    return r || (this._private__regenerateConflatedDataByFactor(i), this._private__conflationByFactorCache.get(i) ?? this._private__data);
  }
  _internal_dataAt(e) {
    const n = this._private__data._internal_valueAt(e);
    if (n === null) {
      return null;
    } else if (this._private__seriesType === "Bar" || this._private__seriesType === "Candlestick" || this._private__seriesType === "Custom") {
      return {
        _internal_open: n._internal_value[0],
        _internal_high: n._internal_value[1],
        _internal_low: n._internal_value[2],
        _internal_close: n._internal_value[3]
      };
    } else {
      return n._internal_value[3];
    }
  }
  _internal_topPaneViews(e) {
    const n = [];
    BE(this._private__primitives, FE, "top", n);
    const i = this._private__lastPriceAnimationPaneView;
    if (i !== null && !!i._internal_visible()) {
      if (this._private__animationTimeoutId === null && i._internal_animationActive()) {
        this._private__animationTimeoutId = setTimeout(() => {
          this._private__animationTimeoutId = null;
          this._internal_model()._internal_cursorUpdate();
        }, 0);
      }
      i._internal_invalidateStage();
      n.unshift(i);
    }
    return n;
  }
  _internal_paneViews() {
    const e = [];
    if (!this._private__isOverlay()) {
      e.push(this._private__baseHorizontalLineView);
    }
    e.push(this._private__paneView, this._private__priceLineView);
    const n = this._private__customPriceLines.map(i => i._internal_paneView());
    e.push(...n);
    BE(this._private__primitives, FE, "normal", e);
    return e;
  }
  _internal_bottomPaneViews() {
    return this._private__extractPaneViews(FE, "bottom");
  }
  _internal_pricePaneViews(e) {
    return this._private__extractPaneViews(Spe, e);
  }
  _internal_timePaneViews(e) {
    return this._private__extractPaneViews(xpe, e);
  }
  _internal_primitiveHitTest(e, n) {
    return this._private__primitives.map(i => i._internal_hitTest(e, n)).filter(i => i !== null);
  }
  _internal_labelPaneViews() {
    return [this._private__panePriceAxisView, ...this._private__customPriceLines.map(e => e._internal_labelPaneView())];
  }
  _internal_priceAxisViews(e, n) {
    if (n !== this._internal__priceScale && !this._private__isOverlay()) {
      return [];
    }
    const i = [...this._private__priceAxisViews];
    for (const r of this._private__customPriceLines) {
      i.push(r._internal_priceAxisView());
    }
    this._private__primitives.forEach(r => {
      i.push(...r._internal_priceAxisViews());
    });
    return i;
  }
  _internal_timeAxisViews() {
    const e = [];
    this._private__primitives.forEach(n => {
      e.push(...n._internal_timeAxisViews());
    });
    return e;
  }
  _internal_autoscaleInfo(e, n) {
    if (this._private__options.autoscaleInfoProvider !== undefined) {
      const i = this._private__options.autoscaleInfoProvider(() => {
        const r = this._private__autoscaleInfoImpl(e, n);
        if (r === null) {
          return null;
        } else {
          return r._internal_toRaw();
        }
      });
      return uk._internal_fromRaw(i);
    }
    return this._private__autoscaleInfoImpl(e, n);
  }
  _internal_base() {
    const e = this._private__options.priceFormat;
    return e.base ?? 1 / e.minMove;
  }
  _internal_formatter() {
    return this._private__formatter;
  }
  _internal_updateAllViews() {
    this._private__paneView._internal_update();
    for (const e of this._private__priceAxisViews) {
      e._internal_update();
    }
    for (const e of this._private__customPriceLines) {
      e._internal_update();
    }
    this._private__priceLineView._internal_update();
    this._private__baseHorizontalLineView._internal_update();
    this._private__lastPriceAnimationPaneView?._internal_update();
    this._private__primitives.forEach(e => e._internal_updateAllViews());
  }
  _internal_priceScale() {
    return X(super._internal_priceScale());
  }
  _internal_markerDataAtIndex(e) {
    if (this._private__seriesType !== "Line" && this._private__seriesType !== "Area" && this._private__seriesType !== "Baseline" || !this._private__options.crosshairMarkerVisible) {
      return null;
    }
    const i = this._private__data._internal_valueAt(e);
    if (i === null) {
      return null;
    }
    const r = i._internal_value[3];
    const a = this._private__markerRadius();
    const o = this._private__markerBorderColor();
    const s = this._private__markerBorderWidth();
    const c = this._private__markerBackgroundColor(e);
    return {
      _internal_price: r,
      _internal_radius: a,
      _internal_borderColor: o,
      _internal_borderWidth: s,
      _internal_backgroundColor: c
    };
  }
  _internal_title() {
    return this._private__options.title;
  }
  _internal_visible() {
    return this._private__options.visible;
  }
  _internal_attachPrimitive(e) {
    this._private__primitives.push(new wpe(e, this));
  }
  _internal_detachPrimitive(e) {
    this._private__primitives = this._private__primitives.filter(n => n._internal_primitive() !== e);
  }
  _internal_customSeriesPlotValuesBuilder() {
    if (this._private__seriesType === "Custom") {
      return e => this._private__paneView._internal_priceValueBuilder(e);
    }
  }
  _internal_customSeriesWhitespaceCheck() {
    if (this._private__seriesType === "Custom") {
      return e => this._private__paneView._internal_isWhitespace(e);
    }
  }
  _internal_fulfilledIndices() {
    return this._private__data._internal_indices();
  }
  _private__isOverlay() {
    const e = this._internal_priceScale();
    return !rM(e._internal_id());
  }
  _private__autoscaleInfoImpl(e, n) {
    if (!w0(e) || !w0(n) || this._private__data._internal_isEmpty()) {
      return null;
    }
    const i = this._private__seriesType === "Line" || this._private__seriesType === "Area" || this._private__seriesType === "Baseline" || this._private__seriesType === "Histogram" ? [3] : [2, 1];
    const r = this._private__data._internal_minMaxOnRangeCached(e, n, i);
    let a = r !== null ? new ar(r._internal_min, r._internal_max) : null;
    let o = null;
    if (this._internal_seriesType() === "Histogram") {
      const s = this._private__options.base;
      const c = new ar(s, s);
      a = a !== null ? a._internal_merge(c) : c;
    }
    this._private__primitives.forEach(s => {
      const c = s._internal_autoscaleInfo(e, n);
      if (c?.priceRange) {
        const d = new ar(c.priceRange.minValue, c.priceRange.maxValue);
        a = a !== null ? a._internal_merge(d) : d;
      }
      if (c?.margins) {
        o = c.margins;
      }
    });
    return new uk(a, o);
  }
  _private__markerRadius() {
    switch (this._private__seriesType) {
      case "Line":
      case "Area":
      case "Baseline":
        return this._private__options.crosshairMarkerRadius;
    }
    return 0;
  }
  _private__markerBorderColor() {
    switch (this._private__seriesType) {
      case "Line":
      case "Area":
      case "Baseline":
        {
          const e = this._private__options.crosshairMarkerBorderColor;
          if (e.length !== 0) {
            return e;
          }
        }
    }
    return null;
  }
  _private__markerBorderWidth() {
    switch (this._private__seriesType) {
      case "Line":
      case "Area":
      case "Baseline":
        return this._private__options.crosshairMarkerBorderWidth;
    }
    return 0;
  }
  _private__markerBackgroundColor(e) {
    switch (this._private__seriesType) {
      case "Line":
      case "Area":
      case "Baseline":
        {
          const n = this._private__options.crosshairMarkerBackgroundColor;
          if (n.length !== 0) {
            return n;
          }
        }
    }
    return this._internal_barColorer()._internal_barStyle(e)._internal_barColor;
  }
  _private__recreateFormatter() {
    switch (this._private__options.priceFormat.type) {
      case "custom":
        {
          const e = this._private__options.priceFormat.formatter;
          this._private__formatter = {
            format: e,
            formatTickmarks: this._private__options.priceFormat.tickmarksFormatter ?? (n => n.map(e))
          };
          break;
        }
      case "volume":
        {
          this._private__formatter = new jhe(this._private__options.priceFormat.precision);
          break;
        }
      case "percent":
        {
          this._private__formatter = new qG(this._private__options.priceFormat.precision);
          break;
        }
      default:
        {
          const e = Math.pow(10, this._private__options.priceFormat.precision);
          this._private__formatter = new aM(e, this._private__options.priceFormat.minMove * e);
        }
    }
    if (this._internal__priceScale !== null) {
      this._internal__priceScale._internal_updateFormatter();
    }
  }
  _private__extractPaneViews(e, n) {
    const i = [];
    BE(this._private__primitives, e, n, i);
    return i;
  }
  _private__calculateConflationFactor() {
    const {
      _internal_barSpacing: e,
      _internal_devicePixelRatio: n,
      _internal_effectiveSmoothing: i
    } = this._private__getConflationParams();
    return this._private__dataConflater._internal_calculateConflationLevelWithSmoothing(e, n, i);
  }
  _private__getConflationParams() {
    const e = this._internal_model()._internal_timeScale();
    const n = e._internal_barSpacing();
    const i = window.devicePixelRatio || 1;
    const r = e._internal_options().conflationThresholdFactor;
    const o = this._private__options.conflationThresholdFactor ?? r ?? 1;
    return {
      _internal_barSpacing: n,
      _internal_devicePixelRatio: i,
      _internal_effectiveSmoothing: o
    };
  }
  _private__buildConflatedListByFactor(e) {
    const n = this._private__data._internal_rows();
    let i;
    if (this._private__seriesType === "Custom" && this._private__customConflationReducer !== null) {
      const a = this._internal_customSeriesPlotValuesBuilder();
      if (!a) {
        throw new Error(ope._internal_missingPriceValueBuilder);
      }
      i = this._private__dataConflater._internal_conflateByFactor(n, e, this._private__customConflationReducer, true, o => a(o));
    } else {
      i = this._private__dataConflater._internal_conflateByFactor(n, e);
    }
    const r = OE();
    r._internal_setData(i);
    return r;
  }
  _private__regenerateConflatedDataByFactor(e) {
    const n = this._private__buildConflatedListByFactor(e);
    this._private__conflationByFactorCache.set(e, n);
  }
  _private__precomputeConflationLevels(e) {
    if (this._private__seriesType === "Custom" && (this._private__customConflationReducer === null || !this._internal_customSeriesPlotValuesBuilder())) {
      return;
    }
    this._private__conflationByFactorCache.clear();
    const n = this._internal_model()._internal_timeScale()._internal_possibleConflationFactors();
    for (const i of n) {
      const r = () => {
        this._private__precomputeConflationLevel(i);
      };
      const a = typeof window == "object" && window || typeof self == "object" && self;
      if (a?._internal_scheduler?._internal_postTask) {
        a._internal_scheduler._internal_postTask(() => {
          r();
        }, {
          _internal_priority: e
        });
      } else {
        Promise.resolve().then(() => r());
      }
    }
  }
  _private__precomputeConflationLevel(e) {
    if (this._private__conflationByFactorCache.has(e) || this._private__data._internal_rows().length === 0) {
      return;
    }
    const i = this._private__buildConflatedListByFactor(e);
    this._private__conflationByFactorCache.set(e, i);
  }
}
const Tpe = [3];
const Cpe = [0, 1, 2, 3];
class Mpe {
  constructor(e) {
    this._private__options = e;
  }
  _internal_align(e, n, i) {
    let r = e;
    if (this._private__options.mode === 0) {
      return r;
    }
    const a = i._internal_defaultPriceScale();
    const o = a._internal_firstValue();
    if (o === null) {
      return r;
    }
    const s = a._internal_priceToCoordinate(e, o);
    const d = i._internal_dataSources().filter(h => h instanceof oM).reduce((h, p) => {
      if (i._internal_isOverlay(p) || !p._internal_visible()) {
        return h;
      }
      const f = p._internal_priceScale();
      const m = p._internal_bars();
      if (f._internal_isEmpty() || !m._internal_contains(n)) {
        return h;
      }
      const g = m._internal_valueAt(n);
      if (g === null) {
        return h;
      }
      const _ = zd(p._internal_firstValue());
      const y = this._private__options.mode === 3 ? Cpe : Tpe;
      return h.concat(y.map(w => f._internal_priceToCoordinate(g._internal_value[w], _._internal_value)));
    }, []);
    if (d.length === 0) {
      return r;
    }
    d.sort((h, p) => Math.abs(h - s) - Math.abs(p - s));
    const u = d[0];
    r = a._internal_coordinateToPrice(u, o);
    return r;
  }
}
function pg(t, e, n) {
  return Math.min(Math.max(t, e), n);
}
function Ape(t) {
  if (t < 0) {
    return false;
  }
  if (t > 1000000000000000000) {
    return true;
  }
  for (let e = t; e > 1; e /= 10) {
    if (e % 10 !== 0) {
      return false;
    }
  }
  return true;
}
function R1(t, e, n) {
  return e - t <= n;
}
function Ipe(t, e, n) {
  return Math.abs(t - e) < n;
}
function Epe(t) {
  if (t.length < 1) {
    throw Error("array is empty");
  }
  let e = t[0];
  for (let n = 1; n < t.length; ++n) {
    if (t[n] < e) {
      e = t[n];
    }
  }
  return e;
}
function $pe(t) {
  const e = Math.ceil(t);
  if (e % 2 !== 0) {
    return e - 1;
  } else {
    return e;
  }
}
function j3(t) {
  const e = Math.ceil(t);
  if (e % 2 === 0) {
    return e - 1;
  } else {
    return e;
  }
}
class Ppe extends gl {
  constructor() {
    super(...arguments);
    this._private__data = null;
  }
  _internal_setData(e) {
    this._private__data = e;
  }
  _internal__drawImpl({
    context: e,
    bitmapSize: n,
    horizontalPixelRatio: i,
    verticalPixelRatio: r
  }) {
    if (this._private__data === null) {
      return;
    }
    const a = Math.max(1, Math.floor(i));
    e.lineWidth = a;
    Ahe(e, () => {
      const o = X(this._private__data);
      if (o._internal_vertLinesVisible) {
        e.strokeStyle = o._internal_vertLinesColor;
        ku(e, o._internal_vertLineStyle);
        e.beginPath();
        for (const s of o._internal_timeMarks) {
          const c = Math.round(s._internal_coord * i);
          e.moveTo(c, -a);
          e.lineTo(c, n.height + a);
        }
        e.stroke();
      }
      if (o._internal_horzLinesVisible) {
        e.strokeStyle = o._internal_horzLinesColor;
        ku(e, o._internal_horzLineStyle);
        e.beginPath();
        for (const s of o._internal_priceMarks) {
          const c = Math.round(s._internal_coord * r);
          e.moveTo(-a, c);
          e.lineTo(n.width + a, c);
        }
        e.stroke();
      }
    });
  }
}
class Lpe {
  constructor(e) {
    this._private__renderer = new Ppe();
    this._private__invalidated = true;
    this._private__pane = e;
  }
  _internal_update() {
    this._private__invalidated = true;
  }
  _internal_renderer() {
    if (this._private__invalidated) {
      const e = this._private__pane._internal_model()._internal_options().grid;
      const n = {
        _internal_horzLinesVisible: e.horzLines.visible,
        _internal_vertLinesVisible: e.vertLines.visible,
        _internal_horzLinesColor: e.horzLines.color,
        _internal_vertLinesColor: e.vertLines.color,
        _internal_horzLineStyle: e.horzLines.style,
        _internal_vertLineStyle: e.vertLines.style,
        _internal_priceMarks: this._private__pane._internal_defaultPriceScale()._internal_marks(),
        _internal_timeMarks: (this._private__pane._internal_model()._internal_timeScale()._internal_marks() || []).map(i => ({
          _internal_coord: i.coord
        }))
      };
      this._private__renderer._internal_setData(n);
      this._private__invalidated = false;
    }
    return this._private__renderer;
  }
}
class Rpe {
  constructor(e) {
    this._private__paneView = new Lpe(e);
  }
  _internal_paneView() {
    return this._private__paneView;
  }
}
const qE = {
  _internal_logicalOffset: 4,
  _internal_coordOffset: 0.0001
};
function Dpe(t, e) {
  if (e < 0) {
    t = -t;
  }
  return t / 100 * e + e;
}
function Jm(t, e) {
  const n = (t - e) * 100 / e;
  if (e < 0) {
    return -n;
  } else {
    return n;
  }
}
function Npe(t, e) {
  const n = Jm(t._internal_minValue(), e);
  const i = Jm(t._internal_maxValue(), e);
  return new ar(n, i);
}
function Ope(t, e) {
  t -= 100;
  if (e < 0) {
    t = -t;
  }
  return t / 100 * e + e;
}
function bb(t, e) {
  const n = (t - e) * 100 / e + 100;
  if (e < 0) {
    return -n;
  } else {
    return n;
  }
}
function Bpe(t, e) {
  const n = bb(t._internal_minValue(), e);
  const i = bb(t._internal_maxValue(), e);
  return new ar(n, i);
}
function pk(t, e) {
  const n = Math.abs(t);
  if (n < 1e-15) {
    return 0;
  }
  const i = Math.log10(n + e._internal_coordOffset) + e._internal_logicalOffset;
  if (t < 0) {
    return -i;
  } else {
    return i;
  }
}
function T0(t, e) {
  const n = Math.abs(t);
  if (n < 1e-15) {
    return 0;
  }
  const i = Math.pow(10, n - e._internal_logicalOffset) - e._internal_coordOffset;
  if (t < 0) {
    return -i;
  } else {
    return i;
  }
}
function py(t, e) {
  if (t === null) {
    return null;
  }
  const n = pk(t._internal_minValue(), e);
  const i = pk(t._internal_maxValue(), e);
  return new ar(n, i);
}
function Fpe(t, e) {
  if (t === null) {
    return false;
  }
  const n = T0(t._internal_minValue(), e);
  const i = T0(t._internal_maxValue(), e);
  return isFinite(n) && isFinite(i);
}
function eg(t, e) {
  if (t === null) {
    return null;
  }
  const n = T0(t._internal_minValue(), e);
  const i = T0(t._internal_maxValue(), e);
  return new ar(n, i);
}
function UE(t) {
  if (t === null) {
    return qE;
  }
  const e = Math.abs(t._internal_maxValue() - t._internal_minValue());
  if (e >= 1 || e < 1e-15) {
    return qE;
  }
  const n = Math.ceil(Math.abs(Math.log10(e)));
  const i = qE._internal_logicalOffset + n;
  const r = 1 / Math.pow(10, i);
  return {
    _internal_logicalOffset: i,
    _internal_coordOffset: r
  };
}
function qpe(t, e) {
  return t._internal_logicalOffset === e._internal_logicalOffset && t._internal_coordOffset === e._internal_coordOffset;
}
class zE {
  constructor(e, n) {
    this._private__base = e;
    this._private__integralDividers = n;
    if (Ape(this._private__base)) {
      this._private__fractionalDividers = [2, 2.5, 2];
    } else {
      this._private__fractionalDividers = [];
      for (let i = this._private__base; i !== 1;) {
        if (i % 2 === 0) {
          this._private__fractionalDividers.push(2);
          i /= 2;
        } else if (i % 5 === 0) {
          this._private__fractionalDividers.push(2, 2.5);
          i /= 5;
        } else {
          throw new Error("unexpected base");
        }
        if (this._private__fractionalDividers.length > 100) {
          throw new Error("something wrong with base");
        }
      }
    }
  }
  _internal_tickSpan(e, n, i) {
    const r = this._private__base === 0 ? 0 : 1 / this._private__base;
    let a = Math.pow(10, Math.max(0, Math.ceil(Math.log10(e - n))));
    let o = 0;
    let s = this._private__integralDividers[0];
    while (true) {
      const c = R1(a, r, 1e-14) && a > r + 1e-14;
      const d = R1(a, i * s, 1e-14);
      const u = R1(a, 1, 1e-14);
      if (!c || !d || !u) {
        break;
      }
      a /= s;
      s = this._private__integralDividers[++o % this._private__integralDividers.length];
    }
    if (a <= r + 1e-14) {
      a = r;
    }
    a = Math.max(1, a);
    if (this._private__fractionalDividers.length > 0 && Ipe(a, 1, 1e-14)) {
      o = 0;
      s = this._private__fractionalDividers[0];
      while (R1(a, i * s, 1e-14) && a > r + 1e-14) {
        a /= s;
        s = this._private__fractionalDividers[++o % this._private__fractionalDividers.length];
      }
    }
    return a;
  }
}
const Upe = 2.5;
class A9 {
  constructor(e, n, i, r) {
    this._private__marks = [];
    this._private__priceScale = e;
    this._private__base = n;
    this._private__coordinateToLogicalFunc = i;
    this._private__logicalToCoordinateFunc = r;
  }
  _internal_tickSpan(e, n) {
    if (e < n) {
      throw new Error("high < low");
    }
    const i = this._private__priceScale._internal_height();
    const r = this._private__tickMarkHeight();
    const a = (e - n) * r / i;
    const o = new zE(this._private__base, [2, 2.5, 2]);
    const s = new zE(this._private__base, [2, 2, 2.5]);
    const c = new zE(this._private__base, [2.5, 2, 2]);
    const d = [];
    d.push(o._internal_tickSpan(e, n, a), s._internal_tickSpan(e, n, a), c._internal_tickSpan(e, n, a));
    return Epe(d);
  }
  _internal_rebuildTickMarks() {
    const e = this._private__priceScale;
    const n = e._internal_firstValue();
    if (n === null) {
      this._private__marks = [];
      return;
    }
    const i = e._internal_height();
    const r = this._private__coordinateToLogicalFunc(i - 1, n);
    const a = this._private__coordinateToLogicalFunc(0, n);
    const o = this._private__priceScale._internal_options().entireTextOnly ? this._private__fontHeight() / 2 : 0;
    const s = o;
    const c = i - 1 - o;
    const d = Math.max(r, a);
    const u = Math.min(r, a);
    if (d === u) {
      this._private__marks = [];
      return;
    }
    const h = this._internal_tickSpan(d, u);
    this._private__updateMarks(n, h, d, u, s, c);
    if (e._internal_hasVisibleEdgeMarks() && this._private__shouldApplyEdgeMarks(h, u, d)) {
      const m = this._private__priceScale._internal_getEdgeMarksPadding();
      this._private__applyEdgeMarks(n, h, s, c, m, m * 2);
    }
    const p = this._private__marks.map(m => m._internal_logical);
    const f = this._private__priceScale._internal_formatLogicalTickmarks(p);
    for (let m = 0; m < this._private__marks.length; m++) {
      this._private__marks[m]._internal_label = f[m];
    }
  }
  _internal_marks() {
    return this._private__marks;
  }
  _private__fontHeight() {
    return this._private__priceScale._internal_fontSize();
  }
  _private__tickMarkHeight() {
    return Math.ceil(this._private__fontHeight() * Upe);
  }
  _private__updateMarks(e, n, i, r, a, o) {
    const s = this._private__marks;
    const c = this._private__priceScale;
    let d = i % n;
    d += d < 0 ? n : 0;
    const u = i >= r ? 1 : -1;
    let h = null;
    let p = 0;
    for (let f = i - d; f > r; f -= n) {
      const m = this._private__logicalToCoordinateFunc(f, e, true);
      if ((h === null || !(Math.abs(m - h) < this._private__tickMarkHeight())) && !(m < a) && !(m > o)) {
        if (p < s.length) {
          s[p]._internal_coord = m;
          s[p]._internal_label = c._internal_formatLogical(f);
          s[p]._internal_logical = f;
        } else {
          s.push({
            _internal_coord: m,
            _internal_label: c._internal_formatLogical(f),
            _internal_logical: f
          });
        }
        p++;
        h = m;
        if (c._internal_isLog()) {
          n = this._internal_tickSpan(f * u, r);
        }
      }
    }
    s.length = p;
  }
  _private__applyEdgeMarks(e, n, i, r, a, o) {
    const s = this._private__marks;
    const c = this._private__computeBoundaryPriceMark(e, i, a, o);
    const d = this._private__computeBoundaryPriceMark(e, r, -o, -a);
    const u = this._private__logicalToCoordinateFunc(0, e, true) - this._private__logicalToCoordinateFunc(n, e, true);
    if (s.length > 0 && s[0]._internal_coord - c._internal_coord < u / 2) {
      s.shift();
    }
    if (s.length > 0 && d._internal_coord - s[s.length - 1]._internal_coord < u / 2) {
      s.pop();
    }
    s.unshift(c);
    s.push(d);
  }
  _private__computeBoundaryPriceMark(e, n, i, r) {
    const a = (i + r) / 2;
    const o = this._private__coordinateToLogicalFunc(n + i, e);
    const s = this._private__coordinateToLogicalFunc(n + r, e);
    const c = Math.min(o, s);
    const d = Math.max(o, s);
    const u = Math.max(0.1, this._internal_tickSpan(d, c));
    const h = this._private__coordinateToLogicalFunc(n + a, e);
    const p = h - h % u;
    const f = this._private__logicalToCoordinateFunc(p, e, true);
    return {
      _internal_label: this._private__priceScale._internal_formatLogical(p),
      _internal_coord: f,
      _internal_logical: p
    };
  }
  _private__shouldApplyEdgeMarks(e, n, i) {
    let r = zd(this._private__priceScale._internal_priceRange());
    if (this._private__priceScale._internal_isLog()) {
      r = eg(r, this._private__priceScale._internal_getLogFormula());
    }
    return r._internal_minValue() - n < e && i - r._internal_maxValue() < e;
  }
}
function GG(t) {
  return t.slice().sort((e, n) => X(e._internal_zorder()) - X(n._internal_zorder()));
}
var Eo;
(function (t) {
  t[t.Normal = 0] = "Normal";
  t[t.Logarithmic = 1] = "Logarithmic";
  t[t.Percentage = 2] = "Percentage";
  t[t.IndexedTo100 = 3] = "IndexedTo100";
})(Eo ||= {});
const I9 = new qG();
const E9 = new aM(100, 1);
class zpe {
  constructor(e, n, i, r, a) {
    this._private__height = 0;
    this._private__internalHeightCache = null;
    this._private__priceRange = null;
    this._private__priceRangeSnapshot = null;
    this._private__invalidatedForRange = {
      _internal_isValid: false,
      _internal_visibleBars: null
    };
    this._private__isCustomPriceRange = false;
    this._private__marginAbove = 0;
    this._private__marginBelow = 0;
    this._private__onMarksChanged = new hn();
    this._private__modeChanged = new hn();
    this._private__dataSources = [];
    this._private__formatterSource = null;
    this._private__cachedOrderedSources = null;
    this._private__marksCache = null;
    this._private__scaleStartPoint = null;
    this._private__scrollStartPoint = null;
    this._private__formatter = E9;
    this._private__logFormula = UE(null);
    this._private__id = e;
    this._private__options = n;
    this._private__layoutOptions = i;
    this._private__localizationOptions = r;
    this._private__colorParser = a;
    this._private__markBuilder = new A9(this, 100, this._private__coordinateToLogical.bind(this), this._private__logicalToCoordinate.bind(this));
  }
  _internal_id() {
    return this._private__id;
  }
  _internal_options() {
    return this._private__options;
  }
  _internal_applyOptions(e) {
    sa(this._private__options, e);
    this._internal_updateFormatter();
    if (e.mode !== undefined) {
      this._internal_setMode({
        _internal_mode: e.mode
      });
    }
    if (e.scaleMargins !== undefined) {
      const n = Ir(e.scaleMargins.top);
      const i = Ir(e.scaleMargins.bottom);
      if (n < 0 || n > 1) {
        throw new Error(`Invalid top margin - expect value between 0 and 1, given=${n}`);
      }
      if (i < 0 || i > 1) {
        throw new Error(`Invalid bottom margin - expect value between 0 and 1, given=${i}`);
      }
      if (n + i > 1) {
        throw new Error(`Invalid margins - sum of margins must be less than 1, given=${n + i}`);
      }
      this._private__invalidateInternalHeightCache();
      this._private__marksCache = null;
    }
  }
  _internal_isAutoScale() {
    return this._private__options.autoScale;
  }
  _internal_isCustomPriceRange() {
    return this._private__isCustomPriceRange;
  }
  _internal_isLog() {
    return this._private__options.mode === 1;
  }
  _internal_isPercentage() {
    return this._private__options.mode === 2;
  }
  _internal_isIndexedTo100() {
    return this._private__options.mode === 3;
  }
  _internal_getLogFormula() {
    return this._private__logFormula;
  }
  _internal_mode() {
    return {
      _internal_autoScale: this._private__options.autoScale,
      _internal_isInverted: this._private__options.invertScale,
      _internal_mode: this._private__options.mode
    };
  }
  _internal_setMode(e) {
    const n = this._internal_mode();
    let i = null;
    if (e._internal_autoScale !== undefined) {
      this._private__options.autoScale = e._internal_autoScale;
    }
    if (e._internal_mode !== undefined) {
      this._private__options.mode = e._internal_mode;
      if (e._internal_mode === 2 || e._internal_mode === 3) {
        this._private__options.autoScale = true;
      }
      this._private__invalidatedForRange._internal_isValid = false;
    }
    if (n._internal_mode === 1 && e._internal_mode !== n._internal_mode) {
      if (Fpe(this._private__priceRange, this._private__logFormula)) {
        i = eg(this._private__priceRange, this._private__logFormula);
        if (i !== null) {
          this._internal_setPriceRange(i);
        }
      } else {
        this._private__options.autoScale = true;
      }
    }
    if (e._internal_mode === 1 && e._internal_mode !== n._internal_mode) {
      i = py(this._private__priceRange, this._private__logFormula);
      if (i !== null) {
        this._internal_setPriceRange(i);
      }
    }
    const r = n._internal_mode !== this._private__options.mode;
    if (r && (n._internal_mode === 2 || this._internal_isPercentage())) {
      this._internal_updateFormatter();
    }
    if (r && (n._internal_mode === 3 || this._internal_isIndexedTo100())) {
      this._internal_updateFormatter();
    }
    if (e._internal_isInverted !== undefined && n._internal_isInverted !== e._internal_isInverted) {
      this._private__options.invertScale = e._internal_isInverted;
      this._private__onIsInvertedChanged();
    }
    this._private__modeChanged._internal_fire(n, this._internal_mode());
  }
  _internal_modeChanged() {
    return this._private__modeChanged;
  }
  _internal_fontSize() {
    return this._private__layoutOptions.fontSize;
  }
  _internal_height() {
    return this._private__height;
  }
  _internal_setHeight(e) {
    if (this._private__height !== e) {
      this._private__height = e;
      this._private__invalidateInternalHeightCache();
      this._private__marksCache = null;
    }
  }
  _internal_internalHeight() {
    if (this._private__internalHeightCache) {
      return this._private__internalHeightCache;
    }
    const e = this._internal_height() - this._private__topMarginPx() - this._private__bottomMarginPx();
    this._private__internalHeightCache = e;
    return e;
  }
  _internal_priceRange() {
    this._private__makeSureItIsValid();
    return this._private__priceRange;
  }
  _internal_setPriceRange(e, n) {
    const i = this._private__priceRange;
    if (!!n || i === null && e !== null || i !== null && !i._internal_equals(e)) {
      this._private__marksCache = null;
      this._private__priceRange = e;
    }
  }
  _internal_setCustomPriceRange(e) {
    this._internal_setPriceRange(e);
    this._private__toggleCustomPriceRange(e !== null);
  }
  _internal_isEmpty() {
    this._private__makeSureItIsValid();
    return this._private__height === 0 || !this._private__priceRange || this._private__priceRange._internal_isEmpty();
  }
  _internal_invertedCoordinate(e) {
    if (this._internal_isInverted()) {
      return e;
    } else {
      return this._internal_height() - 1 - e;
    }
  }
  _internal_priceToCoordinate(e, n) {
    if (this._internal_isPercentage()) {
      e = Jm(e, n);
    } else if (this._internal_isIndexedTo100()) {
      e = bb(e, n);
    }
    return this._private__logicalToCoordinate(e, n);
  }
  _internal_pointsArrayToCoordinates(e, n, i) {
    this._private__makeSureItIsValid();
    const r = this._private__bottomMarginPx();
    const a = X(this._internal_priceRange());
    const o = a._internal_minValue();
    const s = a._internal_maxValue();
    const c = this._internal_internalHeight() - 1;
    const d = this._internal_isInverted();
    const u = c / (s - o);
    const h = i === undefined ? 0 : i.from;
    const p = i === undefined ? e.length : i.to;
    const f = this._private__getCoordinateTransformer();
    for (let m = h; m < p; m++) {
      const g = e[m];
      const _ = g._internal_price;
      if (isNaN(_)) {
        continue;
      }
      let y = _;
      if (f !== null) {
        y = f(g._internal_price, n);
      }
      const w = r + u * (y - o);
      const b = d ? w : this._private__height - 1 - w;
      g._internal_y = b;
    }
  }
  _internal_barPricesToCoordinates(e, n, i) {
    this._private__makeSureItIsValid();
    const r = this._private__bottomMarginPx();
    const a = X(this._internal_priceRange());
    const o = a._internal_minValue();
    const s = a._internal_maxValue();
    const c = this._internal_internalHeight() - 1;
    const d = this._internal_isInverted();
    const u = c / (s - o);
    const h = i === undefined ? 0 : i.from;
    const p = i === undefined ? e.length : i.to;
    const f = this._private__getCoordinateTransformer();
    for (let m = h; m < p; m++) {
      const g = e[m];
      let _ = g._internal_open;
      let y = g._internal_high;
      let w = g._internal_low;
      let b = g._internal_close;
      if (f !== null) {
        _ = f(g._internal_open, n);
        y = f(g._internal_high, n);
        w = f(g._internal_low, n);
        b = f(g._internal_close, n);
      }
      let S = r + u * (_ - o);
      let M = d ? S : this._private__height - 1 - S;
      g._internal_openY = M;
      S = r + u * (y - o);
      M = d ? S : this._private__height - 1 - S;
      g._internal_highY = M;
      S = r + u * (w - o);
      M = d ? S : this._private__height - 1 - S;
      g._internal_lowY = M;
      S = r + u * (b - o);
      M = d ? S : this._private__height - 1 - S;
      g._internal_closeY = M;
    }
  }
  _internal_coordinateToPrice(e, n) {
    const i = this._private__coordinateToLogical(e, n);
    return this._internal_logicalToPrice(i, n);
  }
  _internal_logicalToPrice(e, n) {
    let i = e;
    if (this._internal_isPercentage()) {
      i = Dpe(i, n);
    } else if (this._internal_isIndexedTo100()) {
      i = Ope(i, n);
    }
    return i;
  }
  _internal_dataSources() {
    return this._private__dataSources;
  }
  _internal_orderedSources() {
    this._private__cachedOrderedSources ||= GG(this._private__dataSources);
    return this._private__cachedOrderedSources;
  }
  _internal_addDataSource(e) {
    if (this._private__dataSources.indexOf(e) === -1) {
      this._private__dataSources.push(e);
      this._internal_updateFormatter();
      this._internal_invalidateSourcesCache();
    }
  }
  _internal_removeDataSource(e) {
    const n = this._private__dataSources.indexOf(e);
    if (n === -1) {
      throw new Error("source is not attached to scale");
    }
    this._private__dataSources.splice(n, 1);
    if (this._private__dataSources.length === 0) {
      this._internal_setMode({
        _internal_autoScale: true
      });
      this._internal_setPriceRange(null);
    }
    this._internal_updateFormatter();
    this._internal_invalidateSourcesCache();
  }
  _internal_firstValue() {
    let e = null;
    for (const n of this._private__dataSources) {
      const i = n._internal_firstValue();
      if (i !== null && (e === null || i._internal_timePoint < e._internal_timePoint)) {
        e = i;
      }
    }
    if (e === null) {
      return null;
    } else {
      return e._internal_value;
    }
  }
  _internal_isInverted() {
    return this._private__options.invertScale;
  }
  _internal_marks() {
    const e = this._internal_firstValue() === null;
    if (this._private__marksCache !== null && (e || this._private__marksCache._internal_firstValueIsNull === e)) {
      return this._private__marksCache._internal_marks;
    }
    this._private__markBuilder._internal_rebuildTickMarks();
    const n = this._private__markBuilder._internal_marks();
    this._private__marksCache = {
      _internal_marks: n,
      _internal_firstValueIsNull: e
    };
    this._private__onMarksChanged._internal_fire();
    return n;
  }
  _internal_onMarksChanged() {
    return this._private__onMarksChanged;
  }
  _internal_startScale(e) {
    if (!this._internal_isPercentage() && !this._internal_isIndexedTo100() && this._private__scaleStartPoint === null && this._private__priceRangeSnapshot === null && !this._internal_isEmpty()) {
      this._private__scaleStartPoint = this._private__height - e;
      this._private__priceRangeSnapshot = X(this._internal_priceRange())._internal_clone();
    }
  }
  _internal_scaleTo(e) {
    if (this._internal_isPercentage() || this._internal_isIndexedTo100() || this._private__scaleStartPoint === null) {
      return;
    }
    this._internal_setMode({
      _internal_autoScale: false
    });
    e = this._private__height - e;
    if (e < 0) {
      e = 0;
    }
    let n = (this._private__scaleStartPoint + (this._private__height - 1) * 0.2) / (e + (this._private__height - 1) * 0.2);
    const i = X(this._private__priceRangeSnapshot)._internal_clone();
    n = Math.max(n, 0.1);
    i._internal_scaleAroundCenter(n);
    this._internal_setPriceRange(i);
  }
  _internal_endScale() {
    if (!this._internal_isPercentage() && !this._internal_isIndexedTo100()) {
      this._private__scaleStartPoint = null;
      this._private__priceRangeSnapshot = null;
    }
  }
  _internal_startScroll(e) {
    if (!this._internal_isAutoScale() && this._private__scrollStartPoint === null && this._private__priceRangeSnapshot === null && !this._internal_isEmpty()) {
      this._private__scrollStartPoint = e;
      this._private__priceRangeSnapshot = X(this._internal_priceRange())._internal_clone();
    }
  }
  _internal_scrollTo(e) {
    if (this._internal_isAutoScale() || this._private__scrollStartPoint === null) {
      return;
    }
    const n = X(this._internal_priceRange())._internal_length() / (this._internal_internalHeight() - 1);
    let i = e - this._private__scrollStartPoint;
    if (this._internal_isInverted()) {
      i *= -1;
    }
    const r = i * n;
    const a = X(this._private__priceRangeSnapshot)._internal_clone();
    a._internal_shift(r);
    this._internal_setPriceRange(a, true);
    this._private__marksCache = null;
  }
  _internal_endScroll() {
    if (!this._internal_isAutoScale()) {
      if (this._private__scrollStartPoint !== null) {
        this._private__scrollStartPoint = null;
        this._private__priceRangeSnapshot = null;
      }
    }
  }
  _internal_formatter() {
    if (!this._private__formatter) {
      this._internal_updateFormatter();
    }
    return this._private__formatter;
  }
  _internal_formatPrice(e, n) {
    switch (this._private__options.mode) {
      case 2:
        return this._private__formatPercentage(Jm(e, n));
      case 3:
        return this._internal_formatter().format(bb(e, n));
      default:
        return this._private__formatPrice(e);
    }
  }
  _internal_formatLogical(e) {
    switch (this._private__options.mode) {
      case 2:
        return this._private__formatPercentage(e);
      case 3:
        return this._internal_formatter().format(e);
      default:
        return this._private__formatPrice(e);
    }
  }
  _internal_formatLogicalTickmarks(e) {
    switch (this._private__options.mode) {
      case 2:
        return this._private__formatPercentageTickmarks(e);
      case 3:
        return this._internal_formatter().formatTickmarks(e);
      default:
        return this._private__formatTickmarks(e);
    }
  }
  _internal_formatPriceAbsolute(e) {
    return this._private__formatPrice(e, X(this._private__formatterSource)._internal_formatter());
  }
  _internal_formatPricePercentage(e, n) {
    e = Jm(e, n);
    return this._private__formatPercentage(e, I9);
  }
  _internal_sourcesForAutoScale() {
    return this._private__dataSources;
  }
  _internal_recalculatePriceRange(e) {
    this._private__invalidatedForRange = {
      _internal_visibleBars: e,
      _internal_isValid: false
    };
  }
  _internal_updateAllViews() {
    this._private__dataSources.forEach(e => e._internal_updateAllViews());
  }
  _internal_hasVisibleEdgeMarks() {
    return this._private__options.ensureEdgeTickMarksVisible && this._internal_isAutoScale();
  }
  _internal_getEdgeMarksPadding() {
    return this._internal_fontSize() / 2;
  }
  _internal_updateFormatter() {
    this._private__marksCache = null;
    let e = Infinity;
    this._private__formatterSource = null;
    for (const i of this._private__dataSources) {
      if (i._internal_zorder() < e) {
        e = i._internal_zorder();
        this._private__formatterSource = i;
      }
    }
    let n = 100;
    if (this._private__formatterSource !== null) {
      n = Math.round(this._private__formatterSource._internal_base());
    }
    this._private__formatter = E9;
    if (this._internal_isPercentage()) {
      this._private__formatter = I9;
      n = 100;
    } else if (this._internal_isIndexedTo100()) {
      this._private__formatter = new aM(100, 1);
      n = 100;
    } else if (this._private__formatterSource !== null) {
      this._private__formatter = this._private__formatterSource._internal_formatter();
    }
    this._private__markBuilder = new A9(this, n, this._private__coordinateToLogical.bind(this), this._private__logicalToCoordinate.bind(this));
    this._private__markBuilder._internal_rebuildTickMarks();
  }
  _internal_invalidateSourcesCache() {
    this._private__cachedOrderedSources = null;
  }
  _internal_minMove() {
    if (this._private__formatterSource === null || this._internal_isPercentage() || this._internal_isIndexedTo100()) {
      return 1;
    } else {
      return 1 / this._private__formatterSource._internal_base();
    }
  }
  _internal_colorParser() {
    return this._private__colorParser;
  }
  _private__toggleCustomPriceRange(e) {
    this._private__isCustomPriceRange = e;
  }
  _private__topMarginPx() {
    if (this._internal_isInverted()) {
      return this._private__options.scaleMargins.bottom * this._internal_height() + this._private__marginBelow;
    } else {
      return this._private__options.scaleMargins.top * this._internal_height() + this._private__marginAbove;
    }
  }
  _private__bottomMarginPx() {
    if (this._internal_isInverted()) {
      return this._private__options.scaleMargins.top * this._internal_height() + this._private__marginAbove;
    } else {
      return this._private__options.scaleMargins.bottom * this._internal_height() + this._private__marginBelow;
    }
  }
  _private__makeSureItIsValid() {
    if (!this._private__invalidatedForRange._internal_isValid) {
      this._private__invalidatedForRange._internal_isValid = true;
      this._private__recalculatePriceRangeImpl();
    }
  }
  _private__invalidateInternalHeightCache() {
    this._private__internalHeightCache = null;
  }
  _private__logicalToCoordinate(e, n) {
    this._private__makeSureItIsValid();
    if (this._internal_isEmpty()) {
      return 0;
    }
    e = this._internal_isLog() && e ? pk(e, this._private__logFormula) : e;
    const i = X(this._internal_priceRange());
    const r = this._private__bottomMarginPx() + (this._internal_internalHeight() - 1) * (e - i._internal_minValue()) / i._internal_length();
    return this._internal_invertedCoordinate(r);
  }
  _private__coordinateToLogical(e, n) {
    this._private__makeSureItIsValid();
    if (this._internal_isEmpty()) {
      return 0;
    }
    const i = this._internal_invertedCoordinate(e);
    const r = X(this._internal_priceRange());
    const a = r._internal_minValue() + r._internal_length() * ((i - this._private__bottomMarginPx()) / (this._internal_internalHeight() - 1));
    if (this._internal_isLog()) {
      return T0(a, this._private__logFormula);
    } else {
      return a;
    }
  }
  _private__onIsInvertedChanged() {
    this._private__marksCache = null;
    this._private__markBuilder._internal_rebuildTickMarks();
  }
  _private__recalculatePriceRangeImpl() {
    if (this._internal_isCustomPriceRange() && !this._internal_isAutoScale()) {
      return;
    }
    const e = this._private__invalidatedForRange._internal_visibleBars;
    if (e === null) {
      return;
    }
    let n = null;
    const i = this._internal_sourcesForAutoScale();
    let r = 0;
    let a = 0;
    for (const o of i) {
      if (!o._internal_visible()) {
        continue;
      }
      const s = o._internal_firstValue();
      if (s === null) {
        continue;
      }
      const c = o._internal_autoscaleInfo(e._internal_left(), e._internal_right());
      let d = c && c._internal_priceRange();
      if (d !== null) {
        switch (this._private__options.mode) {
          case 1:
            d = py(d, this._private__logFormula);
            break;
          case 2:
            d = Npe(d, s._internal_value);
            break;
          case 3:
            d = Bpe(d, s._internal_value);
            break;
        }
        if (n === null) {
          n = d;
        } else {
          n = n._internal_merge(X(d));
        }
        if (c !== null) {
          const u = c._internal_margins();
          if (u !== null) {
            r = Math.max(r, u.above);
            a = Math.max(a, u.below);
          }
        }
      }
    }
    if (this._internal_hasVisibleEdgeMarks()) {
      r = Math.max(r, this._internal_getEdgeMarksPadding());
      a = Math.max(a, this._internal_getEdgeMarksPadding());
    }
    if (r !== this._private__marginAbove || a !== this._private__marginBelow) {
      this._private__marginAbove = r;
      this._private__marginBelow = a;
      this._private__marksCache = null;
      this._private__invalidateInternalHeightCache();
    }
    if (n !== null) {
      if (n._internal_minValue() === n._internal_maxValue()) {
        const o = this._internal_minMove() * 5;
        if (this._internal_isLog()) {
          n = eg(n, this._private__logFormula);
        }
        n = new ar(n._internal_minValue() - o, n._internal_maxValue() + o);
        if (this._internal_isLog()) {
          n = py(n, this._private__logFormula);
        }
      }
      if (this._internal_isLog()) {
        const o = eg(n, this._private__logFormula);
        const s = UE(o);
        if (!qpe(s, this._private__logFormula)) {
          const c = this._private__priceRangeSnapshot !== null ? eg(this._private__priceRangeSnapshot, this._private__logFormula) : null;
          this._private__logFormula = s;
          n = py(o, s);
          if (c !== null) {
            this._private__priceRangeSnapshot = py(c, s);
          }
        }
      }
      this._internal_setPriceRange(n);
    } else if (this._private__priceRange === null) {
      this._internal_setPriceRange(new ar(-0.5, 0.5));
      this._private__logFormula = UE(null);
    }
  }
  _private__getCoordinateTransformer() {
    if (this._internal_isPercentage()) {
      return Jm;
    } else if (this._internal_isIndexedTo100()) {
      return bb;
    } else if (this._internal_isLog()) {
      return e => pk(e, this._private__logFormula);
    } else {
      return null;
    }
  }
  _private__formatValue(e, n, i) {
    if (n === undefined) {
      if (i === undefined) {
        i = this._internal_formatter();
      }
      return i.format(e);
    } else {
      return n(e);
    }
  }
  _private__formatValues(e, n, i) {
    if (n === undefined) {
      if (i === undefined) {
        i = this._internal_formatter();
      }
      return i.formatTickmarks(e);
    } else {
      return n(e);
    }
  }
  _private__formatPrice(e, n) {
    return this._private__formatValue(e, this._private__localizationOptions.priceFormatter, n);
  }
  _private__formatTickmarks(e, n) {
    const i = this._private__localizationOptions.priceFormatter;
    return this._private__formatValues(e, this._private__localizationOptions.tickmarksPriceFormatter ?? (i ? r => r.map(i) : undefined), n);
  }
  _private__formatPercentage(e, n) {
    return this._private__formatValue(e, this._private__localizationOptions.percentageFormatter, n);
  }
  _private__formatPercentageTickmarks(e, n) {
    const i = this._private__localizationOptions.percentageFormatter;
    return this._private__formatValues(e, this._private__localizationOptions.tickmarksPercentageFormatter ?? (i ? r => r.map(i) : undefined), n);
  }
}
function $9(t) {
  return t instanceof oM;
}
const jG = 1;
const P9 = 30;
class KG {
  constructor(e, n) {
    this._private__dataSources = [];
    this._private__overlaySourcesByScaleId = new Map();
    this._private__height = 0;
    this._private__width = 0;
    this._private__stretchFactor = jG;
    this._private__cachedOrderedSources = null;
    this._private__preserveEmptyPane = false;
    this._private__destroyed = new hn();
    this._private__primitives = [];
    this._private__timeScale = e;
    this._private__model = n;
    this._private__grid = new Rpe(this);
    const i = n._internal_options();
    this._private__leftPriceScale = this._private__createPriceScale("left", i.leftPriceScale);
    this._private__rightPriceScale = this._private__createPriceScale("right", i.rightPriceScale);
    this._private__leftPriceScale._internal_modeChanged()._internal_subscribe(this._private__onPriceScaleModeChanged.bind(this, this._private__leftPriceScale), this);
    this._private__rightPriceScale._internal_modeChanged()._internal_subscribe(this._private__onPriceScaleModeChanged.bind(this, this._private__rightPriceScale), this);
    this._internal_applyScaleOptions(i);
  }
  _internal_applyScaleOptions(e) {
    if (e.leftPriceScale) {
      this._private__leftPriceScale._internal_applyOptions(e.leftPriceScale);
    }
    if (e.rightPriceScale) {
      this._private__rightPriceScale._internal_applyOptions(e.rightPriceScale);
    }
    if (e.localization) {
      this._private__leftPriceScale._internal_updateFormatter();
      this._private__rightPriceScale._internal_updateFormatter();
    }
    if (e.overlayPriceScales) {
      const n = Array.from(this._private__overlaySourcesByScaleId.values());
      for (const i of n) {
        const r = X(i[0]._internal_priceScale());
        r._internal_applyOptions(e.overlayPriceScales);
        if (e.localization) {
          r._internal_updateFormatter();
        }
      }
    }
  }
  _internal_priceScaleById(e) {
    switch (e) {
      case "left":
        return this._private__leftPriceScale;
      case "right":
        return this._private__rightPriceScale;
    }
    if (this._private__overlaySourcesByScaleId.has(e)) {
      return Ir(this._private__overlaySourcesByScaleId.get(e))[0]._internal_priceScale();
    } else {
      return null;
    }
  }
  _internal_destroy() {
    this._internal_model()._internal_priceScalesOptionsChanged()._internal_unsubscribeAll(this);
    this._private__leftPriceScale._internal_modeChanged()._internal_unsubscribeAll(this);
    this._private__rightPriceScale._internal_modeChanged()._internal_unsubscribeAll(this);
    this._private__dataSources.forEach(e => {
      if (e._internal_destroy) {
        e._internal_destroy();
      }
    });
    this._private__primitives = this._private__primitives.filter(e => {
      const n = e._internal_primitive();
      if (n.detached) {
        n.detached();
      }
      return false;
    });
    this._private__destroyed._internal_fire();
  }
  _internal_stretchFactor() {
    return this._private__stretchFactor;
  }
  _internal_setStretchFactor(e) {
    this._private__stretchFactor = e;
  }
  _internal_model() {
    return this._private__model;
  }
  _internal_width() {
    return this._private__width;
  }
  _internal_height() {
    return this._private__height;
  }
  _internal_setWidth(e) {
    this._private__width = e;
    this._internal_updateAllSources();
  }
  _internal_setHeight(e) {
    this._private__height = e;
    this._private__leftPriceScale._internal_setHeight(e);
    this._private__rightPriceScale._internal_setHeight(e);
    this._private__dataSources.forEach(n => {
      if (this._internal_isOverlay(n)) {
        const i = n._internal_priceScale();
        if (i !== null) {
          i._internal_setHeight(e);
        }
      }
    });
    this._internal_updateAllSources();
  }
  _internal_setPreserveEmptyPane(e) {
    this._private__preserveEmptyPane = e;
  }
  _internal_preserveEmptyPane() {
    return this._private__preserveEmptyPane;
  }
  _internal_series() {
    return this._private__dataSources.filter($9);
  }
  _internal_dataSources() {
    return this._private__dataSources;
  }
  _internal_isOverlay(e) {
    const n = e._internal_priceScale();
    if (n === null) {
      return true;
    } else {
      return this._private__leftPriceScale !== n && this._private__rightPriceScale !== n;
    }
  }
  _internal_addDataSource(e, n, i) {
    this._private__insertDataSource(e, n, i ? e._internal_zorder() : this._private__dataSources.length);
  }
  _internal_removeDataSource(e, n) {
    const i = this._private__dataSources.indexOf(e);
    qt(i !== -1, "removeDataSource: invalid data source");
    this._private__dataSources.splice(i, 1);
    if (!n) {
      this._private__dataSources.forEach((o, s) => o._internal_setZorder(s));
    }
    const r = X(e._internal_priceScale())._internal_id();
    if (this._private__overlaySourcesByScaleId.has(r)) {
      const o = Ir(this._private__overlaySourcesByScaleId.get(r));
      const s = o.indexOf(e);
      if (s !== -1) {
        o.splice(s, 1);
        if (o.length === 0) {
          this._private__overlaySourcesByScaleId.delete(r);
        }
      }
    }
    const a = e._internal_priceScale();
    if (a && a._internal_dataSources().indexOf(e) >= 0) {
      a._internal_removeDataSource(e);
      this._internal_recalculatePriceScale(a);
    }
    this._private__cachedOrderedSources = null;
  }
  _internal_priceScalePosition(e) {
    if (e === this._private__leftPriceScale) {
      return "left";
    } else if (e === this._private__rightPriceScale) {
      return "right";
    } else {
      return "overlay";
    }
  }
  _internal_leftPriceScale() {
    return this._private__leftPriceScale;
  }
  _internal_rightPriceScale() {
    return this._private__rightPriceScale;
  }
  _internal_startScalePrice(e, n) {
    e._internal_startScale(n);
  }
  _internal_scalePriceTo(e, n) {
    e._internal_scaleTo(n);
    this._internal_updateAllSources();
  }
  _internal_endScalePrice(e) {
    e._internal_endScale();
  }
  _internal_startScrollPrice(e, n) {
    e._internal_startScroll(n);
  }
  _internal_scrollPriceTo(e, n) {
    e._internal_scrollTo(n);
    this._internal_updateAllSources();
  }
  _internal_endScrollPrice(e) {
    e._internal_endScroll();
  }
  _internal_updateAllSources() {
    this._private__dataSources.forEach(e => {
      e._internal_updateAllViews();
    });
  }
  _internal_defaultPriceScale() {
    let e = null;
    if (this._private__model._internal_options().rightPriceScale.visible && this._private__rightPriceScale._internal_dataSources().length !== 0) {
      e = this._private__rightPriceScale;
    } else if (this._private__model._internal_options().leftPriceScale.visible && this._private__leftPriceScale._internal_dataSources().length !== 0) {
      e = this._private__leftPriceScale;
    } else if (this._private__dataSources.length !== 0) {
      e = this._private__dataSources[0]._internal_priceScale();
    }
    if (e === null) {
      e = this._private__rightPriceScale;
    }
    return e;
  }
  _internal_defaultVisiblePriceScale() {
    let e = null;
    if (this._private__model._internal_options().rightPriceScale.visible) {
      e = this._private__rightPriceScale;
    } else if (this._private__model._internal_options().leftPriceScale.visible) {
      e = this._private__leftPriceScale;
    }
    return e;
  }
  _internal_recalculatePriceScale(e) {
    if (e !== null && !!e._internal_isAutoScale()) {
      this._private__recalculatePriceScaleImpl(e);
    }
  }
  _internal_resetPriceScale(e) {
    const n = this._private__timeScale._internal_visibleStrictRange();
    e._internal_setMode({
      _internal_autoScale: true
    });
    if (n !== null) {
      e._internal_recalculatePriceRange(n);
    }
    this._internal_updateAllSources();
  }
  _internal_momentaryAutoScale() {
    this._private__recalculatePriceScaleImpl(this._private__leftPriceScale);
    this._private__recalculatePriceScaleImpl(this._private__rightPriceScale);
  }
  _internal_recalculate() {
    this._internal_recalculatePriceScale(this._private__leftPriceScale);
    this._internal_recalculatePriceScale(this._private__rightPriceScale);
    this._private__dataSources.forEach(e => {
      if (this._internal_isOverlay(e)) {
        this._internal_recalculatePriceScale(e._internal_priceScale());
      }
    });
    this._internal_updateAllSources();
    this._private__model._internal_lightUpdate();
  }
  _internal_orderedSources() {
    if (this._private__cachedOrderedSources === null) {
      this._private__cachedOrderedSources = GG(this._private__dataSources);
    }
    return this._private__cachedOrderedSources;
  }
  _internal_setSeriesOrder(e, n) {
    n = pg(n, 0, this._private__dataSources.length - 1);
    const i = this._private__dataSources.indexOf(e);
    qt(i !== -1, "setSeriesOrder: invalid data source");
    this._private__dataSources.splice(i, 1);
    this._private__dataSources.splice(n, 0, e);
    this._private__dataSources.forEach((r, a) => r._internal_setZorder(a));
    this._private__cachedOrderedSources = null;
    for (const r of [this._private__leftPriceScale, this._private__rightPriceScale]) {
      r._internal_invalidateSourcesCache();
      r._internal_updateFormatter();
    }
    this._private__model._internal_lightUpdate();
  }
  _internal_orderedSeries() {
    return this._internal_orderedSources().filter($9);
  }
  _internal_onDestroyed() {
    return this._private__destroyed;
  }
  _internal_grid() {
    return this._private__grid;
  }
  _internal_attachPrimitive(e) {
    this._private__primitives.push(new _pe(e));
  }
  _internal_detachPrimitive(e) {
    this._private__primitives = this._private__primitives.filter(n => n._internal_primitive() !== e);
    if (e.detached) {
      e.detached();
    }
    this._private__model._internal_lightUpdate();
  }
  _internal_primitives() {
    return this._private__primitives;
  }
  _internal_primitiveHitTest(e, n) {
    return this._private__primitives.map(i => i._internal_hitTest(e, n)).filter(i => i !== null);
  }
  _private__recalculatePriceScaleImpl(e) {
    const n = e._internal_sourcesForAutoScale();
    if (n && n.length > 0 && !this._private__timeScale._internal_isEmpty()) {
      const i = this._private__timeScale._internal_visibleStrictRange();
      if (i !== null) {
        e._internal_recalculatePriceRange(i);
      }
    }
    e._internal_updateAllViews();
  }
  _private__insertDataSource(e, n, i) {
    let r = this._internal_priceScaleById(n);
    if (r === null) {
      r = this._private__createPriceScale(n, this._private__model._internal_options().overlayPriceScales);
    }
    this._private__dataSources.splice(i, 0, e);
    if (!rM(n)) {
      const a = this._private__overlaySourcesByScaleId.get(n) || [];
      a.push(e);
      this._private__overlaySourcesByScaleId.set(n, a);
    }
    e._internal_setZorder(i);
    r._internal_addDataSource(e);
    e._internal_setPriceScale(r);
    this._internal_recalculatePriceScale(r);
    this._private__cachedOrderedSources = null;
  }
  _private__onPriceScaleModeChanged(e, n, i) {
    if (n._internal_mode !== i._internal_mode) {
      this._private__recalculatePriceScaleImpl(e);
    }
  }
  _private__createPriceScale(e, n) {
    const i = {
      visible: true,
      autoScale: true,
      ...ec(n)
    };
    const r = new zpe(e, i, this._private__model._internal_options().layout, this._private__model._internal_options().localization, this._private__model._internal_colorParser());
    r._internal_setHeight(this._internal_height());
    return r;
  }
}
function Hpe(t, e) {
  return !e || t === "top" && e !== "top" || t === "normal" && e === "bottom";
}
function Wpe(t, e, n) {
  let i;
  let r;
  for (const a of t) {
    const o = a._internal_primitiveHitTest?.(e, n) ?? [];
    for (const s of o) {
      if (Hpe(s.zOrder, i?.zOrder)) {
        i = s;
        r = a;
      }
    }
  }
  if (!i || !r) {
    return null;
  } else {
    return {
      _internal_hit: i,
      _internal_source: r
    };
  }
}
function D1(t) {
  return {
    _internal_source: t._internal_source,
    _internal_object: {
      _internal_externalId: t._internal_hit.externalId
    },
    _internal_cursorStyle: t._internal_hit.cursorStyle
  };
}
function Vpe(t, e, n, i) {
  for (const r of t) {
    const a = r._internal_renderer(i);
    if (a !== null && a._internal_hitTest) {
      const o = a._internal_hitTest(e, n);
      if (o !== null) {
        return {
          _internal_view: r,
          _internal_object: o
        };
      }
    }
  }
  return null;
}
function Gpe(t) {
  return t._internal_paneViews !== undefined;
}
function YG(t, e, n) {
  const i = [t, ...t._internal_orderedSources()];
  const r = Wpe(i, e, n);
  if (r?._internal_hit.zOrder === "top") {
    return D1(r);
  }
  for (const a of i) {
    if (r && r._internal_source === a && r._internal_hit.zOrder !== "bottom" && !r._internal_hit.isBackground) {
      return D1(r);
    }
    if (Gpe(a)) {
      const o = Vpe(a._internal_paneViews(t), e, n, t);
      if (o !== null) {
        return {
          _internal_source: a,
          _internal_view: o._internal_view,
          _internal_object: o._internal_object
        };
      }
    }
    if (r && r._internal_source === a && r._internal_hit.zOrder !== "bottom" && r._internal_hit.isBackground) {
      return D1(r);
    }
  }
  if (r?._internal_hit) {
    return D1(r);
  } else {
    return null;
  }
}
class jpe {
  constructor(e, n, i = 50) {
    this._private__actualSize = 0;
    this._private__usageTick = 1;
    this._private__oldestTick = 1;
    this._private__cache = new Map();
    this._private__tick2Labels = new Map();
    this._private__format = e;
    this._private__horzScaleBehavior = n;
    this._private__maxSize = i;
  }
  _internal_format(e) {
    const n = e.time;
    const i = this._private__horzScaleBehavior.cacheKey(n);
    const r = this._private__cache.get(i);
    if (r !== undefined) {
      return r._internal_string;
    }
    if (this._private__actualSize === this._private__maxSize) {
      const o = this._private__tick2Labels.get(this._private__oldestTick);
      this._private__tick2Labels.delete(this._private__oldestTick);
      this._private__cache.delete(Ir(o));
      this._private__oldestTick++;
      this._private__actualSize--;
    }
    const a = this._private__format(e);
    this._private__cache.set(i, {
      _internal_string: a,
      _internal_tick: this._private__usageTick
    });
    this._private__tick2Labels.set(this._private__usageTick, i);
    this._private__actualSize++;
    this._private__usageTick++;
    return a;
  }
}
class fg {
  constructor(e, n) {
    qt(e <= n, "right should be >= left");
    this._private__left = e;
    this._private__right = n;
  }
  _internal_left() {
    return this._private__left;
  }
  _internal_right() {
    return this._private__right;
  }
  _internal_count() {
    return this._private__right - this._private__left + 1;
  }
  _internal_contains(e) {
    return this._private__left <= e && e <= this._private__right;
  }
  _internal_equals(e) {
    return this._private__left === e._internal_left() && this._private__right === e._internal_right();
  }
}
function L9(t, e) {
  if (t === null || e === null) {
    return t === e;
  } else {
    return t._internal_equals(e);
  }
}
class Kpe {
  constructor() {
    this._private__marksByWeight = new Map();
    this._private__cache = null;
    this._private__uniformDistribution = false;
  }
  _internal_setUniformDistribution(e) {
    this._private__uniformDistribution = e;
    this._private__cache = null;
  }
  _internal_setTimeScalePoints(e, n) {
    this._private__removeMarksSinceIndex(n);
    this._private__cache = null;
    for (let i = n; i < e.length; ++i) {
      const r = e[i];
      let a = this._private__marksByWeight.get(r.timeWeight);
      if (a === undefined) {
        a = [];
        this._private__marksByWeight.set(r.timeWeight, a);
      }
      a.push({
        index: i,
        time: r.time,
        weight: r.timeWeight,
        originalTime: r.originalTime
      });
    }
  }
  _internal_build(e, n, i, r, a) {
    const o = Math.ceil(n / e);
    if (this._private__cache === null || this._private__cache._internal_maxIndexesPerMark !== o || a !== this._private__cache._internal_indicesWithDataId || i !== this._private__cache._internal_checkIndicesForData) {
      this._private__cache = {
        _internal_indicesWithDataId: a,
        _internal_checkIndicesForData: i,
        _internal_marks: this._private__buildMarksImpl(o, i, r),
        _internal_maxIndexesPerMark: o
      };
    }
    return this._private__cache._internal_marks;
  }
  _private__removeMarksSinceIndex(e) {
    if (e === 0) {
      this._private__marksByWeight.clear();
      return;
    }
    const n = [];
    this._private__marksByWeight.forEach((i, r) => {
      if (e <= i[0].index) {
        n.push(r);
      } else {
        i.splice(l_(i, e, a => a.index < e), Infinity);
      }
    });
    for (const i of n) {
      this._private__marksByWeight.delete(i);
    }
  }
  _private__buildMarksImpl(e, n, i) {
    let r = [];
    const a = o => !n || i.has(o.index);
    for (const o of Array.from(this._private__marksByWeight.keys()).sort((s, c) => c - s)) {
      if (!this._private__marksByWeight.get(o)) {
        continue;
      }
      const s = r;
      r = [];
      const c = s.length;
      let d = 0;
      const u = Ir(this._private__marksByWeight.get(o));
      const h = u.length;
      let p = Infinity;
      let f = -Infinity;
      for (let m = 0; m < h; m++) {
        const g = u[m];
        const _ = g.index;
        while (d < c) {
          const y = s[d];
          const w = y.index;
          if (w < _ && a(y)) {
            d++;
            r.push(y);
            f = w;
            p = Infinity;
          } else {
            p = w;
            break;
          }
        }
        if (p - _ >= e && _ - f >= e && a(g)) {
          r.push(g);
          f = _;
        } else if (this._private__uniformDistribution) {
          return s;
        }
      }
      for (; d < c; d++) {
        if (a(s[d])) {
          r.push(s[d]);
        }
      }
    }
    return r;
  }
}
class mg {
  constructor(e) {
    this._private__logicalRange = e;
  }
  _internal_strictRange() {
    if (this._private__logicalRange === null) {
      return null;
    } else {
      return new fg(Math.floor(this._private__logicalRange._internal_left()), Math.ceil(this._private__logicalRange._internal_right()));
    }
  }
  _internal_logicalRange() {
    return this._private__logicalRange;
  }
  static _internal_invalid() {
    return new mg(null);
  }
}
const R9 = 8;
function Ype(t, e) {
  if (t.weight > e.weight) {
    return t;
  } else {
    return e;
  }
}
class Xpe {
  constructor(e, n, i, r) {
    this._private__width = 0;
    this._private__baseIndexOrNull = null;
    this._private__points = [];
    this._private__scrollStartPoint = null;
    this._private__scaleStartPoint = null;
    this._private__tickMarks = new Kpe();
    this._private__formattedByWeight = new Map();
    this._private__visibleRange = mg._internal_invalid();
    this._private__visibleRangeInvalidated = true;
    this._private__visibleBarsChanged = new hn();
    this._private__logicalRangeChanged = new hn();
    this._private__optionsApplied = new hn();
    this._private__commonTransitionStartState = null;
    this._private__timeMarksCache = null;
    this._private__indicesWithData = new Map();
    this._private__indicesWithDataUpdateId = -1;
    this._private__labels = [];
    this._private__conflationFactor = 1;
    this._private__options = n;
    this._private__localizationOptions = i;
    this._private__rightOffset = n.rightOffset;
    this._private__barSpacing = n.barSpacing;
    this._private__model = e;
    this._private__checkRightOffsetPixels(n);
    this._private__horzScaleBehavior = r;
    this._private__updateDateTimeFormatter();
    this._private__tickMarks._internal_setUniformDistribution(n.uniformDistribution);
    this._private__updateConflationFactor();
    this._internal_recalculateIndicesWithData();
  }
  _internal_options() {
    return this._private__options;
  }
  _internal_applyLocalizationOptions(e) {
    sa(this._private__localizationOptions, e);
    this._private__invalidateTickMarks();
    this._private__updateDateTimeFormatter();
  }
  _internal_applyOptions(e, n) {
    sa(this._private__options, e);
    if (this._private__options.fixLeftEdge) {
      this._private__doFixLeftEdge();
    }
    if (this._private__options.fixRightEdge) {
      this._private__doFixRightEdge();
    }
    if (e.barSpacing !== undefined) {
      this._private__model._internal_setBarSpacing(e.barSpacing);
    }
    if (e.rightOffset !== undefined) {
      this._private__model._internal_setRightOffset(e.rightOffset);
    }
    this._private__checkRightOffsetPixels(e);
    if (e.minBarSpacing !== undefined || e.maxBarSpacing !== undefined) {
      this._private__model._internal_setBarSpacing(e.barSpacing ?? this._private__barSpacing);
    }
    if (e.ignoreWhitespaceIndices !== undefined && e.ignoreWhitespaceIndices !== this._private__options.ignoreWhitespaceIndices) {
      this._internal_recalculateIndicesWithData();
    }
    this._private__invalidateTickMarks();
    this._private__updateDateTimeFormatter();
    if (e.enableConflation !== undefined || e.conflationThresholdFactor !== undefined) {
      this._private__updateConflationFactor();
    }
    this._private__optionsApplied._internal_fire();
  }
  _internal_indexToTime(e) {
    return this._private__points[e]?.time ?? null;
  }
  _internal_indexToTimeScalePoint(e) {
    return this._private__points[e] ?? null;
  }
  _internal_timeToIndex(e, n) {
    if (this._private__points.length < 1) {
      return null;
    }
    if (this._private__horzScaleBehavior.key(e) > this._private__horzScaleBehavior.key(this._private__points[this._private__points.length - 1].time)) {
      if (n) {
        return this._private__points.length - 1;
      } else {
        return null;
      }
    }
    const i = l_(this._private__points, this._private__horzScaleBehavior.key(e), (r, a) => this._private__horzScaleBehavior.key(r.time) < a);
    if (this._private__horzScaleBehavior.key(e) < this._private__horzScaleBehavior.key(this._private__points[i].time)) {
      if (n) {
        return i;
      } else {
        return null;
      }
    } else {
      return i;
    }
  }
  _internal_isEmpty() {
    return this._private__width === 0 || this._private__points.length === 0 || this._private__baseIndexOrNull === null;
  }
  _internal_hasPoints() {
    return this._private__points.length > 0;
  }
  _internal_visibleStrictRange() {
    this._private__updateVisibleRange();
    return this._private__visibleRange._internal_strictRange();
  }
  _internal_visibleLogicalRange() {
    this._private__updateVisibleRange();
    return this._private__visibleRange._internal_logicalRange();
  }
  _internal_visibleTimeRange() {
    const e = this._internal_visibleStrictRange();
    if (e === null) {
      return null;
    }
    const n = {
      from: e._internal_left(),
      to: e._internal_right()
    };
    return this._internal_timeRangeForLogicalRange(n);
  }
  _internal_timeRangeForLogicalRange(e) {
    const n = Math.round(e.from);
    const i = Math.round(e.to);
    const r = X(this._private__firstIndex());
    const a = X(this._private__lastIndex());
    return {
      from: X(this._internal_indexToTimeScalePoint(Math.max(r, n))),
      to: X(this._internal_indexToTimeScalePoint(Math.min(a, i)))
    };
  }
  _internal_logicalRangeForTimeRange(e) {
    return {
      from: X(this._internal_timeToIndex(e.from, true)),
      to: X(this._internal_timeToIndex(e.to, true))
    };
  }
  _internal_width() {
    return this._private__width;
  }
  _internal_setWidth(e) {
    if (!isFinite(e) || e <= 0 || this._private__width === e) {
      return;
    }
    const n = this._internal_visibleLogicalRange();
    const i = this._private__width;
    this._private__width = e;
    this._private__visibleRangeInvalidated = true;
    if (this._private__options.lockVisibleTimeRangeOnResize && i !== 0) {
      const r = this._private__barSpacing * e / i;
      this._private__barSpacing = r;
    }
    if (this._private__options.fixLeftEdge && n !== null && n._internal_left() <= 0) {
      const r = i - e;
      this._private__rightOffset -= Math.round(r / this._private__barSpacing) + 1;
      this._private__visibleRangeInvalidated = true;
    }
    this._private__correctBarSpacing();
    this._private__correctOffset();
  }
  _internal_indexToCoordinate(e) {
    if (this._internal_isEmpty() || !w0(e)) {
      return 0;
    }
    const i = this._internal_baseIndex() + this._private__rightOffset - e;
    return this._private__width - (i + 0.5) * this._private__barSpacing - 1;
  }
  _internal_indexesToCoordinates(e, n) {
    const i = this._internal_baseIndex();
    const r = n === undefined ? 0 : n.from;
    const a = n === undefined ? e.length : n.to;
    for (let o = r; o < a; o++) {
      const s = e[o]._internal_time;
      const c = i + this._private__rightOffset - s;
      const d = this._private__width - (c + 0.5) * this._private__barSpacing - 1;
      e[o]._internal_x = d;
    }
  }
  _internal_coordinateToIndex(e, n) {
    const i = Math.ceil(this._private__coordinateToFloatIndex(e));
    if (!n || !this._private__options.ignoreWhitespaceIndices || this._private__shouldConsiderIndex(i)) {
      return i;
    } else {
      return this._private__findNearestIndexWithData(i);
    }
  }
  _internal_setRightOffset(e) {
    this._private__visibleRangeInvalidated = true;
    this._private__rightOffset = e;
    this._private__correctOffset();
    this._private__model._internal_recalculateAllPanes();
    this._private__model._internal_lightUpdate();
  }
  _internal_barSpacing() {
    return this._private__barSpacing;
  }
  _internal_setBarSpacing(e) {
    const n = this._private__barSpacing;
    this._private__setBarSpacing(e);
    if (this._private__options.rightOffsetPixels !== undefined && n !== 0) {
      const i = this._private__rightOffset * n / this._private__barSpacing;
      this._private__rightOffset = i;
    }
    this._private__correctOffset();
    this._private__model._internal_recalculateAllPanes();
    this._private__model._internal_lightUpdate();
  }
  _internal_rightOffset() {
    return this._private__rightOffset;
  }
  _internal_marks() {
    if (this._internal_isEmpty()) {
      return null;
    }
    if (this._private__timeMarksCache !== null) {
      return this._private__timeMarksCache;
    }
    const e = this._private__barSpacing;
    const a = (this._private__model._internal_options().layout.fontSize + 4) * 5 / R9 * (this._private__options.tickMarkMaxCharacterLength || R9);
    const o = Math.round(a / e);
    const s = X(this._internal_visibleStrictRange());
    const c = Math.max(s._internal_left(), s._internal_left() - o);
    const d = Math.max(s._internal_right(), s._internal_right() - o);
    const u = this._private__tickMarks._internal_build(e, a, this._private__options.ignoreWhitespaceIndices, this._private__indicesWithData, this._private__indicesWithDataUpdateId);
    const h = this._private__firstIndex() + o;
    const p = this._private__lastIndex() - o;
    const f = this._private__isAllScalingAndScrollingDisabled();
    const m = this._private__options.fixLeftEdge || f;
    const g = this._private__options.fixRightEdge || f;
    let _ = 0;
    for (const y of u) {
      if (!(c <= y.index) || !(y.index <= d)) {
        continue;
      }
      let w;
      if (_ < this._private__labels.length) {
        w = this._private__labels[_];
        w.coord = this._internal_indexToCoordinate(y.index);
        w.label = this._private__formatLabel(y);
        w.weight = y.weight;
      } else {
        w = {
          needAlignCoordinate: false,
          coord: this._internal_indexToCoordinate(y.index),
          label: this._private__formatLabel(y),
          weight: y.weight
        };
        this._private__labels.push(w);
      }
      if (this._private__barSpacing > a / 2 && !f) {
        w.needAlignCoordinate = false;
      } else {
        w.needAlignCoordinate = m && y.index <= h || g && y.index >= p;
      }
      _++;
    }
    this._private__labels.length = _;
    this._private__timeMarksCache = this._private__labels;
    return this._private__labels;
  }
  _internal_restoreDefault() {
    this._private__visibleRangeInvalidated = true;
    this._internal_setBarSpacing(this._private__options.barSpacing);
    let e;
    if (this._private__options.rightOffsetPixels !== undefined) {
      e = this._private__options.rightOffsetPixels / this._internal_barSpacing();
    } else {
      e = this._private__options.rightOffset;
    }
    this._internal_setRightOffset(e);
  }
  _internal_setBaseIndex(e) {
    this._private__visibleRangeInvalidated = true;
    this._private__baseIndexOrNull = e;
    this._private__correctOffset();
    this._private__doFixLeftEdge();
  }
  _internal_zoom(e, n) {
    const i = this._private__coordinateToFloatIndex(e);
    const r = this._internal_barSpacing();
    const a = r + n * (r / 10);
    this._internal_setBarSpacing(a);
    if (!this._private__options.rightBarStaysOnScroll) {
      this._internal_setRightOffset(this._internal_rightOffset() + (i - this._private__coordinateToFloatIndex(e)));
    }
  }
  _internal_startScale(e) {
    if (this._private__scrollStartPoint) {
      this._internal_endScroll();
    }
    if (this._private__scaleStartPoint === null && this._private__commonTransitionStartState === null) {
      if (!this._internal_isEmpty()) {
        this._private__scaleStartPoint = e;
        this._private__saveCommonTransitionsStartState();
      }
    }
  }
  _internal_scaleTo(e) {
    if (this._private__commonTransitionStartState === null) {
      return;
    }
    const n = pg(this._private__width - e, 0, this._private__width);
    const i = pg(this._private__width - X(this._private__scaleStartPoint), 0, this._private__width);
    if (n !== 0 && i !== 0) {
      this._internal_setBarSpacing(this._private__commonTransitionStartState._internal_barSpacing * n / i);
    }
  }
  _internal_endScale() {
    if (this._private__scaleStartPoint !== null) {
      this._private__scaleStartPoint = null;
      this._private__clearCommonTransitionsStartState();
    }
  }
  _internal_startScroll(e) {
    if (this._private__scrollStartPoint === null && this._private__commonTransitionStartState === null && !this._internal_isEmpty()) {
      this._private__scrollStartPoint = e;
      this._private__saveCommonTransitionsStartState();
    }
  }
  _internal_scrollTo(e) {
    if (this._private__scrollStartPoint === null) {
      return;
    }
    const n = (this._private__scrollStartPoint - e) / this._internal_barSpacing();
    this._private__rightOffset = X(this._private__commonTransitionStartState)._internal_rightOffset + n;
    this._private__visibleRangeInvalidated = true;
    this._private__correctOffset();
  }
  _internal_endScroll() {
    if (this._private__scrollStartPoint !== null) {
      this._private__scrollStartPoint = null;
      this._private__clearCommonTransitionsStartState();
    }
  }
  _internal_scrollToRealTime() {
    this._internal_scrollToOffsetAnimated(this._private__options.rightOffset);
  }
  _internal_scrollToOffsetAnimated(e, n = 400) {
    if (!isFinite(e)) {
      throw new RangeError("offset is required and must be finite number");
    }
    if (!isFinite(n) || n <= 0) {
      throw new RangeError("animationDuration (optional) must be finite positive number");
    }
    const i = this._private__rightOffset;
    const r = performance.now();
    this._private__model._internal_setTimeScaleAnimation({
      _internal_finished: a => (a - r) / n >= 1,
      _internal_getPosition: a => {
        const o = (a - r) / n;
        if (o >= 1) {
          return e;
        } else {
          return i + (e - i) * o;
        }
      }
    });
  }
  _internal_update(e, n) {
    this._private__visibleRangeInvalidated = true;
    this._private__points = e;
    this._private__tickMarks._internal_setTimeScalePoints(e, n);
    this._private__correctOffset();
  }
  _internal_visibleBarsChanged() {
    return this._private__visibleBarsChanged;
  }
  _internal_logicalRangeChanged() {
    return this._private__logicalRangeChanged;
  }
  _internal_optionsApplied() {
    return this._private__optionsApplied;
  }
  _internal_baseIndex() {
    return this._private__baseIndexOrNull || 0;
  }
  _internal_setVisibleRange(e, n) {
    const i = e._internal_count();
    const r = n && this._private__options.rightOffsetPixels || 0;
    this._private__setBarSpacing((this._private__width - r) / i);
    this._private__rightOffset = e._internal_right() - this._internal_baseIndex();
    if (n) {
      this._private__rightOffset = r ? r / this._internal_barSpacing() : this._private__options.rightOffset;
    }
    this._private__correctOffset();
    this._private__visibleRangeInvalidated = true;
    this._private__model._internal_recalculateAllPanes();
    this._private__model._internal_lightUpdate();
  }
  _internal_fitContent() {
    const e = this._private__firstIndex();
    const n = this._private__lastIndex();
    if (e === null || n === null) {
      return;
    }
    const i = !this._private__options.rightOffsetPixels && this._private__options.rightOffset || 0;
    this._internal_setVisibleRange(new fg(e, n + i), true);
  }
  _internal_setLogicalRange(e) {
    const n = new fg(e.from, e.to);
    this._internal_setVisibleRange(n);
  }
  _internal_formatDateTime(e) {
    if (this._private__localizationOptions.timeFormatter !== undefined) {
      return this._private__localizationOptions.timeFormatter(e.originalTime);
    } else {
      return this._private__horzScaleBehavior.formatHorzItem(e.time);
    }
  }
  _internal_recalculateIndicesWithData() {
    if (!this._private__options.ignoreWhitespaceIndices) {
      return;
    }
    this._private__indicesWithData.clear();
    const e = this._private__model._internal_serieses();
    for (const n of e) {
      for (const i of n._internal_fulfilledIndices()) {
        this._private__indicesWithData.set(i, true);
      }
    }
    this._private__indicesWithDataUpdateId++;
  }
  _internal_conflationFactor() {
    return this._private__conflationFactor;
  }
  _internal_possibleConflationFactors() {
    const n = 1 / (window.devicePixelRatio || 1);
    const i = this._private__options.minBarSpacing;
    if (i >= n) {
      return [1];
    }
    const r = [1];
    let a = 2;
    const o = 512;
    while (a <= o) {
      const s = n / a;
      if (i < s) {
        r.push(a);
      }
      a *= 2;
    }
    return r;
  }
  _private__isAllScalingAndScrollingDisabled() {
    const e = this._private__model._internal_options().handleScroll;
    const n = this._private__model._internal_options().handleScale;
    return !e.horzTouchDrag && !e.mouseWheel && !e.pressedMouseMove && !e.vertTouchDrag && !n.axisDoubleClickReset.time && !n.axisPressedMouseMove.time && !n.mouseWheel && !n.pinch;
  }
  _private__firstIndex() {
    if (this._private__points.length === 0) {
      return null;
    } else {
      return 0;
    }
  }
  _private__lastIndex() {
    if (this._private__points.length === 0) {
      return null;
    } else {
      return this._private__points.length - 1;
    }
  }
  _private__rightOffsetForCoordinate(e) {
    return (this._private__width - 1 - e) / this._private__barSpacing;
  }
  _private__coordinateToFloatIndex(e) {
    const n = this._private__rightOffsetForCoordinate(e);
    const r = this._internal_baseIndex() + this._private__rightOffset - n;
    return Math.round(r * 1000000) / 1000000;
  }
  _private__setBarSpacing(e) {
    const n = this._private__barSpacing;
    this._private__barSpacing = e;
    this._private__correctBarSpacing();
    if (n !== this._private__barSpacing) {
      this._private__visibleRangeInvalidated = true;
      this._private__resetTimeMarksCache();
      this._private__updateConflationFactor();
    }
  }
  _private__updateVisibleRange() {
    if (!this._private__visibleRangeInvalidated) {
      return;
    }
    this._private__visibleRangeInvalidated = false;
    if (this._internal_isEmpty()) {
      this._private__setVisibleRange(mg._internal_invalid());
      return;
    }
    const e = this._internal_baseIndex();
    const n = this._private__width / this._private__barSpacing;
    const i = this._private__rightOffset + e;
    const r = i - n + 1;
    const a = new fg(r, i);
    this._private__setVisibleRange(new mg(a));
  }
  _private__correctBarSpacing() {
    const e = pg(this._private__barSpacing, this._private__minBarSpacing(), this._private__maxBarSpacing());
    if (this._private__barSpacing !== e) {
      this._private__barSpacing = e;
      this._private__visibleRangeInvalidated = true;
    }
  }
  _private__maxBarSpacing() {
    if (this._private__options.maxBarSpacing > 0) {
      return this._private__options.maxBarSpacing;
    } else {
      return this._private__width * 0.5;
    }
  }
  _private__minBarSpacing() {
    if (this._private__options.fixLeftEdge && this._private__options.fixRightEdge && this._private__points.length !== 0) {
      return this._private__width / this._private__points.length;
    } else {
      return this._private__options.minBarSpacing;
    }
  }
  _private__updateConflationFactor() {
    if (!this._private__options.enableConflation) {
      this._private__conflationFactor = 1;
      return;
    }
    const e = window.devicePixelRatio || 1;
    const n = this._private__options.conflationThresholdFactor ?? 1;
    const i = 1 / e * n;
    if (this._private__barSpacing >= i) {
      this._private__conflationFactor = 1;
      return;
    }
    const r = i / this._private__barSpacing;
    const a = Math.pow(2, Math.floor(Math.log2(r)));
    this._private__conflationFactor = Math.min(a, 512);
  }
  _private__correctOffset() {
    const e = this._private__minRightOffset();
    if (e !== null && this._private__rightOffset < e) {
      this._private__rightOffset = e;
      this._private__visibleRangeInvalidated = true;
    }
    const n = this._private__maxRightOffset();
    if (this._private__rightOffset > n) {
      this._private__rightOffset = n;
      this._private__visibleRangeInvalidated = true;
    }
  }
  _private__minRightOffset() {
    const e = this._private__firstIndex();
    const n = this._private__baseIndexOrNull;
    if (e === null || n === null) {
      return null;
    }
    const i = this._private__options.fixLeftEdge ? this._private__width / this._private__barSpacing : Math.min(2, this._private__points.length);
    return e - n - 1 + i;
  }
  _private__maxRightOffset() {
    if (this._private__options.fixRightEdge) {
      return 0;
    } else {
      return this._private__width / this._private__barSpacing - Math.min(2, this._private__points.length);
    }
  }
  _private__saveCommonTransitionsStartState() {
    this._private__commonTransitionStartState = {
      _internal_barSpacing: this._internal_barSpacing(),
      _internal_rightOffset: this._internal_rightOffset()
    };
  }
  _private__clearCommonTransitionsStartState() {
    this._private__commonTransitionStartState = null;
  }
  _private__formatLabel(e) {
    let n = this._private__formattedByWeight.get(e.weight);
    if (n === undefined) {
      n = new jpe(i => this._private__formatLabelImpl(i), this._private__horzScaleBehavior);
      this._private__formattedByWeight.set(e.weight, n);
    }
    return n._internal_format(e);
  }
  _private__formatLabelImpl(e) {
    return this._private__horzScaleBehavior.formatTickmark(e, this._private__localizationOptions);
  }
  _private__setVisibleRange(e) {
    const n = this._private__visibleRange;
    this._private__visibleRange = e;
    if (!L9(n._internal_strictRange(), this._private__visibleRange._internal_strictRange())) {
      this._private__visibleBarsChanged._internal_fire();
    }
    if (!L9(n._internal_logicalRange(), this._private__visibleRange._internal_logicalRange())) {
      this._private__logicalRangeChanged._internal_fire();
    }
    this._private__resetTimeMarksCache();
  }
  _private__resetTimeMarksCache() {
    this._private__timeMarksCache = null;
  }
  _private__invalidateTickMarks() {
    this._private__resetTimeMarksCache();
    this._private__formattedByWeight.clear();
  }
  _private__updateDateTimeFormatter() {
    this._private__horzScaleBehavior.updateFormatter(this._private__localizationOptions);
  }
  _private__doFixLeftEdge() {
    if (!this._private__options.fixLeftEdge) {
      return;
    }
    const e = this._private__firstIndex();
    if (e === null) {
      return;
    }
    const n = this._internal_visibleStrictRange();
    if (n === null) {
      return;
    }
    const i = n._internal_left() - e;
    if (i < 0) {
      const r = this._private__rightOffset - i - 1;
      this._internal_setRightOffset(r);
    }
    this._private__correctBarSpacing();
  }
  _private__doFixRightEdge() {
    this._private__correctOffset();
    this._private__correctBarSpacing();
  }
  _private__shouldConsiderIndex(e) {
    if (this._private__options.ignoreWhitespaceIndices) {
      return this._private__indicesWithData.get(e) || false;
    } else {
      return true;
    }
  }
  _private__findNearestIndexWithData(e) {
    const n = Qpe(e);
    const i = this._private__lastIndex();
    while (i) {
      const r = n.next().value;
      if (this._private__indicesWithData.get(r)) {
        return r;
      }
      if (r < 0 || r > i) {
        break;
      }
    }
    return e;
  }
  _private__checkRightOffsetPixels(e) {
    if (e.rightOffsetPixels !== undefined) {
      const n = e.rightOffsetPixels / (e.barSpacing || this._private__barSpacing);
      this._private__model._internal_setRightOffset(n);
    }
  }
}
function* Qpe(t) {
  const e = Math.round(t);
  const n = e < t;
  let i = 1;
  while (true) {
    if (n) {
      yield e + i;
      yield e - i;
    } else {
      yield e - i;
      yield e + i;
    }
    i++;
  }
}
function Zpe(t) {
  return t instanceof KG;
}
class Jpe {
  constructor(e, n, i) {
    this._private__panes = [];
    this._private__serieses = [];
    this._private__visibleSerieses = null;
    this._private__width = 0;
    this._private__hoveredSource = null;
    this._private__priceScalesOptionsChanged = new hn();
    this._private__crosshairMoved = new hn();
    this._private__gradientColorsCache = null;
    this._private__invalidateHandler = e;
    this._private__options = n;
    this._private__horzScaleBehavior = i;
    this._private__colorParser = new Phe(this._private__options.layout.colorParsers);
    this._private__rendererOptionsProvider = new Ihe(this);
    this._private__timeScale = new Xpe(this, n.timeScale, this._private__options.localization, i);
    this._private__crosshair = new Vhe(this, n.crosshair);
    this._private__magnet = new Mpe(n.crosshair);
    if (n.addDefaultPane) {
      this._private__getOrCreatePane(0);
      this._private__panes[0]._internal_setStretchFactor(jG * 2);
    }
    this._private__backgroundTopColor = this._private__getBackgroundColor(0);
    this._private__backgroundBottomColor = this._private__getBackgroundColor(1);
  }
  _internal_fullUpdate() {
    this._private__invalidate(ci._internal_full());
  }
  _internal_lightUpdate() {
    this._private__invalidate(ci._internal_light());
  }
  _internal_cursorUpdate() {
    this._private__invalidate(new ci(1));
  }
  _internal_updateSource(e) {
    const n = this._private__invalidationMaskForSource(e);
    this._private__invalidate(n);
  }
  _internal_hoveredSource() {
    return this._private__hoveredSource;
  }
  _internal_setHoveredSource(e) {
    if (this._private__hoveredSource?._internal_source === e?._internal_source && this._private__hoveredSource?._internal_object?._internal_externalId === e?._internal_object?._internal_externalId) {
      return;
    }
    const n = this._private__hoveredSource;
    this._private__hoveredSource = e;
    if (n !== null) {
      this._internal_updateSource(n._internal_source);
    }
    if (e !== null && e._internal_source !== n?._internal_source) {
      this._internal_updateSource(e._internal_source);
    }
  }
  _internal_options() {
    return this._private__options;
  }
  _internal_applyOptions(e) {
    sa(this._private__options, e);
    this._private__panes.forEach(n => n._internal_applyScaleOptions(e));
    if (e.timeScale !== undefined) {
      this._private__timeScale._internal_applyOptions(e.timeScale);
    }
    if (e.localization !== undefined) {
      this._private__timeScale._internal_applyLocalizationOptions(e.localization);
    }
    if (e.leftPriceScale || e.rightPriceScale) {
      this._private__priceScalesOptionsChanged._internal_fire();
    }
    this._private__backgroundTopColor = this._private__getBackgroundColor(0);
    this._private__backgroundBottomColor = this._private__getBackgroundColor(1);
    this._internal_fullUpdate();
  }
  _internal_applyPriceScaleOptions(e, n, i = 0) {
    const r = this._private__panes[i];
    if (r === undefined) {
      throw new Error(`Trying to apply price scale options with incorrect pane index: ${i}`);
    }
    if (e === "left") {
      sa(this._private__options, {
        leftPriceScale: n
      });
      r._internal_applyScaleOptions({
        leftPriceScale: n
      });
      this._private__priceScalesOptionsChanged._internal_fire();
      this._internal_fullUpdate();
      return;
    } else if (e === "right") {
      sa(this._private__options, {
        rightPriceScale: n
      });
      r._internal_applyScaleOptions({
        rightPriceScale: n
      });
      this._private__priceScalesOptionsChanged._internal_fire();
      this._internal_fullUpdate();
      return;
    }
    const a = this._internal_findPriceScale(e, i);
    if (a === null) {
      throw new Error(`Trying to apply price scale options with incorrect ID: ${e}`);
    }
    a._internal_priceScale._internal_applyOptions(n);
    this._private__priceScalesOptionsChanged._internal_fire();
  }
  _internal_findPriceScale(e, n) {
    const i = this._private__panes[n];
    if (i === undefined) {
      return null;
    }
    const r = i._internal_priceScaleById(e);
    if (r !== null) {
      return {
        _internal_pane: i,
        _internal_priceScale: r
      };
    } else {
      return null;
    }
  }
  _internal_timeScale() {
    return this._private__timeScale;
  }
  _internal_panes() {
    return this._private__panes;
  }
  _internal_crosshairSource() {
    return this._private__crosshair;
  }
  _internal_crosshairMoved() {
    return this._private__crosshairMoved;
  }
  _internal_setPaneHeight(e, n) {
    e._internal_setHeight(n);
    this._internal_recalculateAllPanes();
  }
  _internal_setWidth(e) {
    this._private__width = e;
    this._private__timeScale._internal_setWidth(this._private__width);
    this._private__panes.forEach(n => n._internal_setWidth(e));
    this._internal_recalculateAllPanes();
  }
  _internal_removePane(e) {
    if (this._private__panes.length !== 1) {
      qt(e >= 0 && e < this._private__panes.length, "Invalid pane index");
      this._private__panes.splice(e, 1);
      this._internal_fullUpdate();
    }
  }
  _internal_changePanesHeight(e, n) {
    if (this._private__panes.length < 2) {
      return;
    }
    qt(e >= 0 && e < this._private__panes.length, "Invalid pane index");
    const i = this._private__panes[e];
    const r = this._private__panes.reduce((h, p) => h + p._internal_stretchFactor(), 0);
    const a = this._private__panes.reduce((h, p) => h + p._internal_height(), 0);
    const o = a - P9 * (this._private__panes.length - 1);
    n = Math.min(o, Math.max(P9, n));
    const s = r / a;
    const c = i._internal_height();
    i._internal_setStretchFactor(n * s);
    let d = n - c;
    let u = this._private__panes.length - 1;
    for (const h of this._private__panes) {
      if (h !== i) {
        const p = Math.min(o, Math.max(30, h._internal_height() - d / u));
        d -= h._internal_height() - p;
        u -= 1;
        const f = p * s;
        h._internal_setStretchFactor(f);
      }
    }
    this._internal_fullUpdate();
  }
  _internal_swapPanes(e, n) {
    qt(e >= 0 && e < this._private__panes.length && n >= 0 && n < this._private__panes.length, "Invalid pane index");
    const i = this._private__panes[e];
    const r = this._private__panes[n];
    this._private__panes[e] = r;
    this._private__panes[n] = i;
    this._internal_fullUpdate();
  }
  _internal_movePane(e, n) {
    qt(e >= 0 && e < this._private__panes.length && n >= 0 && n < this._private__panes.length, "Invalid pane index");
    if (e === n) {
      return;
    }
    const [i] = this._private__panes.splice(e, 1);
    this._private__panes.splice(n, 0, i);
    this._internal_fullUpdate();
  }
  _internal_startScalePrice(e, n, i) {
    e._internal_startScalePrice(n, i);
  }
  _internal_scalePriceTo(e, n, i) {
    e._internal_scalePriceTo(n, i);
    this._internal_updateCrosshair();
    this._private__invalidate(this._private__paneInvalidationMask(e, 2));
  }
  _internal_endScalePrice(e, n) {
    e._internal_endScalePrice(n);
    this._private__invalidate(this._private__paneInvalidationMask(e, 2));
  }
  _internal_startScrollPrice(e, n, i) {
    if (!n._internal_isAutoScale()) {
      e._internal_startScrollPrice(n, i);
    }
  }
  _internal_scrollPriceTo(e, n, i) {
    if (!n._internal_isAutoScale()) {
      e._internal_scrollPriceTo(n, i);
      this._internal_updateCrosshair();
      this._private__invalidate(this._private__paneInvalidationMask(e, 2));
    }
  }
  _internal_endScrollPrice(e, n) {
    if (!n._internal_isAutoScale()) {
      e._internal_endScrollPrice(n);
      this._private__invalidate(this._private__paneInvalidationMask(e, 2));
    }
  }
  _internal_resetPriceScale(e, n) {
    e._internal_resetPriceScale(n);
    this._private__invalidate(this._private__paneInvalidationMask(e, 2));
  }
  _internal_startScaleTime(e) {
    this._private__timeScale._internal_startScale(e);
  }
  _internal_zoomTime(e, n) {
    const i = this._internal_timeScale();
    if (i._internal_isEmpty() || n === 0) {
      return;
    }
    const r = i._internal_width();
    e = Math.max(1, Math.min(e, r));
    i._internal_zoom(e, n);
    this._internal_recalculateAllPanes();
  }
  _internal_scrollChart(e) {
    this._internal_startScrollTime(0);
    this._internal_scrollTimeTo(e);
    this._internal_endScrollTime();
  }
  _internal_scaleTimeTo(e) {
    this._private__timeScale._internal_scaleTo(e);
    this._internal_recalculateAllPanes();
  }
  _internal_endScaleTime() {
    this._private__timeScale._internal_endScale();
    this._internal_lightUpdate();
  }
  _internal_startScrollTime(e) {
    this._private__timeScale._internal_startScroll(e);
  }
  _internal_scrollTimeTo(e) {
    this._private__timeScale._internal_scrollTo(e);
    this._internal_recalculateAllPanes();
  }
  _internal_endScrollTime() {
    this._private__timeScale._internal_endScroll();
    this._internal_lightUpdate();
  }
  _internal_serieses() {
    return this._private__serieses;
  }
  _internal_visibleSerieses() {
    if (this._private__visibleSerieses === null) {
      this._private__visibleSerieses = this._private__serieses.filter(e => e._internal_visible());
    }
    return this._private__visibleSerieses;
  }
  _internal_invalidateVisibleSeries() {
    this._private__visibleSerieses = null;
  }
  _internal_setAndSaveCurrentPosition(e, n, i, r, a) {
    this._private__crosshair._internal_saveOriginCoord(e, n);
    let o = NaN;
    let s = this._private__timeScale._internal_coordinateToIndex(e, true);
    const c = this._private__timeScale._internal_visibleStrictRange();
    if (c !== null) {
      s = Math.min(Math.max(c._internal_left(), s), c._internal_right());
    }
    s = this._private__crosshair._internal_snapToVisibleSeriesIfNeeded(s);
    const d = r._internal_defaultPriceScale();
    const u = d._internal_firstValue();
    if (u !== null) {
      o = d._internal_coordinateToPrice(n, u);
    }
    o = this._private__magnet._internal_align(o, s, r);
    this._private__crosshair._internal_setPosition(s, o, r);
    this._internal_cursorUpdate();
    if (!a) {
      const h = YG(r, e, n);
      this._internal_setHoveredSource(h && {
        _internal_source: h._internal_source,
        _internal_object: h._internal_object,
        _internal_cursorStyle: h._internal_cursorStyle || null
      });
      this._private__crosshairMoved._internal_fire(this._private__crosshair._internal_appliedIndex(), {
        x: e,
        y: n
      }, i);
    }
  }
  _internal_setAndSaveSyntheticPosition(e, n, i) {
    const r = i._internal_defaultPriceScale();
    const a = r._internal_firstValue();
    const o = r._internal_priceToCoordinate(e, X(a));
    const s = this._private__timeScale._internal_timeToIndex(n, true);
    const c = this._private__timeScale._internal_indexToCoordinate(X(s));
    this._internal_setAndSaveCurrentPosition(c, o, null, i, true);
  }
  _internal_clearCurrentPosition(e) {
    this._internal_crosshairSource()._internal_clearPosition();
    this._internal_cursorUpdate();
    if (!e) {
      this._private__crosshairMoved._internal_fire(null, null, null);
    }
  }
  _internal_updateCrosshair() {
    if (this._VeluneBatchDepth) {
      this._VeluneBatchDirty = true;
      return;
    }
    const e = this._private__crosshair._internal_pane();
    if (e !== null) {
      const n = this._private__crosshair._internal_originCoordX();
      const i = this._private__crosshair._internal_originCoordY();
      this._internal_setAndSaveCurrentPosition(n, i, null, e);
    }
    this._private__crosshair._internal_updateAllViews();
  }
  _internal_updateTimeScale(e, n, i) {
    const r = this._private__timeScale._internal_indexToTime(0);
    if (n !== undefined && i !== undefined) {
      this._private__timeScale._internal_update(n, i);
    }
    const a = this._private__timeScale._internal_indexToTime(0);
    const o = this._private__timeScale._internal_baseIndex();
    const s = this._private__timeScale._internal_visibleStrictRange();
    if (s !== null && r !== null && a !== null) {
      const c = s._internal_contains(o);
      const d = this._private__horzScaleBehavior.key(r) > this._private__horzScaleBehavior.key(a);
      const h = e !== null && e > o && !d;
      const p = this._private__timeScale._internal_options().allowShiftVisibleRangeOnWhitespaceReplacement;
      const m = c && (i !== undefined || p) && this._private__timeScale._internal_options().shiftVisibleRangeOnNewBar;
      if (h && !m) {
        const g = e - o;
        this._private__timeScale._internal_setRightOffset(this._private__timeScale._internal_rightOffset() - g);
      }
    }
    this._private__timeScale._internal_setBaseIndex(e);
  }
  _internal_recalculatePane(e) {
    if (this._VeluneBatchDepth) {
      this._VeluneBatchDirty = true;
      return;
    }
    if (e !== null) {
      e._internal_recalculate();
    }
  }
  _internal_paneForSource(e) {
    if (Zpe(e)) {
      return e;
    }
    const n = this._private__panes.find(i => i._internal_orderedSources().includes(e));
    if (n === undefined) {
      return null;
    } else {
      return n;
    }
  }
  _internal_recalculateAllPanes() {
    if (this._VeluneBatchDepth) {
      this._VeluneBatchDirty = true;
      return;
    }
    this._private__panes.forEach(e => e._internal_recalculate());
    this._internal_updateCrosshair();
  }
  _internal_destroy() {
    this._private__panes.forEach(e => e._internal_destroy());
    this._private__panes.length = 0;
    this._private__options.localization.priceFormatter = undefined;
    this._private__options.localization.percentageFormatter = undefined;
    this._private__options.localization.timeFormatter = undefined;
  }
  _internal_rendererOptionsProvider() {
    return this._private__rendererOptionsProvider;
  }
  _internal_priceAxisRendererOptions() {
    return this._private__rendererOptionsProvider._internal_options();
  }
  _internal_priceScalesOptionsChanged() {
    return this._private__priceScalesOptionsChanged;
  }
  _internal_addSeriesToPane(e, n) {
    const i = this._private__getOrCreatePane(n);
    this._private__addSeriesToPane(e, i);
    this._private__serieses.push(e);
    this._internal_invalidateVisibleSeries();
    if (this._private__serieses.length === 1) {
      this._internal_fullUpdate();
    } else {
      this._internal_lightUpdate();
    }
  }
  _internal_removeSeries(e) {
    const n = this._internal_paneForSource(e);
    const i = this._private__serieses.indexOf(e);
    qt(i !== -1, "Series not found");
    const r = X(n);
    this._private__serieses.splice(i, 1);
    r._internal_removeDataSource(e);
    if (e._internal_destroy) {
      e._internal_destroy();
    }
    this._internal_invalidateVisibleSeries();
    this._private__timeScale._internal_recalculateIndicesWithData();
    this._private__cleanupIfPaneIsEmpty(r);
  }
  _internal_moveSeriesToScale(e, n) {
    const i = X(this._internal_paneForSource(e));
    i._internal_removeDataSource(e, true);
    i._internal_addDataSource(e, n, true);
  }
  _internal_fitContent() {
    const e = ci._internal_light();
    e._internal_setFitContent();
    this._private__invalidate(e);
  }
  _internal_setTargetLogicalRange(e) {
    const n = ci._internal_light();
    n._internal_applyRange(e);
    this._private__invalidate(n);
  }
  _internal_resetTimeScale() {
    const e = ci._internal_light();
    e._internal_resetTimeScale();
    this._private__invalidate(e);
  }
  _internal_setBarSpacing(e) {
    const n = ci._internal_light();
    n._internal_setBarSpacing(e);
    this._private__invalidate(n);
  }
  _internal_setRightOffset(e) {
    const n = ci._internal_light();
    n._internal_setRightOffset(e);
    this._private__invalidate(n);
  }
  _internal_setTimeScaleAnimation(e) {
    const n = ci._internal_light();
    n._internal_setTimeScaleAnimation(e);
    this._private__invalidate(n);
  }
  _internal_stopTimeScaleAnimation() {
    const e = ci._internal_light();
    e._internal_stopTimeScaleAnimation();
    this._private__invalidate(e);
  }
  _internal_defaultVisiblePriceScaleId() {
    if (this._private__options.rightPriceScale.visible) {
      return "right";
    } else {
      return "left";
    }
  }
  _internal_moveSeriesToPane(e, n) {
    qt(n >= 0, "Index should be greater or equal to 0");
    const i = this._private__seriesPaneIndex(e);
    if (n === i) {
      return;
    }
    const r = X(this._internal_paneForSource(e));
    r._internal_removeDataSource(e);
    const a = this._private__getOrCreatePane(n);
    this._private__addSeriesToPane(e, a);
    if (r._internal_dataSources().length === 0) {
      this._private__cleanupIfPaneIsEmpty(r);
    }
    this._internal_fullUpdate();
  }
  _internal_backgroundBottomColor() {
    return this._private__backgroundBottomColor;
  }
  _internal_backgroundTopColor() {
    return this._private__backgroundTopColor;
  }
  _internal_backgroundColorAtYPercentFromTop(e) {
    const n = this._private__backgroundBottomColor;
    const i = this._private__backgroundTopColor;
    if (n === i) {
      return n;
    }
    e = Math.max(0, Math.min(100, Math.round(e * 100)));
    if (this._private__gradientColorsCache === null || this._private__gradientColorsCache._internal_topColor !== i || this._private__gradientColorsCache._internal_bottomColor !== n) {
      this._private__gradientColorsCache = {
        _internal_topColor: i,
        _internal_bottomColor: n,
        _internal_colors: new Map()
      };
    } else {
      const a = this._private__gradientColorsCache._internal_colors.get(e);
      if (a !== undefined) {
        return a;
      }
    }
    const r = this._private__colorParser._internal_gradientColorAtPercent(i, n, e / 100);
    this._private__gradientColorsCache._internal_colors.set(e, r);
    return r;
  }
  _internal_getPaneIndex(e) {
    return this._private__panes.indexOf(e);
  }
  _internal_colorParser() {
    return this._private__colorParser;
  }
  _internal_addPane() {
    return this._private__addPane();
  }
  _private__addPane(e) {
    const n = new KG(this._private__timeScale, this);
    this._private__panes.push(n);
    const i = e ?? this._private__panes.length - 1;
    const r = ci._internal_full();
    r._internal_invalidatePane(i, {
      _internal_level: 0,
      _internal_autoScale: true
    });
    this._private__invalidate(r);
    return n;
  }
  _private__getOrCreatePane(e) {
    qt(e >= 0, "Index should be greater or equal to 0");
    e = Math.min(this._private__panes.length, e);
    if (e < this._private__panes.length) {
      return this._private__panes[e];
    } else {
      return this._private__addPane(e);
    }
  }
  _private__seriesPaneIndex(e) {
    return this._private__panes.findIndex(n => n._internal_series().includes(e));
  }
  _private__paneInvalidationMask(e, n) {
    const i = new ci(n);
    if (e !== null) {
      const r = this._private__panes.indexOf(e);
      i._internal_invalidatePane(r, {
        _internal_level: n
      });
    }
    return i;
  }
  _private__invalidationMaskForSource(e, n = 2) {
    return this._private__paneInvalidationMask(this._internal_paneForSource(e), n);
  }
  _private__invalidate(e) {
    if (this._private__invalidateHandler) {
      this._private__invalidateHandler(e);
    }
    this._private__panes.forEach(n => n._internal_grid()._internal_paneView()._internal_update());
  }
  _private__addSeriesToPane(e, n) {
    const i = e._internal_options().priceScaleId;
    const r = i !== undefined ? i : this._internal_defaultVisiblePriceScaleId();
    n._internal_addDataSource(e, r);
    if (!rM(r)) {
      e._internal_applyOptions(e._internal_options());
    }
  }
  _private__getBackgroundColor(e) {
    const n = this._private__options.layout;
    if (n.background.type === "gradient") {
      if (e === 0) {
        return n.background.topColor;
      } else {
        return n.background.bottomColor;
      }
    } else {
      return n.background.color;
    }
  }
  _private__cleanupIfPaneIsEmpty(e) {
    if (!e._internal_preserveEmptyPane() && e._internal_dataSources().length === 0 && this._private__panes.length > 1) {
      this._private__panes.splice(this._internal_getPaneIndex(e), 1);
    }
  }
}
function efe(t) {
  if (t.borderColor !== undefined) {
    t.borderUpColor = t.borderColor;
    t.borderDownColor = t.borderColor;
  }
  if (t.wickColor !== undefined) {
    t.wickUpColor = t.wickColor;
    t.wickDownColor = t.wickColor;
  }
}
function XG(t) {
  if (t >= 1) {
    return 0;
  }
  let e = 0;
  for (; e < 8; e++) {
    const n = Math.round(t);
    if (Math.abs(n - t) < 1e-8) {
      return e;
    }
    t = t * 10;
  }
  return e;
}
var c_;
(function (t) {
  t.Solid = "solid";
  t.VerticalGradient = "gradient";
})(c_ ||= {});
function K3(t) {
  return !zp(t) && !Jw(t);
}
function QG(t) {
  return zp(t);
}
const tfe = t => t.getUTCMonth() + 1;
const nfe = t => t.getUTCDate();
const ZG = t => t.getUTCFullYear();
const ife = t => _c(nfe(t), 2);
const rfe = (t, e) => new Date(t.getUTCFullYear(), t.getUTCMonth(), 1).toLocaleString(e, {
  month: "long"
});
const afe = (t, e) => new Date(t.getUTCFullYear(), t.getUTCMonth(), 1).toLocaleString(e, {
  month: "short"
});
const ofe = t => _c(tfe(t), 2);
const sfe = t => _c(ZG(t) % 100, 2);
const lfe = t => _c(ZG(t), 4);
function cfe(t, e, n) {
  return e.replace(/yyyy/g, lfe(t)).replace(/yy/g, sfe(t)).replace(/MMMM/g, rfe(t, n)).replace(/MMM/g, afe(t, n)).replace(/MM/g, ofe(t)).replace(/dd/g, ife(t));
}
class JG {
  constructor(e = "yyyy-MM-dd", n = "default") {
    this._private__dateFormat = e;
    this._private__locale = n;
  }
  _internal_format(e) {
    return cfe(e, this._private__dateFormat, this._private__locale);
  }
}
class dfe {
  constructor(e) {
    this._private__formatStr = e || "%h:%m:%s";
  }
  _internal_format(e) {
    return this._private__formatStr.replace("%h", _c(e.getUTCHours(), 2)).replace("%m", _c(e.getUTCMinutes(), 2)).replace("%s", _c(e.getUTCSeconds(), 2));
  }
}
const ufe = {
  _internal_dateFormat: "yyyy-MM-dd",
  _internal_timeFormat: "%h:%m:%s",
  _internal_dateTimeSeparator: " ",
  _internal_locale: "default"
};
class hfe {
  constructor(e = {}) {
    const n = {
      ...ufe,
      ...e
    };
    this._private__dateFormatter = new JG(n._internal_dateFormat, n._internal_locale);
    this._private__timeFormatter = new dfe(n._internal_timeFormat);
    this._private__separator = n._internal_dateTimeSeparator;
  }
  _internal_format(e) {
    return `${this._private__dateFormatter._internal_format(e)}${this._private__separator}${this._private__timeFormatter._internal_format(e)}`;
  }
}
function pfe(t, e, n) {
  const i = {};
  switch (e) {
    case 0:
      i.year = "numeric";
      break;
    case 1:
      i.month = "short";
      break;
    case 2:
      i.day = "numeric";
      break;
    case 3:
      i.hour12 = false;
      i.hour = "2-digit";
      i.minute = "2-digit";
      break;
    case 4:
      i.hour12 = false;
      i.hour = "2-digit";
      i.minute = "2-digit";
      i.second = "2-digit";
      break;
  }
  const r = t._internal_businessDay === undefined ? new Date(t._internal_timestamp * 1000) : new Date(Date.UTC(t._internal_businessDay.year, t._internal_businessDay.month - 1, t._internal_businessDay.day));
  return new Date(r.getUTCFullYear(), r.getUTCMonth(), r.getUTCDate(), r.getUTCHours(), r.getUTCMinutes(), r.getUTCSeconds(), r.getUTCMilliseconds()).toLocaleString(n, i);
}
function N1(t) {
  return t * 60 * 60 * 1000;
}
function HE(t) {
  return t * 60 * 1000;
}
function ffe(t) {
  return t * 1000;
}
const O1 = [{
  _internal_divisor: ffe(1),
  _internal_weight: 10
}, {
  _internal_divisor: HE(1),
  _internal_weight: 20
}, {
  _internal_divisor: HE(5),
  _internal_weight: 21
}, {
  _internal_divisor: HE(30),
  _internal_weight: 22
}, {
  _internal_divisor: N1(1),
  _internal_weight: 30
}, {
  _internal_divisor: N1(3),
  _internal_weight: 31
}, {
  _internal_divisor: N1(6),
  _internal_weight: 32
}, {
  _internal_divisor: N1(12),
  _internal_weight: 33
}];
function F9(t, e) {
  if (t.getUTCFullYear() !== e.getUTCFullYear()) {
    return 70;
  }
  if (t.getUTCMonth() !== e.getUTCMonth()) {
    return 60;
  }
  if (t.getUTCDate() !== e.getUTCDate()) {
    return 50;
  }
  for (let n = O1.length - 1; n >= 0; --n) {
    if (Math.floor(e.getTime() / O1[n]._internal_divisor) !== Math.floor(t.getTime() / O1[n]._internal_divisor)) {
      return O1[n]._internal_weight;
    }
  }
  return 0;
}
function mfe(t, e = 0) {
  if (t.length === 0) {
    return;
  }
  let n = e === 0 ? null : t[e - 1].time._internal_timestamp;
  let i = n !== null ? new Date(n * 1000) : null;
  let r = 0;
  for (let a = e; a < t.length; ++a) {
    const o = t[a];
    const s = new Date(o.time._internal_timestamp * 1000);
    if (i !== null) {
      o.timeWeight = F9(s, i);
    }
    r += o.time._internal_timestamp - (n || o.time._internal_timestamp);
    n = o.time._internal_timestamp;
    i = s;
  }
  if (e === 0 && t.length > 1) {
    const a = Math.ceil(r / (t.length - 1));
    const o = new Date((t[0].time._internal_timestamp - a) * 1000);
    t[0].timeWeight = F9(new Date(t[0].time._internal_timestamp * 1000), o);
  }
}
function hL(t) {
  let e = t;
  if (Jw(t)) {
    e = Y3(t);
  }
  if (!K3(e)) {
    throw new Error("time must be of type BusinessDay");
  }
  const n = new Date(Date.UTC(e.year, e.month - 1, e.day, 0, 0, 0, 0));
  return {
    _internal_timestamp: Math.round(n.getTime() / 1000),
    _internal_businessDay: e
  };
}
function ej(t) {
  if (!QG(t)) {
    throw new Error("time must be of type isUTCTimestamp");
  }
  return {
    _internal_timestamp: t
  };
}
function gfe(t) {
  if (t.length === 0) {
    return null;
  } else if (K3(t[0].time) || Jw(t[0].time)) {
    return hL;
  } else {
    return ej;
  }
}
const _fe = /^\d\d\d\d-\d\d-\d\d$/;
function vfe(t) {
  if (QG(t)) {
    return ej(t);
  } else if (K3(t)) {
    return hL(t);
  } else {
    return hL(Y3(t));
  }
}
function Y3(t) {
  if (!_fe.test(t)) {
    throw new Error(`Invalid date string=${t}, expected format=yyyy-mm-dd`);
  }
  const e = new Date(t);
  if (isNaN(e.getTime())) {
    throw new Error(`Invalid date string=${t}, expected format=yyyy-mm-dd`);
  }
  return {
    day: e.getUTCDate(),
    month: e.getUTCMonth() + 1,
    year: e.getUTCFullYear()
  };
}
function tj(t) {
  if (Jw(t.time)) {
    t.time = Y3(t.time);
  }
}
function yfe(t) {
  return t.forEach(tj);
}
function bfe(t, e, n) {
  switch (t) {
    case 0:
    case 10:
      if (e) {
        if (n) {
          return 4;
        } else {
          return 3;
        }
      } else {
        return 2;
      }
    case 20:
    case 21:
    case 22:
    case 30:
    case 31:
    case 32:
    case 33:
      if (e) {
        return 3;
      } else {
        return 2;
      }
    case 50:
      return 2;
    case 60:
      return 1;
    case 70:
      return 0;
  }
}
class q9 {
  options() {
    return this._private__options;
  }
  setOptions(e) {
    this._private__options = e;
    this.updateFormatter(e.localization);
  }
  preprocessData(e) {
    if (Array.isArray(e)) {
      yfe(e);
    } else {
      tj(e);
    }
  }
  createConverterToInternalObj(e) {
    return X(gfe(e));
  }
  key(e) {
    if (typeof e == "object" && "_internal_timestamp" in e) {
      return e._internal_timestamp;
    } else {
      return this.key(this.convertHorzItemToInternal(e));
    }
  }
  cacheKey(e) {
    const n = e;
    if (n._internal_businessDay === undefined) {
      return new Date(n._internal_timestamp * 1000).getTime();
    } else {
      return new Date(Date.UTC(n._internal_businessDay.year, n._internal_businessDay.month - 1, n._internal_businessDay.day)).getTime();
    }
  }
  convertHorzItemToInternal(e) {
    return vfe(e);
  }
  updateFormatter(e) {
    if (!this._private__options) {
      return;
    }
    const n = e.dateFormat;
    if (this._private__options.timeScale.timeVisible) {
      this._private__dateTimeFormatter = new hfe({
        _internal_dateFormat: n,
        _internal_timeFormat: this._private__options.timeScale.secondsVisible ? "%h:%m:%s" : "%h:%m",
        _internal_dateTimeSeparator: "   ",
        _internal_locale: e.locale
      });
    } else {
      this._private__dateTimeFormatter = new JG(n, e.locale);
    }
  }
  formatHorzItem(e) {
    const n = e;
    return this._private__dateTimeFormatter._internal_format(new Date(n._internal_timestamp * 1000));
  }
  formatTickmark(e, n) {
    const i = bfe(e.weight, this._private__options.timeScale.timeVisible, this._private__options.timeScale.secondsVisible);
    const r = this._private__options.timeScale;
    if (r.tickMarkFormatter !== undefined) {
      const a = r.tickMarkFormatter(e.originalTime, i, n.locale);
      if (a !== null) {
        return a;
      }
    }
    return pfe(e.time, i, n.locale);
  }
  maxTickMarkWeight(e) {
    let n = e.reduce(Ype, e[0]).weight;
    if (n > 30 && n < 50) {
      n = 30;
    }
    return n;
  }
  fillWeightsForPoints(e, n) {
    mfe(e, n);
  }
  static _internal_applyDefaults(e) {
    return sa({
      localization: {
        dateFormat: "dd MMM 'yy"
      }
    }, e ?? {});
  }
}
const hv = typeof window !== "undefined";
function U9() {
  if (hv) {
    return window.navigator.userAgent.toLowerCase().indexOf("firefox") > -1;
  } else {
    return false;
  }
}
function WE() {
  if (hv) {
    return /iPhone|iPad|iPod/.test(window.navigator.platform);
  } else {
    return false;
  }
}
function wfe() {
  if (hv) {
    return window.chrome !== undefined;
  } else {
    return false;
  }
}
function Sfe() {
  if (hv) {
    if (navigator?.userAgentData?.platform) {
      return navigator.userAgentData.platform === "Windows";
    } else {
      return navigator.userAgent.toLowerCase().indexOf("win") >= 0;
    }
  } else {
    return false;
  }
}
function xfe() {
  if (!hv || !navigator.userAgentData) {
    return false;
  } else {
    return navigator.userAgentData.brands.some(t => t.brand.includes("Chromium"));
  }
}
function pL(t) {
  console.warn(t);
}
function kfe(t) {
  const e = Math.floor(t.width);
  const n = Math.floor(t.height);
  const i = e - e % 2;
  const r = n - n % 2;
  return ct({
    width: i,
    height: r
  });
}
function Tfe(t) {
  return t + t % 2;
}
function fL(t) {
  return t + t % 2;
}
function Cfe(t) {
  if (wfe()) {
    t.addEventListener("mousedown", e => {
      if (e.button === 1) {
        e.preventDefault();
        return false;
      }
    });
  }
}
class sM {
  constructor(e, n, i) {
    this._private__clickCount = 0;
    this._private__clickTimeoutId = null;
    this._private__clickPosition = {
      _internal_x: Number.NEGATIVE_INFINITY,
      _internal_y: Number.POSITIVE_INFINITY
    };
    this._private__tapCount = 0;
    this._private__tapTimeoutId = null;
    this._private__tapPosition = {
      _internal_x: Number.NEGATIVE_INFINITY,
      _internal_y: Number.POSITIVE_INFINITY
    };
    this._private__longTapTimeoutId = null;
    this._private__longTapActive = false;
    this._private__mouseMoveStartPosition = null;
    this._private__touchMoveStartPosition = null;
    this._private__touchMoveExceededManhattanDistance = false;
    this._private__cancelClick = false;
    this._private__cancelTap = false;
    this._private__unsubscribeOutsideMouseEvents = null;
    this._private__unsubscribeOutsideTouchEvents = null;
    this._private__unsubscribeMobileSafariEvents = null;
    this._private__unsubscribeMousemove = null;
    this._private__unsubscribeRootMouseEvents = null;
    this._private__unsubscribeRootTouchEvents = null;
    this._private__startPinchMiddlePoint = null;
    this._private__startPinchDistance = 0;
    this._private__pinchPrevented = false;
    this._private__preventTouchDragProcess = false;
    this._private__mousePressed = false;
    this._private__lastTouchEventTimeStamp = 0;
    this._private__activeTouchId = null;
    this._private__acceptMouseLeave = !WE();
    this._private__onFirefoxOutsideMouseUp = r => {
      this._private__mouseUpHandler(r);
    };
    this._private__onMobileSafariDoubleClick = r => {
      if (this._private__firesTouchEvents(r)) {
        const a = this._private__makeCompatEvent(r);
        ++this._private__tapCount;
        if (this._private__tapTimeoutId && this._private__tapCount > 1) {
          const {
            _internal_manhattanDistance: o
          } = this._private__touchMouseMoveWithDownInfo(ys(r), this._private__tapPosition);
          if (o < 30 && !this._private__cancelTap) {
            this._private__processTouchEvent(a, this._private__handler._internal_doubleTapEvent);
          }
          this._private__resetTapTimeout();
        }
      } else {
        const a = this._private__makeCompatEvent(r);
        ++this._private__clickCount;
        if (this._private__clickTimeoutId && this._private__clickCount > 1) {
          const {
            _internal_manhattanDistance: o
          } = this._private__touchMouseMoveWithDownInfo(ys(r), this._private__clickPosition);
          if (o < 5 && !this._private__cancelClick) {
            this._private__processMouseEvent(a, this._private__handler._internal_mouseDoubleClickEvent);
          }
          this._private__resetClickTimeout();
        }
      }
    };
    this._private__target = e;
    this._private__handler = n;
    this._private__options = i;
    this._private__init();
  }
  _internal_destroy() {
    if (this._private__unsubscribeOutsideMouseEvents !== null) {
      this._private__unsubscribeOutsideMouseEvents();
      this._private__unsubscribeOutsideMouseEvents = null;
    }
    if (this._private__unsubscribeOutsideTouchEvents !== null) {
      this._private__unsubscribeOutsideTouchEvents();
      this._private__unsubscribeOutsideTouchEvents = null;
    }
    if (this._private__unsubscribeMousemove !== null) {
      this._private__unsubscribeMousemove();
      this._private__unsubscribeMousemove = null;
    }
    if (this._private__unsubscribeRootMouseEvents !== null) {
      this._private__unsubscribeRootMouseEvents();
      this._private__unsubscribeRootMouseEvents = null;
    }
    if (this._private__unsubscribeRootTouchEvents !== null) {
      this._private__unsubscribeRootTouchEvents();
      this._private__unsubscribeRootTouchEvents = null;
    }
    if (this._private__unsubscribeMobileSafariEvents !== null) {
      this._private__unsubscribeMobileSafariEvents();
      this._private__unsubscribeMobileSafariEvents = null;
    }
    this._private__clearLongTapTimeout();
    this._private__resetClickTimeout();
  }
  _private__mouseEnterHandler(e) {
    if (this._private__unsubscribeMousemove) {
      this._private__unsubscribeMousemove();
    }
    const n = this._private__mouseMoveHandler.bind(this);
    this._private__unsubscribeMousemove = () => {
      this._private__target.removeEventListener("mousemove", n);
    };
    this._private__target.addEventListener("mousemove", n);
    if (this._private__firesTouchEvents(e)) {
      return;
    }
    const i = this._private__makeCompatEvent(e);
    this._private__processMouseEvent(i, this._private__handler._internal_mouseEnterEvent);
    this._private__acceptMouseLeave = true;
  }
  _private__resetClickTimeout() {
    if (this._private__clickTimeoutId !== null) {
      clearTimeout(this._private__clickTimeoutId);
    }
    this._private__clickCount = 0;
    this._private__clickTimeoutId = null;
    this._private__clickPosition = {
      _internal_x: Number.NEGATIVE_INFINITY,
      _internal_y: Number.POSITIVE_INFINITY
    };
  }
  _private__resetTapTimeout() {
    if (this._private__tapTimeoutId !== null) {
      clearTimeout(this._private__tapTimeoutId);
    }
    this._private__tapCount = 0;
    this._private__tapTimeoutId = null;
    this._private__tapPosition = {
      _internal_x: Number.NEGATIVE_INFINITY,
      _internal_y: Number.POSITIVE_INFINITY
    };
  }
  _private__mouseMoveHandler(e) {
    if (this._private__mousePressed || this._private__touchMoveStartPosition !== null || this._private__firesTouchEvents(e)) {
      return;
    }
    const n = this._private__makeCompatEvent(e);
    this._private__processMouseEvent(n, this._private__handler._internal_mouseMoveEvent);
    this._private__acceptMouseLeave = true;
  }
  _private__touchMoveHandler(e) {
    const n = VE(e.changedTouches, X(this._private__activeTouchId));
    if (n === null || (this._private__lastTouchEventTimeStamp = B1(e), this._private__startPinchMiddlePoint !== null) || this._private__preventTouchDragProcess) {
      return;
    }
    this._private__pinchPrevented = true;
    const i = this._private__touchMouseMoveWithDownInfo(ys(n), X(this._private__touchMoveStartPosition));
    const {
      _internal_xOffset: r,
      _internal_yOffset: a,
      _internal_manhattanDistance: o
    } = i;
    if (!!this._private__touchMoveExceededManhattanDistance || !(o < 5)) {
      if (!this._private__touchMoveExceededManhattanDistance) {
        const s = r * 0.5;
        const c = a >= s && !this._private__options._internal_treatVertTouchDragAsPageScroll();
        const d = s > a && !this._private__options._internal_treatHorzTouchDragAsPageScroll();
        if (!c && !d) {
          this._private__preventTouchDragProcess = true;
        }
        this._private__touchMoveExceededManhattanDistance = true;
        this._private__cancelTap = true;
        this._private__clearLongTapTimeout();
        this._private__resetTapTimeout();
      }
      if (!this._private__preventTouchDragProcess) {
        const s = this._private__makeCompatEvent(e, n);
        this._private__processTouchEvent(s, this._private__handler._internal_touchMoveEvent);
        gm(e);
      }
    }
  }
  _private__mouseMoveWithDownHandler(e) {
    if (e.button !== 0) {
      return;
    }
    const n = this._private__touchMouseMoveWithDownInfo(ys(e), X(this._private__mouseMoveStartPosition));
    const {
      _internal_manhattanDistance: i
    } = n;
    if (i >= 5) {
      this._private__cancelClick = true;
      this._private__resetClickTimeout();
    }
    if (this._private__cancelClick) {
      const r = this._private__makeCompatEvent(e);
      this._private__processMouseEvent(r, this._private__handler._internal_pressedMouseMoveEvent);
    }
  }
  _private__touchMouseMoveWithDownInfo(e, n) {
    const i = Math.abs(n._internal_x - e._internal_x);
    const r = Math.abs(n._internal_y - e._internal_y);
    const a = i + r;
    return {
      _internal_xOffset: i,
      _internal_yOffset: r,
      _internal_manhattanDistance: a
    };
  }
  _private__touchEndHandler(e) {
    let n = VE(e.changedTouches, X(this._private__activeTouchId));
    if (n === null && e.touches.length === 0) {
      n = e.changedTouches[0];
    }
    if (n === null) {
      return;
    }
    this._private__activeTouchId = null;
    this._private__lastTouchEventTimeStamp = B1(e);
    this._private__clearLongTapTimeout();
    this._private__touchMoveStartPosition = null;
    if (this._private__unsubscribeRootTouchEvents) {
      this._private__unsubscribeRootTouchEvents();
      this._private__unsubscribeRootTouchEvents = null;
    }
    const i = this._private__makeCompatEvent(e, n);
    this._private__processTouchEvent(i, this._private__handler._internal_touchEndEvent);
    ++this._private__tapCount;
    if (this._private__tapTimeoutId && this._private__tapCount > 1) {
      const {
        _internal_manhattanDistance: r
      } = this._private__touchMouseMoveWithDownInfo(ys(n), this._private__tapPosition);
      if (r < 30 && !this._private__cancelTap) {
        this._private__processTouchEvent(i, this._private__handler._internal_doubleTapEvent);
      }
      this._private__resetTapTimeout();
    } else if (!this._private__cancelTap) {
      this._private__processTouchEvent(i, this._private__handler._internal_tapEvent);
      if (this._private__handler._internal_tapEvent) {
        gm(e);
      }
    }
    if (this._private__tapCount === 0) {
      gm(e);
    }
    if (e.touches.length === 0 && this._private__longTapActive) {
      this._private__longTapActive = false;
      gm(e);
    }
  }
  _private__mouseUpHandler(e) {
    if (e.button !== 0) {
      return;
    }
    const n = this._private__makeCompatEvent(e);
    this._private__mouseMoveStartPosition = null;
    this._private__mousePressed = false;
    if (this._private__unsubscribeRootMouseEvents) {
      this._private__unsubscribeRootMouseEvents();
      this._private__unsubscribeRootMouseEvents = null;
    }
    if (U9()) {
      this._private__target.ownerDocument.documentElement.removeEventListener("mouseleave", this._private__onFirefoxOutsideMouseUp);
    }
    if (!this._private__firesTouchEvents(e)) {
      this._private__processMouseEvent(n, this._private__handler._internal_mouseUpEvent);
      ++this._private__clickCount;
      if (this._private__clickTimeoutId && this._private__clickCount > 1) {
        const {
          _internal_manhattanDistance: i
        } = this._private__touchMouseMoveWithDownInfo(ys(e), this._private__clickPosition);
        if (i < 5 && !this._private__cancelClick) {
          this._private__processMouseEvent(n, this._private__handler._internal_mouseDoubleClickEvent);
        }
        this._private__resetClickTimeout();
      } else if (!this._private__cancelClick) {
        this._private__processMouseEvent(n, this._private__handler._internal_mouseClickEvent);
      }
    }
  }
  _private__clearLongTapTimeout() {
    if (this._private__longTapTimeoutId !== null) {
      clearTimeout(this._private__longTapTimeoutId);
      this._private__longTapTimeoutId = null;
    }
  }
  _private__touchStartHandler(e) {
    if (this._private__activeTouchId !== null) {
      return;
    }
    const n = e.changedTouches[0];
    this._private__activeTouchId = n.identifier;
    this._private__lastTouchEventTimeStamp = B1(e);
    const i = this._private__target.ownerDocument.documentElement;
    this._private__cancelTap = false;
    this._private__touchMoveExceededManhattanDistance = false;
    this._private__preventTouchDragProcess = false;
    this._private__touchMoveStartPosition = ys(n);
    if (this._private__unsubscribeRootTouchEvents) {
      this._private__unsubscribeRootTouchEvents();
      this._private__unsubscribeRootTouchEvents = null;
    }
    {
      const a = this._private__touchMoveHandler.bind(this);
      const o = this._private__touchEndHandler.bind(this);
      this._private__unsubscribeRootTouchEvents = () => {
        i.removeEventListener("touchmove", a);
        i.removeEventListener("touchend", o);
      };
      i.addEventListener("touchmove", a, {
        passive: false
      });
      i.addEventListener("touchend", o, {
        passive: false
      });
      this._private__clearLongTapTimeout();
      this._private__longTapTimeoutId = setTimeout(this._private__longTapHandler.bind(this, e), 240);
    }
    const r = this._private__makeCompatEvent(e, n);
    this._private__processTouchEvent(r, this._private__handler._internal_touchStartEvent);
    if (!this._private__tapTimeoutId) {
      this._private__tapCount = 0;
      this._private__tapTimeoutId = setTimeout(this._private__resetTapTimeout.bind(this), 500);
      this._private__tapPosition = ys(n);
    }
  }
  _private__mouseDownHandler(e) {
    if (e.button !== 0) {
      return;
    }
    const n = this._private__target.ownerDocument.documentElement;
    if (U9()) {
      n.addEventListener("mouseleave", this._private__onFirefoxOutsideMouseUp);
    }
    this._private__cancelClick = false;
    this._private__mouseMoveStartPosition = ys(e);
    if (this._private__unsubscribeRootMouseEvents) {
      this._private__unsubscribeRootMouseEvents();
      this._private__unsubscribeRootMouseEvents = null;
    }
    {
      const r = this._private__mouseMoveWithDownHandler.bind(this);
      const a = this._private__mouseUpHandler.bind(this);
      this._private__unsubscribeRootMouseEvents = () => {
        n.removeEventListener("mousemove", r);
        n.removeEventListener("mouseup", a);
      };
      n.addEventListener("mousemove", r);
      n.addEventListener("mouseup", a);
    }
    this._private__mousePressed = true;
    if (this._private__firesTouchEvents(e)) {
      return;
    }
    const i = this._private__makeCompatEvent(e);
    this._private__processMouseEvent(i, this._private__handler._internal_mouseDownEvent);
    if (!this._private__clickTimeoutId) {
      this._private__clickCount = 0;
      this._private__clickTimeoutId = setTimeout(this._private__resetClickTimeout.bind(this), 500);
      this._private__clickPosition = ys(e);
    }
  }
  _private__init() {
    this._private__target.addEventListener("mouseenter", this._private__mouseEnterHandler.bind(this));
    this._private__target.addEventListener("touchcancel", this._private__clearLongTapTimeout.bind(this));
    {
      const e = this._private__target.ownerDocument;
      const n = i => {
        if (this._private__handler._internal_mouseDownOutsideEvent) {
          if ((!i.composed || !this._private__target.contains(i.composedPath()[0])) && (!i.target || !this._private__target.contains(i.target))) {
            this._private__handler._internal_mouseDownOutsideEvent();
          }
        }
      };
      this._private__unsubscribeOutsideTouchEvents = () => {
        e.removeEventListener("touchstart", n);
      };
      this._private__unsubscribeOutsideMouseEvents = () => {
        e.removeEventListener("mousedown", n);
      };
      e.addEventListener("mousedown", n);
      e.addEventListener("touchstart", n, {
        passive: true
      });
    }
    if (WE()) {
      this._private__unsubscribeMobileSafariEvents = () => {
        this._private__target.removeEventListener("dblclick", this._private__onMobileSafariDoubleClick);
      };
      this._private__target.addEventListener("dblclick", this._private__onMobileSafariDoubleClick);
    }
    this._private__target.addEventListener("mouseleave", this._private__mouseLeaveHandler.bind(this));
    this._private__target.addEventListener("touchstart", this._private__touchStartHandler.bind(this), {
      passive: true
    });
    Cfe(this._private__target);
    this._private__target.addEventListener("mousedown", this._private__mouseDownHandler.bind(this));
    this._private__initPinch();
    this._private__target.addEventListener("touchmove", () => {}, {
      passive: false
    });
  }
  _private__initPinch() {
    if (this._private__handler._internal_pinchStartEvent !== undefined || this._private__handler._internal_pinchEvent !== undefined || this._private__handler._internal_pinchEndEvent !== undefined) {
      this._private__target.addEventListener("touchstart", e => this._private__checkPinchState(e.touches), {
        passive: true
      });
      this._private__target.addEventListener("touchmove", e => {
        if (e.touches.length === 2 && this._private__startPinchMiddlePoint !== null && this._private__handler._internal_pinchEvent !== undefined) {
          const i = z9(e.touches[0], e.touches[1]) / this._private__startPinchDistance;
          this._private__handler._internal_pinchEvent(this._private__startPinchMiddlePoint, i);
          gm(e);
        }
      }, {
        passive: false
      });
      this._private__target.addEventListener("touchend", e => {
        this._private__checkPinchState(e.touches);
      });
    }
  }
  _private__checkPinchState(e) {
    if (e.length === 1) {
      this._private__pinchPrevented = false;
    }
    if (e.length !== 2 || this._private__pinchPrevented || this._private__longTapActive) {
      this._private__stopPinch();
    } else {
      this._private__startPinch(e);
    }
  }
  _private__startPinch(e) {
    const n = Mfe(this._private__target);
    this._private__startPinchMiddlePoint = {
      _internal_x: (e[0].clientX - n.left + (e[1].clientX - n.left)) / 2,
      _internal_y: (e[0].clientY - n.top + (e[1].clientY - n.top)) / 2
    };
    this._private__startPinchDistance = z9(e[0], e[1]);
    if (this._private__handler._internal_pinchStartEvent !== undefined) {
      this._private__handler._internal_pinchStartEvent();
    }
    this._private__clearLongTapTimeout();
  }
  _private__stopPinch() {
    if (this._private__startPinchMiddlePoint !== null) {
      this._private__startPinchMiddlePoint = null;
      if (this._private__handler._internal_pinchEndEvent !== undefined) {
        this._private__handler._internal_pinchEndEvent();
      }
    }
  }
  _private__mouseLeaveHandler(e) {
    if (this._private__unsubscribeMousemove) {
      this._private__unsubscribeMousemove();
    }
    if (this._private__firesTouchEvents(e) || !this._private__acceptMouseLeave) {
      return;
    }
    const n = this._private__makeCompatEvent(e);
    this._private__processMouseEvent(n, this._private__handler._internal_mouseLeaveEvent);
    this._private__acceptMouseLeave = !WE();
  }
  _private__longTapHandler(e) {
    const n = VE(e.touches, X(this._private__activeTouchId));
    if (n === null) {
      return;
    }
    const i = this._private__makeCompatEvent(e, n);
    this._private__processTouchEvent(i, this._private__handler._internal_longTapEvent);
    this._private__cancelTap = true;
    this._private__longTapActive = true;
  }
  _private__firesTouchEvents(e) {
    if (e.sourceCapabilities && e.sourceCapabilities.firesTouchEvents !== undefined) {
      return e.sourceCapabilities.firesTouchEvents;
    } else {
      return B1(e) < this._private__lastTouchEventTimeStamp + 500;
    }
  }
  _private__processTouchEvent(e, n) {
    if (n) {
      n.call(this._private__handler, e);
    }
  }
  _private__processMouseEvent(e, n) {
    if (n) {
      n.call(this._private__handler, e);
    }
  }
  _private__makeCompatEvent(e, n) {
    const i = n || e;
    const r = this._private__target.getBoundingClientRect() || {
      left: 0,
      top: 0
    };
    return {
      clientX: i.clientX,
      clientY: i.clientY,
      pageX: i.pageX,
      pageY: i.pageY,
      screenX: i.screenX,
      screenY: i.screenY,
      localX: i.clientX - r.left,
      localY: i.clientY - r.top,
      ctrlKey: e.ctrlKey,
      altKey: e.altKey,
      shiftKey: e.shiftKey,
      metaKey: e.metaKey,
      _internal_isTouch: !e.type.startsWith("mouse") && e.type !== "contextmenu" && e.type !== "click",
      _internal_srcType: e.type,
      _internal_target: i.target,
      _internal_view: e.view,
      _internal_preventDefault: () => {
        if (e.type !== "touchstart") {
          gm(e);
        }
      }
    };
  }
}
function Mfe(t) {
  return t.getBoundingClientRect() || {
    left: 0,
    top: 0
  };
}
function z9(t, e) {
  const n = t.clientX - e.clientX;
  const i = t.clientY - e.clientY;
  return Math.sqrt(n * n + i * i);
}
function gm(t) {
  if (t.cancelable) {
    t.preventDefault();
  }
}
function ys(t) {
  return {
    _internal_x: t.pageX,
    _internal_y: t.pageY
  };
}
function B1(t) {
  return t.timeStamp || performance.now();
}
function VE(t, e) {
  for (let n = 0; n < t.length; ++n) {
    if (t[n].identifier === e) {
      return t[n];
    }
  }
  return null;
}
class Afe {
  constructor(e, n, i) {
    this._private__handle = null;
    this._private__mouseEventHandler = null;
    this._private__resizeEnabled = true;
    this._private__resizeInfo = null;
    this._private__chartWidget = e;
    this._private__topPane = e._internal_paneWidgets()[n];
    this._private__bottomPane = e._internal_paneWidgets()[i];
    this._private__rowElement = document.createElement("tr");
    this._private__rowElement.style.height = "1px";
    this._private__cell = document.createElement("td");
    this._private__cell.style.position = "relative";
    this._private__cell.style.padding = "0";
    this._private__cell.style.margin = "0";
    this._private__cell.setAttribute("colspan", "3");
    this._private__updateBorderColor();
    this._private__rowElement.appendChild(this._private__cell);
    this._private__resizeEnabled = this._private__chartWidget._internal_options().layout.panes.enableResize;
    if (this._private__resizeEnabled) {
      this._private__addResizableHandle();
    } else {
      this._private__handle = null;
      this._private__mouseEventHandler = null;
    }
  }
  _internal_destroy() {
    if (this._private__mouseEventHandler !== null) {
      this._private__mouseEventHandler._internal_destroy();
    }
  }
  _internal_getElement() {
    return this._private__rowElement;
  }
  _internal_getSize() {
    return ct({
      width: this._private__topPane._internal_getSize().width,
      height: 1
    });
  }
  _internal_getBitmapSize() {
    return ct({
      width: this._private__topPane._internal_getBitmapSize().width,
      height: window.devicePixelRatio * 1
    });
  }
  _internal_drawBitmap(e, n, i) {
    const r = this._internal_getBitmapSize();
    e.fillStyle = this._private__chartWidget._internal_options().layout.panes.separatorColor;
    e.fillRect(n, i, r.width, r.height);
  }
  _internal_update() {
    this._private__updateBorderColor();
    if (this._private__chartWidget._internal_options().layout.panes.enableResize !== this._private__resizeEnabled) {
      this._private__resizeEnabled = this._private__chartWidget._internal_options().layout.panes.enableResize;
      if (this._private__resizeEnabled) {
        this._private__addResizableHandle();
      } else {
        if (this._private__handle !== null) {
          this._private__cell.removeChild(this._private__handle._internal_backgroundElement);
          this._private__cell.removeChild(this._private__handle._internal_element);
          this._private__handle = null;
        }
        if (this._private__mouseEventHandler !== null) {
          this._private__mouseEventHandler._internal_destroy();
          this._private__mouseEventHandler = null;
        }
      }
    }
  }
  _private__addResizableHandle() {
    const e = document.createElement("div");
    const n = e.style;
    n.position = "fixed";
    n.display = "none";
    n.zIndex = "49";
    n.top = "0";
    n.left = "0";
    n.width = "100%";
    n.height = "100%";
    n.cursor = "row-resize";
    this._private__cell.appendChild(e);
    const i = document.createElement("div");
    const r = i.style;
    r.position = "absolute";
    r.zIndex = "50";
    r.top = "-4px";
    r.height = "9px";
    r.width = "100%";
    r.backgroundColor = "";
    r.cursor = "row-resize";
    this._private__cell.appendChild(i);
    const a = {
      _internal_mouseEnterEvent: this._private__mouseOverEvent.bind(this),
      _internal_mouseLeaveEvent: this._private__mouseLeaveEvent.bind(this),
      _internal_mouseDownEvent: this._private__mouseDownEvent.bind(this),
      _internal_touchStartEvent: this._private__mouseDownEvent.bind(this),
      _internal_pressedMouseMoveEvent: this._private__pressedMouseMoveEvent.bind(this),
      _internal_touchMoveEvent: this._private__pressedMouseMoveEvent.bind(this),
      _internal_mouseUpEvent: this._private__mouseUpEvent.bind(this),
      _internal_touchEndEvent: this._private__mouseUpEvent.bind(this)
    };
    this._private__mouseEventHandler = new sM(i, a, {
      _internal_treatVertTouchDragAsPageScroll: () => false,
      _internal_treatHorzTouchDragAsPageScroll: () => true
    });
    this._private__handle = {
      _internal_element: i,
      _internal_backgroundElement: e
    };
  }
  _private__updateBorderColor() {
    this._private__cell.style.background = this._private__chartWidget._internal_options().layout.panes.separatorColor;
  }
  _private__mouseOverEvent(e) {
    if (this._private__handle !== null) {
      this._private__handle._internal_element.style.backgroundColor = this._private__chartWidget._internal_options().layout.panes.separatorHoverColor;
    }
  }
  _private__mouseLeaveEvent(e) {
    if (this._private__handle !== null && this._private__resizeInfo === null) {
      this._private__handle._internal_element.style.backgroundColor = "";
    }
  }
  _private__mouseDownEvent(e) {
    if (this._private__handle === null) {
      return;
    }
    const n = this._private__topPane._internal_state()._internal_stretchFactor() + this._private__bottomPane._internal_state()._internal_stretchFactor();
    const i = this._private__topPane._internal_getSize().height + this._private__bottomPane._internal_getSize().height;
    const r = n / i;
    const a = r * 30;
    if (!(n <= a * 2)) {
      this._private__resizeInfo = {
        _internal_startY: e.pageY,
        _internal_prevStretchTopPane: this._private__topPane._internal_state()._internal_stretchFactor(),
        _internal_maxPaneStretch: n - a,
        _internal_totalStretch: n,
        _internal_pixelStretchFactor: r,
        _internal_minPaneStretch: a
      };
      this._private__handle._internal_backgroundElement.style.display = "block";
    }
  }
  _private__pressedMouseMoveEvent(e) {
    const n = this._private__resizeInfo;
    if (n === null) {
      return;
    }
    const r = (e.pageY - n._internal_startY) * n._internal_pixelStretchFactor;
    const a = pg(n._internal_prevStretchTopPane + r, n._internal_minPaneStretch, n._internal_maxPaneStretch);
    this._private__topPane._internal_state()._internal_setStretchFactor(a);
    this._private__bottomPane._internal_state()._internal_setStretchFactor(n._internal_totalStretch - a);
    this._private__chartWidget._internal_model()._internal_fullUpdate();
  }
  _private__mouseUpEvent(e) {
    if (this._private__resizeInfo !== null && this._private__handle !== null) {
      this._private__resizeInfo = null;
      this._private__handle._internal_backgroundElement.style.display = "none";
    }
  }
}
function GE(t, e) {
  return t._internal_position - e._internal_position;
}
function jE(t, e, n) {
  const i = (t._internal_position - e._internal_position) / (t._internal_time - e._internal_time);
  return Math.sign(i) * Math.min(Math.abs(i), n);
}
function Ife(t, e) {
  const n = Math.log(e);
  return Math.log(n * 1 / -t) / n;
}
class Efe {
  constructor(e, n, i, r) {
    this._private__position1 = null;
    this._private__position2 = null;
    this._private__position3 = null;
    this._private__position4 = null;
    this._private__animationStartPosition = null;
    this._private__durationMsecs = 0;
    this._private__speedPxPerMsec = 0;
    this._private__minSpeed = e;
    this._private__maxSpeed = n;
    this._private__dumpingCoeff = i;
    this._private__minMove = r;
  }
  _internal_addPosition(e, n) {
    if (this._private__position1 !== null) {
      if (this._private__position1._internal_time === n) {
        this._private__position1._internal_position = e;
        return;
      }
      if (Math.abs(this._private__position1._internal_position - e) < this._private__minMove) {
        return;
      }
    }
    this._private__position4 = this._private__position3;
    this._private__position3 = this._private__position2;
    this._private__position2 = this._private__position1;
    this._private__position1 = {
      _internal_time: n,
      _internal_position: e
    };
  }
  _internal_start(e, n) {
    if (this._private__position1 === null || this._private__position2 === null || n - this._private__position1._internal_time > 50) {
      return;
    }
    let i = 0;
    const r = jE(this._private__position1, this._private__position2, this._private__maxSpeed);
    const a = GE(this._private__position1, this._private__position2);
    const o = [r];
    const s = [a];
    i += a;
    if (this._private__position3 !== null) {
      const d = jE(this._private__position2, this._private__position3, this._private__maxSpeed);
      if (Math.sign(d) === Math.sign(r)) {
        const u = GE(this._private__position2, this._private__position3);
        o.push(d);
        s.push(u);
        i += u;
        if (this._private__position4 !== null) {
          const h = jE(this._private__position3, this._private__position4, this._private__maxSpeed);
          if (Math.sign(h) === Math.sign(r)) {
            const p = GE(this._private__position3, this._private__position4);
            o.push(h);
            s.push(p);
            i += p;
          }
        }
      }
    }
    let c = 0;
    for (let d = 0; d < o.length; ++d) {
      c += s[d] / i * o[d];
    }
    if (!(Math.abs(c) < this._private__minSpeed)) {
      this._private__animationStartPosition = {
        _internal_position: e,
        _internal_time: n
      };
      this._private__speedPxPerMsec = c;
      this._private__durationMsecs = Ife(Math.abs(c), this._private__dumpingCoeff);
    }
  }
  _internal_getPosition(e) {
    const n = X(this._private__animationStartPosition);
    const i = e - n._internal_time;
    return n._internal_position + this._private__speedPxPerMsec * (Math.pow(this._private__dumpingCoeff, i) - 1) / Math.log(this._private__dumpingCoeff);
  }
  _internal_finished(e) {
    return this._private__animationStartPosition === null || this._private__progressDuration(e) === this._private__durationMsecs;
  }
  _private__progressDuration(e) {
    const n = X(this._private__animationStartPosition);
    const i = e - n._internal_time;
    return Math.min(i, this._private__durationMsecs);
  }
}
const $fe = "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"35\" height=\"19\" fill=\"none\"><g fill-rule=\"evenodd\" clip-path=\"url(#a)\" clip-rule=\"evenodd\"><path fill=\"var(--stroke)\" d=\"M2 0H0v10h6v9h21.4l.5-1.3 6-15 1-2.7H23.7l-.5 1.3-.2.6a5 5 0 0 0-7-.9V0H2Zm20 17h4l5.2-13 .8-2h-7l-1 2.5-.2.5-1.5 3.8-.3.7V17Zm-.8-10a3 3 0 0 0 .7-2.7A3 3 0 1 0 16.8 7h4.4ZM14 7V2H2v6h6v9h4V7h2Z\"/><path fill=\"var(--fill)\" d=\"M14 2H2v6h6v9h6V2Zm12 15h-7l6-15h7l-6 15Zm-7-9a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z\"/></g><defs><clipPath id=\"a\"><path fill=\"var(--stroke)\" d=\"M0 0h35v19H0z\"/></clipPath></defs></svg>";
const Pfe = "a#tv-attr-logo{--fill:#131722;--stroke:#fff;position:absolute;left:10px;bottom:10px;height:19px;width:35px;margin:0;padding:0;border:0;z-index:3;}a#tv-attr-logo[data-dark]{--fill:#D1D4DC;--stroke:#131722;}";
class Lfe {
  constructor(e, n) {
    this._private__element = undefined;
    this._private__cssElement = undefined;
    this._private__theme = undefined;
    this._private__visible = false;
    this._private__container = e;
    this._private__chart = n;
    this._private__render();
  }
  _internal_update() {
    this._private__render();
  }
  _internal_removeElement() {
    if (this._private__element) {
      this._private__container.removeChild(this._private__element);
    }
    if (this._private__cssElement) {
      this._private__container.removeChild(this._private__cssElement);
    }
    this._private__element = undefined;
    this._private__cssElement = undefined;
  }
  _private__shouldUpdate() {
    return this._private__visible !== this._private__shouldBeVisible() || this._private__theme !== this._private__themeToUse();
  }
  _private__themeToUse() {
    if (this._private__chart._internal_model()._internal_colorParser()._internal_colorStringToGrayscale(this._private__chart._internal_options().layout.textColor) > 160) {
      return "dark";
    } else {
      return "light";
    }
  }
  _private__shouldBeVisible() {
    return this._private__chart._internal_options().layout.attributionLogo;
  }
  _private__getUTMSource() {
    const e = new URL(location.href);
    if (e.hostname) {
      return "&utm_source=" + e.hostname + e.pathname;
    } else {
      return "";
    }
  }
  _private__render() {
    if (this._private__shouldUpdate()) {
      this._internal_removeElement();
      this._private__visible = this._private__shouldBeVisible();
      if (this._private__visible) {
        this._private__theme = this._private__themeToUse();
        this._private__cssElement = document.createElement("style");
        this._private__cssElement.innerText = Pfe;
        this._private__element = document.createElement("a");
        this._private__element.href = `https://www.tradingview.com/?utm_medium=lwc-link&utm_campaign=lwc-chart${this._private__getUTMSource()}`;
        this._private__element.title = "Charting by TradingView";
        this._private__element.id = "tv-attr-logo";
        this._private__element.target = "_blank";
        this._private__element.innerHTML = $fe;
        this._private__element.toggleAttribute("data-dark", this._private__theme === "dark");
        this._private__container.appendChild(this._private__cssElement);
        this._private__container.appendChild(this._private__element);
      }
    }
  }
}
function Hp(t, e) {
  const i = X(t.ownerDocument).createElement("canvas");
  t.appendChild(i);
  const r = She(i, {
    options: {
      allowResizeObserver: true
    },
    transform: (a, o) => ({
      width: Math.max(a.width, o.width),
      height: Math.max(a.height, o.height)
    })
  });
  r.resizeCanvasElement(e);
  return r;
}
function Wp(t) {
  t.width = 1;
  t.height = 1;
  t.getContext("2d")?.clearRect(0, 0, 1, 1);
}
function mL(t, e, n, i) {
  if (t._internal_drawBackground) {
    t._internal_drawBackground(e, n, i);
  }
}
function q2(t, e, n, i) {
  t._internal_draw(e, n, i);
}
function gL(t, e, n, i) {
  const r = t(n, i);
  for (const a of r) {
    const o = a._internal_renderer(i);
    if (o !== null) {
      e(o);
    }
  }
}
function Rfe(t) {
  return t._internal_priceScale !== undefined;
}
function KE(t, e) {
  return n => Rfe(n) ? (n._internal_priceScale()?._internal_id() ?? "") !== e ? [] : n._internal_pricePaneViews?.(t) ?? [] : [];
}
function H9(t, e, n, i) {
  if (!t.length) {
    return;
  }
  let r = 0;
  const a = t[0]._internal_height(i, true);
  let o = e === 1 ? n / 2 - (t[0]._internal_getRenderCoordinate() - a / 2) : t[0]._internal_getRenderCoordinate() - a / 2 - n / 2;
  o = Math.max(0, o);
  for (let s = 1; s < t.length; s++) {
    const c = t[s];
    const d = t[s - 1];
    const u = d._internal_height(i, false);
    const h = c._internal_getRenderCoordinate();
    const p = d._internal_getRenderCoordinate();
    if (e === 1 ? h > p - u : h < p + u) {
      const m = p - u * e;
      c._internal_setRenderCoordinate(m);
      const g = m - e * u / 2;
      if ((e === 1 ? g < 0 : g > n) && o > 0) {
        const y = e === 1 ? -1 - g : g - n;
        const w = Math.min(y, o);
        for (let b = r; b < t.length; b++) {
          t[b]._internal_setRenderCoordinate(t[b]._internal_getRenderCoordinate() + e * w);
        }
        o -= w;
      }
    } else {
      r = s;
      o = e === 1 ? p - u - h : h - (p + u);
    }
  }
}
function Dfe(t) {
  return t.mode !== 2 && t.horzLine.visible && t.horzLine.labelVisible;
}
class W9 {
  constructor(e, n, i, r) {
    this._private__priceScale = null;
    this._private__size = null;
    this._private__mousedown = false;
    this._private__widthCache = new k0(200);
    this._private__font = null;
    this._private__prevOptimalWidth = 0;
    this._private__isSettingSize = false;
    this._private__canvasSuggestedBitmapSizeChangedHandler = () => {
      if (!this._private__isSettingSize) {
        this._private__pane._internal_chart()._internal_model()._internal_lightUpdate();
      }
    };
    this._private__topCanvasSuggestedBitmapSizeChangedHandler = () => {
      if (!this._private__isSettingSize) {
        this._private__pane._internal_chart()._internal_model()._internal_lightUpdate();
      }
    };
    this._private__pane = e;
    this._private__options = n;
    this._private__layoutOptions = n.layout;
    this._private__rendererOptionsProvider = i;
    this._private__isLeft = r === "left";
    this._private__sourcePaneViews = KE("normal", r);
    this._private__sourceTopPaneViews = KE("top", r);
    this._private__sourceBottomPaneViews = KE("bottom", r);
    this._private__cell = document.createElement("div");
    this._private__cell.style.height = "100%";
    this._private__cell.style.overflow = "hidden";
    this._private__cell.style.width = "25px";
    this._private__cell.style.left = "0";
    this._private__cell.style.position = "relative";
    this._private__canvasBinding = Hp(this._private__cell, ct({
      width: 16,
      height: 16
    }));
    this._private__canvasBinding.subscribeSuggestedBitmapSizeChanged(this._private__canvasSuggestedBitmapSizeChangedHandler);
    const a = this._private__canvasBinding.canvasElement;
    a.style.position = "absolute";
    a.style.zIndex = "1";
    a.style.left = "0";
    a.style.top = "0";
    this._private__topCanvasBinding = Hp(this._private__cell, ct({
      width: 16,
      height: 16
    }));
    this._private__topCanvasBinding.subscribeSuggestedBitmapSizeChanged(this._private__topCanvasSuggestedBitmapSizeChangedHandler);
    const o = this._private__topCanvasBinding.canvasElement;
    o.style.position = "absolute";
    o.style.zIndex = "2";
    o.style.left = "0";
    o.style.top = "0";
    const s = {
      _internal_mouseDownEvent: this._private__mouseDownEvent.bind(this),
      _internal_touchStartEvent: this._private__mouseDownEvent.bind(this),
      _internal_pressedMouseMoveEvent: this._private__pressedMouseMoveEvent.bind(this),
      _internal_touchMoveEvent: this._private__pressedMouseMoveEvent.bind(this),
      _internal_mouseDownOutsideEvent: this._private__mouseDownOutsideEvent.bind(this),
      _internal_mouseUpEvent: this._private__mouseUpEvent.bind(this),
      _internal_touchEndEvent: this._private__mouseUpEvent.bind(this),
      _internal_mouseDoubleClickEvent: this._private__mouseDoubleClickEvent.bind(this),
      _internal_doubleTapEvent: this._private__mouseDoubleClickEvent.bind(this),
      _internal_mouseEnterEvent: this._private__mouseEnterEvent.bind(this),
      _internal_mouseLeaveEvent: this._private__mouseLeaveEvent.bind(this)
    };
    this._private__mouseEventHandler = new sM(this._private__topCanvasBinding.canvasElement, s, {
      _internal_treatVertTouchDragAsPageScroll: () => !this._private__options.handleScroll.vertTouchDrag,
      _internal_treatHorzTouchDragAsPageScroll: () => true
    });
  }
  _internal_destroy() {
    this._private__mouseEventHandler._internal_destroy();
    this._private__topCanvasBinding.unsubscribeSuggestedBitmapSizeChanged(this._private__topCanvasSuggestedBitmapSizeChangedHandler);
    Wp(this._private__topCanvasBinding.canvasElement);
    this._private__topCanvasBinding.dispose();
    this._private__canvasBinding.unsubscribeSuggestedBitmapSizeChanged(this._private__canvasSuggestedBitmapSizeChangedHandler);
    Wp(this._private__canvasBinding.canvasElement);
    this._private__canvasBinding.dispose();
    if (this._private__priceScale !== null) {
      this._private__priceScale._internal_onMarksChanged()._internal_unsubscribeAll(this);
    }
    this._private__priceScale = null;
  }
  _internal_getElement() {
    return this._private__cell;
  }
  _internal_fontSize() {
    return this._private__layoutOptions.fontSize;
  }
  _internal_rendererOptions() {
    const e = this._private__rendererOptionsProvider._internal_options();
    if (this._private__font !== e._internal_font) {
      this._private__widthCache._internal_reset();
      this._private__font = e._internal_font;
    }
    return e;
  }
  _internal_optimalWidth() {
    if (this._private__priceScale === null) {
      return 0;
    }
    let e = 0;
    const n = this._internal_rendererOptions();
    const i = X(this._private__canvasBinding.canvasElement.getContext("2d", {
      colorSpace: this._private__pane._internal_chart()._internal_options().layout.colorSpace
    }));
    i.save();
    const r = this._private__priceScale._internal_marks();
    i.font = this._private__baseFont();
    if (r.length > 0) {
      e = Math.max(this._private__widthCache._internal_measureText(i, r[0]._internal_label), this._private__widthCache._internal_measureText(i, r[r.length - 1]._internal_label));
    }
    const a = this._private__backLabels();
    for (let d = a.length; d--;) {
      const u = this._private__widthCache._internal_measureText(i, a[d]._internal_text());
      if (u > e) {
        e = u;
      }
    }
    const o = this._private__priceScale._internal_firstValue();
    if (o !== null && this._private__size !== null && Dfe(this._private__options.crosshair)) {
      const d = this._private__priceScale._internal_coordinateToPrice(1, o);
      const u = this._private__priceScale._internal_coordinateToPrice(this._private__size.height - 2, o);
      e = Math.max(e, this._private__widthCache._internal_measureText(i, this._private__priceScale._internal_formatPrice(Math.floor(Math.min(d, u)) + 0.11111111111111, o)), this._private__widthCache._internal_measureText(i, this._private__priceScale._internal_formatPrice(Math.ceil(Math.max(d, u)) - 0.11111111111111, o)));
    }
    i.restore();
    const s = e || 34;
    const c = Math.ceil(n._internal_borderSize + n._internal_tickLength + n._internal_paddingInner + n._internal_paddingOuter + 5 + s);
    return fL(c);
  }
  _internal_setSize(e) {
    if (this._private__size === null || !mp(this._private__size, e)) {
      this._private__size = e;
      this._private__isSettingSize = true;
      this._private__canvasBinding.resizeCanvasElement(e);
      this._private__topCanvasBinding.resizeCanvasElement(e);
      this._private__isSettingSize = false;
      this._private__cell.style.width = `${e.width}px`;
      this._private__cell.style.height = `${e.height}px`;
    }
  }
  _internal_getWidth() {
    return X(this._private__size).width;
  }
  _internal_setPriceScale(e) {
    if (this._private__priceScale !== e) {
      if (this._private__priceScale !== null) {
        this._private__priceScale._internal_onMarksChanged()._internal_unsubscribeAll(this);
      }
      this._private__priceScale = e;
      e._internal_onMarksChanged()._internal_subscribe(this._private__onMarksChanged.bind(this), this);
    }
  }
  _internal_priceScale() {
    return this._private__priceScale;
  }
  _internal_reset() {
    const e = this._private__pane._internal_state();
    this._private__pane._internal_chart()._internal_model()._internal_resetPriceScale(e, X(this._internal_priceScale()));
  }
  _internal_paint(e) {
    if (this._private__size === null) {
      return;
    }
    const n = {
      colorSpace: this._private__pane._internal_chart()._internal_options().layout.colorSpace
    };
    if (e !== 1) {
      this._private__alignLabels();
      this._private__canvasBinding.applySuggestedBitmapSize();
      const r = Up(this._private__canvasBinding, n);
      if (r !== null) {
        r.useBitmapCoordinateSpace(a => {
          this._private__drawBackground(a);
          this._private__drawBorder(a);
        });
        this._private__pane._internal_drawAdditionalSources(r, this._private__sourceBottomPaneViews);
        this._private__drawTickMarks(r);
        this._private__pane._internal_drawAdditionalSources(r, this._private__sourcePaneViews);
        this._private__drawBackLabels(r);
      }
    }
    this._private__topCanvasBinding.applySuggestedBitmapSize();
    const i = Up(this._private__topCanvasBinding, n);
    if (i !== null) {
      i.useBitmapCoordinateSpace(({
        context: r,
        bitmapSize: a
      }) => {
        r.clearRect(0, 0, a.width, a.height);
      });
      this._private__drawCrosshairLabel(i);
      this._private__pane._internal_drawAdditionalSources(i, this._private__sourceTopPaneViews);
    }
  }
  _internal_getBitmapSize() {
    return this._private__canvasBinding.bitmapSize;
  }
  _internal_drawBitmap(e, n, i, r) {
    const a = this._internal_getBitmapSize();
    if (a.width > 0 && a.height > 0 && (e.drawImage(this._private__canvasBinding.canvasElement, n, i), r)) {
      const o = this._private__topCanvasBinding.canvasElement;
      e.drawImage(o, n, i);
    }
  }
  _internal_update() {
    this._private__priceScale?._internal_marks();
  }
  _private__mouseDownEvent(e) {
    if (this._private__priceScale === null || this._private__priceScale._internal_isEmpty() || !this._private__options.handleScale.axisPressedMouseMove.price) {
      return;
    }
    const n = this._private__pane._internal_chart()._internal_model();
    const i = this._private__pane._internal_state();
    this._private__mousedown = true;
    n._internal_startScalePrice(i, this._private__priceScale, e.localY);
  }
  _private__pressedMouseMoveEvent(e) {
    if (this._private__priceScale === null || !this._private__options.handleScale.axisPressedMouseMove.price) {
      return;
    }
    const n = this._private__pane._internal_chart()._internal_model();
    const i = this._private__pane._internal_state();
    const r = this._private__priceScale;
    n._internal_scalePriceTo(i, r, e.localY);
  }
  _private__mouseDownOutsideEvent() {
    if (this._private__priceScale === null || !this._private__options.handleScale.axisPressedMouseMove.price) {
      return;
    }
    const e = this._private__pane._internal_chart()._internal_model();
    const n = this._private__pane._internal_state();
    const i = this._private__priceScale;
    if (this._private__mousedown) {
      this._private__mousedown = false;
      e._internal_endScalePrice(n, i);
    }
  }
  _private__mouseUpEvent(e) {
    if (this._private__priceScale === null || !this._private__options.handleScale.axisPressedMouseMove.price) {
      return;
    }
    const n = this._private__pane._internal_chart()._internal_model();
    const i = this._private__pane._internal_state();
    this._private__mousedown = false;
    n._internal_endScalePrice(i, this._private__priceScale);
  }
  _private__mouseDoubleClickEvent(e) {
    if (this._private__options.handleScale.axisDoubleClickReset.price) {
      this._internal_reset();
    }
  }
  _private__mouseEnterEvent(e) {
    if (this._private__priceScale === null) {
      return;
    }
    if (this._private__pane._internal_chart()._internal_model()._internal_options().handleScale.axisPressedMouseMove.price && !this._private__priceScale._internal_isPercentage() && !this._private__priceScale._internal_isIndexedTo100()) {
      this._private__setCursor(1);
    }
  }
  _private__mouseLeaveEvent(e) {
    this._private__setCursor(0);
  }
  _private__backLabels() {
    const e = [];
    const n = this._private__priceScale === null ? undefined : this._private__priceScale;
    (r => {
      for (let a = 0; a < r.length; ++a) {
        const s = r[a]._internal_priceAxisViews(this._private__pane._internal_state(), n);
        for (let c = 0; c < s.length; c++) {
          e.push(s[c]);
        }
      }
    })(this._private__pane._internal_state()._internal_orderedSources());
    return e;
  }
  _private__drawBackground({
    context: e,
    bitmapSize: n
  }) {
    const {
      width: i,
      height: r
    } = n;
    const a = this._private__pane._internal_state()._internal_model();
    const o = a._internal_backgroundTopColor();
    const s = a._internal_backgroundBottomColor();
    if (o === s) {
      nM(e, 0, 0, i, r, o);
    } else {
      NG(e, 0, 0, i, r, o, s);
    }
  }
  _private__drawBorder({
    context: e,
    bitmapSize: n,
    horizontalPixelRatio: i
  }) {
    if (this._private__size === null || this._private__priceScale === null || !this._private__priceScale._internal_options().borderVisible) {
      return;
    }
    e.fillStyle = this._private__priceScale._internal_options().borderColor;
    const r = Math.max(1, Math.floor(this._internal_rendererOptions()._internal_borderSize * i));
    let a;
    if (this._private__isLeft) {
      a = n.width - r;
    } else {
      a = 0;
    }
    e.fillRect(a, 0, r, n.height);
  }
  _private__drawTickMarks(e) {
    if (this._private__size === null || this._private__priceScale === null) {
      return;
    }
    const n = this._private__priceScale._internal_marks();
    const i = this._private__priceScale._internal_options();
    const r = this._internal_rendererOptions();
    const a = this._private__isLeft ? this._private__size.width - r._internal_tickLength : 0;
    if (i.borderVisible && i.ticksVisible) {
      e.useBitmapCoordinateSpace(({
        context: o,
        horizontalPixelRatio: s,
        verticalPixelRatio: c
      }) => {
        o.fillStyle = i.borderColor;
        const d = Math.max(1, Math.floor(c));
        const u = Math.floor(c * 0.5);
        const h = Math.round(r._internal_tickLength * s);
        o.beginPath();
        for (const p of n) {
          o.rect(Math.floor(a * s), Math.round(p._internal_coord * c) - u, h, d);
        }
        o.fill();
      });
    }
    e.useMediaCoordinateSpace(({
      context: o
    }) => {
      o.font = this._private__baseFont();
      o.fillStyle = i.textColor ?? this._private__layoutOptions.textColor;
      o.textAlign = this._private__isLeft ? "right" : "left";
      o.textBaseline = "middle";
      const s = this._private__isLeft ? Math.round(a - r._internal_paddingInner) : Math.round(a + r._internal_tickLength + r._internal_paddingInner);
      const c = n.map(d => this._private__widthCache._internal_yMidCorrection(o, d._internal_label));
      for (let d = n.length; d--;) {
        const u = n[d];
        o.fillText(u._internal_label, s, u._internal_coord + c[d]);
      }
    });
  }
  _private__alignLabels() {
    if (this._private__size === null || this._private__priceScale === null) {
      return;
    }
    let e = this._private__size.height / 2;
    const n = [];
    const i = this._private__priceScale._internal_orderedSources().slice();
    const a = this._private__pane._internal_state();
    const o = this._internal_rendererOptions();
    if (this._private__priceScale === a._internal_defaultVisiblePriceScale()) {
      this._private__pane._internal_state()._internal_orderedSources().forEach(p => {
        if (a._internal_isOverlay(p)) {
          i.push(p);
        }
      });
    }
    const c = this._private__priceScale._internal_dataSources()[0];
    const d = this._private__priceScale;
    (p => {
      p.forEach(f => {
        const m = f._internal_priceAxisViews(a, d);
        m.forEach(g => {
          if (g._internal_isVisible() && g._internal_getFixedCoordinate() === null) {
            g._internal_setRenderCoordinate(null);
            n.push(g);
          }
        });
        if (c === f && m.length > 0) {
          e = m[0]._internal_coordinate();
        }
      });
    })(i);
    if (this._private__priceScale._internal_options().alignLabels) {
      this._private__fixLabelOverlap(n, o, e);
    }
  }
  _private__fixLabelOverlap(e, n, i) {
    if (this._private__size === null) {
      return;
    }
    const r = e.filter(o => o._internal_coordinate() <= i);
    const a = e.filter(o => o._internal_coordinate() > i);
    r.sort((o, s) => s._internal_coordinate() - o._internal_coordinate());
    if (r.length && a.length) {
      a.push(r[0]);
    }
    a.sort((o, s) => o._internal_coordinate() - s._internal_coordinate());
    for (const o of e) {
      const s = Math.floor(o._internal_height(n) / 2);
      const c = o._internal_coordinate();
      if (c > -s && c < s) {
        o._internal_setRenderCoordinate(s);
      }
      if (c > this._private__size.height - s && c < this._private__size.height + s) {
        o._internal_setRenderCoordinate(this._private__size.height - s);
      }
    }
    H9(r, 1, this._private__size.height, n);
    H9(a, -1, this._private__size.height, n);
  }
  _private__drawBackLabels(e) {
    if (this._private__size === null) {
      return;
    }
    const n = this._private__backLabels();
    const i = this._internal_rendererOptions();
    const r = this._private__isLeft ? "right" : "left";
    n.forEach(a => {
      if (a._internal_isAxisLabelVisible()) {
        a._internal_renderer(X(this._private__priceScale))._internal_draw(e, i, this._private__widthCache, r);
      }
    });
  }
  _private__drawCrosshairLabel(e) {
    if (this._private__size === null || this._private__priceScale === null) {
      return;
    }
    const n = this._private__pane._internal_chart()._internal_model();
    const i = [];
    const r = this._private__pane._internal_state();
    const a = n._internal_crosshairSource()._internal_priceAxisViews(r, this._private__priceScale);
    if (a.length) {
      i.push(a);
    }
    const o = this._internal_rendererOptions();
    const s = this._private__isLeft ? "right" : "left";
    i.forEach(c => {
      c.forEach(d => {
        d._internal_renderer(X(this._private__priceScale))._internal_draw(e, o, this._private__widthCache, s);
      });
    });
  }
  _private__setCursor(e) {
    this._private__cell.style.cursor = e === 1 ? "ns-resize" : "default";
  }
  _private__onMarksChanged() {
    const e = this._internal_optimalWidth();
    if (this._private__prevOptimalWidth < e) {
      this._private__pane._internal_chart()._internal_model()._internal_fullUpdate();
    }
    this._private__prevOptimalWidth = e;
  }
  _private__baseFont() {
    return x0(this._private__layoutOptions.fontSize, this._private__layoutOptions.fontFamily);
  }
}
function Nfe(t, e) {
  return t._internal_bottomPaneViews?.(e) ?? [];
}
function V9(t, e) {
  return t._internal_paneViews?.(e) ?? [];
}
function G9(t, e) {
  return t._internal_labelPaneViews?.(e) ?? [];
}
function Ofe(t, e) {
  return t._internal_topPaneViews?.(e) ?? [];
}
class X3 {
  constructor(e, n) {
    this._private__size = ct({
      width: 0,
      height: 0
    });
    this._private__leftPriceAxisWidget = null;
    this._private__rightPriceAxisWidget = null;
    this._private__attributionLogoWidget = null;
    this._private__startScrollingPos = null;
    this._private__isScrolling = false;
    this._private__clicked = new hn();
    this._private__dblClicked = new hn();
    this._private__prevPinchScale = 0;
    this._private__longTap = false;
    this._private__startTrackPoint = null;
    this._private__exitTrackingModeOnNextTry = false;
    this._private__initCrosshairPosition = null;
    this._private__scrollXAnimation = null;
    this._private__isSettingSize = false;
    this._private__canvasSuggestedBitmapSizeChangedHandler = () => {
      if (!this._private__isSettingSize && this._private__state !== null) {
        this._private__model()._internal_lightUpdate();
      }
    };
    this._private__topCanvasSuggestedBitmapSizeChangedHandler = () => {
      if (!this._private__isSettingSize && this._private__state !== null) {
        this._private__model()._internal_lightUpdate();
      }
    };
    this._private__chart = e;
    this._private__state = n;
    this._private__state._internal_onDestroyed()._internal_subscribe(this._private__onStateDestroyed.bind(this), this, true);
    this._private__paneCell = document.createElement("td");
    this._private__paneCell.style.padding = "0";
    this._private__paneCell.style.position = "relative";
    const i = document.createElement("div");
    i.style.width = "100%";
    i.style.height = "100%";
    i.style.position = "relative";
    i.style.overflow = "hidden";
    this._private__leftAxisCell = document.createElement("td");
    this._private__leftAxisCell.style.padding = "0";
    this._private__rightAxisCell = document.createElement("td");
    this._private__rightAxisCell.style.padding = "0";
    this._private__paneCell.appendChild(i);
    this._private__canvasBinding = Hp(i, ct({
      width: 16,
      height: 16
    }));
    this._private__canvasBinding.subscribeSuggestedBitmapSizeChanged(this._private__canvasSuggestedBitmapSizeChangedHandler);
    const r = this._private__canvasBinding.canvasElement;
    r.style.position = "absolute";
    r.style.zIndex = "1";
    r.style.left = "0";
    r.style.top = "0";
    this._private__topCanvasBinding = Hp(i, ct({
      width: 16,
      height: 16
    }));
    this._private__topCanvasBinding.subscribeSuggestedBitmapSizeChanged(this._private__topCanvasSuggestedBitmapSizeChangedHandler);
    const a = this._private__topCanvasBinding.canvasElement;
    a.style.position = "absolute";
    a.style.zIndex = "2";
    a.style.left = "0";
    a.style.top = "0";
    this._private__rowElement = document.createElement("tr");
    this._private__rowElement.appendChild(this._private__leftAxisCell);
    this._private__rowElement.appendChild(this._private__paneCell);
    this._private__rowElement.appendChild(this._private__rightAxisCell);
    this._internal_updatePriceAxisWidgetsStates();
    this._private__mouseEventHandler = new sM(this._private__topCanvasBinding.canvasElement, this, {
      _internal_treatVertTouchDragAsPageScroll: () => this._private__startTrackPoint === null && !this._private__chart._internal_options().handleScroll.vertTouchDrag,
      _internal_treatHorzTouchDragAsPageScroll: () => this._private__startTrackPoint === null && !this._private__chart._internal_options().handleScroll.horzTouchDrag
    });
  }
  _internal_destroy() {
    if (this._private__leftPriceAxisWidget !== null) {
      this._private__leftPriceAxisWidget._internal_destroy();
    }
    if (this._private__rightPriceAxisWidget !== null) {
      this._private__rightPriceAxisWidget._internal_destroy();
    }
    this._private__attributionLogoWidget = null;
    this._private__topCanvasBinding.unsubscribeSuggestedBitmapSizeChanged(this._private__topCanvasSuggestedBitmapSizeChangedHandler);
    Wp(this._private__topCanvasBinding.canvasElement);
    this._private__topCanvasBinding.dispose();
    this._private__canvasBinding.unsubscribeSuggestedBitmapSizeChanged(this._private__canvasSuggestedBitmapSizeChangedHandler);
    Wp(this._private__canvasBinding.canvasElement);
    this._private__canvasBinding.dispose();
    if (this._private__state !== null) {
      this._private__state._internal_onDestroyed()._internal_unsubscribeAll(this);
      this._private__state._internal_destroy();
    }
    this._private__mouseEventHandler._internal_destroy();
  }
  _internal_state() {
    return X(this._private__state);
  }
  _internal_setState(e) {
    if (this._private__state !== null) {
      this._private__state._internal_onDestroyed()._internal_unsubscribeAll(this);
    }
    this._private__state = e;
    if (this._private__state !== null) {
      this._private__state._internal_onDestroyed()._internal_subscribe(X3.prototype._private__onStateDestroyed.bind(this), this, true);
    }
    this._internal_updatePriceAxisWidgetsStates();
    if (this._private__chart._internal_paneWidgets().indexOf(this) === this._private__chart._internal_paneWidgets().length - 1) {
      this._private__attributionLogoWidget = this._private__attributionLogoWidget ?? new Lfe(this._private__paneCell, this._private__chart);
      this._private__attributionLogoWidget._internal_update();
    } else {
      this._private__attributionLogoWidget?._internal_removeElement();
      this._private__attributionLogoWidget = null;
    }
  }
  _internal_chart() {
    return this._private__chart;
  }
  _internal_getElement() {
    return this._private__rowElement;
  }
  _internal_updatePriceAxisWidgetsStates() {
    if (this._private__state !== null && (this._private__recreatePriceAxisWidgets(), this._private__model()._internal_serieses().length !== 0)) {
      if (this._private__leftPriceAxisWidget !== null) {
        const e = this._private__state._internal_leftPriceScale();
        this._private__leftPriceAxisWidget._internal_setPriceScale(X(e));
      }
      if (this._private__rightPriceAxisWidget !== null) {
        const e = this._private__state._internal_rightPriceScale();
        this._private__rightPriceAxisWidget._internal_setPriceScale(X(e));
      }
    }
  }
  _internal_updatePriceAxisWidgets() {
    if (this._private__leftPriceAxisWidget !== null) {
      this._private__leftPriceAxisWidget._internal_update();
    }
    if (this._private__rightPriceAxisWidget !== null) {
      this._private__rightPriceAxisWidget._internal_update();
    }
  }
  _internal_stretchFactor() {
    if (this._private__state !== null) {
      return this._private__state._internal_stretchFactor();
    } else {
      return 0;
    }
  }
  _internal_setStretchFactor(e) {
    if (this._private__state) {
      this._private__state._internal_setStretchFactor(e);
    }
  }
  _internal_mouseEnterEvent(e) {
    if (!this._private__state) {
      return;
    }
    this._private__onMouseEvent();
    const n = e.localX;
    const i = e.localY;
    this._private__setCrosshairPosition(n, i, e);
  }
  _internal_mouseDownEvent(e) {
    this._private__onMouseEvent();
    this._private__mouseTouchDownEvent();
    this._private__setCrosshairPosition(e.localX, e.localY, e);
  }
  _internal_mouseMoveEvent(e) {
    if (!this._private__state) {
      return;
    }
    this._private__onMouseEvent();
    const n = e.localX;
    const i = e.localY;
    this._private__setCrosshairPosition(n, i, e);
  }
  _internal_mouseClickEvent(e) {
    if (this._private__state !== null) {
      this._private__onMouseEvent();
      this._private__fireClickedDelegate(e);
    }
  }
  _internal_mouseDoubleClickEvent(e) {
    if (this._private__state !== null) {
      this._private__fireMouseClickDelegate(this._private__dblClicked, e);
    }
  }
  _internal_doubleTapEvent(e) {
    this._internal_mouseDoubleClickEvent(e);
  }
  _internal_pressedMouseMoveEvent(e) {
    this._private__onMouseEvent();
    this._private__pressedMouseTouchMoveEvent(e);
    this._private__setCrosshairPosition(e.localX, e.localY, e);
  }
  _internal_mouseUpEvent(e) {
    if (this._private__state !== null) {
      this._private__onMouseEvent();
      this._private__longTap = false;
      this._private__endScroll(e);
    }
  }
  _internal_tapEvent(e) {
    if (this._private__state !== null) {
      this._private__fireClickedDelegate(e);
    }
  }
  _internal_longTapEvent(e) {
    this._private__longTap = true;
    if (this._private__startTrackPoint === null) {
      const n = {
        x: e.localX,
        y: e.localY
      };
      this._private__startTrackingMode(n, n, e);
    }
  }
  _internal_mouseLeaveEvent(e) {
    if (this._private__state !== null) {
      this._private__onMouseEvent();
      this._private__state._internal_model()._internal_setHoveredSource(null);
      this._private__clearCrosshairPosition();
    }
  }
  _internal_clicked() {
    return this._private__clicked;
  }
  _internal_dblClicked() {
    return this._private__dblClicked;
  }
  _internal_pinchStartEvent() {
    this._private__prevPinchScale = 1;
    this._private__model()._internal_stopTimeScaleAnimation();
  }
  _internal_pinchEvent(e, n) {
    if (!this._private__chart._internal_options().handleScale.pinch) {
      return;
    }
    const i = (n - this._private__prevPinchScale) * 5;
    this._private__prevPinchScale = n;
    this._private__model()._internal_zoomTime(e._internal_x, i);
  }
  _internal_touchStartEvent(e) {
    this._private__longTap = false;
    this._private__exitTrackingModeOnNextTry = this._private__startTrackPoint !== null;
    this._private__mouseTouchDownEvent();
    const n = this._private__model()._internal_crosshairSource();
    if (this._private__startTrackPoint !== null && n._internal_visible()) {
      this._private__initCrosshairPosition = {
        x: n._internal_appliedX(),
        y: n._internal_appliedY()
      };
      this._private__startTrackPoint = {
        x: e.localX,
        y: e.localY
      };
    }
  }
  _internal_touchMoveEvent(e) {
    if (this._private__state === null) {
      return;
    }
    const n = e.localX;
    const i = e.localY;
    if (this._private__startTrackPoint !== null) {
      this._private__exitTrackingModeOnNextTry = false;
      const r = X(this._private__initCrosshairPosition);
      const a = r.x + (n - this._private__startTrackPoint.x);
      const o = r.y + (i - this._private__startTrackPoint.y);
      this._private__setCrosshairPosition(a, o, e);
      return;
    }
    this._private__pressedMouseTouchMoveEvent(e);
  }
  _internal_touchEndEvent(e) {
    if (this._internal_chart()._internal_options().trackingMode.exitMode === 0) {
      this._private__exitTrackingModeOnNextTry = true;
    }
    this._private__tryExitTrackingMode();
    this._private__endScroll(e);
  }
  _internal_hitTest(e, n) {
    const i = this._private__state;
    if (i === null) {
      return null;
    } else {
      return YG(i, e, n);
    }
  }
  _internal_setPriceAxisSize(e, n) {
    const i = n === "left" ? this._private__leftPriceAxisWidget : this._private__rightPriceAxisWidget;
    X(i)._internal_setSize(ct({
      width: e,
      height: this._private__size.height
    }));
  }
  _internal_getSize() {
    return this._private__size;
  }
  _internal_setSize(e) {
    if (!mp(this._private__size, e)) {
      this._private__size = e;
      this._private__isSettingSize = true;
      this._private__canvasBinding.resizeCanvasElement(e);
      this._private__topCanvasBinding.resizeCanvasElement(e);
      this._private__isSettingSize = false;
      this._private__paneCell.style.width = e.width + "px";
      this._private__paneCell.style.height = e.height + "px";
    }
  }
  _internal_recalculatePriceScales() {
    const e = X(this._private__state);
    e._internal_recalculatePriceScale(e._internal_leftPriceScale());
    e._internal_recalculatePriceScale(e._internal_rightPriceScale());
    for (const n of e._internal_dataSources()) {
      if (e._internal_isOverlay(n)) {
        const i = n._internal_priceScale();
        if (i !== null) {
          e._internal_recalculatePriceScale(i);
        }
        n._internal_updateAllViews();
      }
    }
    for (const n of e._internal_primitives()) {
      n._internal_updateAllViews();
    }
  }
  _internal_getBitmapSize() {
    return this._private__canvasBinding.bitmapSize;
  }
  _internal_drawBitmap(e, n, i, r) {
    const a = this._internal_getBitmapSize();
    if (a.width > 0 && a.height > 0 && (e.drawImage(this._private__canvasBinding.canvasElement, n, i), r)) {
      const o = this._private__topCanvasBinding.canvasElement;
      if (e !== null) {
        e.drawImage(o, n, i);
      }
    }
  }
  _internal_paint(e) {
    if (e === 0 || this._private__state === null) {
      return;
    }
    if (e > 1) {
      this._internal_recalculatePriceScales();
    }
    if (this._private__leftPriceAxisWidget !== null) {
      this._private__leftPriceAxisWidget._internal_paint(e);
    }
    if (this._private__rightPriceAxisWidget !== null) {
      this._private__rightPriceAxisWidget._internal_paint(e);
    }
    const n = {
      colorSpace: this._private__chart._internal_options().layout.colorSpace
    };
    if (e !== 1) {
      this._private__canvasBinding.applySuggestedBitmapSize();
      const r = Up(this._private__canvasBinding, n);
      if (r !== null) {
        r.useBitmapCoordinateSpace(a => {
          this._private__drawBackground(a);
        });
        if (this._private__state) {
          this._private__drawSources(r, Nfe);
          this._private__drawGrid(r);
          this._private__drawSources(r, V9);
          this._private__drawSources(r, G9);
        }
      }
    }
    this._private__topCanvasBinding.applySuggestedBitmapSize();
    const i = Up(this._private__topCanvasBinding, n);
    if (i !== null) {
      i.useBitmapCoordinateSpace(({
        context: r,
        bitmapSize: a
      }) => {
        r.clearRect(0, 0, a.width, a.height);
      });
      this._private__drawCrosshair(i);
      this._private__drawSources(i, Ofe);
      this._private__drawSources(i, G9);
    }
  }
  _internal_leftPriceAxisWidget() {
    return this._private__leftPriceAxisWidget;
  }
  _internal_rightPriceAxisWidget() {
    return this._private__rightPriceAxisWidget;
  }
  _internal_drawAdditionalSources(e, n) {
    this._private__drawSources(e, n);
  }
  _private__onStateDestroyed() {
    if (this._private__state !== null) {
      this._private__state._internal_onDestroyed()._internal_unsubscribeAll(this);
    }
    this._private__state = null;
  }
  _private__fireClickedDelegate(e) {
    this._private__fireMouseClickDelegate(this._private__clicked, e);
  }
  _private__fireMouseClickDelegate(e, n) {
    const i = n.localX;
    const r = n.localY;
    if (e._internal_hasListeners()) {
      e._internal_fire(this._private__model()._internal_timeScale()._internal_coordinateToIndex(i), {
        x: i,
        y: r
      }, n);
    }
  }
  _private__drawBackground({
    context: e,
    bitmapSize: n
  }) {
    const {
      width: i,
      height: r
    } = n;
    const a = this._private__model();
    const o = a._internal_backgroundTopColor();
    const s = a._internal_backgroundBottomColor();
    if (o === s) {
      nM(e, 0, 0, i, r, s);
    } else {
      NG(e, 0, 0, i, r, o, s);
    }
  }
  _private__drawGrid(e) {
    const n = X(this._private__state);
    const r = n._internal_grid()._internal_paneView()._internal_renderer(n);
    if (r !== null) {
      r._internal_draw(e, false);
    }
  }
  _private__drawCrosshair(e) {
    this._private__drawSourceImpl(e, V9, q2, this._private__model()._internal_crosshairSource());
  }
  _private__drawSources(e, n) {
    const i = X(this._private__state);
    const r = i._internal_orderedSources();
    const a = i._internal_primitives();
    for (const o of a) {
      this._private__drawSourceImpl(e, n, mL, o);
    }
    for (const o of r) {
      this._private__drawSourceImpl(e, n, mL, o);
    }
    for (const o of a) {
      this._private__drawSourceImpl(e, n, q2, o);
    }
    for (const o of r) {
      this._private__drawSourceImpl(e, n, q2, o);
    }
  }
  _private__drawSourceImpl(e, n, i, r) {
    const a = X(this._private__state);
    const o = a._internal_model()._internal_hoveredSource();
    const s = o !== null && o._internal_source === r;
    const c = o !== null && s && o._internal_object !== undefined ? o._internal_object._internal_hitTestData : undefined;
    gL(n, u => i(u, e, s, c), r, a);
  }
  _private__recreatePriceAxisWidgets() {
    if (this._private__state === null) {
      return;
    }
    const e = this._private__chart;
    const n = this._private__state._internal_leftPriceScale()._internal_options().visible;
    const i = this._private__state._internal_rightPriceScale()._internal_options().visible;
    if (!n && this._private__leftPriceAxisWidget !== null) {
      this._private__leftAxisCell.removeChild(this._private__leftPriceAxisWidget._internal_getElement());
      this._private__leftPriceAxisWidget._internal_destroy();
      this._private__leftPriceAxisWidget = null;
    }
    if (!i && this._private__rightPriceAxisWidget !== null) {
      this._private__rightAxisCell.removeChild(this._private__rightPriceAxisWidget._internal_getElement());
      this._private__rightPriceAxisWidget._internal_destroy();
      this._private__rightPriceAxisWidget = null;
    }
    const r = e._internal_model()._internal_rendererOptionsProvider();
    if (n && this._private__leftPriceAxisWidget === null) {
      this._private__leftPriceAxisWidget = new W9(this, e._internal_options(), r, "left");
      this._private__leftAxisCell.appendChild(this._private__leftPriceAxisWidget._internal_getElement());
    }
    if (i && this._private__rightPriceAxisWidget === null) {
      this._private__rightPriceAxisWidget = new W9(this, e._internal_options(), r, "right");
      this._private__rightAxisCell.appendChild(this._private__rightPriceAxisWidget._internal_getElement());
    }
  }
  _private__preventScroll(e) {
    return e._internal_isTouch && this._private__longTap || this._private__startTrackPoint !== null;
  }
  _private__setCrosshairPosition(e, n, i) {
    e = Math.max(0, Math.min(e, this._private__size.width - 1));
    n = Math.max(0, Math.min(n, this._private__size.height - 1));
    this._private__model()._internal_setAndSaveCurrentPosition(e, n, i, X(this._private__state));
  }
  _private__clearCrosshairPosition() {
    this._private__model()._internal_clearCurrentPosition();
  }
  _private__tryExitTrackingMode() {
    if (this._private__exitTrackingModeOnNextTry) {
      this._private__startTrackPoint = null;
      this._private__clearCrosshairPosition();
    }
  }
  _private__startTrackingMode(e, n, i) {
    this._private__startTrackPoint = e;
    this._private__exitTrackingModeOnNextTry = false;
    this._private__setCrosshairPosition(n.x, n.y, i);
    const r = this._private__model()._internal_crosshairSource();
    this._private__initCrosshairPosition = {
      x: r._internal_appliedX(),
      y: r._internal_appliedY()
    };
  }
  _private__model() {
    return this._private__chart._internal_model();
  }
  _private__endScroll(e) {
    if (!this._private__isScrolling) {
      return;
    }
    const n = this._private__model();
    const i = this._internal_state();
    n._internal_endScrollPrice(i, i._internal_defaultPriceScale());
    this._private__startScrollingPos = null;
    this._private__isScrolling = false;
    n._internal_endScrollTime();
    if (this._private__scrollXAnimation !== null) {
      const r = performance.now();
      const a = n._internal_timeScale();
      this._private__scrollXAnimation._internal_start(a._internal_rightOffset(), r);
      if (!this._private__scrollXAnimation._internal_finished(r)) {
        n._internal_setTimeScaleAnimation(this._private__scrollXAnimation);
      }
    }
  }
  _private__onMouseEvent() {
    this._private__startTrackPoint = null;
  }
  _private__mouseTouchDownEvent() {
    if (!this._private__state) {
      return;
    }
    this._private__model()._internal_stopTimeScaleAnimation();
    if (document.activeElement !== document.body && document.activeElement !== document.documentElement) {
      X(document.activeElement).blur();
    } else {
      const n = document.getSelection();
      if (n !== null) {
        n.removeAllRanges();
      }
    }
    if (!this._private__state._internal_defaultPriceScale()._internal_isEmpty()) {
      this._private__model()._internal_timeScale()._internal_isEmpty();
    }
  }
  _private__pressedMouseTouchMoveEvent(e) {
    if (this._private__state === null) {
      return;
    }
    const n = this._private__model();
    const i = n._internal_timeScale();
    if (i._internal_isEmpty()) {
      return;
    }
    const r = this._private__chart._internal_options();
    const a = r.handleScroll;
    const o = r.kineticScroll;
    if ((!a.pressedMouseMove || e._internal_isTouch) && (!a.horzTouchDrag && !a.vertTouchDrag || !e._internal_isTouch)) {
      return;
    }
    const s = this._private__state._internal_defaultPriceScale();
    const c = performance.now();
    if (this._private__startScrollingPos === null && !this._private__preventScroll(e)) {
      this._private__startScrollingPos = {
        x: e.clientX,
        y: e.clientY,
        _internal_timestamp: c,
        _internal_localX: e.localX,
        _internal_localY: e.localY
      };
    }
    if (this._private__startScrollingPos !== null && !this._private__isScrolling && (this._private__startScrollingPos.x !== e.clientX || this._private__startScrollingPos.y !== e.clientY)) {
      if (e._internal_isTouch && o.touch || !e._internal_isTouch && o.mouse) {
        const d = i._internal_barSpacing();
        this._private__scrollXAnimation = new Efe(0.2 / d, 7 / d, 0.997, 15 / d);
        this._private__scrollXAnimation._internal_addPosition(i._internal_rightOffset(), this._private__startScrollingPos._internal_timestamp);
      } else {
        this._private__scrollXAnimation = null;
      }
      if (!s._internal_isEmpty()) {
        n._internal_startScrollPrice(this._private__state, s, e.localY);
      }
      n._internal_startScrollTime(e.localX);
      this._private__isScrolling = true;
    }
    if (this._private__isScrolling) {
      if (!s._internal_isEmpty()) {
        n._internal_scrollPriceTo(this._private__state, s, e.localY);
      }
      n._internal_scrollTimeTo(e.localX);
      if (this._private__scrollXAnimation !== null) {
        this._private__scrollXAnimation._internal_addPosition(i._internal_rightOffset(), c);
      }
    }
  }
}
class j9 {
  constructor(e, n, i, r, a) {
    this._private__invalidated = true;
    this._private__size = ct({
      width: 0,
      height: 0
    });
    this._private__canvasSuggestedBitmapSizeChangedHandler = () => this._internal_paint(3);
    this._private__isLeft = e === "left";
    this._private__rendererOptionsProvider = i._internal_rendererOptionsProvider;
    this._private__options = n;
    this._private__borderVisible = r;
    this._private__bottomColor = a;
    this._private__cell = document.createElement("div");
    this._private__cell.style.width = "25px";
    this._private__cell.style.height = "100%";
    this._private__cell.style.overflow = "hidden";
    this._private__canvasBinding = Hp(this._private__cell, ct({
      width: 16,
      height: 16
    }));
    this._private__canvasBinding.subscribeSuggestedBitmapSizeChanged(this._private__canvasSuggestedBitmapSizeChangedHandler);
  }
  _internal_destroy() {
    this._private__canvasBinding.unsubscribeSuggestedBitmapSizeChanged(this._private__canvasSuggestedBitmapSizeChangedHandler);
    Wp(this._private__canvasBinding.canvasElement);
    this._private__canvasBinding.dispose();
  }
  _internal_getElement() {
    return this._private__cell;
  }
  _internal_getSize() {
    return this._private__size;
  }
  _internal_setSize(e) {
    if (!mp(this._private__size, e)) {
      this._private__size = e;
      this._private__canvasBinding.resizeCanvasElement(e);
      this._private__cell.style.width = `${e.width}px`;
      this._private__cell.style.height = `${e.height}px`;
      this._private__invalidated = true;
    }
  }
  _internal_paint(e) {
    if (e < 3 && !this._private__invalidated || this._private__size.width === 0 || this._private__size.height === 0) {
      return;
    }
    this._private__invalidated = false;
    this._private__canvasBinding.applySuggestedBitmapSize();
    const n = Up(this._private__canvasBinding, {
      colorSpace: this._private__options.layout.colorSpace
    });
    if (n !== null) {
      n.useBitmapCoordinateSpace(i => {
        this._private__drawBackground(i);
        this._private__drawBorder(i);
      });
    }
  }
  _internal_getBitmapSize() {
    return this._private__canvasBinding.bitmapSize;
  }
  _internal_drawBitmap(e, n, i) {
    const r = this._internal_getBitmapSize();
    if (r.width > 0 && r.height > 0) {
      e.drawImage(this._private__canvasBinding.canvasElement, n, i);
    }
  }
  _private__drawBorder({
    context: e,
    bitmapSize: n,
    horizontalPixelRatio: i,
    verticalPixelRatio: r
  }) {
    if (!this._private__borderVisible()) {
      return;
    }
    e.fillStyle = this._private__options.timeScale.borderColor;
    const a = Math.floor(this._private__rendererOptionsProvider._internal_options()._internal_borderSize * i);
    const o = Math.floor(this._private__rendererOptionsProvider._internal_options()._internal_borderSize * r);
    const s = this._private__isLeft ? n.width - a : 0;
    e.fillRect(s, 0, a, o);
  }
  _private__drawBackground({
    context: e,
    bitmapSize: n
  }) {
    nM(e, 0, 0, n.width, n.height, this._private__bottomColor());
  }
}
function Q3(t) {
  return e => e._internal_timePaneViews?.(t) ?? [];
}
const Bfe = Q3("normal");
const Ffe = Q3("top");
const qfe = Q3("bottom");
class Ufe {
  constructor(e, n) {
    this._private__leftStub = null;
    this._private__rightStub = null;
    this._private__rendererOptions = null;
    this._private__mouseDown = false;
    this._private__size = ct({
      width: 0,
      height: 0
    });
    this._private__sizeChanged = new hn();
    this._private__widthCache = new k0(5);
    this._private__isSettingSize = false;
    this._private__canvasSuggestedBitmapSizeChangedHandler = () => {
      if (!this._private__isSettingSize) {
        this._private__chart._internal_model()._internal_lightUpdate();
      }
    };
    this._private__topCanvasSuggestedBitmapSizeChangedHandler = () => {
      if (!this._private__isSettingSize) {
        this._private__chart._internal_model()._internal_lightUpdate();
      }
    };
    this._private__chart = e;
    this._private__horzScaleBehavior = n;
    this._private__options = e._internal_options().layout;
    this._private__element = document.createElement("tr");
    this._private__leftStubCell = document.createElement("td");
    this._private__leftStubCell.style.padding = "0";
    this._private__rightStubCell = document.createElement("td");
    this._private__rightStubCell.style.padding = "0";
    this._private__cell = document.createElement("td");
    this._private__cell.style.height = "25px";
    this._private__cell.style.padding = "0";
    this._private__dv = document.createElement("div");
    this._private__dv.style.width = "100%";
    this._private__dv.style.height = "100%";
    this._private__dv.style.position = "relative";
    this._private__dv.style.overflow = "hidden";
    this._private__cell.appendChild(this._private__dv);
    this._private__canvasBinding = Hp(this._private__dv, ct({
      width: 16,
      height: 16
    }));
    this._private__canvasBinding.subscribeSuggestedBitmapSizeChanged(this._private__canvasSuggestedBitmapSizeChangedHandler);
    const i = this._private__canvasBinding.canvasElement;
    i.style.position = "absolute";
    i.style.zIndex = "1";
    i.style.left = "0";
    i.style.top = "0";
    this._private__topCanvasBinding = Hp(this._private__dv, ct({
      width: 16,
      height: 16
    }));
    this._private__topCanvasBinding.subscribeSuggestedBitmapSizeChanged(this._private__topCanvasSuggestedBitmapSizeChangedHandler);
    const r = this._private__topCanvasBinding.canvasElement;
    r.style.position = "absolute";
    r.style.zIndex = "2";
    r.style.left = "0";
    r.style.top = "0";
    this._private__element.appendChild(this._private__leftStubCell);
    this._private__element.appendChild(this._private__cell);
    this._private__element.appendChild(this._private__rightStubCell);
    this._private__recreateStubs();
    this._private__chart._internal_model()._internal_priceScalesOptionsChanged()._internal_subscribe(this._private__recreateStubs.bind(this), this);
    this._private__mouseEventHandler = new sM(this._private__topCanvasBinding.canvasElement, this, {
      _internal_treatVertTouchDragAsPageScroll: () => true,
      _internal_treatHorzTouchDragAsPageScroll: () => !this._private__chart._internal_options().handleScroll.horzTouchDrag
    });
  }
  _internal_destroy() {
    this._private__mouseEventHandler._internal_destroy();
    if (this._private__leftStub !== null) {
      this._private__leftStub._internal_destroy();
    }
    if (this._private__rightStub !== null) {
      this._private__rightStub._internal_destroy();
    }
    this._private__topCanvasBinding.unsubscribeSuggestedBitmapSizeChanged(this._private__topCanvasSuggestedBitmapSizeChangedHandler);
    Wp(this._private__topCanvasBinding.canvasElement);
    this._private__topCanvasBinding.dispose();
    this._private__canvasBinding.unsubscribeSuggestedBitmapSizeChanged(this._private__canvasSuggestedBitmapSizeChangedHandler);
    Wp(this._private__canvasBinding.canvasElement);
    this._private__canvasBinding.dispose();
  }
  _internal_getElement() {
    return this._private__element;
  }
  _internal_leftStub() {
    return this._private__leftStub;
  }
  _internal_rightStub() {
    return this._private__rightStub;
  }
  _internal_mouseDownEvent(e) {
    if (this._private__mouseDown) {
      return;
    }
    this._private__mouseDown = true;
    const n = this._private__chart._internal_model();
    if (!n._internal_timeScale()._internal_isEmpty() && !!this._private__chart._internal_options().handleScale.axisPressedMouseMove.time) {
      n._internal_startScaleTime(e.localX);
    }
  }
  _internal_touchStartEvent(e) {
    this._internal_mouseDownEvent(e);
  }
  _internal_mouseDownOutsideEvent() {
    const e = this._private__chart._internal_model();
    if (!e._internal_timeScale()._internal_isEmpty() && this._private__mouseDown) {
      this._private__mouseDown = false;
      if (this._private__chart._internal_options().handleScale.axisPressedMouseMove.time) {
        e._internal_endScaleTime();
      }
    }
  }
  _internal_pressedMouseMoveEvent(e) {
    const n = this._private__chart._internal_model();
    if (!n._internal_timeScale()._internal_isEmpty() && !!this._private__chart._internal_options().handleScale.axisPressedMouseMove.time) {
      n._internal_scaleTimeTo(e.localX);
    }
  }
  _internal_touchMoveEvent(e) {
    this._internal_pressedMouseMoveEvent(e);
  }
  _internal_mouseUpEvent() {
    this._private__mouseDown = false;
    const e = this._private__chart._internal_model();
    if (!e._internal_timeScale()._internal_isEmpty() || !!this._private__chart._internal_options().handleScale.axisPressedMouseMove.time) {
      e._internal_endScaleTime();
    }
  }
  _internal_touchEndEvent() {
    this._internal_mouseUpEvent();
  }
  _internal_mouseDoubleClickEvent() {
    if (this._private__chart._internal_options().handleScale.axisDoubleClickReset.time) {
      this._private__chart._internal_model()._internal_resetTimeScale();
    }
  }
  _internal_doubleTapEvent() {
    this._internal_mouseDoubleClickEvent();
  }
  _internal_mouseEnterEvent() {
    if (this._private__chart._internal_model()._internal_options().handleScale.axisPressedMouseMove.time) {
      this._private__setCursor(1);
    }
  }
  _internal_mouseLeaveEvent() {
    this._private__setCursor(0);
  }
  _internal_getSize() {
    return this._private__size;
  }
  _internal_sizeChanged() {
    return this._private__sizeChanged;
  }
  _internal_setSizes(e, n, i) {
    if (!mp(this._private__size, e)) {
      this._private__size = e;
      this._private__isSettingSize = true;
      this._private__canvasBinding.resizeCanvasElement(e);
      this._private__topCanvasBinding.resizeCanvasElement(e);
      this._private__isSettingSize = false;
      this._private__cell.style.width = `${e.width}px`;
      this._private__cell.style.height = `${e.height}px`;
      this._private__sizeChanged._internal_fire(e);
    }
    if (this._private__leftStub !== null) {
      this._private__leftStub._internal_setSize(ct({
        width: n,
        height: e.height
      }));
    }
    if (this._private__rightStub !== null) {
      this._private__rightStub._internal_setSize(ct({
        width: i,
        height: e.height
      }));
    }
  }
  _internal_optimalHeight() {
    const e = this._private__getRendererOptions();
    return Math.ceil(e._internal_borderSize + e._internal_tickLength + e._internal_fontSize + e._internal_paddingTop + e._internal_paddingBottom + e._internal_labelBottomOffset);
  }
  _internal_update() {
    this._private__chart._internal_model()._internal_timeScale()._internal_marks();
  }
  _internal_getBitmapSize() {
    return this._private__canvasBinding.bitmapSize;
  }
  _internal_drawBitmap(e, n, i, r) {
    const a = this._internal_getBitmapSize();
    if (a.width > 0 && a.height > 0 && (e.drawImage(this._private__canvasBinding.canvasElement, n, i), r)) {
      const o = this._private__topCanvasBinding.canvasElement;
      e.drawImage(o, n, i);
    }
  }
  _internal_paint(e) {
    if (e === 0) {
      return;
    }
    const n = {
      colorSpace: this._private__options.colorSpace
    };
    if (e !== 1) {
      this._private__canvasBinding.applySuggestedBitmapSize();
      const r = Up(this._private__canvasBinding, n);
      if (r !== null) {
        r.useBitmapCoordinateSpace(a => {
          this._private__drawBackground(a);
          this._private__drawBorder(a);
          this._private__drawAdditionalSources(r, qfe);
        });
        this._private__drawTickMarks(r);
        this._private__drawAdditionalSources(r, Bfe);
      }
      if (this._private__leftStub !== null) {
        this._private__leftStub._internal_paint(e);
      }
      if (this._private__rightStub !== null) {
        this._private__rightStub._internal_paint(e);
      }
    }
    this._private__topCanvasBinding.applySuggestedBitmapSize();
    const i = Up(this._private__topCanvasBinding, n);
    if (i !== null) {
      i.useBitmapCoordinateSpace(({
        context: r,
        bitmapSize: a
      }) => {
        r.clearRect(0, 0, a.width, a.height);
      });
      this._private__drawLabels([...this._private__chart._internal_model()._internal_serieses(), this._private__chart._internal_model()._internal_crosshairSource()], i);
      this._private__drawAdditionalSources(i, Ffe);
    }
  }
  _private__drawAdditionalSources(e, n) {
    const i = this._private__chart._internal_model()._internal_serieses();
    for (const r of i) {
      gL(n, a => mL(a, e, false, undefined), r, undefined);
    }
    for (const r of i) {
      gL(n, a => q2(a, e, false, undefined), r, undefined);
    }
  }
  _private__drawBackground({
    context: e,
    bitmapSize: n
  }) {
    nM(e, 0, 0, n.width, n.height, this._private__chart._internal_model()._internal_backgroundBottomColor());
  }
  _private__drawBorder({
    context: e,
    bitmapSize: n,
    verticalPixelRatio: i
  }) {
    if (this._private__chart._internal_options().timeScale.borderVisible) {
      e.fillStyle = this._private__lineColor();
      const r = Math.max(1, Math.floor(this._private__getRendererOptions()._internal_borderSize * i));
      e.fillRect(0, 0, n.width, r);
    }
  }
  _private__drawTickMarks(e) {
    const n = this._private__chart._internal_model()._internal_timeScale();
    const i = n._internal_marks();
    if (!i || i.length === 0) {
      return;
    }
    const r = this._private__horzScaleBehavior.maxTickMarkWeight(i);
    const a = this._private__getRendererOptions();
    const o = n._internal_options();
    if (o.borderVisible && o.ticksVisible) {
      e.useBitmapCoordinateSpace(({
        context: s,
        horizontalPixelRatio: c,
        verticalPixelRatio: d
      }) => {
        s.strokeStyle = this._private__lineColor();
        s.fillStyle = this._private__lineColor();
        const u = Math.max(1, Math.floor(c));
        const h = Math.floor(c * 0.5);
        s.beginPath();
        const p = Math.round(a._internal_tickLength * d);
        for (let f = i.length; f--;) {
          const m = Math.round(i[f].coord * c);
          s.rect(m - h, 0, u, p);
        }
        s.fill();
      });
    }
    e.useMediaCoordinateSpace(({
      context: s
    }) => {
      const c = a._internal_borderSize + a._internal_tickLength + a._internal_paddingTop + a._internal_fontSize / 2;
      s.textAlign = "center";
      s.textBaseline = "middle";
      s.fillStyle = this._private__textColor();
      s.font = this._private__baseFont();
      for (const d of i) {
        if (d.weight < r) {
          const u = d.needAlignCoordinate ? this._private__alignTickMarkLabelCoordinate(s, d.coord, d.label) : d.coord;
          s.fillText(d.label, u, c);
        }
      }
      if (this._private__chart._internal_options().timeScale.allowBoldLabels) {
        s.font = this._private__baseBoldFont();
      }
      for (const d of i) {
        if (d.weight >= r) {
          const u = d.needAlignCoordinate ? this._private__alignTickMarkLabelCoordinate(s, d.coord, d.label) : d.coord;
          s.fillText(d.label, u, c);
        }
      }
    });
  }
  _private__alignTickMarkLabelCoordinate(e, n, i) {
    const r = this._private__widthCache._internal_measureText(e, i);
    const a = r / 2;
    const o = Math.floor(n - a) + 0.5;
    if (o < 0) {
      n = n + Math.abs(0 - o);
    } else if (o + r > this._private__size.width) {
      n = n - Math.abs(this._private__size.width - (o + r));
    }
    return n;
  }
  _private__drawLabels(e, n) {
    const i = this._private__getRendererOptions();
    for (const r of e) {
      for (const a of r._internal_timeAxisViews()) {
        a._internal_renderer()._internal_draw(n, i);
      }
    }
  }
  _private__lineColor() {
    return this._private__chart._internal_options().timeScale.borderColor;
  }
  _private__textColor() {
    return this._private__options.textColor;
  }
  _private__fontSize() {
    return this._private__options.fontSize;
  }
  _private__baseFont() {
    return x0(this._private__fontSize(), this._private__options.fontFamily);
  }
  _private__baseBoldFont() {
    return x0(this._private__fontSize(), this._private__options.fontFamily, "bold");
  }
  _private__getRendererOptions() {
    if (this._private__rendererOptions === null) {
      this._private__rendererOptions = {
        _internal_borderSize: 1,
        _internal_baselineOffset: NaN,
        _internal_paddingTop: NaN,
        _internal_paddingBottom: NaN,
        _internal_paddingHorizontal: NaN,
        _internal_tickLength: 5,
        _internal_fontSize: NaN,
        _internal_font: "",
        _internal_widthCache: new k0(),
        _internal_labelBottomOffset: 0
      };
    }
    const e = this._private__rendererOptions;
    const n = this._private__baseFont();
    if (e._internal_font !== n) {
      const i = this._private__fontSize();
      e._internal_fontSize = i;
      e._internal_font = n;
      e._internal_paddingTop = i * 3 / 12;
      e._internal_paddingBottom = i * 3 / 12;
      e._internal_paddingHorizontal = i * 9 / 12;
      e._internal_baselineOffset = 0;
      e._internal_labelBottomOffset = i * 4 / 12;
      e._internal_widthCache._internal_reset();
    }
    return this._private__rendererOptions;
  }
  _private__setCursor(e) {
    this._private__cell.style.cursor = e === 1 ? "ew-resize" : "default";
  }
  _private__recreateStubs() {
    const e = this._private__chart._internal_model();
    const n = e._internal_options();
    if (!n.leftPriceScale.visible && this._private__leftStub !== null) {
      this._private__leftStubCell.removeChild(this._private__leftStub._internal_getElement());
      this._private__leftStub._internal_destroy();
      this._private__leftStub = null;
    }
    if (!n.rightPriceScale.visible && this._private__rightStub !== null) {
      this._private__rightStubCell.removeChild(this._private__rightStub._internal_getElement());
      this._private__rightStub._internal_destroy();
      this._private__rightStub = null;
    }
    const r = {
      _internal_rendererOptionsProvider: this._private__chart._internal_model()._internal_rendererOptionsProvider()
    };
    const a = () => n.leftPriceScale.borderVisible && e._internal_timeScale()._internal_options().borderVisible;
    const o = () => e._internal_backgroundBottomColor();
    if (n.leftPriceScale.visible && this._private__leftStub === null) {
      this._private__leftStub = new j9("left", n, r, a, o);
      this._private__leftStubCell.appendChild(this._private__leftStub._internal_getElement());
    }
    if (n.rightPriceScale.visible && this._private__rightStub === null) {
      this._private__rightStub = new j9("right", n, r, a, o);
      this._private__rightStubCell.appendChild(this._private__rightStub._internal_getElement());
    }
  }
}
const zfe = xfe() && Sfe();
class Hfe {
  constructor(e, n, i) {
    this._private__paneWidgets = [];
    this._private__paneSeparators = [];
    this._private__drawRafId = 0;
    this._private__height = 0;
    this._private__width = 0;
    this._private__leftPriceAxisWidth = 0;
    this._private__rightPriceAxisWidth = 0;
    this._private__invalidateMask = null;
    this._private__drawPlanned = false;
    this._private__clicked = new hn();
    this._private__dblClicked = new hn();
    this._private__crosshairMoved = new hn();
    this._private__observer = null;
    this._private__cursorStyleOverride = null;
    this._private__container = e;
    this._private__options = n;
    this._private__horzScaleBehavior = i;
    this._private__element = document.createElement("div");
    this._private__element.classList.add("tv-lightweight-charts");
    this._private__element.style.overflow = "hidden";
    this._private__element.style.direction = "ltr";
    this._private__element.style.width = "100%";
    this._private__element.style.height = "100%";
    Wfe(this._private__element);
    this._private__tableElement = document.createElement("table");
    this._private__tableElement.setAttribute("cellspacing", "0");
    this._private__element.appendChild(this._private__tableElement);
    this._private__onWheelBound = this._private__onMousewheel.bind(this);
    if (YE(this._private__options)) {
      this._private__setMouseWheelEventListener(true);
    }
    this._private__model = new Jpe(this._private__invalidateHandler.bind(this), this._private__options, i);
    this._internal_model()._internal_crosshairMoved()._internal_subscribe(this._private__onPaneWidgetCrosshairMoved.bind(this), this);
    this._private__timeAxisWidget = new Ufe(this, this._private__horzScaleBehavior);
    this._private__tableElement.appendChild(this._private__timeAxisWidget._internal_getElement());
    const r = n.autoSize && this._private__installObserver();
    let a = this._private__options.width;
    let o = this._private__options.height;
    if (r || a === 0 || o === 0) {
      const s = e.getBoundingClientRect();
      a = a || s.width;
      o = o || s.height;
    }
    this._internal_resize(a, o);
    this._private__syncGuiWithModel();
    e.appendChild(this._private__element);
    this._private__updateTimeAxisVisibility();
    this._private__model._internal_timeScale()._internal_optionsApplied()._internal_subscribe(this._private__model._internal_fullUpdate.bind(this._private__model), this);
    this._private__model._internal_priceScalesOptionsChanged()._internal_subscribe(this._private__model._internal_fullUpdate.bind(this._private__model), this);
  }
  _internal_model() {
    return this._private__model;
  }
  _internal_options() {
    return this._private__options;
  }
  _internal_paneWidgets() {
    return this._private__paneWidgets;
  }
  _internal_timeAxisWidget() {
    return this._private__timeAxisWidget;
  }
  _internal_destroy() {
    this._private__setMouseWheelEventListener(false);
    if (this._private__drawRafId !== 0) {
      window.cancelAnimationFrame(this._private__drawRafId);
    }
    this._private__model._internal_crosshairMoved()._internal_unsubscribeAll(this);
    this._private__model._internal_timeScale()._internal_optionsApplied()._internal_unsubscribeAll(this);
    this._private__model._internal_priceScalesOptionsChanged()._internal_unsubscribeAll(this);
    this._private__model._internal_destroy();
    for (const e of this._private__paneWidgets) {
      this._private__tableElement.removeChild(e._internal_getElement());
      e._internal_clicked()._internal_unsubscribeAll(this);
      e._internal_dblClicked()._internal_unsubscribeAll(this);
      e._internal_destroy();
    }
    this._private__paneWidgets = [];
    for (const e of this._private__paneSeparators) {
      this._private__destroySeparator(e);
    }
    this._private__paneSeparators = [];
    X(this._private__timeAxisWidget)._internal_destroy();
    if (this._private__element.parentElement !== null) {
      this._private__element.parentElement.removeChild(this._private__element);
    }
    this._private__crosshairMoved._internal_destroy();
    this._private__clicked._internal_destroy();
    this._private__dblClicked._internal_destroy();
    this._private__uninstallObserver();
  }
  _internal_resize(e, n, i = false) {
    if (this._private__height === n && this._private__width === e) {
      return;
    }
    const r = kfe(ct({
      width: e,
      height: n
    }));
    this._private__height = r.height;
    this._private__width = r.width;
    const a = this._private__height + "px";
    const o = this._private__width + "px";
    X(this._private__element).style.height = a;
    X(this._private__element).style.width = o;
    this._private__tableElement.style.height = a;
    this._private__tableElement.style.width = o;
    if (i) {
      this._private__drawImpl(ci._internal_full(), performance.now());
    } else {
      this._private__model._internal_fullUpdate();
    }
  }
  _internal_paint(e = ci._internal_full()) {
    for (let n = 0; n < this._private__paneWidgets.length; n++) {
      this._private__paneWidgets[n]._internal_paint(e._internal_invalidateForPane(n)._internal_level);
    }
    if (this._private__options.timeScale.visible) {
      this._private__timeAxisWidget._internal_paint(e._internal_fullInvalidation());
    }
  }
  _internal_applyOptions(e) {
    const n = YE(this._private__options);
    this._private__model._internal_applyOptions(e);
    const i = YE(this._private__options);
    if (i !== n) {
      this._private__setMouseWheelEventListener(i);
    }
    if (e.layout?.panes) {
      this._private__applyPanesOptions();
    }
    this._private__updateTimeAxisVisibility();
    this._private__applyAutoSizeOptions(e);
  }
  _internal_clicked() {
    return this._private__clicked;
  }
  _internal_dblClicked() {
    return this._private__dblClicked;
  }
  _internal_crosshairMoved() {
    return this._private__crosshairMoved;
  }
  _internal_takeScreenshot(e = false) {
    if (this._private__invalidateMask !== null) {
      this._private__drawImpl(this._private__invalidateMask, performance.now());
      this._private__invalidateMask = null;
    }
    const n = this._private__traverseLayout(null);
    const i = document.createElement("canvas");
    i.width = n.width;
    i.height = n.height;
    const r = X(i.getContext("2d"));
    this._private__traverseLayout(r, e);
    return i;
  }
  _internal_getPriceAxisWidth(e) {
    if (e === "left" && !this._private__isLeftAxisVisible() || e === "right" && !this._private__isRightAxisVisible() || this._private__paneWidgets.length === 0) {
      return 0;
    }
    const n = e === "left" ? this._private__paneWidgets[0]._internal_leftPriceAxisWidget() : this._private__paneWidgets[0]._internal_rightPriceAxisWidget();
    return X(n)._internal_getWidth();
  }
  _internal_autoSizeActive() {
    return this._private__options.autoSize && this._private__observer !== null;
  }
  _internal_element() {
    return this._private__element;
  }
  _internal_setCursorStyle(e) {
    this._private__cursorStyleOverride = e;
    if (this._private__cursorStyleOverride) {
      this._internal_element().style.setProperty("cursor", e);
    } else {
      this._internal_element().style.removeProperty("cursor");
    }
  }
  _internal_getCursorOverrideStyle() {
    return this._private__cursorStyleOverride;
  }
  _internal_paneSize(e) {
    return Ir(this._private__paneWidgets[e])._internal_getSize();
  }
  _private__applyPanesOptions() {
    this._private__paneSeparators.forEach(e => {
      e._internal_update();
    });
  }
  _private__applyAutoSizeOptions(e) {
    if (e.autoSize === undefined && this._private__observer && (e.width !== undefined || e.height !== undefined)) {
      pL("You should turn autoSize off explicitly before specifying sizes; try adding options.autoSize: false to new options");
      return;
    }
    if (e.autoSize && !this._private__observer) {
      this._private__installObserver();
    }
    if (e.autoSize === false && this._private__observer !== null) {
      this._private__uninstallObserver();
    }
    if (!e.autoSize && (e.width !== undefined || e.height !== undefined)) {
      this._internal_resize(e.width || this._private__width, e.height || this._private__height);
    }
  }
  _private__traverseLayout(e, n) {
    let i = 0;
    let r = 0;
    const a = this._private__paneWidgets[0];
    const o = (d, u) => {
      let h = 0;
      for (let p = 0; p < this._private__paneWidgets.length; p++) {
        const f = this._private__paneWidgets[p];
        const m = X(d === "left" ? f._internal_leftPriceAxisWidget() : f._internal_rightPriceAxisWidget());
        const g = m._internal_getBitmapSize();
        if (e !== null) {
          m._internal_drawBitmap(e, u, h, n);
        }
        h += g.height;
        if (p < this._private__paneWidgets.length - 1) {
          const _ = this._private__paneSeparators[p];
          const y = _._internal_getBitmapSize();
          if (e !== null) {
            _._internal_drawBitmap(e, u, h);
          }
          h += y.height;
        }
      }
    };
    if (this._private__isLeftAxisVisible()) {
      o("left", 0);
      const d = X(a._internal_leftPriceAxisWidget())._internal_getBitmapSize().width;
      i += d;
    }
    for (let d = 0; d < this._private__paneWidgets.length; d++) {
      const u = this._private__paneWidgets[d];
      const h = u._internal_getBitmapSize();
      if (e !== null) {
        u._internal_drawBitmap(e, i, r, n);
      }
      r += h.height;
      if (d < this._private__paneWidgets.length - 1) {
        const p = this._private__paneSeparators[d];
        const f = p._internal_getBitmapSize();
        if (e !== null) {
          p._internal_drawBitmap(e, i, r);
        }
        r += f.height;
      }
    }
    const s = a._internal_getBitmapSize().width;
    i += s;
    if (this._private__isRightAxisVisible()) {
      o("right", i);
      const d = X(a._internal_rightPriceAxisWidget())._internal_getBitmapSize().width;
      i += d;
    }
    const c = (d, u, h) => {
      X(d === "left" ? this._private__timeAxisWidget._internal_leftStub() : this._private__timeAxisWidget._internal_rightStub())._internal_drawBitmap(X(e), u, h);
    };
    if (this._private__options.timeScale.visible) {
      const d = this._private__timeAxisWidget._internal_getBitmapSize();
      if (e !== null) {
        let u = 0;
        if (this._private__isLeftAxisVisible()) {
          c("left", u, r);
          u = X(a._internal_leftPriceAxisWidget())._internal_getBitmapSize().width;
        }
        this._private__timeAxisWidget._internal_drawBitmap(e, u, r, n);
        u += d.width;
        if (this._private__isRightAxisVisible()) {
          c("right", u, r);
        }
      }
      r += d.height;
    }
    return ct({
      width: i,
      height: r
    });
  }
  _private__adjustSizeImpl() {
    let e = 0;
    let n = 0;
    let i = 0;
    for (const y of this._private__paneWidgets) {
      if (this._private__isLeftAxisVisible()) {
        n = Math.max(n, X(y._internal_leftPriceAxisWidget())._internal_optimalWidth(), this._private__options.leftPriceScale.minimumWidth);
      }
      if (this._private__isRightAxisVisible()) {
        i = Math.max(i, X(y._internal_rightPriceAxisWidget())._internal_optimalWidth(), this._private__options.rightPriceScale.minimumWidth);
      }
      e += y._internal_stretchFactor();
    }
    n = fL(n);
    i = fL(i);
    const r = this._private__width;
    const a = this._private__height;
    const o = Math.max(r - n - i, 0);
    const d = this._private__paneSeparators.length * 1;
    const u = this._private__options.timeScale.visible;
    let h = u ? Math.max(this._private__timeAxisWidget._internal_optimalHeight(), this._private__options.timeScale.minimumHeight) : 0;
    h = Tfe(h);
    const p = d + h;
    const f = a < p ? 0 : a - p;
    const m = f / e;
    let g = 0;
    const _ = window.devicePixelRatio || 1;
    for (let y = 0; y < this._private__paneWidgets.length; ++y) {
      const w = this._private__paneWidgets[y];
      w._internal_setState(this._private__model._internal_panes()[y]);
      let b = 0;
      let S = 0;
      if (y === this._private__paneWidgets.length - 1) {
        S = Math.ceil((f - g) * _) / _;
      } else {
        S = Math.round(w._internal_stretchFactor() * m * _) / _;
      }
      b = Math.max(S, 2);
      g += b;
      w._internal_setSize(ct({
        width: o,
        height: b
      }));
      if (this._private__isLeftAxisVisible()) {
        w._internal_setPriceAxisSize(n, "left");
      }
      if (this._private__isRightAxisVisible()) {
        w._internal_setPriceAxisSize(i, "right");
      }
      if (w._internal_state()) {
        this._private__model._internal_setPaneHeight(w._internal_state(), b);
      }
    }
    this._private__timeAxisWidget._internal_setSizes(ct({
      width: u ? o : 0,
      height: h
    }), u ? n : 0, u ? i : 0);
    this._private__model._internal_setWidth(o);
    if (this._private__leftPriceAxisWidth !== n) {
      this._private__leftPriceAxisWidth = n;
    }
    if (this._private__rightPriceAxisWidth !== i) {
      this._private__rightPriceAxisWidth = i;
    }
  }
  _private__setMouseWheelEventListener(e) {
    if (e) {
      this._private__element.addEventListener("wheel", this._private__onWheelBound, {
        passive: false
      });
      return;
    }
    this._private__element.removeEventListener("wheel", this._private__onWheelBound);
  }
  _private__determineWheelSpeedAdjustment(e) {
    switch (e.deltaMode) {
      case e.DOM_DELTA_PAGE:
        return 120;
      case e.DOM_DELTA_LINE:
        return 32;
    }
    if (zfe) {
      return 1 / window.devicePixelRatio;
    } else {
      return 1;
    }
  }
  _private__onMousewheel(e) {
    if ((e.deltaX === 0 || !this._private__options.handleScroll.mouseWheel) && (e.deltaY === 0 || !this._private__options.handleScale.mouseWheel)) {
      return;
    }
    const n = this._private__determineWheelSpeedAdjustment(e);
    const i = n * e.deltaX / 100;
    const r = -(n * e.deltaY / 100);
    if (e.cancelable) {
      e.preventDefault();
    }
    if (r !== 0 && this._private__options.handleScale.mouseWheel) {
      const a = Math.sign(r) * Math.min(1, Math.abs(r));
      const o = e.clientX - this._private__element.getBoundingClientRect().left;
      this._internal_model()._internal_zoomTime(o, a);
    }
    if (i !== 0 && this._private__options.handleScroll.mouseWheel) {
      this._internal_model()._internal_scrollChart(i * -80);
    }
  }
  _private__drawImpl(e, n) {
    const i = e._internal_fullInvalidation();
    if (i === 3) {
      this._private__updateGui();
    }
    if (i === 3 || i === 2) {
      this._private__applyMomentaryAutoScale(e);
      this._private__applyTimeScaleInvalidations(e, n);
      this._private__timeAxisWidget._internal_update();
      this._private__paneWidgets.forEach(r => {
        r._internal_updatePriceAxisWidgets();
      });
      if (this._private__invalidateMask?._internal_fullInvalidation() === 3) {
        this._private__invalidateMask._internal_merge(e);
        this._private__updateGui();
        this._private__applyMomentaryAutoScale(this._private__invalidateMask);
        this._private__applyTimeScaleInvalidations(this._private__invalidateMask, n);
        e = this._private__invalidateMask;
        this._private__invalidateMask = null;
      }
    }
    this._internal_paint(e);
  }
  _private__applyTimeScaleInvalidations(e, n) {
    for (const i of e._internal_timeScaleInvalidations()) {
      this._private__applyTimeScaleInvalidation(i, n);
    }
  }
  _private__applyMomentaryAutoScale(e) {
    const n = this._private__model._internal_panes();
    for (let i = 0; i < n.length; i++) {
      if (e._internal_invalidateForPane(i)._internal_autoScale) {
        n[i]._internal_momentaryAutoScale();
      }
    }
  }
  _private__applyTimeScaleInvalidation(e, n) {
    const i = this._private__model._internal_timeScale();
    switch (e._internal_type) {
      case 0:
        i._internal_fitContent();
        break;
      case 1:
        i._internal_setLogicalRange(e._internal_value);
        break;
      case 2:
        i._internal_setBarSpacing(e._internal_value);
        break;
      case 3:
        i._internal_setRightOffset(e._internal_value);
        break;
      case 4:
        i._internal_restoreDefault();
        break;
      case 5:
        if (!e._internal_value._internal_finished(n)) {
          i._internal_setRightOffset(e._internal_value._internal_getPosition(n));
        }
        break;
    }
  }
  _private__invalidateHandler(e) {
    if (this._private__invalidateMask !== null) {
      this._private__invalidateMask._internal_merge(e);
    } else {
      this._private__invalidateMask = e;
    }
    if (!this._private__drawPlanned) {
      this._private__drawPlanned = true;
      this._private__drawRafId = window.requestAnimationFrame(n => {
        this._private__drawPlanned = false;
        this._private__drawRafId = 0;
        if (this._private__invalidateMask !== null) {
          const i = this._private__invalidateMask;
          this._private__invalidateMask = null;
          this._private__drawImpl(i, n);
          for (const r of i._internal_timeScaleInvalidations()) {
            if (r._internal_type === 5 && !r._internal_value._internal_finished(n)) {
              this._internal_model()._internal_setTimeScaleAnimation(r._internal_value);
              break;
            }
          }
        }
      });
    }
  }
  _private__updateGui() {
    this._private__syncGuiWithModel();
  }
  _private__destroySeparator(e) {
    this._private__tableElement.removeChild(e._internal_getElement());
    e._internal_destroy();
  }
  _private__syncGuiWithModel() {
    const e = this._private__model._internal_panes();
    const n = e.length;
    const i = this._private__paneWidgets.length;
    for (let r = n; r < i; r++) {
      const a = Ir(this._private__paneWidgets.pop());
      this._private__tableElement.removeChild(a._internal_getElement());
      a._internal_clicked()._internal_unsubscribeAll(this);
      a._internal_dblClicked()._internal_unsubscribeAll(this);
      a._internal_destroy();
      const o = this._private__paneSeparators.pop();
      if (o !== undefined) {
        this._private__destroySeparator(o);
      }
    }
    for (let r = i; r < n; r++) {
      const a = new X3(this, e[r]);
      a._internal_clicked()._internal_subscribe(this._private__onPaneWidgetClicked.bind(this, a), this);
      a._internal_dblClicked()._internal_subscribe(this._private__onPaneWidgetDblClicked.bind(this, a), this);
      this._private__paneWidgets.push(a);
      if (r > 0) {
        const o = new Afe(this, r - 1, r);
        this._private__paneSeparators.push(o);
        this._private__tableElement.insertBefore(o._internal_getElement(), this._private__timeAxisWidget._internal_getElement());
      }
      this._private__tableElement.insertBefore(a._internal_getElement(), this._private__timeAxisWidget._internal_getElement());
    }
    for (let r = 0; r < n; r++) {
      const a = e[r];
      const o = this._private__paneWidgets[r];
      if (o._internal_state() !== a) {
        o._internal_setState(a);
      } else {
        o._internal_updatePriceAxisWidgetsStates();
      }
    }
    this._private__updateTimeAxisVisibility();
    this._private__adjustSizeImpl();
  }
  _private__getMouseEventParamsImpl(e, n, i, r) {
    const a = new Map();
    if (e !== null) {
      this._private__model._internal_serieses().forEach(p => {
        const f = p._internal_bars()._internal_search(e);
        if (f !== null) {
          a.set(p, f);
        }
      });
    }
    let o;
    if (e !== null) {
      const h = this._private__model._internal_timeScale()._internal_indexToTimeScalePoint(e)?.originalTime;
      if (h !== undefined) {
        o = h;
      }
    }
    const s = this._internal_model()._internal_hoveredSource();
    const c = s !== null && s._internal_source instanceof oM ? s._internal_source : undefined;
    const d = s !== null && s._internal_object !== undefined ? s._internal_object._internal_externalId : undefined;
    const u = this._private__getPaneIndex(r);
    return {
      _internal_originalTime: o,
      _internal_index: e ?? undefined,
      _internal_point: n ?? undefined,
      _internal_paneIndex: u !== -1 ? u : undefined,
      _internal_hoveredSeries: c,
      _internal_seriesData: a,
      _internal_hoveredObject: d,
      _internal_touchMouseEventData: i ?? undefined
    };
  }
  _private__getPaneIndex(e) {
    let n = -1;
    if (e) {
      n = this._private__paneWidgets.indexOf(e);
    } else {
      const i = this._internal_model()._internal_crosshairSource()._internal_pane();
      if (i !== null) {
        n = this._internal_model()._internal_panes().indexOf(i);
      }
    }
    return n;
  }
  _private__onPaneWidgetClicked(e, n, i, r) {
    this._private__clicked._internal_fire(() => this._private__getMouseEventParamsImpl(n, i, r, e));
  }
  _private__onPaneWidgetDblClicked(e, n, i, r) {
    this._private__dblClicked._internal_fire(() => this._private__getMouseEventParamsImpl(n, i, r, e));
  }
  _private__onPaneWidgetCrosshairMoved(e, n, i) {
    this._internal_setCursorStyle(this._internal_model()._internal_hoveredSource()?._internal_cursorStyle ?? null);
    this._private__crosshairMoved._internal_fire(() => this._private__getMouseEventParamsImpl(e, n, i));
  }
  _private__updateTimeAxisVisibility() {
    const e = this._private__options.timeScale.visible ? "" : "none";
    this._private__timeAxisWidget._internal_getElement().style.display = e;
  }
  _private__isLeftAxisVisible() {
    return this._private__paneWidgets[0]._internal_state()._internal_leftPriceScale()._internal_options().visible;
  }
  _private__isRightAxisVisible() {
    return this._private__paneWidgets[0]._internal_state()._internal_rightPriceScale()._internal_options().visible;
  }
  _private__installObserver() {
    if ("ResizeObserver" in window) {
      this._private__observer = new ResizeObserver(e => {
        const n = e[e.length - 1];
        if (n) {
          this._internal_resize(n.contentRect.width, n.contentRect.height);
        }
      });
      this._private__observer.observe(this._private__container, {
        box: "border-box"
      });
      return true;
    } else {
      pL("Options contains \"autoSize\" flag, but the browser does not support ResizeObserver feature. Please provide polyfill.");
      return false;
    }
  }
  _private__uninstallObserver() {
    if (this._private__observer !== null) {
      this._private__observer.disconnect();
    }
    this._private__observer = null;
  }
}
function Wfe(t) {
  t.style.userSelect = "none";
  t.style.webkitUserSelect = "none";
  t.style.msUserSelect = "none";
  t.style.MozUserSelect = "none";
  t.style.webkitTapHighlightColor = "transparent";
}
function YE(t) {
  return !!t.handleScroll.mouseWheel || !!t.handleScale.mouseWheel;
}
function Vfe(t) {
  return t.open === undefined && t.value === undefined;
}
function Z3(t) {
  return Gfe(t) || jfe(t);
}
function Gfe(t) {
  return t.open !== undefined;
}
function jfe(t) {
  return t.value !== undefined;
}
function K9(t, e, n, i) {
  const r = n.value;
  const a = {
    _internal_index: e,
    _internal_time: t,
    _internal_value: [r, r, r, r],
    _internal_originalTime: i
  };
  if (n.color !== undefined) {
    a._internal_color = n.color;
  }
  return a;
}
function Kfe(t, e, n, i) {
  const r = n.value;
  const a = {
    _internal_index: e,
    _internal_time: t,
    _internal_value: [r, r, r, r],
    _internal_originalTime: i
  };
  if (n.lineColor !== undefined) {
    a._internal_lineColor = n.lineColor;
  }
  if (n.topColor !== undefined) {
    a._internal_topColor = n.topColor;
  }
  if (n.bottomColor !== undefined) {
    a._internal_bottomColor = n.bottomColor;
  }
  return a;
}
function Yfe(t, e, n, i) {
  const r = n.value;
  const a = {
    _internal_index: e,
    _internal_time: t,
    _internal_value: [r, r, r, r],
    _internal_originalTime: i
  };
  if (n.topLineColor !== undefined) {
    a._internal_topLineColor = n.topLineColor;
  }
  if (n.bottomLineColor !== undefined) {
    a._internal_bottomLineColor = n.bottomLineColor;
  }
  if (n.topFillColor1 !== undefined) {
    a._internal_topFillColor1 = n.topFillColor1;
  }
  if (n.topFillColor2 !== undefined) {
    a._internal_topFillColor2 = n.topFillColor2;
  }
  if (n.bottomFillColor1 !== undefined) {
    a._internal_bottomFillColor1 = n.bottomFillColor1;
  }
  if (n.bottomFillColor2 !== undefined) {
    a._internal_bottomFillColor2 = n.bottomFillColor2;
  }
  return a;
}
function Xfe(t, e, n, i) {
  const r = {
    _internal_index: e,
    _internal_time: t,
    _internal_value: [n.open, n.high, n.low, n.close],
    _internal_originalTime: i
  };
  if (n.color !== undefined) {
    r._internal_color = n.color;
  }
  return r;
}
function Qfe(t, e, n, i) {
  const r = {
    _internal_index: e,
    _internal_time: t,
    _internal_value: [n.open, n.high, n.low, n.close],
    _internal_originalTime: i
  };
  if (n.color !== undefined) {
    r._internal_color = n.color;
  }
  if (n.borderColor !== undefined) {
    r._internal_borderColor = n.borderColor;
  }
  if (n.wickColor !== undefined) {
    r._internal_wickColor = n.wickColor;
  }
  return r;
}
function Zfe(t, e, n, i, r) {
  const a = Ir(r)(n);
  const o = Math.max(...a);
  const s = Math.min(...a);
  const c = a[a.length - 1];
  const d = [c, o, s, c];
  const {
    time: u,
    color: h,
    ...p
  } = n;
  return {
    _internal_index: e,
    _internal_time: t,
    _internal_value: d,
    _internal_originalTime: i,
    _internal_data: p,
    _internal_color: h
  };
}
function _m(t) {
  return t._internal_value !== undefined;
}
function Y9(t, e) {
  if (e.customValues !== undefined) {
    t._internal_customValues = e.customValues;
  }
  return t;
}
function Jfe(t, e) {
  if (e) {
    return e(t);
  } else {
    return Vfe(t);
  }
}
function yh(t) {
  return (e, n, i, r, a, o) => Jfe(i, o) ? Y9({
    _internal_time: e,
    _internal_index: n,
    _internal_originalTime: r
  }, i) : Y9(t(e, n, i, r, a), i);
}
function X9(t) {
  return {
    Candlestick: yh(Qfe),
    Bar: yh(Xfe),
    Area: yh(Kfe),
    Baseline: yh(Yfe),
    Histogram: yh(K9),
    Line: yh(K9),
    Custom: yh(Zfe)
  }[t];
}
function Q9(t) {
  return {
    _internal_index: 0,
    _internal_mapping: new Map(),
    _internal_timePoint: t
  };
}
function Z9(t, e) {
  if (t !== undefined && t.length !== 0) {
    return {
      _internal_firstTime: e.key(t[0]._internal_time),
      _internal_lastTime: e.key(t[t.length - 1]._internal_time)
    };
  }
}
function eme(t, e, n) {
  const i = Z9(t, n);
  const r = Z9(e, n);
  if (i !== undefined && r !== undefined) {
    return {
      _internal_historicalUpdate: false,
      _internal_lastBarUpdatedOrNewBarsAddedToTheRight: i._internal_lastTime >= r._internal_lastTime && i._internal_firstTime >= r._internal_firstTime
    };
  }
}
function J9(t) {
  let e;
  t.forEach(n => {
    if (e === undefined) {
      e = n._internal_originalTime;
    }
  });
  return Ir(e);
}
function tme(t) {
  if (t._internal_originalTime === undefined) {
    t._internal_originalTime = t.time;
  }
}
class nme {
  constructor(e) {
    this._private__pointDataByTimePoint = new Map();
    this._private__seriesRowsBySeries = new Map();
    this._private__seriesLastTimePoint = new Map();
    this._private__sortedTimePoints = [];
    this._private__horzScaleBehavior = e;
  }
  _internal_destroy() {
    this._private__pointDataByTimePoint.clear();
    this._private__seriesRowsBySeries.clear();
    this._private__seriesLastTimePoint.clear();
    this._private__sortedTimePoints = [];
  }
  _internal_setSeriesData(e, n) {
    let i = this._private__pointDataByTimePoint.size !== 0;
    let r = false;
    const a = this._private__seriesRowsBySeries.get(e);
    if (a !== undefined) {
      if (this._private__seriesRowsBySeries.size === 1) {
        i = false;
        r = true;
        this._private__pointDataByTimePoint.clear();
      } else {
        for (const c of this._private__sortedTimePoints) {
          if (c.pointData._internal_mapping.delete(e)) {
            r = true;
          }
        }
      }
    }
    let o = [];
    if (n.length !== 0) {
      const c = n.map(f => f.time);
      const d = this._private__horzScaleBehavior.createConverterToInternalObj(n);
      const u = X9(e._internal_seriesType());
      const h = e._internal_customSeriesPlotValuesBuilder();
      const p = e._internal_customSeriesWhitespaceCheck();
      o = n.map((f, m) => {
        const g = d(f.time);
        const _ = this._private__horzScaleBehavior.key(g);
        let y = this._private__pointDataByTimePoint.get(_);
        if (y === undefined) {
          y = Q9(g);
          this._private__pointDataByTimePoint.set(_, y);
          r = true;
        }
        const w = u(g, y._internal_index, f, c[m], h, p);
        y._internal_mapping.set(e, w);
        return w;
      });
    }
    if (i) {
      this._private__cleanupPointsData();
    }
    this._private__setRowsToSeries(e, o);
    let s = -1;
    if (r) {
      const c = [];
      this._private__pointDataByTimePoint.forEach(d => {
        c.push({
          timeWeight: 0,
          time: d._internal_timePoint,
          pointData: d,
          originalTime: J9(d._internal_mapping)
        });
      });
      c.sort((d, u) => this._private__horzScaleBehavior.key(d.time) - this._private__horzScaleBehavior.key(u.time));
      s = this._private__replaceTimeScalePoints(c);
    }
    return this._private__getUpdateResponse(e, s, eme(this._private__seriesRowsBySeries.get(e), a, this._private__horzScaleBehavior));
  }
  _internal_removeSeries(e) {
    return this._internal_setSeriesData(e, []);
  }
  _internal_updateSeriesData(e, n, i) {
    if (i && e._internal_isConflationEnabled()) {
      throw new Error("Historical updates are not supported when conflation is enabled. Conflation requires data to be processed in order.");
    }
    const r = n;
    tme(r);
    this._private__horzScaleBehavior.preprocessData(n);
    const o = this._private__horzScaleBehavior.createConverterToInternalObj([n])(n.time);
    const s = this._private__seriesLastTimePoint.get(e);
    if (!i && s !== undefined && this._private__horzScaleBehavior.key(o) < this._private__horzScaleBehavior.key(s)) {
      throw new Error(`Cannot update oldest data, last time=${s}, new time=${o}`);
    }
    let c = this._private__pointDataByTimePoint.get(this._private__horzScaleBehavior.key(o));
    if (i && c === undefined) {
      throw new Error("Cannot update non-existing data point when historicalUpdate is true");
    }
    const d = c === undefined;
    if (c === undefined) {
      c = Q9(o);
      this._private__pointDataByTimePoint.set(this._private__horzScaleBehavior.key(o), c);
    }
    const u = X9(e._internal_seriesType());
    const h = e._internal_customSeriesPlotValuesBuilder();
    const p = e._internal_customSeriesWhitespaceCheck();
    const f = u(o, c._internal_index, n, r._internal_originalTime, h, p);
    const m = !i && !d && s !== undefined && this._private__horzScaleBehavior.key(o) === this._private__horzScaleBehavior.key(s);
    c._internal_mapping.set(e, f);
    if (i) {
      this._private__updateHistoricalSeriesRow(e, f, c._internal_index);
    } else if (m && e._internal_isConflationEnabled() && _m(f)) {
      e._internal_updateLastConflatedChunk(f);
      this._private__updateLastSeriesRow(e, f);
    } else {
      this._private__updateLastSeriesRow(e, f);
    }
    const g = {
      _internal_lastBarUpdatedOrNewBarsAddedToTheRight: _m(f),
      _internal_historicalUpdate: i
    };
    if (!d) {
      return this._private__getUpdateResponse(e, -1, g);
    }
    const _ = {
      timeWeight: 0,
      time: c._internal_timePoint,
      pointData: c,
      originalTime: J9(c._internal_mapping)
    };
    const y = l_(this._private__sortedTimePoints, this._private__horzScaleBehavior.key(_.time), (w, b) => this._private__horzScaleBehavior.key(w.time) < b);
    this._private__sortedTimePoints.splice(y, 0, _);
    for (let w = y; w < this._private__sortedTimePoints.length; ++w) {
      F1(this._private__sortedTimePoints[w].pointData, w);
    }
    this._private__horzScaleBehavior.fillWeightsForPoints(this._private__sortedTimePoints, y);
    return this._private__getUpdateResponse(e, y, g);
  }
  _internal_popSeriesData(e, n) {
    const i = this._private__seriesRowsBySeries.get(e);
    if (i === undefined || n <= 0) {
      return [[], this._private__emptyUpdateResponse()];
    }
    n = Math.min(n, i.length);
    const r = i.splice(-n).reverse();
    if (i.length === 0) {
      this._private__seriesLastTimePoint.delete(e);
    } else {
      this._private__seriesLastTimePoint.set(e, i[i.length - 1]._internal_time);
    }
    for (const o of r) {
      const s = this._private__pointDataByTimePoint.get(this._private__horzScaleBehavior.key(o._internal_time));
      if (s && (s._internal_mapping.delete(e), s._internal_mapping.size === 0)) {
        this._private__pointDataByTimePoint.delete(this._private__horzScaleBehavior.key(s._internal_timePoint));
        this._private__sortedTimePoints.splice(s._internal_index, 1);
        for (let c = s._internal_index; c < this._private__sortedTimePoints.length; ++c) {
          F1(this._private__sortedTimePoints[c].pointData, c);
        }
      }
    }
    const a = {
      _internal_historicalUpdate: false,
      _internal_lastBarUpdatedOrNewBarsAddedToTheRight: false
    };
    return [r, this._private__getUpdateResponse(e, this._private__sortedTimePoints.length - 1, a)];
  }
  _private__updateLastSeriesRow(e, n) {
    let i = this._private__seriesRowsBySeries.get(e);
    if (i === undefined) {
      i = [];
      this._private__seriesRowsBySeries.set(e, i);
    }
    const r = i.length !== 0 ? i[i.length - 1] : null;
    if (r === null || this._private__horzScaleBehavior.key(n._internal_time) > this._private__horzScaleBehavior.key(r._internal_time)) {
      if (_m(n)) {
        i.push(n);
      }
    } else if (_m(n)) {
      i[i.length - 1] = n;
    } else {
      i.splice(-1, 1);
    }
    this._private__seriesLastTimePoint.set(e, n._internal_time);
  }
  _private__updateHistoricalSeriesRow(e, n, i) {
    const r = this._private__seriesRowsBySeries.get(e);
    if (r === undefined) {
      return;
    }
    const a = l_(r, i, (o, s) => o._internal_index < s);
    if (_m(n)) {
      r[a] = n;
    } else {
      r.splice(a, 1);
    }
  }
  _private__setRowsToSeries(e, n) {
    if (n.length !== 0) {
      this._private__seriesRowsBySeries.set(e, n.filter(_m));
      this._private__seriesLastTimePoint.set(e, n[n.length - 1]._internal_time);
    } else {
      this._private__seriesRowsBySeries.delete(e);
      this._private__seriesLastTimePoint.delete(e);
    }
  }
  _private__cleanupPointsData() {
    for (const e of this._private__sortedTimePoints) {
      if (e.pointData._internal_mapping.size === 0) {
        this._private__pointDataByTimePoint.delete(this._private__horzScaleBehavior.key(e.time));
      }
    }
  }
  _private__replaceTimeScalePoints(e) {
    let n = -1;
    for (let i = 0; i < this._private__sortedTimePoints.length && i < e.length; ++i) {
      const r = this._private__sortedTimePoints[i];
      const a = e[i];
      if (this._private__horzScaleBehavior.key(r.time) !== this._private__horzScaleBehavior.key(a.time)) {
        n = i;
        break;
      }
      a.timeWeight = r.timeWeight;
      F1(a.pointData, i);
    }
    if (n === -1 && this._private__sortedTimePoints.length !== e.length) {
      n = Math.min(this._private__sortedTimePoints.length, e.length);
    }
    if (n === -1) {
      return -1;
    }
    for (let i = n; i < e.length; ++i) {
      F1(e[i].pointData, i);
    }
    this._private__horzScaleBehavior.fillWeightsForPoints(e, n);
    this._private__sortedTimePoints = e;
    return n;
  }
  _private__getBaseIndex() {
    if (this._private__seriesRowsBySeries.size === 0) {
      return null;
    }
    let e = 0;
    this._private__seriesRowsBySeries.forEach(n => {
      if (n.length !== 0) {
        e = Math.max(e, n[n.length - 1]._internal_index);
      }
    });
    return e;
  }
  _private__getUpdateResponse(e, n, i) {
    const r = this._private__emptyUpdateResponse();
    if (n !== -1) {
      this._private__seriesRowsBySeries.forEach((a, o) => {
        r._internal_series.set(o, {
          _internal_data: a,
          _internal_info: o === e ? i : undefined
        });
      });
      if (!this._private__seriesRowsBySeries.has(e)) {
        r._internal_series.set(e, {
          _internal_data: [],
          _internal_info: i
        });
      }
      r._internal_timeScale._internal_points = this._private__sortedTimePoints;
      r._internal_timeScale._internal_firstChangedPointIndex = n;
    } else {
      const a = this._private__seriesRowsBySeries.get(e);
      r._internal_series.set(e, {
        _internal_data: a || [],
        _internal_info: i
      });
    }
    return r;
  }
  _private__emptyUpdateResponse() {
    return {
      _internal_series: new Map(),
      _internal_timeScale: {
        _internal_baseIndex: this._private__getBaseIndex()
      }
    };
  }
}
function F1(t, e) {
  t._internal_index = e;
  t._internal_mapping.forEach(n => {
    n._internal_index = e;
  });
}
function ime(t, e) {
  return t._internal_time < e;
}
function rme(t, e) {
  return e < t._internal_time;
}
function nj(t, e, n) {
  const i = e._internal_left();
  const r = e._internal_right();
  const a = l_(t, i, ime);
  const o = HG(t, r, rme);
  if (!n) {
    return {
      from: a,
      to: o
    };
  }
  let s = a;
  let c = o;
  if (a > 0 && a < t.length && t[a]._internal_time >= i) {
    s = a - 1;
  }
  if (o > 0 && o < t.length && t[o - 1]._internal_time <= r) {
    c = o + 1;
  }
  return {
    from: s,
    to: c
  };
}
class J3 {
  _VeluneMapRenderPoints(e) {
    const n = this._internal__series._internal_conflatedBars()._internal_rows();
    const i = this._VeluneRenderRows || [];
    const r = this._internal__items;
    this._VeluneRenderRows = n.slice();
    return n.map((a, o) => {
      const s = r[o];
      if (i[o] === a && s && s._internal_time === a._internal_index) {
        return s;
      } else {
        return e(a);
      }
    });
  }
  constructor(e, n, i) {
    this._internal__invalidated = true;
    this._internal__dataInvalidated = true;
    this._internal__optionsInvalidated = true;
    this._internal__items = [];
    this._internal__itemsVisibleRange = null;
    this._private__lastConflationKey = -1;
    this._internal__series = e;
    this._internal__model = n;
    this._private__extendedVisibleRange = i;
  }
  _internal_update(e) {
    this._internal__invalidated = true;
    if (e === "data") {
      this._internal__dataInvalidated = true;
    }
    if (e === "options") {
      this._internal__optionsInvalidated = true;
    }
  }
  _internal_renderer() {
    if (this._internal__series._internal_visible()) {
      this._private__makeValid();
      if (this._internal__itemsVisibleRange === null) {
        return null;
      } else {
        return this._internal__renderer;
      }
    } else {
      return null;
    }
  }
  _internal__updateOptions() {
    this._internal__items = this._internal__items.map(e => ({
      ...e,
      ...this._internal__series._internal_barColorer()._internal_barStyle(e._internal_time)
    }));
  }
  _internal__clearVisibleRange() {
    this._internal__itemsVisibleRange = null;
  }
  _private__makeValid() {
    const e = this._internal__model._internal_timeScale();
    const i = e._internal_options().enableConflation ? e._internal_conflationFactor() : 0;
    if (i !== this._private__lastConflationKey) {
      this._internal__dataInvalidated = true;
      this._private__lastConflationKey = i;
    }
    if (this._internal__dataInvalidated) {
      this._internal__fillRawPoints();
      this._internal__dataInvalidated = false;
    }
    if (this._internal__optionsInvalidated) {
      this._internal__updateOptions();
      this._internal__optionsInvalidated = false;
    }
    if (this._internal__invalidated) {
      this._private__makeValidImpl();
      this._internal__invalidated = false;
    }
  }
  _private__makeValidImpl() {
    const e = this._internal__series._internal_priceScale();
    const n = this._internal__model._internal_timeScale();
    this._internal__clearVisibleRange();
    if (n._internal_isEmpty() || e._internal_isEmpty()) {
      return;
    }
    const i = n._internal_visibleStrictRange();
    if (i === null || this._internal__series._internal_bars()._internal_size() === 0) {
      return;
    }
    const r = this._internal__series._internal_firstValue();
    if (r !== null) {
      this._internal__itemsVisibleRange = nj(this._internal__items, i, this._private__extendedVisibleRange);
      this._internal__convertToCoordinates(e, n, r._internal_value);
      this._internal__prepareRendererData();
    }
  }
}
class ame {
  constructor(e, n) {
    this._private__sourceRenderer = e;
    this._private__priceScale = n;
  }
  _internal_draw(e, n, i) {
    this._private__sourceRenderer.draw(e, this._private__priceScale, n, i);
  }
}
class ome extends J3 {
  constructor(e, n, i) {
    super(e, n, false);
    this._private__paneView = i;
    this._internal__renderer = new ame(this._private__paneView.renderer(), r => {
      const a = e._internal_firstValue();
      if (a === null) {
        return null;
      } else {
        return e._internal_priceScale()._internal_priceToCoordinate(r, a._internal_value);
      }
    });
  }
  get _internal_conflationReducer() {
    return this._private__paneView.conflationReducer;
  }
  _internal_priceValueBuilder(e) {
    return this._private__paneView.priceValueBuilder(e);
  }
  _internal_isWhitespace(e) {
    return this._private__paneView.isWhitespace(e);
  }
  _internal__fillRawPoints() {
    const e = this._internal__series._internal_barColorer();
    this._internal__items = this._internal__series._internal_conflatedBars()._internal_rows().map(n => ({
      _internal_time: n._internal_index,
      _internal_x: NaN,
      ...e._internal_barStyle(n._internal_index),
      _internal_originalData: n._internal_data
    }));
  }
  _internal__convertToCoordinates(e, n) {
    n._internal_indexesToCoordinates(this._internal__items, S0(this._internal__itemsVisibleRange));
  }
  _internal__prepareRendererData() {
    this._private__paneView.update({
      bars: this._internal__items.map(sme),
      barSpacing: this._internal__model._internal_timeScale()._internal_barSpacing(),
      visibleRange: this._internal__itemsVisibleRange,
      conflationFactor: this._internal__model._internal_timeScale()._internal_conflationFactor()
    }, this._internal__series._internal_options());
  }
}
function sme(t) {
  return {
    x: t._internal_x,
    time: t._internal_time,
    originalData: t._internal_originalData,
    barColor: t._internal_barColor
  };
}
const lme = {
  color: "#2196f3"
};
const cme = (t, e, n) => {
  const i = zd(n);
  return new ome(t, e, i);
};
const dme = t => ({
  type: "Custom",
  isBuiltIn: false,
  defaultOptions: {
    ...lme,
    ...t.defaultOptions()
  },
  _internal_createPaneView: cme,
  _internal_customPaneView: t
});
const ume = t => t._internal_createPaneView !== undefined;
function e5(t) {
  const e = {
    value: t._internal_value[3],
    time: t._internal_originalTime
  };
  if (t._internal_customValues !== undefined) {
    e.customValues = t._internal_customValues;
  }
  return e;
}
function e7(t) {
  const e = e5(t);
  if (t._internal_color !== undefined) {
    e.color = t._internal_color;
  }
  return e;
}
function hme(t) {
  const e = e5(t);
  if (t._internal_lineColor !== undefined) {
    e.lineColor = t._internal_lineColor;
  }
  if (t._internal_topColor !== undefined) {
    e.topColor = t._internal_topColor;
  }
  if (t._internal_bottomColor !== undefined) {
    e.bottomColor = t._internal_bottomColor;
  }
  return e;
}
function pme(t) {
  const e = e5(t);
  if (t._internal_topLineColor !== undefined) {
    e.topLineColor = t._internal_topLineColor;
  }
  if (t._internal_bottomLineColor !== undefined) {
    e.bottomLineColor = t._internal_bottomLineColor;
  }
  if (t._internal_topFillColor1 !== undefined) {
    e.topFillColor1 = t._internal_topFillColor1;
  }
  if (t._internal_topFillColor2 !== undefined) {
    e.topFillColor2 = t._internal_topFillColor2;
  }
  if (t._internal_bottomFillColor1 !== undefined) {
    e.bottomFillColor1 = t._internal_bottomFillColor1;
  }
  if (t._internal_bottomFillColor2 !== undefined) {
    e.bottomFillColor2 = t._internal_bottomFillColor2;
  }
  return e;
}
function ij(t) {
  const e = {
    open: t._internal_value[0],
    high: t._internal_value[1],
    low: t._internal_value[2],
    close: t._internal_value[3],
    time: t._internal_originalTime
  };
  if (t._internal_customValues !== undefined) {
    e.customValues = t._internal_customValues;
  }
  return e;
}
function fme(t) {
  const e = ij(t);
  if (t._internal_color !== undefined) {
    e.color = t._internal_color;
  }
  return e;
}
function mme(t) {
  const e = ij(t);
  const {
    _internal_color: n,
    _internal_borderColor: i,
    _internal_wickColor: r
  } = t;
  if (n !== undefined) {
    e.color = n;
  }
  if (i !== undefined) {
    e.borderColor = i;
  }
  if (r !== undefined) {
    e.wickColor = r;
  }
  return e;
}
function U2(t) {
  return {
    Area: hme,
    Line: e7,
    Baseline: pme,
    Histogram: e7,
    Bar: fme,
    Candlestick: mme,
    Custom: gme
  }[t];
}
function gme(t) {
  const e = t._internal_originalTime;
  return {
    ...t._internal_data,
    time: e
  };
}
const _me = {
  vertLine: {
    color: "#9598A1",
    width: 1,
    style: 3,
    visible: true,
    labelVisible: true,
    labelBackgroundColor: "#131722"
  },
  horzLine: {
    color: "#9598A1",
    width: 1,
    style: 3,
    visible: true,
    labelVisible: true,
    labelBackgroundColor: "#131722"
  },
  mode: 1,
  doNotSnapToHiddenSeriesIndices: false
};
const vme = {
  vertLines: {
    color: "#D6DCDE",
    style: 0,
    visible: true
  },
  horzLines: {
    color: "#D6DCDE",
    style: 0,
    visible: true
  }
};
const yme = {
  background: {
    type: "solid",
    color: "#FFFFFF"
  },
  textColor: "#191919",
  fontSize: 12,
  fontFamily: RG,
  panes: {
    enableResize: true,
    separatorColor: "#E0E3EB",
    separatorHoverColor: "rgba(178, 181, 189, 0.2)"
  },
  attributionLogo: true,
  colorSpace: "srgb",
  colorParsers: []
};
const XE = {
  autoScale: true,
  mode: 0,
  invertScale: false,
  alignLabels: true,
  borderVisible: true,
  borderColor: "#2B2B43",
  entireTextOnly: false,
  visible: false,
  ticksVisible: false,
  scaleMargins: {
    bottom: 0.1,
    top: 0.2
  },
  minimumWidth: 0,
  ensureEdgeTickMarksVisible: false
};
const bme = {
  rightOffset: 0,
  barSpacing: 6,
  minBarSpacing: 0.5,
  maxBarSpacing: 0,
  fixLeftEdge: false,
  fixRightEdge: false,
  lockVisibleTimeRangeOnResize: false,
  rightBarStaysOnScroll: false,
  borderVisible: true,
  borderColor: "#2B2B43",
  visible: true,
  timeVisible: false,
  secondsVisible: true,
  shiftVisibleRangeOnNewBar: true,
  allowShiftVisibleRangeOnWhitespaceReplacement: false,
  ticksVisible: false,
  uniformDistribution: false,
  minimumHeight: 0,
  allowBoldLabels: true,
  ignoreWhitespaceIndices: false,
  enableConflation: false,
  conflationThresholdFactor: 1,
  precomputeConflationOnInit: false,
  precomputeConflationPriority: "background"
};
function t7() {
  return {
    addDefaultPane: true,
    width: 0,
    height: 0,
    autoSize: false,
    layout: yme,
    crosshair: _me,
    grid: vme,
    overlayPriceScales: {
      ...XE
    },
    leftPriceScale: {
      ...XE,
      visible: false
    },
    rightPriceScale: {
      ...XE,
      visible: true
    },
    timeScale: bme,
    localization: {
      locale: hv ? navigator.language : "",
      dateFormat: "dd MMM 'yy"
    },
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
      touch: true
    },
    trackingMode: {
      exitMode: 1
    }
  };
}
class rj {
  constructor(e, n, i) {
    this._private__chartWidget = e;
    this._private__priceScaleId = n;
    this._private__paneIndex = i ?? 0;
  }
  applyOptions(e) {
    this._private__chartWidget._internal_model()._internal_applyPriceScaleOptions(this._private__priceScaleId, e, this._private__paneIndex);
  }
  options() {
    return this._private__priceScale()._internal_options();
  }
  width() {
    if (rM(this._private__priceScaleId)) {
      return this._private__chartWidget._internal_getPriceAxisWidth(this._private__priceScaleId);
    } else {
      return 0;
    }
  }
  setVisibleRange(e) {
    this.setAutoScale(false);
    this._private__priceScale()._internal_setCustomPriceRange(new ar(e.from, e.to));
  }
  getVisibleRange() {
    let e = this._private__priceScale()._internal_priceRange();
    if (e === null) {
      return null;
    }
    let n;
    let i;
    if (this._private__priceScale()._internal_isLog()) {
      const r = this._private__priceScale()._internal_minMove();
      const a = XG(r);
      e = eg(e, this._private__priceScale()._internal_getLogFormula());
      n = Number((Math.round(e._internal_minValue() / r) * r).toFixed(a));
      i = Number((Math.round(e._internal_maxValue() / r) * r).toFixed(a));
    } else {
      n = e._internal_minValue();
      i = e._internal_maxValue();
    }
    return {
      from: n,
      to: i
    };
  }
  setAutoScale(e) {
    this.applyOptions({
      autoScale: e
    });
  }
  _private__priceScale() {
    return X(this._private__chartWidget._internal_model()._internal_findPriceScale(this._private__priceScaleId, this._private__paneIndex))._internal_priceScale;
  }
}
class wme {
  constructor(e, n, i, r) {
    this._private__chartWidget = e;
    this._private__pane = i;
    this._private__seriesApiGetter = n;
    this._internal__chartApi = r;
  }
  getHeight() {
    return this._private__pane._internal_height();
  }
  setHeight(e) {
    const n = this._private__chartWidget._internal_model();
    const i = n._internal_getPaneIndex(this._private__pane);
    n._internal_changePanesHeight(i, e);
  }
  getStretchFactor() {
    return this._private__pane._internal_stretchFactor();
  }
  setStretchFactor(e) {
    this._private__pane._internal_setStretchFactor(e);
    this._private__chartWidget._internal_model()._internal_fullUpdate();
  }
  paneIndex() {
    return this._private__chartWidget._internal_model()._internal_getPaneIndex(this._private__pane);
  }
  moveTo(e) {
    const n = this.paneIndex();
    if (n !== e) {
      qt(e >= 0 && e < this._private__chartWidget._internal_paneWidgets().length, "Invalid pane index");
      this._private__chartWidget._internal_model()._internal_movePane(n, e);
    }
  }
  getSeries() {
    return this._private__pane._internal_series().map(e => this._private__seriesApiGetter(e)) ?? [];
  }
  getHTMLElement() {
    const e = this._private__chartWidget._internal_paneWidgets();
    if (!e || e.length === 0 || !e[this.paneIndex()]) {
      return null;
    } else {
      return e[this.paneIndex()]._internal_getElement();
    }
  }
  attachPrimitive(e) {
    this._private__pane._internal_attachPrimitive(e);
    if (e.attached) {
      e.attached({
        chart: this._internal__chartApi,
        requestUpdate: () => this._private__pane._internal_model()._internal_fullUpdate()
      });
    }
  }
  detachPrimitive(e) {
    this._private__pane._internal_detachPrimitive(e);
  }
  priceScale(e) {
    if (this._private__pane._internal_priceScaleById(e) === null) {
      throw new Error(`Cannot find price scale with id: ${e}`);
    }
    return new rj(this._private__chartWidget, e, this.paneIndex());
  }
  setPreserveEmptyPane(e) {
    this._private__pane._internal_setPreserveEmptyPane(e);
  }
  preserveEmptyPane() {
    return this._private__pane._internal_preserveEmptyPane();
  }
  addCustomSeries(e, n = {}, i = 0) {
    return this._internal__chartApi.addCustomSeries(e, n, i);
  }
  addSeries(e, n = {}) {
    return this._internal__chartApi.addSeries(e, n, this.paneIndex());
  }
}
function Sme(t) {
  qt(typeof t.price == "number", `the type of 'price' price line's property must be a number, got '${typeof t.price}'`);
}
function xme(t, e, n = false) {
  if (t.length === 0) {
    return;
  }
  let i = e.key(t[0].time);
  for (let r = 1; r < t.length; ++r) {
    const a = e.key(t[r].time);
    const o = n ? i <= a : i < a;
    qt(o, `data must be asc ordered by time, index=${r}, time=${a}, prev time=${i}`);
    i = a;
  }
}
function n7(t, e) {
  e.forEach(kme(t));
}
function kme(t) {
  switch (t) {
    case "Bar":
    case "Candlestick":
      return Tme.bind(null, t);
    case "Area":
    case "Baseline":
    case "Line":
    case "Histogram":
      return Cme.bind(null, t);
    case "Custom":
      return Mme.bind(null);
  }
}
function Tme(t, e) {
  if (Z3(e)) {
    ["open", "high", "low", "close"].forEach(n => {
      qt(typeof e[n] == "number", `${t} series item data value of ${n} must be a number, got=${typeof e[n]}, value=${e[n]}`);
      qt(aj(e[n]), `${t} series item data value of ${n} must be between ${t5.toPrecision(16)} and ${n5.toPrecision(16)}, got=${typeof e[n]}, value=${e[n]}`);
    });
  }
}
function Cme(t, e) {
  if (Z3(e)) {
    qt(typeof e.value == "number", `${t} series item data value must be a number, got=${typeof e.value}, value=${e.value}`);
    qt(aj(e.value), `${t} series item data value must be between ${t5.toPrecision(16)} and ${n5.toPrecision(16)}, got=${typeof e.value}, value=${e.value}`);
  }
}
function Mme() {}
const t5 = Number.MIN_SAFE_INTEGER / 100;
const n5 = Number.MAX_SAFE_INTEGER / 100;
function aj(t) {
  return t >= t5 && t <= n5;
}
const Ame = {
  color: "#FF0000",
  price: 0,
  lineStyle: 2,
  lineWidth: 1,
  lineVisible: true,
  axisLabelVisible: true,
  title: "",
  axisLabelColor: "",
  axisLabelTextColor: ""
};
class i7 {
  constructor(e) {
    this._private__priceLine = e;
  }
  applyOptions(e) {
    this._private__priceLine._internal_applyOptions(e);
  }
  options() {
    return this._private__priceLine._internal_options();
  }
  _internal_priceLine() {
    return this._private__priceLine;
  }
}
class Ime {
  constructor(e, n, i, r, a, o) {
    this._private__dataChangedDelegate = new hn();
    this._internal__series = e;
    this._internal__dataUpdatesConsumer = n;
    this._private__priceScaleApiProvider = i;
    this._private__horzScaleBehavior = a;
    this._internal__chartApi = r;
    this._private__paneApiGetter = o;
  }
  _internal_destroy() {
    this._private__dataChangedDelegate._internal_destroy();
  }
  priceFormatter() {
    return this._internal__series._internal_formatter();
  }
  priceToCoordinate(e) {
    const n = this._internal__series._internal_firstValue();
    if (n === null) {
      return null;
    } else {
      return this._internal__series._internal_priceScale()._internal_priceToCoordinate(e, n._internal_value);
    }
  }
  coordinateToPrice(e) {
    const n = this._internal__series._internal_firstValue();
    if (n === null) {
      return null;
    } else {
      return this._internal__series._internal_priceScale()._internal_coordinateToPrice(e, n._internal_value);
    }
  }
  barsInLogicalRange(e) {
    if (e === null) {
      return null;
    }
    const n = new mg(new fg(e.from, e.to))._internal_strictRange();
    const i = this._internal__series._internal_bars();
    if (i._internal_isEmpty()) {
      return null;
    }
    const r = i._internal_search(n._internal_left(), 1);
    const a = i._internal_search(n._internal_right(), -1);
    const o = X(i._internal_firstIndex());
    const s = X(i._internal_lastIndex());
    if (r !== null && a !== null && r._internal_index > a._internal_index) {
      return {
        barsBefore: e.from - o,
        barsAfter: s - e.to
      };
    }
    const c = r === null || r._internal_index === o ? e.from - o : r._internal_index - o;
    const d = a === null || a._internal_index === s ? s - e.to : s - a._internal_index;
    const u = {
      barsBefore: c,
      barsAfter: d
    };
    if (r !== null && a !== null) {
      u.from = r._internal_originalTime;
      u.to = a._internal_originalTime;
    }
    return u;
  }
  setData(e) {
    xme(e, this._private__horzScaleBehavior);
    n7(this._internal__series._internal_seriesType(), e);
    this._internal__dataUpdatesConsumer._internal_applyNewData(this._internal__series, e);
    this._private__onDataChanged("full");
  }
  update(e, n = false) {
    n7(this._internal__series._internal_seriesType(), [e]);
    this._internal__dataUpdatesConsumer._internal_updateData(this._internal__series, e, n);
    this._private__onDataChanged("update");
  }
  pop(e = 1) {
    const n = this._internal__dataUpdatesConsumer._internal_popData(this._internal__series, e);
    if (n.length !== 0) {
      this._private__onDataChanged("update");
    }
    const i = U2(this.seriesType());
    return n.map(r => i(r));
  }
  dataByIndex(e, n) {
    const i = this._internal__series._internal_bars()._internal_search(e, n);
    if (i === null) {
      return null;
    } else {
      return U2(this.seriesType())(i);
    }
  }
  data() {
    const e = U2(this.seriesType());
    return this._internal__series._internal_bars()._internal_rows().map(i => e(i));
  }
  subscribeDataChanged(e) {
    this._private__dataChangedDelegate._internal_subscribe(e);
  }
  unsubscribeDataChanged(e) {
    this._private__dataChangedDelegate._internal_unsubscribe(e);
  }
  applyOptions(e) {
    this._internal__series._internal_applyOptions(e);
  }
  options() {
    return ec(this._internal__series._internal_options());
  }
  priceScale() {
    return this._private__priceScaleApiProvider.priceScale(this._internal__series._internal_priceScale()._internal_id(), this.getPane().paneIndex());
  }
  createPriceLine(e) {
    Sme(e);
    const n = sa(ec(Ame), e);
    const i = this._internal__series._internal_createPriceLine(n);
    return new i7(i);
  }
  removePriceLine(e) {
    this._internal__series._internal_removePriceLine(e._internal_priceLine());
  }
  priceLines() {
    return this._internal__series._internal_priceLines().map(e => new i7(e));
  }
  seriesType() {
    return this._internal__series._internal_seriesType();
  }
  lastValueData(e) {
    const n = this._internal__series._internal_lastValueData(e);
    if (n._internal_noData) {
      return {
        noData: true
      };
    } else {
      return {
        noData: false,
        price: n._internal_price,
        color: n._internal_color
      };
    }
  }
  attachPrimitive(e) {
    this._internal__series._internal_attachPrimitive(e);
    if (e.attached) {
      e.attached({
        chart: this._internal__chartApi,
        series: this,
        requestUpdate: () => this._internal__series._internal_model()._internal_fullUpdate(),
        horzScaleBehavior: this._private__horzScaleBehavior
      });
    }
  }
  detachPrimitive(e) {
    this._internal__series._internal_detachPrimitive(e);
    if (e.detached) {
      e.detached();
    }
    this._internal__series._internal_model()._internal_fullUpdate();
  }
  getPane() {
    const e = this._internal__series;
    const n = X(this._internal__series._internal_model()._internal_paneForSource(e));
    return this._private__paneApiGetter(n);
  }
  moveToPane(e) {
    this._internal__series._internal_model()._internal_moveSeriesToPane(this._internal__series, e);
  }
  seriesOrder() {
    const e = this._internal__series._internal_model()._internal_paneForSource(this._internal__series);
    if (e === null) {
      return -1;
    } else {
      return e._internal_series().indexOf(this._internal__series);
    }
  }
  setSeriesOrder(e) {
    const n = this._internal__series._internal_model()._internal_paneForSource(this._internal__series);
    if (n !== null) {
      n._internal_setSeriesOrder(this._internal__series, e);
    }
  }
  _private__onDataChanged(e) {
    if (this._private__dataChangedDelegate._internal_hasListeners()) {
      this._private__dataChangedDelegate._internal_fire(e);
    }
  }
}
class Eme {
  constructor(e, n, i) {
    this._private__timeRangeChanged = new hn();
    this._private__logicalRangeChanged = new hn();
    this._private__sizeChanged = new hn();
    this._private__model = e;
    this._private__timeScale = e._internal_timeScale();
    this._private__timeAxisWidget = n;
    this._private__timeScale._internal_visibleBarsChanged()._internal_subscribe(this._private__onVisibleBarsChanged.bind(this));
    this._private__timeScale._internal_logicalRangeChanged()._internal_subscribe(this._private__onVisibleLogicalRangeChanged.bind(this));
    this._private__timeAxisWidget._internal_sizeChanged()._internal_subscribe(this._private__onSizeChanged.bind(this));
    this._private__horzScaleBehavior = i;
  }
  _internal_destroy() {
    this._private__timeScale._internal_visibleBarsChanged()._internal_unsubscribeAll(this);
    this._private__timeScale._internal_logicalRangeChanged()._internal_unsubscribeAll(this);
    this._private__timeAxisWidget._internal_sizeChanged()._internal_unsubscribeAll(this);
    this._private__timeRangeChanged._internal_destroy();
    this._private__logicalRangeChanged._internal_destroy();
    this._private__sizeChanged._internal_destroy();
  }
  scrollPosition() {
    return this._private__timeScale._internal_rightOffset();
  }
  scrollToPosition(e, n) {
    if (!n) {
      this._private__model._internal_setRightOffset(e);
      return;
    }
    this._private__timeScale._internal_scrollToOffsetAnimated(e, 1000);
  }
  scrollToRealTime() {
    this._private__timeScale._internal_scrollToRealTime();
  }
  getVisibleRange() {
    const e = this._private__timeScale._internal_visibleTimeRange();
    if (e === null) {
      return null;
    } else {
      return {
        from: e.from.originalTime,
        to: e.to.originalTime
      };
    }
  }
  setVisibleRange(e) {
    const n = {
      from: this._private__horzScaleBehavior.convertHorzItemToInternal(e.from),
      to: this._private__horzScaleBehavior.convertHorzItemToInternal(e.to)
    };
    const i = this._private__timeScale._internal_logicalRangeForTimeRange(n);
    this._private__model._internal_setTargetLogicalRange(i);
  }
  getVisibleLogicalRange() {
    const e = this._private__timeScale._internal_visibleLogicalRange();
    if (e === null) {
      return null;
    } else {
      return {
        from: e._internal_left(),
        to: e._internal_right()
      };
    }
  }
  setVisibleLogicalRange(e) {
    qt(e.from <= e.to, "The from index cannot be after the to index.");
    this._private__model._internal_setTargetLogicalRange(e);
  }
  resetTimeScale() {
    this._private__model._internal_resetTimeScale();
  }
  fitContent() {
    this._private__model._internal_fitContent();
  }
  logicalToCoordinate(e) {
    const n = this._private__model._internal_timeScale();
    if (n._internal_isEmpty()) {
      return null;
    } else {
      return n._internal_indexToCoordinate(e);
    }
  }
  coordinateToLogical(e) {
    if (this._private__timeScale._internal_isEmpty()) {
      return null;
    } else {
      return this._private__timeScale._internal_coordinateToIndex(e);
    }
  }
  timeToIndex(e, n) {
    const i = this._private__horzScaleBehavior.convertHorzItemToInternal(e);
    return this._private__timeScale._internal_timeToIndex(i, n);
  }
  timeToCoordinate(e) {
    const n = this.timeToIndex(e, false);
    if (n === null) {
      return null;
    } else {
      return this._private__timeScale._internal_indexToCoordinate(n);
    }
  }
  coordinateToTime(e) {
    const n = this._private__model._internal_timeScale();
    const i = n._internal_coordinateToIndex(e);
    const r = n._internal_indexToTimeScalePoint(i);
    if (r === null) {
      return null;
    } else {
      return r.originalTime;
    }
  }
  width() {
    return this._private__timeAxisWidget._internal_getSize().width;
  }
  height() {
    return this._private__timeAxisWidget._internal_getSize().height;
  }
  subscribeVisibleTimeRangeChange(e) {
    this._private__timeRangeChanged._internal_subscribe(e);
  }
  unsubscribeVisibleTimeRangeChange(e) {
    this._private__timeRangeChanged._internal_unsubscribe(e);
  }
  subscribeVisibleLogicalRangeChange(e) {
    this._private__logicalRangeChanged._internal_subscribe(e);
  }
  unsubscribeVisibleLogicalRangeChange(e) {
    this._private__logicalRangeChanged._internal_unsubscribe(e);
  }
  subscribeSizeChange(e) {
    this._private__sizeChanged._internal_subscribe(e);
  }
  unsubscribeSizeChange(e) {
    this._private__sizeChanged._internal_unsubscribe(e);
  }
  applyOptions(e) {
    this._private__timeScale._internal_applyOptions(e);
  }
  options() {
    return {
      ...ec(this._private__timeScale._internal_options()),
      barSpacing: this._private__timeScale._internal_barSpacing()
    };
  }
  _private__onVisibleBarsChanged() {
    if (this._private__timeRangeChanged._internal_hasListeners()) {
      this._private__timeRangeChanged._internal_fire(this.getVisibleRange());
    }
  }
  _private__onVisibleLogicalRangeChanged() {
    if (this._private__logicalRangeChanged._internal_hasListeners()) {
      this._private__logicalRangeChanged._internal_fire(this.getVisibleLogicalRange());
    }
  }
  _private__onSizeChanged(e) {
    this._private__sizeChanged._internal_fire(e.width, e.height);
  }
}
function $me(t) {
  if (t === undefined || t.type === "custom") {
    return;
  }
  const e = t;
  if (e.minMove !== undefined && e.precision === undefined) {
    e.precision = XG(e.minMove);
  }
}
function Pme(t) {
  if (P1(t.handleScale)) {
    const n = t.handleScale;
    t.handleScale = {
      axisDoubleClickReset: {
        time: n,
        price: n
      },
      axisPressedMouseMove: {
        time: n,
        price: n
      },
      mouseWheel: n,
      pinch: n
    };
  } else if (t.handleScale !== undefined) {
    const {
      axisPressedMouseMove: n,
      axisDoubleClickReset: i
    } = t.handleScale;
    if (P1(n)) {
      t.handleScale.axisPressedMouseMove = {
        time: n,
        price: n
      };
    }
    if (P1(i)) {
      t.handleScale.axisDoubleClickReset = {
        time: i,
        price: i
      };
    }
  }
  const e = t.handleScroll;
  if (P1(e)) {
    t.handleScroll = {
      horzTouchDrag: e,
      vertTouchDrag: e,
      mouseWheel: e,
      pressedMouseMove: e
    };
  }
}
function r7(t) {
  Pme(t);
  return t;
}
class Lme {
  VeluneBatchUpdates(e) {
    const n = this._private__chartWidget._internal_model();
    n._VeluneBatchDepth = (n._VeluneBatchDepth || 0) + 1;
    try {
      return e();
    } finally {
      n._VeluneBatchDepth--;
      if (!n._VeluneBatchDepth && n._VeluneBatchDirty) {
        n._VeluneBatchDirty = false;
        n._internal_recalculateAllPanes();
      }
    }
  }
  constructor(e, n, i) {
    this._private__seriesMap = new Map();
    this._private__seriesMapReversed = new Map();
    this._private__clickedDelegate = new hn();
    this._private__dblClickedDelegate = new hn();
    this._private__crosshairMovedDelegate = new hn();
    this._private__panes = new WeakMap();
    this._private__dataLayer = new nme(n);
    const r = i === undefined ? ec(t7()) : sa(ec(t7()), r7(i));
    this._internal__horzScaleBehavior = n;
    this._private__chartWidget = new Hfe(e, r, n);
    this._private__chartWidget._internal_clicked()._internal_subscribe(o => {
      if (this._private__clickedDelegate._internal_hasListeners()) {
        this._private__clickedDelegate._internal_fire(this._private__convertMouseParams(o()));
      }
    }, this);
    this._private__chartWidget._internal_dblClicked()._internal_subscribe(o => {
      if (this._private__dblClickedDelegate._internal_hasListeners()) {
        this._private__dblClickedDelegate._internal_fire(this._private__convertMouseParams(o()));
      }
    }, this);
    this._private__chartWidget._internal_crosshairMoved()._internal_subscribe(o => {
      if (this._private__crosshairMovedDelegate._internal_hasListeners()) {
        this._private__crosshairMovedDelegate._internal_fire(this._private__convertMouseParams(o()));
      }
    }, this);
    const a = this._private__chartWidget._internal_model();
    this._private__timeScaleApi = new Eme(a, this._private__chartWidget._internal_timeAxisWidget(), this._internal__horzScaleBehavior);
  }
  remove() {
    this._private__chartWidget._internal_clicked()._internal_unsubscribeAll(this);
    this._private__chartWidget._internal_dblClicked()._internal_unsubscribeAll(this);
    this._private__chartWidget._internal_crosshairMoved()._internal_unsubscribeAll(this);
    this._private__timeScaleApi._internal_destroy();
    this._private__chartWidget._internal_destroy();
    this._private__seriesMap.clear();
    this._private__seriesMapReversed.clear();
    this._private__clickedDelegate._internal_destroy();
    this._private__dblClickedDelegate._internal_destroy();
    this._private__crosshairMovedDelegate._internal_destroy();
    this._private__dataLayer._internal_destroy();
  }
  resize(e, n, i) {
    if (this.autoSizeActive()) {
      pL("Height and width values ignored because 'autoSize' option is enabled.");
      return;
    }
    this._private__chartWidget._internal_resize(e, n, i);
  }
  addCustomSeries(e, n = {}, i = 0) {
    const r = zd(e);
    const a = dme(r);
    return this._private__addSeriesImpl(a, n, i);
  }
  addSeries(e, n = {}, i = 0) {
    return this._private__addSeriesImpl(e, n, i);
  }
  removeSeries(e) {
    const n = Ir(this._private__seriesMap.get(e));
    const i = this._private__dataLayer._internal_removeSeries(n);
    this._private__chartWidget._internal_model()._internal_removeSeries(n);
    this._private__sendUpdateToChart(i);
    this._private__seriesMap.delete(e);
    this._private__seriesMapReversed.delete(n);
  }
  _internal_applyNewData(e, n) {
    this._private__sendUpdateToChart(this._private__dataLayer._internal_setSeriesData(e, n));
  }
  _internal_updateData(e, n, i) {
    this._private__sendUpdateToChart(this._private__dataLayer._internal_updateSeriesData(e, n, i));
  }
  _internal_popData(e, n) {
    const [i, r] = this._private__dataLayer._internal_popSeriesData(e, n);
    if (i.length !== 0) {
      this._private__sendUpdateToChart(r);
    }
    return i;
  }
  subscribeClick(e) {
    this._private__clickedDelegate._internal_subscribe(e);
  }
  unsubscribeClick(e) {
    this._private__clickedDelegate._internal_unsubscribe(e);
  }
  subscribeCrosshairMove(e) {
    this._private__crosshairMovedDelegate._internal_subscribe(e);
  }
  unsubscribeCrosshairMove(e) {
    this._private__crosshairMovedDelegate._internal_unsubscribe(e);
  }
  subscribeDblClick(e) {
    this._private__dblClickedDelegate._internal_subscribe(e);
  }
  unsubscribeDblClick(e) {
    this._private__dblClickedDelegate._internal_unsubscribe(e);
  }
  priceScale(e, n = 0) {
    return new rj(this._private__chartWidget, e, n);
  }
  timeScale() {
    return this._private__timeScaleApi;
  }
  applyOptions(e) {
    {
      const n = e.layout?.colorSpace;
      if (n !== undefined && n !== this.options().layout.colorSpace) {
        throw new Error("colorSpace option should not be changed once the chart has been created.");
      }
      const i = e.layout?.colorParsers;
      if (i !== undefined && i !== this.options().layout.colorParsers) {
        throw new Error("colorParsers option should not be changed once the chart has been created.");
      }
    }
    this._private__chartWidget._internal_applyOptions(r7(e));
  }
  options() {
    return this._private__chartWidget._internal_options();
  }
  takeScreenshot(e = false, n = false) {
    let i;
    let r;
    try {
      if (!n) {
        i = this._private__chartWidget._internal_model()._internal_options().crosshair.mode;
        this._private__chartWidget._internal_applyOptions({
          crosshair: {
            mode: 2
          }
        });
      }
      r = this._private__chartWidget._internal_takeScreenshot(e);
    } finally {
      if (!n && i !== undefined) {
        this._private__chartWidget._internal_model()._internal_applyOptions({
          crosshair: {
            mode: i
          }
        });
      }
    }
    return r;
  }
  addPane(e = false) {
    const n = this._private__chartWidget._internal_model()._internal_addPane();
    n._internal_setPreserveEmptyPane(e);
    return this._private__getPaneApi(n);
  }
  removePane(e) {
    this._private__chartWidget._internal_model()._internal_removePane(e);
  }
  swapPanes(e, n) {
    this._private__chartWidget._internal_model()._internal_swapPanes(e, n);
  }
  autoSizeActive() {
    return this._private__chartWidget._internal_autoSizeActive();
  }
  chartElement() {
    return this._private__chartWidget._internal_element();
  }
  panes() {
    return this._private__chartWidget._internal_model()._internal_panes().map(e => this._private__getPaneApi(e));
  }
  paneSize(e = 0) {
    const n = this._private__chartWidget._internal_paneSize(e);
    return {
      height: n.height,
      width: n.width
    };
  }
  setCrosshairPosition(e, n, i) {
    const r = this._private__seriesMap.get(i);
    if (r === undefined) {
      return;
    }
    const a = this._private__chartWidget._internal_model()._internal_paneForSource(r);
    if (a !== null) {
      this._private__chartWidget._internal_model()._internal_setAndSaveSyntheticPosition(e, n, a);
    }
  }
  clearCrosshairPosition() {
    this._private__chartWidget._internal_model()._internal_clearCurrentPosition(true);
  }
  horzBehaviour() {
    return this._internal__horzScaleBehavior;
  }
  _private__addSeriesImpl(e, n = {}, i = 0) {
    qt(ume(e));
    $me(n.priceFormat);
    if (e.type === "Candlestick") {
      efe(n);
    }
    const r = sa(ec(PG), ec(e.defaultOptions), n);
    const a = e._internal_createPaneView;
    const o = new oM(this._private__chartWidget._internal_model(), e.type, r, a, e._internal_customPaneView);
    this._private__chartWidget._internal_model()._internal_addSeriesToPane(o, i);
    const s = new Ime(o, this, this, this, this._internal__horzScaleBehavior, c => this._private__getPaneApi(c));
    this._private__seriesMap.set(s, o);
    this._private__seriesMapReversed.set(o, s);
    return s;
  }
  _private__sendUpdateToChart(e) {
    const n = this._private__chartWidget._internal_model();
    n._internal_updateTimeScale(e._internal_timeScale._internal_baseIndex, e._internal_timeScale._internal_points, e._internal_timeScale._internal_firstChangedPointIndex);
    e._internal_series.forEach((i, r) => r._internal_setData(i._internal_data, i._internal_info));
    n._internal_timeScale()._internal_recalculateIndicesWithData();
    n._internal_recalculateAllPanes();
  }
  _private__mapSeriesToApi(e) {
    return Ir(this._private__seriesMapReversed.get(e));
  }
  _private__convertMouseParams(e) {
    const n = new Map();
    e._internal_seriesData.forEach((r, a) => {
      const o = a._internal_seriesType();
      const s = U2(o)(r);
      if (o !== "Custom") {
        qt(Z3(s));
      } else {
        const c = a._internal_customSeriesWhitespaceCheck();
        qt(!c || c(s) === false);
      }
      n.set(this._private__mapSeriesToApi(a), s);
    });
    const i = e._internal_hoveredSeries === undefined || !this._private__seriesMapReversed.has(e._internal_hoveredSeries) ? undefined : this._private__mapSeriesToApi(e._internal_hoveredSeries);
    return {
      time: e._internal_originalTime,
      logical: e._internal_index,
      point: e._internal_point,
      paneIndex: e._internal_paneIndex,
      hoveredSeries: i,
      hoveredObjectId: e._internal_hoveredObject,
      seriesData: n,
      sourceEvent: e._internal_touchMouseEventData
    };
  }
  _private__getPaneApi(e) {
    let n = this._private__panes.get(e);
    if (!n) {
      n = new wme(this._private__chartWidget, i => this._private__mapSeriesToApi(i), e, this);
      this._private__panes.set(e, n);
    }
    return n;
  }
}
function Rme(t) {
  if (Jw(t)) {
    const e = document.getElementById(t);
    qt(e !== null, `Cannot find element in DOM with id=${t}`);
    return e;
  }
  return t;
}
function Dme(t, e, n) {
  const i = Rme(t);
  const r = new Lme(i, e, n);
  e.setOptions(r.options());
  return r;
}
function oj(t, e) {
  return Dme(t, new q9(), q9._internal_applyDefaults(e));
}
class i5 extends J3 {
  constructor(e, n) {
    super(e, n, true);
  }
  _internal__convertToCoordinates(e, n, i) {
    n._internal_indexesToCoordinates(this._internal__items, S0(this._internal__itemsVisibleRange));
    e._internal_pointsArrayToCoordinates(this._internal__items, i, S0(this._internal__itemsVisibleRange));
  }
  _internal__createRawItemBase(e, n) {
    return {
      _internal_time: e,
      _internal_price: n,
      _internal_x: NaN,
      _internal_y: NaN
    };
  }
  _internal__fillRawPoints() {
    const e = this._internal__series._internal_barColorer();
    this._internal__items = this._VeluneMapRenderPoints(n => {
      const i = (n._internal_originalDataCount ?? 1) > 1;
      let r;
      if (i) {
        const a = n._internal_value[1];
        const o = n._internal_value[2];
        const s = n._internal_value[3];
        const c = Math.abs(a - s);
        const d = Math.abs(o - s);
        r = c > d ? a : o;
      } else {
        r = n._internal_value[3];
      }
      return this._internal__createRawItem(n._internal_index, r, e);
    });
  }
}
function Nme(t, e, n, i, r) {
  if (i.to - i.from <= 0) {
    return;
  }
  const {
    horizontalPixelRatio: a,
    verticalPixelRatio: o,
    context: s
  } = t;
  let c = null;
  const u = Math.max(1, Math.floor(a)) % 2 / 2;
  const h = n * o + u;
  for (let p = i.to - 1; p >= i.from; --p) {
    const f = e[p];
    if (f) {
      const m = r(t, f);
      if (m !== c) {
        s.beginPath();
        if (c !== null) {
          s.fill();
        }
        s.fillStyle = m;
        c = m;
      }
      const g = Math.round(f._internal_x * a) + u;
      const _ = f._internal_y * o;
      s.moveTo(g, _);
      s.arc(g, _, h, 0, Math.PI * 2);
    }
  }
  s.fill();
}
function sj(t, e, n, i, r, a, o) {
  if (e.length === 0 || i.from >= e.length || i.to <= 0) {
    return;
  }
  const {
    context: s,
    horizontalPixelRatio: c,
    verticalPixelRatio: d
  } = t;
  const u = e[i.from];
  let h = a(t, u);
  let p = u;
  if (i.to - i.from < 2) {
    const f = r / 2;
    s.beginPath();
    const m = {
      _internal_x: u._internal_x - f,
      _internal_y: u._internal_y
    };
    const g = {
      _internal_x: u._internal_x + f,
      _internal_y: u._internal_y
    };
    s.moveTo(m._internal_x * c, m._internal_y * d);
    s.lineTo(g._internal_x * c, g._internal_y * d);
    o(t, h, m, g);
  } else {
    const f = (g, _) => {
      o(t, h, p, _);
      s.beginPath();
      h = g;
      p = _;
    };
    let m = p;
    s.beginPath();
    s.moveTo(u._internal_x * c, u._internal_y * d);
    for (let g = i.from + 1; g < i.to; ++g) {
      m = e[g];
      const _ = a(t, m);
      switch (n) {
        case 0:
          s.lineTo(m._internal_x * c, m._internal_y * d);
          break;
        case 1:
          s.lineTo(m._internal_x * c, e[g - 1]._internal_y * d);
          if (_ !== h) {
            f(_, m);
            s.lineTo(m._internal_x * c, e[g - 1]._internal_y * d);
          }
          s.lineTo(m._internal_x * c, m._internal_y * d);
          break;
        case 2:
          {
            const [y, w] = Bme(e, g - 1, g);
            s.bezierCurveTo(y._internal_x * c, y._internal_y * d, w._internal_x * c, w._internal_y * d, m._internal_x * c, m._internal_y * d);
            break;
          }
      }
      if (n !== 1 && _ !== h) {
        f(_, m);
        s.moveTo(m._internal_x * c, m._internal_y * d);
      }
    }
    if (p !== m || p === m && n === 1) {
      o(t, h, p, m);
    }
  }
}
const a7 = 6;
function QE(t, e) {
  return {
    _internal_x: t._internal_x - e._internal_x,
    _internal_y: t._internal_y - e._internal_y
  };
}
function Ome(t, e) {
  return {
    _internal_x: t._internal_x + e._internal_x,
    _internal_y: t._internal_y + e._internal_y
  };
}
function o7(t, e) {
  return {
    _internal_x: t._internal_x / e,
    _internal_y: t._internal_y / e
  };
}
function Bme(t, e, n) {
  const i = Math.max(0, e - 1);
  const r = Math.min(t.length - 1, n + 1);
  const a = Ome(t[e], o7(QE(t[n], t[i]), a7));
  const o = QE(t[n], o7(QE(t[r], t[e]), a7));
  return [a, o];
}
function Fme(t, e) {
  const n = t.context;
  n.strokeStyle = e;
  n.stroke();
}
class qme extends gl {
  constructor() {
    super(...arguments);
    this._internal__data = null;
  }
  _internal_setData(e) {
    this._internal__data = e;
  }
  _internal__drawImpl(e) {
    if (this._internal__data === null) {
      return;
    }
    const {
      _internal_items: n,
      _internal_visibleRange: i,
      _internal_barWidth: r,
      _internal_lineType: a,
      _internal_lineWidth: o,
      _internal_lineStyle: s,
      _internal_pointMarkersRadius: c
    } = this._internal__data;
    if (i === null) {
      return;
    }
    const d = e.context;
    d.lineCap = "butt";
    d.lineWidth = o * e.verticalPixelRatio;
    ku(d, s);
    d.lineJoin = "round";
    const u = this._internal__strokeStyle.bind(this);
    if (a !== undefined) {
      sj(e, n, a, i, r, u, Fme);
    }
    if (c) {
      Nme(e, n, c, i, u);
    }
  }
}
class lj extends qme {
  _internal__strokeStyle(e, n) {
    return n._internal_lineColor;
  }
}
class Ume extends i5 {
  constructor() {
    super(...arguments);
    this._internal__renderer = new lj();
  }
  _internal__createRawItem(e, n, i) {
    return {
      ...this._internal__createRawItemBase(e, n),
      ...i._internal_barStyle(e)
    };
  }
  _internal__prepareRendererData() {
    const e = this._internal__series._internal_options();
    const n = {
      _internal_items: this._internal__items,
      _internal_lineStyle: e.lineStyle,
      _internal_lineType: e.lineVisible ? e.lineType : undefined,
      _internal_lineWidth: e.lineWidth,
      _internal_pointMarkersRadius: e.pointMarkersVisible ? e.pointMarkersRadius || e.lineWidth / 2 + 2 : undefined,
      _internal_visibleRange: this._internal__itemsVisibleRange,
      _internal_barWidth: this._internal__model._internal_timeScale()._internal_barSpacing()
    };
    this._internal__renderer._internal_setData(n);
  }
}
const zme = {
  color: "#2196f3",
  lineStyle: 0,
  lineWidth: 3,
  lineType: 0,
  lineVisible: true,
  crosshairMarkerVisible: true,
  crosshairMarkerRadius: 4,
  crosshairMarkerBorderColor: "",
  crosshairMarkerBorderWidth: 2,
  crosshairMarkerBackgroundColor: "",
  lastPriceAnimation: 0,
  pointMarkersVisible: false
};
const Hme = (t, e) => new Ume(t, e);
const Wme = () => ({
  type: "Line",
  isBuiltIn: true,
  defaultOptions: zme,
  _internal_createPaneView: Hme
});
const Hl = Wme();
function Vme(t, e, n, i, r) {
  const {
    context: a,
    horizontalPixelRatio: o,
    verticalPixelRatio: s
  } = e;
  a.lineTo(r._internal_x * o, t * s);
  a.lineTo(i._internal_x * o, t * s);
  a.closePath();
  a.fillStyle = n;
  a.fill();
}
class Gme extends gl {
  constructor() {
    super(...arguments);
    this._internal__data = null;
  }
  _internal_setData(e) {
    this._internal__data = e;
  }
  _internal__drawImpl(e) {
    if (this._internal__data === null) {
      return;
    }
    const {
      _internal_items: n,
      _internal_visibleRange: i,
      _internal_barWidth: r,
      _internal_lineWidth: a,
      _internal_lineStyle: o,
      _internal_lineType: s
    } = this._internal__data;
    const c = this._internal__data._internal_baseLevelCoordinate ?? (this._internal__data._internal_invertFilledArea ? 0 : e.mediaSize.height);
    if (i === null) {
      return;
    }
    const d = e.context;
    d.lineCap = "butt";
    d.lineJoin = "round";
    d.lineWidth = a;
    ku(d, o);
    d.lineWidth = 1;
    sj(e, n, s, i, r, this._internal__fillStyle.bind(this), Vme.bind(null, c));
  }
}
class jme {
  _internal_get(e, n) {
    const i = this._private__params;
    const {
      _internal_topColor1: r,
      _internal_topColor2: a,
      _internal_bottomColor1: o,
      _internal_bottomColor2: s,
      _internal_baseLevelCoordinate: c,
      _internal_topCoordinate: d,
      _internal_bottomCoordinate: u
    } = n;
    if (this._private__cachedValue === undefined || i === undefined || i._internal_topColor1 !== r || i._internal_topColor2 !== a || i._internal_bottomColor1 !== o || i._internal_bottomColor2 !== s || i._internal_baseLevelCoordinate !== c || i._internal_topCoordinate !== d || i._internal_bottomCoordinate !== u) {
      const {
        verticalPixelRatio: h
      } = e;
      const p = c || d > 0 ? h : 1;
      const f = d * p;
      const m = u === e.bitmapSize.height ? u : u * p;
      const g = (c ?? 0) * p;
      const _ = e.context.createLinearGradient(0, f, 0, m);
      _.addColorStop(0, r);
      if (c != null) {
        const y = m - f;
        const w = pg((g - f) / y, 0, 1);
        _.addColorStop(w, a);
        _.addColorStop(w, o);
      }
      _.addColorStop(1, s);
      this._private__cachedValue = _;
      this._private__params = n;
    }
    return this._private__cachedValue;
  }
}
class Kme extends Gme {
  constructor() {
    super(...arguments);
    this._private__fillCache = new jme();
  }
  _internal__fillStyle(e, n) {
    return this._private__fillCache._internal_get(e, {
      _internal_topColor1: n._internal_topColor,
      _internal_topColor2: "",
      _internal_bottomColor1: "",
      _internal_bottomColor2: n._internal_bottomColor,
      _internal_topCoordinate: this._internal__data?._internal_topCoordinate ?? 0,
      _internal_bottomCoordinate: e.bitmapSize.height
    });
  }
}
class Yme extends i5 {
  constructor(e, n) {
    super(e, n);
    this._internal__renderer = new DG();
    this._private__areaRenderer = new Kme();
    this._private__lineRenderer = new lj();
    this._internal__renderer._internal_setRenderers([this._private__areaRenderer, this._private__lineRenderer]);
  }
  _internal__createRawItem(e, n, i) {
    return {
      ...this._internal__createRawItemBase(e, n),
      ...i._internal_barStyle(e)
    };
  }
  _internal__prepareRendererData() {
    const e = this._internal__series._internal_options();
    if (this._internal__itemsVisibleRange === null || this._internal__items.length === 0) {
      return;
    }
    let n;
    if (e.relativeGradient) {
      n = this._internal__items[this._internal__itemsVisibleRange.from]._internal_y;
      for (let i = this._internal__itemsVisibleRange.from; i < this._internal__itemsVisibleRange.to; i++) {
        const r = this._internal__items[i];
        if (r._internal_y < n) {
          n = r._internal_y;
        }
      }
    }
    this._private__areaRenderer._internal_setData({
      _internal_lineType: e.lineType,
      _internal_items: this._internal__items,
      _internal_lineStyle: e.lineStyle,
      _internal_lineWidth: e.lineWidth,
      _internal_baseLevelCoordinate: null,
      _internal_topCoordinate: n,
      _internal_invertFilledArea: e.invertFilledArea,
      _internal_visibleRange: this._internal__itemsVisibleRange,
      _internal_barWidth: this._internal__model._internal_timeScale()._internal_barSpacing()
    });
    this._private__lineRenderer._internal_setData({
      _internal_lineType: e.lineVisible ? e.lineType : undefined,
      _internal_items: this._internal__items,
      _internal_lineStyle: e.lineStyle,
      _internal_lineWidth: e.lineWidth,
      _internal_visibleRange: this._internal__itemsVisibleRange,
      _internal_barWidth: this._internal__model._internal_timeScale()._internal_barSpacing(),
      _internal_pointMarkersRadius: e.pointMarkersVisible ? e.pointMarkersRadius || e.lineWidth / 2 + 2 : undefined
    });
  }
}
const Xme = {
  topColor: "rgba( 46, 220, 135, 0.4)",
  bottomColor: "rgba( 40, 221, 100, 0)",
  invertFilledArea: false,
  relativeGradient: false,
  lineColor: "#33D778",
  lineStyle: 0,
  lineWidth: 3,
  lineType: 0,
  lineVisible: true,
  crosshairMarkerVisible: true,
  crosshairMarkerRadius: 4,
  crosshairMarkerBorderColor: "",
  crosshairMarkerBorderWidth: 2,
  crosshairMarkerBackgroundColor: "",
  lastPriceAnimation: 0,
  pointMarkersVisible: false
};
const Qme = (t, e) => new Yme(t, e);
const Zme = () => ({
  type: "Area",
  isBuiltIn: true,
  defaultOptions: Xme,
  _internal_createPaneView: Qme
});
const s7 = Zme();
function Jme(t, e) {
  return Math.floor(t * 0.3 * e);
}
function ege(t, e) {
  if (t >= 2.5 && t <= 4) {
    return Math.floor(e * 3);
  }
  const o = 1 - Math.atan(Math.max(4, t) - 4) * 0.2 / (Math.PI * 0.5);
  const s = Math.floor(t * o * e);
  const c = Math.floor(t * e);
  const d = Math.min(s, c);
  return Math.max(Math.floor(e), d);
}
class tge extends gl {
  constructor() {
    super(...arguments);
    this._private__data = null;
    this._private__barWidth = 0;
    this._private__barLineWidth = 0;
  }
  _internal_setData(e) {
    this._private__data = e;
  }
  _internal__drawImpl({
    context: e,
    horizontalPixelRatio: n,
    verticalPixelRatio: i
  }) {
    if (this._private__data === null || this._private__data._internal_bars.length === 0 || this._private__data._internal_visibleRange === null) {
      return;
    }
    this._private__barWidth = this._private__calcBarWidth(n);
    if (this._private__barWidth >= 2 && Math.max(1, Math.floor(n)) % 2 !== this._private__barWidth % 2) {
      this._private__barWidth--;
    }
    this._private__barLineWidth = this._private__data._internal_thinBars ? Math.min(this._private__barWidth, Math.floor(n)) : this._private__barWidth;
    let r = null;
    const a = this._private__barLineWidth <= this._private__barWidth && this._private__data._internal_barSpacing >= Math.floor(n * 1.5);
    for (let o = this._private__data._internal_visibleRange.from; o < this._private__data._internal_visibleRange.to; ++o) {
      const s = this._private__data._internal_bars[o];
      if (r !== s._internal_barColor) {
        e.fillStyle = s._internal_barColor;
        r = s._internal_barColor;
      }
      const c = Math.floor(this._private__barLineWidth * 0.5);
      const d = Math.round(s._internal_x * n);
      const u = d - c;
      const h = this._private__barLineWidth;
      const p = u + h - 1;
      const f = Math.min(s._internal_highY, s._internal_lowY);
      const m = Math.max(s._internal_highY, s._internal_lowY);
      const g = Math.round(f * i) - c;
      const _ = Math.round(m * i) + c;
      const y = Math.max(_ - g, this._private__barLineWidth);
      e.fillRect(u, g, h, y);
      const w = Math.ceil(this._private__barWidth * 1.5);
      if (a) {
        if (this._private__data._internal_openVisible) {
          const T = d - w;
          let I = Math.max(g, Math.round(s._internal_openY * i) - c);
          let P = I + h - 1;
          if (P > g + y - 1) {
            P = g + y - 1;
            I = P - h + 1;
          }
          e.fillRect(T, I, u - T, P - I + 1);
        }
        const b = d + w;
        let S = Math.max(g, Math.round(s._internal_closeY * i) - c);
        let M = S + h - 1;
        if (M > g + y - 1) {
          M = g + y - 1;
          S = M - h + 1;
        }
        e.fillRect(p + 1, S, b - p, M - S + 1);
      }
    }
  }
  _private__calcBarWidth(e) {
    const n = Math.floor(e);
    return Math.max(n, Math.floor(Jme(X(this._private__data)._internal_barSpacing, e)));
  }
}
class cj extends J3 {
  constructor(e, n) {
    super(e, n, false);
  }
  _internal__convertToCoordinates(e, n, i) {
    n._internal_indexesToCoordinates(this._internal__items, S0(this._internal__itemsVisibleRange));
    e._internal_barPricesToCoordinates(this._internal__items, i, S0(this._internal__itemsVisibleRange));
  }
  _internal__createDefaultItem(e, n, i) {
    return {
      _internal_time: e,
      _internal_open: n._internal_value[0],
      _internal_high: n._internal_value[1],
      _internal_low: n._internal_value[2],
      _internal_close: n._internal_value[3],
      _internal_x: NaN,
      _internal_openY: NaN,
      _internal_highY: NaN,
      _internal_lowY: NaN,
      _internal_closeY: NaN
    };
  }
  _internal__fillRawPoints() {
    const e = this._internal__series._internal_barColorer();
    this._internal__items = this._VeluneMapRenderPoints(n => this._internal__createRawItem(n._internal_index, n, e));
  }
}
class nge extends cj {
  constructor() {
    super(...arguments);
    this._internal__renderer = new tge();
  }
  _internal__createRawItem(e, n, i) {
    return {
      ...this._internal__createDefaultItem(e, n, i),
      ...i._internal_barStyle(e)
    };
  }
  _internal__prepareRendererData() {
    const e = this._internal__series._internal_options();
    this._internal__renderer._internal_setData({
      _internal_bars: this._internal__items,
      _internal_barSpacing: this._internal__model._internal_timeScale()._internal_barSpacing(),
      _internal_openVisible: e.openVisible,
      _internal_thinBars: e.thinBars,
      _internal_visibleRange: this._internal__itemsVisibleRange
    });
  }
}
const ige = {
  upColor: "#26a69a",
  downColor: "#ef5350",
  openVisible: true,
  thinBars: true
};
const rge = (t, e) => new nge(t, e);
const age = () => ({
  type: "Bar",
  isBuiltIn: true,
  defaultOptions: ige,
  _internal_createPaneView: rge
});
const dj = age();
class oge extends gl {
  constructor() {
    super(...arguments);
    this._private__data = null;
    this._private__barWidth = 0;
  }
  _internal_setData(e) {
    this._private__data = e;
  }
  _internal__drawImpl(e) {
    if (this._private__data === null || this._private__data._internal_bars.length === 0 || this._private__data._internal_visibleRange === null) {
      return;
    }
    const {
      horizontalPixelRatio: n
    } = e;
    this._private__barWidth = ege(this._private__data._internal_barSpacing, n);
    if (this._private__barWidth >= 2 && Math.floor(n) % 2 !== this._private__barWidth % 2) {
      this._private__barWidth--;
    }
    const i = this._private__data._internal_bars;
    if (this._private__data._internal_wickVisible) {
      this._private__drawWicks(e, i, this._private__data._internal_visibleRange);
    }
    if (this._private__data._internal_borderVisible) {
      this._private__drawBorder(e, i, this._private__data._internal_visibleRange);
    }
    const r = this._private__calculateBorderWidth(n);
    if (!this._private__data._internal_borderVisible || this._private__barWidth > r * 2) {
      this._private__drawCandles(e, i, this._private__data._internal_visibleRange);
    }
  }
  _private__drawWicks(e, n, i) {
    if (this._private__data === null) {
      return;
    }
    const {
      context: r,
      horizontalPixelRatio: a,
      verticalPixelRatio: o
    } = e;
    let s = "";
    let c = Math.min(Math.floor(a), Math.floor(this._private__data._internal_barSpacing * a));
    c = Math.max(Math.floor(a), Math.min(c, this._private__barWidth));
    const d = Math.floor(c * 0.5);
    let u = null;
    for (let h = i.from; h < i.to; h++) {
      const p = n[h];
      if (p._internal_barWickColor !== s) {
        r.fillStyle = p._internal_barWickColor;
        s = p._internal_barWickColor;
      }
      const f = Math.round(Math.min(p._internal_openY, p._internal_closeY) * o);
      const m = Math.round(Math.max(p._internal_openY, p._internal_closeY) * o);
      const g = Math.round(p._internal_highY * o);
      const _ = Math.round(p._internal_lowY * o);
      let w = Math.round(a * p._internal_x) - d;
      const b = w + c - 1;
      if (u !== null) {
        w = Math.max(u + 1, w);
        w = Math.min(w, b);
      }
      const S = b - w + 1;
      r.fillRect(w, g, S, f - g);
      r.fillRect(w, m + 1, S, _ - m);
      u = b;
    }
  }
  _private__calculateBorderWidth(e) {
    let n = Math.floor(e * 1);
    if (this._private__barWidth <= n * 2) {
      n = Math.floor((this._private__barWidth - 1) * 0.5);
    }
    const i = Math.max(Math.floor(e), n);
    if (this._private__barWidth <= i * 2) {
      return Math.max(Math.floor(e), Math.floor(e * 1));
    } else {
      return i;
    }
  }
  _private__drawBorder(e, n, i) {
    if (this._private__data === null) {
      return;
    }
    const {
      context: r,
      horizontalPixelRatio: a,
      verticalPixelRatio: o
    } = e;
    let s = "";
    const c = this._private__calculateBorderWidth(a);
    let d = null;
    for (let u = i.from; u < i.to; u++) {
      const h = n[u];
      if (h._internal_barBorderColor !== s) {
        r.fillStyle = h._internal_barBorderColor;
        s = h._internal_barBorderColor;
      }
      let p = Math.round(h._internal_x * a) - Math.floor(this._private__barWidth * 0.5);
      const f = p + this._private__barWidth - 1;
      const m = Math.round(Math.min(h._internal_openY, h._internal_closeY) * o);
      const g = Math.round(Math.max(h._internal_openY, h._internal_closeY) * o);
      if (d !== null) {
        p = Math.max(d + 1, p);
        p = Math.min(p, f);
      }
      if (this._private__data._internal_barSpacing * a > c * 2) {
        Fhe(r, p, m, f - p + 1, g - m + 1, c);
      } else {
        const _ = f - p + 1;
        r.fillRect(p, m, _, g - m + 1);
      }
      d = f;
    }
  }
  _private__drawCandles(e, n, i) {
    if (this._private__data === null) {
      return;
    }
    const {
      context: r,
      horizontalPixelRatio: a,
      verticalPixelRatio: o
    } = e;
    let s = "";
    const c = this._private__calculateBorderWidth(a);
    for (let d = i.from; d < i.to; d++) {
      const u = n[d];
      let h = Math.round(Math.min(u._internal_openY, u._internal_closeY) * o);
      let p = Math.round(Math.max(u._internal_openY, u._internal_closeY) * o);
      let f = Math.round(u._internal_x * a) - Math.floor(this._private__barWidth * 0.5);
      let m = f + this._private__barWidth - 1;
      if (u._internal_barColor !== s) {
        const g = u._internal_barColor;
        r.fillStyle = g;
        s = g;
      }
      if (this._private__data._internal_borderVisible) {
        f += c;
        h += c;
        m -= c;
        p -= c;
      }
      if (!(h > p)) {
        r.fillRect(f, h, m - f + 1, p - h + 1);
      }
    }
  }
}
class sge extends cj {
  constructor() {
    super(...arguments);
    this._internal__renderer = new oge();
  }
  _internal__createRawItem(e, n, i) {
    return {
      ...this._internal__createDefaultItem(e, n, i),
      ...i._internal_barStyle(e)
    };
  }
  _internal__prepareRendererData() {
    const e = this._internal__series._internal_options();
    this._internal__renderer._internal_setData({
      _internal_bars: this._internal__items,
      _internal_barSpacing: this._internal__model._internal_timeScale()._internal_barSpacing(),
      _internal_wickVisible: e.wickVisible,
      _internal_borderVisible: e.borderVisible,
      _internal_visibleRange: this._internal__itemsVisibleRange
    });
  }
}
const lge = {
  upColor: "#26a69a",
  downColor: "#ef5350",
  wickVisible: true,
  borderVisible: true,
  borderColor: "#378658",
  borderUpColor: "#26a69a",
  borderDownColor: "#ef5350",
  wickColor: "#737375",
  wickUpColor: "#26a69a",
  wickDownColor: "#ef5350"
};
const cge = (t, e) => new sge(t, e);
const dge = () => ({
  type: "Candlestick",
  isBuiltIn: true,
  defaultOptions: lge,
  _internal_createPaneView: cge
});
const Wy = dge();
const uge = 1;
const hge = 4;
class pge extends gl {
  constructor() {
    super(...arguments);
    this._private__data = null;
    this._private__precalculatedCache = [];
  }
  _internal_setData(e) {
    this._private__data = e;
    this._private__precalculatedCache = [];
  }
  _internal__drawImpl({
    context: e,
    horizontalPixelRatio: n,
    verticalPixelRatio: i
  }) {
    if (this._private__data === null || this._private__data._internal_items.length === 0 || this._private__data._internal_visibleRange === null) {
      return;
    }
    if (!this._private__precalculatedCache.length) {
      this._private__fillPrecalculatedCache(n);
    }
    const r = Math.max(1, Math.floor(i));
    const o = Math.round(this._private__data._internal_histogramBase * i) - Math.floor(r / 2);
    const s = o + r;
    for (let c = this._private__data._internal_visibleRange.from; c < this._private__data._internal_visibleRange.to; c++) {
      const d = this._private__data._internal_items[c];
      const u = this._private__precalculatedCache[c - this._private__data._internal_visibleRange.from];
      const h = Math.round(d._internal_y * i);
      e.fillStyle = d._internal_barColor;
      let p;
      let f;
      if (h <= o) {
        p = h;
        f = s;
      } else {
        p = o;
        f = h - Math.floor(r / 2) + r;
      }
      e.fillRect(u._internal_left, p, u._internal_right - u._internal_left + 1, f - p);
    }
  }
  _private__fillPrecalculatedCache(e) {
    if (this._private__data === null || this._private__data._internal_items.length === 0 || this._private__data._internal_visibleRange === null) {
      this._private__precalculatedCache = [];
      return;
    }
    const n = Math.ceil(this._private__data._internal_barSpacing * e) <= uge ? 0 : Math.max(1, Math.floor(e));
    const i = Math.round(this._private__data._internal_barSpacing * e) - n;
    this._private__precalculatedCache = new Array(this._private__data._internal_visibleRange.to - this._private__data._internal_visibleRange.from);
    for (let a = this._private__data._internal_visibleRange.from; a < this._private__data._internal_visibleRange.to; a++) {
      const o = this._private__data._internal_items[a];
      const s = Math.round(o._internal_x * e);
      let c;
      let d;
      if (i % 2) {
        const u = (i - 1) / 2;
        c = s - u;
        d = s + u;
      } else {
        const u = i / 2;
        c = s - u;
        d = s + u - 1;
      }
      this._private__precalculatedCache[a - this._private__data._internal_visibleRange.from] = {
        _internal_left: c,
        _internal_right: d,
        _internal_roundedCenter: s,
        _internal_center: o._internal_x * e,
        _internal_time: o._internal_time
      };
    }
    for (let a = this._private__data._internal_visibleRange.from + 1; a < this._private__data._internal_visibleRange.to; a++) {
      const o = this._private__precalculatedCache[a - this._private__data._internal_visibleRange.from];
      const s = this._private__precalculatedCache[a - this._private__data._internal_visibleRange.from - 1];
      if (o._internal_time === s._internal_time + 1 && o._internal_left - s._internal_right !== n + 1) {
        if (s._internal_roundedCenter > s._internal_center) {
          s._internal_right = o._internal_left - n - 1;
        } else {
          o._internal_left = s._internal_right + n + 1;
        }
      }
    }
    let r = Math.ceil(this._private__data._internal_barSpacing * e);
    for (let a = this._private__data._internal_visibleRange.from; a < this._private__data._internal_visibleRange.to; a++) {
      const o = this._private__precalculatedCache[a - this._private__data._internal_visibleRange.from];
      if (o._internal_right < o._internal_left) {
        o._internal_right = o._internal_left;
      }
      const s = o._internal_right - o._internal_left + 1;
      r = Math.min(s, r);
    }
    if (n > 0 && r < hge) {
      for (let a = this._private__data._internal_visibleRange.from; a < this._private__data._internal_visibleRange.to; a++) {
        const o = this._private__precalculatedCache[a - this._private__data._internal_visibleRange.from];
        if (o._internal_right - o._internal_left + 1 > r) {
          if (o._internal_roundedCenter > o._internal_center) {
            o._internal_right -= 1;
          } else {
            o._internal_left += 1;
          }
        }
      }
    }
  }
}
class fge extends i5 {
  constructor() {
    super(...arguments);
    this._internal__renderer = new pge();
  }
  _internal__createRawItem(e, n, i) {
    return {
      ...this._internal__createRawItemBase(e, n),
      ...i._internal_barStyle(e)
    };
  }
  _internal__prepareRendererData() {
    const e = {
      _internal_items: this._internal__items,
      _internal_barSpacing: this._internal__model._internal_timeScale()._internal_barSpacing(),
      _internal_visibleRange: this._internal__itemsVisibleRange,
      _internal_histogramBase: this._internal__series._internal_priceScale()._internal_priceToCoordinate(this._internal__series._internal_options().base, X(this._internal__series._internal_firstValue())._internal_value)
    };
    this._internal__renderer._internal_setData(e);
  }
}
const mge = {
  color: "#26a69a",
  base: 0
};
const gge = (t, e) => new fge(t, e);
const _ge = () => ({
  type: "Histogram",
  isBuiltIn: true,
  defaultOptions: mge,
  _internal_createPaneView: gge
});
const _L = _ge();
class vge {
  constructor(e, n) {
    this._internal__series = e;
    this._internal__primitive = n;
    this._private__attach();
  }
  detach() {
    this._internal__series.detachPrimitive(this._internal__primitive);
  }
  getSeries() {
    return this._internal__series;
  }
  applyOptions(e) {
    if (this._internal__primitive && this._internal__primitive._internal_applyOptions) {
      this._internal__primitive._internal_applyOptions(e);
    }
  }
  _private__attach() {
    this._internal__series.attachPrimitive(this._internal__primitive);
  }
}
const yge = {
  autoScale: true,
  zOrder: "normal"
};
function wb(t, e) {
  const n = Math.min(Math.max(t, 12), 30) * e;
  return j3(n);
}
function pv(t, e) {
  switch (t) {
    case "arrowDown":
    case "arrowUp":
      return wb(e, 1);
    case "circle":
      return wb(e, 0.8);
    case "square":
      return wb(e, 0.7);
  }
}
function uj(t) {
  return $pe(wb(t, 1));
}
function hj(t) {
  return Math.max(wb(t, 0.1), 3);
}
function l7(t, e, n) {
  if (e) {
    return t;
  } else if (n) {
    return Math.ceil(t / 2);
  } else {
    return 0;
  }
}
function c7(t, e, n, i) {
  const a = (pv("arrowUp", i) - 1) / 2 * n._internal_pixelRatio;
  const s = (j3(i / 2) - 1) / 2 * n._internal_pixelRatio;
  e.beginPath();
  if (t) {
    e.moveTo(n._internal_x - a, n._internal_y);
    e.lineTo(n._internal_x, n._internal_y - a);
    e.lineTo(n._internal_x + a, n._internal_y);
    e.lineTo(n._internal_x + s, n._internal_y);
    e.lineTo(n._internal_x + s, n._internal_y + a);
    e.lineTo(n._internal_x - s, n._internal_y + a);
    e.lineTo(n._internal_x - s, n._internal_y);
  } else {
    e.moveTo(n._internal_x - a, n._internal_y);
    e.lineTo(n._internal_x, n._internal_y + a);
    e.lineTo(n._internal_x + a, n._internal_y);
    e.lineTo(n._internal_x + s, n._internal_y);
    e.lineTo(n._internal_x + s, n._internal_y - a);
    e.lineTo(n._internal_x - s, n._internal_y - a);
    e.lineTo(n._internal_x - s, n._internal_y);
  }
  e.fill();
}
function d7(t, e, n, i, r, a) {
  const s = (pv("arrowUp", i) - 1) / 2;
  const d = (j3(i / 2) - 1) / 2;
  const u = 3;
  const h = 2;
  const p = e - d - h;
  const f = e + d + h;
  const m = t ? n : n - s;
  const g = t ? n + s : n;
  if (r >= p && r <= f && a >= m - h && a <= g + h) {
    return true;
  } else {
    return (() => {
      const y = e - s - u;
      const w = e + s + u;
      const b = t ? n - s - u : n;
      const S = t ? n : n + s + u;
      if (r < y || r > w || a < b || a > S) {
        return false;
      }
      const M = Math.abs(r - e);
      return Math.abs(a - n) + u >= M / 2;
    })();
  }
}
function bge(t, e, n) {
  const r = (pv("circle", n) - 1) / 2;
  t.beginPath();
  t.arc(e._internal_x, e._internal_y, r * e._internal_pixelRatio, 0, Math.PI * 2, false);
  t.fill();
}
function wge(t, e, n, i, r) {
  const o = 2 + pv("circle", n) / 2;
  const s = t - i;
  const c = e - r;
  return Math.sqrt(s * s + c * c) <= o;
}
function Sge(t, e, n) {
  const i = pv("square", n);
  const r = (i - 1) * e._internal_pixelRatio / 2;
  const a = e._internal_x - r;
  const o = e._internal_y - r;
  t.fillRect(a, o, i * e._internal_pixelRatio, i * e._internal_pixelRatio);
}
function xge(t, e, n, i, r) {
  const a = pv("square", n);
  const o = (a - 1) / 2;
  const s = t - o;
  const c = e - o;
  return i >= s && i <= s + a && r >= c && r <= c + a;
}
function kge(t, e, n, i, r, a) {
  t.save();
  t.scale(r, a);
  t.fillText(e, n, i);
  t.restore();
}
function Tge(t, e, n, i, r, a) {
  const o = i / 2;
  return r >= t && r <= t + n && a >= e - o && a <= e + o;
}
class Cge {
  constructor() {
    this._private__data = null;
    this._private__textWidthCache = new k0();
    this._private__fontSize = -1;
    this._private__fontFamily = "";
    this._private__font = "";
    this._private__zOrder = "normal";
  }
  _internal_setData(e) {
    this._private__data = e;
  }
  _internal_setParams(e, n, i) {
    if (this._private__fontSize !== e || this._private__fontFamily !== n) {
      this._private__fontSize = e;
      this._private__fontFamily = n;
      this._private__font = x0(e, n);
      this._private__textWidthCache._internal_reset();
    }
    this._private__zOrder = i;
  }
  _internal_hitTest(e, n) {
    if (this._private__data === null || this._private__data._internal_visibleRange === null) {
      return null;
    }
    for (let i = this._private__data._internal_visibleRange.from; i < this._private__data._internal_visibleRange.to; i++) {
      const r = this._private__data._internal_items[i];
      if (r && Ege(r, e, n)) {
        return {
          zOrder: "normal",
          externalId: r._internal_externalId ?? ""
        };
      }
    }
    return null;
  }
  draw(e) {
    if (this._private__zOrder !== "aboveSeries") {
      e.useBitmapCoordinateSpace(n => {
        this._internal__drawImpl(n);
      });
    }
  }
  drawBackground(e) {
    if (this._private__zOrder === "aboveSeries") {
      e.useBitmapCoordinateSpace(n => {
        this._internal__drawImpl(n);
      });
    }
  }
  _internal__drawImpl({
    context: e,
    horizontalPixelRatio: n,
    verticalPixelRatio: i
  }) {
    if (this._private__data !== null && this._private__data._internal_visibleRange !== null) {
      e.textBaseline = "middle";
      e.font = this._private__font;
      for (let r = this._private__data._internal_visibleRange.from; r < this._private__data._internal_visibleRange.to; r++) {
        const a = this._private__data._internal_items[r];
        if (a._internal_text !== undefined) {
          a._internal_text._internal_width = this._private__textWidthCache._internal_measureText(e, a._internal_text._internal_content);
          a._internal_text._internal_height = this._private__fontSize;
          a._internal_text._internal_x = a._internal_x - a._internal_text._internal_width / 2;
        }
        Age(a, e, n, i);
      }
    }
  }
}
function Mge(t, e, n) {
  const r = Math.max(1, Math.floor(e)) % 2 / 2;
  return {
    _internal_x: Math.round(t._internal_x * e) + r,
    _internal_y: t._internal_y * n,
    _internal_pixelRatio: e
  };
}
function Age(t, e, n, i) {
  e.fillStyle = t._internal_color;
  if (t._internal_text !== undefined) {
    kge(e, t._internal_text._internal_content, t._internal_text._internal_x, t._internal_text._internal_y, n, i);
  }
  Ige(t, e, Mge(t, n, i));
}
function Ige(t, e, n) {
  if (t._internal_size !== 0) {
    switch (t._internal_shape) {
      case "arrowDown":
        c7(false, e, n, t._internal_size);
        return;
      case "arrowUp":
        c7(true, e, n, t._internal_size);
        return;
      case "circle":
        bge(e, n, t._internal_size);
        return;
      case "square":
        Sge(e, n, t._internal_size);
        return;
    }
    t._internal_shape;
  }
}
function Ege(t, e, n) {
  if (t._internal_text !== undefined && Tge(t._internal_text._internal_x, t._internal_text._internal_y, t._internal_text._internal_width, t._internal_text._internal_height, e, n)) {
    return true;
  } else {
    return $ge(t, e, n);
  }
}
function $ge(t, e, n) {
  if (t._internal_size === 0) {
    return false;
  }
  switch (t._internal_shape) {
    case "arrowDown":
      return d7(true, t._internal_x, t._internal_y, t._internal_size, e, n);
    case "arrowUp":
      return d7(false, t._internal_x, t._internal_y, t._internal_size, e, n);
    case "circle":
      return wge(t._internal_x, t._internal_y, t._internal_size, e, n);
    case "square":
      return xge(t._internal_x, t._internal_y, t._internal_size, e, n);
  }
}
function pj(t) {
  return t === "atPriceTop" || t === "atPriceBottom" || t === "atPriceMiddle";
}
function Pge(t, e, n) {
  if (pj(e.position) && e.price !== undefined) {
    return e.price;
  }
  if (Rge(t)) {
    return t.value;
  }
  if (Dge(t)) {
    if (e.position === "inBar") {
      return t.close;
    }
    if (e.position === "aboveBar") {
      if (n) {
        return t.low;
      } else {
        return t.high;
      }
    }
    if (e.position === "belowBar") {
      if (n) {
        return t.high;
      } else {
        return t.low;
      }
    }
  }
}
function Lge(t, e, n, i, r, a, o, s) {
  const c = Pge(n, e, o.priceScale().options().invertScale);
  if (c === undefined) {
    return;
  }
  const d = pj(e.position);
  const u = s.timeScale();
  const h = zp(e.size) ? Math.max(e.size, 0) : 1;
  const p = uj(u.options().barSpacing) * h;
  const f = p / 2;
  t._internal_size = p;
  switch (e.position) {
    case "inBar":
    case "atPriceMiddle":
      {
        t._internal_y = X(o.priceToCoordinate(c));
        if (t._internal_text !== undefined) {
          t._internal_text._internal_y = t._internal_y + f + a + r * 0.6;
        }
        return;
      }
    case "aboveBar":
    case "atPriceTop":
      {
        const g = d ? 0 : i._internal_aboveBar;
        t._internal_y = X(o.priceToCoordinate(c)) - f - g;
        if (t._internal_text !== undefined) {
          t._internal_text._internal_y = t._internal_y - f - r * 0.6;
          i._internal_aboveBar += r * 1.2;
        }
        if (!d) {
          i._internal_aboveBar += p + a;
        }
        return;
      }
    case "belowBar":
    case "atPriceBottom":
      {
        const g = d ? 0 : i._internal_belowBar;
        t._internal_y = X(o.priceToCoordinate(c)) + f + g;
        if (t._internal_text !== undefined) {
          t._internal_text._internal_y = t._internal_y + f + a + r * 0.6;
          i._internal_belowBar += r * 1.2;
        }
        if (!d) {
          i._internal_belowBar += p + a;
        }
        return;
      }
  }
}
function Rge(t) {
  return "value" in t && typeof t.value == "number";
}
function Dge(t) {
  return "open" in t && "high" in t && "low" in t && "close" in t;
}
class Nge {
  constructor(e, n, i) {
    this._private__markers = [];
    this._private__invalidated = true;
    this._private__dataInvalidated = true;
    this._private__renderer = new Cge();
    this._private__series = e;
    this._private__chart = n;
    this._private__data = {
      _internal_items: [],
      _internal_visibleRange: null
    };
    this._private__options = i;
  }
  renderer() {
    if (!this._private__series.options().visible) {
      return null;
    }
    if (this._private__invalidated) {
      this._internal__makeValid();
    }
    const e = this._private__chart.options().layout;
    this._private__renderer._internal_setParams(e.fontSize, e.fontFamily, this._private__options.zOrder);
    this._private__renderer._internal_setData(this._private__data);
    return this._private__renderer;
  }
  _internal_setMarkers(e) {
    this._private__markers = e;
    this._internal_update("data");
  }
  _internal_update(e) {
    this._private__invalidated = true;
    if (e === "data") {
      this._private__dataInvalidated = true;
    }
  }
  _internal_updateOptions(e) {
    this._private__invalidated = true;
    this._private__options = e;
  }
  zOrder() {
    if (this._private__options.zOrder === "aboveSeries") {
      return "top";
    } else {
      return this._private__options.zOrder;
    }
  }
  _internal__makeValid() {
    const e = this._private__chart.timeScale();
    const n = this._private__markers;
    if (this._private__dataInvalidated) {
      this._private__data._internal_items = n.map(u => ({
        _internal_time: u.time,
        _internal_x: 0,
        _internal_y: 0,
        _internal_size: 0,
        _internal_shape: u.shape,
        _internal_color: u.color,
        _internal_externalId: u.id,
        _internal_internalId: u._internal_internalId,
        _internal_text: undefined
      }));
      this._private__dataInvalidated = false;
    }
    const i = this._private__chart.options().layout;
    this._private__data._internal_visibleRange = null;
    const r = e.getVisibleLogicalRange();
    if (r === null) {
      return;
    }
    const a = new fg(Math.floor(r.from), Math.ceil(r.to));
    if (this._private__series.data()[0] === null || this._private__data._internal_items.length === 0) {
      return;
    }
    let s = NaN;
    const c = hj(e.options().barSpacing);
    const d = {
      _internal_aboveBar: c,
      _internal_belowBar: c
    };
    this._private__data._internal_visibleRange = nj(this._private__data._internal_items, a, true);
    for (let u = this._private__data._internal_visibleRange.from; u < this._private__data._internal_visibleRange.to; u++) {
      const h = n[u];
      if (h.time !== s) {
        d._internal_aboveBar = c;
        d._internal_belowBar = c;
        s = h.time;
      }
      const p = this._private__data._internal_items[u];
      p._internal_x = X(e.logicalToCoordinate(h.time));
      if (h.text !== undefined && h.text.length > 0) {
        p._internal_text = {
          _internal_content: h.text,
          _internal_x: 0,
          _internal_y: 0,
          _internal_width: 0,
          _internal_height: 0
        };
      }
      const f = this._private__series.dataByIndex(h.time, 0);
      if (f !== null) {
        Lge(p, h, f, d, i.fontSize, c, this._private__series, this._private__chart);
      }
    }
    this._private__invalidated = false;
  }
}
function u7(t) {
  return {
    ...yge,
    ...t
  };
}
class Oge {
  constructor(e) {
    this._private__paneView = null;
    this._private__markers = [];
    this._private__indexedMarkers = [];
    this._private__dataChangedHandler = null;
    this._private__series = null;
    this._private__chart = null;
    this._private__autoScaleMarginsInvalidated = true;
    this._private__autoScaleMargins = null;
    this._private__markersPositions = null;
    this._private__cachedBarSpacing = null;
    this._private__recalculationRequired = true;
    this._private__options = u7(e);
  }
  attached(e) {
    this._private__recalculateMarkers();
    this._private__chart = e.chart;
    this._private__series = e.series;
    this._private__paneView = new Nge(this._private__series, X(this._private__chart), this._private__options);
    this._private__requestUpdate = e.requestUpdate;
    this._private__series.subscribeDataChanged(n => this._private__onDataChanged(n));
    this._private__recalculationRequired = true;
    this._internal_requestUpdate();
  }
  _internal_requestUpdate() {
    if (this._private__requestUpdate) {
      this._private__requestUpdate();
    }
  }
  detached() {
    if (this._private__series && this._private__dataChangedHandler) {
      this._private__series.unsubscribeDataChanged(this._private__dataChangedHandler);
    }
    this._private__chart = null;
    this._private__series = null;
    this._private__paneView = null;
    this._private__dataChangedHandler = null;
  }
  _internal_setMarkers(e) {
    this._private__recalculationRequired = true;
    this._private__markers = e;
    this._private__recalculateMarkers();
    this._private__autoScaleMarginsInvalidated = true;
    this._private__markersPositions = null;
    this._internal_requestUpdate();
  }
  _internal_markers() {
    return this._private__markers;
  }
  paneViews() {
    if (this._private__paneView) {
      return [this._private__paneView];
    } else {
      return [];
    }
  }
  updateAllViews() {
    this._private__updateAllViews();
  }
  hitTest(e, n) {
    if (this._private__paneView) {
      return this._private__paneView.renderer()?._internal_hitTest(e, n) ?? null;
    } else {
      return null;
    }
  }
  autoscaleInfo(e, n) {
    if (this._private__options.autoScale && this._private__paneView) {
      const i = this._private__getAutoScaleMargins();
      if (i) {
        return {
          priceRange: null,
          margins: i
        };
      }
    }
    return null;
  }
  _internal_applyOptions(e) {
    this._private__options = u7({
      ...this._private__options,
      ...e
    });
    if (this._internal_requestUpdate) {
      this._internal_requestUpdate();
    }
  }
  _private__getAutoScaleMargins() {
    const n = X(this._private__chart).timeScale().options().barSpacing;
    if (this._private__autoScaleMarginsInvalidated || n !== this._private__cachedBarSpacing) {
      this._private__cachedBarSpacing = n;
      if (this._private__markers.length > 0) {
        const i = hj(n);
        const r = uj(n) * 1.5 + i * 2;
        const a = this._private__getMarkerPositions();
        this._private__autoScaleMargins = {
          above: l7(r, a.aboveBar, a.inBar),
          below: l7(r, a.belowBar, a.inBar)
        };
      } else {
        this._private__autoScaleMargins = null;
      }
      this._private__autoScaleMarginsInvalidated = false;
    }
    return this._private__autoScaleMargins;
  }
  _private__getMarkerPositions() {
    if (this._private__markersPositions === null) {
      this._private__markersPositions = this._private__markers.reduce((e, n) => {
        e[n.position] ||= true;
        return e;
      }, {
        inBar: false,
        aboveBar: false,
        belowBar: false,
        atPriceTop: false,
        atPriceBottom: false,
        atPriceMiddle: false
      });
    }
    return this._private__markersPositions;
  }
  _private__recalculateMarkers() {
    if (!this._private__recalculationRequired || !this._private__chart || !this._private__series) {
      return;
    }
    const e = this._private__chart.timeScale();
    const n = this._private__series?.data();
    if (e.getVisibleLogicalRange() == null || !this._private__series || n.length === 0) {
      this._private__indexedMarkers = [];
      return;
    }
    const i = e.timeToIndex(X(n[0].time), true);
    this._private__indexedMarkers = this._private__markers.map((r, a) => {
      const o = e.timeToIndex(r.time, true);
      const s = o < i ? 1 : -1;
      const c = X(this._private__series).dataByIndex(o, s);
      const u = {
        time: e.timeToIndex(X(c).time, false),
        position: r.position,
        shape: r.shape,
        color: r.color,
        id: r.id,
        _internal_internalId: a,
        text: r.text,
        size: r.size,
        price: r.price,
        _internal_originalTime: r.time
      };
      if (r.position === "atPriceTop" || r.position === "atPriceBottom" || r.position === "atPriceMiddle") {
        if (r.price === undefined) {
          throw new Error(`Price is required for position ${r.position}`);
        }
        return {
          ...u,
          position: r.position,
          price: r.price
        };
      } else {
        return {
          ...u,
          position: r.position,
          price: r.price
        };
      }
    });
    this._private__recalculationRequired = false;
  }
  _private__updateAllViews(e) {
    if (this._private__paneView) {
      this._private__recalculateMarkers();
      this._private__paneView._internal_setMarkers(this._private__indexedMarkers);
      this._private__paneView._internal_updateOptions(this._private__options);
      this._private__paneView._internal_update(e);
    }
  }
  _private__onDataChanged(e) {
    this._private__recalculationRequired = true;
    this._internal_requestUpdate();
  }
}
class Bge extends vge {
  constructor(e, n, i) {
    super(e, n);
    if (i) {
      this.setMarkers(i);
    }
  }
  setMarkers(e) {
    this._internal__primitive._internal_setMarkers(e);
  }
  markers() {
    return this._internal__primitive._internal_markers();
  }
}
