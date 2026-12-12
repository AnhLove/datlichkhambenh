import { useEffect, useState } from 'react';
import {
    CalendarDays,
    CheckCircle2,
    LayoutDashboard,
    RefreshCw,
    UserX,
    Wallet,
    XCircle,
} from 'lucide-react';

import { getDepartments } from '../../services/departmentService';
import { searchDoctors } from '../../services/doctorService';
import { getAppointmentStatistics, getRevenueStatistics, getTopDoctors } from '../../services/statisticsService';
import { unwrapData, unwrapList } from '../../utils/unwrap';
import { AdminPageHero, AdminSparkCard } from './AdminKpiCard';
import {
    AppointmentStatusDonut,
    AppointmentTrendChart,
    DepartmentDoctorsChart,
    RevenueTrendChart,
    TopDoctorsChart,
} from './AdminCharts';

import './AdminPage.css';

function toDateString(date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
}

function parseLocalDate(str) {
    const [y, m, d] = String(str).split('-').map(Number);
    return new Date(y, m - 1, d);
}

function formatShortDate(date) {
    const d = String(date.getDate()).padStart(2, '0');
    const m = String(date.getMonth() + 1).padStart(2, '0');
    return `${d}/${m}`;
}

function formatFullDate(date) {
    return `${formatShortDate(date)}/${date.getFullYear()}`;
}

function getTodayRange() {
    const today = toDateString(new Date());
    return { from: today, to: today };
}

function getMonthRange() {
    const today = new Date();
    return {
        from: toDateString(new Date(today.getFullYear(), today.getMonth(), 1)),
        to: toDateString(today),
    };
}

function getLastDaysRange(days) {
    const today = new Date();
    const start = new Date(today);
    start.setDate(today.getDate() - (days - 1));
    return { from: toDateString(start), to: toDateString(today) };
}

// Chia khoảng ngày thành tối đa 10 mốc liên tiếp để vẽ biểu đồ xu hướng theo dữ liệu thật từ backend
function buildDateBuckets(fromStr, toStr) {
    const start = parseLocalDate(fromStr);
    const end = parseLocalDate(toStr);
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || start > end) {
        return [];
    }

    const msPerDay = 86_400_000;
    const totalDays = Math.round((end - start) / msPerDay) + 1;
    const bucketCount = totalDays <= 14 ? totalDays : 10;
    const buckets = [];

    for (let i = 0; i < bucketCount; i += 1) {
        const offsetStart = Math.floor((i * totalDays) / bucketCount);
        const offsetEnd = Math.floor(((i + 1) * totalDays) / bucketCount) - 1;
        const bStart = new Date(start.getFullYear(), start.getMonth(), start.getDate() + offsetStart);
        const bEnd = new Date(start.getFullYear(), start.getMonth(), start.getDate() + Math.max(offsetStart, offsetEnd));
        const sameDay = offsetStart >= offsetEnd;

        buckets.push({
            from: toDateString(bStart),
            to: toDateString(bEnd),
            label: formatShortDate(bStart),
            fullLabel: sameDay
                ? formatFullDate(bStart)
                : `${formatShortDate(bStart)} - ${formatFullDate(bEnd)}`,
        });
    }

    return buckets;
}

const formatNumber = (value) => Number(value || 0).toLocaleString('vi-VN');
const formatMoney = (value) => `${formatNumber(value)} ₫`;

