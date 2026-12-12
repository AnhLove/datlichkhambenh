import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
    Activity,
    ArrowRight,
    CalendarDays,
    CheckCircle2,
    ClipboardList,
    Clock3,
    Eye,
    FileText,
    Stethoscope,
    UserRound,
    Zap,
} from 'lucide-react';

import { apiGet } from '../../services/api';
import { getMyDoctorAppointments } from '../../services/appointmentService';
import { getMyDoctorExamReports } from '../../services/examReportService';
import { getWorkingHoursByDoctorUuid } from '../../services/workingHourService';
import { fetchAllPages } from '../../utils/paging';
import { getTodayString } from '../../utils/date';
import { shortCode } from '../../utils/code';
import { unwrapData, unwrapList } from '../../utils/unwrap';
import { DoctorPageHero, DoctorSparkCard } from './DoctorUi';
import { getAvatarToneClass, getTwoLetterInitials } from '../admin/adminAvatarUtils';

import '../../styles/staff-portal.css';
import './DoctorPortalTheme.css';

const APPOINTMENT_STATUS = {
    1: { label: 'Chờ xác nhận', className: 'pending' },
    2: { label: 'Đã xác nhận', className: 'confirmed' },
    3: { label: 'Chờ khám', className: 'checked-in' },
    4: { label: 'Đã khám', className: 'completed' },
    5: { label: 'Đã hủy', className: 'cancelled' },
    6: { label: 'Không đến', className: 'no-show' },
};

const SHIFT_LABELS = {
    1: 'Cả ngày (08:00 - 17:00)',
    2: 'Buổi sáng (08:00 - 11:30)',
    3: 'Buổi chiều (13:30 - 17:00)',
    4: 'Nghỉ',
};

const WORKING_STATUS_LABELS = {
    1: { label: 'Chờ duyệt', className: 'pending' },
    2: { label: 'Đã duyệt', className: 'completed' },
    3: { label: 'Bị từ chối', className: 'cancelled' },
};

function formatTodayLabel() {
    const formatted = new Intl.DateTimeFormat('vi-VN', {
        weekday: 'long',
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
    }).format(new Date());
    return formatted.charAt(0).toUpperCase() + formatted.slice(1);
}

// JavaScript getDay(): 0 = Chủ nhật -> backend 7; 1..6 giữ nguyên
function getTodayIsoWeekday() {
    const day = new Date().getDay();
    return day === 0 ? 7 : day;
}

