import { Icon } from '../ui/icons.tsx'
import { newPlan, type Plan } from './plan.ts'

/** The whole page while there's no plan: start one, or open a shared one's link. */
export function Welcome({ onPlan }: { onPlan: (plan: Plan) => void }) {
  return (
    <section className="panel welcome">
      <h2>No raid plans yet</h2>
      <p className="muted">Pick your raid's classes and specs, and see which buffs and debuffs they cover.</p>
      <button type="button" className="button-primary" onClick={() => onPlan(newPlan())}>
        <Icon name="plus" /> Start a new plan
      </button>
      <p className="muted">Got a link to someone's plan? Open it, or paste it in the address bar, and the plan is added here.</p>
    </section>
  )
}
