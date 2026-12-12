import { useState } from 'react';

const formatNumber = (value) => Number(value || 0).toLocaleString('vi-VN');
const formatMoney = (value) => `${formatNumber(value)} ₫`;

function formatCompactMoney(value) {
    const num = Number(value || 0);
    if (num >= 1_000_000_000) return `${(num / 1_000_000_000).toFixed(1).replace(/\.0$/, '')}tỷ`;
    if (num >= 1_000_000) return `${(num / 1_000_000).toFixed(1).replace(/\.0$/, '')}tr`;
    if (num >= 1_000) return `${Math.round(num / 1_000)}k`;
    return String(Math.round(num));
}

function niceScaleMax(rawMax, stepCount = 4) {
    if (rawMax <= 0) return stepCount;
    const roughStep = rawMax / stepCount;
    const magnitude = 10 ** Math.floor(Math.log10(roughStep));
    const normalized = roughStep / magnitude;
    let niceNormalized = 10;
    if (normalized <= 1) niceNormalized = 1;
    else if (normalized <= 2) niceNormalized = 2;
    else if (normalized <= 5) niceNormalized = 5;
    return niceNormalized * magnitude * stepCount;
}

export function RevenueTrendChart({ series, loading }) {
    const [hoverIdx, setHoverIdx] = useState(null);

    const width = 640;
    const height = 250;
    const pad = { top: 20, right: 16, bottom: 34, left: 54 };
    const plotW = width - pad.left - pad.right;
    const plotH = height - pad.top - pad.bottom;

    const rawMax = series.reduce((max, item) => Math.max(max, Number(item.revenue || 0)), 0);
    const scaleMax = niceScaleMax(rawMax, 4);
    const ticks = [0, 0.25, 0.5, 0.75, 1];
    const count = series.length || 1;
    const slotW = plotW / count;
    const barW = Math.min(34, Math.max(10, slotW * 0.48));

    const points = series.map((item, idx) => {
        const val = Number(item.revenue || 0);
        const cx = pad.left + idx * slotW + slotW / 2;
        const barH = scaleMax > 0 ? (val / scaleMax) * plotH : 0;
        const cy = pad.top + plotH - barH;
        return { ...item, cx, cy, barH, val };
    });

    const polylinePoints = points.map((p) => `${p.cx},${p.cy}`).join(' ');
    const activePoint = hoverIdx != null ? points[hoverIdx] : null;

    return (
        <div className="admin-chart-card">
            <div className="admin-chart-header">
                <div>
                    <h2>Biểu đồ doanh thu theo thời gian</h2>
                    <p>Tổng doanh thu đã thanh toán và xu hướng qua từng mốc trong kỳ</p>
                </div>
                <div className="admin-chart-legend">
                    <span className="admin-legend-item">
                        <span className="admin-legend-swatch" style={{ background: '#0b7c7f' }} />
                        Doanh thu (₫)
                    </span>
                    <span className="admin-legend-item">
                        <span className="admin-legend-swatch" style={{ background: '#0284c7' }} />
                        Đường xu hướng
                    </span>
                </div>
            </div>

            {loading ? (
                <p className="admin-empty">Đang tải biểu đồ doanh thu...</p>
            ) : series.length === 0 ? (
                <p className="admin-empty">Không có dữ liệu trong khoảng thời gian này.</p>
            ) : (
                <div className="admin-chart-canvas-wrap" onMouseLeave={() => setHoverIdx(null)}>
                    {activePoint && (
                        <div className="admin-chart-tooltip">
                            <strong>{activePoint.fullLabel}</strong>
                            <div className="admin-chart-tooltip-row">
                                <span>Doanh thu:</span>
                                <span>{formatMoney(activePoint.val)}</span>
                            </div>
                            <div className="admin-chart-tooltip-row">
                                <span>Giao dịch:</span>
                                <span>{formatNumber(activePoint.transactions)}</span>
                            </div>
                        </div>
                    )}

                    <svg className="admin-svg-chart" viewBox={`0 0 ${width} ${height}`} role="img" aria-label="Biểu đồ doanh thu theo thời gian">
                        {ticks.map((ratio) => {
                            const y = pad.top + plotH - ratio * plotH;
                            const val = scaleMax * ratio;
                            return (
                                <g key={ratio}>
                                    <line x1={pad.left} y1={y} x2={width - pad.right} y2={y} stroke="#f1f5f9" strokeWidth="1" />
                                    <text x={pad.left - 8} y={y + 4} textAnchor="end" fontSize="11" fill="#64748b">
                                        {rawMax === 0 ? (ratio === 0 ? '0' : '') : formatCompactMoney(val)}
                                    </text>
                                </g>
                            );
                        })}

                        {points.map((point, idx) => {
                            const isHover = hoverIdx === idx;
                            return (
                                <g key={point.from} onMouseEnter={() => setHoverIdx(idx)} style={{ cursor: 'pointer' }}>
                                    <rect
                                        x={pad.left + idx * slotW}
                                        y={pad.top}
                                        width={slotW}
                                        height={plotH}
                                        fill={isHover ? 'rgb(11 124 127 / 5%)' : 'transparent'}
                                    />
                                    <rect
                                        x={point.cx - barW / 2}
                                        y={point.cy}
                                        width={barW}
                                        height={Math.max(point.barH, point.val > 0 ? 3 : 0)}
                                        rx="4"
                                        fill={isHover ? '#075d61' : '#0b7c7f'}
                                    />
                                    <text x={point.cx} y={height - 10} textAnchor="middle" fontSize="11" fill={isHover ? '#0f172a' : '#64748b'} fontWeight={isHover ? '700' : '500'}>
                                        {point.label}
                                    </text>
                                </g>
                            );
                        })}

                        {points.length > 1 && rawMax > 0 && (
                            <polyline
                                fill="none"
                                stroke="#0284c7"
                                strokeWidth="2"
                                strokeLinejoin="round"
                                strokeLinecap="round"
                                points={polylinePoints}
                            />
                        )}

                        {rawMax > 0 &&
                            points.map((point, idx) => (
                                <circle
                                    key={`dot-${point.from}`}
                                    cx={point.cx}
                                    cy={point.cy}
                                    r={hoverIdx === idx ? 5 : 3.5}
                                    fill="#ffffff"
                                    stroke="#0284c7"
                                    strokeWidth="2"
                                    pointerEvents="none"
                                />
                            ))}
                    </svg>
                </div>
            )}
        </div>
    );
}

