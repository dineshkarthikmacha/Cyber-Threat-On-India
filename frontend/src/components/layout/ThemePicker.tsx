import { useState } from "react";
import { applyAppearance, getAppearance, FONTS, THEMES } from "../../services/appearance";

export default function ThemePicker() {
  const [open, setOpen] = useState(false);
  const [current, setCurrent] = useState(getAppearance);

  const set = (next: Partial<typeof current>) => {
    applyAppearance(next);
    setCurrent((c) => ({ ...c, ...next }));
  };

  const group = (title: string, key: "theme" | "font", options: string[][]) => (
    <>
      <div className="eyebrow">{title}</div>
      {options.map(([id, label]) => (
        <button key={id} className="tech" aria-pressed={current[key] === id} onClick={() => set({ [key]: id })}>{label}</button>
      ))}
    </>
  );

  return (
    <div style={{ position: "relative" }}>
      <button className="btn btn-secondary" aria-expanded={open} onClick={() => setOpen(!open)}>Theme</button>
      {open && (
        <div className="theme-menu">
          {group("Colour", "theme", THEMES)}
          <div style={{ height: 12 }} />
          {group("Font", "font", FONTS)}
        </div>
      )}
    </div>
  );
}
