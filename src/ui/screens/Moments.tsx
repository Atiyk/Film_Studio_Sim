import { useEffect, useState } from 'react';
import { synopsisText } from '../../engine/gen/synopsis';
import { READER_ERROR, readerReport } from '../../engine/insight/script';
import type { Film } from '../../engine/types';
import { num, plural } from '../format';
import { href } from '../router';
import { criticQuotes } from '../reviews';
import { cue } from '../sound';
import { moments, useGame } from '../store';
import { Band, Shorter } from '../components/Moment';
import { calm } from '../components/Opening';
import { Button, Sheet } from '../components/ui';
import { Notes } from './film/Notes';
import { Quotes } from './Report';

/** `more` is whether something else is waiting to be read, `leave` closes everything on the way to another page. */
interface Props { f: Film; more: boolean; onClose: () => void; leave: () => void }

/** A draft lands on the desk: how good a reader thinks it is, and the way to everything else they said. */
export function ScriptIn({ f, more, onClose, leave }: Props) {
  const { s } = useGame();
  const report = readerReport(s, f);
  const quality = report.find((x) => x.key === 'quality')!;
  const writer = f.script.writerId !== null ? s.talent[f.script.writerId] : null;
  const notes = report.filter((x) => ['originality', 'coherence', 'risk'].includes(x.key));
  return (
    <Sheet full={moments() !== 'off'} wide title={f.script.drafts > 1 ? 'The new draft is in' : 'The script is in'} onClose={onClose} footer={<div className="actions"><a className="btn primary" data-tour="carry-on" href={href('film', f.id, 'script')} onClick={leave}>Read the report</a><Button onClick={onClose}>{more ? 'Next' : 'Continue'}</Button></div>}>
      <Band f={f} bright={quality.score! >= 64}>
        <h1>{f.title}</h1>
        {writer && <p>Written by {writer.name}. {plural(f.script.drafts, 'draft')}.</p>}
        <div className="opening-hero"><b>{quality.word}</b><span>Quality about {Math.round(quality.score!)} of 100, says the reader. It could be {READER_ERROR} points out either way.</span></div>
      </Band>
      <div className="two" style={{ marginTop: 24 }}>
        <div className="stack"><p className="big-fact">{quality.note}</p>{f.synopsis && <p className="prose dim">{synopsisText(f.synopsis, f.characters)}</p>}</div>
        <div className="panel pad"><Notes list={notes} /></div>
      </div>
      <div style={{ marginTop: 20 }}><Shorter /></div>
    </Sheet>
  );
}
/** The first notices: one critic at a time, then the figure, then what it brought in. */
export function FirstReviews({ f, more, onClose, leave }: Props) {
  const { s } = useGame();
  const quotes = criticQuotes(s, f, 4);
  const [at, setAt] = useState(() => (moments() !== 'full' || calm() ? 99 : 0));
  const q = quotes[at];
  const last = Math.min(3, quotes.length) - 1;
  const r = f.reception!;
  const offers = s.distributionOffers.filter((o) => o.filmId === f.id && o.status === 'open').length;
  useEffect(() => cue('reviews'), []);
  const staged = !!q && at <= last;
  return (
    <Sheet full={moments() !== 'off'} wide title="The reviews are in" onClose={onClose} footer={staged ? (
      <div className="actions"><Button kind="primary" tour="carry-on" onClick={() => setAt(at === last ? 99 : at + 1)}>{at === last ? 'See the score' : 'Next review'}</Button>{at < last && <Button onClick={() => setAt(99)}>Skip to the score</Button>}</div>
    ) : (
      <div className="actions">{f.delegate.release ? null : <a className="btn primary" data-tour="carry-on" href={href('film', f.id, 'release')} onClick={leave}>Plan the release</a>}<Button {...(f.delegate.release ? { kind: 'primary' as const, tour: 'carry-on' } : {})} onClick={onClose}>{more ? 'Next' : 'Continue'}</Button></div>
    )}>
      {staged ? (
        <figure className="one-review" aria-live="polite">
          <p className="dim">{f.title}. Review {at + 1} of {last + 1}</p>
          <blockquote>{q.text}</blockquote>
          <figcaption><span className="strong">{q.by}</span>{q.outlet && `, ${q.outlet}`}. <span className={q.good ? 'good' : 'bad'}>{q.good ? 'Recommends it' : 'Does not recommend it'}</span></figcaption>
        </figure>
      ) : (
        <>
          <Band f={f} bright={r.critics >= 70}>
            <h1>{f.title}</h1>
            <b className="verdict num">{r.critics}<small>%</small></b>
            <p>of {num(r.reviews)} critics recommend it</p>
          </Band>
          <div className="stack s20" style={{ marginTop: 22 }}>
            <p className="big-fact">{f.delegate.release ? 'Your team is arranging the release.' : offers ? `${plural(offers, 'distributor has made an offer', 'distributors have made offers')}.` : 'No distributor has made an offer. You can still release it yourself.'}</p>
            <Quotes list={quotes} />
            <Shorter />
          </div>
        </>
      )}
    </Sheet>
  );
}
