"use strict";
// Desktop shell: titlebar, window controls and settings dialog.
function renderAppShell() {
  if (pendingRenderFrame !== null) {
    window.cancelAnimationFrame(pendingRenderFrame);
    pendingRenderFrame = null;
  }
  renderBypassFlag = false;
  const t = readPerformanceTimestamp();
  renderSequence += 1;
  markRenderDeadline();
  const D = `
      <main class="chart-panel trading-workspace-panel" aria-label="行情工作区">
        ${renderMarketWorkspace()}
      </main>
    `;
  const U = "desktop-shell trading-terminal-shell";
  const F = "desktop-body right-panel-collapsed trading-terminal-layout";
  const N = "";
  appRootElement.innerHTML = `
    <div class="${U}">
      ${renderAppTitlebar()}
      <div class="${F}"${N}>
        ${D}
      </div>
    </div>
    <div hidden>${renderSettingsFooterEntry()}</div>
    ${appState.settingsOpen ? renderAppSettingsDialog() : ""}
    ${appState.error ? `<div class="toast">${escapeHtml(appState.error)}</div>` : ""}
  `;
  translateDomTree(appRootElement, appState.settings.language);
  bindPanelResizeObservers(appRootElement);
  mountChartPage(null, null);
  bindAppSettingsDialogEvents();
  setupResizeAndScrollbarPassthrough();
  requestWindowMode("app");
  if (t) {
    logPerformanceSample("renderer-render", t, () => collectAppDiagnostics("app"));
  }
}
function scheduleAppShellRender(t = {}) {
  if (pendingRenderFrame === null) {
    pendingRenderFrame = window.requestAnimationFrame(() => {
      pendingRenderFrame = null;
      if (!deferRenderWhileLocked(() => scheduleAppShellRender(t))) {
        renderAppShell();
      }
    });
  }
}

function showAppShellError(t, e = 3000) {
  if (errorDismissTimer !== null) {
    window.clearTimeout(errorDismissTimer);
    errorDismissTimer = null;
  }
  appState.error = t;
  renderAppShell();
  errorDismissTimer = window.setTimeout(() => {
    errorDismissTimer = null;
    if (appState.error === t) {
      appState.error = null;
      renderAppShell();
    }
  }, e);
}

function openAppSettingsDialog(t = "general") {
  appState.settingsOpen = true;
  appState.settings.tab = "general";
  renderAppShell();
  reloadSystemIntegrationState();
}

function clearPendingSettingsTimer() {
  if (settingsCloseTimer !== null) {
    window.clearTimeout(settingsCloseTimer);
    settingsCloseTimer = null;
  }
}

const SHELL_FONT_SCALE_FACTORS = {
  small: 0.9,
  default: 1,
  medium: 1.1,
  large: 1.2
};
let activeShellThemeName = defaultThemeName;
function getAppShellDisplayState() {
  return {
    "app.theme": activeShellThemeName,
    "app.language": appState.settings.language === "zh-TW" ? "zh-Hant" : appState.settings.language === "en" ? "en" : "zh-CN",
    "app.fontScale": SHELL_FONT_SCALE_FACTORS[appState.settings.fontSize]
  };
}

