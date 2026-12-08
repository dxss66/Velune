import { app } from "electron/main";
import fs from "node:fs";
import path from "node:path";

const APP_PREFERENCES_FILE_NAME = "app-preferences.json";
const DEFAULT_APP_PREFERENCES = Object.freeze({
  theme: "light",
  language: "zh-CN",
});

function normalizeTheme(value) {
  return value === "light" ? "light" : "dark";
}

function normalizeLanguage(value) {
  return value === "en" || value === "zh-TW" ? value : "zh-CN";
}

export function createAppPreferences() {
  let cache = null;

  function preferencesPath() {
    return path.join(app.getPath("userData"), APP_PREFERENCES_FILE_NAME);
  }

  function readPreferences() {
    try {
      const raw = fs.readFileSync(preferencesPath(), "utf8");
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
    } catch {
      return {};
    }
  }

  function normalizePreferences(value = {}) {
    const source = value && typeof value === "object" && !Array.isArray(value) ? value : {};
    return {
      ...DEFAULT_APP_PREFERENCES,
      theme: source.theme === undefined ? DEFAULT_APP_PREFERENCES.theme : normalizeTheme(source.theme),
      language: normalizeLanguage(source.language),
    };
  }

  function preferences() {
    if (!cache) cache = normalizePreferences(readPreferences());
    return cache;
  }

  async function writePreferences(next) {
    const normalized = normalizePreferences(next);
    const destination = preferencesPath();
    const tempPath = `${destination}.${process.pid}.${Date.now()}.tmp`;
    await fs.promises.mkdir(path.dirname(destination), { recursive: true });
    try {
      await fs.promises.writeFile(tempPath, `${JSON.stringify(normalized, null, 2)}\n`, "utf8");
      await fs.promises.rename(tempPath, destination);
    } catch (error) {
      await fs.promises.unlink(tempPath).catch(() => {});
      throw error;
    }
    cache = normalized;
    return normalized;
  }

  async function setAppTheme(theme) {
    return writePreferences({ ...preferences(), theme: normalizeTheme(theme) });
  }

  async function setAppLanguage(language) {
    return writePreferences({ ...preferences(), language: normalizeLanguage(language) });
  }

  return { preferences, setAppTheme, setAppLanguage };
}
