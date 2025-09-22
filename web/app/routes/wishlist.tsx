import type { MetaFunction } from "@remix-run/node";
import stylesUrl from "../styles.css?url";
import DataTable from "../components/DataTable";

export const meta: MetaFunction = () => [{ title: "Wishlist Items" }];
export const links = () => [{ rel: "stylesheet", href: stylesUrl }];

const mock = [
  { id: "1", customer: "guest", productId: "123", variantId: "123-1", date: "2025-09-10" },
  { id: "2", customer: "987654321", productId: "987", variantId: "987-2", date: "2025-09-12" },
];

export default function Wishlist() {
  return (
    <div className="container">
      <h1>Wishlist</h1>
      <div className="card" style={{marginTop: '1rem'}}>
        <DataTable rows={mock} />
      </div>
    </div>
  );
}