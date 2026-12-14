type MonthDay = { month: number; day: number };
type Season = { start: MonthDay; end: MonthDay };

const SEASONS: Record<string, Season> = {
  "R-MT": { start: { month: 4, day: 1 }, end: { month: 11, day: 1 } },
  "OUT-SDX-12": { start: { month: 4, day: 1 }, end: { month: 11, day: 30 } },
};

// Signs without dates still close for the winter tire period and reopen with the city's seasonal spots.
const RIDING_SEASON: Season = {
  start: { month: 4, day: 1 },
  end: { month: 11, day: 30 },
};

const montrealDate = new Intl.DateTimeFormat("en-CA", {
  timeZone: "America/Toronto",
});
const order = ({ month, day }: MonthDay) => month * 100 + day;

function isWithin(season: Season, date: Date) {
  const [, month, day] = montrealDate.format(date).split("-").map(Number);
  const today = order({ month, day });
  return order(season.start) <= today && today <= order(season.end);
}

// A spot with any year-round sign is reserved all year.
export function getSeason(rpaCodes: string[]): Season | undefined {
  return rpaCodes.every((code) => code in SEASONS)
    ? SEASONS[rpaCodes[0]]
    : undefined;
}

export function isReservedOn(rpaCodes: string[], date: Date) {
  const season = getSeason(rpaCodes);
  return !season || isWithin(season, date);
}

export function getContributionSeason(rpaCodes: string[]): Season {
  return getSeason(rpaCodes) ?? RIDING_SEASON;
}

export function isContributionSeason(rpaCodes: string[], date: Date) {
  return isWithin(getContributionSeason(rpaCodes), date);
}
