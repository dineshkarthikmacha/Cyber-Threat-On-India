export const THEMES = [["cyan", "Cyber Cyan"], ["matrix", "Matrix Green"], ["neon", "Neon Violet"], ["amber", "Amber Ops"]];
export const FONTS = [["future", "Futuristic"], ["tactical", "Tactical"], ["terminal", "Terminal"], ["clean", "Clean"]];

function read(key: string, fallback: string): string {
  try { return localStorage.getItem(key) ?? fallback; } catch { return fallback; }
}

export const getAppearance = () => ({ theme: read("ictip_theme", "cyan"), font: read("ictip_font", "future") });

export function applyAppearance(next: Partial<ReturnType<typeof getAppearance>> = {}) {
  const { theme, font } = { ...getAppearance(), ...next };
  document.documentElement.dataset.theme = theme;
  document.documentElement.dataset.font = font;
  try {
    localStorage.setItem("ictip_theme", theme);
    localStorage.setItem("ictip_font", font);
  } catch { /* storage unavailable: applies for this session only */ }
}
