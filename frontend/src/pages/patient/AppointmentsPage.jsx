import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowLeft, CalendarDays, CheckCircle2, Clock3, LoaderCircle, Stethoscope, UserRound } from 'lucide-react';

import { apiGet } from '../../services/api';
import { getDepartments } from '../../services/departmentService';
import { getAvailableSlots, createAppointment } from '../../services/appointmentService';

import './AppointmentsPage.css';

function getToday() {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');

    return `${year}-${month}-${day}`;
}

function getValidDate(value) {
    return /^\d{4}-\d{2}-\d{2}$/.test(value || '') && value >= getToday() ? value : '';
}

function formatDate(value) {
    if (!value) return '';

    const [year, month, day] = value.split('-');

    return `${day}/${month}/${year}`;
}

function AppointmentsPage() {
    const [user, setUser] = useState(null);
    const [isAuthLoading, setIsAuthLoading] = useState(true);

    const [searchParams] = useSearchParams();

    const initialDate = getValidDate(searchParams.get('date'));
    const initialSlot = searchParams.get('slot') || '';

    const [departments, setDepartments] = useState([]);
    const [slots, setSlots] = useState([]);

    const [departmentId, setDepartmentId] = useState(searchParams.get('departmentId') || '');
    const [appointmentDate, setAppointmentDate] = useState(initialDate);
    const [timeSlot, setTimeSlot] = useState(initialSlot);
    const [reason, setReason] = useState('');

    const [loadingDepartments, setLoadingDepartments] = useState(true);
    const [loadingSlots, setLoadingSlots] = useState(false);
    const [submitting, setSubmitting] = useState(false);
    const [slotReloadCount, setSlotReloadCount] = useState(0);

    const [error, setError] = useState('');
    const [success, setSuccess] = useState('');

    const today = getToday();

    const selectedDepartment = useMemo(
        () => departments.find((department) => String(department.id) === departmentId),
        [departments, departmentId]
    );

    // Kiểm tra tài khoản đăng nhập.
    useEffect(() => {
        let cancelled = false;

        async function checkAuth() {
            try {
                const currentUser = await apiGet('/me');

                if (!cancelled) {
                    setUser(currentUser);
                }
            } catch {
                if (!cancelled) {
                    setUser(null);
                }
            } finally {
                if (!cancelled) {
                    setIsAuthLoading(false);
                }
            }
        }

        checkAuth();

        return () => {
            cancelled = true;
        };
    }, []);

    // Chỉ tải danh sách chuyên khoa.
    useEffect(() => {
        let cancelled = false;

        async function loadInitialData() {
            try {
                const departmentData = await getDepartments();

                if (cancelled) return;

                const departmentList = Array.isArray(departmentData) ? departmentData : [];

                setDepartments(departmentList);
            } catch (err) {
                if (cancelled) return;

                console.error('Lỗi tải dữ liệu đặt lịch:', err);

                setError(err.message || 'Không thể tải dữ liệu đặt lịch. Vui lòng thử lại.');
            } finally {
                if (!cancelled) {
                    setLoadingDepartments(false);
                }
            }
        }

        loadInitialData();

        return () => {
            cancelled = true;
        };
    }, []);

    // Tải khung giờ theo chuyên khoa và ngày đã chọn.
    useEffect(() => {
        if (!departmentId || !appointmentDate) {
            return undefined;
        }

        let cancelled = false;

        async function loadSlots() {
            setLoadingSlots(true);
            setError('');

            try {
                const data = await getAvailableSlots(departmentId, appointmentDate);

                if (cancelled) return;

                const availableSlots = Array.isArray(data) ? data : [];

                setSlots(availableSlots);

                setTimeSlot((currentSlot) =>
                    availableSlots.some((slot) => slot.timeSlot === currentSlot) ? currentSlot : ''
                );
            } catch (err) {
                if (cancelled) return;

                console.error('Lỗi tải khung giờ:', err);

                setSlots([]);
                setTimeSlot('');

                setError(err.message || 'Không thể tải khung giờ. Vui lòng thử lại.');
            } finally {
                if (!cancelled) {
                    setLoadingSlots(false);
                }
            }
        }

        loadSlots();

        return () => {
            cancelled = true;
        };
    }, [departmentId, appointmentDate, slotReloadCount]);

    // Xử lý khi bệnh nhân thay đổi chuyên khoa.
    function handleDepartmentChange(event) {
        setDepartmentId(event.target.value);
        setTimeSlot('');
        setSlots([]);
        setLoadingSlots(false);
        setError('');
        setSuccess('');
    }

    // Xử lý khi bệnh nhân thay đổi ngày khám.
    function handleDateChange(event) {
        setAppointmentDate(event.target.value);
        setTimeSlot('');
        setSlots([]);
        setLoadingSlots(false);
        setError('');
        setSuccess('');
    }

    // Gửi yêu cầu đặt lịch khám.
    async function handleSubmit(event) {
        event.preventDefault();

        if (submitting) return;

        setError('');
        setSuccess('');

        if (!departmentId || !appointmentDate || !timeSlot) {
            setError('Vui lòng chọn đầy đủ chuyên khoa, ngày và giờ khám.');
            return;
        }

        if (appointmentDate < getToday()) {
            setError('Ngày khám không được ở trong quá khứ.');
            return;
        }

        if (!selectedDepartment) {
            setError('Thông tin chuyên khoa không hợp lệ. Vui lòng chọn lại.');
            return;
        }

        if (loadingSlots) {
            setError('Vui lòng chờ kiểm tra khung giờ.');
            return;
        }

        const slotIsAvailable = slots.some((slot) => slot.timeSlot === timeSlot);

        if (!slotIsAvailable) {
            setError('Khung giờ đã chọn không còn khả dụng. Vui lòng chọn lại.');

            setTimeSlot('');
            setSlotReloadCount((count) => count + 1);

            return;
        }

        setSubmitting(true);

        try {
            const response = await createAppointment({
                departmentId: Number(departmentId),
                appointmentDate,
                timeSlot,
                reason: reason.trim(),
            });

            setSuccess(response?.message || 'Đặt lịch khám thành công!');

            setTimeSlot('');
            setReason('');

            setSlotReloadCount((count) => count + 1);
        } catch (err) {
            console.error('Lỗi đặt lịch khám:', err);

            setError(err.message || 'Không thể đặt lịch. Vui lòng thử lại.');

            setSlotReloadCount((count) => count + 1);
        } finally {
            setSubmitting(false);
        }
    }

    return (
        <main className="appointments-page">
            <section className="container appointments-container">
                <Link to="/departments" className="appointments-back">
                    <ArrowLeft size={17} />
                    Quay lại danh sách chuyên khoa
                </Link>

                <header className="appointments-heading">
                    <span className="section-kicker">BỆNH VIỆN NAM LƯƠNG SƠN</span>

                    <h1>Đặt lịch khám bệnh</h1>

                    <p>Chọn chuyên khoa và thời gian phù hợp để đăng ký lịch khám.</p>
                </header>

                <div className="appointments-layout">
                    <form className="appointment-form" onSubmit={handleSubmit}>
                        {/* Bước 1: Chọn chuyên khoa */}
                        <section className="appointment-form-section">
                            <div className="appointment-section-heading">
                                <span className="appointment-step">1</span>

                                <div>
                                    <h2>Thông tin khám</h2>
                                    <p>Chọn chuyên khoa bạn cần khám.</p>
                                </div>
                            </div>

                            <label className="appointment-field">
                                <span>
                                    Chuyên khoa <b>*</b>
                                </span>

                                <select
                                    value={departmentId}
                                    onChange={handleDepartmentChange}
                                    disabled={loadingDepartments || submitting}
                                    required
                                >
                                    <option value="">
                                        {loadingDepartments ? 'Đang tải chuyên khoa...' : 'Chọn chuyên khoa'}
                                    </option>

                                    {departments.map((department) => (
                                        <option key={department.id} value={String(department.id)}>
                                            {department.name}
                                        </option>
                                    ))}
                                </select>
                            </label>
                        </section>

                        {/* Bước 2: Chọn ngày và giờ khám */}
                        <section className="appointment-form-section">
                            <div className="appointment-section-heading">
                                <span className="appointment-step">2</span>

                                <div>
                                    <h2>Ngày và giờ khám</h2>
                                    <p>Khung giờ trống được kiểm tra theo chuyên khoa và ngày khám.</p>
                                </div>
                            </div>

                            <label className="appointment-field">
                                <span>
                                    Ngày khám <b>*</b>
                                </span>

                                <div className="appointment-date-input">
                                    <CalendarDays size={19} aria-hidden="true" />

                                    <input
                                        type="date"
                                        value={appointmentDate}
                                        min={today}
                                        disabled={!departmentId || submitting}
                                        onChange={handleDateChange}
                                        required
                                    />
                                </div>
                            </label>

                            <div className="appointment-field">
                                <span>
                                    Khung giờ <b>*</b>
                                </span>

                                {!departmentId || !appointmentDate ? (
                                    <p className="appointment-hint">Vui lòng chọn chuyên khoa và ngày khám trước.</p>
                                ) : loadingSlots ? (
                                    <p className="appointment-hint" role="status">
                                        <LoaderCircle size={17} className="appointment-spinner" />
                                        Đang kiểm tra giờ trống...
                                    </p>
                                ) : slots.length === 0 ? (
                                    <p className="appointment-hint">
                                        Không có khung giờ trống trong ngày đã chọn. Vui lòng chọn ngày khác.
                                    </p>
                                ) : (
                                    <div className="appointment-slots">
                                        {slots.map((slot) => (
                                            <button
                                                key={slot.timeSlot}
                                                type="button"
                                                className={
                                                    timeSlot === slot.timeSlot
                                                        ? 'appointment-slot selected'
                                                        : 'appointment-slot'
                                                }
                                                aria-pressed={timeSlot === slot.timeSlot}
                                                disabled={submitting}
                                                onClick={() => {
                                                    setTimeSlot(slot.timeSlot);
                                                    setError('');
                                                    setSuccess('');
                                                }}
                                            >
                                                <Clock3 size={16} />
                                                {slot.timeSlot}
                                            </button>
                                        ))}
                                    </div>
                                )}
                            </div>
                        </section>

                        {/* Bước 3: Nhập lý do khám */}
                        <section className="appointment-form-section">
                            <div className="appointment-section-heading">
                                <span className="appointment-step">3</span>

                                <div>
                                    <h2>Lý do khám</h2>
                                    <p>Mô tả ngắn gọn nhu cầu khám của bạn.</p>
                                </div>
                            </div>

                            <label className="appointment-field">
                                <span>Lý do khám</span>

                                <textarea
                                    value={reason}
                                    onChange={(event) => {
                                        setReason(event.target.value);
                                        setError('');
                                    }}
                                    maxLength={500}
                                    rows={4}
                                    disabled={submitting}
                                    placeholder="Ví dụ: Khám định kỳ, tư vấn sức khỏe..."
                                />

                                <small>{reason.length}/500 ký tự</small>
                            </label>
                        </section>

                        {error && (
                            <div className="appointment-feedback error" role="alert">
                                {error}

                                {error.includes('401') || error.includes('403') ? (
                                    <Link to="/login">Đến trang đăng nhập</Link>
                                ) : null}
                            </div>
                        )}

                        {success && (
                            <div className="appointment-feedback success" role="status">
                                <CheckCircle2 size={19} />
                                {success}
                            </div>
                        )}

                        <button
                            type="submit"
                            className="appointment-submit"
                            disabled={loadingDepartments || loadingSlots || submitting}
                        >
                            {submitting ? (
                                <>
                                    <LoaderCircle size={18} className="appointment-spinner" />
                                    Đang đặt lịch...
                                </>
                            ) : (
                                'Xác nhận đặt lịch'
                            )}
                        </button>

                        <p className="appointment-disclaimer">* Các thông tin có dấu sao là bắt buộc.</p>
                    </form>

                    {/* Thông tin tóm tắt lịch khám */}
                    <aside className="booking-summary">
                        <div className="booking-summary-icon">
                            <Stethoscope size={25} />
                        </div>

                        <h2 className="booking-summary-title">Thông tin lịch khám</h2>

                        <p className="booking-summary-desc">Kiểm tra lại lựa chọn của bạn trước khi tiếp tục.</p>

                        <dl className="booking-summary-list">
                            <div className="booking-summary-row">
                                <dt>Chuyên khoa</dt>

                                <dd className={selectedDepartment ? '' : 'is-empty'}>
                                    {selectedDepartment?.name || 'Chưa chọn'}
                                </dd>
                            </div>

                            <div className="booking-summary-row">
                                <dt>Ngày khám</dt>

                                <dd className={appointmentDate ? '' : 'is-empty'}>
                                    {appointmentDate ? formatDate(appointmentDate) : 'Chưa chọn'}
                                </dd>
                            </div>

                            <div className="booking-summary-row">
                                <dt>Giờ khám</dt>

                                <dd className={timeSlot ? '' : 'is-empty'}>{timeSlot || 'Chưa chọn'}</dd>
                            </div>
                        </dl>

                        {!isAuthLoading && !user && (
                            <div className="booking-summary-note">
                                <UserRound size={19} />

                                <p>
                                    Bạn cần <Link to="/login">đăng nhập</Link> bằng tài khoản bệnh nhân để đặt lịch.
                                </p>
                            </div>
                        )}
                    </aside>
                </div>
            </section>
        </main>
    );
}

export default AppointmentsPage;
