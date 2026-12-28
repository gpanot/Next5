import { Sparkles } from 'lucide-react';
import { AppButton } from '../../../ui/AppButton';

type Props = { suggesting: boolean; onSuggest: () => void; again?: boolean };

/** Asks the AI for photo sets: the main step at first (`again` off), a quiet way to get other sets after that. */
export const SuggestButton = ({ suggesting, onSuggest, again = false }: Props) => (
  <AppButton className="min-h-11" size={again ? 'md' : 'lg'} variant={again ? 'secondary' : 'primary'} loading={suggesting} onClick={onSuggest} iconLeft={<Sparkles aria-hidden className="h-4 w-4" />}>
    {suggesting ? 'Checking your photos…' : 'Suggest photos'}
  </AppButton>
);
