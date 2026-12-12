import { useEffect, useMemo, useRef, useState } from 'react';
import {
    Clock3,
    CalendarDays,
    RefreshCw,
    AlertCircle,
    CheckCircle2,
    Info,
    Sun,
    Sunset,
    CalendarOff,
} from 'lucide-react';
import { apiGet } from '../../services/api';
import { getWorkingHoursByDoctorUuid, saveMyWorkingHour } from '../../services/workingHourService';
import { unwrapData, unwrapList } from '../../utils/unwrap';
import { DoctorPageHero, DoctorSparkCard } from './DoctorUi';
import '../../styles/staff-portal.css';
import './DoctorPortalTheme.css';
import './DoctorSchedulePage.css';

const DAYS = [
    { value: 1, label: 'Thứ 2' },
    { value: 2, label: 'Thứ 3' },
    { value: 3, label: 'Thứ 4' },
    { value: 4, label: 'Thứ 5' },
    { value: 5, label: 'Thứ 6' },
    { value: 6, label: 'Thứ 7' },
    { value: 7, label: 'Chủ nhật' },
];

const SHIFTS = [
    { value: 1, label: 'Cả ngày', hours: '08:00 - 17:00' },
    { value: 2, label: 'Buổi sáng', hours: '08:00 - 11:30' },
    { value: 3, label: 'Buổi chiều', hours: '13:30 - 17:00' },
    { value: 4, label: 'Nghỉ', hours: 'Không nhận lịch' },
];

const SCHEDULE_STATUS = {
    1: { label: 'Chờ duyệt', className: 'pending' },
    2: { label: 'Đã duyệt', className: 'completed' },
    3: { label: 'Bị từ chối', className: 'cancelled' },
};

function getShiftMeta(value) {
    return SHIFTS.find((shift) => shift.value === Number(value)) || null;
}

function getShiftLabel(value) {
    return getShiftMeta(value)?.label || '—';
}

