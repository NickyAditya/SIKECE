import { getInitials } from "../data/dummyData";

export default function Avatar({ name, tone = "light" }) {
  const isDark = tone === "dark";
  return (
    <span
      className={[
        "flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-semibold",
        isDark ? "bg-brand text-white" : "bg-brand-light text-brand-dark",
      ].join(" ")}
    >
      {getInitials(name)}
    </span>
  );
}
