import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, CalendarDays, Clock3, UserRound, AlertCircle, LoaderCircle } from 'lucide-react';

import { getDepartments } from '../../services/departmentService';
import { getAvailableSlots, createAppointment } from '../../services/appointmentService';
import { getUserByUuid } from '../../services/receptionService';
import { unwrapData, unwrapList } from '../../utils/unwrap';
import { getTodayString } from '../../utils/date';
import { ReceptionPageHero } from './ReceptionUi';
import { getAvatarToneClass, getTwoLetterInitials } from '../admin/adminAvatarUtils';
import '../../styles/staff-portal.css';
import './ReceptionPages.css';

function formatDate(value) {
    if (!value) return '';

    const [year, month, day] = value.split('-');
    return `${day}/${month}/${year}`;
}

function ReceptionBookingPage() {
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();
    const patientUuid = searchParams.get('patient') || '';

    const [patient, setPatient] = useState(null);
    const [loadingPatient, setLoadingPatient] = useState(Boolean(patientUuid));
    const [patientError, setPatientError] = useState('');

    const [departments, setDepartments] = useState([]);
    const [loadingData, setLoadingData] = useState(true);
    const [dataError, setDataError] = useState('');

    const [departmentId, setDepartmentId] = useState('');
    const [appointmentDate, setAppointmentDate] = useState('');
    const [timeSlot, setTimeSlot] = useState('');
    const [reason, setReason] = useState('');

    const [slots, setSlots] = useState([]);
    const [loadingSlots, setLoadingSlots] = useState(false);
    const [slotReloadCount, setSlotReloadCount] = useState(0);

    const [submitting, setSubmitting] = useState(false);
    const [formError, setFormError] = useState('');

    const today = getTodayString();

    // Thông tin bệnh nhân được chọn từ trang Bệnh nhân
    useEffect(() => {
        if (!patientUuid) return undefined;

        let cancelled = false;

        async function loadPatient() {
            try {
                const data = unwrapData(await getUserByUuid(patientUuid));

                if (cancelled) return;

                if (!data || Number(data.role) !== 1) {
                    setPatientError('Tài khoản này không phải bệnh nhân.');
                    return;
                }

                if (Number(data.status) === 1) {
                    setPatientError('Tài khoản bệnh nhân này đã bị khóa.');
                    return;
                }

                setPatient(data);
            } catch (err) {
                if (cancelled) return;

                setPatientError(err?.message || 'Không thể tải thông tin bệnh nhân.');
            } finally {
                if (!cancelled) {
                    setLoadingPatient(false);
                }
            }
        }

        loadPatient();

        return () => {
            cancelled = true;
        };
    }, [patientUuid]);

    // Tải danh sách chuyên khoa
    useEffect(() => {
        let cancelled = false;

        async function loadData() {
            try {
                const departmentData = await getDepartments();

                if (cancelled) return;

                setDepartments(unwrapList(departmentData));
                setDataError('');
            } catch (err) {
                if (cancelled) return;

                setDataError(err?.message || 'Không thể tải danh sách chuyên khoa.');
            } finally {
                if (!cancelled) {
                    setLoadingData(false);
                }
            }
        }

        loadData();

        return () => {
            cancelled = true;
        };
    }, []);

    // Lấy khung giờ trống theo chuyên khoa và ngày khám
    useEffect(() => {
        if (!departmentId || !appointmentDate) return undefined;

        let cancelled = false;

        async function loadSlots() {
            setLoadingSlots(true);

            try {
                const data = unwrapList(await getAvailableSlots(Number(departmentId), appointmentDate));

                if (cancelled) return;

                setSlots(data);

                setTimeSlot((current) => (data.some((slot) => slot.timeSlot === current) ? current : ''));
            } catch (err) {
                if (cancelled) return;

                setSlots([]);
                setTimeSlot('');

                setFormError(err?.message || 'Không thể tải khung giờ. Vui lòng thử lại.');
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

    // Reset ngày và giờ khi thay đổi chuyên khoa
    const resetFrom = () => {
        setAppointmentDate('');
        setTimeSlot('');
        setSlots([]);
        setLoadingSlots(false);
        setFormError('');
    };

    const handleDepartmentChange = (event) => {
        setDepartmentId(event.target.value);
        resetFrom();
    };

    const handleDateChange = (event) => {
        setAppointmentDate(event.target.value);
        setTimeSlot('');
        setSlots([]);
        setFormError('');
    };

    // Tạo lịch khám hộ bệnh nhân
    const handleSubmit = async (event) => {
        event.preventDefault();

        if (submitting) return;

        setFormError('');

        if (!patient) {
            setFormError('Chưa có thông tin bệnh nhân.');
            return;
        }

        if (!departmentId || !appointmentDate || !timeSlot) {
            setFormError('Vui lòng chọn đầy đủ chuyên khoa, ngày và giờ khám.');
            return;
        }

        if (appointmentDate < today) {
            setFormError('Ngày khám không được ở trong quá khứ.');
            return;
        }

        if (!slots.some((slot) => slot.timeSlot === timeSlot)) {
            setFormError('Khung giờ đã chọn không còn khả dụng. Vui lòng chọn lại.');

            setTimeSlot('');
            setSlotReloadCount((count) => count + 1);
            return;
        }

        const bookedDate = appointmentDate;
        const bookedSlot = timeSlot;
        const patientName = patient.fullName;

        try {
            setSubmitting(true);

            await createAppointment({
                departmentId: Number(departmentId),
                appointmentDate: bookedDate,
                timeSlot: bookedSlot,
                reason: reason.trim(),
                patientUuid: patient.uuid,
            });

            // Chuyển sang danh sách lịch hẹn đúng ngày vừa tạo
            navigate(`/reception/appointments?date=${bookedDate}`, {
                state: {
                    message: `Đã tạo lịch ${bookedSlot} ngày ${formatDate(bookedDate)} cho ${patientName}. Hãy xác nhận lịch để tiếp tục.`,
                },
            });
        } catch (err) {
            setFormError(err?.message || 'Không thể đặt lịch. Vui lòng thử lại.');

            setSlotReloadCount((count) => count + 1);
        } finally {
            setSubmitting(false);
        }
    };

    const canSubmit = Boolean(patient) && !loadingData && !loadingSlots && !submitting;
    const selectedDepartment = departments.find((department) => String(department.id) === String(departmentId));

    return (
        <main className="doctor-appointments-page">
            <ReceptionPageHero
                parentLabel="Bệnh nhân"
                parentTo="/reception/patients"
                breadcrumb="Đặt lịch hộ bệnh nhân"
                icon={CalendarDays}
                title="Đặt lịch hộ bệnh nhân"
                description="Chọn chuyên khoa, ngày và giờ khám cho bệnh nhân đang ở quầy hoặc gọi điện."
                actions={
                    <Link
                        to="/reception/patients"
                        className="doctor-secondary-button"
                        style={{ textDecoration: 'none' }}
                    >
                        <ArrowLeft size={16} />
                        Quay lại danh sách
                    </Link>
                }
            />

            <section className="doctor-panel">
                {!patientUuid ? (
                    <div className="doctor-state">
                        <UserRound size={34} />

                        <h3>Chưa chọn bệnh nhân</h3>

                        <p>Hãy chọn một bệnh nhân ở trang Hồ sơ bệnh nhân rồi bấm &quot;Đặt lịch khám&quot;.</p>

                        <Link
                            to="/reception/patients"
                            className="doctor-primary-button"
                            style={{ textDecoration: 'none' }}
                        >
                            Đến hồ sơ bệnh nhân
                        </Link>
                    </div>
                ) : loadingPatient ? (
                    <div className="doctor-state" role="status">
                        <span className="doctor-spinner" />

                        <h3>Đang tải thông tin bệnh nhân</h3>

                        <p>Vui lòng đợi trong giây lát.</p>
                    </div>
                ) : patientError ? (
                    <div className="doctor-state doctor-state-error">
                        <AlertCircle size={30} />

                        <h3>Không thể đặt lịch</h3>

                        <p>{patientError}</p>
                    </div>
                ) : (
                    <>
                        {dataError && (
                            <p className="doctor-feedback doctor-feedback-error" role="alert">
                                <AlertCircle size={17} />
                                {dataError}
                            </p>
                        )}

                        <div className="reception-booking-grid">
                            <form className="reception-booking-form" onSubmit={handleSubmit}>
                                <div className="reception-form-grid">
                                    <label className="reception-input">
                                        <span>
                                            Chuyên khoa <b>*</b>
                                        </span>

                                        <select
                                            value={departmentId}
                                            onChange={handleDepartmentChange}
                                            disabled={loadingData || submitting}
                                        >
                                            <option value="">
                                                {loadingData ? 'Đang tải chuyên khoa...' : 'Chọn chuyên khoa'}
                                            </option>

                                            {departments.map((department) => (
                                                <option key={department.id} value={String(department.id)}>
                                                    {department.name}
                                                </option>
                                            ))}
                                        </select>
                                    </label>

                                    <label className="reception-input">
                                        <span>
                                            Ngày khám <b>*</b>
                                        </span>

                                        <input
                                            type="date"
                                            value={appointmentDate}
                                            min={today}
                                            onChange={handleDateChange}
                                            disabled={!departmentId || submitting}
                                        />
                                    </label>
                                </div>

                                <div className="reception-slot-block">
                                    <span className="reception-slot-label">
                                        Khung giờ <b>*</b>
                                    </span>

                                    {!departmentId || !appointmentDate ? (
                                        <p className="reception-hint">Chọn chuyên khoa và ngày khám trước.</p>
                                    ) : loadingSlots ? (
                                        <p className="reception-hint" role="status">
                                            <LoaderCircle size={17} className="doctor-spin" />
                                            Đang kiểm tra giờ trống...
                                        </p>
                                    ) : slots.length === 0 ? (
                                        <p className="reception-hint">
                                            Không còn khung giờ trống ngày này. Hãy chọn ngày khác.
                                        </p>
                                    ) : (
                                        <>
                                            <div className="reception-slots">
                                                {slots.map((slot) => (
                                                    <button
                                                        key={slot.timeSlot}
                                                        type="button"
                                                        className={`reception-slot ${
                                                            timeSlot === slot.timeSlot ? 'reception-slot-selected' : ''
                                                        }`}
                                                        aria-pressed={timeSlot === slot.timeSlot}
                                                        disabled={submitting}
                                                        onClick={() => {
                                                            setTimeSlot(slot.timeSlot);
                                                            setFormError('');
                                                        }}
                                                    >
                                                        <Clock3 size={15} />
                                                        {slot.timeSlot}
                                                    </button>
                                                ))}
                                            </div>

                                            <p className="reception-hint">Khung giờ đã bắt đầu sẽ không hiển thị.</p>
                                        </>
                                    )}
                                </div>

                                <label className="doctor-form-field">
                                    <span>Lý do khám</span>

                                    <textarea
                                        value={reason}
                                        onChange={(event) => setReason(event.target.value)}
                                        rows={3}
                                        maxLength={500}
                                        placeholder="Ví dụ: Khám định kỳ, đau đầu kéo dài..."
                                        disabled={submitting}
                                    />

                                    <small>{reason.length}/500 ký tự</small>
                                </label>

                                {formError && (
                                    <p className="doctor-feedback doctor-feedback-error" role="alert">
                                        <AlertCircle size={17} />
                                        {formError}
                                    </p>
                                )}

                                <div className="doctor-modal-actions">
                                    <Link
                                        to="/reception/patients"
                                        className="doctor-secondary-button"
                                        style={{ textDecoration: 'none' }}
                                    >
                                        Hủy
                                    </Link>

                                    <button type="submit" className="doctor-primary-button" disabled={!canSubmit}>
                                        {submitting ? 'Đang đặt lịch...' : 'Tạo lịch hẹn'}
                                    </button>
                                </div>
                            </form>

                            <aside className="reception-booking-sidebar">
                                <div className="reception-side-card">
                                    <div className="reception-side-patient">
                                        <span
                                            className={`reception-avatar-mini ${getAvatarToneClass(patient?.fullName)}`}
                                            aria-hidden="true"
                                        >
                                            {getTwoLetterInitials(patient?.fullName)}
                                        </span>
                                        <div>
                                            <small>Bệnh nhân đặt lịch</small>
                                            <strong>{patient?.fullName}</strong>
                                        </div>
                                    </div>

                                    <dl className="reception-kv-list">
                                        <div>
                                            <dt>Số điện thoại</dt>
                                            <dd className="reception-td-mono">{patient?.phone || '—'}</dd>
                                        </div>
                                        <div>
                                            <dt>Email</dt>
                                            <dd>{patient?.email || '—'}</dd>
                                        </div>
                                    </dl>
                                </div>

                                <div className="reception-side-card">
                                    <h3 className="reception-side-title">Tóm tắt lịch hẹn</h3>

                                    <dl className="reception-kv-list">
                                        <div>
                                            <dt>Chuyên khoa</dt>
                                            <dd>{selectedDepartment?.name || 'Chưa chọn'}</dd>
                                        </div>
                                        <div>
                                            <dt>Ngày khám</dt>
                                            <dd className="reception-td-mono">
                                                {appointmentDate ? formatDate(appointmentDate) : 'Chưa chọn'}
                                            </dd>
                                        </div>
                                        <div>
                                            <dt>Khung giờ</dt>
                                            <dd className="reception-td-mono">{timeSlot || 'Chưa chọn'}</dd>
                                        </div>
                                        <div>
                                            <dt>Bác sĩ</dt>
                                            <dd>Phân công khi check-in</dd>
                                        </div>
                                    </dl>

                                    {timeSlot && appointmentDate && (
                                        <p className="reception-summary">
                                            Lịch sẽ tạo: <strong>{timeSlot}</strong> ngày{' '}
                                            <strong>{formatDate(appointmentDate)}</strong>.
                                        </p>
                                    )}
                                </div>
                            </aside>
                        </div>
                    </>
                )}
            </section>
        </main>
    );
}

export default ReceptionBookingPage;
