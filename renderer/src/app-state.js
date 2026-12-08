"use strict";
// Application state and boot sequence.
const appState = {
  activeView: "chart",
  status: "booting",
  loading: true,
  settings: {
    tab: "general",
    theme: defaultThemeName,
    language: initialLanguageCode,
    fontSize: defaultFontSize,
    systemIntegration: {
      values: { taskbar: false, startMenu: false, startup: false },
      available: { taskbar: true, startMenu: true, startup: true },
      updating: { taskbar: false, startMenu: false, startup: false },
      loading: false,
      error: null
    },
    diagnosticsExporting: false
  },
  windowMaximized: false,
  windowNativeMaximized: false,
  windowPinned: false,
  settingsOpen: false,
  leftCollapsed: false,
  rightCollapsed: true,
  configOutput: null,
  error: null
};

let bootSequence = 0;

let pendingRenderFrame = null;

let errorDismissTimer = null;
let settingsCloseTimer = null;

let renderDeadlineMs = 0;

let renderSequence = 0;

let renderBypassFlag = false;

let windowModeName = null;
let windowModeTransitionActive = false;
let revealAnimationFrame = null;
let revealFallbackTimer = null;
let legacyDismissTimer = null;
let windowModeGeneration = 0;
let windowModeRepairTimer = null;
let windowModeFailureCount = 0;
let Lp = false;
let scrollbarCacheStale = true;
let scrollableElementCache = [];
let scrollbarDomObserver = null;

let pendingChartHost = null;

const REVEAL_FALLBACK_DELAY_MS = 50;

const SYSTEM_INTEGRATION_KEYS = ["taskbar", "startMenu", "startup"];
let languageChangeSequence = 0;
bootDesktopApp();
async function bootDesktopApp() {
  const t = ++bootSequence;
  windowModeTransitionActive = await restoreWindowModeState();
  if (t === bootSequence) {
    windowModeName = "app";
    applyDesktopWindowModeClass("app");
    appState.loading = true;
    try {
      appState.status = "ready";
      appState.loading = false;
      renderAppShell();
    } catch (e) {
      console.warn("[startup] local boot warning", e instanceof Error ? e.message : String(e));
    } finally {
      if (t === bootSequence) {
        appState.loading = false;
        windowModeTransitionActive = false;
        renderAppShell();
      }
    }
  }
}
async function restoreWindowModeState() {
  if (typeof desktopBridge.getWindowState != "function") {
    return false;
  }
  try {
    let t = (await desktopBridge.getWindowState()) || null;
    if (t?.mode === "app" && isWindowUndersized(t)) {
      const e = desktopBridge.setWindowMode?.("app", {
        center: true
      });
      if (e && typeof e.then == "function") {
        t = (await e) || t;
      }
    }
    applyWindowStateSnapshot(t);
    return t?.mode === "app";
  } catch {
    return false;
  }
}
function isWindowUndersized(t) {
  const e = t?.bounds;
  const n = t?.appMinimumSize;
  if (!e || !n) {
    return false;
  }
  const i = Number(e.width);
  const r = Number(e.height);
  const a = Number(n.width);
  const o = Number(n.height);
  return Number.isFinite(i) && Number.isFinite(r) && Number.isFinite(a) && Number.isFinite(o) && (i < a || r < o);
}

