type Props = {
  /** The step on screen, from 1. The ones before it are done. */
  current: number;
  total: number;
};

/** One bar per step. The first is half as long again as the others: what is already done should look like a good start. */
export const StepBar = ({ current, total }: Props) => (
  <div role="progressbar" aria-label="Setup" aria-valuemin={1} aria-valuemax={total} aria-valuenow={current} aria-valuetext={`Step ${current} of ${total}`} className="flex gap-1.5">
    {Array.from({ length: total }, (_, i) => (
      <span key={i} className={`h-1.5 basis-0 overflow-hidden rounded-full bg-app-line ${i === 0 ? 'grow-[1.5]' : 'grow'}`}>
        <span className={`block h-full rounded-full bg-app-accent transition-[width] duration-300 motion-reduce:transition-none ${i + 1 < current ? 'w-full' : i + 1 === current ? 'w-1/2' : 'w-0'}`} />
      </span>
    ))}
  </div>
);
