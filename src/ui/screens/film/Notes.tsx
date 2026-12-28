import type { ReactNode } from 'react';
import { cx } from '../../components/ui';

export interface NoteLine {
  key: string;
  label: string;
  word: string;
  tone: '' | 'good' | 'warn' | 'bad';
  note: string;
}
/** Professional opinions: what was judged, the verdict, and one line of reasoning. */
export const Notes = ({ list, after }: { list: NoteLine[]; after?: ReactNode }) => (
  <div className="stack s12">
    <dl className="notes">
      {list.map((x) => (
        <div key={x.key}>
          <dt>{x.label}</dt>
          <dd className={cx('strong', x.tone)}>{x.word}</dd>
          <dd className="small dim">{x.note}</dd>
        </div>
      ))}
    </dl>
    {after}
  </div>
);
