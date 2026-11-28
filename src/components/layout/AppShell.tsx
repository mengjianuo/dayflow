import { Link, NavLink, Outlet } from 'react-router-dom';
import { useData } from '../../state/DataContext';
import { useToday } from '../../hooks/useToday';
import { dateParts } from '../../utils/time';

const NAV = [
  { to: '/app', label: 'TODAY', zh: '今日', end: true },
  { to: '/app/calendar', label: 'CALENDAR', zh: '日历' },
  { to: '/app/tasks', label: 'TASKS', zh: '任务' },
  { to: '/app/planner', label: 'PLANNER', zh: '规划' },
  { to: '/app/settings', label: 'SETTINGS', zh: '设置' },
];

export function AppShell() {
  const { data, storageWarning, dismissStorageWarning } = useData();
  const today = useToday();
  const parts = dateParts(today);

  return (
    <div className="df-app">
      <header className="df-topbar">
        <Link className="df-wordmark" to="/app" aria-label="DAYFLOW 首页">
          <span className="df-wordmark__main">DAYFLOW</span>
          <span className="df-wordmark__reg">®</span>
          <span className="df-wordmark__sub">TIME SYSTEM / 时间系统</span>
        </Link>

        <nav className="df-nav" aria-label="主导航">
          {NAV.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) => `df-nav__link ${isActive ? 'is-active' : ''}`}
            >
              <span>{item.label}</span>
              <em>{item.zh}</em>
            </NavLink>
          ))}
        </nav>

        <div className="df-topbar__meta">
          <span className="df-topbar__date">
            {parts.day} {parts.monthShort} {parts.year}
          </span>
          <span className="df-topbar__local">LOCAL / 本地</span>
        </div>
      </header>

      {storageWarning ? (
        <div className="df-banner df-banner--warn">
          <span>{storageWarning}</span>
          <button type="button" onClick={dismissStorageWarning} aria-label="关闭警告">
            ×
          </button>
        </div>
      ) : null}

      {data.meta.sampleDataLoaded ? (
        <div className="df-banner df-banner--sample">
          <span>SAMPLE DATA LOADED / 示例数据已载入</span>
          <Link to="/app/settings">MANAGE / 管理</Link>
        </div>
      ) : null}

      <main className="df-main">
        <Outlet />
      </main>

      <nav className="df-bottom-nav" aria-label="移动端导航">
        {NAV.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            className={({ isActive }) => `df-bottom-nav__link ${isActive ? 'is-active' : ''}`}
          >
            <span>{item.label}</span>
            <em>{item.zh}</em>
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
