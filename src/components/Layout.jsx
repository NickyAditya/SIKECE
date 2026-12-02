import Navbar from "./Navbar";
import Footer from "./Footer";

export default function Layout({
  children,
  footerNote = "SIKECE · Sistem Presensi Berbasis Face Recognition",
  hideChrome = false,
}) {
  return (
    <div className="flex min-h-screen flex-col bg-brand-surface">
      {!hideChrome && <Navbar />}
      <main
        className={
          hideChrome
            ? "mx-auto w-full flex-1 p-4 sm:p-6"
            : "mx-auto w-full max-w-[2016px] flex-1 px-4 py-6 sm:px-6 sm:py-8 lg:px-10"
        }
      >
        {children}
      </main>
      {!hideChrome && <Footer note={footerNote} />}
    </div>
  );
}
