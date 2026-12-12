import { ChevronRight, Home } from 'lucide-react';
import { Link } from 'react-router-dom';

const SPARK_COLORS = {
    blue: { stroke: '#3b82f6', fill: 'rgb(59 130 246 / 14%)' },
    green: { stroke: '#10b981', fill: 'rgb(16 185 129 / 14%)' },
    amber: { stroke: '#f59e0b', fill: 'rgb(245 158 11 / 14%)' },
    red: { stroke: '#ef4444', fill: 'rgb(239 68 68 / 14%)' },
    teal: { stroke: '#0d9488', fill: 'rgb(13 148 136 / 14%)' },
};

export function DoctorPageHero({ breadcrumb, eyebrow, icon: Icon, title, description, actions }) {
    return (
        <header className="doc-hero-banner">
            <div className="doc-hero-main">
                <nav className="doc-breadcrumb" aria-label="Breadcrumb">
                    <Link to="/doctor/dashboard" className="doc-breadcrumb-home">
                        <Home size={13} />
                        <span>Trang chủ</span>
                    </Link>
                    <ChevronRight size={13} />
                    <span>{breadcrumb || title}</span>
                </nav>

                {eyebrow && <span className="doc-hero-eyebrow-pill">{eyebrow}</span>}

                <div className="doc-hero-title-row">
                    {Icon && (
                        <span className="doc-hero-badge" aria-hidden="true">
                            <Icon size={22} />
                        </span>
                    )}
                    <div>
                        <h1>{title}</h1>
                        <p>{description}</p>
                    </div>
                </div>
            </div>

            {actions && <div className="doc-hero-actions">{actions}</div>}
        </header>
    );
}

export function DoctorSparkCard({ tone = 'blue', icon: Icon, label, value, sub }) {
    const palette = SPARK_COLORS[tone] || SPARK_COLORS.blue;

    return (
        <div className={`doc-spark-card doc-spark-card--${tone}`}>
            <div className="doc-spark-left">
                <span className={`doc-spark-icon doc-spark-icon--${tone}`} aria-hidden="true">
                    {Icon && <Icon size={20} />}
                </span>

                <div className="doc-spark-body">
                    <span className="doc-spark-label">{label}</span>
                    <div className="doc-spark-value-row">
                        <strong>{value}</strong>
                        {sub && <small>{sub}</small>}
                    </div>
                </div>
            </div>

            <svg className="doc-spark-wave" viewBox="0 0 96 42" fill="none" aria-hidden="true">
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
