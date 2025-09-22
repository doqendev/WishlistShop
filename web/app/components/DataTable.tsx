export default function DataTable({ rows }: { rows: any[] }) {
  return (
    <table className="table">
      <thead>
        <tr>
          <th>ID</th><th>Customer</th><th>Product</th><th>Variant</th><th>Date</th>
        </tr>
      </thead>
      <tbody>
        {rows.map(r => (
          <tr key={r.id}>
            <td>{r.id}</td>
            <td>{r.customer}</td>
            <td>{r.productId}</td>
            <td>{r.variantId}</td>
            <td>{r.date}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}