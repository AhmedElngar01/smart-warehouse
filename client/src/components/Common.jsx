export function Table({ columns, rows, empty = 'No records' }) {
  return <div className="table-wrap"><table><thead><tr>{columns.map(c => <th key={c}>{c}</th>)}</tr></thead>
    <tbody>{rows.length ? rows.map((row,i) => <tr key={row.id || i}>{columns.map(c => <td key={c}>{String(row[c] ?? '')}</td>)}</tr>) :
      <tr><td colSpan={columns.length}>{empty}</td></tr>}</tbody></table></div>;
}

export function StatusBadge({ status }) { return <span className={`badge ${String(status).toLowerCase()}`}>{status}</span>; }
export function ErrorBox({ error }) { return error ? <div className="error" role="alert" aria-live="assertive">{error}</div> : null; }
