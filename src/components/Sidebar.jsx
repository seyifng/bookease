import { NavLink } from "react-router-dom";
import {
  LayoutDashboard,
  Key,
  Clock,
  Calendar,
  LogOut,
  Settings,
} from "lucide-react";
import { useAuth } from "../hooks/useAuth";

const navItems = [
  { to: "/dashboard", icon: LayoutDashboard, label: "Dashboard" },
  { to: "/availability", icon: Clock, label: "Availability" },
  { to: "/bookings", icon: Calendar, label: "Bookings" },
  { to: "/api-keys", icon: Key, label: "API Keys" },
  { to: "/settings", icon: Settings, label: "Settings" },
];

export default function Sidebar() {
  const { profile, signOut } = useAuth();

  const initials =
    profile?.full_name
      ?.split(" ")
      .map((n) => n[0])
      .join("")
      .slice(0, 2)
      .toUpperCase() || "?";

  return (
    <aside className="sidebar">
      <div className="sidebar-logo">
        <div className="wordmark">
          Book<span>Ease</span>
        </div>
      </div>

      <nav className="sidebar-nav">
        {navItems.map(({ to, icon: Icon, label }) => (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) => `nav-item ${isActive ? "active" : ""}`}
          >
            <Icon size={16} />
            {label}
          </NavLink>
        ))}
      </nav>

      <div className="sidebar-footer">
        <div className="user-chip">
          <div className="user-avatar">{initials}</div>
          <div className="user-info">
            <div className="name">{profile?.full_name || "You"}</div>
            <div className="email">{profile?.email}</div>
          </div>
        </div>
        <button className="btn-signout" onClick={signOut}>
          <LogOut size={14} /> Sign out
        </button>
      </div>
    </aside>
  );
}
