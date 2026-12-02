import { school } from "../data/dummyData";
import { formatDateLongIndo, getTodayISO } from "../utils/attendanceUtils";

/**
 * Kop surat resmi YPI Pondok Pesantren Madrasah Aliyah Sirnamiskin Bandung
 * Khusus ditampilkan saat mencetak laporan (@media print).
 */
export default function PrintHeader({
  reportTitle = "LAPORAN REKAPITULASI PRESENSI SISWA",
  subtitle = "",
}) {
  return (
    <div className="hidden print:block mb-6">
      <div className="flex items-center gap-4 border-b-[3px] border-brand-dark pb-3">
        <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl border-2 border-brand-dark bg-brand-light text-center">
          <div>
            <p className="text-xs font-extrabold leading-none text-brand-dark">MA</p>
            <p className="mt-0.5 text-[9px] font-bold leading-none text-brand">SIKECE</p>
          </div>
        </div>
        <div className="flex-1 text-center">
          <p className="text-xs font-semibold tracking-wider text-brand-dark">
            {school.foundation}
          </p>
          <h1 className="text-xl font-extrabold uppercase tracking-wide text-brand-dark">
            MADRASAH ALIYAH (MA) SIRNAMISKIN BANDUNG
          </h1>
          <p className="mt-0.5 text-[11px] text-slate-700">{school.address}</p>
          <p className="text-[11px] text-slate-600">
            Telp. {school.phone} · Email: {school.email}
          </p>
        </div>
      </div>

      <div className="mt-4 text-center">
        <h2 className="text-base font-bold uppercase tracking-wide text-brand-dark">
          {reportTitle}
        </h2>
        {subtitle && <p className="mt-0.5 text-xs text-slate-600">{subtitle}</p>}
      </div>
    </div>
  );
}

/**
 * Blok tanda tangan resmi untuk bagian bawah dokumen cetak.
 */
export function PrintSignatureBlock() {
  const printedDate = formatDateLongIndo(getTodayISO(0));
  return (
    <div className="hidden print:block mt-10 print-avoid-break">
      <div className="grid grid-cols-2 gap-8 text-xs text-slate-800">
        <div className="text-center">
          <p>Mengetahui,</p>
          <p className="font-semibold">Kepala Madrasah Aliyah Sirnamiskin</p>
          <div className="h-20" />
          <p className="font-bold underline">{school.headmaster}</p>
          <p className="text-[11px] text-slate-600">NIP. {school.headmasterNip}</p>
        </div>

        <div className="text-center">
          <p>Bandung, {printedDate.replace(/^[^,]+,\s*/, "")}</p>
          <p className="font-semibold">Koordinator Tata Usaha / Operator SIKECE</p>
          <div className="h-20" />
          <p className="font-bold underline">{school.tuCoordinator}</p>
          <p className="text-[11px] text-slate-600">NIP. {school.tuNip}</p>
        </div>
      </div>
    </div>
  );
}
