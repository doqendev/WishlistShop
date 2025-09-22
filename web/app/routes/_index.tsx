import type { MetaFunction } from "@remix-run/node";
import { Link } from "@remix-run/react";
import stylesUrl from "../styles.css?url";

export const meta: MetaFunction = () => [{ title: "Wishlist Admin" }];
export const links = () => [{ rel: "stylesheet", href: stylesUrl }];

export default function Index() {
  return (
    <div className="container">
      <h1>Wishlist Admin</h1>
      <p className="badge">Starter</p>
      <div className="card" style={{marginTop: '1rem'}}>
        <h2>What’s here</h2>
        <ul>
          <li>Minimal Remix admin app</li>
          <li>Theme app extension for storefront wishlist</li>
        </ul>
        <Link to="/wishlist">Go to Wishlist</Link>
      </div>
    </div>
  );
}