function applyDesktopWindowModeClass(t) {
  document.body.classList.toggle("desktop-app-window-mode", t === "app");
}
function revealNativeWindow() {
  if (typeof desktopBridge.revealWindowModeTransition != "function") {
    return;
  }
  const t = desktopBridge.revealWindowModeTransition();
  if (t && typeof t.then == "function") {
    t.then(applyWindowStateSnapshot).catch(() => {});
  }
}
function cancelWindowTransitionTimers() {
  if (revealAnimationFrame !== null) {
    window.cancelAnimationFrame(revealAnimationFrame);
    revealAnimationFrame = null;
  }
  if (revealFallbackTimer !== null) {
    window.clearTimeout(revealFallbackTimer);
    revealFallbackTimer = null;
  }
  if (legacyDismissTimer !== null) {
    window.clearTimeout(legacyDismissTimer);
    legacyDismissTimer = null;
  }
}
function finishWindowModeTransition(t = {}) {
  cancelWindowTransitionTimers();
  document.body.classList.remove("window-mode-transition-hidden");
  if (t.revealNative) {
    revealNativeWindow();
  }
}
function requestWindowMode(t, e = {}) {
  const n = windowModeName !== t;
  applyDesktopWindowModeClass(t);
  if (!n) {
    if (t !== "app") {
      finishWindowModeTransition({
        revealNative: true
      });
    }
    return;
  }
  if (t !== "app") {
    finishWindowModeTransition({
      revealNative: true
    });
  }
  if (!e.repair) {
    windowModeFailureCount = 0;
    if (windowModeRepairTimer !== null) {
      window.clearTimeout(windowModeRepairTimer);
      windowModeRepairTimer = null;
    }
  }
  const i = true;
  const r = ++windowModeGeneration;
  windowModeName = t;
  if (typeof desktopBridge.setWindowMode != "function") {
    if (t === "app") {
      finishWindowModeTransition();
    }
    return;
  }
  const a = () => {
    if (r === windowModeGeneration && windowModeName === t) {
      windowModeName = null;
      if (windowModeRepairTimer !== null || windowModeFailureCount >= 3) {
        if (t === "app") {
          finishWindowModeTransition();
        }
        return;
      }
      windowModeFailureCount += 1;
      windowModeRepairTimer = window.setTimeout(() => {
        windowModeRepairTimer = null;
        if (r === windowModeGeneration && windowModeName === null) {
          requestWindowMode(t, {
            repair: true
          });
        }
      }, 120);
    }
  };
  let o;
  try {
    o = desktopBridge.setWindowMode(t, {
      center: i
    });
  } catch {
    a();
    return;
  }
  if (o && typeof o.then == "function") {
    o.then(s => {
      if (r === windowModeGeneration && windowModeName === t) {
        if (s?.ok === false) {
          throw new Error("Window mode transition failed");
        }
        windowModeFailureCount = 0;
        applyWindowStateSnapshot(s);
        if (s?.pendingReveal) {
          scheduleNativeRevealFallback();
        } else if (t === "app") {
          finishWindowModeTransition();
        }
      }
    }).catch(a);
  } else if (t === "app") {
    windowModeFailureCount = 0;
    finishWindowModeTransition();
  }
}
function scheduleNativeRevealFallback() {
  document.body.classList.remove("window-mode-transition-hidden");
  if (typeof desktopBridge.revealWindowModeTransition != "function") {
    finishWindowModeTransition();
    return;
  }
  revealAnimationFrame = window.requestAnimationFrame(() => {
    revealAnimationFrame = window.requestAnimationFrame(() => {
      revealAnimationFrame = null;
      revealFallbackTimer = window.setTimeout(() => {
        revealFallbackTimer = null;
        revealNativeWindow();
        finishWindowModeTransition();
      }, REVEAL_FALLBACK_DELAY_MS);
    });
  });
}

function getDefaultWatchlistNamespace() {
  return "";
}

function mountChartPage(t, e) {
  const n = appRootElement.querySelector("[data-trading-market-workspace]");
  if (!e) {
    if (n) {
      pendingChartHost = null;
      createOrReuseChartPage(n, getDefaultWatchlistNamespace(), "");
    } else {
      pendingChartHost = t;
      if (!t) {
        createOrReuseChartPage(null);
      }
    }
    return;
  }
}

function collectAppDiagnostics(t) {
  return {
    mode: t,
    activeView: appState.activeView,
    domNodes: appRootElement.getElementsByTagName("*").length
  };
}
