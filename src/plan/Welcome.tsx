import { Icon } from '../ui/icons.tsx'
import { ImportForm } from './ImportForm.tsx'
import { newPlan, type Plan } from './plan.ts'

/** The whole page while there's no plan: start one, or import one. */
export function Welcome({ onPlan }: { onPlan: (plan: Plan) => void }) {
  return (
    <section className="panel welcome">
      <h2>No raid plans yet</h2>
      <p className="muted">Pick your raid's classes and specs, and see which buffs and debuffs they cover.</p>
      <button type="button" className="button-primary" onClick={() => onPlan(newPlan())}>
        <Icon name="plus" /> Start a new plan
      </button>
      <p className="welcome-or muted">or open one someone shared with you</p>
      <ImportForm onImport={onPlan} />
    </section>
  )
}