export function AppointmentStatusDonut({ appointments, loading }) {
    const [hoverKey, setHoverKey] = useState(null);

    const total = Number(appointments?.totalAppointments || 0);
    const completed = Number(appointments?.completedAppointments || 0);
    const cancelled = Number(appointments?.cancelledAppointments || 0);
    const noShow = Number(appointments?.noShowAppointments || 0);
    const inProgress = Math.max(0, total - completed - cancelled - noShow);

    const segments = [
        { key: 'completed', label: 'Hoàn thành', value: completed, color: '#059669' },
        { key: 'inProgress', label: 'Chờ / Đang khám', value: inProgress, color: '#0284c7' },
        { key: 'cancelled', label: 'Đã hủy', value: cancelled, color: '#dc2626' },
        { key: 'noShow', label: 'Không đến', value: noShow, color: '#d97706' },
    ];

    const size = 178;
    const stroke = 24;
    const radius = (size - stroke) / 2;
    const circumference = 2 * Math.PI * radius;

    let cumulative = 0;
    const arcs = segments.map((seg) => {
        const pct = total > 0 ? seg.value / total : 0;
        const dashLen = pct * circumference;
        const offset = -cumulative * circumference;
        cumulative += pct;
        return { ...seg, pct, dashLen, offset };
    });

    const activeSeg = hoverKey ? arcs.find((s) => s.key === hoverKey) : null;

    return (
        <div className="admin-chart-card">
            <div className="admin-chart-header">
                <div>
                    <h2>Cơ cấu trạng thái lịch khám</h2>
                    <p>Phân bổ theo trạng thái xử lý trong khoảng ngày</p>
                </div>
            </div>

            {loading ? (
                <p className="admin-empty">Đang tải biểu đồ trạng thái...</p>
            ) : (
                <div className="admin-donut-layout">
                    <div className="admin-donut-ring-wrap">
                        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label="Cơ cấu trạng thái lịch khám">
                            <circle
                                cx={size / 2}
                                cy={size / 2}
                                r={radius}
                                fill="none"
                                stroke="#f1f5f9"
                                strokeWidth={stroke}
                            />
                            {total > 0 &&
                                arcs.map((seg) =>
                                    seg.value > 0 ? (
                                        <circle
                                            key={seg.key}
                                            cx={size / 2}
                                            cy={size / 2}
                                            r={radius}
                                            fill="none"
                                            stroke={seg.color}
                                            strokeWidth={hoverKey === seg.key ? stroke + 4 : stroke}
                                            strokeDasharray={`${seg.dashLen} ${circumference}`}
                                            strokeDashoffset={seg.offset}
                                            transform={`rotate(-90 ${size / 2} ${size / 2})`}
                                            style={{ transition: 'stroke-width 0.15s ease', cursor: 'pointer' }}
                                            onMouseEnter={() => setHoverKey(seg.key)}
                                            onMouseLeave={() => setHoverKey(null)}
                                        />
                                    ) : null
                                )}
                        </svg>

                        <div className="admin-donut-center">
                            <strong>{formatNumber(activeSeg ? activeSeg.value : total)}</strong>
                            <span>{activeSeg ? activeSeg.label : 'Tổng lịch hẹn'}</span>
                        </div>
                    </div>

                    <div className="admin-donut-legend">
                        {arcs.map((seg) => (
                            <div
                                key={seg.key}
                                className="admin-donut-legend-item"
                                onMouseEnter={() => setHoverKey(seg.key)}
                                onMouseLeave={() => setHoverKey(null)}
                            >
                                <span className="admin-donut-legend-left">
                                    <span className="admin-legend-swatch" style={{ background: seg.color }} />
                                    <span>{seg.label}</span>
                                </span>
                                <span className="admin-donut-legend-val">
                                    {formatNumber(seg.value)} ({(seg.pct * 100).toFixed(0)}%)
                                </span>
                            </div>
                        ))}
                    </div>
                </div>
            )}
        </div>
    );
}

