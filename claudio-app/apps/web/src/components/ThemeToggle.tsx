type ThemeToggleProps = {
  theme: "dark" | "light";
  onTheme: (theme: "dark" | "light") => void;
};

export function ThemeToggle({ theme, onTheme }: ThemeToggleProps) {
  return (
    <div className="segmented" aria-label="テーマ">
      <button className={theme === "dark" ? "is-active" : ""} onClick={() => onTheme("dark")}>
        夜
      </button>
      <button className={theme === "light" ? "is-active" : ""} onClick={() => onTheme("light")}>
        朝
      </button>
    </div>
  );
}