function DoctorDashboardPage() {
    const [appointments, setAppointments] = useState([]);
    const [reports, setReports] = useState([]);
    const [workingHours, setWorkingHours] = useState([]);
    const [statsLoading, setStatsLoading] = useState(true);
    const [statsError, setStatsError] = useState(false);

    useEffect(() => {
        let cancelled = false;

        async function loadStats() {
            try {
                const [appointmentResponse, reportResponse, meResponse] = await Promise.all([
                    fetchAllPages(getMyDoctorAppointments),
                    fetchAllPages(getMyDoctorExamReports),
                    apiGet('/me').catch(() => null),
                ]);

                if (cancelled) return;

                const me = unwrapData(meResponse);
                let scheduleList = [];
                if (me?.uuid) {
                    const workingRes = await getWorkingHoursByDoctorUuid(me.uuid).catch(() => null);
                    scheduleList = unwrapList(workingRes);
                }

                if (cancelled) return;

                setAppointments(appointmentResponse);
                setReports(reportResponse);
                setWorkingHours(scheduleList);
                setStatsError(false);
            } catch {
                if (!cancelled) setStatsError(true);
            } finally {
                if (!cancelled) setStatsLoading(false);
            }
        }

        loadStats();

        return () => {
            cancelled = true;
        };
    }, []);

    const today = getTodayString();
    const todayIsoDay = getTodayIsoWeekday();
    const reportedAppointmentIds = new Set(reports.map((report) => String(report.appointmentUuid)));

    const todayAppointmentsAll = appointments.filter((item) => item.appointmentDate === today);
    const todayActiveAppointments = todayAppointmentsAll.filter((item) => ![5, 6].includes(Number(item.status)));
    const todayCompletedCount = todayAppointmentsAll.filter((item) => Number(item.status) === 4).length;
    const todayWaitingCount = todayAppointmentsAll.filter((item) => [1, 2, 3].includes(Number(item.status))).length;

    const totalCompletedCount = appointments.filter((item) => Number(item.status) === 4).length;
    const needReportCount = appointments.filter(
        (item) => Number(item.status) === 4 && !reportedAppointmentIds.has(String(item.uuid))
    ).length;
    const draftCount = reports.filter((report) => Number(report.status) === 1).length;
    const issuedCount = reports.filter((report) => Number(report.status) === 2).length;

    const todaySchedule = workingHours.find((item) => Number(item.dayOfWeek) === todayIsoDay);
    const todayScheduleStatus = todaySchedule ? WORKING_STATUS_LABELS[Number(todaySchedule.status)] : null;

    const show = (val) => {
        if (statsLoading) return '…';
        if (statsError) return '—';
        return Number(val || 0).toLocaleString('vi-VN');
    };

    const previewAppointments = todayActiveAppointments.slice(0, 6);

    return (
        <section className="doctor-appointments-page">
            <DoctorPageHero
                breadcrumb="Tổng quan"
                eyebrow="Chào mừng bác sĩ"
                icon={Stethoscope}
                title="Trang chủ bác sĩ"
                description="Quản lý lịch khám và theo dõi công việc khám chữa bệnh tại Bệnh viện Nam Lương Sơn."
                actions={
                    <span className="doc-date-pill">
                        <CalendarDays size={15} />
                        {formatTodayLabel()}
                    </span>
                }
            />

            <div className="doc-spark-grid">
                <DoctorSparkCard
                    tone="blue"
                    icon={CalendarDays}
                    label="Tổng lịch khám hôm nay"
                    value={show(todayActiveAppointments.length)}
                />
                <DoctorSparkCard
                    tone="green"
                    icon={CheckCircle2}
                    label="Đã khám hôm nay"
                    value={show(todayCompletedCount)}
                />
                <DoctorSparkCard
                    tone="amber"
                    icon={Clock3}
                    label="Chờ khám hôm nay"
                    value={show(todayWaitingCount)}
                />
                <DoctorSparkCard
                    tone="red"
                    icon={FileText}
                    label="Chờ lập báo cáo"
                    value={show(needReportCount)}
                    sub={statsLoading || statsError ? undefined : `${draftCount} bản nháp`}
                />
            </div>

            {statsError && (
                <p className="doctor-feedback doctor-feedback-error" role="alert">
                    Không thể tải số liệu. Hãy tải lại trang để thử lại.
                </p>
            )}

            <div className="doc-dash-grid">
                <section className="doc-card">
                    <div className="doc-card__head">
                        <span className="doc-card__title">
                            <CalendarDays size={17} />
                            Lịch khám hôm nay
                        </span>
                        <Link to="/doctor/appointments" className="doc-card__link">
                            Xem tất cả <ArrowRight size={14} />
                        </Link>
                    </div>

                    {statsLoading ? (
                        <div className="doctor-state" role="status">
                            <span className="doctor-spinner" />
                            <h3>Đang tải lịch khám</h3>
                        </div>
                    ) : previewAppointments.length === 0 ? (
                        <div className="doctor-state">
                            <CalendarDays size={30} />
                            <h3>Hôm nay chưa có lịch khám</h3>
                            <p>Các lịch hẹn được phân công trong ngày sẽ hiển thị tại đây.</p>
                        </div>
                    ) : (
                        <div className="doc-table-wrap">
                            <table className="doc-table">
                                <thead>
                                    <tr>
                                        <th>Thời gian</th>
                                        <th>Bệnh nhân</th>
                                        <th>Lý do khám</th>
                                        <th>Trạng thái</th>
                                        <th className="doc-col-actions">Thao tác</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {previewAppointments.map((item) => {
                                        const st = APPOINTMENT_STATUS[Number(item.status)] || {
                                            label: 'Không xác định',
                                            className: 'unknown',
                                        };
                                        return (
                                            <tr key={item.uuid ?? shortCode(item.uuid)}>
                                                <td className="doc-td-mono">
                                                    <strong>{item.timeSlot || '—'}</strong>
                                                </td>
                                                <td>
                                                    <div className="doc-identity">
                                                        <span
                                                            className={`doc-avatar-mini ${getAvatarToneClass(item.patientName)}`}
                                                            aria-hidden="true"
                                                        >
                                                            {getTwoLetterInitials(item.patientName)}
                                                        </span>
                                                        <strong>{item.patientName || 'Chưa có thông tin'}</strong>
                                                    </div>
                                                </td>
                                                <td style={{ color: '#475569' }}>
                                                    {item.reason || 'Khám theo lịch'}
                                                </td>
                                                <td>
                                                    <span className={`doctor-status doctor-status-${st.className}`}>
                                                        {st.label}
                                                    </span>
                                                </td>
                                                <td className="doc-col-actions">
                                                    <Link
                                                        to="/doctor/appointments"
                                                        className="doc-pill-btn doc-pill-btn--info"
                                                    >
                                                        <Eye size={13} />
                                                        Xem chi tiết
                                                    </Link>
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                    )}
                </section>

                <aside className="doc-dash-side">
                    <section className="doc-card">
                        <div className="doc-card__head">
                            <span className="doc-card__title">
                                <Clock3 size={17} />
                                Lịch làm việc của bạn
                            </span>
                            <Link to="/doctor/schedule" className="doc-card__link">
                                Xem chi tiết <ArrowRight size={14} />
                            </Link>
                        </div>

                        <div className="doc-card__body" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                            <div className="doc-today-shift-box">
                                <span className="doc-today-shift-icon" aria-hidden="true">
                                    <CalendarDays size={22} />
                                </span>
                                <div>
                                    <small>
                                        Hôm nay bạn có {show(todayActiveAppointments.length)} ca khám
                                    </small>
                                    <strong>
                                        {todaySchedule
                                            ? SHIFT_LABELS[Number(todaySchedule.shiftType)] || 'Đã đăng ký'
                                            : 'Chưa đăng ký ca'}
                                    </strong>
                                </div>
                            </div>

                            {todayScheduleStatus && (
                                <div className="doc-info-row">
                                    <span className="doc-info-row-left">Trạng thái duyệt hôm nay</span>
                                    <span className={`doctor-status doctor-status-${todayScheduleStatus.className}`}>
                                        {todayScheduleStatus.label}
                                    </span>
                                </div>
                            )}
                        </div>
                    </section>

                    <section className="doc-card">
                        <div className="doc-card__head">
                            <span className="doc-card__title">
                                <Zap size={17} />
                                Thao tác nhanh
                            </span>
                        </div>

                        <div className="doc-card__body">
                            <div className="doc-quick-grid">
                                <Link to="/doctor/appointments" className="doc-quick-tile">
                                    <CalendarDays size={20} />
                                    <span>Lịch khám của tôi</span>
                                </Link>
                                <Link to="/doctor/schedule" className="doc-quick-tile">
                                    <Clock3 size={20} />
                                    <span>Lịch làm việc</span>
                                </Link>
                                <Link to="/doctor/exam-reports" className="doc-quick-tile">
                                    <ClipboardList size={20} />
                                    <span>Báo cáo khám</span>
                                </Link>
                                <Link to="/doctor/profile" className="doc-quick-tile">
                                    <UserRound size={20} />
                                    <span>Cập nhật hồ sơ</span>
                                </Link>
                            </div>
                        </div>
                    </section>
                </aside>
            </div>

            <section className="doc-card">
                <div className="doc-card__head">
                    <span className="doc-card__title">
                        <Activity size={17} />
                        Thống kê hoạt động tổng thể
                    </span>
                </div>
                <div className="doc-card__body">
                    <div className="doc-spark-grid doc-spark-grid--3" style={{ marginBottom: 0 }}>
                        <DoctorSparkCard
                            tone="blue"
                            icon={CalendarDays}
                            label="Tổng lịch khám được phân công"
                            value={show(appointments.length)}
                        />
                        <DoctorSparkCard
                            tone="green"
                            icon={CheckCircle2}
                            label="Lượt khám đã hoàn thành"
                            value={show(totalCompletedCount)}
                        />
                        <DoctorSparkCard
                            tone="teal"
                            icon={ClipboardList}
                            label="Báo cáo đã phát hành"
                            value={show(issuedCount)}
                            sub={statsLoading || statsError ? undefined : `${draftCount} bản nháp`}
                        />
                    </div>
                </div>
            </section>
        </section>
    );
}

export default DoctorDashboardPage;
