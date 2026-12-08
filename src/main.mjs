import { captureTradingChart } from "./trading-chart-capture.mjs";

import { clipboard, nativeImage, shell } from "electron/common";
import { app, BrowserWindow, ipcMain, Menu, net, screen, session, Tray } from "electron/main";
import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import WebSocket from "ws";
import { BinanceRequestGovernor, BINANCE_REQUEST_PRIORITIES } from "./binance-request-governor.mjs";
import {
  BinancePublicMarketService,
  DEFAULT_BINANCE_PUBLIC_MARKET_BASE_URLS,
} from "./binance-public-market-service.mjs";
import { MarketIndicesService } from "./market-indices.mjs";
import { PublicMarketDataService } from "./public-market-data.mjs";
import { BinancePublicRequestCoordinator } from "./binance-public-request-coordinator.mjs";
import { TradingMarketDataHub } from "./trading-market-data-hub.mjs";
import { TradingFavoritesStore } from "./trading-favorites-store.mjs";
import { createSystemIntegration } from "./system-integration.mjs";
import { createAppPreferences } from "./app-preferences.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const USER_DATA_DIR_NAME = ".Velune";
const VERIFY_HIDDEN = process.env.VELUNE_VERIFY_HIDDEN === "1";

function configureUserDataPath() {
  const verifyDir = String(process.env.VELUNE_VERIFY_DATA || "").trim();
  const targetDir = verifyDir
    ? path.resolve(verifyDir)
    : path.join(app.getPath("appData"), USER_DATA_DIR_NAME);
  fs.mkdirSync(targetDir, { recursive: true });
  app.setPath("userData", targetDir);
}

app.setName("Velune");
configureUserDataPath();

const APP_ID = "local.velune.desktop";
const APP_NAME = "Velune";
const APP_WINDOW_BOUNDS = Object.freeze({ width: 1280, height: 860, minWidth: 804, minHeight: 680 });
const MAXIMIZED_BOUNDS_TOLERANCE = 2;
const SHUTDOWN_STEP_TIMEOUT_MS = 8_000;
const TERMINAL_LOG_MAX_BYTES = 5 * 1024 * 1024;
const BINANCE_ENDPOINTS = Object.freeze({
  futuresStream: "wss://fstream.binance.com/stream",
  spotStream: "wss://data-stream.binance.vision/stream",
});

let mainWindow = null;
let appTray = null;
let windowIcon = null;
let appShuttingDown = false;
let appCleanupStarted = false;
let terminalLogPath = null;

let binanceRequestGovernor = null;
let binancePublicMarketService = null;
let tradingMarketDataHub = null;
let tradingFavoritesStore = null;

const binanceSubscriptions = new Map();
const binanceRequestCoordinator = new BinancePublicRequestCoordinator();

const WINDOW_ICON_PATH = resolveWindowIconPath();
const SHELL_ICON_PATH = resolveShellIconPath(WINDOW_ICON_PATH);
const systemIntegration = createSystemIntegration({
  appId: APP_ID,
  displayName: APP_NAME,
  shellIconPath: SHELL_ICON_PATH,
});
const {
  systemIntegrationState,
  setSystemIntegration,
  repairPackagedWindowsShortcuts,
} = systemIntegration;
const appPreferencesApi = createAppPreferences();
const { setAppTheme, setAppLanguage } = appPreferencesApi;

const gotSingleInstanceLock = process.env.VELUNE_VERIFY_DATA ? true : app.requestSingleInstanceLock();
if (!gotSingleInstanceLock) {
  appShuttingDown = true;
  app.quit();
} else {
  app.on("second-instance", () => restoreMainWindow());
}

function resolveWindowIconPath() {
  const candidates = [
    process.resourcesPath && path.join(process.resourcesPath, "velune-logo.ico"),
    path.resolve(__dirname, "../resources/velune-logo.ico"),
    process.resourcesPath && path.join(process.resourcesPath, "velune-runtime-icon.ico"),
    path.resolve(__dirname, "../resources/velune-runtime-icon.ico"),
  ];
  return firstExistingPath(candidates);
}