function applyAppShellTheme(t) {
  activeShellThemeName = t;
  appState.settings.theme = t;
  applyColorTheme(t, true);
  setDocumentTheme(t);
  renderAppShell();
}
function applyAppShellLanguage(t) {
  languageChangeSequence += 1;
  appState.settings.language = t;
  applyLanguage(t, {
    persist: true,
    root: document.body
  });
  desktopBridge.setAppLanguage?.({
    language: t
  }).catch(() => {});
  renderAppShell();
}
function applyAppShellFontSize(t) {
  appState.settings.fontSize = t;
  applyFontScale(t, true);
  renderAppShell();
}
function applySystemIntegrationSnapshot(t) {
  if (t) {
    for (const e of SYSTEM_INTEGRATION_KEYS) {
      const n = firstBooleanOrNull(t[e]);
      if (n !== null) {
        appState.settings.systemIntegration.values[e] = n;
      }
      const i = firstBooleanOrNull(t.available?.[e]);
      if (i !== null) {
        appState.settings.systemIntegration.available[e] = i;
      }
    }
    appState.settings.systemIntegration.error = null;
  }
}
async function reloadSystemIntegrationState(t = {}) {
  if (desktopBridge.getSystemIntegrationState) {
    appState.settings.systemIntegration.loading = true;
    appState.settings.systemIntegration.error = null;
    if (t.renderAfter !== false) {
      renderAppShell();
    }
    try {
      const e = await desktopBridge.getSystemIntegrationState();
      applySystemIntegrationSnapshot(e);
    } catch (e) {
      appState.settings.systemIntegration.error = formatErrorForDisplay(e);
    } finally {
      appState.settings.systemIntegration.loading = false;
      if (t.renderAfter !== false) {
        renderAppShell();
      }
    }
  }
}
function getSystemIntegrationRowLabel(t) {
  if (t === "taskbar") {
    return "固定在桌面任务栏";
  } else if (t === "startMenu") {
    return "固定在开始菜单";
  } else {
    return "开机启动";
  }
}
function formatSystemIntegrationError(t) {
  const e = formatErrorForDisplay(t).replace(/\s+/g, " ").trim();
  if (e) {
    if (e.length > 72) {
      return `${e.slice(0, 72)}...`;
    } else {
      return e;
    }
  } else {
    return "设置失败";
  }
}
async function toggleSystemIntegrationEntry(t) {
  if (!desktopBridge.setSystemIntegration) {
    showAppShellError("当前版本暂不支持系统设置", 4000);
    renderAppShell();
    return;
  }
  const e = appState.settings.systemIntegration.values[t];
  const n = !e;
  appState.settings.systemIntegration.values[t] = n;
  appState.settings.systemIntegration.updating[t] = true;
  appState.settings.systemIntegration.error = null;
  renderAppShell();
  try {
    const i = await desktopBridge.setSystemIntegration({
      key: t,
      enabled: n
    });
    applySystemIntegrationSnapshot(i);
  } catch (i) {
    const r = formatSystemIntegrationError(i);
    appState.settings.systemIntegration.values[t] = e;
    appState.settings.systemIntegration.error = r;
    showAppShellError(`${getSystemIntegrationRowLabel(t)}设置失败：${r}`, 5000);
  } finally {
    appState.settings.systemIntegration.updating[t] = false;
    renderAppShell();
  }
}

function isWindowResizeSuppressed() {
  return false;
}
function renderTitlebarSideSlot() {
  return "";
}
function renderAppTitlebar() {
  const t = appState.windowMaximized;
  const i = true;
  const r = true;
  return `
    <header class="app-titlebar" aria-label="应用标题栏">
      <div class="titlebar-sidebar-controls">

        ${renderTitlebarSideSlot()}
      </div>
      ${i ? `<div class="titlebar-drawing-controls">${renderPanelToggleButton("titlebar")}</div>` : ""}
      <div class="titlebar-drag-region">
        <div class="titlebar-market-favorites-host" data-titlebar-market-favorites-host${r ? "" : " hidden"}></div>
      </div>
      <div class="window-controls" aria-label="窗口控制">
        <button type="button" class="window-control" data-window-action="minimize" title="最小化" aria-label="最小化">
          <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8h10"/></svg>
        </button>
        <button type="button" class="window-control ${t ? "maximized" : ""}" data-window-action="${t ? "restore" : "maximize"}" title="${t ? "还原" : "最大化"}" aria-label="${t ? "还原窗口" : "最大化"}">
          ${renderMaximizeRestoreIcon(t)}
        </button>
        <button type="button" class="window-control close" data-window-action="close" title="关闭到后台" aria-label="关闭到后台">
          <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8"/></svg>
        </button>
      </div>
    </header>
  `;
}
function renderPanelToggleButton(t = "body") {
  const e = appState.leftCollapsed;
  const n = e ? "展开左侧栏" : "收起左侧栏";
  return `
    <button
      type="button"
      class="small-icon-button panel-toggle left-panel-toggle${t === "titlebar" ? " titlebar-left-panel-toggle" : ""} ${e ? "collapsed" : ""}"
      data-action="toggle-left-panel"
      aria-label="${n}"
      title="${n}"
      aria-expanded="${e ? "false" : "true"}"
    >
      ${renderPanelToggleIcon("left")}
    </button>
  `;
}
function renderPanelToggleIcon(t) {
  return `
    <svg class="panel-layout-icon panel-layout-icon-${t}" viewBox="0 0 24 16" preserveAspectRatio="none" aria-hidden="true">
      <rect x="3" y="2" width="18" height="12" rx="2"></rect>
      <path d="M${t === "left" ? 9 : 15} 2v12"></path>
    </svg>
  `;
}
function renderMaximizeRestoreIcon(t) {
  if (t) {
    return "<svg viewBox=\"0 0 16 16\" aria-hidden=\"true\"><path d=\"M6 5V4.5A1.5 1.5 0 0 1 7.5 3h4A1.5 1.5 0 0 1 13 4.5v4A1.5 1.5 0 0 1 11.5 10H11\"/><rect x=\"3.5\" y=\"6.5\" width=\"6\" height=\"6\" rx=\"1\"/></svg>";
  } else {
    return "<svg viewBox=\"0 0 16 16\" aria-hidden=\"true\"><rect x=\"4\" y=\"4\" width=\"8\" height=\"8\" rx=\"1\"/></svg>";
  }
}
function renderResizeHandleLayer() {
  return `
    <div class="window-resize-handles" aria-hidden="true">
      ${["n", "s", "e", "w", "nw", "ne", "sw", "se"].map(e => `<div class="window-resize-handle ${e}" data-window-resize-edge="${e}"></div>`).join("")}
    </div>
  `;
}

