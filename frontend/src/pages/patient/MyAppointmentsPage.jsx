import { useEffect, useMemo, useState } from 'react';
import {
    CalendarDays,
    RefreshCw,
    Search,
    X,
    Ban,
    AlertCircle,
} from 'lucide-react';
import { getMyAppointments, cancelAppointment } from '../../services/appointmentService';
import { fetchAllPages } from '../../utils/paging';
import './MyAppointmentsPage.css';
import { Link } from 'react-router-dom';

const STATUS_MAP = {
    1: { label: 'Chờ xác nhận', className: 'pending' },
    2: { label: 'Đã xác nhận', className: 'confirmed' },
    3: { label: 'Đã check-in', className: 'checked-in' },
    4: { label: 'Đã hoàn thành', className: 'completed' },
    5: { label: 'Đã hủy', className: 'cancelled' },
    6: { label: 'Không đến', className: 'no-show' },
};

const CANCELLABLE_STATUSES = [1, 2];

function getStatus(status) {
    const key = String(status);
    return (
        STATUS_MAP[key] || {
            label: 'Không xác định',
            className: 'unknown',
        }
    );
}

function formatDate(value) {
    if (!value) return 'Chưa có thông tin';

    const date = new Date(`${value}T00:00:00`);

    if (Number.isNaN(date.getTime())) return value;

    return new Intl.DateTimeFormat('vi-VN', {
        weekday: 'long',
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
    }).format(date);
}

function formatDateTime(value) {
    if (!value) return 'Chưa có thông tin';

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) return value;

    return new Intl.DateTimeFormat('vi-VN', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
    }).format(date);
}

function formatShortDateParts(value) {
    if (!value) return { day: '--', monthYear: '--/--' };
    const date = new Date(`${value}T00:00:00`);
    if (Number.isNaN(date.getTime())) return { day: '--', monthYear: value };

    const day = String(date.getDate()).padStart(2, '0');
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const year = date.getFullYear();
    const weekday = new Intl.DateTimeFormat('vi-VN', { weekday: 'short' }).format(date);

    return { day, monthYear: `Th${month}/${year}`, weekday };
}