function resolveShellIconPath(fallbackIconPath = null) {
  const executableDir = currentExecutableDir();
  const candidates = [
    process.resourcesPath && path.join(process.resourcesPath, "velune-logo.ico"),
    executableDir && path.join(executableDir, "resources", "velune-logo.ico"),
    executableDir && path.join(executableDir, "velune-logo.ico"),
    path.resolve(__dirname, "../resources/velune-logo.ico"),
    fallbackIconPath && !isAsarPath(fallbackIconPath) ? fallbackIconPath : null,
    process.resourcesPath && path.join(process.resourcesPath, "velune-runtime-icon.ico"),
    executableDir && path.join(executableDir, "resources", "velune-runtime-icon.ico"),
    path.resolve(__dirname, "../resources/velune-runtime-icon.ico"),
  ].filter((candidate) => candidate && !isAsarPath(candidate) && isNativeIconFilePath(candidate));
  return firstExistingPath(candidates);
}

function currentExecutableDir() {
  const exePath = app.getPath("exe") || process.execPath;
  return exePath ? path.dirname(exePath) : "";
}

function firstExistingPath(candidates) {
  return candidates.find((candidate) => candidate && fs.existsSync(candidate)) || null;
}

function isAsarPath(candidate) {
  return /\.asar(?:[\\/]|$)/i.test(String(candidate || ""));
}

function isNativeIconFilePath(iconPath) {
  const extension = path.extname(String(iconPath || "")).toLowerCase();
  return extension === ".ico" || extension === ".png";
}

function createNativeIconFromPath(iconPath) {
  if (!iconPath) return null;
  if (!isNativeIconFilePath(iconPath)) return null;
  const icon = nativeImage.createFromPath(iconPath);
  return icon.isEmpty() ? null : icon;
}

function currentWindowIcon() {
  return windowIcon || createNativeIconFromPath(SHELL_ICON_PATH || WINDOW_ICON_PATH);
}

async function refreshWindowIcon() {
  windowIcon = createNativeIconFromPath(SHELL_ICON_PATH || WINDOW_ICON_PATH);
  if (!windowIcon) return;
  if (mainWindow && !mainWindow.isDestroyed()) mainWindow.setIcon(windowIcon);
  if (VERIFY_HIDDEN) return;
  if (appTray) updateAppTrayIcon(windowIcon);
  else createAppTray();
}

// Electron transparent windows do not receive WS_THICKFRAME, so Windows treats
// the frameless title bar as a client area. Add the style bit so snap, maximize
// on drag-to-top and restore-on-drag work with the native window manager.
const WS_THICKFRAME = 0x00040000;
const SWP_NOSIZE = 0x0001;
const SWP_NOMOVE = 0x0002;
const SWP_NOZORDER = 0x0004;
const SWP_NOACTIVATE = 0x0010;
const SWP_FRAMECHANGED = 0x0020;

function ensureNativeThickFrame(window) {
  if (process.platform !== "win32") return;
  if (!window || window.isDestroyed() || window.veluneThickFrameApplied) return;
  let handle;
  try {
    handle = window.getNativeWindowHandle();
  } catch {
    return;
  }
  if (!handle || handle.length < 4) return;
  const hwnd = handle.length >= 8 ? handle.readBigUInt64LE(0) : BigInt(handle.readUInt32LE(0));
  if (!hwnd) return;
  window.veluneThickFrameApplied = true;
  const flags = SWP_NOSIZE | SWP_NOMOVE | SWP_NOZORDER | SWP_NOACTIVATE | SWP_FRAMECHANGED;
  const script = [
    "Add-Type @'",
    "using System;",
    "using System.Runtime.InteropServices;",
    "public class VeluneWindowFrame {",
    ' [DllImport("user32.dll")] public static extern IntPtr GetWindowLongPtr(IntPtr hWnd, int nIndex);',
    ' [DllImport("user32.dll")] public static extern IntPtr SetWindowLongPtr(IntPtr hWnd, int nIndex, IntPtr dwNewLong);',
    ' [DllImport("user32.dll")] public static extern bool SetWindowPos(IntPtr hWnd, IntPtr hWndInsertAfter, int X, int Y, int cx, int cy, uint uFlags);',
    "}",
    "'@",
    `$h = [IntPtr][Int64](${hwnd.toString()})`,
    "$s = [VeluneWindowFrame]::GetWindowLongPtr($h, -16).ToInt64()",
    "if (($s -band 0x00040000) -eq 0) {",
    "  [void][VeluneWindowFrame]::SetWindowLongPtr($h, -16, [IntPtr]($s -bor 0x00040000))",
    `  [void][VeluneWindowFrame]::SetWindowPos($h, [IntPtr]::Zero, 0, 0, 0, 0, ${flags})`,
    "}",
  ].join("\n");
  try {
    const child = spawn(
      "powershell.exe",
      ["-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-WindowStyle", "Hidden", "-Command", script],
      { windowsHide: true, stdio: "ignore" },
    );
    child.on("error", () => {
      window.veluneThickFrameApplied = false;
    });
    child.unref();
  } catch {
    window.veluneThickFrameApplied = false;
  }
}

