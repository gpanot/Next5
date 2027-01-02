import { Check, Minus } from 'lucide-react';
import { PLAN_ROWS, type PlanRowValue } from '../../../content/business/pricing';

const Cell = ({ value }: { value: PlanRowValue }) => {
  if (value === true) return <Check role="img" aria-label="Included" className="mx-auto h-4 w-4 text-app-accent" />;
  if (value === false) return <Minus role="img" aria-label="Not included" className="mx-auto h-4 w-4 text-app-muted" />;
  return <span className="font-medium tabular-nums">{value}</span>;
};

export const ComparisonTable = () => (
  <div className="overflow-hidden rounded-2xl border border-app-line bg-app-panel">
    <table className="w-full text-[14px] text-app-ink">
      <caption className="sr-only">What Free and Lifetime include</caption>
      <thead>
        <tr className="border-b border-app-line">
          <th scope="col" className="p-3 text-left font-medium text-app-muted sm:p-4">Compare</th>
          <th scope="col" className="w-[24%] p-3 text-center font-semibold sm:p-4">Free</th>
          <th scope="col" className="w-[28%] p-3 text-center font-semibold sm:p-4">Lifetime</th>
        </tr>
      </thead>
      <tbody>
        {PLAN_ROWS.map((row) => (
          <tr key={row.label} className="border-b border-app-line last:border-0">
            <th scope="row" className="p-3 text-left font-normal sm:p-4">{row.label}</th>
            <td className="p-3 text-center sm:p-4"><Cell value={row.free} /></td>
            <td className="p-3 text-center sm:p-4"><Cell value={row.lifetime} /></td>
          </tr>
        ))}
      </tbody>
    </table>
  </div>
);
