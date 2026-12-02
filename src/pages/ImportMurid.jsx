import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  Download,
  Upload,
  FileSpreadsheet,
  CheckCircle2,
  XCircle,
  AlertTriangle,
} from "lucide-react";
import Layout from "../components/Layout";
import PageHeader from "../components/PageHeader";
import { classesApi, studentsApi } from "../services/api";
import { useToast } from "../context/ToastContext";
import { exportToCSV, parseCSVText } from "../utils/exportUtils";

export default function ImportMurid() {
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [existingStudents, setExistingStudents] = useState([]);
  const [classes, setClasses] = useState([]);
  const [fileName, setFileName] = useState("");
  const [previewRows, setPreviewRows] = useState([]);
  const [dragOver, setDragOver] = useState(false);
  const [importing, setImporting] = useState(false);

  useEffect(() => {
    Promise.all([studentsApi.getAll(), classesApi.getAll()]).then(([stu, cls]) => {
      setExistingStudents(stu);
      setClasses(cls);
    });
  }, []);

  const handleDownloadTemplate = () => {
    const sampleClass = classes[0]?.name || "X-A";
    exportToCSV(
      "template-import-murid-sikece.csv",
      ["nis", "nama", "jenis_kelamin", "kelas", "no_hp_ortu"],
      [
        ["25261051", "Bilal Ramadhan", "L", sampleClass, "081234567890"],
        ["25261052", "Hana Salsabila", "P", sampleClass, "081234567891"],
      ]
    );
    showToast({
      type: "success",
      title: "Template Diunduh",
      message: "Isi data siswa mengikuti kolom nis, nama, jenis_kelamin (L/P), kelas, no_hp_ortu.",
    });
  };

  const validateAndSetRows = (text, name) => {
    const { rows } = parseCSVText(text);
    if (rows.length === 0) {
      showToast({
        type: "warning",
        title: "File kosong atau format tidak valid",
        message: "Pastikan baris pertama adalah header dan terdapat minimal 1 baris data.",
      });
      return;
    }

    const existingNisSet = new Set(existingStudents.map((s) => s.nis));
    const validClassSet = new Set(classes.map((c) => c.name.toLowerCase()));
    const canonicalClassMap = new Map(
      classes.map((c) => [c.name.toLowerCase(), c.name])
    );
    const seenInFile = new Set();

    const evaluated = rows.map((raw) => {
      const nis = String(raw.nis || "").trim();
      const studentName = String(raw.nama || raw.name || raw.nama_lengkap || "").trim();
      const genderRaw = String(
        raw.jenis_kelamin || raw.gender || raw.jk || "L"
      )
        .trim()
        .toUpperCase();
      const gender = genderRaw.startsWith("P") ? "P" : genderRaw.startsWith("L") ? "L" : "";
      const classRaw = String(raw.kelas || raw.class || raw.classname || "").trim();
      const parentPhone = String(raw.no_hp_ortu || raw.telepon || "").trim();

      const errors = [];
      if (!nis) errors.push("NIS kosong");
      if (nis && existingNisSet.has(nis)) errors.push("NIS sudah terdaftar di database");
      if (nis && seenInFile.has(nis)) errors.push("NIS duplikat di dalam file CSV");
      if (nis) seenInFile.add(nis);

      if (!studentName) errors.push("Nama kosong");
      if (!gender) errors.push("Jenis kelamin harus L atau P");
      if (!classRaw) {
        errors.push("Kelas kosong");
      } else if (!validClassSet.has(classRaw.toLowerCase())) {
        errors.push(`Kelas "${classRaw}" belum terdaftar di Data Kelas`);
      }

      return {
        rowNumber: raw._rowNumber,
        nis,
        name: studentName,
        gender: gender || "L",
        className: canonicalClassMap.get(classRaw.toLowerCase()) || classRaw,
        parentPhone,
        valid: errors.length === 0,
        errors,
      };
    });

    setFileName(name);
    setPreviewRows(evaluated);
  };

  const handleFileSelected = (file) => {
    if (!file) return;
    if (!file.name.toLowerCase().endsWith(".csv")) {
      showToast({
        type: "warning",
        title: "Gunakan format CSV",
        message:
          "Pada mode browser langsung, unggah file .csv (Save As CSV dari Excel). File .xlsx akan didukung langsung melalui endpoint backend FastAPI.",
      });
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      validateAndSetRows(String(reader.result || ""), file.name);
    };
    reader.readAsText(file, "UTF-8");
  };

  const handleLoadSamplePreview = () => {
    const sampleClass = classes[0]?.name || "X-A";
    const sampleCSV = [
      "nis,nama,jenis_kelamin,kelas,no_hp_ortu",
      `25261081,Farhan Pratama,L,${sampleClass},081223344551`,
      `25261082,Zahra Kamila,P,${sampleClass},081223344552`,
      `25261001,Duplikat NIS Contoh,L,${sampleClass},081223344553`,
      "25261083,Kelas Tidak Ada,P,XI-UNKNOWN,081223344554",
    ].join("\n");
    validateAndSetRows(sampleCSV, "contoh-simulasi-import.csv");
  };

  const validRows = previewRows.filter((r) => r.valid);
  const invalidRows = previewRows.filter((r) => !r.valid);

  const handleCommitImport = async () => {
    if (validRows.length === 0) return;
    setImporting(true);
    try {
      const res = await studentsApi.importBulk(validRows);
      showToast({
        type: "success",
        title: "Import Berhasil",
        message: `${res.importedCount} murid baru telah disimpan ke database.`,
      });
      navigate("/daftar-murid");
    } catch (err) {
      showToast({
        type: "error",
        title: "Import gagal",
        message: err.message,
      });
    } finally {
      setImporting(false);
    }
  };

  return (
    <Layout footerNote="Import Murid Massal · Validasi Otomatis NIS & Kelas">
      <PageHeader
        title="Import Murid Massal"
        description="Unggah data siswa secara massal menggunakan file CSV. Sistem akan memvalidasi duplikasi NIS dan ketersediaan kelas sebelum disimpan."
        breadcrumbs={[
          { label: "SIKECE Admin", to: "/dashboard" },
          { label: "Daftar Murid", to: "/daftar-murid" },
          { label: "Import Massal" },
        ]}
        showDate={false}
        actions={
          <Link
            to="/daftar-murid"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200/80 bg-white px-3.5 py-2 text-sm font-semibold text-brand-dark shadow-sm hover:bg-brand-surface"
          >
            <ArrowLeft size={15} />
            Kembali
          </Link>
        }
      />

      <div className="space-y-6">
        {/* Langkah 1 & Area Drag-Drop */}
        <div className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-brand-dark">
                1. Unduh Template & Unggah File CSV
              </h2>
              <p className="text-xs text-brand-dark/55">
                Kelas terdaftar saat ini:{" "}
                <strong>{classes.map((c) => c.name).join(", ") || "—"}</strong>
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleLoadSamplePreview}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-brand-surface/70 px-3.5 py-2 text-xs font-semibold text-brand-dark hover:bg-brand-light"
              >
                <FileSpreadsheet size={14} className="text-brand" />
                Uji Contoh Simulasi
              </button>
              <button
                type="button"
                onClick={handleDownloadTemplate}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-brand-dark hover:bg-brand-surface"
              >
                <Download size={14} />
                Unduh Template (.csv)
              </button>
            </div>
          </div>

          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragOver(true);
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragOver(false);
              handleFileSelected(e.dataTransfer.files?.[0]);
            }}
            className={`flex flex-col items-center justify-center rounded-xl border-2 border-dashed px-6 py-10 text-center transition-colors ${
              dragOver
                ? "border-brand bg-brand-light/40"
                : "border-brand-dark/20 bg-brand-surface/40"
            }`}
          >
            <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-brand-light text-brand-dark">
              <Upload size={22} />
            </span>
            <p className="mt-3 text-sm font-bold text-brand-dark">
              {fileName ? `File terpilih: ${fileName}` : "Seret & lepaskan file CSV di sini"}
            </p>
            <p className="mt-1 text-xs text-brand-dark/55">
              Format kolom: <code className="font-mono">nis, nama, jenis_kelamin, kelas, no_hp_ortu</code>
            </p>
            <label className="mt-4 inline-flex cursor-pointer items-center gap-2 rounded-xl bg-brand px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-brand-dark">
              <Upload size={15} />
              Pilih File CSV
              <input
                type="file"
                accept=".csv,text/csv"
                className="hidden"
                onChange={(e) => handleFileSelected(e.target.files?.[0])}
              />
            </label>
          </div>
        </div>

        {/* Langkah 2: Tabel Preview Validasi */}
        {previewRows.length > 0 && (
          <div className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-6">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-brand-dark">
                  2. Pratinjau & Validasi Baris ({previewRows.length} baris)
                </h2>
                <div className="mt-1 flex flex-wrap items-center gap-3 text-xs font-semibold">
                  <span className="inline-flex items-center gap-1 text-brand">
                    <CheckCircle2 size={14} /> {validRows.length} valid siap impor
                  </span>
                  {invalidRows.length > 0 && (
                    <span className="inline-flex items-center gap-1 text-red-600">
                      <XCircle size={14} /> {invalidRows.length} bermasalah (akan dilewati)
                    </span>
                  )}
                </div>
              </div>

              <button
                type="button"
                disabled={validRows.length === 0 || importing}
                onClick={handleCommitImport}
                className="inline-flex items-center gap-2 rounded-xl bg-brand px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-brand-dark disabled:cursor-not-allowed disabled:opacity-50"
              >
                <CheckCircle2 size={16} />
                {importing
                  ? "Mengimpor..."
                  : `Simpan ${validRows.length} Murid Valid`}
              </button>
            </div>

            {invalidRows.length > 0 && (
              <div className="mb-4 flex items-start gap-2 rounded-xl bg-warn-bg px-4 py-3 text-xs text-warn-text">
                <AlertTriangle size={15} className="mt-0.5 shrink-0" />
                <p>
                  Ditemukan {invalidRows.length} baris dengan kendala validasi. Anda tetap dapat menyimpan baris yang valid, sedangkan baris error akan dilewati otomatis.
                </p>
              </div>
            )}

            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs uppercase tracking-wider text-brand-dark/55">
                    <th className="py-2.5 pr-3 font-semibold">Baris</th>
                    <th className="py-2.5 pr-3 font-semibold">NIS</th>
                    <th className="py-2.5 pr-3 font-semibold">Nama</th>
                    <th className="py-2.5 pr-3 font-semibold">JK</th>
                    <th className="py-2.5 pr-3 font-semibold">Kelas</th>
                    <th className="py-2.5 font-semibold">Hasil Validasi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {previewRows.map((row) => (
                    <tr
                      key={`${row.rowNumber}-${row.nis}`}
                      className={row.valid ? "" : "bg-red-50/50"}
                    >
                      <td className="py-2.5 pr-3 text-xs text-brand-dark/55">
                        #{row.rowNumber}
                      </td>
                      <td className="py-2.5 pr-3 font-mono text-xs">{row.nis || "—"}</td>
                      <td className="py-2.5 pr-3 font-semibold text-brand-dark">
                        {row.name || "—"}
                      </td>
                      <td className="py-2.5 pr-3">{row.gender}</td>
                      <td className="py-2.5 pr-3">{row.className || "—"}</td>
                      <td className="py-2.5">
                        {row.valid ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-brand-light px-2.5 py-0.5 text-xs font-semibold text-brand-dark">
                            <CheckCircle2 size={12} /> Valid
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-full bg-red-50 px-2.5 py-0.5 text-xs font-semibold text-red-700">
                            <XCircle size={12} /> {row.errors.join("; ")}
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </Layout>
  );
}