function createWindow() {
  const icon = currentWindowIcon();
  const devServerUrl = process.env.VELUNE_DESKTOP_DEV_SERVER_URL;
  const windowOptions = {
    ...APP_WINDOW_BOUNDS,
    backgroundColor: "#00000000",
    frame: false,
    transparent: true,
    thickFrame: true,
    hasShadow: false,
    roundedCorners: false,
    resizable: true,
    maximizable: true,
    show: false,
    skipTaskbar: VERIFY_HIDDEN,
    title: "",
    webPreferences: {
      preload: path.join(__dirname, "preload.mjs"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
      backgroundThrottling: false,
    },
  };
  if (icon) windowOptions.icon = icon;

  mainWindow = new BrowserWindow(windowOptions);
  mainWindow.veluneWindowMode = "app";
  mainWindow.veluneCanResize = true;
  mainWindow.veluneAppMinimumOuterSize = { width: APP_WINDOW_BOUNDS.minWidth, height: APP_WINDOW_BOUNDS.minHeight };
  if (icon) mainWindow.setIcon(icon);
  centerWindow(mainWindow);
  mainWindow.once("ready-to-show", () => {
    if (!mainWindow || mainWindow.isDestroyed()) return;
    if (VERIFY_HIDDEN) return;
    mainWindow.show();
    mainWindow.focus();
  });
  mainWindow.removeMenu();
  mainWindow.on("page-title-updated", (event) => {
    event.preventDefault();
    mainWindow?.setTitle("");
  });
  mainWindow.on("maximize", () => sendWindowState(mainWindow));
  mainWindow.on("unmaximize", () => sendWindowState(mainWindow));
  mainWindow.on("restore", () => sendWindowState(mainWindow));
  mainWindow.on("resize", () => {
    if (mainWindow?.veluneLiveResizing) return;
    rememberNormalWindowBounds(mainWindow);
    sendWindowState(mainWindow);
  });
  mainWindow.on("move", () => {
    if (mainWindow?.veluneLiveResizing) return;
    rememberNormalWindowBounds(mainWindow);
  });
  mainWindow.on("close", (event) => {
    if (appShuttingDown || appCleanupStarted) return;
    event.preventDefault();
    applyWindowControl(mainWindow, "hide");
  });
  mainWindow.webContents.once("did-finish-load", () => sendWindowState(mainWindow));
  mainWindow.webContents.on("did-fail-load", (_event, errorCode, errorDescription, validatedURL) => {
    console.error("[main-window] did-fail-load", { errorCode, errorDescription, validatedURL });
  });
  mainWindow.webContents.on("render-process-gone", (_event, details) => {
    console.error("[main-window] render-process-gone", details);
  });
  mainWindow.webContents.on("unresponsive", () => {
    console.error("[main-window] renderer became unresponsive");
  });
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//i.test(String(url || ""))) void shell.openExternal(url);
    return { action: "deny" };
  });
  mainWindow.webContents.on("will-navigate", (event, url) => {
    if (isAllowedMainWindowNavigation(url, devServerUrl)) return;
    event.preventDefault();
    if (/^https?:\/\//i.test(String(url || ""))) void shell.openExternal(url);
  });

  if (devServerUrl) {
    mainWindow.loadURL(devServerUrl);
    mainWindow.webContents.openDevTools({ mode: "detach" });
  } else {
    mainWindow.loadFile(path.join(__dirname, "../renderer/index.html"));
  }
}

function isAllowedMainWindowNavigation(url, devServerUrl = "") {
  try {
    const target = new URL(String(url || ""));
    if (devServerUrl) return target.origin === new URL(devServerUrl).origin;
    if (target.protocol !== "file:") return false;
    const rendererRoot = path.resolve(__dirname, "../renderer");
    const targetPath = path.resolve(fileURLToPath(target));
    const relativePath = path.relative(rendererRoot, targetPath);
    return relativePath === "" || (!relativePath.startsWith("..") && !path.isAbsolute(relativePath));
  } catch {
    return false;
  }
}

