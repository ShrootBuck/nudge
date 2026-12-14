const DAY = 86_400_000;

// The daily job runs at midnight in Tucson (UTC-7, no daylight saving).
// Use calendar days so a late finish doesn't skip the next scheduled run.
function tucsonDay(time: number) {
  return Math.floor((time - 7 * 3_600_000) / DAY);
}

export function standingsDue(
  contest: { startTime: Date | null; standingsCheckedAt: Date | null },
  now: number,
) {
  const { startTime, standingsCheckedAt } = contest;
  if (!standingsCheckedAt) return true;
  const recent = startTime !== null && now - startTime.getTime() < 7 * DAY;
  const daysSinceCheck =
    tucsonDay(now) - tucsonDay(standingsCheckedAt.getTime());
  return daysSinceCheck >= (recent ? 1 : 30);
}
