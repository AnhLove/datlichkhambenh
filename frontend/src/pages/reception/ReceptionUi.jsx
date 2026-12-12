import { ChevronRight, Home } from 'lucide-react';
import { Link } from 'react-router-dom';

const SPARK_COLORS = {
    blue: { stroke: '#3b82f6', fill: 'rgb(59 130 246 / 14%)' },
    green: { stroke: '#10b981', fill: 'rgb(16 185 129 / 14%)' },
    amber: { stroke: '#f59e0b', fill: 'rgb(245 158 11 / 14%)' },
    red: { stroke: '#ef4444', fill: 'rgb(239 68 68 / 14%)' },
    teal: { stroke: '#0d9488', fill: 'rgb(13 148 136 / 14%)' },
};

export function ReceptionPageHero({ breadcrumb, parentLabel, parentTo, icon: Icon, title, description, actions }) {
    return (
        <header className="reception-hero-banner">
            <div className="reception-hero-main">
                <nav className="reception-breadcrumb" aria-label="Breadcrumb">
                    <Link to="/reception/appointments" className="reception-breadcrumb-home">
                        <Home size={13} />
                        <span>Trang chủ</span>
                    </Link>
                    {parentLabel && parentTo && (
                        <>
                            <ChevronRight size={13} />
                            <Link to={parentTo} className="reception-breadcrumb-parent">
                                {parentLabel}
                            </Link>
                        </>
                    )}
                    <ChevronRight size={13} />
                    <span>{breadcrumb || title}</span>
                </nav>

                <div className="reception-hero-title-row">
                    {Icon && (
                        <span className="reception-hero-badge" aria-hidden="true">
                            <Icon size={22} />
                        </span>
                    )}
                    <div>
                        <h1>{title}</h1>
                        <p>{description}</p>
                    </div>
                </div>
            </div>

            {actions && <div className="reception-hero-actions">{actions}</div>}
        </header>
    );
}

export function ReceptionSparkCard({ tone = 'blue', icon: Icon, label, value, sub }) {
    const palette = SPARK_COLORS[tone] || SPARK_COLORS.blue;

    return (
        <div className={`reception-spark-card reception-spark-card--${tone}`}>
            <div className="reception-spark-left">
                <span className={`reception-spark-icon reception-spark-icon--${tone}`} aria-hidden="true">
                    {Icon && <Icon size={20} />}
                </span>

                <div className="reception-spark-body">
                    <span className="reception-spark-label">{label}</span>
                    <div className="reception-spark-value-row">
                        <strong>{value}</strong>
                        {sub && <small>{sub}</small>}
                    </div>
                </div>
            </div>

            <svg className="reception-spark-wave" viewBox="0 0 96 42" fill="none" aria-hidden="true">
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
