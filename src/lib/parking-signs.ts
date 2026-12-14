type MonthDay = { month: number; day: number };
export type Season = { start: MonthDay; end: MonthDay };

// Dates as printed on the signs, inclusive. Every other motorcycle sign has no dates.
const SEASONS: Record<string, Season> = {
  "R-MT": { start: { month: 4, day: 1 }, end: { month: 11, day: 1 } },
  "OUT-SDX-12": { start: { month: 4, day: 1 }, end: { month: 11, day: 30 } },
};

const NEW_SIGN_DAYS = 90;

const montrealMonthDay = new Intl.DateTimeFormat("en-CA", {
  timeZone: "America/Toronto",
  month: "numeric",
  day: "numeric",
});

function toMonthDay(date: Date): MonthDay {
  const parts = montrealMonthDay.formatToParts(date);
  const get = (type: string) =>
    Number(parts.find((part) => part.type === type)?.value);
  return { month: get("month"), day: get("day") };
}

const order = ({ month, day }: MonthDay) => month * 100 + day;

function inSeason(season: Season, date: Date) {
  const today = order(toMonthDay(date));
  return order(season.start) <= today && today <= order(season.end);
}

// A spot with any year-round sign is reserved all year.
export function getSeason(rpaCodes: string[]): Season | null {
  const seasons: (Season | null)[] = rpaCodes.map(
    (code) => SEASONS[code] ?? null,
  );
  if (seasons.length === 0 || seasons.includes(null)) return null;
  return seasons[0];
}

export function isReservedOn(rpaCodes: string[], date: Date) {
  const season = getSeason(rpaCodes);
  return !season || inSeason(season, date);
}

// Winter is when no seasonal spot is reserved.
export function isWinter(date: Date) {
  return Object.values(SEASONS).every((season) => !inSeason(season, date));
}

export const winterEnd: MonthDay = Object.values(SEASONS)
  .map((season) => season.start)
  .reduce((earliest, start) =>
    order(start) < order(earliest) ? start : earliest,
  );

export function isNewSign(installedOn: string | null, date: Date) {
  if (!installedOn) return false;
  const ageInDays =
    (date.getTime() - new Date(installedOn).getTime()) / 86_400_000;
  return ageInDays >= 0 && ageInDays <= NEW_SIGN_DAYS;
}
