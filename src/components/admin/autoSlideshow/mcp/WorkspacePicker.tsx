import type { ConnectWorkspace } from './connectApi';

type Props = { workspaces: readonly ConnectWorkspace[]; value: string | null; onChange: (id: string) => void };

/** Which workspace the chat app plans for. About 4 rows, then it scrolls: Allow stays in reach however many there are. */
export const WorkspacePicker = ({ workspaces, value, onChange }: Props) => (
  <fieldset className="min-w-0">
    <legend className="mb-2 text-[13px] font-medium text-app-ink">Use with</legend>
    <div className="flex max-h-64 flex-col gap-2 overflow-y-auto overscroll-contain">
      {workspaces.map((w) => (
        <label key={w.id} className="flex min-h-11 cursor-pointer shrink-0 items-center gap-3 rounded-xl border border-app-line px-3 py-2 transition-colors duration-200 hover:bg-app-sunken has-[:checked]:border-app-cta has-[:checked]:bg-app-sunken">
          <input type="radio" className="h-4 w-4 shrink-0 accent-app-cta" name="workspace" value={w.id} checked={value === w.id} onChange={() => onChange(w.id)} />
          <span className="min-w-0">
            <span className="block truncate text-[14px] font-medium text-app-ink">{w.name}</span>
            {w.note && w.note !== w.name && <span className="block truncate text-[12px] text-app-muted">{w.note}</span>}
          </span>
        </label>
      ))}
    </div>
  </fieldset>
);
