import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
    Users,
    UserRound,
    UserPlus,
    UserCheck,
    ShieldAlert,
    CalendarDays,
    RefreshCw,
    AlertCircle,
    CheckCircle2,
    Search,
    X,
} from 'lucide-react';
import { getAllUsers, createPatient } from '../../services/receptionService';
import Pagination from '../../components/common/Pagination';
import { unwrapPage } from '../../utils/unwrap';
import { getTodayString } from '../../utils/date';
import { ReceptionPageHero, ReceptionSparkCard } from './ReceptionUi';
import { getAvatarToneClass, getTwoLetterInitials } from '../admin/adminAvatarUtils';
import '../../styles/staff-portal.css';
import './ReceptionPages.css';

// Giống các ràng buộc ở CreateUserRequest của backend
const PHONE_REGEX = /^(0|\+84)\d{9}$/;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PAGE_SIZE = 20;
const ROLE_PATIENT = 1;

// Ô tìm kiếm gửi lên backend: toàn số thì tìm theo SĐT, có @ thì theo email, còn lại theo họ tên
function buildKeywordFilter(text) {
    if (!text) return {};
    if (/^[+\d]+$/.test(text)) return { phone: text };
    if (text.includes('@')) return { email: text };
    return { fullName: text };
}

const EMPTY_FORM = {
    fullName: '',
    phone: '',
    email: '',
    password: '',
    dateOfBirth: '',
};

function formatDob(value) {
    if (!value) return 'Chưa có thông tin';
    const [year, month, day] = String(value).split('-');
    if (!year || !month || !day) return value;
    return `${day}/${month}/${year}`;
}

function validateForm(form) {
    if (!form.fullName.trim()) return 'Vui lòng nhập họ tên.';
    if (form.fullName.trim().length > 150) return 'Họ tên không được vượt quá 150 ký tự.';
    if (!PHONE_REGEX.test(form.phone.trim())) return 'Số điện thoại không đúng định dạng (ví dụ 0901234567).';
    if (!EMAIL_REGEX.test(form.email.trim())) return 'Email không đúng định dạng.';
    if (form.password.length < 8 || form.password.length > 72) return 'Mật khẩu phải từ 8 đến 72 ký tự.';
    if (!form.dateOfBirth) return 'Vui lòng chọn ngày sinh.';
    if (form.dateOfBirth >= getTodayString()) return 'Ngày sinh phải là một ngày trong quá khứ.';
    return '';
}

