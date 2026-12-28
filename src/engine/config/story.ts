import type { Genre } from './genres';

export const TONES = ['feelgood', 'serious', 'dark', 'satirical', 'suspenseful', 'inspirational'] as const;
export type Tone = (typeof TONES)[number];
export const TONE_DEFS: Record<Tone, { label: string; seg: Partial<Record<number, number>>; critics: number; crowd: number; angle: string }> = {
  feelgood: { label: 'Feel-good', seg: { 0: 0.08, 2: 0.06, 4: -0.08, 6: -0.06 }, critics: -1.5, crowd: 2.5, angle: 'humor' },
  serious: { label: 'Serious', seg: { 5: 0.08, 6: 0.08, 1: -0.06, 0: -0.05 }, critics: 1, crowd: -1, angle: 'emotion' },
  dark: { label: 'Dark', seg: { 4: 0.08, 6: 0.08, 0: -0.16, 5: -0.02 }, critics: 1, crowd: -1.5, angle: 'suspense' },
  satirical: { label: 'Satirical', seg: { 6: 0.12, 5: 0.03, 0: -0.08, 7: -0.05 }, critics: 1.5, crowd: -1.5, angle: 'humor' },
  suspenseful: { label: 'Suspenseful', seg: { 3: 0.06, 4: 0.08, 0: -0.06 }, critics: 0, crowd: 0.5, angle: 'suspense' },
  inspirational: { label: 'Inspirational', seg: { 0: 0.08, 5: 0.08, 4: -0.08, 6: -0.03 }, critics: -1, crowd: 2, angle: 'emotion' },
};

export const CONTENT_RATINGS = ['G', 'PG', 'PG-13', 'R'] as const;
export type ContentRating = (typeof CONTENT_RATINGS)[number];
/** Multipliers on segment appeal. */
export const RATING_SEG: Record<ContentRating, number[]> = {
  G: [1.15, 0.62, 0.62, 0.45, 0.2, 0.7, 0.8, 0.8],
  PG: [1.08, 0.86, 0.85, 0.75, 0.5, 0.85, 0.9, 0.95],
  'PG-13': [0.6, 1.06, 1, 1, 0.86, 1, 1, 1.05],
  R: [0.03, 0.6, 1, 0.98, 1.1, 1.06, 1.08, 0.74],
};

export const SCOPES = ['contained', 'moderate', 'epic'] as const;
export type Scope = (typeof SCOPES)[number];
export const SCOPE_DEFS: Record<Scope, { label: string; need: number; event: number; /** Share of moviegoers who would consider a story of this size. */ breadth: number; complexity: number; shoot: number; post: number }> = {
  /** `need` is the physical budget, in dollars, at which production is fully adequate before genre and theme costs. */
  contained: { label: 'Contained', need: 1.2e6, event: 0.75, breadth: 0.72, complexity: 0, shoot: 0, post: 0 },
  moderate: { label: 'Moderate', need: 11e6, event: 1, breadth: 1.12, complexity: 0.6, shoot: 3, post: 3 },
  epic: { label: 'Epic', need: 54e6, event: 1.45, breadth: 1.25, complexity: 1.6, shoot: 7, post: 10 },
};

export const FORMATS = ['live', 'animation'] as const;
export type Format = (typeof FORMATS)[number];

