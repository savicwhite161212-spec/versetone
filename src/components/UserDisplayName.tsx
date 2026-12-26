import { UserProfile } from "@/types/persona";

const LEVEL_BADGES = [
  { level: 5, label: "Topluluk", className: "border-emerald-500/30 bg-emerald-500/15 text-emerald-200" },
  { level: 10, label: "Versetone Plus", className: "border-violet-500/30 bg-violet-500/15 text-violet-200" },
  { level: 20, label: "Plus Max", className: "border-fuchsia-500/30 bg-fuchsia-500/15 text-fuchsia-200" },
];

export function UserDisplayName({
  user,
  level = 0,
  className = "",
  badgeSize = "small",
}: {
  user: Pick<UserProfile, "nickname" | "nicknameStyle" | "nicknameColor" | "showBadges">;
  level?: number;
  className?: string;
  badgeSize?: "small" | "profile";
}) {
  const color =
    user.nicknameColor && /^#[0-9a-fA-F]{6}$/.test(user.nicknameColor)
      ? user.nicknameColor
      : undefined;
  const fontFamily =
    user.nicknameStyle === "SERIF"
      ? "var(--font-lora), serif"
      : undefined;
  const earnedBadges =
    user.showBadges === false
      ? []
      : LEVEL_BADGES.filter((badge) => level >= badge.level);

  return (
    <span className="inline-flex min-w-0 flex-col items-start gap-1">
      <span
        className={className}
        style={{
          color,
          fontFamily,
          fontStyle: user.nicknameStyle === "ITALIC" ? "italic" : undefined,
        }}
      >
        {user.nickname}
      </span>
      {earnedBadges.length > 0 && (
        <span className="flex flex-wrap gap-1">
          {earnedBadges.map((badge) => (
            <span
              key={badge.label}
              className={`rounded-full border font-semibold ${
                badgeSize === "profile"
                  ? "px-2 py-0.5 text-[9px]"
                  : "px-1.5 py-0.5 text-[8px]"
              } ${badge.className}`}
            >
              {badge.label}
            </span>
          ))}
        </span>
      )}
    </span>
  );
}
