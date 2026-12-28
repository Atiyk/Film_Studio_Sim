import type { ReactNode } from 'react';
import { back } from '../router';
import { IconButton } from './ui';

export const Back = ({ to, title, children }: { to: string; title?: ReactNode; children?: ReactNode }) => (
  <header className="pagehead">
    <div style={{ marginLeft: -8 }}><IconButton name="left" label="Back" onClick={() => back(to)} /></div>
    {title && <h1 className="grow">{title}</h1>}
    {children}
  </header>
);