function ReceptionPatientsPage() {
    const [patients, setPatients] = useState([]);
    const [page, setPage] = useState(1);
    const [pageInfo, setPageInfo] = useState({ page: 1, totalPages: 0, totalElements: 0 });
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState('');
    const [reloadKey, setReloadKey] = useState(0);
    const [searchTerm, setSearchTerm] = useState('');
    const [appliedSearch, setAppliedSearch] = useState('');
    const appliedSearchRef = useRef('');
    const [successMessage, setSuccessMessage] = useState('');
    const [isFormOpen, setIsFormOpen] = useState(false);
    const [form, setForm] = useState(EMPTY_FORM);
    const [formError, setFormError] = useState('');
    const [isSubmitting, setIsSubmitting] = useState(false);

    useEffect(() => {
        let cancelled = false;

        async function loadPatients() {
            try {
                // Backend đã chỉ trả bệnh nhân cho tài khoản lễ tân; gửi role=1 để rõ ràng
                const response = await getAllUsers({
                    page,
                    size: PAGE_SIZE,
                    role: ROLE_PATIENT,
                    ...buildKeywordFilter(appliedSearch),
                });
                if (cancelled) return;

                const result = unwrapPage(response);
                setPatients(result.content);
                setPageInfo({ page: result.page, totalPages: result.totalPages, totalElements: result.totalElements });
                setError('');
            } catch (err) {
                if (cancelled) return;
                setPatients([]);
                setError(err?.message || 'Không thể tải danh sách bệnh nhân.');
            } finally {
                if (!cancelled) setIsLoading(false);
            }
        }

        loadPatients();

        return () => {
            cancelled = true;
        };
    }, [page, appliedSearch, reloadKey]);

    // Đợi người dùng gõ xong 400ms rồi mới gọi backend
    useEffect(() => {
        const timer = setTimeout(() => {
            const next = searchTerm.trim();
            if (next === appliedSearchRef.current) return;

            appliedSearchRef.current = next;
            setAppliedSearch(next);
            setPage(1);
            setIsLoading(true);
        }, 400);

        return () => clearTimeout(timer);
    }, [searchTerm]);

    const handlePageChange = (nextPage) => {
        setPage(nextPage);
        setIsLoading(true);
    };

    const reload = () => {
        setIsLoading(true);
        setError('');
        setReloadKey((key) => key + 1);
    };

    const openForm = () => {
        setForm(EMPTY_FORM);
        setFormError('');
        setSuccessMessage('');
        setIsFormOpen(true);
    };

    const closeForm = () => {
        if (isSubmitting) return;
        setIsFormOpen(false);
        setFormError('');
    };

    const updateField = (field) => (event) => {
        setForm((current) => ({ ...current, [field]: event.target.value }));
    };

    const handleSubmit = async (event) => {
        event.preventDefault();

        const message = validateForm(form);
        if (message) {
            setFormError(message);
            return;
        }

        try {
            setIsSubmitting(true);
            setFormError('');

            await createPatient({
                fullName: form.fullName.trim(),
                phone: form.phone.trim(),
                email: form.email.trim(),
                password: form.password,
                dateOfBirth: form.dateOfBirth,
            });

            setIsFormOpen(false);
            setSuccessMessage(
                `Đã tạo hồ sơ cho ${form.fullName.trim()}. Hãy báo email đăng nhập và mật khẩu tạm cho bệnh nhân.`
            );
            const createdPhone = form.phone.trim();
            setSearchTerm(createdPhone);
            appliedSearchRef.current = createdPhone;
            setAppliedSearch(createdPhone);
            setPage(1);
            reload();
        } catch (err) {
            setFormError(err?.message || 'Không thể tạo hồ sơ bệnh nhân.');
        } finally {
            setIsSubmitting(false);
        }
    };

    const activeCount = patients.filter((patient) => Number(patient.status) !== 1).length;
    const lockedCount = patients.length - activeCount;
    const rowOffset = (Math.max(1, pageInfo.page) - 1) * PAGE_SIZE;

    return (
        <main className="doctor-appointments-page">
            <ReceptionPageHero
                breadcrumb="Hồ sơ bệnh nhân"
                icon={Users}
                title="Hồ sơ bệnh nhân"
                description="Tìm bệnh nhân theo tên, số điện thoại hoặc email, hoặc tạo nhanh hồ sơ mới tại quầy."
                actions={
                    <button type="button" className="doctor-primary-button" onClick={openForm}>
                        <UserPlus size={16} />
                        Tạo hồ sơ mới
                    </button>
                }
            />

            <section className="reception-spark-grid reception-spark-grid--3">
                <ReceptionSparkCard
                    tone="blue"
                    icon={Users}
                    label="Tổng hồ sơ phù hợp"
                    value={pageInfo.totalElements.toLocaleString('vi-VN')}
                />
                <ReceptionSparkCard
                    tone="green"
                    icon={UserCheck}
                    label="Đang hoạt động"
                    value={activeCount.toLocaleString('vi-VN')}
                    sub="trang này"
                />
                <ReceptionSparkCard
                    tone="red"
                    icon={ShieldAlert}
                    label="Đã khóa"
                    value={lockedCount.toLocaleString('vi-VN')}
                    sub="trang này"
                />
            </section>

            {successMessage && (
                <p className="doctor-feedback doctor-feedback-success" role="status">
                    <CheckCircle2 size={18} /> {successMessage}
                </p>
            )}

            <section className="reception-filter-card">
                <div className="reception-filter-row">
                    <div className="reception-search-box">
                        <Search size={16} />
                        <input
                            value={searchTerm}
                            onChange={(event) => setSearchTerm(event.target.value)}
                            placeholder="Tìm theo tên, số điện thoại hoặc email..."
                            aria-label="Tìm bệnh nhân"
                        />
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
            </section>

            <section className="reception-table-card">
                {isLoading ? (
                    <div className="doctor-state" role="status">
                        <span className="doctor-spinner" />
                        <h3>Đang tải danh sách bệnh nhân</h3>
                        <p>Vui lòng đợi trong giây lát.</p>
                    </div>
                ) : error ? (
                    <div className="doctor-state doctor-state-error">
                        <AlertCircle size={30} />
                        <h3>Không thể tải danh sách</h3>
                        <p>{error}</p>
                        <button type="button" className="doctor-primary-button" onClick={reload}>
                            Thử lại
                        </button>
                    </div>
                ) : patients.length === 0 ? (
                    <div className="doctor-state">
                        <UserRound size={34} />
                        <h3>Không tìm thấy bệnh nhân</h3>
                        <p>Thử từ khóa khác hoặc bấm &quot;Tạo hồ sơ mới&quot; nếu đây là bệnh nhân mới.</p>
                    </div>
                ) : (
                    <>
                        <div className="reception-data-table-wrap">
                            <table className="reception-data-table">
                                <thead>
                                    <tr>
                                        <th className="reception-col-index">#</th>
                                        <th>Bệnh nhân</th>
                                        <th>Số điện thoại</th>
                                        <th>Email</th>
                                        <th>Ngày sinh</th>
                                        <th>Trạng thái</th>
                                        <th className="reception-th-right">Thao tác</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {patients.map((patient, index) => {
                                        const isLocked = Number(patient.status) === 1;

                                        return (
                                            <tr key={patient.uuid}>
                                                <td data-label="#" className="reception-col-index">
                                                    {rowOffset + index + 1}
                                                </td>
                                                <td data-label="Bệnh nhân">
                                                    <div className="reception-identity">
                                                        <span
                                                            className={`reception-avatar-mini ${getAvatarToneClass(patient.fullName)}`}
                                                            aria-hidden="true"
                                                        >
                                                            {getTwoLetterInitials(patient.fullName)}
                                                        </span>
                                                        <strong>{patient.fullName}</strong>
                                                    </div>
                                                </td>
                                                <td data-label="Số điện thoại" className="reception-td-mono">
                                                    {patient.phone || '—'}
                                                </td>
                                                <td data-label="Email">{patient.email || '—'}</td>
                                                <td data-label="Ngày sinh" className="reception-td-mono">
                                                    {formatDob(patient.dateOfBirth)}
                                                </td>
                                                <td data-label="Trạng thái">
                                                    <span
                                                        className={`doctor-status doctor-status-${isLocked ? 'cancelled' : 'completed'}`}
                                                    >
                                                        {isLocked ? 'Đã khóa' : 'Đang hoạt động'}
                                                    </span>
                                                </td>
                                                <td data-label="Thao tác" className="reception-td-right">
                                                    {!isLocked && (
                                                        <Link
                                                            to={`/reception/booking?patient=${patient.uuid}`}
                                                            className="reception-pill-btn reception-pill-btn--primary"
                                                        >
                                                            <CalendarDays size={14} />
                                                            Đặt lịch
                                                        </Link>
                                                    )}
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>

                        {pageInfo.totalElements > 0 && (
                            <div className="reception-table-card__footer">
                                <Pagination
                                    page={pageInfo.page}
                                    totalPages={pageInfo.totalPages}
                                    totalElements={pageInfo.totalElements}
                                    onChange={handlePageChange}
                                    disabled={isLoading}
                                />
                            </div>
                        )}
                    </>
                )}
            </section>

            {isFormOpen && (
                <div
                    className="doctor-modal-backdrop"
                    onMouseDown={(event) => {
                        if (event.target === event.currentTarget) closeForm();
                    }}
                >
                    <section
                        className="doctor-modal"
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="reception-patient-title"
                    >
                        <div className="doctor-modal-heading">
                            <div>
                                <span className="doctor-page-eyebrow">
                                    <UserPlus size={15} /> HỒ SƠ MỚI
                                </span>
                                <h2 id="reception-patient-title">Tạo hồ sơ bệnh nhân</h2>
                            </div>
                            <button
                                type="button"
                                className="doctor-modal-close"
                                onClick={closeForm}
                                disabled={isSubmitting}
                                aria-label="Đóng"
                            >
                                <X size={20} />
                            </button>
                        </div>

                        <form onSubmit={handleSubmit} noValidate>
                            <div className="reception-form-grid">
                                <label className="reception-input reception-input-full">
                                    <span>
                                        Họ tên <b>*</b>
                                    </span>
                                    <input
                                        value={form.fullName}
                                        onChange={updateField('fullName')}
                                        maxLength={150}
                                        placeholder="Nguyễn Văn A"
                                        disabled={isSubmitting}
                                    />
                                </label>
                                <label className="reception-input">
                                    <span>
                                        Số điện thoại <b>*</b>
                                    </span>
                                    <input
                                        value={form.phone}
                                        onChange={updateField('phone')}
                                        inputMode="tel"
                                        maxLength={12}
                                        placeholder="0901234567"
                                        disabled={isSubmitting}
                                    />
                                </label>
                                <label className="reception-input">
                                    <span>
                                        Ngày sinh <b>*</b>
                                    </span>
                                    <input
                                        type="date"
                                        value={form.dateOfBirth}
                                        max={getTodayString()}
                                        onChange={updateField('dateOfBirth')}
                                        disabled={isSubmitting}
                                    />
                                </label>
                                <label className="reception-input reception-input-full">
                                    <span>
                                        Email <b>*</b>
                                    </span>
                                    <input
                                        type="email"
                                        value={form.email}
                                        onChange={updateField('email')}
                                        maxLength={150}
                                        placeholder="benhnhan@example.com"
                                        autoComplete="off"
                                        disabled={isSubmitting}
                                    />
                                    <small>Email dùng để đăng nhập, không được trùng với tài khoản khác.</small>
                                </label>
                                <label className="reception-input reception-input-full">
                                    <span>
                                        Mật khẩu tạm <b>*</b>
                                    </span>
                                    <input
                                        type="text"
                                        value={form.password}
                                        onChange={updateField('password')}
                                        maxLength={72}
                                        placeholder="Ít nhất 8 ký tự"
                                        autoComplete="new-password"
                                        disabled={isSubmitting}
                                    />
                                    <small>Hãy báo mật khẩu này cho bệnh nhân.</small>
                                </label>
                            </div>

                            {formError && (
                                <p className="doctor-feedback doctor-feedback-error" role="alert">
                                    <AlertCircle size={17} />
                                    {formError}
                                </p>
                            )}

                            <div className="doctor-modal-actions">
                                <button
                                    type="button"
                                    className="doctor-secondary-button"
                                    onClick={closeForm}
                                    disabled={isSubmitting}
                                >
                                    Hủy
                                </button>
                                <button type="submit" className="doctor-primary-button" disabled={isSubmitting}>
                                    {isSubmitting ? 'Đang lưu...' : 'Tạo hồ sơ'}
                                </button>
                            </div>
                        </form>
                    </section>
                </div>
            )}
        </main>
    );
}

export default ReceptionPatientsPage;

