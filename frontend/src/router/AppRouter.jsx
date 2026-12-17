import { BrowserRouter, Routes, Route } from 'react-router-dom';

import { AuthProvider } from '../context/AuthContext.jsx';

import PublicLayout from '../components/layout/PublicLayout.jsx';
import AdminLayout from '../components/layout/AdminLayout.jsx';

import ScrollToTop from '../components/common/ScrollToTop.jsx';
import ProtectedRoute from '../components/common/ProtectedRoute.jsx';

import Home from '../pages/Home.jsx';
import ProductList from '../pages/ProductList.jsx';
import ProductDetail from '../pages/ProductDetail.jsx';
import Cart from '../pages/Cart.jsx';
import NotFound from '../pages/NotFound.jsx';

import Wishlist from '../pages/Wishlist.jsx';
import Checkout from '../pages/Checkout.jsx';
import Account from '../pages/account/Account.jsx';
import Orders from '../pages/account/Orders.jsx';
import OrderDetail from '../pages/account/OrderDetail.jsx';

import Dashboard from '../pages/admin/Dashboard.jsx';
import AdminProducts from '../pages/admin/AdminProducts.jsx';
import AdminProductForm from '../pages/admin/AdminProductForm.jsx';
import AdminOrders from '../pages/admin/AdminOrders.jsx';
import AdminOrderDetail from '../pages/admin/AdminOrderDetail.jsx';
import AdminCustomers from '../pages/admin/AdminCustomers.jsx';
import AdminBrands from '../pages/admin/AdminBrands.jsx';
import AdminCoupons from '../pages/admin/AdminCoupons.jsx';
import Login from '../pages/auth/Login.jsx';
import Register from '../pages/auth/Register.jsx';
import Shipping from '../pages/content/Shipping.jsx';
import Returns from '../pages/content/Returns.jsx';
import Authenticity from '../pages/content/Authenticity.jsx';
import Contact from '../pages/content/Contact.jsx';
import About from '../pages/content/About.jsx';
import Guide from '../pages/content/Guide.jsx';
import Privacy from '../pages/content/Privacy.jsx';
import Terms from '../pages/content/Terms.jsx';
import { CartProvider } from '../context/CartContext.jsx';
import { WishlistProvider } from '../context/WishlistContext.jsx';

export default function AppRouter() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <CartProvider>
          <WishlistProvider>
            <ScrollToTop />
            <Routes>
              {/* ------------------------------------------------------------
                  Public shell. Pathless layout route: contributes nav + footer
                  without consuming a URL segment.
                  ------------------------------------------------------------ */}
              <Route element={<PublicLayout />}>
                <Route path="/" element={<Home />} />

                {/* One component serves the catalogue, every category and search.
                    State comes from useParams + useSearchParams. */}
                <Route path="/shop" element={<ProductList />} />
                <Route path="/shop/:categorySlug" element={<ProductList />} />
                <Route path="/search" element={<ProductList />} />

                <Route path="/product/:slug" element={<ProductDetail />} />
                <Route path="/cart" element={<Cart />} />

                {/* ---- Auth ---- */}
                <Route path="/login" element={<Login />} />
                <Route path="/register" element={<Register />} />

                {/* ---- Signed-in only ---- */}
                <Route element={<ProtectedRoute />}>
                  <Route path="/account"              element={<Account />} />
                  <Route path="/account/orders"       element={<Orders />} />
                  <Route path="/order/:orderNumber"   element={<OrderDetail />} />
                  <Route path="/wishlist"             element={<Wishlist />} />
                  <Route path="/checkout"             element={<Checkout />} />
                </Route>

                {/* ---- Content pages (Phase 12b) ---- */}
                <Route path="/shipping"     element={<Shipping />} />
                <Route path="/returns"      element={<Returns />} />
                <Route path="/authenticity" element={<Authenticity />} />
                <Route path="/contact"      element={<Contact />} />
                <Route path="/about"        element={<About />} />
                <Route path="/guide"        element={<Guide />} />
                <Route path="/privacy"      element={<Privacy />} />
                <Route path="/terms"        element={<Terms />} />
              </Route>

              {/* ------------------------------------------------------------
                  Admin. Guard wraps the layout, so an unauthorised user never
                  sees the shell. The server enforces this independently.
                  ------------------------------------------------------------ */}
              <Route element={<ProtectedRoute requireAdmin />}>
                <Route path="/admin" element={<AdminLayout />}>
                  <Route index                      element={<Dashboard />} />
                  {/* "products/new" is registered BEFORE "products/:id",
                      otherwise /admin/products/new matches the id route
                      and the form tries to load a product called "new". */}
                  <Route path="products"            element={<AdminProducts />} />
                  <Route path="products/new"        element={<AdminProductForm />} />
                  <Route path="products/:id"        element={<AdminProductForm />} />
                  <Route path="orders"              element={<AdminOrders />} />
                  <Route path="orders/:orderNumber" element={<AdminOrderDetail />} />
                  <Route path="customers"           element={<AdminCustomers />} />
                  <Route path="brands"              element={<AdminBrands />} />
                  <Route path="coupons"             element={<AdminCoupons />} />
                </Route>
              </Route>

              {/* Renders without site chrome. Move it inside PublicLayout above
                  if you would rather keep the nav and footer on a 404. */}
              <Route path="*" element={<NotFound />} />
            </Routes>
          </WishlistProvider>
        </CartProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}