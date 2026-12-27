import { NavLink, Outlet, useNavigate } from "react-router";
import { useAuth } from "../auth/AuthContext";

const navLink = ({ isActive }: { isActive: boolean }) =>
  `rounded-lg px-3 py-2 font-medium ${isActive ? "bg-ink text-white" : "text-ink-soft hover:bg-white hover:text-ink"}`;

export function Brand() {
  return (
    <span className="flex items-center gap-2 font-display text-2xl font-extrabold">
      <svg aria-hidden viewBox="0 0 32 32" className="size-7">
        <path fill="currentColor" d="M3 8a2 2 0 0 1 2-2h22a2 2 0 0 1 2 2v4a4 4 0 0 0 0 8v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4a4 4 0 0 0 0-8z" />
        <path stroke="var(--color-paper)" strokeWidth="1.6" strokeDasharray="2 2" d="M21 8v16" />
      </svg>
      Turnstile
    </span>
  );
}

export function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const signOut = () => {
    logout();
    navigate("/login");
  };

  return (
    <div className="min-h-dvh">
      <header className="border-b border-line">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-3 px-4 py-4 sm:px-6">
          <NavLink to="/events" aria-label="Turnstile home"><Brand /></NavLink>
          <nav className="order-last flex w-full gap-1 sm:order-none sm:w-auto">
            <NavLink to="/events" className={navLink}>Events</NavLink>
            <NavLink to="/bookings" className={navLink}>My bookings</NavLink>
            {user?.role === "admin" && <NavLink to="/admin" className={navLink}>Manage events</NavLink>}
          </nav>
          <div className="ml-auto flex items-center gap-3">
            <span className="text-sm text-ink-soft">{user?.name}</span>
            <button type="button" onClick={signOut} className="rounded-lg border border-line px-3 py-1.5 text-sm font-semibold hover:bg-white">
              Sign out
            </button>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10">
        <Outlet />
      </main>
    </div>
  );
}