export const ARCHETYPES = {
  protagonist: { label: 'Protagonist', w: { acting: 1, charisma: 0.9, versatility: 0.6 }, tension: 0 },
  coprotagonist: { label: 'Co-protagonist', w: { acting: 1, charisma: 0.9, versatility: 0.5 }, tension: 0 },
  antagonist: { label: 'Antagonist', w: { acting: 1.1, charisma: 0.8, versatility: 0.7 }, tension: 1 },
  rival: { label: 'Rival', w: { acting: 0.9, charisma: 0.8, versatility: 0.5 }, tension: 1 },
  love: { label: 'Love interest', w: { acting: 0.8, charisma: 1.2, versatility: 0.4 }, tension: 0 },
  mentor: { label: 'Mentor', w: { acting: 1.1, charisma: 0.7, versatility: 0.4 }, tension: 0 },
  bestfriend: { label: 'Best friend', w: { acting: 0.8, charisma: 1, versatility: 0.5 }, tension: 0 },
  sidekick: { label: 'Sidekick', w: { acting: 0.7, charisma: 1, versatility: 0.6 }, tension: 0 },
  comic: { label: 'Comic relief', w: { acting: 0.6, charisma: 1.3, versatility: 0.6 }, tension: 0 },
  confidant: { label: 'Confidant', w: { acting: 1, charisma: 0.6, versatility: 0.5 }, tension: 0 },
  family: { label: 'Family member', w: { acting: 1.1, charisma: 0.5, versatility: 0.5 }, tension: 0 },
  authority: { label: 'Authority figure', w: { acting: 1.1, charisma: 0.6, versatility: 0.3 }, tension: 0.5 },
  foil: { label: 'Foil', w: { acting: 1, charisma: 0.7, versatility: 0.7 }, tension: 0.5 },
  antihero: { label: 'Antihero', w: { acting: 1.2, charisma: 0.9, versatility: 0.9 }, tension: 0.5 },
  wildcard: { label: 'Wildcard', w: { acting: 0.9, charisma: 0.8, versatility: 1.2 }, tension: 0.3 },
  supporting: { label: 'Supporting', w: { acting: 1, charisma: 0.6, versatility: 0.6 }, tension: 0 },
  subject: { label: 'Subject', w: { acting: 0.5, charisma: 1, versatility: 0.3 }, tension: 0 },
  narrator: { label: 'Narrator', w: { acting: 1, charisma: 1, versatility: 0.3 }, tension: 0 },
  interviewee: { label: 'Interviewee', w: { acting: 0.4, charisma: 0.8, versatility: 0.2 }, tension: 0 },
  expert: { label: 'Expert', w: { acting: 0.5, charisma: 0.7, versatility: 0.2 }, tension: 0 },
} as const satisfies Record<string, { label: string; w: { acting: number; charisma: number; versatility: number }; tension: number }>;
export type Archetype = keyof typeof ARCHETYPES;
export const ARCHETYPE_IDS = Object.keys(ARCHETYPES) as Archetype[];
export const DOC_ARCHETYPES: Archetype[] = ['subject', 'narrator', 'interviewee', 'expert'];
export const FICTION_ARCHETYPES = ARCHETYPE_IDS.filter((a) => !DOC_ARCHETYPES.includes(a));

export type Importance = 'lead' | 'supporting' | 'minor';
export const IMPORTANCE: Record<Importance, { label: string; weight: number; pay: number; complexity: number }> = {
  lead: { label: 'Lead', weight: 1, pay: 1, complexity: 1 },
  supporting: { label: 'Supporting', weight: 0.42, pay: 0.3, complexity: 0.6 },
  minor: { label: 'Minor', weight: 0.12, pay: 0.07, complexity: 0.25 },
};

