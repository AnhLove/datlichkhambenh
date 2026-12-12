import { useEffect, useMemo, useState } from 'react';
import {
    CalendarDays,
    Clock3,
    RefreshCw,
    AlertCircle,
    FileText,
    CheckCircle2,
    Search,
    Stethoscope,
    X,
    ClipboardList,
    Plus,
} from 'lucide-react';

import { addServiceToAppointment, getAppointmentServices } from '../../services/appointmentServiceService';
import { getMedicalServices } from '../../services/medicalService';
import { unwrapData, unwrapList } from '../../utils/unwrap';
import { getMyDoctorAppointments, completeAppointment } from '../../services/appointmentService';
import { createExamReport, getMyDoctorExamReports } from '../../services/examReportService';
import { fetchAllPages } from '../../utils/paging';
import { matchesCode, shortCode } from '../../utils/code';
import { getTodayString } from '../../utils/date';
import { DoctorPageHero, DoctorSparkCard } from './DoctorUi';
import { getAvatarToneClass, getTwoLetterInitials } from '../admin/adminAvatarUtils';
import '../../styles/staff-portal.css';
import './DoctorPortalTheme.css';
import './DoctorTabs.css';
import './DoctorAppointmentServices.css';

const STATUS_MAP = {
    1: { label: 'Chờ xác nhận', className: 'pending' },
    2: { label: 'Đã xác nhận', className: 'confirmed' },
    3: { label: 'Đã check-in', className: 'checked-in' },
    4: { label: 'Đã hoàn thành', className: 'completed' },
    5: { label: 'Đã hủy', className: 'cancelled' },
    6: { label: 'Không đến', className: 'no-show' },
};

const TABS = [
    { key: 'today', label: 'Hôm nay' },
    { key: 'upcoming', label: 'Sắp tới' },
    { key: 'all', label: 'Tất cả' },
];

const EMPTY_HINT = {
    today: 'Hôm nay bạn chưa có lịch khám nào. Chuyển sang "Sắp tới" hoặc "Tất cả" để xem thêm.',
    upcoming: 'Chưa có lịch khám nào sắp tới.',
    all: 'Chưa có lịch khám nào được phân công cho bạn.',
};

