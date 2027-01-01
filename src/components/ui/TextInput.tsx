'use client';

import { useFieldControl } from './fieldContext';

type TextInputProps = {
  error?: boolean;
  className?: string;
} & React.InputHTMLAttributes<HTMLInputElement>;

export const TextInput = ({ error = false, className = '', ...rest }: TextInputProps) => {
  const { invalid, describedBy } = useFieldControl(rest.id, error);
  return (
    <input
      aria-describedby={describedBy}
      {...rest}
      aria-invalid={invalid || undefined}
      className={[
        'h-11 w-full rounded-xl border bg-app-panel px-3.5 text-[16px] text-app-ink sm:h-10 sm:text-[14px]',
        'placeholder:text-app-muted transition-colors duration-200 outline-none',
        'focus-visible:ring-2 focus-visible:ring-app-accent focus-visible:ring-offset-0',
        invalid
          ? 'border-app-danger focus-visible:ring-app-danger'
          : 'border-app-line hover:border-app-muted',
        className,
      ].join(' ')}
    />
  );
};
