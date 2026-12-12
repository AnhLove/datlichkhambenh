import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import {
    CalendarDays,
    ChevronLeft,
    ChevronRight,
    Clock3,
    Stethoscope,
    RefreshCw,
    AlertCircle,
    CheckCircle2,
    Search,
    X,
} from 'lucide-react';

import ConfirmDialog from '../../components/common/ConfirmDialog';
import {
    getAppointmentsByDate,
    getEligibleDoctorsForCheckIn,
    confirmAppointment,
    checkInAppointment,
    markNoShow,
    rejectAppointment,
} from '../../services/receptionService';
import { fetchAllPages } from '../../utils/paging';
import { matchesCode, shortCode } from '../../utils/code';
import { getTodayString } from '../../utils/date';
import { ReceptionPageHero, ReceptionSparkCard } from './ReceptionUi';
import { getAvatarToneClass, getTwoLetterInitials } from '../admin/adminAvatarUtils';

import '../../styles/staff-portal.css';
import './ReceptionPages.css';

const STATUS_MAP = {
    1: { label: 'Chờ xác nhận', className: 'pending' },
    2: { label: 'Đã xác nhận', className: 'confirmed' },
    3: { label: 'Đã check-in', className: 'checked-in' },
    4: { label: 'Đã hoàn thành', className: 'completed' },
    5: { label: 'Đã hủy', className: 'cancelled' },
    6: { label: 'Không đến', className: 'no-show' },
};

function getStatus(status) {
    return (
        STATUS_MAP[Number(status)] || {
            label: 'Không xác định',
            className: 'unknown',
        }
    );
}

function formatCheckIn(value) {
    if (!value) return '—';

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) return value;

    return new Intl.DateTimeFormat('vi-VN', {
        hour: '2-digit',
        minute: '2-digit',
    }).format(date);
}

// Chỉ cho đánh dấu "không đến" khi giờ bắt đầu đã qua.
function hasSlotStarted(appointment) {
    const date = appointment.appointmentDate;
    const start = String(appointment.timeSlot ?? '')
        .split('-')[0]
        .trim();

    if (!date || !/^\d{2}:\d{2}$/.test(start)) return false;

    const startTime = new Date(`${date}T${start}:00`);

    if (Number.isNaN(startTime.getTime())) return false;

    return startTime <= new Date();
}

function uniqueSorted(values) {
    return [...new Set(values.filter(Boolean))].sort((a, b) => a.localeCompare(b, 'vi'));
}

// Chuẩn hóa dữ liệu API bác sĩ đủ điều kiện.
// Hỗ trợ API trả về mảng trực tiếp hoặc ApiResponse có trường data.
function getDoctorList(response) {
    if (Array.isArray(response)) return response;
    if (Array.isArray(response?.data)) return response.data;
    if (Array.isArray(response?.data?.data)) return response.data.data;

    return [];
}

