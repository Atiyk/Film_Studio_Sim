import { linkNames } from '../engine/gen/synopsis';
import { SCHEMA } from '../engine/gen/world';
import type { GameState } from '../engine/types';

type Raw = Record<string, unknown> & { schema?: unknown };
/** Each entry lifts a save from the schema in its key to the next one. Never edit a shipped entry; add another. */
const STEPS: Record<number, (s: Raw) => void> = {
  // 1 -> 2: critics and audiences began grading against recent films.
  1: (s) => {
    const market = s.market as Record<string, unknown>;
    market.standard ??= { craft: 63, crowd: 64 };
  },
  // 2 -> 3: the shared starting world, long-term agreements, roadmaps, exact budgets, two awards seasons.
  // Games begun earlier keep their own world, calendar years and history.
  2: (s) => {
    type Any = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
    const zero = () => [0, 0, 0, 0, 0, 0];
    const each = (x: unknown) => Object.values((x ?? {}) as Record<string, Any>);
    Object.assign(s, { agreements: {}, roadmap: [], listings: [], filmMarket: [], shortlist: [], worldVersion: 0 });
    for (const t of each(s.talent)) t.pact ??= null;
    for (const st of each(s.studios)) {
      st.home ??= 0;
      st.identity.pair ??= {};
      const ai = st.ai as Any | null;
      if (!ai) continue;
      const slate = Number(ai.slate) || 4;
      const mid = Math.exp(Number(ai.budgetMu) || 15);
      const wide = Math.exp((Number(ai.budgetSigma) || 0.6) * 1.6);
      ai.archetype ??= st.tag;
      ai.plan ??= '';
      ai.share ??= 0;
      ai.releases ??= [Math.max(1, Math.round(slate * 0.8)), Math.max(2, Math.round(slate * 1.25))];
      ai.range ??= [Math.round(mid / wide), Math.round(mid * wide)];
      ai.themes ??= [];
      ai.animation ??= 0.08;
      ai.adapt ??= 0.35;
      ai.series ??= 0.35;
    }
    for (const d of each(s.distributors)) {
      d.acquire ??= d.kind === 'major' ? 3 : d.kind === 'specialty' ? 8 : 12;
      d.pickups ??= [];
    }
    for (const f of each(s.films)) {
      f.synopsis = linkNames(f.synopsis, f.characters);
      f.releaseStyle ??= 'return';
      f.origin ??= 0;
      f.people ??= { development: Math.round(f.costs.development), director: Math.round(f.directorFee), cast: f.characters.reduce((a: number, c: Any) => a + Math.round(c.salary), 0) };
      // No budget was ever approved in the old sense, so none is enforced on these films.
      f.authorized ??= null;
      f.tracking ??= [];
      f.forecasts ??= f.expected > 0 && f.release ? [{ week: f.release.week, kind: 'final', opening: Math.round(f.expected), total: 0, domestic: 0, marketing: Math.round(f.campaign?.budget ?? 0), screens: 0, spread: 0.3, why: 'Opening-day estimate.' }] : [];
      f.delegate.writing ??= false;
      if (f.campaign) {
        f.campaign.buzz ??= zero();
        f.campaign.log ??= [];
      }
      for (const a of f.awards) a.show ??= 'lanterns';
    }
    // Runs already under way keep the screens they have; a minimum above that was never promised.
    for (const f of each(s.films)) {
      const now = f.release?.weeks?.[f.release.weeks.length - 1]?.screens;
      for (const b of f.release?.bookings ?? []) b.floor = Math.min(b.floor ?? Math.floor(b.base * 0.55), now && f.stage === 'released' ? now[b.region] : Infinity);
    }
    for (const o of s.exhibitionOffers as Any[]) {
      o.floor ??= Math.floor(o.screens * 0.55);
      o.limitFloor ??= 0.7;
    }
    for (const a of s.awards as Any[]) a.show ??= 'lanterns';
    for (const y of s.years as Any[]) {
      y.distGross ??= {};
      y.distFilms ??= {};
      y.genreGross ??= [0, 0, 0, 0, 0, 0, 0, 0];
      y.genreFilms ??= [0, 0, 0, 0, 0, 0, 0, 0];
    }
    const m = s.market as Any;
    m.genreDrift ??= m.genre.map(() => 0);
    m.themeTarget ??= m.theme.map(() => 1);
    m.themeDrift ??= m.theme.map(() => 0);
    m.told ??= m.genre.map(() => -999);
    for (const h of m.history) h.theme ??= m.theme.map(() => 1);
  },
  // 3 -> 4: three difficulties, release types, campaign moments, payroll, loans, series metrics, kept accounts and yearbooks.
  // Cash, standing, contracts and results stay exactly as they were.
  3: (s) => {
    type Any = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
    const each = (x: unknown) => Object.values((x ?? {}) as Record<string, Any>);
    const now = s.week as number;
    s.difficulty = ({ relaxed: 'easy', standard: 'normal', tough: 'hard', brutal: 'hard' } as Record<string, string>)[s.difficulty as string] ?? 'normal';
    Object.assign(s, { staff: [], loans: [], books: [], yearbooks: [] });
    const letters = (name: string) => name.split(/\s+/).filter((w) => w && !/^(the|and|of|a|&)$/i.test(w)).map((w) => w[0]).join('').slice(0, 3).toUpperCase() || 'S';
    for (const st of each(s.studios)) {
      st.initials ??= letters(String(st.name));
      st.accent ??= '#ffffff';
      st.recent ??= each(s.films)
        .filter((f) => f.studioId === st.id && f.release?.weeks?.length > 0 && now - f.release.week <= 104)
        .sort((a, b) => a.release.week - b.release.week)
        .map((f) => ({ week: f.release.week, genre: f.genre, theme: f.theme }));
    }
    for (const f of each(s.films)) {
      f.backend ??= [];
      f.backendPaid ??= 0;
      f.releaseType ??= 'wide';
      f.beats ??= f.stage === 'scheduled' || f.stage === 'released' ? { announcement: f.release.week - 20, trailer: Math.min(now, f.release.week - 10) } : {};
      f.brief ??= { budget: null, objective: 'reach' };
      f.delegate.marketing ??= false;
      // Home income is never paid in full before its five years are up, unless the rights were sold.
      if (f.library?.paid > 0 && f.library.total === f.library.paid && now - f.library.start < 250) f.library.sold = true;
      if (f.reception) f.reception.history ??= f.release?.weeks?.length ? [{ week: f.release.week, critics: f.reception.critics, audience: f.reception.audience, fans: f.reception.fans }] : [];
      for (const d of f.deals) d.format ??= 'wide';
    }
    for (const o of s.distributionOffers as Any[]) o.terms.format ??= 'wide';
    for (const fr of each(s.franchises)) {
      fr.awareness ??= Math.round(Math.min(99, Math.max(Number(fr.popularity), Number(fr.loyalty) * 0.8, 5)));
      fr.hype ??= 0;
    }
    // Deals signed before the fee was fixed in advance start from what the person was last paid.
    for (const a of each(s.agreements)) {
      const t = (s.talent as Record<string, Any>)[a.talentId];
      a.base ??= a.kind === 'multi' ? Math.max(2000, Math.round((a.penalty / 0.25) * a.rate) || Number(t?.lastSalary) || 0) : 0;
      a.raise ??= 0;
      a.backend ??= 0;
      a.franchiseId ??= null;
    }
    const kinds: Record<string, string> = { 'Investor money': 'equity', 'Investor share': 'payout', 'Returned to investors': 'payout', 'Interest on credit': 'interest', 'Rescue loan': 'loan', 'Library income sold': 'library' };
    const ledger = s.ledger as Any[];
    for (const e of ledger) e.kind = kinds[e.label] ?? e.kind;
    // Quarterly accounts are rebuilt from the weeks the old ledger still holds, working back from today's cash.
    const books = s.books as Any[];
    const at = (w: number) => ({ year: (s.epoch as number) + Math.floor(w / 52), quarter: Math.min(4, Math.floor((((w % 52) + 52) % 52) / 13) + 1) });
    for (const e of ledger) {
      const { year, quarter } = at(e.week);
      let q = books[books.length - 1];
      if (!q || q.year !== year || q.quarter !== quarter) books.push((q = { year, quarter, open: 0, close: 0, flows: {} }));
      q.flows[e.kind] = (q.flows[e.kind] ?? 0) + e.amount;
    }
    let cash = Number((s.studios as Record<string, Any>)[s.playerId as number]?.cash ?? 0);
    for (const q of books.slice().reverse()) {
      q.close = cash;
      cash -= (Object.values(q.flows) as number[]).reduce((a, x) => a + x, 0);
      q.open = cash;
    }
  },
  // 4 -> 5: departments instead of single hires, rivals that adapt instead of closing, screens that can grow, market research,
  // auditions, competing offers and release-date notices. No cash moves and nobody already closed comes back.
  4: (s) => {
    type Any = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
    const each = (x: unknown) => Object.values((x ?? {}) as Record<string, Any>);
    const me = (s.studios as Record<string, Any>)[s.playerId as number];
    // A person becomes a small team at the pay already agreed. The usual cost of the level starts only when the player changes it.
    const team: Record<string, string> = { coordinator: 'production', casting: 'casting', development: 'development', marketing: 'marketing', distribution: 'distribution', international: 'international' };
    const departments = Object.fromEntries(Object.values(team).map((d) => [d, { level: 0, plan: null, pay: null as number | null }]));
    for (const x of (s.staff ?? []) as Any[]) {
      const d = team[x.role];
      if (d) departments[d] = { level: x.skill >= 75 ? 2 : 1, plan: null, pay: Math.round(x.salary) };
    }
    if (me?.distributorId != null) {
      // The arm used to cost a flat 6.5M a year on top of anyone hired to run it.
      departments.distribution = { level: 3, plan: null, pay: 6_500_000 + (departments.distribution!.pay ?? 0) };
    }
    delete s.staff;
    s.departments ??= departments;
    s.research ??= null;
    s.dateNotices ??= {};
    const settings = (s.settings ??= {}) as Any;
    settings.delegate ??= { writing: false, casting: false, production: false, marketing: false, release: false };
    // The guide is for a first film. A studio that has already released one does not need it opened again.
    settings.guide ??= { on: !each(s.films).some((f) => me && f.studioId === me.id && (f.stage === 'released' || f.stage === 'library')), filmId: null };
    const screens = [50_000, 25_000, 45_000, 15_000, 10_000, 5_000];
    const m = s.market as Any;
    m.screens ??= screens;
    m.building ??= [];
    m.hindsight ??= 1;
    for (const st of each(s.studios)) {
      if (!st.ai) continue;
      st.ai.form ??= 0;
      st.ai.stance ??= 'steady';
      st.ai.rescues ??= 0;
      st.ai.base ??= { slate: st.ai.slate, budgetMu: st.ai.budgetMu, range: [...st.ai.range] };
    }
    for (const f of each(s.films)) {
      f.digitalWhy ??= f.digitalOnly ? 'chosen' : null;
      f.auditions ??= [];
      f.idea ??= null;
    }
    for (const n of each(s.negotiations)) n.rival ??= null;
  },
  // 5 -> 6: creative direction, test screenings, campaign momentum, appetite for a series, continuities and digital windows.
  5: (s) => {
    type Any = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
    const each = (x: unknown) => Object.values((x ?? {}) as Record<string, Any>);
    const zero = () => [0, 0, 0, 0, 0, 0];
    const settings = (s.settings ??= {}) as Any;
    // Nobody is sent back to school. The tutorial can be started from Help and Settings.
    settings.tour ??= { state: 'off', filmId: null, seen: [] };
    delete settings.guide;
    // The survey now keeps only what the market list shows. A fresh one is made the same week, with the same mistakes every time.
    s.research = null;
    s.digitalOffers ??= [];
    s.openings ??= [];
    for (const st of each(s.studios)) st.brand ??= null;
    for (const fr of each(s.franchises)) {
      const rest = Math.max(0, (s.week as number) - fr.lastRelease);
      // Appetite as it would stand after the last release and the time since.
      fr.hunger ??= Math.round((88 - 50 * Math.exp(-rest / 110)) * 10) / 10;
      fr.generation ??= 0;
      for (const c of fr.characters) c.generation ??= 0;
    }
    for (const f of each(s.films)) {
      f.direction ??= 'balanced';
      f.test ??= null;
      f.clash ??= false;
      f.moment ??= null;
      f.generation ??= 0;
      f.window ??= null;
      if (f.campaign) f.campaign.momentum ??= zero();
      if (f.release) {
        f.release.late ??= 0;
        f.release.joined ??= {};
        f.release.swell ??= [0, 0, 0, 0, 0, 0];
      }
      // Films that were already finished when a game began were missing from their makers' lists.
      if (!['finished', 'scheduled', 'released', 'library'].includes(f.stage)) continue;
      for (const id of [...(f.characters ?? []).map((c: Any) => c.actorId), f.directorId ?? null, f.script?.writerId ?? null]) {
        const t = id === null ? null : (s.talent as Record<string, Any>)[id];
        if (t && !t.films.includes(f.id)) t.films.unshift(f.id);
      }
    }
  },
  // 6 -> 7: parts named in series contracts, and a record of what the studio has reached.
  6: (s) => {
    type Any = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
    const each = (x: unknown) => Object.values((x ?? {}) as Record<string, Any>);
    // Contracts signed before parts could be named hold for any part, as they did when they were signed.
    for (const a of each(s.agreements)) a.role ??= null;
    // Filled in quietly from the films themselves the next time a week passes. Nothing that already happened is announced again.
    s.feats ??= null;
    // Nobody wrote down how well known people were back then, so nothing is claimed about it.
    s.found ??= {};
  },
  // 7 -> 8: opening reports kept as they stood.
  7: (s) => {
    type Any = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
    const each = (x: unknown) => Object.values((x ?? {}) as Record<string, Any>);
    for (const f of each(s.films)) {
      // Nobody kept the report of an opening that is already past. The screen shows what the weekly record can still prove.
      if (f.release) f.release.opening ??= null;
      // Nor of who bought the tickets. Films already playing go on as they were, on their public score.
      if (f.reception) f.reception.crowd ??= null;
      f.crossId ??= null;
    }
    // Yearbooks from before the studio had pages of its own keep what they had.
    for (const y of each(s.yearbooks)) y.studio ??= null;
    // Read from the films the next time a week passes. Beliefs nobody wrote down stay unknown.
    s.records ??= null;
    s.views ??= [];
    (s.settings as Any).strategy ??= 'balanced';
    // Who has played each part, put together from the credits. Only the present actor's standing was ever written down.
    for (const fr of each(s.franchises)) {
      const films = (fr.films as number[]).map((id) => (s.films as Record<number, Any>)[id]).filter((f): f is Any => !!f);
      for (const c of fr.characters) {
        if (c.faces) continue;
        c.faces = [];
        for (const f of films) {
          const part = f.characters.find((x: Any) => x.originId === c.id && x.actorId !== null);
          if (!part) continue;
          let face = c.faces.find((x: Any) => x.actorId === part.actorId);
          if (!face) c.faces.push((face = { actorId: part.actorId, films: [], love: null, last: 0 }));
          face.films.push(f.id);
          face.last = f.release?.week ?? fr.lastRelease;
        }
        if (c.actorId === null) continue;
        let now = c.faces.find((x: Any) => x.actorId === c.actorId);
        if (!now) c.faces.push((now = { actorId: c.actorId, films: [], love: null, last: fr.lastRelease }));
        now.love = c.popularity;
      }
    }
  },
  // 8 -> 9: audiences counted in tickets, yearly plans for rivals, and digital services with a limit on what they buy.
  8: (s) => {
    type Any = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
    const each = (x: unknown) => Object.values((x ?? {}) as Record<string, Any>);
    const m = s.market as Any;
    // What people are used to starts from where demand stands today. Nothing pulls it back to the first year.
    m.genreCentre ??= [...(m.genreTarget ?? m.genre ?? [])];
    m.themeCentre ??= [...(m.themeTarget ?? m.theme ?? [])];
    for (const st of each(s.studios)) if (st.ai) st.ai.season ??= { year: -1, begun: 0, spent: 0, films: 0, money: 0 };
    // How many of the latest chapters in a row people loved, read from the films themselves.
    for (const fr of each(s.franchises)) {
      if (fr.run !== undefined) continue;
      fr.run = 0;
      for (const id of fr.films as number[]) {
        const f = (s.films as Record<number, Any>)[id];
        const aud = Number(f?.reception?.audience ?? 0);
        if (!aud) continue;
        const gross = (f!.gross as number[]).reduce((x: number, y: number) => x + y, 0);
        const seen = Math.min(1, Math.max(0, Math.log10(Math.max(1, gross / 40e6)) / 1.2));
        fr.run = aud >= 6.9 ? fr.run + (1 - fr.run) * Math.min(0.5, Math.max(0, (aud - 6.5) * 0.3)) * seen : fr.run * (1 - Math.min(0.85, Math.max(0.05, (7 - aud) * 0.45)));
      }
      fr.run = Math.round(fr.run * 1000) / 1000;
    }
    // Every film opened everywhere at once before territories could be held back.
    for (const f of each(s.films)) {
      if (f.release) f.release.wait ??= {};
      // A draft in progress was always a plain polish. What earlier ones changed was never written down.
      if (f.script) f.script.log ??= [];
      f.focus ??= f.revision ? { id: 'polish', tone: null } : null;
      f.aim ??= null;
      f.attached ??= [];
      f.held ??= null;
    }
    for (const p of each(s.properties)) p.attached ??= [];
    for (const o of (s.propertyOffers ?? []) as Any[]) o.rival ??= null;
    // What each file and the last survey said about demand stays word for word. Nobody counted competition then, so that column is unknown.
    for (const v of (s.views ?? []) as Any[]) v.crowds ??= null;
    if (s.research) (s.research as Any).crowd ??= null;
    // What the year's films had taken on its last day was not written down, and later tickets cannot be told apart from it.
    for (const y of each(s.yearbooks)) { y.took ??= []; y.over ??= []; y.miss ??= null; }
    s.services ??= { year: -1, films: [0, 0, 0, 0], spent: [0, 0, 0, 0], windows: [0, 0, 0, 0], windowSpent: [0, 0, 0, 0], genres: [[], [], [], []] };
  },
  9: (s) => {
    type Any = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
    const each = (x: unknown) => Object.values((x ?? {}) as Record<string, Any>);
    s.proposals ??= [];
    // What stood out in a year that is over cannot be told apart from what happened to its films afterwards.
    for (const y of each(s.yearbooks)) y.facts ??= [];
    for (const f of each(s.films)) {
      f.homeFirst ??= false;
      // What the market looked like on the day an older film was approved was never written down.
      f.approved ??= null;
      f.lift ??= 1;
      // Slow releases already in theatres had their whole campaign committed. They carry on as planned.
      if (f.release) f.release.build ??= f.releaseType === 'platform' && f.stage === 'released' ? { stage: 'wider', asked: 0, week: s.week, blocked: false } : null;
      // A rival's film that no service bought used to be filed as a digital release, with scores from viewers who never saw it. It was finished and nobody released it.
      // Where a buyer was not written down but money came in, there was a sale, and that stands.
      if (f.digitalOnly && !f.window && !Number(f.receipts) && f.studioId !== s.playerId) {
        f.digitalOnly = false;
        f.digitalWhy = 'unwanted';
        f.stage = 'shelved';
        f.library = null;
        f.release = null;
        const r = f.reception as Any | null;
        if (r) Object.assign(r, { audience: 0, fans: 0, votes: 0, fanVotes: 0, history: [] });
        // Nobody has seen it, so it is on nobody's list of credits and in no year's list of releases.
        for (const p of each(s.talent)) if (p.films?.includes(f.id)) p.films = p.films.filter((x: number) => x !== f.id);
        for (const y of each(s.yearbooks)) if (y.digital?.includes(f.id)) y.digital = y.digital.filter((x: number) => x !== f.id);
      }
    }
  },
  10: (s) => {
    type Any = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
    const each = (x: unknown) => Object.values((x ?? {}) as Record<string, Any>);
    s.follows ??= [];
    // Who met whom over the years was not written down. It is noticed from here on.
    s.rivalries ??= [];
    for (const fr of each(s.franchises)) fr.rest ??= null;
    for (const f of each(s.films)) {
      f.festivals ??= [];
      for (const d of (f.deals ?? []) as Any[]) d.raise ??= null;
      // The rest of that weekend's chart was not kept, and is not guessed at.
      if (f.release?.opening) f.release.opening.weekend ??= null;
    }
    for (const o of (s.distributionOffers ?? []) as Any[]) o.terms.raise ??= null;
    for (const p of (s.proposals ?? []) as Any[]) {
      p.partnerId ??= null;
      p.rival ??= null;
    }
    const st = s.settings as Any | undefined;
    if (st) {
      // A guide nobody had answered yet is off. It can be started in Settings, and one in progress carries on.
      if (!st.tour) st.tour = { state: 'off', filmId: null, seen: [] };
      if (st.tour.state === 'offer') st.tour.state = 'off';
      // Teams in older games were told to go ahead by themselves, and still are.
      st.signoff ??= false;
    }
  },
  11: (s) => {
    type Any = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
    for (const f of Object.values((s.films ?? {}) as Record<string, Any>)) {
      if (f.studioId !== s.playerId) continue;
      // A quarrel that has come up already is this shoot's question.
      if (f.stage === 'shooting' && f.clash) f.asked = true;
      // A film that paid for itself before anybody wrote down when is not news today.
      const spent = Object.values((f.costs ?? {}) as Record<string, number>).reduce((a, b) => a + b, 0);
      if (['released', 'library'].includes(f.stage) && (f.receipts ?? 0) + (f.equity?.amount ?? 0) - (f.investorPaid ?? 0) - (f.backendPaid ?? 0) - spent > 0) f.paidOff = f.release?.weeks?.at(-1)?.week ?? s.week;
    }
  },
  12: (s) => {
    type Any = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
    // No shoot owes the player a question any more, and openings are read where the film is.
    for (const f of Object.values((s.films ?? {}) as Record<string, Any>)) {
      delete f.asked;
      // Teams were never allowed to start a shoot, and still are not until they are told to. How pairs came across on old films was not written down.
      if (f.delegate) f.delegate.greenlight ??= false;
    }
    delete s.openings;
    s.inbox ??= [];
    const st = s.settings as Any | undefined;
    if (st?.delegate) st.delegate.greenlight ??= false;
  },
  // 13 -> 14: one setting for who decides, with three levels, in place of two switches and a sign-off that overruled them.
  13: (s) => {
    type Any = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
    const jobs = ['writing', 'casting', 'greenlight', 'production', 'marketing', 'release'];
    const st = (s.settings ??= {}) as Any;
    const asked = st.signoff === true;
    const auto = st.autoEvents === true;
    // What was done by hand stays by hand. What the team prepared and the player signed is advice. Only what really ran without a question is handed over.
    const read = (d: Any, capped: boolean): Any => Object.fromEntries(jobs.map((j) => [j, j === 'production' && auto ? 'delegate' : d[j] !== true ? 'manual' : asked && (j === 'release' || (j === 'marketing' && !capped)) ? 'recommend' : 'delegate']));
    const studio = read((st.delegate ?? {}) as Any, false);
    st.modes ??= studio;
    delete st.delegate;
    st.hints ??= true;
    delete st.signoff;
    delete st.autoEvents;
    for (const f of Object.values((s.films ?? {}) as Record<string, Any>)) {
      const own = f.delegate as Any | undefined;
      delete f.delegate;
      if (f.modes) continue;
      f.modes = {};
      if (f.studioId !== s.playerId || !own || ['library', 'abandoned'].includes(f.stage)) continue;
      // A film set the same way as the studio follows it. Anything else was a choice about that film.
      const mine = read(own, typeof f.brief?.budget === 'number');
      for (const j of jobs) if (mine[j] !== st.modes[j]) f.modes[j] = mine[j];
      // The team used to ask before it gave up theatres for a service, even with a free hand. It still does on films already in work.
      if (mine.release === 'delegate') f.askHome = true;
    }
  },
  // 14 -> 15: advertising is approved by the player, in shares of one figure. Zero stops meaning "the team decides". A sale to a service has its own date.
  14: (s) => {
    type Any = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
    const split = (broad: number, core: number, prestige: number, abroad: number, momentum: number): Any => ({ broad, core, prestige, abroad, momentum });
    const SPLIT: Record<string, Any> = { reach: split(80, 15, 0, 0, 5), efficient: split(0, 95, 0, 0, 5), international: split(25, 20, 0, 50, 5), prestige: split(0, 15, 75, 0, 10), franchise: split(50, 35, 0, 10, 5) };
    const add = (x: unknown): number => (Array.isArray(x) ? x.reduce((a: number, b) => a + (Number(b) || 0), 0) : 0);
    const ledger = (Array.isArray(s.ledger) ? s.ledger : []) as Any[];
    for (const f of Object.values((s.films ?? {}) as Record<string, Any>)) {
      const was = (f.brief ?? { budget: null }) as Any;
      const { objective, ...rest } = was;
      // The ledger never said which part of a film's marketing was advertising. Counting all of it can only leave less to spend, never more.
      f.adsPaid ??= Math.max(0, Number(f.costs?.marketing) || 0);
      const deals = (Array.isArray(f.deals) ? f.deals : []) as Any[];
      if (f.campaign) f.campaign.funded ??= split(0, 0, 0, 0, 0);
      const mine = f.studioId === s.playerId;
      let budget: number | null = typeof was.budget === 'number' && Number.isFinite(was.budget) ? was.budget : null;
      // A campaign that is already running was agreed to. What it still plans to spend stays approved and nothing beyond it is.
      if (mine && f.campaign && ['finished', 'scheduled', 'released'].includes(f.stage)) {
        const left = Math.max(0, (Number(f.campaign.budget) || 0) - (Number(f.campaign.spent) || 0) - add(deals.map((d) => Math.max(0, (Number(d.marketing) || 0) - (Number(d.marketingSpent) || 0)))));
        budget = Math.max(budget ?? 0, Math.ceil(f.adsPaid + left));
      } else if (budget !== null) budget = Math.max(budget, f.adsPaid);
      // Before a campaign there were only screenings and festival fees, and nobody has approved a figure yet.
      else if (mine && f.stage !== 'library' && f.stage !== 'abandoned') f.adsPaid = 0;
      f.brief = { ...rest, budget, split: rest.split ?? { ...(SPLIT[objective as string] ?? SPLIT.franchise) }, ...(objective === 'franchise' && f.franchiseId != null && !rest.angle ? { angle: 'franchise' } : {}) };
      delete f.askHome;
      // Critics see a film weeks before a service buys it. Only a record of the sale itself dates the release, and without one the film has no exact date.
      if (f.digitalOnly && f.homeWeek === undefined) {
        const sold = f.window?.from ?? ledger.find((e) => e.filmId === f.id && e.label === 'Digital licence')?.week ?? f.library?.start;
        if (typeof sold === 'number') f.homeWeek = sold;
      }
    }
  },
  // 15 -> 16: a script for sale keeps the format and length it was written at. Older offers never said, and every price shown for them assumed a live-action
  // film of 110 minutes, so that is what they are. Films already bought are left exactly as they are, with the budget they have.
  15: (s) => {
    type Any = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
    for (const p of Object.values((s.properties ?? {}) as Record<string, Any>)) {
      p.format ??= 'live';
      p.runtime ??= 110;
    }
    // The shortlist and the people followed in the paper became one list.
    const on = (s.follows ??= []) as Any[];
    for (const id of (s.shortlist ?? []) as number[]) if (!on.some((x) => x.kind === 'talent' && x.id === id)) on.push({ kind: 'talent', id, since: s.week });
    delete s.shortlist;
  },
  // 16 -> 17: what the trade believes is kept beside what the studio's own team says. A studio without a team was reading the trade's view all along, so that is where it goes.
  16: (s) => {
    const r = s.research as { level?: number } | null;
    s.trade = r && r.level === 0 ? r : null;
    if (r && r.level === 0) s.research = null;
  },
};

export class SaveError extends Error {}

/** Runs every step between the shape something was written in and today's. */
export function upgrade(s: Raw): void {
  while ((s.schema as number) < SCHEMA) {
    const step = STEPS[s.schema as number];
    if (!step) throw new SaveError('This save is too old to open.');
    step(s);
    s.schema = (s.schema as number) + 1;
  }
}

/** Brings a parsed save up to date, or explains why it cannot be used. */
export function migrate(raw: unknown): GameState {
  if (!raw || typeof raw !== 'object') throw new SaveError('This file does not contain a saved game.');
  const s = raw as Raw;
  if (typeof s.schema !== 'number') throw new SaveError('This file does not contain a saved game.');
  if (s.schema > SCHEMA) throw new SaveError('This save comes from a newer version of the game.');
  upgrade(s);
  const g = s as unknown as GameState;
  const shape = g.talent && g.studios && g.films && g.rng && g.market && Array.isArray(g.active) && Number.isFinite(g.week) && g.studios[g.playerId];
  if (!shape) throw new SaveError('This save is missing part of its data.');
  return g;
}
