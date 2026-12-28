import type { StaffRole } from '../types';

export interface RoleDef {
  label: string;
  /** Yearly pay for the least and most able people who do this work. */
  pay: [number, number];
  /** What the studio gets, in one line. */
  gives: string;
}
/** Nobody is on the payroll until the player puts them there. None of these is needed to make a film. */
export const ROLES: Record<StaffRole, RoleDef> = {
  coordinator: { label: 'Production coordinator', pay: [80_000, 150_000], gives: 'Keeps more films in production at once without trouble on set.' },
  casting: { label: 'Casting director', pay: [100_000, 250_000], gives: 'Finds better people for less when casting is delegated.' },
  development: { label: 'Development executive', pay: [150_000, 350_000], gives: 'Brings in more scripts and rights, reads them more accurately, and picks better writers.' },
  marketing: { label: 'Marketing director', pay: [150_000, 350_000], gives: 'Makes every campaign you run yourself reach a little further.' },
  distribution: { label: 'Distribution executive', pay: [250_000, 500_000], gives: 'Wins lower fees from distributors and more room from theatres.' },
  international: { label: 'International marketing team', pay: [500_000, 2_000_000], gives: 'Makes campaigns outside North America work harder.' },
};
export const ROLE_IDS = Object.keys(ROLES) as StaffRole[];
/** Films a studio can have between greenlight and delivery before its people are stretched. */
export const BASE_CAPACITY = 3;
/** Yearly running cost of an in-house distribution arm. */
export const ARM_YEARLY = 6_500_000;
