import { useEffect, useRef, useState } from "react";
import { NavLink, Link, useLocation, useNavigate } from "react-router-dom";
import {
  LayoutDashboard,
  ScanFace,
  Database,
  ClipboardList,
  Settings,
  School,
  ChevronDown,
  Menu,
  X,
  Users,
  BookOpen,
  Upload,
  History,
  FileBarChart2,
  UserCircle,
  HelpCircle,
  LogOut,
  MapPin,
} from "lucide-react";
import { school } from "../data/dummyData";
import { useAuth } from "../context/AuthContext";
import { getInitials } from "../utils/attendanceUtils";

const ADMIN_DATA_MASTER_ITEMS = [
  { to: "/daftar-murid", label: "Daftar Murid", desc: "Biodata & dataset wajah", icon: Users },
  { to: "/kelas", label: "Data Kelas", desc: "Rombel & wali kelas", icon: BookOpen },
  { to: "/daftar-murid/import", label: "Import Massal", desc: "Unggah siswa via CSV", icon: Upload },
];

const PRESENSI_ITEMS = [
  { to: "/history-presensi", label: "Riwayat Harian", desc: "Log scan & koreksi manual", icon: History },
  { to: "/rekap-laporan", label: "Rekap Laporan", desc: "Matriks bulanan & cetak PDF", icon: FileBarChart2 },
];