export function AppointmentTrendChart({ series, loading }) {
    const [hoverIdx, setHoverIdx] = useState(null);

    const width = 640;
    const height = 250;
    const pad = { top: 20, right: 16, bottom: 34, left: 42 };
    const plotW = width - pad.left - pad.right;
    const plotH = height - pad.top - pad.bottom;

    const rawMax = series.reduce((max, item) => Math.max(max, Number(item.total || 0)), 0);
    const scaleMax = niceScaleMax(rawMax, 4);
    const ticks = [0, 0.25, 0.5, 0.75, 1];
    const count = series.length || 1;
    const slotW = plotW / count;
    const groupW = Math.min(46, Math.max(18, slotW * 0.65));
    const singleBarW = Math.max(5, Math.floor((groupW - 4) / 3));

    const active = hoverIdx != null ? series[hoverIdx] : null;

    return (
        <div className="admin-chart-card">
            <div className="admin-chart-header">
                <div>
                    <h2>Xu hướng lịch hẹn theo thời gian</h2>
                    <p>So sánh tổng lịch đặt, lượt hoàn thành và hủy / vắng mặt</p>
                </div>
                <div className="admin-chart-legend">
                    <span className="admin-legend-item">
                        <span className="admin-legend-swatch" style={{ background: '#0284c7' }} />
                        Tổng đặt
                    </span>
                    <span className="admin-legend-item">
                        <span className="admin-legend-swatch" style={{ background: '#059669' }} />
                        Hoàn thành
                    </span>
                    <span className="admin-legend-item">
                        <span className="admin-legend-swatch" style={{ background: '#ef4444' }} />
                        Hủy & vắng
                    </span>
                </div>
            </div>

            {loading ? (
                <p className="admin-empty">Đang tải biểu đồ lịch hẹn...</p>
            ) : series.length === 0 ? (
                <p className="admin-empty">Không có dữ liệu trong khoảng thời gian này.</p>
            ) : (
                <div className="admin-chart-canvas-wrap" onMouseLeave={() => setHoverIdx(null)}>
                    {active && (
                        <div className="admin-chart-tooltip">
                            <strong>{active.fullLabel}</strong>
                            <div className="admin-chart-tooltip-row">
                                <span>Tổng lịch:</span>
                                <span>{formatNumber(active.total)}</span>
                            </div>
                            <div className="admin-chart-tooltip-row">
                                <span>Hoàn thành:</span>
                                <span>{formatNumber(active.completed)}</span>
                            </div>
                            <div className="admin-chart-tooltip-row">
                                <span>Đã hủy:</span>
                                <span>{formatNumber(active.cancelled)}</span>
                            </div>
                            <div className="admin-chart-tooltip-row">
                                <span>Không đến:</span>
                                <span>{formatNumber(active.noShow)}</span>
                            </div>
                        </div>
                    )}

                    <svg className="admin-svg-chart" viewBox={`0 0 ${width} ${height}`} role="img" aria-label="Xu hướng lịch hẹn theo thời gian">
                        {ticks.map((ratio) => {
                            const y = pad.top + plotH - ratio * plotH;
                            const val = Math.round(scaleMax * ratio);
                            return (
                                <g key={ratio}>
                                    <line x1={pad.left} y1={y} x2={width - pad.right} y2={y} stroke="#f1f5f9" strokeWidth="1" />
                                    <text x={pad.left - 8} y={y + 4} textAnchor="end" fontSize="11" fill="#64748b">
                                        {rawMax === 0 ? (ratio === 0 ? '0' : '') : val}
                                    </text>
                                </g>
                            );
                        })}

                        {series.map((item, idx) => {
                            const cx = pad.left + idx * slotW + slotW / 2;
                            const startX = cx - (singleBarW * 3 + 4) / 2;
                            const isHover = hoverIdx === idx;

                            const hTotal = scaleMax > 0 ? (item.total / scaleMax) * plotH : 0;
                            const hComp = scaleMax > 0 ? (item.completed / scaleMax) * plotH : 0;
                            const lost = Number(item.cancelled || 0) + Number(item.noShow || 0);
                            const hLost = scaleMax > 0 ? (lost / scaleMax) * plotH : 0;

                            return (
                                <g key={item.from} onMouseEnter={() => setHoverIdx(idx)} style={{ cursor: 'pointer' }}>
                                    <rect
                                        x={pad.left + idx * slotW}
                                        y={pad.top}
                                        width={slotW}
                                        height={plotH}
                                        fill={isHover ? 'rgb(15 23 42 / 4%)' : 'transparent'}
                                    />
                                    <rect
                                        x={startX}
                                        y={pad.top + plotH - hTotal}
                                        width={singleBarW}
                                        height={Math.max(hTotal, item.total > 0 ? 3 : 0)}
                                        rx="3"
                                        fill="#0284c7"
                                    />
                                    <rect
                                        x={startX + singleBarW + 2}
                                        y={pad.top + plotH - hComp}
                                        width={singleBarW}
                                        height={Math.max(hComp, item.completed > 0 ? 3 : 0)}
                                        rx="3"
                                        fill="#059669"
                                    />
                                    <rect
                                        x={startX + (singleBarW + 2) * 2}
                                        y={pad.top + plotH - hLost}
                                        width={singleBarW}
                                        height={Math.max(hLost, lost > 0 ? 3 : 0)}
                                        rx="3"
                                        fill="#ef4444"
                                    />
                                    <text x={cx} y={height - 10} textAnchor="middle" fontSize="11" fill={isHover ? '#0f172a' : '#64748b'} fontWeight={isHover ? '700' : '500'}>
                                        {item.label}
                                    </text>
                                </g>
                            );
                        })}
                    </svg>
                </div>
            )}
        </div>
    );
}

