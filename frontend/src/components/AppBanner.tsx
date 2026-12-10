import { LogOut } from "lucide-react";

type User = { id: number; nombre: string; email: string } | null;

type AppBannerProps = {
  user: User;
  onLogout: () => void;
};

export function AppBanner({ user, onLogout }: AppBannerProps) {
  return (
    <header className="sticky top-0 z-10 bg-white border-b border-ink-200">
      <div className="max-w-5xl mx-auto px-4 py-3 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <img
            src="/brand/camara-retro.png"
            alt=""
            className="h-9 w-auto shrink-0"
          />
          <div className="min-w-0">
            <p className="font-display text-lg text-ink-900 leading-tight">
              Galería ECCSA
            </p>
            <p className="text-xs text-ink-500 leading-tight">
              Guarda las fotos de los eventos en un solo lugar, con todo el
              equipo
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3 shrink-0">
          <span className="hidden sm:block text-sm text-ink-600">
            {user?.nombre ?? ""}
          </span>
          <button
            type="button"
            onClick={onLogout}
            aria-label="Cerrar sesión"
            className="ghost-button"
          >
            <LogOut className="w-5 h-5" />
          </button>
        </div>
      </div>
      <div aria-hidden className="h-1 w-full rainbow-bar" />
    </header>
  );
}

export default AppBanner;