export const RELATION_TYPES = {
  romanticInterest: { label: 'Romantic interest', spark: 1, tension: 0.2 },
  romanticPartner: { label: 'Romantic partner', spark: 1, tension: 0 },
  exPartner: { label: 'Former partner', spark: 0.8, tension: 0.6 },
  friendship: { label: 'Friendship', spark: 0.4, tension: 0 },
  bestFriends: { label: 'Best friendship', spark: 0.6, tension: 0 },
  rivalry: { label: 'Rivalry', spark: 0.3, tension: 0.9 },
  enmity: { label: 'Enmity', spark: 0.2, tension: 1 },
  alliance: { label: 'Alliance', spark: 0.35, tension: 0.1 },
  family: { label: 'Family', spark: 0.5, tension: 0.2 },
  mentorship: { label: 'Mentor and student', spark: 0.5, tension: 0.1 },
  colleagues: { label: 'Colleagues', spark: 0.25, tension: 0.1 },
  teammates: { label: 'Teammates', spark: 0.4, tension: 0 },
  employment: { label: 'Employer and employee', spark: 0.25, tension: 0.3 },
  acquaintances: { label: 'Acquaintances', spark: 0.1, tension: 0 },
  strangers: { label: 'Strangers', spark: 0.1, tension: 0.1 },
} as const;
export type RelationType = keyof typeof RELATION_TYPES;
export const RELATION_IDS = Object.keys(RELATION_TYPES) as RelationType[];

export interface StructureDef {
  label: string;
  roles: [Archetype, Importance][];
  /** Index pairs into roles. */
  rel: [number, number, RelationType][];
  complexity: number;
  bias?: Partial<Record<Genre, number>>;
}
export const STRUCTURES: Record<string, StructureDef> = {
  hero: { label: "Hero's journey", complexity: 0.6, roles: [['protagonist', 'lead'], ['mentor', 'supporting'], ['antagonist', 'lead'], ['sidekick', 'supporting'], ['love', 'supporting']], rel: [[0, 1, 'mentorship'], [0, 2, 'enmity'], [0, 3, 'alliance'], [0, 4, 'romanticInterest']], bias: { action: 3, scifi: 3 } },
  buddy: { label: 'Buddy story', complexity: 0.1, roles: [['protagonist', 'lead'], ['coprotagonist', 'lead'], ['antagonist', 'supporting'], ['authority', 'supporting']], rel: [[0, 1, 'bestFriends'], [0, 2, 'enmity'], [1, 3, 'employment']], bias: { comedy: 3, action: 2 } },
  romance: { label: 'Romantic journey', complexity: 0, roles: [['protagonist', 'lead'], ['love', 'lead'], ['bestfriend', 'supporting'], ['foil', 'supporting']], rel: [[0, 1, 'romanticInterest'], [0, 2, 'bestFriends'], [1, 3, 'exPartner']], bias: { comedy: 3, drama: 2, musical: 3 } },
  triangle: { label: 'Love triangle', complexity: 0.4, roles: [['protagonist', 'lead'], ['love', 'lead'], ['rival', 'lead'], ['confidant', 'supporting']], rel: [[0, 1, 'romanticInterest'], [2, 1, 'romanticInterest'], [0, 2, 'rivalry'], [0, 3, 'friendship']], bias: { drama: 2, comedy: 2, musical: 2 } },
  underdog: { label: 'Underdog story', complexity: 0.1, roles: [['protagonist', 'lead'], ['mentor', 'supporting'], ['rival', 'supporting'], ['family', 'supporting']], rel: [[0, 1, 'mentorship'], [0, 2, 'rivalry'], [0, 3, 'family']], bias: { drama: 2, comedy: 1, musical: 2 } },
  ensemble: { label: 'Ensemble', complexity: 1.4, roles: [['protagonist', 'lead'], ['coprotagonist', 'lead'], ['coprotagonist', 'lead'], ['wildcard', 'supporting'], ['comic', 'supporting'], ['antagonist', 'supporting'], ['authority', 'minor']], rel: [[0, 1, 'teammates'], [1, 2, 'rivalry'], [0, 2, 'friendship'], [3, 4, 'teammates'], [0, 5, 'enmity']], bias: { action: 2, comedy: 2, drama: 1 } },
  coming: { label: 'Coming-of-age', complexity: 0.1, roles: [['protagonist', 'lead'], ['bestfriend', 'supporting'], ['family', 'supporting'], ['love', 'supporting']], rel: [[0, 1, 'bestFriends'], [0, 2, 'family'], [0, 3, 'romanticInterest']], bias: { drama: 3, comedy: 2 } },
  mystery: { label: 'Mystery investigation', complexity: 0.9, roles: [['protagonist', 'lead'], ['confidant', 'supporting'], ['antagonist', 'supporting'], ['wildcard', 'supporting'], ['authority', 'minor']], rel: [[0, 1, 'colleagues'], [0, 2, 'strangers'], [0, 3, 'acquaintances'], [0, 4, 'employment']], bias: { thriller: 5, horror: 1 } },
  survival: { label: 'Survival story', complexity: 0, roles: [['protagonist', 'lead'], ['family', 'supporting'], ['wildcard', 'supporting']], rel: [[0, 1, 'family'], [0, 2, 'strangers']], bias: { horror: 6, thriller: 2, scifi: 2 } },
  revenge: { label: 'Revenge', complexity: 0.1, roles: [['antihero', 'lead'], ['antagonist', 'lead'], ['confidant', 'supporting'], ['family', 'minor']], rel: [[0, 1, 'enmity'], [0, 2, 'friendship'], [0, 3, 'family']], bias: { action: 3, thriller: 3 } },
  risefall: { label: 'Rise and fall', complexity: 0.9, roles: [['antihero', 'lead'], ['love', 'supporting'], ['rival', 'supporting'], ['mentor', 'supporting'], ['family', 'supporting']], rel: [[0, 1, 'romanticPartner'], [0, 2, 'rivalry'], [0, 3, 'mentorship'], [0, 4, 'family']], bias: { drama: 3, musical: 1 } },
  reconciliation: { label: 'Family reconciliation', complexity: 0.3, roles: [['protagonist', 'lead'], ['family', 'lead'], ['family', 'supporting'], ['confidant', 'supporting']], rel: [[0, 1, 'family'], [1, 2, 'family'], [0, 3, 'friendship']], bias: { drama: 3, comedy: 1 } },
  portrait: { label: 'Portrait', complexity: 0, roles: [['subject', 'lead'], ['narrator', 'supporting'], ['interviewee', 'minor']], rel: [[0, 2, 'colleagues']], bias: { documentary: 5 } },
  investigation: { label: 'Investigative documentary', complexity: 0.7, roles: [['narrator', 'lead'], ['expert', 'supporting'], ['interviewee', 'minor'], ['interviewee', 'minor']], rel: [[0, 1, 'colleagues']], bias: { documentary: 5 } },
};
export const STRUCTURE_IDS = Object.keys(STRUCTURES);
export const isDocStructure = (id: string) => id === 'portrait' || id === 'investigation';