function DoctorSchedulePage() {
    const [items, setItems] = useState([]);
    const [drafts, setDrafts] = useState({});
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState('');
    const [reloadKey, setReloadKey] = useState(0);
    const [savingDay, setSavingDay] = useState(null);
    const [actionError, setActionError] = useState('');
    const [successMessage, setSuccessMessage] = useState('');
    // uuid của bác sĩ lấy từ /me một lần, dùng cho các lần tải lại sau
    const doctorUuidRef = useRef(null);

    useEffect(() => {
        let cancelled = false;

        async function loadSchedule() {
            try {
                if (!doctorUuidRef.current) {
                    const me = unwrapData(await apiGet('/me'));
                    doctorUuidRef.current = me?.uuid ?? null;
                }

                if (!doctorUuidRef.current) {
                    throw new Error('Không xác định được tài khoản bác sĩ. Vui lòng đăng nhập lại.');
                }

                const response = await getWorkingHoursByDoctorUuid(doctorUuidRef.current);
                if (cancelled) return;
                setItems(unwrapList(response));
                setError('');
            } catch (err) {
                if (cancelled) return;
                setError(err?.message || 'Không thể tải lịch làm việc.');
            } finally {
                if (!cancelled) setIsLoading(false);
            }
        }

        loadSchedule();

        return () => {
            cancelled = true;
        };
    }, [reloadKey]);

    const itemByDay = useMemo(() => {
        const map = new Map();
        items.forEach((item) => map.set(Number(item.dayOfWeek), item));
        return map;
    }, [items]);

    const pendingCount = items.filter((item) => Number(item.status) === 1).length;
    const approvedCount = items.filter((item) => Number(item.status) === 2).length;
    const rejectedCount = items.filter((item) => Number(item.status) === 3).length;
    const workingDaysCount = items.filter((item) => Number(item.shiftType) !== 4).length;
    const offDaysCount = items.filter((item) => Number(item.shiftType) === 4).length;

    const handleReload = () => {
        setIsLoading(true);
        setError('');
        setReloadKey((key) => key + 1);
    };

    const handleSelectChange = (day, value) => {
        setDrafts((current) => ({ ...current, [day]: value }));
    };

    const handleSave = async (day) => {
        const currentItem = itemByDay.get(day.value);
        const selected = drafts[day.value] ?? (currentItem ? String(currentItem.shiftType) : '');

        if (!selected) {
            setActionError('Vui lòng chọn ca làm việc.');
            return;
        }

        try {
            setSavingDay(day.value);
            setActionError('');
            setSuccessMessage('');

            const response = await saveMyWorkingHour(day.value, Number(selected));

            setSuccessMessage(response?.message || `Đã gửi lịch làm việc ${day.label}, vui lòng chờ quản trị duyệt.`);
            setDrafts((current) => {
                const next = { ...current };
                delete next[day.value];
                return next;
            });
            setIsLoading(true);
            setReloadKey((key) => key + 1);
        } catch (err) {
            setActionError(err?.message || 'Không thể lưu lịch làm việc.');
        } finally {
            setSavingDay(null);
        }
    };

    return (
        <main className="doctor-appointments-page">
            <DoctorPageHero
                breadcrumb="Lịch làm việc"
                icon={Clock3}
                title="Lịch làm việc của tôi"
                description="Đăng ký ca làm việc theo từng thứ trong tuần và theo dõi trạng thái duyệt từ quản trị."
                actions={
                    <button
                        type="button"
                        className="doctor-secondary-button"
                        onClick={handleReload}
                        disabled={isLoading}
                    >
                        <RefreshCw size={15} className={isLoading ? 'doctor-spin' : ''} />
                        Làm mới
                    </button>
                }
            />

            <section className="doc-spark-grid doc-spark-grid--3">
                <DoctorSparkCard
                    tone="blue"
                    icon={CalendarDays}
                    label="Ngày làm việc trong tuần"
                    value={`${workingDaysCount}/7`}
                    sub={`${items.length}/7 đã đăng ký`}
                />
                <DoctorSparkCard
                    tone="green"
                    icon={CheckCircle2}
                    label="Lịch đã duyệt"
                    value={approvedCount.toLocaleString('vi-VN')}
                    sub={`${pendingCount} chờ duyệt`}
                />
                <DoctorSparkCard
                    tone={rejectedCount > 0 ? 'red' : 'amber'}
                    icon={rejectedCount > 0 ? AlertCircle : CalendarOff}
                    label="Bị từ chối"
                    value={rejectedCount.toLocaleString('vi-VN')}
                    sub={`${offDaysCount} ngày nghỉ`}
                />
            </section>

            {successMessage && (
                <p className="doctor-feedback doctor-feedback-success" role="status">
                    <CheckCircle2 size={18} /> {successMessage}
                </p>
            )}
            {actionError && (
                <p className="doctor-feedback doctor-feedback-error" role="alert">
                    <AlertCircle size={18} /> {actionError}
                </p>
            )}

            <div className="doc-dash-grid">
                <section className="doc-card">
                    <div className="doc-card__head">
                        <span className="doc-card__title">
                            <CalendarDays size={17} />
                            Ca làm việc theo tuần
                        </span>
                        <span style={{ color: '#64748b', fontSize: 12.5 }}>Áp dụng cố định cho các tuần</span>
                    </div>

                    {isLoading ? (
                        <div className="doctor-state" role="status">
                            <span className="doctor-spinner" />
                            <h3>Đang tải lịch làm việc</h3>
                            <p>Vui lòng đợi trong giây lát.</p>
                        </div>
                    ) : error ? (
                        <div className="doctor-state doctor-state-error">
                            <AlertCircle size={30} />
                            <h3>Không thể tải lịch làm việc</h3>
                            <p>{error}</p>
                            <button type="button" className="doctor-primary-button" onClick={handleReload}>
                                Thử lại
                            </button>
                        </div>
                    ) : (
                        <div className="doc-table-wrap">
                            <table className="doc-table">
                                <thead>
                                    <tr>
                                        <th>Thứ</th>
                                        <th>Lịch hiện tại</th>
                                        <th>Trạng thái</th>
                                        <th className="doc-col-actions">Cập nhật & Gửi duyệt</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {DAYS.map((day) => {
                                        const item = itemByDay.get(day.value);
                                        const status = item ? SCHEDULE_STATUS[Number(item.status)] : null;
                                        const currentShift = item ? String(item.shiftType) : '';
                                        const selected = drafts[day.value] ?? currentShift;
                                        const isRejected = Number(item?.status) === 3;
                                        const hasChanged = selected !== currentShift;
                                        const canSave = selected !== '' && (hasChanged || isRejected);
                                        const isSaving = savingDay === day.value;
                                        const shiftMeta = item ? getShiftMeta(item.shiftType) : null;

                                        return (
                                            <tr key={day.value}>
                                                <td>
                                                    <strong>{day.label}</strong>
                                                </td>

                                                <td>
                                                    {item ? (
                                                        <div>
                                                            <strong>{getShiftLabel(item.shiftType)}</strong>
                                                            {shiftMeta?.hours && (
                                                                <span className="doc-shift-hours-sub">
                                                                    {shiftMeta.hours}
                                                                </span>
                                                            )}
                                                            {isRejected && (
                                                                <span className="doc-rejected-hint">
                                                                    Bị từ chối — chọn lại ca và bấm Cập nhật để chờ duyệt
                                                                </span>
                                                            )}
                                                        </div>
                                                    ) : (
                                                        <span style={{ color: '#64748b' }}>Chưa đăng ký</span>
                                                    )}
                                                </td>

                                                <td>
                                                    <span
                                                        className={`doctor-status doctor-status-${status ? status.className : 'unknown'}`}
                                                    >
                                                        {status ? status.label : 'Chưa đăng ký'}
                                                    </span>
                                                </td>

                                                <td className="doc-col-actions">
                                                    <div className="doc-schedule-controls">
                                                        <select
                                                            className="doc-shift-select"
                                                            aria-label={`Chọn ca ${day.label}`}
                                                            value={selected}
                                                            onChange={(event) =>
                                                                handleSelectChange(day.value, event.target.value)
                                                            }
                                                            disabled={savingDay !== null}
                                                        >
                                                            <option value="">Chọn ca...</option>
                                                            {SHIFTS.map((shift) => (
                                                                <option key={shift.value} value={shift.value}>
                                                                    {shift.label}
                                                                </option>
                                                            ))}
                                                        </select>

                                                        <button
                                                            type="button"
                                                            className={`doc-pill-btn ${
                                                                canSave ? 'doc-pill-btn--primary' : ''
                                                            }`}
                                                            onClick={() => handleSave(day)}
                                                            disabled={!canSave || savingDay !== null}
                                                        >
                                                            {isSaving
                                                                ? 'Đang gửi...'
                                                                : isRejected
                                                                  ? hasChanged
                                                                      ? 'Cập nhật chờ duyệt'
                                                                      : 'Gửi lại chờ duyệt'
                                                                  : item
                                                                    ? 'Cập nhật'
                                                                    : 'Đăng ký'}
                                                        </button>
                                                    </div>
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
                                <Info size={17} />
                                Thông tin khung giờ
                            </span>
                        </div>
                        <div className="doc-card__body">
                            <div className="doc-info-list">
                                <div className="doc-info-row">
                                    <span className="doc-info-row-left">
                                        <Sun size={16} style={{ color: '#f59e0b' }} />
                                        Buổi sáng
                                    </span>
                                    <strong>08:00 - 11:30</strong>
                                </div>
                                <div className="doc-info-row">
                                    <span className="doc-info-row-left">
                                        <Sunset size={16} style={{ color: '#f97316' }} />
                                        Buổi chiều
                                    </span>
                                    <strong>13:30 - 17:00</strong>
                                </div>
                                <div className="doc-info-row">
                                    <span className="doc-info-row-left">
                                        <Clock3 size={16} style={{ color: '#0d9488' }} />
                                        Cả ngày
                                    </span>
                                    <strong>08:00 - 17:00</strong>
                                </div>
                            </div>
                        </div>
                    </section>

                    <section className="doc-card">
                        <div className="doc-card__head">
                            <span className="doc-card__title">
                                <CheckCircle2 size={17} />
                                Quy trình duyệt lịch
                            </span>
                        </div>
                        <div className="doc-card__body">
                            <ul className="doc-rules-list">
                                <li>
                                    Mỗi thứ trong tuần chọn một ca làm việc và gửi quản trị viên xác nhận.
                                </li>
                                <li>
                                    Nếu lịch bị <strong>Từ chối</strong>, lịch đã gửi vẫn hiển thị ở cột{' '}
                                    <em>Lịch hiện tại</em> để bạn đối chiếu, chọn lại ca mới rồi bấm{' '}
                                    <strong>Cập nhật chờ duyệt</strong>.
                                </li>
                                <li>
                                    Không thể thu hẹp hoặc nghỉ nếu còn lịch hẹn chưa khám nằm ngoài ca mới.
                                </li>
                            </ul>
                        </div>
                    </section>
                </aside>
            </div>
        </main>
    );
}

export default DoctorSchedulePage;
