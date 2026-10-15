import { school } from "../data/dummyData";

export default function Footer({ note }) {
  return (
    <footer className="mx-auto flex max-w-[2016px] flex-col gap-2 px-10 py-8 text-xs text-brand-dark/40 md:flex-row md:items-center md:justify-between">
      <p>
        © {school.year} {school.name} · {school.footerNote}
      </p>
      {note && <p>{note}</p>}
    </footer>
  );
}
