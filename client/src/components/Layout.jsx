import { useCallback, useEffect, useState } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import { useLocation } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { api } from '../api/client';
import ChangePassword from '../pages/ChangePassword';

export default function Layout() {
  const { user, logout } = useAuth();
  const location = useLocation();
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [notificationError, setNotificationError] = useState('');
  const [passwordDialogOpen, setPasswordDialogOpen] = useState(false);
  const userId = user?.id;
  const canViewNotifications = user?.role === 'admin' || user?.role === 'supervisor';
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
  if (Number(user?.company_id) === 2) {
    links.push(['/ai-assistant','AI Assistant','AI']);
  }
  const activeLabel = [...links].reverse().find(([to]) => location.pathname === to || location.pathname.startsWith(`${to}/`))?.[1] || 'Workspace';

  const loadNotifications = useCallback(async () => {
    try {
      const data = await api('/notifications');
      setNotifications(data.notifications);
      setUnreadCount(data.unread_count);
      setNotificationError('');
    } catch (error) {
      setNotificationError(error.message);
    }
  }, []);

  useEffect(() => {
    if (!userId || !canViewNotifications) return undefined;
    loadNotifications();
    const interval = window.setInterval(() => {
      if (document.visibilityState === 'visible') loadNotifications();
    }, 5000);
    return () => window.clearInterval(interval);
  }, [userId, canViewNotifications, loadNotifications]);

  async function markNotificationRead(notification) {
    if (notification.read_at) return;
    try {
      await api(`/notifications/${notification.id}/read`, { method: 'PATCH' });
      setNotifications(current => current.map(item =>
        item.id === notification.id ? { ...item, read_at: new Date().toISOString() } : item
      ));
      setUnreadCount(count => Math.max(0, count - 1));
      setNotificationError('');
    } catch (error) {
      setNotificationError(error.message);
    }
  }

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
        <div className="topbar-tools">
          {canViewNotifications && <div className="notification-wrap">
            <button
              className="notification-trigger"
              type="button"
              aria-label={`Notifications, ${unreadCount} unread`}
              aria-expanded={notificationsOpen}
              onClick={() => {
                const nextOpen = !notificationsOpen;
                setNotificationsOpen(nextOpen);
                setNotificationError('');
                if (nextOpen) loadNotifications();
              }}
            >
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18 9a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/></svg>
              {unreadCount > 0 && <span className="notification-count">{unreadCount > 9 ? '9+' : unreadCount}</span>}
            </button>
            {notificationsOpen && <section className="notification-panel" aria-label="Notifications">
              <div className="notification-panel-header">
                <strong>Notifications</strong>
                <span>{unreadCount} unread</span>
              </div>
              {notificationError && <p className="notification-error">{notificationError}</p>}
              {notifications.length ? <div className="notification-list">
                {notifications.map(notification => <button
                  type="button"
                  className={`notification-item${notification.read_at ? '' : ' unread'}`}
                  key={notification.id}
                  onClick={() => markNotificationRead(notification)}
                >
                  <span className="notification-dot"/>
                  <span className="notification-copy">
                    <strong>{notification.product_name} reached its minimum stock level</strong>
                    <span>{notification.quantity} remaining · minimum {notification.min_stock}</span>
                    <span>{notification.warehouse_name} · {new Date(notification.created_at).toLocaleString()}</span>
                  </span>
                </button>)}
              </div> : <p className="notification-empty">No stock alerts yet.</p>}
            </section>}
          </div>}
          <button className="topbar-action" type="button" onClick={() => setPasswordDialogOpen(true)}>Change password</button>
          {passwordDialogOpen && <ChangePassword
            onDismiss={() => setPasswordDialogOpen(false)}
            onComplete={() => setPasswordDialogOpen(false)}
          />}
        </div>
      </header>
      <div className="workspace-content"><Outlet /></div>
    </main>
  </div>;
}
