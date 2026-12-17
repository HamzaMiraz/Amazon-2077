import { X } from 'lucide-react'
import { type ReactNode, useState } from 'react'
import { restock } from '../lib/api'
import { duplicateRequests, type LabResult, missingKey, tamperedCart } from '../lib/labTests'
import { lab, useLab } from '../state/lab'
import { useShop } from '../state/shop'

function statusColor(status: number | null) {
  if (status === null) return 'bg-white/15 text-white'
  if (status === 201) return 'bg-[#7fe0b0] text-ink'
  if (status === 200) return 'bg-[#a9d3ff] text-ink'
  if (status === 409) return 'bg-accent text-ink'
  return 'bg-[#ff9aa3] text-ink'
}

async function resetStock(): Promise<LabResult> {
  await restock()
  return { passed: true, title: 'Done', summary: 'Demo stock is back to its starting numbers.' }
}

/** Stays open beside the shop, so the effect of a switch can be watched on the real checkout. */
export function LabDrawer() {
  const { slowNetwork, dropNextResponse, log } = useLab()
  const { refresh } = useShop()
  const [running, setRunning] = useState<string | null>(null)
  const [result, setResult] = useState<LabResult | null>(null)

  const run = async (name: string, test: () => Promise<LabResult>) => {
    setRunning(name)
    setResult(null)
    try {
      setResult(await test())
    } catch (error) {
      setResult({ passed: false, summary: error instanceof Error ? error.message : 'The test could not run.' })
    } finally {
      setRunning(null)
      void refresh()
    }
  }

  const testButton = (name: string, test: () => Promise<LabResult>, primary = false) => (
    <button
      type="button"
      className={`btn w-full justify-start py-2 text-left leading-tight disabled:opacity-50 ${primary ? 'bg-accent text-ink hover:bg-accent-deep' : 'bg-white/10 hover:bg-white/20'}`}
      disabled={running !== null}
      onClick={() => void run(name, test)}
    >
      {running === name ? 'Running…' : name}
    </button>
  )

  return (
    <aside aria-label="Reliability Lab" className="fixed inset-y-0 right-0 z-30 flex w-full flex-col overflow-y-auto bg-ink text-white sm:w-[400px]">
      <div className="flex items-start justify-between px-5 pt-5">
        <div>
          <h2 className="display text-2xl">Reliability Lab</h2>
          <p className="mt-1.5 text-sm leading-snug text-white/75">Try to make the shop create a duplicate order.</p>
        </div>
        <button
          type="button"
          className="btn w-11 bg-white/10 px-0 hover:bg-white/20"
          onClick={() => lab.set({ open: false })}
          aria-label="Close Reliability Lab"
        >
          <X size={20} aria-hidden />
        </button>
      </div>

      <Section title="Your next checkout">
        <Toggle
          checked={slowNetwork}
          onChange={(v) => lab.set({ slowNetwork: v })}
          label="Simulate Slow Network (3s delay)"
          hint="Click Place Order as often as you like while it waits."
        />
        <Toggle
          checked={dropNextResponse}
          onChange={(v) => lab.set({ dropNextResponse: v })}
          label="Lose the next response"
          hint="The order is saved, but the connection drops before the answer arrives."
        />
      </Section>

      <Section title="Attack the API directly">
        {testButton('Simulate Raw Duplicate API Request (Bypass UI Button Lock)', duplicateRequests, true)}
        {testButton('Reuse a key with a changed cart', tamperedCart)}
        {testButton('Send an order without a key', missingKey)}
        <p className="text-sm leading-snug text-white/75">The first two each place one real test order, which then shows in My Orders.</p>
        {result && (
          <div role="status" data-testid="lab-result" className={`rounded-[10px] px-4 py-3 text-ink ${result.passed ? 'bg-[#7fe0b0]' : 'bg-[#ff9aa3]'}`}>
            <p className="font-bold">{result.title ?? (result.passed ? 'Protected' : 'Not as expected')}</p>
            <p className="leading-snug">{result.summary}</p>
          </div>
        )}
      </Section>

      <Section title="HTTP response log">
        {log.length === 0 ? (
          <p className="text-sm text-white/75">Every POST /api/orders request will be listed here.</p>
        ) : (
          <ol className="space-y-3" data-testid="lab-log">
            {log.map((entry) => (
              <li key={entry.id} className="grid grid-cols-[3.25rem_1fr] gap-3 text-sm leading-snug">
                <span className={`tnum h-6 rounded-md text-center leading-6 font-bold ${statusColor(entry.status)}`}>{entry.status ?? 'Lost'}</span>
                <span className="min-w-0">
                  <span className="block">{entry.label}</span>
                  <span className="tnum block text-white/65">
                    {entry.source}, {entry.ms} ms, {entry.key ? `key ${entry.key.slice(0, 8)}` : 'no key'}
                  </span>
                </span>
              </li>
            ))}
          </ol>
        )}
        <div className="flex gap-2 pt-1">
          <button type="button" className="btn bg-white/10 text-sm hover:bg-white/20" onClick={() => lab.set({ log: [] })}>
            Clear log
          </button>
          <button
            type="button"
            className="btn bg-white/10 text-sm hover:bg-white/20 disabled:opacity-50"
            disabled={running !== null}
            onClick={() => void run('restock', resetStock)}
          >
            Reset demo stock
          </button>
        </div>
      </Section>
    </aside>
  )
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-3 px-5 pt-6 last:pb-8">
      <h3 className="font-semibold text-accent">{title}</h3>
      {children}
    </section>
  )
}

function Toggle({ checked, onChange, label, hint }: { checked: boolean; onChange: (v: boolean) => void; label: string; hint: string }) {
  return (
    <label className="relative grid grid-cols-[1fr_auto] items-start gap-4">
      <span>
        <span className="block leading-snug font-medium">{label}</span>
        <span className="block text-sm leading-snug text-white/75">{hint}</span>
      </span>
      <input type="checkbox" role="switch" className="peer sr-only" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span
        aria-hidden
        className="relative mt-0.5 h-6 w-11 rounded-full bg-white/25 transition-colors peer-checked:bg-accent peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-accent after:absolute after:top-1 after:left-1 after:h-4 after:w-4 after:rounded-full after:bg-white after:transition-transform peer-checked:after:translate-x-5 peer-checked:after:bg-ink"
      />
    </label>
  )
}