function AdminDashboardPage() {
    const [range, setRange] = useState(getMonthRange);
    const [appliedRange, setAppliedRange] = useState(getMonthRange);
    const [activePreset, setActivePreset] = useState('month');
    const [data, setData] = useState(null);
    const [series, setSeries] = useState([]);
    const [departments, setDepartments] = useState([]);
    const [doctors, setDoctors] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    useEffect(() => {
        let cancelled = false;

        async function loadStatistics() {
            const buckets = buildDateBuckets(appliedRange.from, appliedRange.to);

            try {
                const [
                    appointmentResponse,
                    revenueResponse,
                    topDoctorResponse,
                    deptResponse,
                    doctorsResponse,
                    ...bucketResponses
                ] = await Promise.all([
                    getAppointmentStatistics(appliedRange.from, appliedRange.to),
                    getRevenueStatistics(appliedRange.from, appliedRange.to),
                    getTopDoctors(appliedRange.from, appliedRange.to),
                    getDepartments().catch(() => null),
                    searchDoctors('', '').catch(() => null),
                    ...buckets.map((bucket) =>
                        Promise.all([
                            getAppointmentStatistics(bucket.from, bucket.to).catch(() => null),
                            getRevenueStatistics(bucket.from, bucket.to).catch(() => null),
                        ])
                    ),
                ]);

                if (cancelled) return;

                const nextSeries = buckets.map((bucket, index) => {
                    const [apptRes, revRes] = bucketResponses[index] || [];
                    const appt = unwrapData(apptRes) || {};
                    const rev = unwrapData(revRes) || {};
                    return {
                        ...bucket,
                        total: Number(appt.totalAppointments || 0),
                        completed: Number(appt.completedAppointments || 0),
                        cancelled: Number(appt.cancelledAppointments || 0),
                        noShow: Number(appt.noShowAppointments || 0),
                        revenue: Number(rev.totalRevenue || 0),
                        transactions: Number(rev.paidTransactions || 0),
                    };
                });

                setData({
                    appointments: unwrapData(appointmentResponse) || {},
                    revenue: unwrapData(revenueResponse) || {},
                    topDoctors: unwrapList(topDoctorResponse),
                });
                setSeries(nextSeries);
                if (deptResponse) setDepartments(unwrapList(deptResponse));
                if (doctorsResponse) setDoctors(unwrapList(doctorsResponse));
                setError('');
            } catch (err) {
                if (cancelled) return;
                setData(null);
                setSeries([]);
                setError(err.message || 'Không thể tải số liệu thống kê.');
            } finally {
                if (!cancelled) setLoading(false);
            }
        }

        loadStatistics();

        return () => {
            cancelled = true;
        };
    }, [appliedRange]);

    const applyRange = (nextRange, preset = 'custom') => {
        if (!nextRange.from || !nextRange.to) {
            setError('Hãy chọn đủ ngày bắt đầu và ngày kết thúc.');
            return;
        }

        if (nextRange.from > nextRange.to) {
            setError('Ngày bắt đầu phải trước hoặc cùng ngày kết thúc.');
            return;
        }

        setRange(nextRange);
        setActivePreset(preset);
        setError('');
        setLoading(true);
        setAppliedRange({ ...nextRange });
    };

    const handleSubmit = (event) => {
        event.preventDefault();
        applyRange(range, 'custom');
    };

    const appointments = data?.appointments;
    const total = Number(appointments?.totalAppointments || 0);
    const completed = Number(appointments?.completedAppointments || 0);
    const cancelled = Number(appointments?.cancelledAppointments || 0);
    const noShow = Number(appointments?.noShowAppointments || 0);
    const inProgress = Math.max(0, total - completed - cancelled - noShow);

    const completionRate = total > 0 ? (completed / total) * 100 : 0;
    const cancelRate = total > 0 ? (cancelled / total) * 100 : 0;
    const noShowRate = total > 0 ? (noShow / total) * 100 : 0;

    const totalRevenue = Number(data?.revenue?.totalRevenue || 0);
    const paidTransactions = Number(data?.revenue?.paidTransactions || 0);
    const avgTransaction = paidTransactions > 0 ? totalRevenue / paidTransactions : 0;

    const show = (value) => {
        if (loading) return '…';
        if (!data) return '—';
        return value;
    };

    return (
        <section className="admin-page">
            <AdminPageHero
                breadcrumb="Thống kê hoạt động"
                icon={LayoutDashboard}
                title="Thống kê hoạt động"
                description="Tổng quan doanh thu, lịch hẹn, tỷ lệ hoàn thành và hiệu suất bác sĩ theo khoảng ngày."
            />

            <div className="admin-spark-grid admin-spark-grid--5">
                <AdminSparkCard
                    tone="teal"
                    icon={Wallet}
                    label="Tổng doanh thu"
                    value={show(formatMoney(totalRevenue))}
                    sub={show(`${formatNumber(paidTransactions)} GD · TB ${formatMoney(Math.round(avgTransaction))}`)}
                />
                <AdminSparkCard
                    tone="blue"
                    icon={CalendarDays}
                    label="Tổng lịch hẹn"
                    value={show(formatNumber(total))}
                    sub={show(`${formatNumber(inProgress)} chờ / khám`)}
                />
                <AdminSparkCard
                    tone="green"
                    icon={CheckCircle2}
                    label="Hoàn thành"
                    value={show(formatNumber(completed))}
                    sub={show(`${completionRate.toFixed(1)}%`)}
                />
                <AdminSparkCard
                    tone="red"
                    icon={XCircle}
                    label="Đã hủy"
                    value={show(formatNumber(cancelled))}
                    sub={show(`${cancelRate.toFixed(1)}%`)}
                />
                <AdminSparkCard
                    tone="amber"
                    icon={UserX}
                    label="Không đến"
                    value={show(formatNumber(noShow))}
                    sub={show(`${noShowRate.toFixed(1)}%`)}
                />
            </div>

            <form className="admin-toolbar" onSubmit={handleSubmit}>
                <label className="admin-field">
                    <span>Từ ngày</span>
                    <input
                        type="date"
                        value={range.from}
                        max={range.to || undefined}
                        onChange={(event) => {
                            setActivePreset('custom');
                            setRange((prev) => ({ ...prev, from: event.target.value }));
                        }}
                    />
                </label>

                <label className="admin-field">
                    <span>Đến ngày</span>
                    <input
                        type="date"
                        value={range.to}
                        min={range.from || undefined}
                        onChange={(event) => {
                            setActivePreset('custom');
                            setRange((prev) => ({ ...prev, to: event.target.value }));
                        }}
                    />
                </label>

                <button type="submit" className="admin-btn admin-btn-primary" disabled={loading}>
                    <RefreshCw size={15} />
                    Xem thống kê
                </button>

                <div className="admin-toolbar__quick">
                    <button
                        type="button"
                        className={`admin-quick-tab ${activePreset === 'today' ? 'active' : ''}`}
                        onClick={() => applyRange(getTodayRange(), 'today')}
                    >
                        Hôm nay
                    </button>
                    <button
                        type="button"
                        className={`admin-quick-tab ${activePreset === '7d' ? 'active' : ''}`}
                        onClick={() => applyRange(getLastDaysRange(7), '7d')}
                    >
                        7 ngày qua
                    </button>
                    <button
                        type="button"
                        className={`admin-quick-tab ${activePreset === 'month' ? 'active' : ''}`}
                        onClick={() => applyRange(getMonthRange(), 'month')}
                    >
                        Tháng này
                    </button>
                    <button
                        type="button"
                        className={`admin-quick-tab ${activePreset === '30d' ? 'active' : ''}`}
                        onClick={() => applyRange(getLastDaysRange(30), '30d')}
                    >
                        30 ngày qua
                    </button>
                </div>
            </form>

            {error && (
                <p className="admin-alert admin-alert-error" role="alert">
                    {error}
                </p>
            )}

            <div className="admin-charts-row admin-charts-row--2col">
                <RevenueTrendChart series={series} loading={loading} />
                <AppointmentStatusDonut appointments={appointments} loading={loading} />
            </div>

            <div className="admin-charts-row admin-charts-row--equal">
                <AppointmentTrendChart series={series} loading={loading} />
                <TopDoctorsChart topDoctors={data?.topDoctors || []} loading={loading} />
            </div>

            <DepartmentDoctorsChart departments={departments} doctors={doctors} loading={loading} />
        </section>
    );
}

export default AdminDashboardPage;
