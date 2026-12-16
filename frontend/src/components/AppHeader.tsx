import { NavLink } from "react-router-dom";
import { useAuth } from "../auth";
import {
  CalendarIcon,
  CashIcon,
  ClientsIcon,
  FinanceIcon,
  LogoMark,
  LogoutIcon,
  SettingsIcon,
  VisitsIcon,
} from "./icons";

const links = [
  { to: "/", label: "Jadval", end: true, Icon: CalendarIcon },
  { to: "/kelganlar", label: "Kelganlar", end: false, Icon: VisitsIcon },
  { to: "/mijozlar", label: "Mijozlar", end: false, Icon: ClientsIcon },
  { to: "/moliya", label: "Moliya", end: false, Icon: FinanceIcon },
  { to: "/kassa", label: "Kassa", end: false, Icon: CashIcon },
];

export default function AppHeader() {
  const { logout } = useAuth();

  return (
    <>
      <header className="sticky top-3 z-30 mx-auto mt-3 max-w-5xl px-3">
        <div className="glass flex items-center justify-between gap-3 rounded-2xl px-3 py-2">
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2.5 pl-1">
              <LogoMark className="size-8" />
              <span className="font-display text-lg font-bold tracking-tight">Studiya</span>
            </div>
            <nav className="hidden gap-1 sm:flex">
              {links.map((l) => (
                <NavLink
                  key={l.to}
                  to={l.to}
                  end={l.end}
                  className={({ isActive }) =>
                    `rounded-xl px-3.5 py-1.5 text-sm font-medium transition-colors ${
                      isActive
                        ? "bg-white/85 text-ink shadow-sm"
                        : "text-ink-soft hover:bg-white/45 hover:text-ink"
                    }`
                  }
                >
                  {l.label}
                </NavLink>
              ))}
            </nav>
          </div>
          <div className="flex items-center gap-1.5 sm:gap-2">
            <NavLink
              to="/sozlamalar"
              aria-label="Sozlamalar"
              className={({ isActive }) =>
                `btn h-9 px-2.5 text-sm sm:px-3 ${
                  isActive ? "bg-white/90 text-accent border-line shadow-sm" : "btn-quiet"
                }`
              }
            >
              <SettingsIcon className="size-4 sm:hidden" />
              <span className="hidden sm:inline">Sozlamalar</span>
            </NavLink>
            <button
              onClick={logout}
              aria-label="Chiqish"
              className="btn btn-quiet h-9 px-2.5 text-sm sm:px-3"
            >
              <LogoutIcon className="size-4 sm:hidden" />
              <span className="hidden sm:inline">Chiqish</span>
            </button>
          </div>
        </div>
      </header>

      {/* Telefon uchun pastdagi suzuvchi oyna panel */}
      <nav className="glass-strong fixed inset-x-3 bottom-3 z-40 grid grid-cols-5 gap-1 rounded-2xl p-1.5 pb-[calc(0.375rem+env(safe-area-inset-bottom))] sm:hidden">
        {links.map(({ Icon, ...l }) => (
          <NavLink
            key={l.to}
            to={l.to}
            end={l.end}
            className={({ isActive }) =>
              `flex min-h-[3.125rem] flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 text-[11px] leading-tight transition-transform active:scale-95 ${
                isActive
                  ? "bg-white/90 font-semibold text-accent shadow-sm"
                  : "font-medium text-ink-soft"
              }`
            }
          >
            <Icon className="size-5" />
            <span>{l.label}</span>
          </NavLink>
        ))}
      </nav>
    </>
  );
}
