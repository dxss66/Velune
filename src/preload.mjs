// 行情终端桥接层：只暴露图表、行情、窗口、自选、截图所需的 IPC 能力。
import { contextBridge, ipcRenderer } from "electron/renderer";
import { randomUUID } from "node:crypto";

const on = (channel, callback) => {
  const listener = (_event, payload) => callback(payload);
  ipcRenderer.on(channel, listener);
  return () => ipcRenderer.off(channel, listener);
};

// Binance 实时行情流：按订阅 ID 分发事件
const streamCallbacks = new Map();
ipcRenderer.on("binanceMarket:streamEvent", (_event, payload = {}) => {
  streamCallbacks.get(String(payload.subscriptionId || ""))?.(payload.event);
});

async function subscribeStream(params, callback) {
  if (typeof callback !== "function") throw new TypeError("market stream callback is required");
  const subscriptionId = `renderer-market-${randomUUID()}`;
  streamCallbacks.set(subscriptionId, callback);
  try {
    await ipcRenderer.invoke("binanceMarket:streamSubscribe", { ...params, subscriptionId });
    return { subscriptionId };
  } catch (error) {
    streamCallbacks.delete(subscriptionId);
    throw error;
  }
}

function unsubscribeStream(params = {}) {
  const id = String(params.subscriptionId || "");
  streamCallbacks.delete(id);
  return ipcRenderer.invoke("binanceMarket:streamUnsubscribe", { subscriptionId: id });
}

contextBridge.exposeInMainWorld("veluneDesktop", {
  // 窗口
  windowControl: action => ipcRenderer.invoke("window:control", action),
  windowResize: params => ipcRenderer.invoke("window:resize", params),
  windowResizeLive: params => ipcRenderer.send("window:resize-live", params),
  setWindowMode: (mode, options) => ipcRenderer.invoke("window:setMode", mode, options),
  getWindowState: () => ipcRenderer.invoke("window:getState"),
  revealWindowModeTransition: () => ipcRenderer.invoke("window:revealModeTransition"),
  onWindowState: callback => on("window:state", callback),

  // 系统 / 偏好
  getSystemIntegrationState: () => ipcRenderer.invoke("desktop:getSystemIntegrationState"),
  setSystemIntegration: params => ipcRenderer.invoke("desktop:setSystemIntegration", params),
  setAppTheme: params => ipcRenderer.invoke("app:setTheme", params),
  setAppLanguage: params => ipcRenderer.invoke("app:setLanguage", params),
  debugLog: params => ipcRenderer.invoke("velune:debugLog", params),

  // 公共行情：指数 / K 线 / 报价 / 品种目录
  getPublicMarketIndices: () => ipcRenderer.invoke("marketData:getPublicIndices"),
  getIndexChart: params => ipcRenderer.invoke("marketData:getIndexChart"),
  getPublicMarketCandles: params => ipcRenderer.invoke("marketData:getPublicCandles", params),
  getPublicMarketQuotes: params => ipcRenderer.invoke("marketData:getPublicQuotes", params),
  getPublicMarketInstruments: params => ipcRenderer.invoke("marketData:getPublicMarkets", params),

  // Binance 行情与实时流
  getBinancePublicMarketData: params => ipcRenderer.invoke("binanceMarket:publicGet", params),
  cancelBinancePublicMarketData: params => ipcRenderer.invoke("binanceMarket:publicCancel", params),
  subscribeBinanceMarketStreams: (params, callback) => subscribeStream(params, callback),
  unsubscribeBinanceMarketStreams: params => unsubscribeStream(params),

  // 自选与截图
  listTradingFavorites: () => ipcRenderer.invoke("velune:listTradingFavorites"),
  addTradingFavorite: params => ipcRenderer.invoke("velune:addTradingFavorite", params),
  removeTradingFavorite: params => ipcRenderer.invoke("velune:removeTradingFavorite", params),
  reorderTradingFavorites: params => ipcRenderer.invoke("velune:reorderTradingFavorites", params),
  captureTradingChart: params => ipcRenderer.invoke("trading:captureChart", params),

  // 浏览器打开外部链接
  openExternal: url => ipcRenderer.invoke("velune:openExternal", url),
});
