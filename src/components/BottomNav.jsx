import { Link, useLocation } from 'react-router-dom'
import './BottomNav.css'

export default function BottomNav() {
  const location = useLocation()

  return (
    <div className="bottom-nav">
      <Link 
        to="/" 
        className={`nav-item ${location.pathname === '/' ? 'active' : ''}`}
      >
        <span className="nav-icon">🏠</span>
        <span className="nav-label">家計簿</span>
      </Link>
      <Link 
        to="/simulator" 
        className={`nav-item ${location.pathname === '/simulator' ? 'active' : ''}`}
      >
        <span className="nav-icon">🧮</span>
        <span className="nav-label">手取り計算</span>
      </Link>
      <Link 
        to="/life-plan" 
        className={`nav-item ${location.pathname === '/life-plan' ? 'active' : ''}`}
      >
        <span className="nav-icon">📈</span>
        <span className="nav-label">ライフプラン</span>
      </Link>
      <Link 
        to="/assets" 
        className={`nav-item ${location.pathname === '/assets' ? 'active' : ''}`}
      >
        <span className="nav-icon">📊</span>
        <span className="nav-label">資産管理</span>
      </Link>
    </div>
  )
}