function renderSettingsGearIcon() {
  return `<svg class="sidepane-list-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.09a2 2 0 0 1 1 1.74v.5a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.38a2 2 0 0 0-.73-2.73l-.15-.09a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2Z" /><circle cx="12" cy="12" r="3" /></svg>`;
}
function renderSettingsFooterEntry() {
  return `
    <footer class="sidepane-list-footer">
      <button
        type="button"
        class="sidepane-list-settings-button sidepane-list-footer-button ${appState.settingsOpen ? "active" : ""}"
        data-action="open-settings"
        title="设置"
        aria-label="设置"
        aria-haspopup="dialog"
        aria-expanded="${appState.settingsOpen ? "true" : "false"}"
      >
        ${renderSettingsGearIcon("settings")}
        <span>设置</span>
      </button>

    </footer>
  `;
}

function renderAppSettingsDialog() {
  return `
    <div class="modal-backdrop settings-backdrop" data-action="close-settings"></div>
    <dialog class="settings-dialog" open>
      <form id="settingsForm" class="settings-panel-form">
        <aside class="settings-side">
          <h2>设置</h2>
          <nav class="settings-nav" aria-label="设置分类">

            <button type="button" class="settings-nav-item active" data-settings-tab="general">
              <img class="settings-nav-icon" src="${escapeHtmlAttribute(SETTINGS_GEAR_ICON_URL)}" alt="" />
              <span>通用设置</span>
            </button>

          </nav>
          <div class="settings-side-actions">

          </div>
        </aside>
        <section class="settings-main">
          <button type="button" class="settings-close-button" data-action="close-settings" aria-label="关闭">
            <img src="${escapeHtmlAttribute(SETTINGS_CLOSE_ICON_URL)}" alt="" />
          </button>
          <h3>通用设置</h3>
          <div class="settings-general-list">

                  ${renderLanguageSettingRow()}
                  ${renderSystemIntegrationSwitch("固定在桌面任务栏", "taskbar")}
                  ${renderSystemIntegrationSwitch("固定在开始菜单", "startMenu")}
                  ${renderSystemIntegrationSwitch("开机启动", "startup")}
                   ${renderThemeSettingRow()}
                   ${renderFontSizeSettingRow()}
                   ${renderSettingsExtraSlot()}
                </div>

        </section>
      </form>
    </dialog>
  `;
}
function renderSettingsExtraSlot() {
  return "";
}
function renderLanguageSettingRow() {
  const t = appState.settings.language;
  return `
    <div class="settings-language-row">
      <span>语言</span>
      ${renderVeluneSelect({
    id: "settings-language",
    value: t,
    ariaLabel: "选择界面语言",
    className: "settings-language-select",
    inputAttributes: {
      "data-settings-language": true
    },
    options: getLanguageOptions(),
    translateLabels: false
  })}
    </div>
  `;
}
function renderThemeSettingRow() {
  const t = appState.settings.theme;
  return `
    <div class="settings-theme-row">
      <span>主题外观</span>
      <div class="settings-theme-options" role="radiogroup" aria-label="主题外观">
        <button
          type="button"
          class="settings-theme-option ${t === "light" ? "active" : ""}"
          data-settings-theme="light"
          role="radio"
          aria-checked="${t === "light" ? "true" : "false"}"
        >
          <svg class="settings-theme-icon settings-theme-icon-sun" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
            <circle cx="12" cy="12" r="4" />
            <path d="M12 2v2M12 20v2M4.93 4.93l1.42 1.42M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.42-1.42M17.66 6.34l1.41-1.41" />
          </svg>
          <span>白天模式</span>
        </button>
        <button
          type="button"
          class="settings-theme-option ${t === "dark" ? "active" : ""}"
          data-settings-theme="dark"
          role="radio"
          aria-checked="${t === "dark" ? "true" : "false"}"
        >
          <svg class="settings-theme-icon settings-theme-icon-moon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
            <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79Z" />
          </svg>
          <span>夜间模式</span>
        </button>
      </div>
    </div>
  `;
}
function renderFontSizeSettingRow() {
  const t = appState.settings.fontSize;
  return `
    <div class="settings-font-size-row">
      <span>字体大小</span>
      <div class="settings-font-size-options" role="radiogroup" aria-label="字体大小">
        ${FONT_SIZE_OPTIONS.map(({
    value: e,
    label: n,
    ariaLabel: i
  }) => `
          <button
            type="button"
            class="settings-font-size-option ${t === e ? "active" : ""}"
            data-settings-font-size="${escapeHtmlAttribute(e)}"
            role="radio"
            aria-checked="${t === e ? "true" : "false"}"
            aria-label="${escapeHtmlAttribute(i)}"
          >
            <span class="settings-font-size-node" aria-hidden="true"></span>
            <span class="settings-font-size-label${n ? "" : " empty"}" aria-hidden="true">${n ? escapeHtml(n) : "&nbsp;"}</span>
          </button>
        `).join("")}
      </div>
    </div>
  `;
}
function renderSystemIntegrationSwitch(t, e) {
  const n = appState.settings.systemIntegration.values[e];
  const i = appState.settings.systemIntegration.available[e];
  const r = appState.settings.systemIntegration.updating[e];
  const a = appState.settings.systemIntegration.loading || r || !i;
  return `
    <div class="settings-switch-row ${a ? "disabled" : ""}" data-settings-integration-row="${escapeHtmlAttribute(e)}">
      <span>${escapeHtml(t)}</span>
      <button
        type="button"
        class="settings-switch ${n ? "active" : ""}"
        data-settings-integration="${escapeHtmlAttribute(e)}"
        role="switch"
        aria-checked="${n ? "true" : "false"}"
        aria-label="${escapeHtmlAttribute(t)}"
        ${a ? "disabled" : ""}
      ></button>
    </div>
  `;
}

