type MonthDay = { month: number; day: number };
type Season = { start: MonthDay; end: MonthDay };

const SEASONS: Record<string, Season> = {
  "R-MT": { start: { month: 4, day: 1 }, end: { month: 11, day: 1 } },
  "OUT-SDX-12": { start: { month: 4, day: 1 }, end: { month: 11, day: 30 } },
};

const NEW_SIGN_DAYS = 90;

export const winterEnd = SEASONS["R-MT"].start;

const montrealMonthDay = new Intl.DateTimeFormat("en-CA", {
  timeZone: "America/Toronto",
  month: "numeric",
  day: "numeric",
});

const order = ({ month, day }: MonthDay) => month * 100 + day;

function inSeason(season: Season, date: Date) {
  const parts = montrealMonthDay.formatToParts(date);
  const part = (type: string) =>
    Number(parts.find((p) => p.type === type)?.value);
  const today = order({ month: part("month"), day: part("day") });
  return order(season.start) <= today && today <= order(season.end);
}

export function getSeason(rpaCodes: string[]): Season | null {
  const seasons = rpaCodes.map((code) => SEASONS[code]);
  if (seasons.length === 0 || seasons.some((season) => !season)) return null;
  return seasons[0];
}

export function isReservedOn(rpaCodes: string[], date: Date) {
  const season = getSeason(rpaCodes);
  return !season || inSeason(season, date);
}

export function isWinter(date: Date) {
  return Object.values(SEASONS).every((season) => !inSeason(season, date));
}

export function isNewSign(installedOn: string | null, date: Date) {
  if (!installedOn) return false;
  const ageInDays =
    (date.getTime() - new Date(installedOn).getTime()) / 86_400_000;
  return ageInDays >= 0 && ageInDays <= NEW_SIGN_DAYS;
}