function restoreMainWindow() {
  if (!mainWindow || mainWindow.isDestroyed()) {
    createWindow();
    void refreshWindowIcon();
    return;
  }
  if (!mainWindow.isVisible()) mainWindow.show();
  if (mainWindow.isMinimized()) mainWindow.restore();
  mainWindow.focus();
  mainWindow.moveTop();
  sendWindowState(mainWindow);
}

function createAppTray() {
  const icon = currentWindowIcon();
  if (appTray || !icon) return;
  appTray = new Tray(icon);
  appTray.setToolTip(APP_NAME);
  appTray.setContextMenu(appTrayMenu());
  appTray.on("click", () => restoreMainWindow());
  appTray.on("double-click", () => restoreMainWindow());
}

function appTrayMenu() {
  return Menu.buildFromTemplate([
    { label: `打开${APP_NAME}客户端`, click: () => restoreMainWindow() },
    { type: "separator" },
    { label: "退出", click: () => void cleanupAndExit(0) },
  ]);
}

function updateAppTrayIcon(icon = currentWindowIcon()) {
  if (!appTray || !icon) return;
  appTray.setImage(icon);
  appTray.setToolTip(APP_NAME);
  appTray.setContextMenu(appTrayMenu());
}

function windowState(window) {
  const bounds = window && !window.isDestroyed() ? window.getBounds() : null;
  return {
    mode: "app",
    maximized: isWindowMaximizedLike(window),
    nativeMaximized: Boolean(window && !window.isDestroyed() && window.isMaximized()),
    pinned: Boolean(window && !window.isDestroyed() && window.isAlwaysOnTop()),
    bounds,
    appMinimumSize: { width: APP_WINDOW_BOUNDS.minWidth, height: APP_WINDOW_BOUNDS.minHeight },
  };
}

function sendWindowState(window) {
  if (window && !window.isDestroyed()) window.webContents.send("window:state", windowState(window));
}

function rememberNormalWindowBounds(window) {
  if (!window || window.isDestroyed() || window.isMinimized() || isWindowMaximizedLike(window)) return;
  window.veluneNormalBounds = window.getBounds();
}

function isWindowMaximizedLike(window) {
  if (!window || window.isDestroyed()) return false;
  if (window.isMaximized()) return true;
  return boundsApproximatelyEqual(window.getBounds(), windowWorkArea(window));
}

function boundsApproximatelyEqual(a, b, tolerance = MAXIMIZED_BOUNDS_TOLERANCE) {
  return Math.abs(a.x - b.x) <= tolerance
    && Math.abs(a.y - b.y) <= tolerance
    && Math.abs(a.width - b.width) <= tolerance
    && Math.abs(a.height - b.height) <= tolerance;
}

function windowWorkArea(window) {
  const bounds = window?.isDestroyed?.() ? null : window.getBounds();
  const display = bounds ? screen.getDisplayMatching(bounds) : screen.getDisplayNearestPoint(screen.getCursorScreenPoint());
  return (display || screen.getPrimaryDisplay()).workArea;
}

function centerWindow(window) {
  const area = windowWorkArea(window);
  const x = Math.round(area.x + (area.width - APP_WINDOW_BOUNDS.width) / 2);
  const y = Math.round(area.y + (area.height - APP_WINDOW_BOUNDS.height) / 2);
  window.setBounds({ x, y, width: APP_WINDOW_BOUNDS.width, height: APP_WINDOW_BOUNDS.height }, false);
}

function markWindowLiveResize(window) {
  if (!window || window.isDestroyed()) return;
  window.veluneLiveResizing = true;
  if (window.veluneCanResize === true && !window.isResizable()) window.setResizable(true);
  if (window.veluneLiveResizeTimer) clearTimeout(window.veluneLiveResizeTimer);
  window.veluneLiveResizeTimer = setTimeout(() => {
    if (!window || window.isDestroyed()) return;
    window.veluneLiveResizing = false;
    window.veluneLiveResizeTimer = null;
  }, 250);
}

