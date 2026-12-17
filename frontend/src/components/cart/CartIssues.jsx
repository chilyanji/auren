import { AlertTriangle, Info, TrendingDown } from 'lucide-react';
import './CartIssues.css';

/* The four issue codes the server emits. price_changed splits by direction —
   a price drop is good news and should not look like a warning. */
const STYLE = {
  unavailable:      { cls: 'warn', Icon: AlertTriangle },
  out_of_stock:     { cls: 'warn', Icon: AlertTriangle },
  quantity_reduced: { cls: 'note', Icon: Info },
  price_changed:    { cls: 'note', Icon: Info },
};

export default function CartIssues({ issues }) {
  if (!issues?.length) return null;

  return (
    <ul className="ci-root" role="status" aria-live="polite">
      {issues.map((issue, i) => {
        const dropped = issue.type === 'price_changed' && issue.to < issue.from;
        const { cls, Icon } = STYLE[issue.type] ?? STYLE.quantity_reduced;
        const Glyph = dropped ? TrendingDown : Icon;

        return (
          <li key={`${issue.sku}-${issue.type}-${i}`} className={`ci-item is-${dropped ? 'good' : cls}`}>
            <Glyph size={15} strokeWidth={1.6} />
            <span>{issue.message}</span>
          </li>
        );
      })}
    </ul>
  );
}
