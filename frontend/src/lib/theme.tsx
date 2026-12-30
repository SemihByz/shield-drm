"use client";

import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { Moon, Sun } from "lucide-react";

export type Theme = "light" | "dark";

interface ThemeContextValue {
  theme: Theme;
  setTheme: (theme: Theme) => void;
  toggleTheme: () => void;
}

const ThemeContext = createContext<ThemeContextValue>({
  theme: "light",
  setTheme: () => {},
  toggleTheme: () => {},
});

const STORAGE_KEY = "shielddrm_theme";

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<Theme>("light");

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved === "dark" || saved === "light") {
        setThemeState(saved);
        document.documentElement.classList.toggle("dark", saved === "dark");
      }
    } catch {
      // Ignore storage access errors
    }
  }, []);

  function setTheme(next: Theme) {
    setThemeState(next);
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Ignore
    }
    if (typeof document !== "undefined") {
      document.documentElement.classList.toggle("dark", next === "dark");
    }
  }

  function toggleTheme() {
    setTheme(theme === "dark" ? "light" : "dark");
  }

  return (
    <ThemeContext.Provider value={{ theme, setTheme, toggleTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  return useContext(ThemeContext);
}

export function ThemeToggle({
  compact = false,
  lang = "tr",
}: {
  compact?: boolean;
  lang?: "tr" | "en";
}) {
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === "dark";

  if (compact) {
    return (
      <button
        type="button"
        onClick={toggleTheme}
        aria-label={
          isDark
            ? lang === "tr"
              ? "Aydınlık moda geç"
              : "Switch to light mode"
            : lang === "tr"
            ? "Gece moduna geç"
            : "Switch to dark mode"
        }
        title={
          isDark
            ? lang === "tr"
              ? "Aydınlık Mod"
              : "Light Mode"
            : lang === "tr"
            ? "Gece Modu"
            : "Dark Mode"
        }
        className="inline-flex items-center justify-center w-8 h-8 rounded-lg border border-[#D4E1D8] dark:border-[#243B30] bg-white dark:bg-[#13201A] hover:bg-[#F3F8F4] dark:hover:bg-[#1A2D24] text-[#0F3D2E] dark:text-[#A7F3D0] transition-colors"
      >
        {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={toggleTheme}
      className="w-full flex items-center justify-between px-3.5 py-2 rounded-xl text-xs font-medium text-[#587266] dark:text-[#9BB5A8] hover:bg-[#E8F1EB] dark:hover:bg-[#1A2C23] hover:text-[#0F3D2E] dark:hover:text-[#E6F4EC] transition-colors"
    >
      <span className="inline-flex items-center gap-2">
        {isDark ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
        {lang === "tr"
          ? isDark
            ? "Aydınlık Mod"
            : "Gece Modu"
          : isDark
          ? "Light Mode"
          : "Dark Mode"}
      </span>
      <span className="px-2 py-0.5 rounded bg-white dark:bg-[#0D1612] border border-[#D4E1D8] dark:border-[#253B30] text-[10px] font-bold text-[#0F3D2E] dark:text-[#86EFAC]">
        {isDark ? (lang === "tr" ? "GECE" : "DARK") : lang === "tr" ? "GÜNDÜZ" : "LIGHT"}
      </span>
    </button>
  );
}
