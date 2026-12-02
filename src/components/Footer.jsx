import { school } from "../data/dummyData";

export default function Footer({ note }) {
  return (
    <footer className="mx-auto flex w-full max-w-[2016px] flex-col gap-2 px-4 py-6 text-xs text-brand-dark/50 sm:px-6 md:flex-row md:items-center md:justify-between lg:px-10 print:hidden">
      <p>
        © {school.year} {school.fullName} · {school.footerNote}
      </p>
      {note && <p>{note}</p>}
    </footer>
  );
}