function normalizeSearchText(value) {
    return String(value ?? '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .trim();
}

function MyAppointmentsPage() {
    const [appointments, setAppointments] = useState([]);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState('');
    const [reloadKey, setReloadKey] = useState(0);

    const [searchQuery, setSearchQuery] = useState('');
    const [statusFilter, setStatusFilter] = useState('all');

    const [selectedAppointment, setSelectedAppointment] = useState(null);
    const [cancelReason, setCancelReason] = useState('');
    const [cancelError, setCancelError] = useState('');
    const [isCancelling, setIsCancelling] = useState(false);

    useEffect(() => {
        let cancelled = false;

        fetchAllPages(getMyAppointments)
            .then((items) => {
                if (cancelled) return;

                setAppointments(items);
                setError('');
            })
            .catch((err) => {
                if (cancelled) return;

                setError(err?.message || 'Không thể tải danh sách lịch khám. Vui lòng thử lại.');
            })
            .finally(() => {
                if (!cancelled) {
                    setIsLoading(false);
                }
            });

        return () => {
            cancelled = true;
        };
    }, [reloadKey]);

    const handleRetry = () => {
        setError('');
        setIsLoading(true);
        setReloadKey((key) => key + 1);
    };

    const openCancelDialog = (appointment) => {
        setSelectedAppointment(appointment);
        setCancelReason('');
        setCancelError('');
    };

    const closeCancelDialog = () => {
        if (isCancelling) return;

        setSelectedAppointment(null);
        setCancelReason('');
        setCancelError('');
    };

    const handleCancelAppointment = async (event) => {
        event.preventDefault();

        if (!selectedAppointment?.uuid) {
            setCancelError('Không tìm thấy mã lịch khám. Vui lòng tải lại danh sách.');
            return;
        }

        if (cancelReason.length > 500) {
            setCancelError('Lý do hủy không được vượt quá 500 ký tự.');
            return;
        }

        try {
            setIsCancelling(true);
            setCancelError('');

            await cancelAppointment(selectedAppointment.uuid, cancelReason.trim());

            setSelectedAppointment(null);
            setCancelReason('');
            setIsLoading(true);
            setError('');
            setReloadKey((key) => key + 1);
        } catch (err) {
            setCancelError(err?.message || 'Không thể hủy lịch khám. Vui lòng thử lại.');
        } finally {
            setIsCancelling(false);
        }
    };

    const pendingCount = appointments.filter((appointment) => Number(appointment.status) === 1).length;

    const confirmedCount = appointments.filter((appointment) => Number(appointment.status) === 2).length;

    const completedCount = appointments.filter((appointment) => Number(appointment.status) === 4).length;

    const filteredAppointments = useMemo(() => {
        const keyword = normalizeSearchText(searchQuery);

        return appointments.filter((appointment) => {
            if (statusFilter !== 'all' && String(appointment.status) !== statusFilter) {
                return false;
            }

            if (!keyword) return true;

            const searchable = normalizeSearchText(
                [
                    appointment.doctorName,
                    appointment.departmentName,
                    appointment.reason,
                    appointment.timeSlot,
                    appointment.appointmentDate,
                    formatDate(appointment.appointmentDate),
                    getStatus(appointment.status).label,
                ]
                    .filter(Boolean)
                    .join(' ')
            );

            return searchable.includes(keyword);
        });
    }, [appointments, searchQuery, statusFilter]);

    const hasActiveFilter = Boolean(searchQuery.trim()) || statusFilter !== 'all';

    return (
        <div className="my-appointments-page">
            <section className="my-appointments-hero">
                <div className="my-appointments-hero-content">
                    <span className="my-appointments-eyebrow">
                        <CalendarDays size={16} />
                        QUẢN LÝ LỊCH KHÁM
                    </span>

                    <h1>Lịch khám của tôi</h1>

                    <p>
                        Theo dõi lịch hẹn, kiểm tra thông tin khám và quản lý lịch khám của bạn tại Bệnh viện Nam Lương
                        Sơn.
                    </p>
                </div>

                <div className="my-appointments-hero-icon" aria-hidden="true">
                    <CalendarDays size={72} strokeWidth={1.3} />
                </div>
            </section>

            <section className="appointment-summary" aria-label="Tổng quan lịch khám">
                <article className="appointment-summary-card">
                    <p>
                        <span className="summary-dot summary-dot-pending" aria-hidden="true" />
                        Chờ xác nhận
                    </p>
                    <strong>{pendingCount}</strong>
                </article>

                <article className="appointment-summary-card">
                    <p>
                        <span className="summary-dot summary-dot-confirmed" aria-hidden="true" />
                        Đã xác nhận
                    </p>
                    <strong>{confirmedCount}</strong>
                </article>

                <article className="appointment-summary-card">
                    <p>
                        <span className="summary-dot summary-dot-completed" aria-hidden="true" />
                        Đã hoàn thành
                    </p>
                    <strong>{completedCount}</strong>
                </article>

                <article className="appointment-summary-card">
                    <p>
                        <span className="summary-dot summary-dot-total" aria-hidden="true" />
                        Tổng lịch khám
                    </p>
                    <strong>{appointments.length}</strong>
                </article>
            </section>

            <section className="appointment-list-section">
                <div className="appointment-list-heading">
                    <div>
                        <h2>Danh sách lịch hẹn</h2>
                        <p>
                            {hasActiveFilter
                                ? `Hiển thị ${filteredAppointments.length} / ${appointments.length} lịch khám`
                                : `${appointments.length} lịch khám đã đăng ký`}
                        </p>
                    </div>

                    <button
                        type="button"
                        className="appointment-refresh-button"
                        onClick={handleRetry}
                        disabled={isLoading}
                    >
                        <RefreshCw size={15} className={isLoading ? 'refresh-spinning' : ''} />
                        Làm mới
                    </button>
                </div>

                {!isLoading && !error && appointments.length > 0 && (
                    <div className="appointment-toolbar">
                        <div className="appointment-search-box">
                            <Search size={16} aria-hidden="true" />
                            <input
                                type="search"
                                value={searchQuery}
                                onChange={(event) => setSearchQuery(event.target.value)}
                                placeholder="Tìm theo bác sĩ, chuyên khoa, ngày khám, lý do..."
                                aria-label="Tìm kiếm lịch khám"
                            />
                            {searchQuery && (
                                <button
                                    type="button"
                                    className="appointment-search-clear"
                                    aria-label="Xóa từ khóa tìm kiếm"
                                    onClick={() => setSearchQuery('')}
                                >
                                    <X size={14} />
                                </button>
                            )}
                        </div>

                        <select
                            className="appointment-filter-select"
                            value={statusFilter}
                            onChange={(event) => setStatusFilter(event.target.value)}
                            aria-label="Lọc theo trạng thái"
                        >
                            <option value="all">Tất cả trạng thái</option>
                            <option value="1">Chờ xác nhận</option>
                            <option value="2">Đã xác nhận</option>
                            <option value="3">Đã check-in</option>
                            <option value="4">Đã hoàn thành</option>
                            <option value="5">Đã hủy</option>
                            <option value="6">Không đến</option>
                        </select>
                    </div>
                )}

                {isLoading ? (
                    <div className="appointment-state" role="status" aria-live="polite">
                        <span className="appointment-spinner" />
                        <h3>Đang tải lịch khám</h3>
                        <p>Vui lòng đợi trong giây lát...</p>
                    </div>
                ) : error ? (
                    <div className="appointment-state appointment-error-state">
                        <span className="appointment-state-icon">
                            <AlertCircle size={30} />
                        </span>
                        <h3>Không thể tải lịch khám</h3>
                        <p>{error}</p>
                        <button type="button" className="appointment-primary-button" onClick={handleRetry}>
                            <RefreshCw size={16} />
                            Thử lại
                        </button>
                    </div>
                ) : appointments.length === 0 ? (
                    <div className="appointment-state">
                        <span className="appointment-state-icon">
                            <CalendarDays size={32} />
                        </span>
                        <h3>Bạn chưa có lịch khám nào</h3>
                        <p>Khi đặt lịch khám thành công, thông tin sẽ hiển thị tại đây.</p>
                        <Link to="/appointments" className="appointment-primary-button">
                            Đặt lịch khám
                        </Link>
                    </div>
                ) : filteredAppointments.length === 0 ? (
                    <div className="appointment-state appointment-empty-filter">
                        <span className="appointment-state-icon">
                            <Search size={26} />
                        </span>
                        <h3>Không tìm thấy lịch khám phù hợp</h3>
                        <p>Thử thay đổi từ khóa tìm kiếm hoặc chọn trạng thái khác.</p>
                        <button
                            type="button"
                            className="appointment-refresh-button"
                            onClick={() => {
                                setSearchQuery('');
                                setStatusFilter('all');
                            }}
                        >
                            Xóa bộ lọc
                        </button>
                    </div>
                ) : (
                    <div className="appointment-list">
                        {filteredAppointments.map((appointment, index) => {
                            const status = getStatus(appointment.status);
                            const canCancel = CANCELLABLE_STATUSES.includes(Number(appointment.status));
                            const dateParts = formatShortDateParts(appointment.appointmentDate);

                            return (
                                <article
                                    className="appointment-row"
                                    key={
                                        appointment.uuid ??
                                        `${appointment.appointmentDate}-${appointment.timeSlot}-${index}`
                                    }
                                >
                                    <div className="appointment-date-badge" aria-label={formatDate(appointment.appointmentDate)}>
                                        <span className="appointment-date-weekday">{dateParts.weekday}</span>
                                        <strong>{dateParts.day}</strong>
                                        <small>{dateParts.monthYear}</small>
                                    </div>

                                    <div className="appointment-row-main">
                                        <div className="appointment-row-header">
                                            <div className="appointment-row-title">
                                                <strong>{appointment.departmentName || 'Chuyên khoa'}</strong>
                                                <span className="appointment-row-dot" aria-hidden="true">
                                                    ·
                                                </span>
                                                <span className="appointment-row-doctor">
                                                    {appointment.doctorName || 'Chưa phân công bác sĩ'}
                                                </span>
                                            </div>

                                            <span className={`appointment-status appointment-status-${status.className}`}>
                                                {status.label}
                                            </span>
                                        </div>

                                        <div className="appointment-row-meta">
                                            <span>{appointment.timeSlot || 'Chưa có khung giờ'}</span>
                                            <span className="appointment-row-dot" aria-hidden="true">
                                                ·
                                            </span>
                                            <span>{formatDate(appointment.appointmentDate)}</span>
                                            {appointment.checkedInAt && (
                                                <>
                                                    <span className="appointment-row-dot" aria-hidden="true">
                                                        ·
                                                    </span>
                                                    <span className="appointment-meta-checkin">
                                                        Check-in: {formatDateTime(appointment.checkedInAt)}
                                                    </span>
                                                </>
                                            )}
                                        </div>

                                        {appointment.reason && (
                                            <p className="appointment-row-reason">
                                                <span>Lý do: {appointment.reason}</span>
                                            </p>
                                        )}

                                        <div className="appointment-row-footer">
                                            <span className="appointment-created-at">
                                                Tạo lúc: {formatDateTime(appointment.createdAt)}
                                            </span>

                                            {canCancel && (
                                                <button
                                                    type="button"
                                                    className="appointment-cancel-button"
                                                    onClick={() => openCancelDialog(appointment)}
                                                >
                                                    <Ban size={14} />
                                                    Hủy lịch
                                                </button>
                                            )}
                                        </div>
                                    </div>
                                </article>
                            );
                        })}
                    </div>
                )}
            </section>

            {selectedAppointment && (
                <div
                    className="cancel-dialog-backdrop"
                    onMouseDown={(event) => {
                        if (event.target === event.currentTarget) {
                            closeCancelDialog();
                        }
                    }}
                >
                    <section
                        className="cancel-dialog"
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="cancel-dialog-title"
                    >
                        <div className="cancel-dialog-heading">
                            <span className="cancel-dialog-icon">
                                <Ban size={23} />
                            </span>

                            <button
                                type="button"
                                className="cancel-dialog-close"
                                aria-label="Đóng hộp thoại"
                                onClick={closeCancelDialog}
                                disabled={isCancelling}
                            >
                                <X size={20} />
                            </button>
                        </div>

                        <h2 id="cancel-dialog-title">Xác nhận hủy lịch khám</h2>

                        <p className="cancel-dialog-description">
                            Bạn có chắc chắn muốn hủy lịch khám vào ngày{' '}
                            <strong>{formatDate(selectedAppointment.appointmentDate)}</strong> lúc{' '}
                            <strong>{selectedAppointment.timeSlot}</strong>?
                        </p>

                        <form onSubmit={handleCancelAppointment}>
                            <label htmlFor="cancel-reason">
                                Lý do hủy lịch <span className="cancel-optional">(không bắt buộc)</span>
                            </label>

                            <textarea
                                id="cancel-reason"
                                value={cancelReason}
                                onChange={(event) => {
                                    setCancelReason(event.target.value);
                                    setCancelError('');
                                }}
                                placeholder="Nhập lý do nếu bạn muốn..."
                                rows={4}
                                maxLength={500}
                                disabled={isCancelling}
                            />

                            <div className="cancel-character-count">{cancelReason.length}/500 ký tự</div>

                            {cancelError && (
                                <p className="cancel-dialog-error" role="alert">
                                    <AlertCircle size={16} />
                                    {cancelError}
                                </p>
                            )}

                            <div className="cancel-dialog-actions">
                                <button
                                    type="button"
                                    className="cancel-dialog-back-button"
                                    onClick={closeCancelDialog}
                                    disabled={isCancelling}
                                >
                                    Giữ lịch khám
                                </button>

                                <button type="submit" className="cancel-dialog-confirm-button" disabled={isCancelling}>
                                    {isCancelling ? 'Đang hủy...' : 'Xác nhận hủy'}
                                </button>
                            </div>
                        </form>
                    </section>
                </div>
            )}
        </div>
    );
}

export default MyAppointmentsPage;