function getStatus(status) {
    return (
        STATUS_MAP[Number(status)] || {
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

// appointmentDate và today đều dạng YYYY-MM-DD nên so sánh chuỗi là đúng thứ tự thời gian
function matchesTab(appointment, tab, today) {
    const date = appointment.appointmentDate;

    if (tab === 'today') return date === today;
    if (tab === 'upcoming') return Boolean(date) && date > today;
    return true;
}

function extractMedicalServiceList(response) {
    const data = unwrapData(response);

    if (Array.isArray(data)) return data;
    if (Array.isArray(data?.content)) return data.content;

    return unwrapList(response);
}

function normalizeDepartmentName(value) {
    return String(value ?? '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replace(/^khoa\s+/, '')
        .trim();
}

function getDepartmentId(item) {
    return item?.departmentId ?? item?.department?.id ?? item?.department?.departmentId ?? null;
}

function getDepartmentName(item) {
    return item?.departmentName ?? item?.department?.name ?? item?.department?.departmentName ?? '';
}

function DoctorAppointmentsPage() {
    const [appointments, setAppointments] = useState([]);
    const [reports, setReports] = useState([]);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState('');
    const [reloadKey, setReloadKey] = useState(0);
    const [tab, setTab] = useState('today');
    const [dateFilter, setDateFilter] = useState('');
    const [statusFilter, setStatusFilter] = useState('all');
    const [searchTerm, setSearchTerm] = useState('');
    const [selectedAppointment, setSelectedAppointment] = useState(null);
    const [selectedServiceAppointment, setSelectedServiceAppointment] = useState(null);
    const [medicalServices, setMedicalServices] = useState([]);
    const [appointmentServices, setAppointmentServices] = useState([]);
    const [selectedServiceId, setSelectedServiceId] = useState('');
    const [serviceQuantity, setServiceQuantity] = useState('1');

    const [isLoadingServices, setIsLoadingServices] = useState(false);
    const [isSubmittingService, setIsSubmittingService] = useState(false);
    const [serviceError, setServiceError] = useState('');
    const [serviceSuccess, setServiceSuccess] = useState('');
    const [diagnosis, setDiagnosis] = useState('');
    const [notes, setNotes] = useState('');
    const [formError, setFormError] = useState('');
    const [successMessage, setSuccessMessage] = useState('');
    const [actionError, setActionError] = useState('');
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [completingId, setCompletingId] = useState(null);
    const [confirmAppointment, setConfirmAppointment] = useState(null);

    const today = getTodayString();

    useEffect(() => {
        let cancelled = false;

        async function loadData() {
            try {
                const [appointmentResponse, reportResponse] = await Promise.all([
                    fetchAllPages(getMyDoctorAppointments),
                    fetchAllPages(getMyDoctorExamReports),
                ]);

                if (cancelled) return;

                setAppointments(appointmentResponse);
                setReports(reportResponse);
                setError('');
            } catch (err) {
                if (cancelled) return;
                setError(err?.message || 'Không thể tải dữ liệu lịch khám.');
            } finally {
                if (!cancelled) setIsLoading(false);
            }
        }

        loadData();

        return () => {
            cancelled = true;
        };
    }, [reloadKey]);

    const reportAppointmentIds = useMemo(
        () => new Set(reports.map((report) => String(report.appointmentUuid))),
        [reports]
    );

    const tabCounts = useMemo(
        () => ({
            today: appointments.filter((item) => matchesTab(item, 'today', today)).length,
            upcoming: appointments.filter((item) => matchesTab(item, 'upcoming', today)).length,
            all: appointments.length,
        }),
        [appointments, today]
    );

    const hasActiveFilter = Boolean(dateFilter) || statusFilter !== 'all' || Boolean(searchTerm.trim());

    const filteredAppointments = useMemo(() => {
        const normalizedSearch = searchTerm.trim().toLowerCase();

        return appointments.filter((appointment) => {
            const matchesTime = matchesTab(appointment, tab, today);
            const matchesDate = !dateFilter || appointment.appointmentDate === dateFilter;
            const matchesStatus = statusFilter === 'all' || Number(appointment.status) === Number(statusFilter);
            const matchesSearch =
                !normalizedSearch ||
                matchesCode(appointment.uuid, normalizedSearch) ||
                String(appointment.patientName ?? '')
                    .toLowerCase()
                    .includes(normalizedSearch) ||
                String(appointment.reason ?? '')
                    .toLowerCase()
                    .includes(normalizedSearch);

            return matchesTime && matchesDate && matchesStatus && matchesSearch;
        });
    }, [appointments, tab, today, dateFilter, statusFilter, searchTerm]);

    const completedCount = appointments.filter((appointment) => Number(appointment.status) === 4).length;

    const pendingReportCount = reports.filter((report) => Number(report.status) === 1).length;

    const handleReload = () => {
        setIsLoading(true);
        setError('');
        setReloadKey((key) => key + 1);
    };

    const handleTabChange = (nextTab) => {
        setTab(nextTab);
        // Đổi tab thì bỏ lọc theo ngày, tránh hai điều kiện loại trừ nhau và ra danh sách rỗng
        setDateFilter('');
    };

    const handleDateChange = (event) => {
        const value = event.target.value;
        setDateFilter(value);
        // Chọn một ngày cụ thể thì xem trên toàn bộ lịch
        if (value) setTab('all');
    };

    const handleComplete = (appointment) => {
        setActionError('');
        setSuccessMessage('');
        setConfirmAppointment(appointment);
    };

    const confirmCompleteAppointment = async () => {
        const appointment = confirmAppointment;
        const id = appointment?.uuid;

        if (!id) {
            setActionError('Không tìm thấy mã lịch khám.');
            setConfirmAppointment(null);
            return;
        }

        try {
            setCompletingId(id);
            setActionError('');
            setSuccessMessage('');

            await completeAppointment(id);

            setConfirmAppointment(null);

            setSuccessMessage(`Đã hoàn thành lịch khám #${shortCode(id)}. Bạn có thể tạo báo cáo khám ngay bây giờ.`);

            setIsLoading(true);
            setReloadKey((key) => key + 1);
        } catch (err) {
            setActionError(err?.message || 'Không thể hoàn thành lịch khám.');
            setConfirmAppointment(null);
        } finally {
            setCompletingId(null);
        }
    };

    const openReportForm = (appointment) => {
        setSelectedAppointment(appointment);
        setDiagnosis('');
        setNotes('');
        setFormError('');
        setSuccessMessage('');
        setActionError('');
    };

    const closeReportForm = () => {
        if (isSubmitting) return;
        setSelectedAppointment(null);
        setDiagnosis('');
        setNotes('');
        setFormError('');
    };

    const handleCreateReport = async (event) => {
        event.preventDefault();

        const appointmentUuid = selectedAppointment?.uuid;

        if (!appointmentUuid) {
            setFormError('Không tìm thấy mã lịch khám.');
            return;
        }

        if (!diagnosis.trim()) {
            setFormError('Vui lòng nhập chẩn đoán.');
            return;
        }

        if (diagnosis.trim().length > 1000 || notes.length > 1000) {
            setFormError('Chẩn đoán và ghi chú không được vượt quá 1000 ký tự.');
            return;
        }

        try {
            setIsSubmitting(true);
            setFormError('');

            await createExamReport({
                appointmentUuid,
                diagnosis: diagnosis.trim(),
                notes: notes.trim(),
            });

            setSelectedAppointment(null);
            setSuccessMessage(
                `Đã tạo báo cáo nháp cho lịch khám #${shortCode(appointmentUuid)}. Vào mục Báo cáo khám để phát hành cho bệnh nhân.`
            );
            setIsLoading(true);
            setReloadKey((key) => key + 1);
        } catch (err) {
            setFormError(err?.message || 'Không thể tạo báo cáo khám.');
        } finally {
            setIsSubmitting(false);
        }
    };

    const openServiceModal = async (appointment) => {
        setSelectedServiceAppointment(appointment);
        setSelectedServiceId('');
        setServiceQuantity('1');
        setAppointmentServices([]);
        setServiceError('');
        setServiceSuccess('');
        setIsLoadingServices(true);

        try {
            const [serviceResponse, appointmentServiceResponse] = await Promise.all([
                getMedicalServices(),
                getAppointmentServices(appointment.uuid),
            ]);

            setMedicalServices(extractMedicalServiceList(serviceResponse));
            setAppointmentServices(unwrapList(appointmentServiceResponse));
        } catch (err) {
            setServiceError(err?.message || 'Không thể tải danh sách dịch vụ.');
        } finally {
            setIsLoadingServices(false);
        }
    };

    const closeServiceModal = () => {
        if (isSubmittingService) return;

        setSelectedServiceAppointment(null);
        setServiceError('');
        setServiceSuccess('');
    };

    const filteredMedicalServices = useMemo(() => {
        if (!selectedServiceAppointment) return [];

        const appointmentDepartmentId = getDepartmentId(selectedServiceAppointment);

        const appointmentDepartmentName = normalizeDepartmentName(getDepartmentName(selectedServiceAppointment));

        return medicalServices.filter((service) => {
            const serviceDepartmentId = getDepartmentId(service);

            // Nếu cả lịch khám và dịch vụ đều có departmentId,
            // ưu tiên so sánh ID.
            if (appointmentDepartmentId != null && serviceDepartmentId != null) {
                return String(appointmentDepartmentId) === String(serviceDepartmentId);
            }

            // Nếu DTO chỉ có tên khoa thì so sánh tên khoa.
            const serviceDepartmentName = normalizeDepartmentName(getDepartmentName(service));

            return (
                appointmentDepartmentName &&
                serviceDepartmentName &&
                appointmentDepartmentName === serviceDepartmentName
            );
        });
    }, [medicalServices, selectedServiceAppointment]);

    const handleAddService = async (event) => {
        event.preventDefault();

        const appointmentUuid = selectedServiceAppointment?.uuid;
        const serviceId = Number(selectedServiceId);
        const quantity = Number(serviceQuantity);

        if (!appointmentUuid) {
            setServiceError('Không tìm thấy mã lịch khám.');
            return;
        }

        if (!Number.isSafeInteger(serviceId) || serviceId <= 0) {
            setServiceError('Vui lòng chọn dịch vụ y tế.');
            return;
        }

        if (!Number.isInteger(quantity) || quantity < 1 || quantity > 999) {
            setServiceError('Số lượng phải từ 1 đến 999.');
            return;
        }

        try {
            setIsSubmittingService(true);
            setServiceError('');
            setServiceSuccess('');

            await addServiceToAppointment({ appointmentUuid, serviceId, quantity });

            const response = await getAppointmentServices(appointmentUuid);
            setAppointmentServices(unwrapList(response));
            setServiceSuccess('Đã thêm dịch vụ vào lịch khám.');
            setSelectedServiceId('');
            setServiceQuantity('1');
        } catch (err) {
            setServiceError(err?.message || 'Không thể thêm dịch vụ.');
        } finally {
            setIsSubmittingService(false);
        }
    };

    const waitingCount = appointments.filter((appointment) => Number(appointment.status) === 3).length;
    const cancelledCount = appointments.filter((appointment) => [5, 6].includes(Number(appointment.status))).length;

    return (
        <main className="doctor-appointments-page">
            <DoctorPageHero
                breadcrumb="Lịch khám của tôi"
                icon={Stethoscope}
                title="Lịch khám của tôi"
                description="Theo dõi lịch hẹn, thêm dịch vụ, hoàn thành lượt khám và tạo báo cáo khám."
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

            <section className="doc-spark-grid">
                <DoctorSparkCard
                    tone="blue"
                    icon={CalendarDays}
                    label="Tổng lịch khám"
                    value={appointments.length.toLocaleString('vi-VN')}
                />
                <DoctorSparkCard
                    tone="green"
                    icon={CheckCircle2}
                    label="Đã hoàn thành"
                    value={completedCount.toLocaleString('vi-VN')}
                />
                <DoctorSparkCard
                    tone="amber"
                    icon={Clock3}
                    label="Đang chờ khám"
                    value={waitingCount.toLocaleString('vi-VN')}
                    sub={`${pendingReportCount} nháp BC`}
                />
                <DoctorSparkCard
                    tone="red"
                    icon={AlertCircle}
                    label="Đã hủy / Vắng"
                    value={cancelledCount.toLocaleString('vi-VN')}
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

            <section className="doc-filter-card">
                <div className="doc-filter-row">
                    <div className="doc-segmented-tabs" role="tablist" aria-label="Xem lịch theo thời gian">
                        {TABS.map((item) => (
                            <button
                                key={item.key}
                                type="button"
                                role="tab"
                                aria-selected={tab === item.key}
                                className={`doc-segmented-tab ${tab === item.key ? 'active' : ''}`}
                                onClick={() => handleTabChange(item.key)}
                            >
                                <span>{item.label}</span>
                                <span className="doc-tab-badge">{tabCounts[item.key]}</span>
                            </button>
                        ))}
                    </div>

                    <div className="doc-search-box">
                        <Search size={16} />
                        <input
                            value={searchTerm}
                            onChange={(event) => setSearchTerm(event.target.value)}
                            placeholder="Tìm mã lịch, tên bệnh nhân, lý do khám..."
                            aria-label="Tìm lịch khám"
                        />
                    </div>

                    <input
                        type="date"
                        className="doc-date-inline"
                        aria-label="Lọc theo ngày khám"
                        value={dateFilter}
                        onChange={handleDateChange}
                    />

                    <select
                        className="doc-select-inline"
                        aria-label="Lọc theo trạng thái"
                        value={statusFilter}
                        onChange={(event) => setStatusFilter(event.target.value)}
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
            </section>

            <section className="doc-card">
                <div className="doc-card__head">
                    <span className="doc-card__title">
                        <CalendarDays size={17} />
                        Danh sách lịch hẹn
                    </span>
                    <span style={{ color: '#64748b', fontSize: 12.5 }}>{filteredAppointments.length} lịch hẹn</span>
                </div>

                {isLoading ? (
                    <div className="doctor-state" role="status">
                        <span className="doctor-spinner" />
                        <h3>Đang tải lịch khám</h3>
                        <p>Vui lòng đợi trong giây lát.</p>
                    </div>
                ) : error ? (
                    <div className="doctor-state doctor-state-error">
                        <AlertCircle size={30} />
                        <h3>Không thể tải lịch khám</h3>
                        <p>{error}</p>
                        <button type="button" className="doctor-primary-button" onClick={handleReload}>
                            Thử lại
                        </button>
                    </div>
                ) : filteredAppointments.length === 0 ? (
                    <div className="doctor-state">
                        <CalendarDays size={34} />
                        <h3>Không tìm thấy lịch khám</h3>
                        <p>{hasActiveFilter ? 'Thử thay đổi điều kiện lọc hoặc tải lại dữ liệu.' : EMPTY_HINT[tab]}</p>
                    </div>
                ) : (
                    <div className="doc-table-wrap">
                        <table className="doc-table">
                            <thead>
                                <tr>
                                    <th className="doc-col-index">#</th>
                                    <th>Mã lịch</th>
                                    <th>Bệnh nhân</th>
                                    <th>Ngày khám</th>
                                    <th>Thời gian</th>
                                    <th>Lý do khám</th>
                                    <th>Trạng thái</th>
                                    <th className="doc-col-actions">Thao tác</th>
                                </tr>
                            </thead>
                            <tbody>
                                {filteredAppointments.map((appointment, index) => {
                                    const status = getStatus(appointment.status);
                                    const statusCode = Number(appointment.status);
                                    const hasReport = reportAppointmentIds.has(String(appointment.uuid));

                                    return (
                                        <tr key={appointment.uuid ?? index}>
                                            <td className="doc-col-index">{index + 1}</td>

                                            <td>
                                                <span className="doc-id-pill">#{shortCode(appointment.uuid)}</span>
                                            </td>

                                            <td>
                                                <div className="doc-identity">
                                                    <span
                                                        className={`doc-avatar-mini ${getAvatarToneClass(appointment.patientName)}`}
                                                        aria-hidden="true"
                                                    >
                                                        {getTwoLetterInitials(appointment.patientName)}
                                                    </span>
                                                    <strong>{appointment.patientName || 'Chưa có thông tin'}</strong>
                                                </div>
                                            </td>

                                            <td className="doc-td-mono">{formatDate(appointment.appointmentDate)}</td>

                                            <td className="doc-td-mono">
                                                <strong>{appointment.timeSlot || '—'}</strong>
                                            </td>

                                            <td style={{ color: '#475569' }}>
                                                {appointment.reason || 'Không có thông tin'}
                                            </td>

                                            <td>
                                                <span className={`doctor-status doctor-status-${status.className}`}>
                                                    {status.label}
                                                </span>
                                            </td>

                                            <td className="doc-col-actions">
                                                {statusCode === 3 && (
                                                    <div className="doc-schedule-controls">
                                                        <button
                                                            type="button"
                                                            className="doc-pill-btn doc-pill-btn--info"
                                                            onClick={() => openServiceModal(appointment)}
                                                            disabled={completingId !== null}
                                                        >
                                                            <ClipboardList size={13} />
                                                            Dịch vụ
                                                        </button>
                                                        <button
                                                            type="button"
                                                            className="doc-pill-btn doc-pill-btn--primary"
                                                            onClick={() => handleComplete(appointment)}
                                                            disabled={completingId !== null}
                                                        >
                                                            <Stethoscope size={13} />
                                                            {completingId === appointment.uuid
                                                                ? 'Đang xử lý...'
                                                                : 'Hoàn thành'}
                                                        </button>
                                                    </div>
                                                )}

                                                {statusCode === 4 && (
                                                    <div className="doc-schedule-controls">
                                                        {hasReport ? (
                                                            <span className="doctor-status doctor-status-completed">
                                                                <CheckCircle2 size={13} style={{ marginRight: 4 }} />
                                                                Đã có báo cáo
                                                            </span>
                                                        ) : (
                                                            <button
                                                                type="button"
                                                                className="doc-pill-btn doc-pill-btn--primary"
                                                                onClick={() => openReportForm(appointment)}
                                                            >
                                                                <FileText size={13} />
                                                                Tạo báo cáo
                                                            </button>
                                                        )}
                                                    </div>
                                                )}
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                )}

                <div className="doc-card__footer">
                    <span>
                        Hiển thị <strong>{filteredAppointments.length}</strong> / {appointments.length} lịch khám
                    </span>
                </div>
            </section>

            {selectedServiceAppointment && (
                <div
                    className="doctor-modal-backdrop"
                    onMouseDown={(event) => {
                        if (event.target === event.currentTarget) closeServiceModal();
                    }}
                >
                    <section
                        className="doctor-modal doctor-service-modal"
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="doctor-service-title"
                    >
                        <div className="doctor-modal-heading">
                            <div>
                                <span className="doctor-page-eyebrow">
                                    <ClipboardList size={15} /> DỊCH VỤ Y TẾ
                                </span>
                                <h2 id="doctor-service-title">
                                    Thêm dịch vụ #{shortCode(selectedServiceAppointment.uuid)}
                                </h2>
                                {selectedServiceAppointment.patientName && (
                                    <p>Bệnh nhân: {selectedServiceAppointment.patientName}</p>
                                )}
                            </div>
                            <button
                                type="button"
                                className="doctor-modal-close"
                                onClick={closeServiceModal}
                                disabled={isSubmittingService}
                                aria-label="Đóng"
                            >
                                <X size={20} />
                            </button>
                        </div>

                        {isLoadingServices ? (
                            <div className="doctor-state" role="status">
                                <span className="doctor-spinner" />
                                <h3>Đang tải dịch vụ</h3>
                            </div>
                        ) : (
                            <>
                                <form onSubmit={handleAddService}>
                                    <label className="doctor-form-field">
                                        <span>
                                            Chọn dịch vụ <b>*</b>
                                        </span>
                                        <select
                                            value={selectedServiceId}
                                            onChange={(event) => setSelectedServiceId(event.target.value)}
                                            required
                                            disabled={isSubmittingService}
                                        >
                                            <option value="">-- Chọn dịch vụ --</option>
                                            {filteredMedicalServices.map((service) => {
                                                const alreadyAdded = appointmentServices.some(
                                                    (item) => Number(item.serviceId) === Number(service.id)
                                                );
                                                return (
                                                    <option key={service.id} value={service.id} disabled={alreadyAdded}>
                                                        {service.name} —{' '}
                                                        {Number(service.price || 0).toLocaleString('vi-VN')} đ
                                                        {alreadyAdded ? ' (Đã thêm)' : ''}
                                                    </option>
                                                );
                                            })}
                                        </select>
                                        {filteredMedicalServices.length === 0 && !isLoadingServices && (
                                            <small className="doctor-service-empty-hint">
                                                Không có dịch vụ thuộc khoa của lịch khám này.
                                            </small>
                                        )}
                                    </label>

                                    <label className="doctor-form-field">
                                        <span>
                                            Số lượng <b>*</b>
                                        </span>
                                        <input
                                            type="number"
                                            min="1"
                                            max="999"
                                            step="1"
                                            value={serviceQuantity}
                                            onChange={(event) => setServiceQuantity(event.target.value)}
                                            required
                                            disabled={isSubmittingService}
                                        />
                                    </label>

                                    {serviceError && (
                                        <p className="doctor-feedback doctor-feedback-error" role="alert">
                                            <AlertCircle size={17} /> {serviceError}
                                        </p>
                                    )}
                                    {serviceSuccess && (
                                        <p className="doctor-feedback doctor-feedback-success" role="status">
                                            <CheckCircle2 size={17} /> {serviceSuccess}
                                        </p>
                                    )}

                                    <div className="doctor-modal-actions">
                                        <button
                                            type="button"
                                            className="doctor-secondary-button"
                                            onClick={closeServiceModal}
                                            disabled={isSubmittingService}
                                        >
                                            Đóng
                                        </button>
                                        <button
                                            type="submit"
                                            className="doctor-primary-button"
                                            disabled={
                                                isSubmittingService ||
                                                filteredMedicalServices.length === 0 ||
                                                !selectedServiceId
                                            }
                                        >
                                            <Plus size={16} />
                                            {isSubmittingService ? 'Đang thêm...' : 'Thêm dịch vụ'}
                                        </button>
                                    </div>
                                </form>

                                <div className="doctor-service-list">
                                    <h3>Dịch vụ đã thêm</h3>
                                    {appointmentServices.length === 0 ? (
                                        <p>Chưa có dịch vụ nào được thêm vào lịch khám.</p>
                                    ) : (
                                        appointmentServices.map((service) => (
                                            <div className="doctor-service-row" key={service.serviceId}>
                                                <div className="doctor-service-row-info">
                                                    <strong>{service.serviceName}</strong>
                                                    <span>
                                                        {Number(service.priceAtTime || 0).toLocaleString('vi-VN')} đ
                                                        {' × '}
                                                        {service.quantity}
                                                    </span>
                                                </div>
                                                <strong>
                                                    {Number(service.totalPrice || 0).toLocaleString('vi-VN')} đ
                                                </strong>
                                            </div>
                                        ))
                                    )}
                                    <div className="doctor-service-total">
                                        <span>Tổng tiền dịch vụ</span>
                                        <strong>
                                            {appointmentServices
                                                .reduce((total, service) => total + Number(service.totalPrice || 0), 0)
                                                .toLocaleString('vi-VN')}{' '}
                                            đ
                                        </strong>
                                    </div>
                                </div>
                            </>
                        )}
                    </section>
                </div>
            )}

            {confirmAppointment && (
                <div
                    className="doctor-modal-backdrop doctor-confirm-backdrop"
                    onMouseDown={(event) => {
                        if (event.target === event.currentTarget && completingId === null) {
                            setConfirmAppointment(null);
                        }
                    }}
                >
                    <section
                        className="doctor-modal doctor-confirm-modal"
                        role="alertdialog"
                        aria-modal="true"
                        aria-labelledby="doctor-confirm-title"
                        aria-describedby="doctor-confirm-description"
                    >
                        <div className="doctor-confirm-icon">
                            <CheckCircle2 size={30} />
                        </div>

                        <h2 id="doctor-confirm-title">Hoàn thành lượt khám?</h2>

                        <p id="doctor-confirm-description">
                            Bạn đang xác nhận hoàn thành lịch khám{' '}
                            <strong>#{shortCode(confirmAppointment.uuid)}</strong>
                            {confirmAppointment.patientName && (
                                <>
                                    {' '}
                                    của bệnh nhân <strong>{confirmAppointment.patientName}</strong>
                                </>
                            )}
                            .
                        </p>

                        <div className="doctor-confirm-note">
                            Sau khi hoàn thành, bạn có thể tạo báo cáo khám cho bệnh nhân. Thao tác này không thể hoàn
                            tác.
                        </div>

                        <div className="doctor-modal-actions doctor-confirm-actions">
                            <button
                                type="button"
                                className="doctor-secondary-button"
                                onClick={() => setConfirmAppointment(null)}
                                disabled={completingId !== null}
                            >
                                Quay lại
                            </button>

                            <button
                                type="button"
                                className="doctor-primary-button"
                                onClick={confirmCompleteAppointment}
                                disabled={completingId !== null}
                            >
                                <CheckCircle2 size={17} />
                                {completingId !== null ? 'Đang xử lý...' : 'Xác nhận hoàn thành'}
                            </button>
                        </div>
                    </section>
                </div>
            )}

            {selectedAppointment && (
                <div
                    className="doctor-modal-backdrop"
                    onMouseDown={(event) => {
                        if (event.target === event.currentTarget) closeReportForm();
                    }}
                >
                    <section
                        className="doctor-modal"
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="doctor-report-title"
                    >
                        <div className="doctor-modal-heading">
                            <div>
                                <span className="doctor-page-eyebrow">
                                    <FileText size={15} /> BÁO CÁO KHÁM
                                </span>
                                <h2 id="doctor-report-title">Tạo báo cáo #{shortCode(selectedAppointment.uuid)}</h2>
                                {selectedAppointment.patientName && <p>Bệnh nhân: {selectedAppointment.patientName}</p>}
                            </div>
                            <button
                                type="button"
                                className="doctor-modal-close"
                                onClick={closeReportForm}
                                disabled={isSubmitting}
                                aria-label="Đóng"
                            >
                                <X size={20} />
                            </button>
                        </div>

                        <form onSubmit={handleCreateReport}>
                            <label className="doctor-form-field">
                                <span>
                                    Chẩn đoán <b>*</b>
                                </span>
                                <textarea
                                    value={diagnosis}
                                    onChange={(event) => setDiagnosis(event.target.value)}
                                    rows={4}
                                    maxLength={1000}
                                    required
                                    placeholder="Nhập chẩn đoán..."
                                    disabled={isSubmitting}
                                />
                                <small>{diagnosis.length}/1000 ký tự</small>
                            </label>
                            <label className="doctor-form-field">
                                <span>Ghi chú</span>
                                <textarea
                                    value={notes}
                                    onChange={(event) => setNotes(event.target.value)}
                                    rows={4}
                                    maxLength={1000}
                                    placeholder="Nhập ghi chú cho bệnh nhân..."
                                    disabled={isSubmitting}
                                />
                                <small>{notes.length}/1000 ký tự</small>
                            </label>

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
                                    onClick={closeReportForm}
                                    disabled={isSubmitting}
                                >
                                    Hủy
                                </button>
                                <button type="submit" className="doctor-primary-button" disabled={isSubmitting}>
                                    {isSubmitting ? 'Đang lưu...' : 'Tạo báo cáo'}
                                </button>
                            </div>
                        </form>
                    </section>
                </div>
            )}
        </main>
    );
}

export default DoctorAppointmentsPage;
