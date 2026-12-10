import { NavLink, Link, Outlet } from 'react-router-dom';
import { useLocation } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';

export default function Layout() {
  const { user, logout } = useAuth();
  const location = useLocation();
  const links = user?.role === 'admin'
    ? [
      ['/admin','Overview','01'],
      ['/admin/warehouses','Warehouses','02'],
      ['/admin/employees','Employees','03'],
      ['/admin/catalogue','Products','04'],
      ['/admin/requests','Requests','05']
    ]
    : user?.role === 'supervisor'
      ? [
        ['/supervisor','Overview','01'],
        ['/supervisor/stock','Stock','02'],
        ['/supervisor/workers-activity','Team activity','03'],
        ['/supervisor/other-warehouses','Transfers','04'],
        ['/supervisor/my-requests','My requests','05'],
        ['/supervisor/incoming-requests','Incoming','06'],
        ['/supervisor/worker-requests','Team requests','07'],
        ['/supervisor/suppliers','Suppliers','08'],
        ['/supervisor/purchase-orders','Purchase orders','09']
      ]
      : [['/worker','Stock movement','01']];
  const activeLabel = [...links].reverse().find(([to]) => location.pathname === to || location.pathname.startsWith(`${to}/`))?.[1] || 'Workspace';
  return <div className="app">
    <aside className="sidebar">
      <div className="sidebar-brand">
        <div className="brand-mark small">S</div>
        <div><strong>Stockly</strong><span>Warehouse OS</span></div>
      </div>
      <div className="sidebar-section">Navigation</div>
      <nav>
        {links.map(([to,label,index]) =>
          <NavLink key={to} to={to} end={to==='/admin'||to==='/supervisor'||to==='/worker'}>
            <span className="nav-index">{index}</span><span>{label}</span>
          </NavLink>
        )}
      </nav>
      <div className="sidebar-profile">
        <div className="profile-avatar">{user?.full_name?.slice(0,1).toUpperCase() || 'U'}</div>
        <div className="profile-copy"><strong>{user?.full_name}</strong><span>{user?.role}</span></div>
      </div>
      <button className="logout" onClick={logout}>Sign out</button>
    </aside>
    <main className="workspace">
      <header className="topbar">
        <div><span className="topbar-kicker">{user?.company_name || 'Smart operations'}</span><strong>{activeLabel}</strong></div>
        <Link className="topbar-action" to="/change-password">Change password</Link>
      </header>
      <div className="workspace-content"><Outlet /></div>
    </main>
  </div>;
}
