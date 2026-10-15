import { NavLink } from "react-router-dom";
import { ScanFace, Users, History, School, ChevronDown } from "lucide-react";
import { school, currentUser } from "../data/dummyData";

const navItems = [
  { to: "/daftar-murid", label: "Daftar Murid", icon: Users },
  { to: "/history-presensi", label: "History Presensi Murid", icon: History },
  { to: "/", label: "Scan Presensi", icon: ScanFace },
];

function NavItem({ to, label, icon: Icon }) {
  return (
    <NavLink
      to={to}
      end={to === "/"}
      className={({ isActive }) =>
        [
          "flex items-center gap-2 rounded-full px-4 py-2 text-sm font-medium transition-colors",
          isActive
            ? "bg-brand-light text-brand-dark"
            : "text-white/85 hover:text-white hover:bg-white/10",
        ].join(" ")
      }
    >
      <Icon size={16} strokeWidth={2.25} />
      {label}
    </NavLink>
  );
}

export default function Navbar() {
  return (
    <header className="bg-brand-dark">
      <div className="mx-auto flex max-w-[2016px] items-center justify-between px-10 py-4">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-light text-brand-dark">
            <School size={22} strokeWidth={2.25} />
          </div>
          <div className="leading-tight">
            <p className="text-lg font-bold text-white">{school.name}</p>
            <p className="text-[11px] font-semibold tracking-wide text-white/60">
              {school.tagline}
            </p>
          </div>
        </div>

        <nav className="hidden items-center gap-1 md:flex">
          {navItems.map((item) => (
            <NavItem key={item.to} {...item} />
          ))}
        </nav>

        <button className="flex items-center gap-3 rounded-full py-1 pl-1 pr-3 text-left hover:bg-white/5">
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-white/10 text-sm font-semibold text-white">
            {currentUser.initials}
          </span>
          <span className="leading-tight">
            <span className="block text-sm font-semibold text-white">
              {currentUser.name}
            </span>
            <span className="block text-xs text-white/60">{currentUser.role}</span>
          </span>
          <ChevronDown size={16} className="text-white/60" />
        </button>
      </div>
    </header>
  );
}
