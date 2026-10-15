import Navbar from "./Navbar";
import Footer from "./Footer";

export default function Layout({ children, footerNote }) {
  return (
    <div className="flex min-h-screen flex-col bg-brand-surface">
      <Navbar />
      <main className="mx-auto w-full max-w-[2016px] flex-1 px-10 py-8">
        {children}
      </main>
      <Footer note={footerNote} />
    </div>
  );
}
