import { useState } from 'react';
import { href } from '../router';
import { counsel } from '../../engine/insight/counsel';
import { jobOf } from '../../engine/systems/authority';
import { decide, haggleExhibition } from '../../engine/commands';
import { player } from '../../engine/core';
import { onSet } from '../../engine/insight/desk';
import { blocks } from '../../engine/insight/inbox';
import type { Decision, ExhibitionOffer, Job } from '../../engine/types';
import { Flag } from '../components/Attention';
import { Desk } from '../components/Desk';
import { Button, Facts, Sheet, Slider } from '../components/ui';
import { dateShort, num, pct, usd, weeks } from '../format';
import { FilmLink, worldwide } from '../lib';
import { act, useGame } from '../store';

export const Quotes = ({ list }: { list: { text: string; by: string; outlet: string; good: boolean }[] }) => (
  <div className="rows">
    {list.map((q, i) => (
      <figure key={i} className="quote">
        <blockquote style={{ margin: 0 }}><p>{q.text}</p></blockquote>
        <figcaption className="small dim">{q.by}{q.outlet && `, ${q.outlet}`} <span className={q.good ? 'good' : 'bad'}>{q.good ? 'recommends' : 'does not recommend'}</span></figcaption>
      </figure>
    ))}
  </div>
);
export function Closed({ onClose }: { onClose: () => void }) {
  const { s } = useGame();
  const st = player(s);
  const mine = Object.values(s.films).filter((f) => f.studioId === s.playerId && f.release?.weeks.length);
  const best = mine.sort((a, b) => worldwide(b) - worldwide(a))[0];
  return (
    <Sheet title="The studio has closed" onClose={onClose} footer={<Button kind="primary" onClick={onClose}>Look around</Button>}>
      <div className="stack">
        <p>{s.gameOver}</p>
        <Facts items={[['Films released', num(mine.length)], ['Awards', num(mine.reduce((a, f) => a + f.awards.filter((x) => x.won).length, 0))], ['Best run', best ? usd(worldwide(best)) : 'None']]} />
        <p className="dim prose">{st.name} leaves its films behind. You can browse the world it was part of, open an earlier save, or found a new studio from Settings.</p>
      </div>
    </Sheet>
  );
}

