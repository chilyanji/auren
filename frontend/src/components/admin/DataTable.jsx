import './Admin.css';

/**
 * @param columns [{ key, label, align?, render? }]
 * @param rows    array of records
 * @param rowKey  function returning a stable key per row
 */
export default function DataTable({
  columns, rows, rowKey, loading, empty = 'Nothing here yet.',
}) {
  if (loading) return <p className="dt-loading">Loading…</p>;
  if (!rows?.length) return <p className="dt-empty">{empty}</p>;

  return (
    <div className="dt-wrap">
      <table className="dt-root">
        <thead>
          <tr>
            {columns.map((c) => (
              <th key={c.key} className={c.align ? `is-${c.align}` : undefined}>{c.label}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={rowKey(row)}>
              {columns.map((c) => (
                <td key={c.key} className={c.align ? `is-${c.align}` : undefined}>
                  {c.render ? c.render(row) : row[c.key]}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function Pager({ meta, onPage }) {
  if (!meta || meta.totalPages <= 1) return null;
  return (
    <div className="ad-pager">
      <span>
        Page {meta.page} of {meta.totalPages} · {meta.total} total
      </span>
      <div className="ad-pager-btns">
        <button type="button" disabled={meta.page <= 1} onClick={() => onPage(meta.page - 1)}>
          Previous
        </button>
        <button type="button" disabled={meta.page >= meta.totalPages} onClick={() => onPage(meta.page + 1)}>
          Next
        </button>
      </div>
    </div>
  );
}
