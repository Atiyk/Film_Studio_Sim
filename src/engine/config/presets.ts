import type { ConceptPrefs } from '../gen/concept';

/**
 * Familiar kinds of film to start from. A preset only fills in choices the player can then change. It carries no bonus:
 * the same film built by hand is worth exactly as much.
 */
export interface Preset { id: string; label: string; note: string; pick: ConceptPrefs[] }
export const FILM_PRESETS: Preset[] = [
  { id: 'romance', label: 'Romantic journey', note: 'Two people, or an awkward three.', pick: [{ genre: 'drama', theme: 'romance', structure: 'romance', tone: 'serious', scope: 'contained', rating: 'PG-13' }, { genre: 'comedy', theme: 'romance', structure: 'romance', tone: 'feelgood', scope: 'contained', rating: 'PG-13' }, { genre: 'drama', theme: 'romance', structure: 'triangle', tone: 'serious', scope: 'contained', rating: 'PG-13' }] },
  { id: 'workplace', label: 'Workplace comedy', note: 'One bad office and everybody in it.', pick: [{ genre: 'comedy', theme: 'workplace', structure: 'ensemble', tone: 'satirical', scope: 'contained', rating: 'PG-13' }, { genre: 'comedy', theme: 'workplace', structure: 'buddy', tone: 'feelgood', scope: 'contained', rating: 'PG-13' }] },
  { id: 'underdog', label: 'Underdog sports story', note: 'Nobody expects anything, then the season starts.', pick: [{ genre: 'drama', theme: 'sports', structure: 'underdog', tone: 'inspirational', scope: 'moderate', rating: 'PG' }] },
  { id: 'coming', label: 'Coming-of-age', note: 'One year that changes someone.', pick: [{ genre: 'drama', theme: 'comingofage', structure: 'coming', tone: 'serious', scope: 'contained', rating: 'PG-13' }, { genre: 'comedy', theme: 'comingofage', structure: 'coming', tone: 'feelgood', scope: 'contained', rating: 'PG-13' }] },
  { id: 'family', label: 'Family reconciliation', note: 'Everyone back under one roof.', pick: [{ genre: 'drama', theme: 'family', structure: 'reconciliation', tone: 'serious', scope: 'contained', rating: 'PG-13' }] },
  { id: 'mystery', label: 'Mystery investigation', note: 'A question, five suspects, one answer.', pick: [{ genre: 'thriller', theme: 'mystery', structure: 'mystery', tone: 'suspenseful', scope: 'contained', rating: 'PG-13' }, { genre: 'thriller', theme: 'detective', structure: 'mystery', tone: 'suspenseful', scope: 'contained', rating: 'R' }] },
  { id: 'psych', label: 'Psychological thriller', note: 'Someone is lying, and it may be the lead.', pick: [{ genre: 'thriller', theme: 'medical', structure: 'risefall', tone: 'dark', scope: 'contained', rating: 'R' }, { genre: 'thriller', theme: 'marriage', structure: 'mystery', tone: 'dark', scope: 'contained', rating: 'R' }] },
  { id: 'survival', label: 'Survival story', note: 'A few people, bad weather, no help.', pick: [{ genre: 'thriller', theme: 'survival', structure: 'survival', tone: 'suspenseful', scope: 'contained', rating: 'PG-13' }, { genre: 'horror', theme: 'survival', structure: 'survival', tone: 'dark', scope: 'contained', rating: 'R' }] },
  { id: 'superhero', label: 'Superhero origin', note: 'New powers, old problems. Expensive to do well.', pick: [{ genre: 'action', theme: 'superhero', structure: 'hero', tone: 'inspirational', scope: 'epic', rating: 'PG-13', format: 'live' }] },
  { id: 'space', label: 'Space adventure', note: 'A crew, a ship and a long way home. Expensive to do well.', pick: [{ genre: 'scifi', theme: 'space', structure: 'hero', tone: 'suspenseful', scope: 'epic', rating: 'PG-13' }, { genre: 'scifi', theme: 'space', structure: 'ensemble', tone: 'suspenseful', scope: 'epic', rating: 'PG-13' }] },
];

/**
 * Small, complete first films for a studio with little money and no name. Each is an ordinary film with ordinary odds: nothing is discounted,
 * nobody is attached, and everything can be changed before it goes on the slate. `total` is a starting budget, not a price.
 */
export interface Starter { id: string; label: string; note: string; needs: string; total: number; pick: ConceptPrefs }
export const FIRST_FILMS: Starter[] = [
  { id: 'office', label: 'A comedy about one bad office', note: 'One place, a few funny people. It lives or dies by the script.', needs: 'Needs a sharp writer and actors who play well together', total: 2_400_000, pick: { genre: 'comedy', theme: 'workplace', structure: 'buddy', tone: 'feelgood', scope: 'contained', rating: 'PG-13' } },
  { id: 'love', label: 'A love story, just the two of them', note: 'Two leads carry everything. Festivals and critics can help it travel.', needs: 'Needs two actors with chemistry', total: 2_000_000, pick: { genre: 'drama', theme: 'romance', structure: 'romance', tone: 'serious', scope: 'contained', rating: 'PG-13' } },
  { id: 'question', label: 'A mystery with five suspects', note: 'A plot people talk about afterwards. A weak ending sinks it.', needs: 'Needs a careful writer and a steady director', total: 3_000_000, pick: { genre: 'thriller', theme: 'mystery', structure: 'mystery', tone: 'suspenseful', scope: 'contained', rating: 'PG-13' } },
  { id: 'cabin', label: 'A frightening week in the woods', note: 'Loyal fans, tough critics, and a lot of rivals in October.', needs: 'Needs a director with a feel for dread', total: 2_000_000, pick: { genre: 'horror', theme: 'survival', structure: 'survival', tone: 'dark', scope: 'contained', rating: 'R' } },
  { id: 'true', label: 'A true story, told by the people in it', note: 'The cheapest of these, and the smallest crowd. Good reviews matter most.', needs: 'Needs a patient director', total: 900_000, pick: { genre: 'documentary', theme: 'music', structure: 'portrait', tone: 'inspirational', scope: 'contained', rating: 'PG' } },
];
