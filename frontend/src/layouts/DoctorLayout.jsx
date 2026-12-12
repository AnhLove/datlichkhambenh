import { useEffect, useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
    Activity,
    CalendarDays,
    ClipboardList,
    Clock3,
    HeartHandshake,
    LayoutDashboard,
    LogOut,
    Menu,
    X,
    UserRound,
} from 'lucide-react';

import { apiGet, apiPost } from '../services/api';
import { searchDoctors } from '../services/doctorService';
import { unwrapData, unwrapList } from '../utils/unwrap';
import './StaffLayout.css';

function DoctorLayout() {
    const navigate = useNavigate();

    const [user, setUser] = useState(null);
    const [departmentName, setDepartmentName] = useState('');
    const [isMenuOpen, setIsMenuOpen] = useState(false);
    const [isLoading, setIsLoading] = useState(true);

    useEffect(() => {
        let cancelled = false;

        async function fetchCurrentUser() {
            try {
                const response = await apiGet('/me');
                const me = unwrapData(response);

                if (cancelled) return;

                setUser(me);

                if (me?.departmentName) {
                    setDepartmentName(me.departmentName);
                } else if (me?.uuid) {
                    const doctorsRes = await searchDoctors('', me.fullName || '').catch(() => null);
                    if (cancelled) return;
                    const doctors = unwrapList(doctorsRes);
                    const matched = doctors.find((doc) => String(doc.uuid) === String(me.uuid));
                    if (matched?.departmentName) {
                        setDepartmentName(matched.departmentName);
                    }
                }
            } catch {
                if (!cancelled) {
                    setUser(null);
                    setDepartmentName('');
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

    const navItems = [
        {
            to: '/doctor/dashboard',
            label: 'Tổng quan',
            icon: LayoutDashboard,
            end: true,
        },
        {
            to: '/doctor/appointments',
            label: 'Lịch khám của tôi',
            icon: CalendarDays,
        },
        {
            to: '/doctor/schedule',
            label: 'Lịch làm việc',
            icon: Clock3,
        },
        {
            to: '/doctor/exam-reports',
            label: 'Báo cáo khám',
            icon: ClipboardList,
        },
        {
            to: '/doctor/profile',
            label: 'Hồ sơ cá nhân',
            icon: UserRound,
        },
    ];

    return (
        <div className="doctor-layout doctor-portal">
            <aside className={`doctor-sidebar ${isMenuOpen ? 'doctor-sidebar-open' : ''}`}>
                <NavLink to="/doctor/dashboard" className="doctor-brand" onClick={closeMenu}>
                    <span className="doctor-brand-icon">
                        <Activity size={22} />
                    </span>

                    <span className="doctor-brand-text">
                        <strong>BỆNH VIỆN NAM LƯƠNG SƠN</strong>
                        <small>Cổng thông tin bác sĩ</small>
                    </span>
                </NavLink>

                <div className="doctor-sidebar-section">
                    <span className="doctor-sidebar-heading">KHÔNG GIAN LÀM VIỆC</span>

                    <nav className="doctor-nav" aria-label="Điều hướng bác sĩ">
                        {navItems.map(({ to, label, icon: Icon, end }) => (
                            <NavLink
                                key={to}
                                to={to}
                                end={end}
                                onClick={closeMenu}
                                className={({ isActive }) =>
                                    `doctor-nav-link ${isActive ? 'doctor-nav-link-active' : ''}`
                                }
                            >
                                <Icon size={18} />
                                <span>{label}</span>
                            </NavLink>
                        ))}
                    </nav>
                </div>

                <div className="reception-sidebar-promo">
                    <span className="reception-sidebar-promo-icon">
                        <HeartHandshake size={20} />
                    </span>
                    <strong>Vì sức khỏe cộng đồng</strong>
                    <span>{departmentName || 'Không gian làm việc bác sĩ'}</span>
                </div>
            </aside>

            {isMenuOpen && (
                <button type="button" className="doctor-sidebar-overlay" aria-label="Đóng menu" onClick={closeMenu} />
            )}

            <div className="doctor-main">
                <header className="doctor-topbar">
                    <div className="doctor-topbar-left">
                        <button
                            type="button"
                            className="doctor-mobile-menu"
                            aria-label={isMenuOpen ? 'Đóng menu' : 'Mở menu'}
                            onClick={() => setIsMenuOpen((open) => !open)}
                        >
                            {isMenuOpen ? <X size={22} /> : <Menu size={22} />}
                        </button>

                        <div className="doctor-topbar-title">
                            <span className="doctor-topbar-eyebrow">BỆNH VIỆN NAM LƯƠNG SƠN</span>
                            <strong>Cổng làm việc bác sĩ</strong>
                        </div>
                    </div>

                    <div className="doctor-account">
                        <div className="doctor-account-avatar" aria-hidden="true">
                            {(user?.fullName || 'B').trim().charAt(0).toUpperCase()}
                        </div>

                        <div className="doctor-account-info">
                            <strong>{isLoading ? 'Đang tải...' : user?.fullName || 'Tài khoản bác sĩ'}</strong>
                            <span>{departmentName ? `Bác sĩ · ${departmentName}` : 'Bác sĩ'}</span>
                        </div>

                        <button type="button" className="doctor-logout-button" onClick={handleLogout} title="Đăng xuất">
                            <LogOut size={18} />
                            <span>Đăng xuất</span>
                        </button>
                    </div>
                </header>

                <main className="doctor-content">
                    <Outlet />
                </main>

                <footer className="doctor-footer">
                    <Activity size={15} />
                    <span>Hệ thống quản lý khám bệnh · Bệnh viện Nam Lương Sơn</span>
                </footer>
            </div>
        </div>
    );
}

export default DoctorLayout;