function finishWindowLiveResize(window) {
  if (!window || window.isDestroyed()) return;
  if (window.veluneLiveResizeTimer) clearTimeout(window.veluneLiveResizeTimer);
  window.veluneLiveResizeTimer = null;
  window.veluneLiveResizing = false;
}

function normalizeResizePoint(value) {
  const point = value || {};
  const x = Number(point.x);
  const y = Number(point.y);
  if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
  return { x, y };
}

function applyWindowResize(window, params = {}) {
  if (!window || window.isDestroyed() || window.isMaximized() || window.veluneCanResize !== true) return { ok: false };
  const edge = typeof params.edge === "string" ? params.edge : "";
  if (!["n", "s", "e", "w", "ne", "nw", "se", "sw"].includes(edge)) return { ok: false };
  const sessionId = typeof params.sessionId === "string" ? params.sessionId : "__default";
  if (window.veluneResizeSession?.id !== sessionId || window.veluneResizeSession?.edge !== edge) {
    const startPoint = normalizeResizePoint(params.startPoint) || normalizeResizePoint(params.point) || screen.getCursorScreenPoint();
    window.veluneResizeSession = { id: sessionId, edge, startPoint, startBounds: window.getBounds() };
  }
  const session = window.veluneResizeSession;
  const currentPoint = normalizeResizePoint(params.point) || screen.getCursorScreenPoint();
  const [windowMinWidth, windowMinHeight] = window.getMinimumSize();
  const minWidth = Math.max(windowMinWidth, APP_WINDOW_BOUNDS.minWidth);
  const minHeight = Math.max(windowMinHeight, APP_WINDOW_BOUNDS.minHeight);
  const dx = currentPoint.x - session.startPoint.x;
  const dy = currentPoint.y - session.startPoint.y;
  const next = { ...session.startBounds };
  if (edge.includes("e")) next.width = Math.max(minWidth, session.startBounds.width + dx);
  if (edge.includes("s")) next.height = Math.max(minHeight, session.startBounds.height + dy);
  if (edge.includes("w")) {
    const width = Math.max(minWidth, session.startBounds.width - dx);
    next.x = session.startBounds.x + session.startBounds.width - width;
    next.width = width;
  }
  if (edge.includes("n")) {
    const height = Math.max(minHeight, session.startBounds.height - dy);
    next.y = session.startBounds.y + session.startBounds.height - height;
    next.height = height;
  }
  window.setBounds({
    x: Math.round(next.x),
    y: Math.round(next.y),
    width: Math.round(next.width),
    height: Math.round(next.height),
  });
  return { ok: true };
}

function applyWindowControl(window, action) {
  if (!window) return { ok: false };
  switch (action) {
    case "pin": {
      const pinned = !window.isAlwaysOnTop();
      window.setAlwaysOnTop(pinned, "floating");
      sendWindowState(window);
      return { ok: true, ...windowState(window) };
    }
    case "minimize":
      window.minimize();
      break;
    case "hide":
      window.hide();
      if (!appTray) createAppTray();
      break;
    case "maximize":
      rememberNormalWindowBounds(window);
      window.maximize();
      break;
    case "restore":
      if (isWindowMaximizedLike(window) || window.isMinimized()) {
        if (window.isMinimized()) window.restore();
        else if (window.isMaximized()) window.unmaximize();
        else window.setBounds(window.veluneNormalBounds || { ...APP_WINDOW_BOUNDS, x: 0, y: 0 }, true);
      } else {
        window.show();
      }
      break;
    case "close":
      return applyWindowControl(window, "hide");
    default:
      return { ok: false };
  }
  sendWindowState(window);
  return { ok: true, ...windowState(window) };
}

function applyAppWindowMode(window, options = {}) {
  if (!window || window.isDestroyed()) return { ok: false };
  window.veluneWindowMode = "app";
  window.veluneCanResize = true;
  window.setResizable(true);
  window.setMaximizable(true);
  window.setHasShadow?.(false);
  window.setMinimumSize(APP_WINDOW_BOUNDS.minWidth, APP_WINDOW_BOUNDS.minHeight);
  ensureNativeThickFrame(window);
  if (options.center) centerWindow(window);
  sendWindowState(window);
  return { ok: true, mode: "app", pendingReveal: false, ...windowState(window) };
}