export const TRAITS = {
  loyal: { label: 'Loyal', note: 'Returns to people they trust and remembers slights.' },
  ambitious: { label: 'Ambitious', note: 'Wants big stages. Hard for a small studio to land, works hard once there.' },
  easygoing: { label: 'Easygoing', note: 'Calms a set. Rarely pushes a performance further.' },
  perfectionist: { label: 'Perfectionist', note: 'Raises the work and slows the schedule.' },
  temperamental: { label: 'Temperamental', note: 'Capable of brilliance and of walking off set.' },
  mercenary: { label: 'Money-driven', note: 'Follows the offer more than the script.' },
  creative: { label: 'Creative', note: 'Drawn to original work. Restless on formula.' },
  outgoing: { label: 'Outgoing', note: 'Excellent in publicity. Attracts headlines, good and bad.' },
  private: { label: 'Private', note: 'Avoids promotion and scandal alike.' },
  confident: { label: 'Confident', note: 'Steady under pressure. Bargains hard.' },
  adaptable: { label: 'Adaptable', note: 'Fits unfamiliar roles and teams.' },
  reserved: { label: 'Reserved', note: 'Slow to bond, seldom in conflict.' },
} as const;
export type Trait = keyof typeof TRAITS;
export const TRAIT_IDS = Object.keys(TRAITS) as Trait[];