function bindAppSettingsDialogEvents() {
  bindWindowControlButtons();
  const t = appRootElement.querySelector(".settings-dialog");
  if (t) {
    bindVeluneSelectBehavior(t);
  }
  appRootElement.querySelectorAll("[data-action=\"open-settings\"]").forEach(a => {
    a.addEventListener("click", () => {
      openAppSettingsDialog();
    });
  });
  appRootElement.querySelectorAll("[data-action=\"close-settings\"]").forEach(a => {
    a.addEventListener("click", () => {
      clearPendingSettingsTimer();
      appState.settingsOpen = false;
      appState.settings.tab = "general";
      appState.configOutput = null;
      renderAppShell();
    });
  });
  appRootElement.querySelectorAll("[data-settings-theme]").forEach(a => {
    a.addEventListener("click", () => {
      const o = a.dataset.settingsTheme;
      if (o === "light" || o === "dark") {
        applyAppShellTheme(o);
      }
    });
  });
  appRootElement.querySelector("[data-settings-language]")?.addEventListener("change", a => {
    const o = a.currentTarget.value;
    if (isSupportedLanguage(o)) {
      applyAppShellLanguage(o);
    }
  });
  appRootElement.querySelectorAll("[data-settings-font-size]").forEach(a => {
    a.addEventListener("click", () => {
      const o = a.dataset.settingsFontSize;
      if (isSupportedFontSize(o)) {
        applyAppShellFontSize(o);
      }
    });
  });
  appRootElement.querySelectorAll("[data-settings-integration]").forEach(a => {
    a.addEventListener("click", () => {
      const o = a.dataset.settingsIntegration;
      if (isSystemIntegrationKey(o)) {
        toggleSystemIntegrationEntry(o);
      }
    });
  });
  appRootElement.querySelectorAll("[data-settings-integration-row]").forEach(a => {
    a.addEventListener("click", o => {
      if (o.target?.closest("button") || a.classList.contains("disabled")) {
        return;
      }
      const s = a.dataset.settingsIntegrationRow;
      if (isSystemIntegrationKey(s)) {
        toggleSystemIntegrationEntry(s);
      }
    });
  });
  appRootElement.querySelector("#settingsForm")?.addEventListener("submit", a => {
    a.preventDefault();
    appState.settingsOpen = false;
    appState.configOutput = null;
    renderAppShell();
  });
}