ipcMain.handle("desktop:getSystemIntegrationState", async () => systemIntegrationState());
ipcMain.handle("desktop:setSystemIntegration", async (_event, params = {}) => setSystemIntegration(params));
ipcMain.handle("app:setTheme", async (_event, params = {}) => setAppTheme(params.theme));
ipcMain.handle("app:setLanguage", async (_event, params = {}) => setAppLanguage(params.language));

function assertMainWindowSender(event) {
  const webContents = mainWindow?.webContents;
  if (!webContents || webContents.isDestroyed() || event.sender !== webContents || event.senderFrame !== webContents.mainFrame) {
    throw new Error("This channel is only available to the main window.");
  }
}

ipcMain.handle("velune:debugLog", async (event, params = {}) => {
  assertMainWindowSender(event);
  appendTerminalLogLine("renderer", JSON.stringify(params));
  return { ok: true };
});

const publicMarketIndices = new MarketIndicesService({
  fetch: (url, init) => appNetworkFetch(url, init),
  binanceRequest: (params, options) => getBinancePublicMarketService().request(params, options),
});
ipcMain.handle("marketData:getPublicIndices", async (event) => {
  assertMainWindowSender(event);
  return publicMarketIndices.snapshot();
});
ipcMain.handle("marketData:getIndexChart", async (event) => {
  assertMainWindowSender(event);
  return { ok: false, code: "INDEX_CHART_UNAVAILABLE", message: "该指数暂不支持图表" };
});

const publicMarketData = new PublicMarketDataService({ fetchImpl: (url, init) => appNetworkFetch(url, init) });
ipcMain.handle("marketData:getPublicCandles", async (event, params = {}) => {
  assertMainWindowSender(event);
  return publicMarketData.getCandles(params);
});
ipcMain.handle("marketData:getPublicQuotes", async (event, params = {}) => {
  assertMainWindowSender(event);
  return publicMarketData.getQuotes(params);
});
ipcMain.handle("marketData:getPublicMarkets", async (event, params = {}) => {
  assertMainWindowSender(event);
  return publicMarketData.getMarkets(params);
});

ipcMain.handle("binanceMarket:publicGet", async (event, params = {}) => {
  assertMainWindowSender(event);
  const requestId = String(params.requestId || "").trim();
  if (!requestId) return getBinancePublicMarketService().request(params);
  const ownerId = event.sender.id;
  const operation = binanceRequestCoordinator.begin(ownerId, requestId);
  const abortOwner = () => binanceRequestCoordinator.cancelOwner(ownerId);
  event.sender.once("destroyed", abortOwner);
  try {
    return await getBinancePublicMarketService().request(params, { signal: operation.signal });
  } catch (error) {
    if (error?.name === "AbortError") return { cancelled: true };
    throw error;
  } finally {
    operation.finish();
    event.sender.removeListener("destroyed", abortOwner);
  }
});

ipcMain.handle("binanceMarket:publicCancel", async (event, params = {}) => {
  assertMainWindowSender(event);
  return { cancelled: binanceRequestCoordinator.cancel(event.sender.id, params.requestId) };
});

ipcMain.handle("binanceMarket:streamSubscribe", async (event, params = {}) => {
  assertMainWindowSender(event);
  const subscriptionId = String(params.subscriptionId || "").trim();
  if (!/^renderer-market-[a-z0-9-]{8,80}$/i.test(subscriptionId)) throw new TypeError("invalid market subscription id");
  const existing = binanceSubscriptions.get(subscriptionId);
  if (existing) {
    if (existing.ownerId !== event.sender.id) throw new TypeError("market subscription owner mismatch");
    return { subscriptionId };
  }
  const subscription = getTradingMarketDataHub().subscribe(
    { marketType: params.marketType, streams: params.streams },
    (marketEvent) => {
      if (!event.sender.isDestroyed()) event.sender.send("binanceMarket:streamEvent", { subscriptionId, event: marketEvent });
    },
    (healthEvent) => {
      if (!event.sender.isDestroyed()) event.sender.send("binanceMarket:streamEvent", { subscriptionId, event: healthEvent });
    },
  );
  const cleanup = () => {
    const current = binanceSubscriptions.get(subscriptionId);
    if (!current) return;
    binanceSubscriptions.delete(subscriptionId);
    void current.dispose();
  };
  event.sender.once("destroyed", cleanup);
  binanceSubscriptions.set(subscriptionId, {
    ownerId: event.sender.id,
    sender: event.sender,
    cleanup,
    dispose: subscription.dispose,
  });
  return { subscriptionId };
});