export function TopDoctorsChart({ topDoctors, loading }) {
    const maxCompleted = topDoctors.reduce(
        (max, item) => Math.max(max, Number(item.completedAppointments || 0)),
        0
    );
    const sumCompleted = topDoctors.reduce((sum, item) => sum + Number(item.completedAppointments || 0), 0);

    return (
        <div className="admin-chart-card">
            <div className="admin-chart-header">
                <div>
                    <h2>Top bác sĩ nhiều lượt khám</h2>
                    <p>Xếp hạng theo số lượt khám đã hoàn thành</p>
                </div>
            </div>

            {loading ? (
                <p className="admin-empty">Đang tải bảng xếp hạng...</p>
            ) : topDoctors.length === 0 ? (
                <p className="admin-empty">Chưa có lượt khám hoàn thành trong khoảng ngày này.</p>
            ) : (
                <div className="admin-hbar-list">
                    {topDoctors.map((doctor, index) => {
                        const count = Number(doctor.completedAppointments || 0);
                        const barWidth = maxCompleted > 0 ? Math.round((count / maxCompleted) * 100) : 0;
                        const sharePct = sumCompleted > 0 ? ((count / sumCompleted) * 100).toFixed(0) : 0;

                        return (
                            <div key={doctor.doctorUuid ?? index} className="admin-hbar-item">
                                <div className="admin-hbar-meta">
                                    <span className="admin-hbar-name">
                                        <span className={`admin-hbar-rank ${index < 3 ? 'admin-hbar-rank--top' : ''}`}>
                                            {index + 1}
                                        </span>
                                        <span>{doctor.doctorName}</span>
                                    </span>
                                    <span className="admin-hbar-count">
                                        {formatNumber(count)} lượt ({sharePct}%)
                                    </span>
                                </div>
                                <div className="admin-hbar-track">
                                    <div className="admin-hbar-fill" style={{ width: `${barWidth}%` }} />
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}
        </div>
    );
}

export function DepartmentDoctorsChart({ departments, doctors, loading }) {
    const counts = new Map();
    doctors.forEach((doc) => {
        const dept = doc.departmentName || 'Khác';
        counts.set(dept, (counts.get(dept) || 0) + 1);
    });

    const rows = departments
        .map((dept) => ({
            id: dept.id ?? dept.name,
            name: dept.name,
            count: counts.get(dept.name) || 0,
        }))
        .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'vi'));

    const maxDoctors = rows.reduce((max, row) => Math.max(max, row.count), 0);

    return (
        <div className="admin-chart-card">
            <div className="admin-chart-header">
                <div>
                    <h2>Phân bổ bác sĩ theo chuyên khoa</h2>
                    <p>
                        Tổng {formatNumber(doctors.length)} bác sĩ tại {formatNumber(departments.length)} chuyên khoa
                    </p>
                </div>
            </div>

            {loading ? (
                <p className="admin-empty">Đang tải dữ liệu chuyên khoa...</p>
            ) : rows.length === 0 ? (
                <p className="admin-empty">Chưa có dữ liệu chuyên khoa.</p>
            ) : (
                <div className="admin-dept-pills">
                    {rows.map((row) => {
                        const width = maxDoctors > 0 ? Math.round((row.count / maxDoctors) * 100) : 0;
                        return (
                            <div key={row.id} className="admin-dept-bar-card">
                                <div className="admin-hbar-meta">
                                    <span className="admin-hbar-name">{row.name}</span>
                                    <span className="admin-hbar-count">{formatNumber(row.count)} BS</span>
                                </div>
                                <div className="admin-hbar-track">
                                    <div
                                        className="admin-hbar-fill admin-hbar-fill--blue"
                                        style={{ width: `${width}%` }}
                                    />
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}
        </div>
    );
}
