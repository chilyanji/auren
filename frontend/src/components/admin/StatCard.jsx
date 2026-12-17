import './Admin.css';

export default function StatCard({ icon: Icon, label, value, sub }) {
  return (
    <div className="sc-root">
      <div className="sc-head">
        {Icon && <Icon size={15} strokeWidth={1.5} />}
        <span className="sc-label">{label}</span>
      </div>
      <p className="sc-value">{value}</p>
      {sub && <p className="sc-sub">{sub}</p>}
    </div>
  );
}
