import { toggleFollow } from '../../engine/commands';
import { follows } from '../../engine/core';
import type { Follow } from '../../engine/types';
import { act, useGame } from '../store';
import { Icon } from './Icon';
import { cx } from './ui';

/** Following only sorts the news. It says nothing to anybody in the industry and shows nothing that was not already public. */
export function FollowButton({ kind, id, name }: { kind: Follow['kind']; id: number; name: string }) {
  const { s } = useGame();
  const on = s.follows.some((x) => x.kind === kind && x.id === id);
  return (
    <button type="button" className="btn sm follow" aria-pressed={on} aria-label={on ? `Stop following ${name}` : `Follow ${name}`} onClick={() => act((g) => toggleFollow(g, kind, id), on ? `You no longer follow ${name}.` : `News about ${name} is marked, and collected under Following.`)}>
      <Icon name={on ? 'check' : 'plus'} size={16} />{on ? 'Following' : 'Follow'}
    </button>
  );
}
/** The same control as a star, for a row in a list. */
export function FollowStar({ id, name }: { id: number; name: string }) {
  const { s } = useGame();
  const on = follows(s, id);
  return <button type="button" className={cx('iconbtn', on && 'starred')} aria-pressed={on} aria-label={`${on ? 'Stop following' : 'Follow'} ${name}`} title={on ? 'Following' : 'Follow'} onClick={() => act((g) => toggleFollow(g, 'talent', id))}><Icon name="star" /></button>;
}