function applyWindowStateSnapshot(t) {
  if (t) {
    if (t.mode && windowModeName && t.mode !== windowModeName) {
      windowModeName = t.mode;
      applyDesktopWindowModeClass(t.mode);
      if (!Lp) {
        scheduleAppShellRender({
          preserveInputFocus: true
        });
      }
    }
    appState.windowMaximized = !!t.maximized;
    appState.windowNativeMaximized = !!(t.nativeMaximized ?? t.maximized);
    appState.windowPinned = !!t.pinned;
    document.documentElement.classList.toggle("window-maximized", appState.windowMaximized);
    document.documentElement.classList.toggle("window-native-maximized", appState.windowNativeMaximized);
    syncPinAndMaximizeButtons();
    if (!Lp) {
      renderWindowResizeHandles();
    }
  }
}
function syncPinAndMaximizeButtons() {
  const t = appRootElement.querySelector("[data-window-action=\"pin\"]");
  const e = appRootElement.querySelector("[data-window-action=\"maximize\"], [data-window-action=\"restore\"]");
  const n = appState.windowPinned;
  t?.classList.toggle("active", n);
  t?.setAttribute("title", n ? "取消固定" : "固定");
  t?.setAttribute("aria-label", n ? "取消固定" : "固定");
  if (!e) {
    return;
  }
  const i = appState.windowMaximized;
  e.classList.toggle("maximized", i);
  e.innerHTML = renderMaximizeRestoreIcon(i);
  e.dataset.windowAction = i ? "restore" : "maximize";
  e.setAttribute("title", i ? "还原" : "最大化");
  e.setAttribute("aria-label", i ? "还原窗口" : "最大化");
}
function hideWindowToTray() {
  if (!invokeWindowControlAction("hide")) {
    window.close();
  }
}
function invokeWindowControlAction(t) {
  if (typeof desktopBridge.windowControl != "function") {
    return false;
  }
  const e = desktopBridge.windowControl(t);
  if (e && typeof e.then == "function") {
    e.then(applyWindowStateSnapshot).catch(() => {});
  }
  return true;
}
function bindWindowControlButtons() {
  bindTitlebarDragInteractions();
  appRootElement.querySelectorAll("[data-window-action]").forEach(t => {
    t.addEventListener("click", e => {
      e.preventDefault();
      e.stopPropagation();
      const n = t.dataset.windowAction;
      if (n === "close") {
        hideWindowToTray();
        return;
      }
      if (n === "pin" || n === "minimize" || n === "maximize" || n === "restore" || n === "hide") {
        invokeWindowControlAction(n);
      }
    });
  });
  appRootElement.querySelector("#autoTaskForm")?.addEventListener("submit", t => {
    t.preventDefault();
    lVe();
  });
}
function bindTitlebarDragInteractions() {
  const t = appRootElement.querySelector(".app-titlebar");
  if (t) {
    t.addEventListener("dblclick", e => {
      const n = e.target instanceof Element ? e.target : null;
      if (isTitlebarDragRegion(n)) {
        e.preventDefault();
        e.stopPropagation();
        toggleMaximizeRestoreState();
      }
    });
    t.addEventListener("pointerdown", e => {
      const n = e.target instanceof Element ? e.target : null;
      if (e.button !== 0 || !isTitlebarDragRegion(n) || (e.preventDefault(), e.stopPropagation(), e.detail >= 2) || typeof desktopBridge.windowMove != "function") {
        return;
      }
      const i = e.pointerId;
      t.setPointerCapture(i);
      const r = {
        x: e.screenX,
        y: e.screenY
      };
      const a = {
        x: window.screenX,
        y: window.screenY,
        width: window.outerWidth,
        height: window.outerHeight
      };
      let o = r;
      let s = null;
      const c = p => ({
        point: p,
        startPoint: r,
        startBounds: a
      });
      const d = () => {
        s = null;
        if (typeof desktopBridge.windowMoveLive == "function") {
          desktopBridge.windowMoveLive(c(o));
          return;
        }
        const p = desktopBridge.windowMove?.(c(o));
        if (p && typeof p.then == "function") {
          p.catch(() => {});
        }
      };
      const u = p => {
        o = {
          x: p.screenX,
          y: p.screenY
        };
        if (s === null) {
          s = window.requestAnimationFrame(d);
        }
      };
      const h = () => {
        t.removeEventListener("pointermove", u);
        t.removeEventListener("pointerup", h);
        t.removeEventListener("pointercancel", h);
        if (s !== null) {
          window.cancelAnimationFrame(s);
          s = null;
          d();
        }
        const p = desktopBridge.windowMove?.(c(o));
        if (p && typeof p.then == "function") {
          p.catch(() => {});
        }
        if (t.hasPointerCapture(i)) {
          t.releasePointerCapture(i);
        }
      };
      t.addEventListener("pointermove", u);
      t.addEventListener("pointerup", h);
      t.addEventListener("pointercancel", h);
    });
  }
}
function isTitlebarDragRegion(t) {
  return false;
}

