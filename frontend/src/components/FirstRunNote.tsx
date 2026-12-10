import { useState } from "react";

const KEY = "photo-gallery-instructions-dismissed";

const STEPS = [
  'Toca "Tomar foto" y se abre la cámara trasera.',
  "La foto se sube sola: no se guarda en tu teléfono.",
  'Todo el equipo la ve en "Galería de hoy".',
];

export function FirstRunNote() {
  const [visible, setVisible] = useState(() => {
    if (typeof window === "undefined") return false;
    return !window.localStorage.getItem(KEY);
  });

  function dismiss() {
    if (typeof window !== "undefined") {
      window.localStorage.setItem(KEY, "1");
    }
    setVisible(false);
  }

  if (!visible) return null;

  return (
    <div className="card bg-paper-100 border border-ink-200 rounded-card p-5 max-w-2xl mx-auto mb-6">
      <h2 className="font-display text-lg text-ink-900 mb-4">Cómo se usa</h2>
      <ol className="flex flex-col gap-3 mb-4">
        {STEPS.map((step, i) => (
          <li key={i} className="flex items-start gap-3">
            <span className="shrink-0 w-6 h-6 rounded-full bg-teal-100 text-teal-700 text-xs font-medium flex items-center justify-center">
              {i + 1}
            </span>
            <span className="text-ink-900">{step}</span>
          </li>
        ))}
      </ol>
      <p className="text-sm text-ink-700 mb-4">
        Las fotos no llevan tu nombre: cualquiera del equipo las ve y cualquiera
        las puede borrar.
      </p>
      <button type="button" className="btn-primary" onClick={dismiss}>
        Entendido
      </button>
    </div>
  );
}

export default FirstRunNote;
