/**
 * Country markets inside the six booking regions. Contracts, screens and audiences are simulated per
 * region; a country's weekly result is its share of that region, tilted by local taste. Shares within a
 * region add up to one, so country figures always reconcile to the region. Game-design assumptions.
 */
export interface CountryDef {
  id: string;
  name: string;
  region: number;
  /** Share of the region's audience and screens. */
  share: number;
  /** Local lean by genre or theme id, as a multiplier on the share. */
  lean: Record<string, number>;
  /** Weeks with more people at the movies. */
  holidays: { name: string; from: number; to: number; boost: number }[];
}
const c = (id: string, name: string, region: number, share: number, lean: Record<string, number> = {}, holidays: CountryDef['holidays'] = []): CountryDef => ({ id, name, region, share, lean, holidays });
export const COUNTRIES: readonly CountryDef[] = [
  c('us', 'US and Canada', 0, 1),
  c('uk', 'United Kingdom', 1, 0.24, { comedy: 1.15, musical: 1.25, historical: 1.15, horror: 0.95 }, [{ name: 'Half-term', from: 43, to: 44, boost: 0.1 }]),
  c('fr', 'France', 1, 0.24, { drama: 1.25, comedy: 1.15, horror: 0.8, documentary: 1.2 }, [{ name: 'All Saints break', from: 42, to: 44, boost: 0.08 }]),
  c('de', 'Germany', 1, 0.17, { family: 1.15, action: 0.95, historical: 1.05 }),
  c('eu', 'Rest of Europe', 1, 0.35),
  c('cn', 'China', 2, 0.6, { action: 1.1, scifi: 1.1, disaster: 1.15, horror: 0.6, historical: 1.12, drama: 1 }, [{ name: 'Lunar New Year', from: 5, to: 7, boost: 0.35 }, { name: 'National Day', from: 40, to: 41, boost: 0.25 }]),
  c('jp', 'Japan', 2, 0.22, { fantasy: 1.2, school: 1.2, action: 0.85, horror: 1.1 }, [{ name: 'Golden Week', from: 18, to: 19, boost: 0.2 }]),
  c('kr', 'South Korea', 2, 0.12, { thriller: 1.35, horror: 1.1, crime: 1.2, musical: 1.05 }, [{ name: 'Chuseok', from: 38, to: 40, boost: 0.15 }]),
  c('ae', 'Rest of East Asia', 2, 0.06),
  c('in', 'India', 3, 0.9, { musical: 1.05, romance: 1.05 }, [{ name: 'Diwali', from: 43, to: 45, boost: 0.25 }]),
  c('as', 'Rest of South Asia', 3, 0.1),
  c('mx', 'Mexico', 4, 0.42, { horror: 1.15, family: 1.1 }, [{ name: 'Day of the Dead', from: 43, to: 45, boost: 0.08 }]),
  c('br', 'Brazil', 4, 0.3, { comedy: 1.1, music: 1.1 }, [{ name: 'Winter break', from: 27, to: 30, boost: 0.1 }]),
  c('al', 'Rest of Latin America', 4, 0.28),
  c('au', 'Australia', 5, 0.4, { comedy: 1.1, sports: 1.15 }, [{ name: 'Summer holidays', from: 51, to: 52, boost: 0.15 }]),
  c('ow', 'All other markets', 5, 0.6),
];
export const COUNTRIES_BY_REGION: readonly (readonly CountryDef[])[] = [0, 1, 2, 3, 4, 5].map((r) => COUNTRIES.filter((x) => x.region === r));
