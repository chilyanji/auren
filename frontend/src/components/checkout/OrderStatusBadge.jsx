import { ORDER_STATUS_LABEL, ORDER_STATUS_TONE } from '../../utils/razorpay.js';
import './Checkout.css';

export default function OrderStatusBadge({ status }) {
  return (
    <span className={`osb-root is-${ORDER_STATUS_TONE[status] ?? 'wait'}`}>
      {ORDER_STATUS_LABEL[status] ?? status}
    </span>
  );
}
