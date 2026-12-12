import { useEffect, useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';

import {
    Activity,
    Building2,
    CalendarClock,
    ClipboardList,
    Clock3,
    FileText,
    HeartHandshake,
    LayoutDashboard,
    LogOut,
    Menu,
    Settings,
    Stethoscope,
    Users,
    X,
    UserRound,
} from 'lucide-react';

import { apiGet, apiPost } from '../services/api';
import { unwrapData } from '../utils/unwrap';
import './AdminLayout.css';

const navGroups = [
    {
        heading: 'Tổng quan',
        items: [{ to: '/admin/dashboard', label: 'Thống kê', icon: LayoutDashboard }],
    },
    {
        heading: 'Vận hành & Nhân sự',
        items: [
            { to: '/admin/users', label: 'Tài khoản', icon: Users },
            { to: '/admin/doctors', label: 'Bác sĩ', icon: Stethoscope },
            { to: '/admin/working-hours', label: 'Lịch làm việc', icon: Clock3 },
            { to: '/admin/exam-reports', label: 'Phiếu khám', icon: FileText },
        ],
    },
    {
        heading: 'Danh mục & Hệ thống',
        items: [
            { to: '/admin/departments', label: 'Chuyên khoa', icon: Building2 },
            { to: '/admin/medical-services', label: 'Dịch vụ y tế', icon: ClipboardList },
            { to: '/admin/configs', label: 'Cấu hình hệ thống', icon: Settings },
            { to: '/admin/profile', label: 'Hồ sơ cá nhân', icon: UserRound },
        ],
    },
];

function AdminLayout() {
    const navigate = useNavigate();

    const [user, setUser] = useState(null);
    const [isMenuOpen, setIsMenuOpen] = useState(false);
    const [isLoading, setIsLoading] = useState(true);

    useEffect(() => {
        let cancelled = false;

        async function fetchCurrentUser() {
            try {
                const response = await apiGet('/me');

                if (!cancelled) {
                    setUser(unwrapData(response));
                }
            } catch {
                if (!cancelled) {
                    setUser(null);
                }
            } finally {
                if (!cancelled) {
                    setIsLoading(false);
                }
            }
        }

        fetchCurrentUser();

        return () => {
            cancelled = true;
        };
    }, []);

    const closeMenu = () => setIsMenuOpen(false);

    const handleLogout = async () => {
        try {
            await apiPost('/auth/logout', {});
        } catch (error) {
            console.error('Lỗi đăng xuất:', error);
        } finally {
            localStorage.removeItem('user');
            setUser(null);
            navigate('/login', { replace: true });
        }
    };

    return (
        <div className="admin-layout">
            <aside className={`admin-sidebar ${isMenuOpen ? 'admin-sidebar-open' : ''}`}>
                <NavLink to="/admin/dashboard" className="admin-brand" onClick={closeMenu}>
                    <span className="admin-brand-icon">
                        <Activity size={22} />
                    </span>

                    <span className="admin-brand-text">
                        <strong>BỆNH VIỆN NAM LƯƠNG SƠN</strong>
                        <small>Chăm sóc tận tâm - Sức khỏe vẹn toàn</small>
                    </span>
                </NavLink>

                <div className="admin-sidebar-groups">
                    {navGroups.map((group) => (
                        <div key={group.heading} className="admin-sidebar-section">
                            <span className="admin-sidebar-heading">{group.heading}</span>

                            <nav className="admin-nav" aria-label={group.heading}>
                                {group.items.map(({ to, label, icon: Icon }) => (
                                    <NavLink
                                        key={to}
                                        to={to}
                                        onClick={closeMenu}
                                        className={({ isActive }) =>
                                            `admin-nav-link ${isActive ? 'admin-nav-link-active' : ''}`
                                        }
                                    >
                                        <Icon size={18} />
                                        <span>{label}</span>
                                    </NavLink>
                                ))}
                            </nav>
                        </div>
                    ))}
                </div>

                <div className="admin-sidebar-promo">
                    <span className="admin-sidebar-promo-icon">
                        <HeartHandshake size={22} />
                    </span>
                    <strong>Vì sức khỏe cộng đồng</strong>
                    <span>Bệnh viện Nam Lương Sơn</span>
                </div>
            </aside>

            {isMenuOpen && (
                <button type="button" className="admin-sidebar-overlay" aria-label="Đóng menu" onClick={closeMenu} />
            )}

            <div className="admin-main">
                <header className="admin-topbar">
                    <div className="admin-topbar-left">
                        <button
                            type="button"
                            className="admin-mobile-menu"
                            aria-label={isMenuOpen ? 'Đóng menu' : 'Mở menu'}
                            onClick={() => setIsMenuOpen((open) => !open)}
                        >
                            {isMenuOpen ? <X size={22} /> : <Menu size={22} />}
                        </button>

                        <div className="admin-topbar-title">
                            <span>CỔNG QUẢN TRỊ BỆNH VIỆN</span>
                            <strong>Hệ thống quản lý khám chữa bệnh</strong>
                        </div>
                    </div>

                    <div className="admin-account">
                        <div className="admin-account-avatar" aria-hidden="true">
                            {(user?.fullName || 'A').trim().charAt(0).toUpperCase()}
                        </div>

                        <div className="admin-account-info">
                            <strong>{isLoading ? 'Đang tải...' : user?.fullName || 'Admin'}</strong>
                            <span>Quản trị viên</span>
                        </div>

                        <button type="button" className="admin-logout-button" onClick={handleLogout} title="Đăng xuất">
                            <LogOut size={17} />
                            <span>Đăng xuất</span>
                        </button>
                    </div>
                </header>

                <main className="admin-content">
                    <Outlet />
                </main>

                <footer className="admin-footer">
                    <CalendarClock size={15} />
                    <span>Hệ thống quản lý khám bệnh · Bệnh viện Nam Lương Sơn</span>
                </footer>
            </div>
        </div>
    );
}

export default AdminLayout;