ipcMain.handle("binanceMarket:streamUnsubscribe", async (event, params = {}) => {
  assertMainWindowSender(event);
  const subscriptionId = String(params.subscriptionId || "").trim();
  const record = binanceSubscriptions.get(subscriptionId);
  if (!record || record.ownerId !== event.sender.id) return { removed: false };
  binanceSubscriptions.delete(subscriptionId);
  record.sender.removeListener?.("destroyed", record.cleanup);
  await record.dispose();
  return { removed: true };
});

ipcMain.handle("velune:listTradingFavorites", async () => getTradingFavoritesStore().list());
ipcMain.handle("velune:addTradingFavorite", async (_event, params = {}) => getTradingFavoritesStore().add(params));
ipcMain.handle("velune:removeTradingFavorite", async (_event, params = {}) => getTradingFavoritesStore().remove(params));
ipcMain.handle("velune:reorderTradingFavorites", async (_event, params = {}) => getTradingFavoritesStore().reorder(params));

ipcMain.handle("velune:openExternal", async (_event, url) => {
  await shell.openExternal(url);
  return { ok: true };
});

ipcMain.handle("window:control", async (event, action) => {
  const window = BrowserWindow.fromWebContents(event.sender);
  return applyWindowControl(window, action);
});
ipcMain.handle("trading:captureChart", async (event, params = {}) => {
  return captureTradingChart(BrowserWindow.fromWebContents(event.sender), params, { app, clipboard });
});
ipcMain.handle("window:resize", async (event, params) => {
  const window = BrowserWindow.fromWebContents(event.sender);
  const result = applyWindowResize(window, params);
  finishWindowLiveResize(window);
  if (window && !window.isDestroyed() && result?.ok && !window.webContents.isDestroyed()) window.webContents.invalidate();
  sendWindowState(window);
  return result;
});
ipcMain.on("window:resize-live", (event, params) => {
  const window = BrowserWindow.fromWebContents(event.sender);
  markWindowLiveResize(window);
  applyWindowResize(window, params);
});
ipcMain.on("window:control", (event, action) => {
  applyWindowControl(BrowserWindow.fromWebContents(event.sender), action);
});
ipcMain.handle("window:setMode", async (event, mode) => {
  const window = BrowserWindow.fromWebContents(event.sender);
  if (mode !== "app") return { ok: true, mode: "app", ...windowState(window) };
  return applyAppWindowMode(window, { center: true });
});
ipcMain.handle("window:getState", async (event) => windowState(BrowserWindow.fromWebContents(event.sender)));
ipcMain.handle("window:revealModeTransition", async () => true);

function getTradingFavoritesStore() {
  if (!tradingFavoritesStore) {
    tradingFavoritesStore = new TradingFavoritesStore({
      filePath: path.join(app.getPath("userData"), "trading-favorites.json"),
    });
  }
  return tradingFavoritesStore;
}

function appendTerminalLogLine(stream, line) {
  try {
    if (!terminalLogPath) {
      const dir = path.join(app.getPath("userData"), "logs");
      fs.mkdirSync(dir, { recursive: true });
      terminalLogPath = path.join(dir, "market-terminal.log");
    }
    try {
      if (fs.statSync(terminalLogPath).size > TERMINAL_LOG_MAX_BYTES) {
        fs.rmSync(`${terminalLogPath}.1`, { force: true });
        fs.renameSync(terminalLogPath, `${terminalLogPath}.1`);
      }
    } catch {}
    fs.appendFileSync(terminalLogPath, `${new Date().toISOString()} [${stream}] ${line}\n`);
  } catch {}
}

function getBinanceRequestGovernor() {
  if (!binanceRequestGovernor) {
    binanceRequestGovernor = new BinanceRequestGovernor({
      statePath: path.join(app.getPath("userData"), "binance-request-governor.json"),
      maxConcurrency: 6,
      onDiagnostic: (diagnostic) => {
        if (!["local_budget", "direct_binance"].includes(diagnostic?.origin)) return;
        console.warn("[binance-rate-limit]", diagnostic);
      },
    });
  }
  return binanceRequestGovernor;
}