function toggleMaximizeRestoreState() {
  if (typeof desktopBridge.windowControl != "function") {
    return;
  }
  const t = appState.windowMaximized ? "restore" : "maximize";
  const e = desktopBridge.windowControl(t);
  if (e && typeof e.then == "function") {
    e.then(applyWindowStateSnapshot).catch(() => {});
  }
}

function setupResizeAndScrollbarPassthrough() {
  setupScrollbarPassthroughObserver();
  if (!Lp) {
    renderWindowResizeHandles();
  }
}
function isScrollableOverflowMode(t) {
  return t === "auto" || t === "scroll" || t === "overlay";
}
function collectScrollableElements() {
  if (scrollbarCacheStale) {
    scrollbarCacheStale = false;
    scrollableElementCache = [];
    appRootElement.querySelectorAll("*").forEach(t => {
      const e = getComputedStyle(t);
      if (e.getPropertyValue("scrollbar-width").trim() === "none") {
        return;
      }
      const n = isScrollableOverflowMode(e.overflowX);
      const i = isScrollableOverflowMode(e.overflowY);
      if (!!n || !!i) {
        scrollableElementCache.push({
          element: t,
          horizontal: n,
          vertical: i,
          direction: e.direction === "rtl" ? "rtl" : "ltr"
        });
      }
    });
  }
  return scrollableElementCache;
}
function readScrollbarSizeSetting() {
  return Number.parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--scrollbar-size")) || 0;
}
function isPointerNearRightScrollbar(t, e) {
  if (t < window.innerWidth - WINDOW_RESIZE_EDGE_PX) {
    return false;
  }
  const n = readScrollbarSizeSetting();
  return collectScrollableElements().some(i => {
    const r = i.element;
    if (!i.vertical || !r.isConnected || r.scrollHeight <= r.clientHeight + 1) {
      return false;
    }
    const a = r.getBoundingClientRect();
    if (a.width <= 0 || a.height <= 0 || e < a.top || e > a.bottom) {
      return false;
    }
    const o = Math.max(1, n, r.offsetWidth - r.clientWidth);
    const s = i.direction === "rtl" ? a.left : a.right - o;
    const c = i.direction === "rtl" ? a.left + o : a.right;
    return t >= s && t <= c + 1;
  });
}
function isPointerNearBottomScrollbar(t, e) {
  if (e < window.innerHeight - WINDOW_RESIZE_EDGE_PX) {
    return false;
  }
  const n = readScrollbarSizeSetting();
  return collectScrollableElements().some(i => {
    const r = i.element;
    if (!i.horizontal || !r.isConnected || r.scrollWidth <= r.clientWidth + 1) {
      return false;
    }
    const a = r.getBoundingClientRect();
    if (a.width <= 0 || a.height <= 0 || t < a.left || t > a.right) {
      return false;
    }
    const o = Math.max(1, n, r.offsetHeight - r.clientHeight);
    return e >= a.bottom - o && e <= a.bottom + 1;
  });
}
function updateScrollbarInteractionFlags(t, e) {
  const n = isPointerNearRightScrollbar(t, e);
  const i = isPointerNearBottomScrollbar(t, e);
  resizeRootElement.classList.toggle("right-scrollbar-interaction", n);
  resizeRootElement.classList.toggle("bottom-scrollbar-interaction", i);
  return {
    right: n,
    bottom: i
  };
}
function shouldShrinkResizeForScrollbar(t, e, n) {
  const i = updateScrollbarInteractionFlags(e, n);
  const r = t === "e" || t === "ne" || t === "se";
  const a = t === "s" || t === "sw" || t === "se";
  return r && i.right || a && i.bottom;
}
function setupScrollbarPassthroughObserver() {
  scrollbarCacheStale = true;
  if (!scrollbarDomObserver) {
    scrollbarDomObserver = new MutationObserver(() => {
      scrollbarCacheStale = true;
    });
    scrollbarDomObserver.observe(appRootElement, {
      attributes: true,
      attributeFilter: ["class", "hidden", "style"],
      childList: true,
      subtree: true
    });
  }
  if (resizeRootElement.dataset.scrollbarPassthroughBound === "1") {
    return;
  }
  resizeRootElement.dataset.scrollbarPassthroughBound = "1";
  const t = () => resizeRootElement.classList.remove("right-scrollbar-interaction", "bottom-scrollbar-interaction");
  window.addEventListener("pointermove", e => {
    if (!Lp) {
      updateScrollbarInteractionFlags(e.clientX, e.clientY);
    }
  }, true);
  window.addEventListener("blur", t);
}
function detectWindowResizeEdge(t, e) {
  if (t < 0 || e < 0 || t > window.innerWidth || e > window.innerHeight) {
    return null;
  }
  const n = t <= WINDOW_RESIZE_EDGE_PX;
  const i = t >= window.innerWidth - WINDOW_RESIZE_EDGE_PX;
  const r = e <= WINDOW_TOP_EDGE_PX;
  const a = e >= window.innerHeight - WINDOW_RESIZE_EDGE_PX;
  const o = t <= WINDOW_CORNER_ZONE_PX;
  const s = t >= window.innerWidth - WINDOW_CORNER_ZONE_PX;
  const c = e <= WINDOW_TOP_EDGE_PX;
  const d = e >= window.innerHeight - WINDOW_CORNER_ZONE_PX;
  if (c && o) {
    return "nw";
  } else if (c && s) {
    return "ne";
  } else if (d && o) {
    return "sw";
  } else if (d && s) {
    return "se";
  } else if (r) {
    return "n";
  } else if (a) {
    return "s";
  } else if (n) {
    return "w";
  } else if (i) {
    return "e";
  } else {
    return null;
  }
}
function renderWindowResizeHandles() {
  if (appState.windowNativeMaximized || isWindowResizeSuppressed()) {
    resizeRootElement.innerHTML = "";
    return;
  }
  resizeRootElement.innerHTML = renderResizeHandleLayer();
  resizeRootElement.querySelectorAll("[data-window-resize-edge]").forEach(t => {
    const e = t.dataset.windowResizeEdge;
    if (e) {
      t.addEventListener("pointerdown", n => {
        if (detectWindowResizeEdge(n.clientX, n.clientY) !== e || shouldShrinkResizeForScrollbar(e, n.clientX, n.clientY) || (n.preventDefault(), n.stopPropagation(), appState.windowNativeMaximized || typeof desktopBridge.windowResize != "function")) {
          return;
        }
        t.setPointerCapture(n.pointerId);
        Lp = true;
        const r = `resize-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
        const a = {
          x: n.screenX,
          y: n.screenY
        };
        const o = {
          x: window.screenX,
          y: window.screenY,
          width: window.outerWidth,
          height: window.outerHeight
        };
        let s = a;
        let c = false;
        let d = null;
        let u = false;
        const h = _ => ({
          edge: e,
          sessionId: r,
          point: _,
          startPoint: a,
          startBounds: o
        });
        const p = () => {
          d = null;
          if (typeof desktopBridge.windowResizeLive == "function") {
            desktopBridge.windowResizeLive(h(s));
            return;
          }
          if (typeof desktopBridge.windowResize != "function") {
            return;
          }
          const _ = desktopBridge.windowResize(h(s));
          if (_ && typeof _.then == "function") {
            _.catch(() => {});
          }
        };
        const f = _ => {
          s = {
            x: _.screenX,
            y: _.screenY
          };
          if (!c) {
            if (Math.hypot(s.x - a.x, s.y - a.y) < RESIZE_DRAG_START_PX) {
              return;
            }
            c = true;
          }
          if (d === null) {
            d = window.requestAnimationFrame(p);
          }
        };
        const m = () => {
          if (!c || typeof desktopBridge.windowResize != "function") {
            return;
          }
          const _ = desktopBridge.windowResize({
            edge: e,
            sessionId: r,
            point: s,
            startPoint: a,
            startBounds: o
          });
          if (_ && typeof _.then == "function") {
            _.catch(() => {});
          }
        };
        const g = () => {
          if (!u) {
            u = true;
            t.removeEventListener("pointermove", f);
            t.removeEventListener("pointerup", g);
            t.removeEventListener("pointercancel", g);
            t.removeEventListener("lostpointercapture", g);
            window.removeEventListener("pointerup", g, true);
            window.removeEventListener("pointercancel", g, true);
            window.removeEventListener("blur", g);
            if (d !== null) {
              window.cancelAnimationFrame(d);
              d = null;
              p();
            }
            m();
            if (t.hasPointerCapture(n.pointerId)) {
              t.releasePointerCapture(n.pointerId);
            }
            Lp = false;
            window.requestAnimationFrame(() => {
              if (!Lp) {
                renderWindowResizeHandles();
              }
            });
          }
        };
        t.addEventListener("pointermove", f);
        t.addEventListener("pointerup", g);
        t.addEventListener("pointercancel", g);
        t.addEventListener("lostpointercapture", g);
        window.addEventListener("pointerup", g, true);
        window.addEventListener("pointercancel", g, true);
        window.addEventListener("blur", g);
      });
    }
  });
}

function firstBooleanOrNull(...t) {
  for (const e of t) {
    if (typeof e == "boolean") {
      return e;
    }
  }
  return null;
}
function isSystemIntegrationKey(t) {
  return typeof t == "string" && SYSTEM_INTEGRATION_KEYS.includes(t);
}

function markRenderDeadline(t = 160) {
  renderDeadlineMs = performance.now() + t;
}

function escapeHtml(t) {
  return String(t ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#039;");
}
function escapeHtmlAttribute(t) {
  return escapeHtml(t);
}
function formatErrorForDisplay(t) {
  if (t instanceof Error) {
    return normalizeIpcErrorMessage(t.message);
  } else {
    return String(t);
  }
}
function normalizeIpcErrorMessage(t) {
  const e = t.replace(/^Error invoking remote method '[^']+':\s*/i, "").replace(/^Error:\s*/i, "").replace(/^(BinancePublicMarketRequestError|HttpError):\s*/i, "");
  if (/^Upstream rate limit exceeded/i.test(e) || parseUpstreamErrorStatus(e).statuses.includes(429)) {
    return "请求过于频繁，请稍后重试";
  } else {
    return e;
  }
}
