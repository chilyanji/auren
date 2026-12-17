// frontend/scaffold.mjs   —  run:  node scaffold.mjs
import { mkdirSync, writeFileSync, existsSync } from 'node:fs';
import { dirname } from 'node:path';

const files = {

'src/layouts/PublicLayout.jsx': `import { Outlet } from "react-router-dom";

export default function PublicLayout() {
  return (
    <div className="public-layout">
      <header className="public-header">{/* Navbar later */}</header>
      <main className="public-main">
        <Outlet />
      </main>
      <footer className="public-footer">{/* Footer later */}</footer>
    </div>
  );
}
`,

'src/layouts/AdminLayout.jsx': `import { Outlet } from "react-router-dom";

export default function AdminLayout() {
  return (
    <div className="admin-layout">
      <aside className="admin-sidebar">{/* Admin nav later */}</aside>
      <section className="admin-content">
        <Outlet />
      </section>
    </div>
  );
}
`,

'src/components/common/ScrollToTop.jsx': `import { useEffect } from "react";
import { useLocation } from "react-router-dom";

export default function ScrollToTop() {
  const { pathname } = useLocation();

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  return null;
}
`,

'src/components/common/PagePlaceholder.jsx': `export default function PagePlaceholder({ title, phase }) {
  return (
    <section className="page-placeholder">
      <h1>{title}</h1>
      <p>Scheduled for {phase}.</p>
    </section>
  );
}
`,

'src/pages/Home.jsx': `export default function Home() {
  return <h1>Home</h1>;
}
`,

'src/pages/ProductList.jsx': `import { useParams, useSearchParams } from "react-router-dom";

export default function ProductList() {
  const { categorySlug } = useParams();
  const [params] = useSearchParams();

  return (
    <section>
      <h1>{categorySlug ? "Category: " + categorySlug : "Shop"}</h1>
      <pre>{JSON.stringify(Object.fromEntries(params), null, 2)}</pre>
    </section>
  );
}
`,

'src/pages/ProductDetail.jsx': `import { useParams } from "react-router-dom";

export default function ProductDetail() {
  const { slug } = useParams();
  return <h1>Product: {slug}</h1>;
}
`,

'src/pages/Cart.jsx': `export default function Cart() {
  return <h1>Cart</h1>;
}
`,

'src/pages/NotFound.jsx': `import { Link } from "react-router-dom";

export default function NotFound() {
  return (
    <section>
      <h1>404 — page not found</h1>
      <Link to="/">Back to home</Link>
    </section>
  );
}
`,

};

for (const [path, content] of Object.entries(files)) {
  if (existsSync(path)) { console.log(`skip     ${path}`); continue; }
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, content, 'utf8');
  console.log(`created  ${path}`);
}