function DesktopDropdown({ label, icon: Icon, items, isGroupActive }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const location = useLocation();

  useEffect(() => {
    setOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!open) return undefined;
    const handleClick = (e) => {
      if (ref.current && !ref.current.contains(e.target)) {
        setOpen(false);
      }
    };
    const handleEsc = (e) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", handleClick);
    window.addEventListener("keydown", handleEsc);
    return () => {
      document.removeEventListener("mousedown", handleClick);
      window.removeEventListener("keydown", handleEsc);
    };
  }, [open]);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-expanded={open}
        aria-haspopup="menu"
        onClick={() => setOpen((v) => !v)}
        className={[
          "flex items-center gap-1.5 rounded-full px-3.5 py-2 text-sm font-medium transition-colors",
          isGroupActive
            ? "bg-brand-light text-brand-dark"
            : "text-white/85 hover:bg-white/10 hover:text-white",
        ].join(" ")}
      >
        <Icon size={16} strokeWidth={2.25} />
        <span>{label}</span>
        <ChevronDown
          size={14}
          className={`transition-transform ${open ? "rotate-180" : ""}`}
        />
      </button>

      {open && (
        <div
          role="menu"
          className="absolute left-0 top-full z-40 mt-2 w-60 rounded-xl border border-slate-200/80 bg-white p-1.5 shadow-xl"
        >
          {items.map((item) => {
            const ItemIcon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === "/daftar-murid"}
                role="menuitem"
                className={({ isActive }) =>
                  [
                    "flex items-start gap-2.5 rounded-lg px-3 py-2.5 transition-colors",
                    isActive
                      ? "bg-brand-light text-brand-dark"
                      : "text-brand-dark hover:bg-brand-surface",
                  ].join(" ")
                }
              >
                <ItemIcon size={16} className="mt-0.5 shrink-0 text-brand" />
                <div>
                  <p className="text-sm font-semibold leading-tight">{item.label}</p>
                  <p className="mt-0.5 text-xs text-brand-dark/55">{item.desc}</p>
                </div>
              </NavLink>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default function Navbar() {
  const { user, logout, can } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [profileOpen, setProfileOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const profileRef = useRef(null);

  const isAdmin = user?.role === "Admin";
  const canScan = can("scan:operate").allowed;
  const canSettings = can("settings:write").allowed;
  const canMonitorGps = can("gps:monitor").allowed;

  const isDataMasterActive =
    location.pathname.startsWith("/daftar-murid") ||
    location.pathname.startsWith("/kelas");
  const isPresensiActive =
    location.pathname.startsWith("/history-presensi") ||
    location.pathname.startsWith("/rekap-laporan");
  const isScanActive =
    location.pathname === "/" || location.pathname.startsWith("/scan");

  useEffect(() => {
    setProfileOpen(false);
    setMobileOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!profileOpen) return undefined;
    const handleClick = (e) => {
      if (profileRef.current && !profileRef.current.contains(e.target)) {
        setProfileOpen(false);
      }
    };
    const handleEsc = (e) => {
      if (e.key === "Escape") setProfileOpen(false);
    };
    document.addEventListener("mousedown", handleClick);
    window.addEventListener("keydown", handleEsc);
    return () => {
      document.removeEventListener("mousedown", handleClick);
      window.removeEventListener("keydown", handleEsc);
    };
  }, [profileOpen]);

  useEffect(() => {
    if (!mobileOpen) return undefined;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const handleEsc = (e) => {
      if (e.key === "Escape") setMobileOpen(false);
    };
    window.addEventListener("keydown", handleEsc);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", handleEsc);
    };
  }, [mobileOpen]);

  const handleLogout = () => {
    logout();
    navigate("/login", { replace: true });
  };

  const navLinkClass = ({ isActive }) =>
    [
      "flex items-center gap-1.5 rounded-full px-3.5 py-2 text-sm font-medium transition-colors",
      isActive
        ? "bg-brand-light text-brand-dark"
        : "text-white/85 hover:bg-white/10 hover:text-white",
    ].join(" ");

  return (
    <header className="sticky top-0 z-30 bg-brand-dark shadow-sm print:hidden">
      <div className="mx-auto flex max-w-[2016px] items-center justify-between gap-3 px-4 py-3.5 sm:px-6 lg:px-10">
        {/* Brand Logo */}
        <Link to="/dashboard" className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-light text-brand-dark">
            <School size={21} strokeWidth={2.25} />
          </div>
          <div className="leading-tight">
            <p className="text-base font-bold text-white sm:text-lg">
              SIKECE · {school.name}
            </p>
            <p className="text-[10px] font-semibold tracking-wider text-white/65 sm:text-[11px]">
              {school.tagline}
            </p>
          </div>
        </Link>

        {/* Menu Utama Desktop (RBAC-filtered: Admin vs Guru) */}
        <nav aria-label="Navigasi utama" className="hidden items-center gap-1 lg:flex">
          <NavLink to="/dashboard" className={navLinkClass}>
            <LayoutDashboard size={16} strokeWidth={2.25} />
            <span>Dashboard</span>
          </NavLink>

          {canScan && (
            <NavLink
              to="/scan"
              className={() => navLinkClass({ isActive: isScanActive })}
            >
              <ScanFace size={16} strokeWidth={2.25} />
              <span>Scan Presensi</span>
            </NavLink>
          )}

          {isAdmin ? (
            <DesktopDropdown
              label="Data Master"
              icon={Database}
              items={ADMIN_DATA_MASTER_ITEMS}
              isGroupActive={isDataMasterActive}
            />
          ) : (
            <NavLink to="/daftar-murid" className={navLinkClass}>
              <Users size={16} strokeWidth={2.25} />
              <span>Daftar Murid</span>
            </NavLink>
          )}

          <DesktopDropdown
            label="Presensi"
            icon={ClipboardList}
            items={PRESENSI_ITEMS}
            isGroupActive={isPresensiActive}
          />

          {canMonitorGps && (
            <NavLink to="/monitoring-gps" className={navLinkClass}>
              <MapPin size={16} strokeWidth={2.25} />
              <span>Monitoring GPS Guru</span>
            </NavLink>
          )}

          {canSettings && (
            <NavLink to="/pengaturan" className={navLinkClass}>
              <Settings size={16} strokeWidth={2.25} />
              <span>Pengaturan</span>
            </NavLink>
          )}
        </nav>

        {/* Profil Dropdown & Mobile Hamburger */}
        <div className="flex items-center gap-2">
          <div ref={profileRef} className="relative">
            <button
              type="button"
              aria-expanded={profileOpen}
              aria-haspopup="menu"
              aria-label="Menu akun pengguna"
              onClick={() => setProfileOpen((v) => !v)}
              className="flex items-center gap-2.5 rounded-full py-1 pl-1 pr-2.5 text-left transition-colors hover:bg-white/10"
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/15 text-xs font-bold text-white">
                {getInitials(user?.name || "Pengguna")}
              </span>
              <span className="hidden leading-tight sm:block">
                <span className="block max-w-[140px] truncate text-sm font-semibold text-white">
                  {user?.name || "Pengguna"}
                </span>
                <span className="block text-xs text-white/65">
                  {user?.role || "Guru"}
                </span>
              </span>
              <ChevronDown
                size={15}
                className={`hidden text-white/65 transition-transform sm:block ${
                  profileOpen ? "rotate-180" : ""
                }`}
              />
            </button>

            {profileOpen && (
              <div
                role="menu"
                className="absolute right-0 top-full z-40 mt-2 w-56 rounded-xl border border-slate-200/80 bg-white p-1.5 shadow-xl"
              >
                <div className="border-b border-slate-100 px-3 py-2">
                  <p className="truncate text-sm font-bold text-brand-dark">
                    {user?.name}
                  </p>
                  <p className="truncate text-xs text-brand-dark/55">
                    {user?.position || user?.role}
                  </p>
                </div>

                <Link
                  to="/profil"
                  role="menuitem"
                  className="mt-1 flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium text-brand-dark transition-colors hover:bg-brand-surface"
                >
                  <UserCircle size={16} className="text-brand" />
                  Profil Saya
                </Link>

                <Link
                  to="/panduan"
                  role="menuitem"
                  className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium text-brand-dark transition-colors hover:bg-brand-surface"
                >
                  <HelpCircle size={16} className="text-brand" />
                  Panduan Sistem
                </Link>

                <div className="my-1 border-t border-slate-100" />

                <button
                  type="button"
                  role="menuitem"
                  onClick={handleLogout}
                  className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm font-semibold text-red-600 transition-colors hover:bg-red-50"
                >
                  <LogOut size={16} />
                  Keluar
                </button>
              </div>
            )}
          </div>

          <button
            type="button"
            aria-label="Buka menu navigasi"
            aria-expanded={mobileOpen}
            onClick={() => setMobileOpen(true)}
            className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/10 text-white transition-colors hover:bg-white/20 lg:hidden"
          >
            <Menu size={20} />
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer (< lg) */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-brand-dark/60 backdrop-blur-[2px] lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Menu navigasi mobile"
          onClick={(e) => {
            if (e.target === e.currentTarget) setMobileOpen(false);
          }}
        >
          <div className="flex h-full w-80 max-w-[85vw] flex-col bg-brand-dark text-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-light text-brand-dark">
                  <School size={18} />
                </span>
                <div>
                  <p className="text-sm font-bold">SIKECE · {school.name}</p>
                  <p className="text-[10px] text-white/60">{user?.role}</p>
                </div>
              </div>
              <button
                type="button"
                aria-label="Tutup menu navigasi"
                onClick={() => setMobileOpen(false)}
                className="rounded-lg p-1.5 text-white/75 hover:bg-white/10 hover:text-white"
              >
                <X size={20} />
              </button>
            </div>

            <div className="flex-1 space-y-5 overflow-y-auto px-4 py-5">
              <div className="space-y-1">
                <p className="px-3 text-[11px] font-semibold uppercase tracking-wider text-white/45">
                  Operasional
                </p>
                <NavLink
                  to="/dashboard"
                  className={({ isActive }) =>
                    `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium ${
                      isActive ? "bg-brand-light text-brand-dark" : "text-white/85 hover:bg-white/10"
                    }`
                  }
                >
                  <LayoutDashboard size={17} />
                  Dashboard
                </NavLink>
                {canScan && (
                  <NavLink
                    to="/scan"
                    className={() =>
                      `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium ${
                        isScanActive ? "bg-brand-light text-brand-dark" : "text-white/85 hover:bg-white/10"
                      }`
                    }
                  >
                    <ScanFace size={17} />
                    Scan Presensi
                  </NavLink>
                )}
              </div>

              <div className="space-y-1">
                <p className="px-3 text-[11px] font-semibold uppercase tracking-wider text-white/45">
                  {isAdmin ? "Data Master" : "Siswa"}
                </p>
                {(isAdmin
                  ? ADMIN_DATA_MASTER_ITEMS
                  : [ADMIN_DATA_MASTER_ITEMS[0]]
                ).map((item) => {
                  const Icon = item.icon;
                  return (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      end={item.to === "/daftar-murid"}
                      className={({ isActive }) =>
                        `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium ${
                          isActive ? "bg-brand-light text-brand-dark" : "text-white/85 hover:bg-white/10"
                        }`
                      }
                    >
                      <Icon size={17} />
                      {item.label}
                    </NavLink>
                  );
                })}
              </div>

              <div className="space-y-1">
                <p className="px-3 text-[11px] font-semibold uppercase tracking-wider text-white/45">
                  Presensi & Laporan
                </p>
                {PRESENSI_ITEMS.map((item) => {
                  const Icon = item.icon;
                  return (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      className={({ isActive }) =>
                        `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium ${
                          isActive ? "bg-brand-light text-brand-dark" : "text-white/85 hover:bg-white/10"
                        }`
                      }
                    >
                      <Icon size={17} />
                      {item.label}
                    </NavLink>
                  );
                })}
              </div>

              <div className="space-y-1">
                <p className="px-3 text-[11px] font-semibold uppercase tracking-wider text-white/45">
                  Sistem & Akun
                </p>
                {canMonitorGps && (
                  <NavLink
                    to="/monitoring-gps"
                    className={({ isActive }) =>
                      `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium ${
                        isActive ? "bg-brand-light text-brand-dark" : "text-white/85 hover:bg-white/10"
                      }`
                    }
                  >
                    <MapPin size={17} />
                    Monitoring GPS Guru
                  </NavLink>
                )}

                {canSettings && (
                  <NavLink
                    to="/pengaturan"
                    className={({ isActive }) =>
                      `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium ${
                        isActive ? "bg-brand-light text-brand-dark" : "text-white/85 hover:bg-white/10"
                      }`
                    }
                  >
                    <Settings size={17} />
                    Pengaturan Sistem
                  </NavLink>
                )}
                <NavLink
                  to="/profil"
                  className={({ isActive }) =>
                    `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium ${
                      isActive ? "bg-brand-light text-brand-dark" : "text-white/85 hover:bg-white/10"
                    }`
                  }
                >
                  <UserCircle size={17} />
                  Profil Saya
                </NavLink>
                <NavLink
                  to="/panduan"
                  className={({ isActive }) =>
                    `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium ${
                      isActive ? "bg-brand-light text-brand-dark" : "text-white/85 hover:bg-white/10"
                    }`
                  }
                >
                  <HelpCircle size={17} />
                  Panduan Sistem
                </NavLink>
              </div>
            </div>

            <div className="border-t border-white/10 p-4">
              <button
                type="button"
                onClick={handleLogout}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-red-500/20 px-4 py-2.5 text-sm font-semibold text-red-200 transition-colors hover:bg-red-500/30"
              >
                <LogOut size={16} />
                Keluar ({user?.username})
              </button>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
