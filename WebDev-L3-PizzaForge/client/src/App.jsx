import { Route, Routes } from 'react-router-dom';
import { SiteLayout } from './components/Layout.jsx';
import { GuestOnly, RequireAdmin, RequireUser } from './components/Guards.jsx';
import Home from './pages/Home.jsx';
import Menu from './pages/Menu.jsx';
import Dashboard from './pages/Dashboard.jsx';
import Builder from './pages/Builder.jsx';
import Cart from './pages/Cart.jsx';
import { OrderDetail, OrdersList } from './pages/Orders.jsx';
import { ForgotPassword, Login, Register, ResetPassword, VerifyEmail } from './pages/Auth.jsx';
import { About, Contact, DevInbox, NotFound, Profile } from './pages/Misc.jsx';
import { AdminLayout, AdminLogin } from './pages/admin/AdminLayout.jsx';
import AdminDashboard from './pages/admin/AdminDashboard.jsx';
import AdminOrders from './pages/admin/AdminOrders.jsx';
import AdminInventory from './pages/admin/AdminInventory.jsx';
import AdminProducts from './pages/admin/AdminProducts.jsx';
import AdminSettings from './pages/admin/AdminSettings.jsx';
import { AdminCategories, AdminCustomers, AdminEmails, AdminReports } from './pages/admin/AdminMisc.jsx';

export default function App() {
  return (
    <Routes>
      {/* Customer site */}
      <Route element={<SiteLayout />}>
        <Route index element={<Home />} />
        <Route path="menu" element={<Menu />} />
        <Route path="build" element={<Builder />} />
        <Route path="cart" element={<Cart />} />
        <Route path="login" element={<GuestOnly><Login /></GuestOnly>} />
        <Route path="register" element={<GuestOnly><Register /></GuestOnly>} />
        <Route path="forgot-password" element={<ForgotPassword />} />
        <Route path="reset-password" element={<ResetPassword />} />
        <Route path="verify-email" element={<VerifyEmail />} />
        <Route path="dev/inbox" element={<DevInbox />} />
        <Route path="about" element={<About />} />
        <Route path="contact" element={<Contact />} />
        <Route path="dashboard" element={<RequireUser><Dashboard /></RequireUser>} />
        <Route path="orders" element={<RequireUser><OrdersList /></RequireUser>} />
        <Route path="orders/:id" element={<RequireUser><OrderDetail /></RequireUser>} />
        <Route path="profile" element={<RequireUser><Profile /></RequireUser>} />
        <Route path="*" element={<NotFound />} />
      </Route>

      {/* Admin panel (separate login & session) */}
      <Route path="admin/login" element={<AdminLogin />} />
      <Route path="admin" element={<RequireAdmin><AdminLayout /></RequireAdmin>}>
        <Route index element={<AdminDashboard />} />
        <Route path="orders" element={<AdminOrders />} />
        <Route path="inventory" element={<AdminInventory />} />
        <Route path="products" element={<AdminProducts />} />
        <Route path="categories" element={<AdminCategories />} />
        <Route path="reports" element={<AdminReports />} />
        <Route path="customers" element={<AdminCustomers />} />
        <Route path="emails" element={<AdminEmails />} />
        <Route path="settings" element={<AdminSettings />} />
      </Route>
    </Routes>
  );
}
