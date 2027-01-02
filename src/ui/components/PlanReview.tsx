import { useState } from 'react';
import { holdCost, holdProject, keepBudget, MAX_BUDGET, revisionBlock, setBudgetTotal } from '../../engine/commands';
import { ADAPT } from '../../engine/config/revisions';
import { player } from '../../engine/core';
import { planCheck, reachFor } from '../../engine/insight/readiness';
import { roughCost, scaleWord } from '../../engine/insight/scale';
import { MIN_BUDGET, usualBudget } from '../../engine/systems/budget';
import type { Film } from '../../engine/types';
import { usd } from '../format';
import { genreName, themeName } from '../lib';
import { go } from '../router';
import { act, useGame } from '../store';
import { Revise } from '../screens/film/Script';
import { Button, Confirm, KV, MoneyInput } from './ui';

const CAME: Partial<Record<Film['source'], string>> = { screenplay: 'A finished screenplay', pitch: 'A pitch. The script is still to be written', book: 'The rights to a book. The script is still to be written', graphic: 'The rights to a graphic novel. The script is still to be written', remake: 'Remake rights. The script is still to be written', turnaround: 'A script another studio let go' };

/**
 * A budget nobody has chosen yet: the one a script arrived with, or the one left over from before the story changed size. It says what was bought, what such
 * a film usually costs and what there is, and lets the player settle the figure here. With a plan that fits it is a note beside the work and stops nothing.
 */
export function PlanReview({ f }: { f: Film }) {
  const { s } = useGame();
  const check = planCheck(s, f);
  const [sum, setSum] = useState<number | null>(null);
  const [adapt, setAdapt] = useState(false);
  const [hold, setHold] = useState(false);
  if (!f.unset || f.authorized === null || !['concept', 'packaging'].includes(f.stage) || (f.unset === 'resized' && !check)) return null;
  const [low, high] = roughCost(f);
  const figure = sum ?? check?.suggest ?? (check ? usualBudget(s, f) : f.authorized);
  const bought = f.unset === 'bought';
  const canAdapt = f.stage === 'packaging' && f.directorId === null && f.characters.every((c) => c.actorId === null) && ADAPT.some((x) => !revisionBlock(f, x));
  const toHold = holdCost(s, f);
  const save = () => { if (act((g) => (figure === f.authorized ? keepBudget(g, f.id) : setBudgetTotal(g, f.id, figure)), `${usd(figure)} approved for ${f.title}.`)) setSum(null); };
  return (
    <section id="part-plan" className="panel pad stack plan-review" aria-label={bought ? 'What you bought' : 'The budget after the new draft'}>
      <h2>{bought ? 'What you bought' : 'The story changed size'}</h2>
      <div className="two">
        <KV items={[
          bought && ['Material', CAME[f.source] ?? 'A script'],
          bought && ['Kind of film', `${genreName(f)}, ${themeName(f).toLowerCase()}`],
          bought && !!f.following && ['Built-in audience', `${f.following} of 100`],
          ['Made as', `${f.format === 'animation' ? 'Animation' : `Live action. ${scaleWord(f)}`}, ${f.runtime} minutes`],
          ['Rough cost to make', `${usd(low)} to ${usd(high)}`],
          bought && ['Paid for the rights', usd(f.costs.rights)],
          [bought ? 'Budget it came with' : 'Budget you approved before', usd(f.authorized)],
          ['Cash', usd(player(s).cash)],
          ['You could put into it', usd(reachFor(s, f))],
        ]} />
        <div className="stack">
          <MoneyInput label="Budget to make it" value={figure} min={MIN_BUDGET} max={MAX_BUDGET} onChange={setSum} hint={check ? (check.suggest !== null ? `A figure to start from that the story fits and you could pay${check.suggest > check.reach ? ' with investors in it' : ''}. Type any other.` : 'This story needs more than you can find today. A smaller version, or waiting, would change that.') : 'Advertising is separate. You can change this until the greenlight.'} />
          <div className="actions">
            <Button kind={check ? 'primary' : ''} small={!check} tour="plan-approve" onClick={save}>Approve {usd(figure)}</Button>
            {canAdapt && <Button small={!check} onClick={() => setAdapt(true)}>Change the size of the story</Button>}
            {check && <Button onClick={() => (toHold > 0 ? setHold(true) : act((g) => holdProject(g, f.id), `${f.title} is on hold.`) && go('projects', 'development'))}>Put on hold</Button>}
            {check && figure !== f.authorized && <Button kind="quiet" onClick={() => act((g) => keepBudget(g, f.id), 'The budget stays as it is.')}>Keep {usd(f.authorized)}</Button>}
          </div>
        </div>
      </div>
      {adapt && <Revise f={f} adapt onClose={() => setAdapt(false)} />}
      {hold && <Confirm title={`Put ${f.title} on hold?`} yes={`Pay ${usd(toHold)} and hold`} onClose={() => setHold(false)} onYes={() => { if (act((g) => holdProject(g, f.id), `${f.title} is on hold.`)) go('projects', 'development'); }}><p>Everyone who has signed is let go with a tenth of their fee, and they will remember it.</p></Confirm>}
    </section>
  );
}