/** The questions waiting, those time waits for first. `first` puts one of them in front. */
export function DecisionsSheet({ first = true, onClose }: { first?: boolean | number; onClose: () => void }) {
  const { s } = useGame();
  const at = (d: Decision) => (d.id === first ? 0 : blocks(d) ? 1 : 2);
  const list = s.decisions.slice().sort((a, b) => at(a) - at(b) || a.expires - b.expires || a.id - b.id);
  if (!list.length) return <Sheet title="Decisions" onClose={onClose} footer={<Button kind="primary" tour="carry-on" onClick={onClose}>Done</Button>}><p className="dim">All settled.</p></Sheet>;
  if (onSet(list[0]!)) return <Desk key={list[0]!.id} d={list[0]!} more={list.length - 1} onClose={onClose} />;
  return (
    <Sheet title={list.length === 1 ? 'A decision to make' : `${list.length} decisions to make`} onClose={onClose}>
      <div className="stack s28">{list.map((d) => <DecisionCard key={d.id} d={d} onLeave={onClose} />)}</div>
    </Sheet>
  );
}
/** Where the same work is done by hand, for a proposal that is nearly right. */
const DESK_TAB: Record<Job, string> = { writing: 'script', casting: 'cast', greenlight: 'budget', production: 'budget', marketing: 'release', release: 'release' };
const TAB_NAME: Record<Job, string> = { writing: 'Script', casting: 'Cast', greenlight: 'Budget', production: 'Budget', marketing: 'Release', release: 'Release' };
/** What the production team would do, when the player has asked to be advised. The answer is still theirs. */
export function Counsel({ d }: { d: Decision }) {
  const { s } = useGame();
  const c = counsel(s, d);
  const o = c && d.options.find((x) => x.id === c.pick);
  return o ? <p className="counsel small"><span className="strong">Your team would choose “{o.label}”.</span> {c.why}</p> : null;
}
/** `brief` is for one of several alike, whose shared words have been said once above them. `here` is for one that opens under its own row, which has the title. */
export function DecisionCard({ d, onLeave, brief, here }: { d: Decision; onLeave: () => void; brief?: boolean; here?: boolean }) {
  const { s } = useGame();
  const f = d.filmId !== null ? s.films[d.filmId] : undefined;
  const job = d.kind === 'plan' ? jobOf(d) : null;
  const offer = d.kind === 'extension' ? s.exhibitionOffers.find((o) => o.id === d.data.offerId) : undefined;
  return (
    <article className="stack">
      <div>
        {!brief && !here && <Flag level={blocks(d) ? 'action' : 'important'} />}
        {!here && <h3 className="ask-title">{d.title}</h3>}
        {f && !brief && <div className="small"><FilmLink f={f} /></div>}
      </div>
      {!brief && <p className="prose">{d.body}</p>}
      {d.terms && <dl className="terms">{d.terms.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>}
      <Counsel d={d} />
      <div className="answers" data-tour="decide">
        {d.options.map((o) => (
          <button key={o.id} type="button" className="pick" onClick={() => act((g) => decide(g, d.id, o.id))}>
            <span className="strong">{o.label}</span>
            <span className="small dim">{o.detail}</span>
          </button>
        ))}
      </div>
      {f && job && <div><a className="link small" href={href('film', f.id, DESK_TAB[job])} onClick={onLeave}>Change it yourself on the {TAB_NAME[job]} page</a></div>}
      {offer && offer.status === 'open' && <Counter o={offer} />}
      {!brief && <Until d={d} here={here} />}
    </article>
  );
}
/** How long a question can wait, and what happens if it is left. Time never passes over one that only the player can answer. */
export function Until({ d, here }: { d: Decision; /** It is read on a page, so there is nothing to close. */ here?: boolean | undefined }) {
  const { s } = useGame();
  return <p className="small dim">{blocks(d) ? `Time waits for your answer. ${here ? 'You can look around first.' : 'You can close this and look around first.'}` : `${d.expires <= s.week ? 'Open this week.' : `Open until ${dateShort(s, d.expires)}.`} Without an answer: ${d.options.find((o) => o.id === d.fallback)?.label.toLowerCase()}.`}</p>;
}
/** One counteroffer on screens, share and length, for bookings and extensions alike. */
export function Counter({ o }: { o: ExhibitionOffer }) {
  const [open, setOpen] = useState(false);
  const [screens, setScreens] = useState(Math.round(o.screens * 1.1));
  const [share, setShare] = useState(Math.round(o.share * 100) + 1);
  const [wk, setWk] = useState(o.weeks);
  const [floor, setFloor] = useState(o.floor);
  const held = Math.min(floor, screens);
  if (!open) return <div><Button small icon="swap" onClick={() => setOpen(true)}>Make a counteroffer</Button></div>;
  return (
    <div className="stack">
      <Slider label="Screens" value={screens} min={Math.max(5, Math.round(o.screens * 0.5))} max={Math.round(o.screens * 1.8) + 5} step={o.screens > 400 ? 25 : 5} onChange={setScreens} show={num} />
      <Slider label="Your share of the gross" value={share} min={Math.round(o.share * 100) - 4} max={Math.round(o.share * 100) + 8} onChange={setShare} show={(v) => `${v}%`} />
      <Slider label="Guaranteed run" value={wk} min={1} max={o.weeks + 3} onChange={setWk} show={weeks} />
      <Slider label="Screens they cannot take back" value={held} min={0} max={Math.round(screens * 0.9)} step={o.screens > 400 ? 25 : 1} onChange={setFloor} show={num} note="The run and the screens are separate promises. This is the floor for every guaranteed week." />
      <p className="small dim">You get one counter. They may agree, hold firm, or walk away. Against {num(o.screens)} screens, {pct(o.share, 1)}, {weeks(o.weeks)}, and a floor of {num(o.floor)}.</p>
      <div className="actions"><Button kind="primary" onClick={() => { act((g) => haggleExhibition(g, o.id, { screens, share: share / 100, weeks: wk, floor: held }), (n) => n); setOpen(false); }}>Send counteroffer</Button><Button onClick={() => setOpen(false)}>Cancel</Button></div>
    </div>
  );
}
