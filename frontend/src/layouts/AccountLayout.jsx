import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import {
    CalendarDays,
    CalendarPlus,
    ClipboardCheck,
    Lock,
    Phone,
    ReceiptText,
    UserRound,
} from 'lucide-react';

import { HOSPITAL } from '../config/hospital';
import { apiGet } from '../services/api';
import { unwrapData } from '../utils/unwrap';

import './AccountLayout.css';

const NAV_GROUPS = [
    {
        title: 'Tài khoản',
        items: [
            { to: '/profile', label: 'Thông tin cá nhân', icon: UserRound, end: true },
            { to: '/profile/password', label: 'Đổi mật khẩu', icon: Lock },
        ],
    },
    {
        title: 'Hồ sơ y tế',
        items: [
            { to: '/my-appointments', label: 'Lịch khám của tôi', icon: CalendarDays },
            { to: '/my-exam-reports', label: 'Kết quả khám', icon: ClipboardCheck },
            { to: '/my-payments', label: 'Lịch sử thanh toán', icon: ReceiptText },
        ],
    },
];

function getInitial(name) {
    const parts = String(name ?? '')
        .trim()
        .split(/\s+/)
        .filter(Boolean);
    return parts.length ? parts[parts.length - 1].charAt(0).toUpperCase() : 'U';
}

// Khung chung cho khu vực tài khoản bệnh nhân: phần đầu + thanh bên + nội dung từng trang
function AccountLayout() {
    const location = useLocation();
    const [profile, setProfile] = useState({ fullName: '', email: '' });

    useEffect(() => {
        let cancelled = false;

        apiGet('/me')
            .then((response) => {
                if (!cancelled) {
                    const user = unwrapData(response);
                    setProfile({
                        fullName: user?.fullName ?? '',
                        email: user?.email ?? '',
                    });
                }
            })
            .catch(() => {});

        return () => {
            cancelled = true;
        };
    }, [location.pathname]);

    const displayName = profile.fullName || 'Tài khoản của tôi';

    return (
        <div className="account-shell">
            <div className="account-container">
                <header className="account-hero">
                    <div className="account-hero-main">
                        <div className="account-hero-avatar" aria-hidden="true">
                            <span>{getInitial(displayName)}</span>
                        </div>

                        <div className="account-hero-info">
                            <h1>{displayName}</h1>
                            <p className="account-hero-meta">
                                <span>Tài khoản bệnh nhân</span>
                                {profile.email && (
                                    <>
                                        <span className="account-hero-sep" aria-hidden="true">
                                            ·
                                        </span>
                                        <span>{profile.email}</span>
                                    </>
                                )}
                            </p>
                        </div>
                    </div>

                    <Link to="/appointments" className="account-hero-cta">
                        <CalendarPlus size={16} aria-hidden="true" />
                        <span>Đặt lịch khám mới</span>
                    </Link>
                </header>

                <div className="account-grid">
                    <aside className="account-sidebar" aria-label="Menu tài khoản">
                        {NAV_GROUPS.map((group) => (
                            <div className="account-nav-group" key={group.title}>
                                <span className="account-nav-title">{group.title}</span>

                                {group.items.map(({ to, label, icon: Icon, end }) => (
                                    <NavLink
                                        key={to}
                                        to={to}
                                        end={end}
                                        className={({ isActive }) => `account-nav-item${isActive ? ' active' : ''}`}
                                    >
                                        <Icon size={17} aria-hidden="true" />
                                        <span>{label}</span>
                                    </NavLink>
                                ))}
                            </div>
                        ))}

                        <div className="account-sidebar-help">
                            <Phone size={14} aria-hidden="true" />
                            <span>
                                Hỗ trợ đặt lịch: <a href={`tel:${HOSPITAL.phone}`}>{HOSPITAL.phone}</a>
                            </span>
                        </div>
                    </aside>

                    <main className="account-content">
                        <Outlet />
                    </main>
                </div>
            </div>
        </div>
    );
}

export default AccountLayout;
