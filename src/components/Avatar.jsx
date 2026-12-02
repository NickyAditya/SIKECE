import { getInitials } from "../utils/attendanceUtils";

const SIZE_MAP = {
  sm: "h-8 w-8 text-[11px]",
  md: "h-9 w-9 text-xs",
  lg: "h-12 w-12 text-sm",
};

export default function Avatar({ name, tone = "light", size = "md" }) {
  const isDark = tone === "dark";
  return (
    <span
      className={[
        "flex shrink-0 items-center justify-center rounded-full font-semibold",
        SIZE_MAP[size] || SIZE_MAP.md,
        isDark ? "bg-brand text-white" : "bg-brand-light text-brand-dark",
      ].join(" ")}
    >
      {getInitials(name)}
    </span>
  );
}