function shiftDateString(dateString, offsetDays) {
    const base = /^\d{4}-\d{2}-\d{2}$/.test(dateString) ? new Date(`${dateString}T00:00:00`) : new Date();
    base.setDate(base.getDate() + offsetDays);
    const y = base.getFullYear();
    const m = String(base.getMonth() + 1).padStart(2, '0');
    const d = String(base.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
}

function ReceptionAppointmentsPage() {
    const [searchParams] = useSearchParams();
    const location = useLocation();

    const [date, setDate] = useState(() => {
        const fromUrl = searchParams.get('date') ?? '';

        return /^\d{4}-\d{2}-\d{2}$/.test(fromUrl) ? fromUrl : getTodayString();
    });

    const [appointments, setAppointments] = useState([]);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState('');
    const [reloadKey, setReloadKey] = useState(0);

    const [searchTerm, setSearchTerm] = useState('');
    const [doctorFilter, setDoctorFilter] = useState('all');
    const [departmentFilter, setDepartmentFilter] = useState('all');
    const [statusFilter, setStatusFilter] = useState('all');

    const [busyId, setBusyId] = useState(null);
    const [actionError, setActionError] = useState('');
    const [successMessage, setSuccessMessage] = useState(location.state?.message || '');

    // Dialog xác nhận các thao tác lịch hẹn.
    const [pendingAction, setPendingAction] = useState(null);

    // Modal nhập lý do từ chối/hủy lịch.
    const [rejectTarget, setRejectTarget] = useState(null);
    const [rejectReason, setRejectReason] = useState('');
    const [rejectError, setRejectError] = useState('');
    const [isRejecting, setIsRejecting] = useState(false);

    // Modal chọn bác sĩ khi check-in.
    const [checkInTarget, setCheckInTarget] = useState(null);
    const [eligibleDoctors, setEligibleDoctors] = useState([]);
    const [selectedDoctorUuid, setSelectedDoctorUuid] = useState('');
    const [isLoadingDoctors, setIsLoadingDoctors] = useState(false);
    const [isCheckingIn, setIsCheckingIn] = useState(false);
    const [checkInError, setCheckInError] = useState('');

    useEffect(() => {
        let cancelled = false;

        async function loadAppointments() {
            try {
                const response = await fetchAllPages((page, size) => getAppointmentsByDate(date, page, size));

                if (cancelled) return;

                setAppointments(response);
                setError('');
            } catch (err) {
                if (cancelled) return;

                setError(err?.message || 'Không thể tải danh sách lịch hẹn.');
            } finally {
                if (!cancelled) {
                    setIsLoading(false);
                }
            }
        }

        loadAppointments();

        return () => {
            cancelled = true;
        };
    }, [date, reloadKey]);

    const doctorOptions = useMemo(() => uniqueSorted(appointments.map((item) => item.doctorName)), [appointments]);

    const departmentOptions = useMemo(
        () => uniqueSorted(appointments.map((item) => item.departmentName)),
        [appointments]
    );

    const filteredAppointments = useMemo(() => {
        const keyword = searchTerm.trim().toLowerCase();

        return appointments.filter((item) => {
            const matchesDoctor = doctorFilter === 'all' || item.doctorName === doctorFilter;

            const matchesDepartment = departmentFilter === 'all' || item.departmentName === departmentFilter;

            const matchesStatus = statusFilter === 'all' || Number(item.status) === Number(statusFilter);

            const matchesSearch =
                !keyword ||
                matchesCode(item.uuid, keyword) ||
                String(item.patientName ?? '')
                    .toLowerCase()
                    .includes(keyword) ||
                String(item.patientPhone ?? '').includes(keyword) ||
                String(item.reason ?? '')
                    .toLowerCase()
                    .includes(keyword);

            return matchesDoctor && matchesDepartment && matchesStatus && matchesSearch;
        });
    }, [appointments, doctorFilter, departmentFilter, statusFilter, searchTerm]);

    const pendingCount = appointments.filter((item) => Number(item.status) === 1).length;

    const waitingCount = appointments.filter((item) => Number(item.status) === 3).length;

    const reload = () => {
        setIsLoading(true);
        setError('');
        setReloadKey((key) => key + 1);
    };

    const handleDateChange = (event) => {
        const value = event.target.value;

        if (!value) return;

        setDate(value);
        setIsLoading(true);
        setError('');
        setSuccessMessage('');
        setActionError('');
    };

    // Mở ConfirmDialog, chưa gọi API ở bước này.
    const runAction = (appointment, action, confirmText, successText) => {
        const id = appointment?.uuid;

        if (!id) {
            setActionError('Không tìm thấy mã lịch khám.');
            return;
        }

        setActionError('');
        setSuccessMessage('');

        setPendingAction({
            id,
            action,
            confirmText,
            successText,
        });
    };

    // Chỉ gọi API khi người dùng xác nhận trong ConfirmDialog.
    const confirmPendingAction = async () => {
        if (!pendingAction?.id || !pendingAction.action) return;

        const currentAction = pendingAction;

        try {
            setBusyId(currentAction.id);
            setActionError('');
            setSuccessMessage('');

            await currentAction.action(currentAction.id);

            setSuccessMessage(currentAction.successText);
            setPendingAction(null);
            reload();
        } catch (err) {
            setActionError(err?.message || 'Thao tác thất bại.');
            setPendingAction(null);
        } finally {
            setBusyId(null);
        }
    };

    const who = (appointment) => (appointment.patientName ? ` của ${appointment.patientName}` : '');

    const handleConfirm = (appointment) =>
        runAction(
            appointment,
            confirmAppointment,
            `Xác nhận lịch khám #${shortCode(appointment.uuid)}${who(appointment)}?`,
            `Đã xác nhận lịch khám #${shortCode(appointment.uuid)}.`
        );

    // Check-in: lấy danh sách bác sĩ đủ điều kiện trước.
    const handleCheckIn = async (appointment) => {
        const appointmentUuid = appointment?.uuid;

        if (!appointmentUuid) {
            setActionError('Không tìm thấy mã lịch khám.');
            return;
        }

        try {
            setBusyId(appointmentUuid);
            setActionError('');
            setSuccessMessage('');
            setCheckInError('');
            setCheckInTarget(null);
            setEligibleDoctors([]);
            setSelectedDoctorUuid('');
            setIsLoadingDoctors(true);

            const response = await getEligibleDoctorsForCheckIn(appointmentUuid);

            const doctors = getDoctorList(response);

            setCheckInTarget(appointment);
            setEligibleDoctors(doctors);

            if (doctors.length === 0) {
                setCheckInError('Hiện không có bác sĩ đủ điều kiện hoặc còn chỗ nhận khám trong khung giờ này.');
            }
        } catch (err) {
            setActionError(err?.message || 'Không thể tải danh sách bác sĩ đủ điều kiện check-in.');
        } finally {
            setIsLoadingDoctors(false);
            setBusyId(null);
        }
    };

    const closeCheckIn = () => {
        if (isCheckingIn) return;

        setCheckInTarget(null);
        setEligibleDoctors([]);
        setSelectedDoctorUuid('');
        setCheckInError('');
    };

    // Gửi appointmentUuid + doctorUuid khi xác nhận check-in.
    const confirmCheckIn = async () => {
        const appointmentUuid = checkInTarget?.uuid;

        if (!appointmentUuid) {
            setCheckInError('Không tìm thấy mã lịch khám.');
            return;
        }

        if (!selectedDoctorUuid) {
            setCheckInError('Vui lòng chọn bác sĩ khám.');
            return;
        }

        try {
            setIsCheckingIn(true);
            setBusyId(appointmentUuid);
            setCheckInError('');
            setActionError('');
            setSuccessMessage('');

            await checkInAppointment(appointmentUuid, selectedDoctorUuid);

            setCheckInTarget(null);
            setEligibleDoctors([]);
            setSelectedDoctorUuid('');

            setSuccessMessage(`Đã check-in lịch khám #${shortCode(appointmentUuid)}. Bệnh nhân đang chờ khám.`);

            reload();
        } catch (err) {
            setCheckInError(err?.message || 'Không thể check-in lịch khám.');
        } finally {
            setIsCheckingIn(false);
            setBusyId(null);
        }
    };

    const handleNoShow = (appointment) =>
        runAction(
            appointment,
            markNoShow,
            `Đánh dấu bệnh nhân không đến cho lịch khám #${shortCode(appointment.uuid)}${who(appointment)}? Thao tác này không thể hoàn tác.`,
            `Đã đánh dấu lịch khám #${shortCode(appointment.uuid)} là bệnh nhân không đến.`
        );

    const openReject = (appointment) => {
        setRejectTarget(appointment);
        setRejectReason('');
        setRejectError('');
        setSuccessMessage('');
        setActionError('');
    };

    const closeReject = () => {
        if (isRejecting) return;

        setRejectTarget(null);
        setRejectReason('');
        setRejectError('');
    };

    const handleReject = async (event) => {
        event.preventDefault();

        const id = rejectTarget?.uuid;
        const reason = rejectReason.trim();

        if (!id) {
            setRejectError('Không tìm thấy mã lịch khám.');
            return;
        }

        if (!reason) {
            setRejectError('Vui lòng nhập lý do.');
            return;
        }

        if (reason.length > 500) {
            setRejectError('Lý do không được vượt quá 500 ký tự.');
            return;
        }

        try {
            setIsRejecting(true);
            setRejectError('');

            await rejectAppointment(id, reason);

            const isPending = Number(rejectTarget.status) === 1;

            setRejectTarget(null);
            setRejectReason('');

            setSuccessMessage(
                isPending ? `Đã từ chối lịch khám #${shortCode(id)}.` : `Đã hủy lịch khám #${shortCode(id)}.`
            );

            reload();
        } catch (err) {
            setRejectError(err?.message || 'Không thể hủy lịch hẹn.');
        } finally {
            setIsRejecting(false);
        }
    };

    const isRejectPending = Number(rejectTarget?.status) === 1;
    const confirmedCount = appointments.filter((item) => Number(item.status) === 2).length;

    return (
        <main className="doctor-appointments-page">
            <ReceptionPageHero
                breadcrumb="Lịch hẹn trong ngày"
                icon={CalendarDays}
                title="Lịch hẹn trong ngày"
                description="Xác nhận hoặc từ chối lịch đặt online, check-in khi bệnh nhân đến khám."
            />

            <section className="reception-spark-grid">
                <ReceptionSparkCard
                    tone="blue"
                    icon={CalendarDays}
                    label="Tổng lịch trong ngày"
                    value={appointments.length.toLocaleString('vi-VN')}
                />
                <ReceptionSparkCard
                    tone="amber"
                    icon={Clock3}
                    label="Chờ xác nhận"
                    value={pendingCount.toLocaleString('vi-VN')}
                />
                <ReceptionSparkCard
                    tone="teal"
                    icon={CheckCircle2}
                    label="Đã xác nhận"
                    value={confirmedCount.toLocaleString('vi-VN')}
                />
                <ReceptionSparkCard
                    tone="green"
                    icon={Stethoscope}
                    label="Đang chờ khám"
                    value={waitingCount.toLocaleString('vi-VN')}
                />
            </section>

            {successMessage && (
                <p className="doctor-feedback doctor-feedback-success" role="status">
                    <CheckCircle2 size={18} />
                    {successMessage}
                </p>
            )}

            {actionError && (
                <p className="doctor-feedback doctor-feedback-error" role="alert">
                    <AlertCircle size={18} />
                    {actionError}
                </p>
            )}

            <section className="reception-filter-card">
                <div className="reception-filter-date-row">
                    <div className="reception-date-stepper">
                        <button
                            type="button"
                            className="reception-step-btn"
                            aria-label="Ngày trước"
                            onClick={() =>
                                handleDateChange({
                                    target: { value: shiftDateString(date, -1) },
                                })
                            }
                        >
                            <ChevronLeft size={16} />
                        </button>
                        <input type="date" aria-label="Ngày khám" value={date} onChange={handleDateChange} />
                        <button
                            type="button"
                            className="reception-step-btn"
                            aria-label="Ngày sau"
                            onClick={() =>
                                handleDateChange({
                                    target: { value: shiftDateString(date, 1) },
                                })
                            }
                        >
                            <ChevronRight size={16} />
                        </button>
                    </div>

                    <div className="reception-date-quick">
                        <button
                            type="button"
                            className={`reception-quick-btn ${date === shiftDateString(getTodayString(), -1) ? 'active' : ''}`}
                            onClick={() =>
                                handleDateChange({
                                    target: { value: shiftDateString(getTodayString(), -1) },
                                })
                            }
                        >
                            Hôm qua
                        </button>
                        <button
                            type="button"
                            className={`reception-quick-btn ${date === getTodayString() ? 'active' : ''}`}
                            onClick={() =>
                                handleDateChange({
                                    target: { value: getTodayString() },
                                })
                            }
                        >
                            Hôm nay
                        </button>
                        <button
                            type="button"
                            className={`reception-quick-btn ${date === shiftDateString(getTodayString(), 1) ? 'active' : ''}`}
                            onClick={() =>
                                handleDateChange({
                                    target: { value: shiftDateString(getTodayString(), 1) },
                                })
                            }
                        >
                            Ngày mai
                        </button>
                    </div>

                    <button
                        type="button"
                        className="doctor-secondary-button reception-spacer"
                        onClick={reload}
                        disabled={isLoading}
                    >
                        <RefreshCw size={15} className={isLoading ? 'doctor-spin' : ''} />
                        Làm mới
                    </button>
                </div>

                <div className="reception-filter-row">
                    <div className="reception-search-box">
                        <Search size={16} />

                        <input
                            value={searchTerm}
                            onChange={(event) => setSearchTerm(event.target.value)}
                            placeholder="Tìm mã lịch, tên hoặc SĐT bệnh nhân..."
                            aria-label="Tìm lịch hẹn"
                        />
                    </div>

                    <select
                        className="reception-select-inline"
                        aria-label="Lọc bác sĩ"
                        value={doctorFilter}
                        onChange={(event) => setDoctorFilter(event.target.value)}
                    >
                        <option value="all">Tất cả bác sĩ</option>

                        {doctorOptions.map((name) => (
                            <option key={name} value={name}>
                                {name}
                            </option>
                        ))}
                    </select>

                    <select
                        className="reception-select-inline"
                        aria-label="Lọc chuyên khoa"
                        value={departmentFilter}
                        onChange={(event) => setDepartmentFilter(event.target.value)}
                    >
                        <option value="all">Tất cả chuyên khoa</option>

                        {departmentOptions.map((name) => (
                            <option key={name} value={name}>
                                {name}
                            </option>
                        ))}
                    </select>

                    <select
                        className="reception-select-inline"
                        aria-label="Lọc trạng thái"
                        value={statusFilter}
                        onChange={(event) => setStatusFilter(event.target.value)}
                    >
                        <option value="all">Tất cả trạng thái</option>

                        {Object.entries(STATUS_MAP).map(([code, item]) => (
                            <option key={code} value={code}>
                                {item.label}
                            </option>
                        ))}
                    </select>
                </div>
            </section>

            <section className="reception-table-card">
                <div className="reception-table-card__head">
                    <h2>Danh sách lịch hẹn</h2>
                    <span className="reception-count-pill">{filteredAppointments.length} lịch</span>
                </div>

                {isLoading ? (
                    <div className="doctor-state" role="status">
                        <span className="doctor-spinner" />
                        <h3>Đang tải lịch hẹn</h3>
                        <p>Vui lòng đợi trong giây lát.</p>
                    </div>
                ) : error ? (
                    <div className="doctor-state doctor-state-error">
                        <AlertCircle size={30} />
                        <h3>Không thể tải lịch hẹn</h3>
                        <p>{error}</p>

                        <button type="button" className="doctor-primary-button" onClick={reload}>
                            Thử lại
                        </button>
                    </div>
                ) : filteredAppointments.length === 0 ? (
                    <div className="doctor-state">
                        <CalendarDays size={34} />
                        <h3>Không có lịch hẹn</h3>
                        <p>Ngày này chưa có lịch nào, hoặc không có lịch khớp điều kiện lọc.</p>
                    </div>
                ) : (
                    <div className="reception-queue-list reception-queue-list--flush">
                        {filteredAppointments.map((appointment, index) => {
                            const status = getStatus(appointment.status);
                            const statusCode = Number(appointment.status);

                            const isBusy = busyId !== null;
                            const isThisBusy = busyId === appointment.uuid;

                            return (
                                <article className="reception-queue-row" key={appointment.uuid ?? index}>
                                    <div className="reception-queue-time">
                                        <strong>{appointment.timeSlot || '—'}</strong>
                                        <span className="reception-id-pill">#{shortCode(appointment.uuid)}</span>
                                    </div>

                                    <div className="reception-queue-info">
                                        <div className="reception-queue-title">
                                            <span
                                                className={`reception-avatar-mini ${getAvatarToneClass(appointment.patientName)}`}
                                                aria-hidden="true"
                                            >
                                                {getTwoLetterInitials(appointment.patientName)}
                                            </span>
                                            <strong>{appointment.patientName || 'Chưa có thông tin'}</strong>
                                            {appointment.patientPhone && (
                                                <span className="reception-queue-phone">{appointment.patientPhone}</span>
                                            )}
                                            <span className={`doctor-status doctor-status-${status.className}`}>
                                                {status.label}
                                            </span>
                                        </div>

                                        <div className="reception-queue-meta">
                                            <span className="reception-dept-pill">
                                                {appointment.departmentName || 'Chưa phân khoa'}
                                            </span>
                                            <span>BS: {appointment.doctorName || 'Chưa phân công'}</span>
                                            {appointment.checkedInAt && (
                                                <>
                                                    <span className="reception-dot" aria-hidden="true">
                                                        ·
                                                    </span>
                                                    <span className="reception-checkin-tag">
                                                        Check-in {formatCheckIn(appointment.checkedInAt)}
                                                    </span>
                                                </>
                                            )}
                                        </div>

                                        {appointment.reason && (
                                            <p className="reception-queue-reason">Lý do: {appointment.reason}</p>
                                        )}
                                    </div>

                                    <div className="reception-queue-actions">
                                        {statusCode === 1 && (
                                            <>
                                                <button
                                                    type="button"
                                                    className="reception-pill-btn reception-pill-btn--danger"
                                                    onClick={() => openReject(appointment)}
                                                    disabled={isBusy}
                                                >
                                                    Từ chối
                                                </button>

                                                <button
                                                    type="button"
                                                    className="reception-pill-btn reception-pill-btn--primary"
                                                    onClick={() => handleConfirm(appointment)}
                                                    disabled={isBusy}
                                                >
                                                    {isThisBusy ? 'Đang xử lý...' : 'Xác nhận'}
                                                </button>
                                            </>
                                        )}

                                        {statusCode === 2 && (
                                            <>
                                                {hasSlotStarted(appointment) && (
                                                    <button
                                                        type="button"
                                                        className="reception-pill-btn reception-pill-btn--warning"
                                                        onClick={() => handleNoShow(appointment)}
                                                        disabled={isBusy}
                                                    >
                                                        Không đến
                                                    </button>
                                                )}

                                                <button
                                                    type="button"
                                                    className="reception-pill-btn reception-pill-btn--danger"
                                                    onClick={() => openReject(appointment)}
                                                    disabled={isBusy}
                                                >
                                                    Hủy lịch
                                                </button>

                                                <button
                                                    type="button"
                                                    className="reception-pill-btn reception-pill-btn--primary"
                                                    onClick={() => handleCheckIn(appointment)}
                                                    disabled={isBusy}
                                                >
                                                    {isThisBusy ? 'Đang xử lý...' : 'Check-in'}
                                                </button>
                                            </>
                                        )}

                                        {(statusCode === 3 || statusCode === 4) && (
                                            <Link
                                                to={`/reception/billing/${appointment.uuid}?date=${appointment.appointmentDate ?? date}`}
                                                className="reception-pill-btn reception-pill-btn--info"
                                            >
                                                Thu ngân
                                            </Link>
                                        )}
                                    </div>
                                </article>
                            );
                        })}
                    </div>
                )}

                <div className="reception-table-card__footer">
                    <span>
                        Hiển thị <strong>{filteredAppointments.length}</strong> / {appointments.length} lịch hẹn trong
                        ngày
                    </span>
                </div>
            </section>

            {/* Dialog xác nhận các thao tác lịch khám */}
            <ConfirmDialog
                open={Boolean(pendingAction)}
                title="Xác nhận thao tác"
                message={pendingAction?.confirmText || ''}
                confirmText="Xác nhận"
                cancelText="Hủy"
                onCancel={() => setPendingAction(null)}
                onConfirm={confirmPendingAction}
            />

            {/* Modal chọn bác sĩ để check-in */}
            {checkInTarget && (
                <div
                    className="doctor-modal-backdrop reception-checkin-backdrop"
                    onMouseDown={(event) => {
                        if (event.target === event.currentTarget) {
                            closeCheckIn();
                        }
                    }}
                >
                    <section
                        className="doctor-modal reception-checkin-modal"
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="reception-checkin-title"
                    >
                        <div className="doctor-modal-heading">
                            <div>
                                <span className="doctor-page-eyebrow">
                                    <Stethoscope size={15} />
                                    CHỌN BÁC SĨ KHÁM
                                </span>

                                <h2 id="reception-checkin-title">Lịch khám #{shortCode(checkInTarget.uuid)}</h2>

                                {checkInTarget.patientName && <p>Bệnh nhân: {checkInTarget.patientName}</p>}

                                <p>
                                    {checkInTarget.departmentName || 'Chưa có thông tin chuyên khoa'}
                                    {' · '}
                                    {checkInTarget.timeSlot || 'Chưa có khung giờ'}
                                </p>
                            </div>

                            <button
                                type="button"
                                className="doctor-modal-close"
                                onClick={closeCheckIn}
                                disabled={isCheckingIn}
                                aria-label="Đóng"
                            >
                                <X size={20} />
                            </button>
                        </div>

                        {isLoadingDoctors ? (
                            <div className="doctor-state" role="status">
                                <span className="doctor-spinner" />
                                <h3>Đang tải bác sĩ</h3>
                                <p>Đang kiểm tra bác sĩ có lịch làm việc và còn chỗ trong khung giờ này.</p>
                            </div>
                        ) : (
                            <>
                                {eligibleDoctors.length > 0 ? (
                                    <label className="doctor-form-field">
                                        <span>
                                            Bác sĩ tiếp nhận <b>*</b>
                                        </span>

                                        <select
                                            value={selectedDoctorUuid}
                                            onChange={(event) => {
                                                setSelectedDoctorUuid(event.target.value);
                                                setCheckInError('');
                                            }}
                                            disabled={isCheckingIn}
                                            required
                                        >
                                            <option value="">-- Chọn bác sĩ --</option>

                                            {eligibleDoctors.map((doctor) => (
                                                <option key={doctor.doctorUuid} value={doctor.doctorUuid}>
                                                    {doctor.doctorName}
                                                    {' — còn '}
                                                    {doctor.remainingCapacity}
                                                    {' chỗ'}
                                                </option>
                                            ))}
                                        </select>
                                    </label>
                                ) : (
                                    <div className="doctor-state doctor-state-error">
                                        <AlertCircle size={28} />
                                        <h3>Chưa có bác sĩ phù hợp</h3>
                                        <p>{checkInError || 'Không có bác sĩ đủ điều kiện check-in cho lịch này.'}</p>
                                    </div>
                                )}

                                {eligibleDoctors.length > 0 && checkInError && (
                                    <p className="doctor-feedback doctor-feedback-error" role="alert">
                                        <AlertCircle size={17} />
                                        {checkInError}
                                    </p>
                                )}

                                <div className="doctor-modal-actions">
                                    <button
                                        type="button"
                                        className="doctor-secondary-button"
                                        onClick={closeCheckIn}
                                        disabled={isCheckingIn}
                                    >
                                        Đóng
                                    </button>

                                    <button
                                        type="button"
                                        className="doctor-primary-button"
                                        onClick={confirmCheckIn}
                                        disabled={isCheckingIn || !selectedDoctorUuid || eligibleDoctors.length === 0}
                                    >
                                        {isCheckingIn ? 'Đang check-in...' : 'Xác nhận check-in'}
                                    </button>
                                </div>
                            </>
                        )}
                    </section>
                </div>
            )}

            {/* Modal nhập lý do từ chối hoặc hủy lịch */}
            {rejectTarget && (
                <div
                    className="doctor-modal-backdrop"
                    onMouseDown={(event) => {
                        if (event.target === event.currentTarget) {
                            closeReject();
                        }
                    }}
                >
                    <section
                        className="doctor-modal"
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="reception-reject-title"
                    >
                        <div className="doctor-modal-heading">
                            <div>
                                <span className="doctor-page-eyebrow">
                                    <AlertCircle size={15} />
                                    {isRejectPending ? 'TỪ CHỐI LỊCH' : 'HỦY LỊCH'}
                                </span>

                                <h2 id="reception-reject-title">Lịch khám #{shortCode(rejectTarget.uuid)}</h2>

                                {rejectTarget.patientName && <p>Bệnh nhân: {rejectTarget.patientName}</p>}
                            </div>

                            <button
                                type="button"
                                className="doctor-modal-close"
                                onClick={closeReject}
                                disabled={isRejecting}
                                aria-label="Đóng"
                            >
                                <X size={20} />
                            </button>
                        </div>

                        <form onSubmit={handleReject}>
                            <label className="doctor-form-field">
                                <span>
                                    Lý do {isRejectPending ? 'từ chối' : 'hủy'} <b>*</b>
                                </span>

                                <textarea
                                    value={rejectReason}
                                    onChange={(event) => setRejectReason(event.target.value)}
                                    rows={4}
                                    maxLength={500}
                                    required
                                    placeholder="Nhập lý do..."
                                    disabled={isRejecting}
                                />

                                <small>{rejectReason.length}/500 ký tự</small>
                            </label>

                            {rejectError && (
                                <p className="doctor-feedback doctor-feedback-error" role="alert">
                                    <AlertCircle size={17} />
                                    {rejectError}
                                </p>
                            )}

                            <div className="doctor-modal-actions">
                                <button
                                    type="button"
                                    className="doctor-secondary-button"
                                    onClick={closeReject}
                                    disabled={isRejecting}
                                >
                                    Đóng
                                </button>

                                <button type="submit" className="doctor-primary-button" disabled={isRejecting}>
                                    {isRejecting ? 'Đang xử lý...' : isRejectPending ? 'Từ chối lịch' : 'Hủy lịch'}
                                </button>
                            </div>
                        </form>
                    </section>
                </div>
            )}
        </main>
    );
}

export default ReceptionAppointmentsPage;
