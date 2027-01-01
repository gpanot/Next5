'use client';

import { createContext, useContext } from 'react';

type FieldLink = { htmlFor?: string; hasError: boolean; describedBy?: string };

/** Set by Field, so the control inside it is linked to its error or helper text. */
export const FieldContext = createContext<FieldLink | null>(null);

type ControlAria = { invalid: boolean; describedBy?: string };

/** What a control adds to itself when it is the one its Field names (`htmlFor` = its id). */
export const useFieldControl = (id: string | undefined, error: boolean): ControlAria => {
  const field = useContext(FieldContext);
  if (!field || !id || field.htmlFor !== id) return { invalid: error };
  return { invalid: error || field.hasError, describedBy: field.describedBy };
};
