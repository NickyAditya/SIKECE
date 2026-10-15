import { useMemo, useState } from "react";
import { Search, Download, ChevronDown, ExternalLink } from "lucide-react";
import Layout from "../components/Layout";
import PageHeader from "../components/PageHeader";
import StatCards from "../components/StatCards";
import Avatar from "../components/Avatar";
import StatusBadge from "../components/StatusBadge";
import { students, currentClass, getAttendanceSummary } from "../data/dummyData";

export default function DaftarMurid() {
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("Semua status");

  const summary = getAttendanceSummary(students);

  const filtered = useMemo(() => {
    return students.filter((s) => {
      const matchesQuery =
        s.name.toLowerCase().includes(query.toLowerCase()) ||
        s.nis.includes(query);
      const matchesStatus =
        statusFilter === "Semua status" ||
        (statusFilter === "Sudah presensi" && s.attended) ||
        (statusFilter === "Belum presensi" && !s.attended);
      return matchesQuery && matchesStatus;
    });
  }, [query, statusFilter]);

  const maleCount = students.filter((s) => s.gender === "L").length;
  const femaleCount = students.filter((s) => s.gender === "P").length;

  return (
    <Layout footerNote="Mockup statis · Data contoh">
      <PageHeader
        title="Daftar Murid"
        description="Kenali seluruh murid di kelas Anda dan pantau status presensinya hari ini."
      />

      <StatCards summary={summary} />

      <div className="rounded-2xl bg-white p-6 shadow-sm">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold text-brand-dark">
              Murid kelas {currentClass.name}
            </h2>
            <div className="mt-1 flex items-center gap-2 text-sm text-brand-dark/50">
              <span className="rounded-md bg-brand-light px-2 py-0.5 text-xs font-semibold text-brand-dark">
                {currentClass.name}
              </span>
              Tahun ajaran {currentClass.academicYear}
            </div>
          </div>
          <button className="flex items-center gap-2 rounded-xl border border-brand-dark/10 px-4 py-2 text-sm font-semibold text-brand-dark hover:bg-brand-surface">
            <Download size={16} />
            Unduh daftar
          </button>
        </div>

        <div className="mb-4 flex flex-wrap items-center gap-3">
          <div className="flex min-w-[220px] flex-1 items-center gap-2 rounded-xl border border-brand-dark/10 px-3 py-2">
            <Search size={16} className="text-brand-dark/40" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari nama atau NIS murid..."
              className="w-full bg-transparent text-sm outline-none placeholder:text-brand-dark/40"
            />
          </div>

          <label className="flex items-center gap-2 text-sm text-brand-dark/50">
            Tampilkan
            <div className="relative">
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="appearance-none rounded-xl border border-brand-dark/10 py-2 pl-3 pr-8 text-sm font-medium text-brand-dark outline-none"
              >
                <option>Semua status</option>
                <option>Sudah presensi</option>
                <option>Belum presensi</option>
              </select>
              <ChevronDown
                size={14}
                className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-brand-dark/40"
              />
            </div>
          </label>

          <div className="relative">
            <select
              disabled
              className="appearance-none rounded-xl border border-brand-dark/10 py-2 pl-3 pr-8 text-sm font-medium text-brand-dark outline-none"
              defaultValue={currentClass.name}
            >
              <option>{currentClass.name}</option>
            </select>
            <ChevronDown
              size={14}
              className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-brand-dark/40"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-brand-dark/10 text-brand-dark/50">
                <th className="py-3 pr-4 font-medium">No.</th>
                <th className="py-3 pr-4 font-medium">NIS</th>
                <th className="py-3 pr-4 font-medium">Nama murid</th>
                <th className="py-3 pr-4 font-medium">Jenis kelamin</th>
                <th className="py-3 pr-4 font-medium">Status hari ini</th>
                <th className="py-3 pr-4 font-medium">Jam presensi</th>
                <th className="py-3 pr-4 font-medium">Detail</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((s, idx) => (
                <tr key={s.nis} className="border-b border-brand-dark/5 last:border-0">
                  <td className="py-3 pr-4 text-brand-dark/50">
                    {String(idx + 1).padStart(2, "0")}
                  </td>
                  <td className="py-3 pr-4 text-brand-dark/70">{s.nis}</td>
                  <td className="py-3 pr-4">
                    <div className="flex items-center gap-3">
                      <Avatar name={s.name} />
                      <span className="font-semibold text-brand-dark">{s.name}</span>
                    </div>
                  </td>
                  <td className="py-3 pr-4 text-brand-dark/70">
                    {s.gender === "L" ? "Laki-laki" : "Perempuan"}
                  </td>
                  <td className="py-3 pr-4">
                    <StatusBadge attended={s.attended} />
                  </td>
                  <td className="py-3 pr-4 text-brand-dark/70">
                    {s.time ? `${s.time} WIB` : "—"}
                  </td>
                  <td className="py-3 pr-4">
                    <button className="text-brand-dark/40 hover:text-brand-dark">
                      <ExternalLink size={16} />
                    </button>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-brand-dark/40">
                    Tidak ada murid yang cocok dengan pencarian.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <p className="mt-4 text-sm text-brand-dark/40">
          Menampilkan {filtered.length === students.length ? "seluruh" : filtered.length} {students.length} murid di kelas {currentClass.name}
          <span className="mx-1">·</span>
          {maleCount} laki-laki · {femaleCount} perempuan
        </p>
      </div>
    </Layout>
  );
}
