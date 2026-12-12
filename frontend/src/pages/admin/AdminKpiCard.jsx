import { ChevronRight, Home } from 'lucide-react';
import { Link } from 'react-router-dom';

const SPARK_COLORS = {
    blue: { stroke: '#3b82f6', fill: 'rgb(59 130 246 / 14%)' },
    green: { stroke: '#10b981', fill: 'rgb(16 185 129 / 14%)' },
    amber: { stroke: '#f59e0b', fill: 'rgb(245 158 11 / 14%)' },
    red: { stroke: '#ef4444', fill: 'rgb(239 68 68 / 14%)' },
    teal: { stroke: '#0d9488', fill: 'rgb(13 148 136 / 14%)' },
};

export function AdminPageHero({ breadcrumb, icon: Icon, title, description, actions }) {
    return (
        <header className="admin-hero-banner">
            <div className="admin-hero-main">
                <nav className="admin-breadcrumb" aria-label="Breadcrumb">
                    <Link to="/admin/dashboard" className="admin-breadcrumb-home">
                        <Home size={13} />
                        <span>Trang chủ</span>
                    </Link>
                    <ChevronRight size={13} />
                    <span>{breadcrumb || title}</span>
                </nav>

                <div className="admin-hero-title-row">
                    {Icon && (
                        <span className="admin-hero-badge" aria-hidden="true">
                            <Icon size={22} />
                        </span>
                    )}
                    <div>
                        <h1>{title}</h1>
                        <p>{description}</p>
                    </div>
                </div>
            </div>

            {actions && <div className="admin-page__actions">{actions}</div>}
        </header>
    );
}

export function AdminSparkCard({ tone = 'blue', icon: Icon, label, value, sub }) {
    const palette = SPARK_COLORS[tone] || SPARK_COLORS.blue;

    return (
        <div className={`admin-spark-card admin-spark-card--${tone}`}>
            <div className="admin-spark-left">
                <span className={`admin-spark-icon admin-spark-icon--${tone}`} aria-hidden="true">
                    {Icon && <Icon size={20} />}
                </span>

                <div className="admin-spark-body">
                    <span className="admin-spark-label">{label}</span>
                    <div className="admin-spark-value-row">
                        <strong>{value}</strong>
                        {sub && <small>{sub}</small>}
                    </div>
                </div>
            </div>

            <svg
                className="admin-spark-wave"
                viewBox="0 0 96 42"
                fill="none"
                aria-hidden="true"
            >
                <path
                    d="M2 36 C16 32, 22 18, 36 22 C48 25, 56 12, 70 15 C80 17, 87 8, 94 4 L94 40 L2 40 Z"
                    fill={palette.fill}
                />
                <path
                    d="M2 36 C16 32, 22 18, 36 22 C48 25, 56 12, 70 15 C80 17, 87 8, 94 4"
                    stroke={palette.stroke}
                    strokeWidth="2"
                    strokeLinecap="round"
                />
            </svg>
        </div>
    );
}
