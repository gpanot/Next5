import type { ReactNode } from 'react';
import { focusOnMount } from '../../../lib/focusOnMount';

type StepCardProps = { title: string; sub?: string; children: ReactNode; footer?: ReactNode; /** This card replaced another one after a tap: its title takes the focus. */ focusTitle?: boolean };

export const StepCard = ({ title, sub, children, footer, focusTitle = false }: StepCardProps) => (
  <section className="flex flex-col gap-6 rounded-3xl border border-app-line bg-app-panel p-5 shadow-sm sm:p-8">
    <header className="flex flex-col gap-1.5">
      <h1 ref={focusTitle ? focusOnMount : undefined} tabIndex={focusTitle ? -1 : undefined} className="font-display outline-none text-[30px] font-medium leading-tight text-balance text-app-ink sm:text-[36px]">{title}</h1>
      {sub && <p className="text-[15px] leading-relaxed text-app-muted">{sub}</p>}
    </header>
    {children}
    {footer && <footer className="flex flex-col-reverse gap-3 border-t border-app-line pt-5 sm:flex-row sm:items-center sm:justify-end">{footer}</footer>}
  </section>
);