function getBinancePublicMarketService() {
  if (!binancePublicMarketService) {
    binancePublicMarketService = new BinancePublicMarketService({
      fetch: (url, init) => {
        const requestUrl = new URL(String(url));
        const pathname = requestUrl.pathname;
        const chartRequest = /\/(?:fapi\/v\d+|api\/v3)\/(?:klines|aggTrades)$/.test(pathname);
        const metadataRequest = pathname.endsWith("/exchangeInfo")
          || (pathname.endsWith("/ticker/24hr") && !requestUrl.searchParams.has("symbol"));
        return getBinanceRequestGovernor().fetch(appNetworkFetch, url, init, {
          source: metadataRequest ? "metadata" : chartRequest ? "chart" : "market",
          priority: metadataRequest
            ? BINANCE_REQUEST_PRIORITIES.metadata
            : chartRequest
              ? BINANCE_REQUEST_PRIORITIES.chart
              : BINANCE_REQUEST_PRIORITIES.market,
          timeoutMs: metadataRequest ? 50_000 : chartRequest ? 50_000 : 30_000,
        });
      },
      timeoutMs: 0,
      baseUrls: DEFAULT_BINANCE_PUBLIC_MARKET_BASE_URLS,
    });
  }
  return binancePublicMarketService;
}

function getTradingMarketDataHub() {
  if (!tradingMarketDataHub) {
    tradingMarketDataHub = new TradingMarketDataHub({
      endpointProvider: ({ marketType }) => ({
        url: marketType === "futures" ? BINANCE_ENDPOINTS.futuresStream : BINANCE_ENDPOINTS.spotStream,
        marketType,
      }),
      WebSocketImpl: WebSocket,
    });
  }
  return tradingMarketDataHub;
}

function appNetworkFetch(url, options = {}) {
  return nativeAppNetworkFetch(url, options);
}

let developmentDirectSessionReady;
async function nativeAppNetworkFetch(url, options = {}) {
  if (developmentDirectNetwork()) {
    developmentDirectSessionReady ||= (async () => {
      const directSession = session.fromPartition("velune-development-direct-network", { cache: false });
      await directSession.setProxy({ mode: "direct" });
      return directSession;
    })();
    return (await developmentDirectSessionReady).fetch(url, options);
  }
  if (typeof net?.fetch === "function") return net.fetch(url, options);
  return fetch(url, options);
}

function developmentDirectNetwork(env = process.env) {
  return Boolean(env.VELUNE_DESKTOP_DEV_SERVER_URL) && env.VELUNE_DEV_NETWORK_MODE === "direct";
}

async function withShutdownTimeout(label, promise) {
  let timer = null;
  try {
    await Promise.race([
      promise,
      new Promise((resolve) => {
        timer = setTimeout(() => {
          console.warn(`[shutdown] timed out while stopping ${label}`);
          resolve();
        }, SHUTDOWN_STEP_TIMEOUT_MS);
        timer.unref?.();
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

async function cleanupAndExit(exitCode = 0) {
  if (appCleanupStarted) return;
  appCleanupStarted = true;
  appShuttingDown = true;
  if (appTray) {
    appTray.destroy();
    appTray = null;
  }
  for (const record of binanceSubscriptions.values()) {
    record.sender?.removeListener?.("destroyed", record.cleanup);
    try { await record.dispose?.(); } catch {}
  }
  binanceSubscriptions.clear();
  if (tradingMarketDataHub) {
    try {
      await withShutdownTimeout("market data hub", tradingMarketDataHub.close());
    } catch (error) {
      console.warn("[market-data] failed to stop", error?.message || error);
    } finally {
      tradingMarketDataHub = null;
    }
  }
  app.exit(exitCode);
}

app.whenReady().then(async () => {
  if (!gotSingleInstanceLock) return;
  createWindow();
  if (!VERIFY_HIDDEN) createAppTray();
  void repairPackagedWindowsShortcuts();
  void refreshWindowIcon();
  app.on("activate", () => {
    if (!mainWindow || mainWindow.isDestroyed()) {
      createWindow();
      void refreshWindowIcon();
    }
  });
});

app.on("window-all-closed", () => {
  if (appShuttingDown || appCleanupStarted) return;
  if (process.platform !== "darwin") app.quit();
});

app.on("before-quit", (event) => {
  if (appCleanupStarted) {
    event.preventDefault();
    return;
  }
  event.preventDefault();
  void cleanupAndExit(0);
});
