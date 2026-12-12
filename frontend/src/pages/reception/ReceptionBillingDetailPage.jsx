import { useEffect, useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import {
    ArrowLeft,
    Receipt,
    Stethoscope,
    Clock3,
    AlertCircle,
    CheckCircle2,
    Trash2,
    Printer,
    Plus,
    X,
} from 'lucide-react';

import { getMedicalServices } from '../../services/medicalService';
import {
    getAppointmentsByDate,
    getAppointmentServices,
    addAppointmentService,
    removeAppointmentService,
    getPaymentByAppointment,
    createPayment,
    confirmPayment,
} from '../../services/receptionService';
import { fetchAllPages } from '../../utils/paging';
import { shortCode } from '../../utils/code';
import { unwrapData, unwrapList } from '../../utils/unwrap';
import { ReceptionPageHero } from './ReceptionUi';
import { getAvatarToneClass, getTwoLetterInitials } from '../admin/adminAvatarUtils';
import '../../styles/staff-portal.css';
import './ReceptionPages.css';

const COUNTER_METHODS = [
    { value: 1, label: 'Tiền mặt' },
    { value: 2, label: 'Chuyển khoản' },
    { value: 3, label: 'Thẻ' },
];

const METHOD_LABEL = {
    1: 'Tiền mặt',
    2: 'Chuyển khoản',
    3: 'Thẻ',
    4: 'VNPay',
};

const PAYMENT_STATUS = {
    1: { label: 'Chờ thanh toán', className: 'pending' },
    2: { label: 'Đã thanh toán', className: 'confirmed' },
    3: { label: 'Thanh toán thất bại', className: 'cancelled' },
};

const MAX_QUANTITY = 20;

function formatMoney(value) {
    return `${new Intl.NumberFormat('vi-VN').format(Number(value) || 0)} VNĐ`;
}

function formatDate(value) {
    if (!value) return '—';

    const [year, month, day] = String(value).split('-');
    return year && month && day ? `${day}/${month}/${year}` : value;
}

function formatDateTime(value) {
    if (!value) return '—';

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

function getServiceId(service) {
    return service?.id ?? service?.serviceId ?? null;
}

function ReceptionBillingDetailPage() {
    const { appointmentUuid } = useParams();
    const [searchParams] = useSearchParams();
    const date = searchParams.get('date') || '';

    const [appointment, setAppointment] = useState(null);
    const [services, setServices] = useState([]);
    const [payment, setPayment] = useState(null);

    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState('');
    const [reloadKey, setReloadKey] = useState(0);

    const [catalog, setCatalog] = useState([]);
    const [catalogError, setCatalogError] = useState('');
    const [showAllServices, setShowAllServices] = useState(false);
    const [selectedServiceId, setSelectedServiceId] = useState('');
    const [quantity, setQuantity] = useState('1');
    const [method, setMethod] = useState('1');

    const [busy, setBusy] = useState(false);
    const [actionError, setActionError] = useState('');
    const [successMessage, setSuccessMessage] = useState('');
    const [confirmDialog, setConfirmDialog] = useState(null);

    useEffect(() => {
        let cancelled = false;

        async function load() {
            try {
                const [dayResponse, serviceResponse, paymentResponse] = await Promise.all([
                    date ? fetchAllPages((page, size) => getAppointmentsByDate(date, page, size)) : Promise.resolve([]),
                    getAppointmentServices(appointmentUuid),
                    // API trả lỗi khi lịch chưa có khoản thu.
                    getPaymentByAppointment(appointmentUuid).catch(() => null),
                ]);

                if (cancelled) return;

                const found = dayResponse.find((item) => String(item.uuid) === String(appointmentUuid));

                setAppointment(found ?? null);
                setServices(unwrapList(serviceResponse));
                setPayment(paymentResponse ? unwrapData(paymentResponse) : null);
                setError('');
            } catch (err) {
                if (!cancelled) {
                    setError(err?.message || 'Không thể tải thông tin thu ngân.');
                }
            } finally {
                if (!cancelled) setIsLoading(false);
            }
        }

        load();

        return () => {
            cancelled = true;
        };
    }, [appointmentUuid, date, reloadKey]);

    useEffect(() => {
        let cancelled = false;

        async function loadCatalog() {
            try {
                const response = await getMedicalServices();

                if (!cancelled) {
                    setCatalog(unwrapList(response));
                    setCatalogError('');
                }
            } catch (err) {
                if (!cancelled) {
                    setCatalogError(err?.message || 'Không thể tải danh sách dịch vụ.');
                }
            }
        }

        loadCatalog();

        return () => {
            cancelled = true;
        };
    }, []);

    const reload = () => {
        setIsLoading(true);
        setError('');
        setReloadKey((key) => key + 1);
    };

    const addedIds = useMemo(() => new Set(services.map((item) => Number(item.serviceId))), [services]);

    const catalogHasIds = catalog.length === 0 || catalog.some((service) => getServiceId(service) != null);

    const options = useMemo(() => {
        const department = appointment?.departmentName;

        return catalog
            .filter((service) => {
                const id = getServiceId(service);

                if (id == null || addedIds.has(Number(id))) return false;

                return showAllServices || !department || service.departmentName === department;
            })
            .sort((a, b) => String(a.name).localeCompare(String(b.name), 'vi'));
    }, [catalog, addedIds, showAllServices, appointment]);

    const total = services.reduce((sum, item) => sum + Number(item.totalPrice ?? 0), 0);

    const paymentStatus = payment ? Number(payment.status) : null;
    const isPaid = paymentStatus === 2;
    const isLocked = Boolean(payment);
    const statusCode = Number(appointment?.status);

    // Có thể thu ngân lịch CHECKED_IN hoặc COMPLETED.
    const isBillable = statusCode === 3 || statusCode === 4;

    // Chỉ được sửa dịch vụ khi CHECKED_IN và chưa tạo khoản thu.
    const canEditServices = statusCode === 3 && !isLocked;

    const run = async (task, successText) => {
        try {
            setBusy(true);
            setActionError('');
            setSuccessMessage('');

            await task();

            setSuccessMessage(successText);
            reload();
            return true;
        } catch (err) {
            setActionError(err?.message || 'Thao tác thất bại.');
            return false;
        } finally {
            setBusy(false);
        }
    };

    const handleAddService = async (event) => {
        event.preventDefault();

        if (!selectedServiceId) {
            setActionError('Vui lòng chọn dịch vụ.');
            return;
        }

        if (!/^\d+$/.test(quantity) || Number(quantity) < 1 || Number(quantity) > MAX_QUANTITY) {
            setActionError(`Số lượng phải từ 1 đến ${MAX_QUANTITY}.`);
            return;
        }

        const succeeded = await run(
            () =>
                addAppointmentService({
                    appointmentUuid,
                    serviceId: Number(selectedServiceId),
                    quantity: Number(quantity),
                }),
            'Đã thêm dịch vụ vào lịch khám.'
        );

        if (succeeded) {
            setSelectedServiceId('');
            setQuantity('1');
        }
    };

    const askConfirm = ({ title, message, confirmText, action }) => {
        setConfirmDialog({ title, message, confirmText, action });
    };

    const handleRemoveService = (item) => {
        askConfirm({
            title: 'Xóa dịch vụ',
            message: `Bạn có chắc muốn xóa dịch vụ "${item.serviceName}" khỏi lịch khám?`,
            confirmText: 'Xóa dịch vụ',
            action: () =>
                run(() => removeAppointmentService(appointmentUuid, item.serviceId), 'Đã xóa dịch vụ khỏi lịch khám.'),
        });
    };

    const handleCreatePayment = () => {
        askConfirm({
            title: 'Tạo khoản thu',
            message: `Xác nhận tạo khoản thu ${formatMoney(total)}? Sau khi tạo, không thể thêm hoặc xóa dịch vụ của lịch này.`,
            confirmText: 'Tạo khoản thu',
            action: () =>
                run(
                    () => createPayment(appointmentUuid, Number(method)),
                    'Đã tạo khoản thu. Hãy xác nhận khi đã nhận tiền.'
                ),
        });
    };

    const handleConfirmPayment = () => {
        askConfirm({
            title: 'Xác nhận thanh toán',
            message: `Bạn xác nhận đã nhận ${formatMoney(payment?.amount)} từ bệnh nhân?`,
            confirmText: 'Đã nhận tiền',
            action: () => run(() => confirmPayment(appointmentUuid), 'Đã xác nhận thanh toán.'),
        });
    };

    const executeConfirmAction = async () => {
        if (busy || !confirmDialog) return;

        const action = confirmDialog.action;
        setConfirmDialog(null);

        if (action) await action();
    };

    const backLink = `/reception/billing${date ? `?date=${date}` : ''}`;
    const paymentBadge = payment ? PAYMENT_STATUS[paymentStatus] : null;

    return (
        <main className="doctor-appointments-page">
            <div className="reception-no-print">
                <ReceptionPageHero
                    parentLabel="Thu ngân"
                    parentTo={backLink}
                    breadcrumb={`Lịch #${shortCode(appointmentUuid)}`}
                    icon={Receipt}
                    title={`Thu ngân lịch #${shortCode(appointmentUuid)}`}
                    description="Thêm dịch vụ đã thực hiện, tạo khoản thu, xác nhận thanh toán và in hóa đơn."
                    actions={
                        <Link to={backLink} className="doctor-secondary-button" style={{ textDecoration: 'none' }}>
                            <ArrowLeft size={16} />
                            Quay lại danh sách
                        </Link>
                    }
                />
            </div>

            <section className="doctor-panel reception-no-print">
                {isLoading ? (
                    <div className="doctor-state" role="status">
                        <span className="doctor-spinner" />
                        <h3>Đang tải thông tin</h3>
                        <p>Vui lòng đợi trong giây lát.</p>
                    </div>
                ) : error ? (
                    <div className="doctor-state doctor-state-error">
                        <AlertCircle size={30} />
                        <h3>Không thể tải thông tin</h3>
                        <p>{error}</p>
                        <button type="button" className="doctor-primary-button" onClick={reload}>
                            Thử lại
                        </button>
                    </div>
                ) : !appointment ? (
                    <div className="doctor-state doctor-state-error">
                        <AlertCircle size={30} />
                        <h3>Không tìm thấy lịch hẹn</h3>
                        <p>Hãy mở lại từ danh sách thu ngân để có đủ thông tin ngày khám.</p>
                    </div>
                ) : (
                    <>
                        <div className="reception-patient-strip">
                            <div className="reception-patient-strip-main">
                                <span
                                    className={`reception-avatar-mini ${getAvatarToneClass(appointment.patientName)}`}
                                    aria-hidden="true"
                                >
                                    {getTwoLetterInitials(appointment.patientName)}
                                </span>
                                <div>
                                    <small>Bệnh nhân</small>
                                    <strong>{appointment.patientName || 'Chưa có thông tin'}</strong>
                                </div>
                            </div>

                            <div className="reception-patient-strip-meta">
                                {appointment.patientPhone && (
                                    <span className="reception-td-mono">{appointment.patientPhone}</span>
                                )}
                                <span>
                                    Khám {appointment.timeSlot ?? ''} ngày {formatDate(appointment.appointmentDate)}
                                </span>
                                {appointment.doctorName && <span>BS. {appointment.doctorName}</span>}
                                {appointment.departmentName && <span>{appointment.departmentName}</span>}
                            </div>
                        </div>

                        {!isBillable && (
                            <p className="doctor-feedback doctor-feedback-error" role="alert">
                                <AlertCircle size={17} />
                                Chỉ lịch đã check-in hoặc đã hoàn thành mới thu ngân được.
                            </p>
                        )}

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

                        <div className="reception-billing-grid">
                            <div className="reception-billing-card">
                                <div className="reception-billing-card-head">
                                    <h2 className="reception-section-title">Dịch vụ thực hiện</h2>
                                    <span className="reception-count-pill">{services.length} dịch vụ</span>
                                </div>

                                {services.length === 0 ? (
                                    <p className="reception-empty-box">
                                        Lịch này chưa có dịch vụ nào. Thêm dịch vụ ở bên dưới để tính tiền.
                                    </p>
                                ) : (
                                    <div className="reception-data-table-wrap">
                                        <table className="reception-table">
                                            <thead>
                                                <tr>
                                                    <th>Dịch vụ</th>
                                                    <th className="reception-num">Đơn giá</th>
                                                    <th className="reception-num">SL</th>
                                                    <th className="reception-num">Thành tiền</th>
                                                    <th aria-label="Thao tác" />
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {services.map((item) => (
                                                    <tr key={item.serviceId}>
                                                        <td>{item.serviceName}</td>
                                                        <td className="reception-num reception-td-mono">
                                                            {formatMoney(item.priceAtTime)}
                                                        </td>
                                                        <td className="reception-num reception-td-mono">
                                                            {item.quantity}
                                                        </td>
                                                        <td className="reception-num reception-td-mono">
                                                            {formatMoney(item.totalPrice)}
                                                        </td>
                                                        <td className="reception-num">
                                                            <button
                                                                type="button"
                                                                className="reception-icon-button"
                                                                onClick={() => handleRemoveService(item)}
                                                                disabled={busy || !canEditServices}
                                                                aria-label={`Xóa ${item.serviceName}`}
                                                                title={
                                                                    isLocked
                                                                        ? 'Đã tạo khoản thu, không thể xóa'
                                                                        : statusCode !== 3
                                                                          ? 'Chỉ được xóa dịch vụ khi lịch đã check-in'
                                                                          : 'Xóa dịch vụ'
                                                                }
                                                            >
                                                                <Trash2 size={16} />
                                                            </button>
                                                        </td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                            <tfoot>
                                                <tr>
                                                    <td colSpan={3}>
                                                        <strong>Tổng cộng</strong>
                                                    </td>
                                                    <td className="reception-num reception-td-mono">
                                                        <strong>{formatMoney(total)}</strong>
                                                    </td>
                                                    <td />
                                                </tr>
                                            </tfoot>
                                        </table>
                                    </div>
                                )}

                                {canEditServices && (
                                    <form className="reception-add-service" onSubmit={handleAddService}>
                                        {catalogError && (
                                            <p className="doctor-feedback doctor-feedback-error" role="alert">
                                                <AlertCircle size={17} />
                                                {catalogError}
                                            </p>
                                        )}

                                        {!catalogHasIds && (
                                            <p className="doctor-feedback doctor-feedback-error" role="alert">
                                                <AlertCircle size={17} />
                                                Dữ liệu dịch vụ thiếu mã định danh (id), chưa thể thêm dịch vụ vào lịch.
                                            </p>
                                        )}

                                        <div className="reception-add-service-row">
                                            <label className="reception-input reception-add-service-select">
                                                <span>Thêm dịch vụ</span>
                                                <select
                                                    value={selectedServiceId}
                                                    onChange={(event) => setSelectedServiceId(event.target.value)}
                                                    disabled={busy || options.length === 0}
                                                >
                                                    <option value="">
                                                        {options.length === 0 ? 'Không còn dịch vụ để thêm' : 'Chọn dịch vụ'}
                                                    </option>
                                                    {options.map((service) => (
                                                        <option
                                                            key={getServiceId(service)}
                                                            value={String(getServiceId(service))}
                                                        >
                                                            {service.name} — {formatMoney(service.price)}
                                                            {showAllServices ? ` (${service.departmentName})` : ''}
                                                        </option>
                                                    ))}
                                                </select>
                                            </label>

                                            <label className="reception-input reception-add-service-qty">
                                                <span>Số lượng</span>
                                                <input
                                                    type="number"
                                                    min={1}
                                                    max={MAX_QUANTITY}
                                                    value={quantity}
                                                    onChange={(event) => setQuantity(event.target.value)}
                                                    disabled={busy}
                                                />
                                            </label>

                                            <button
                                                type="submit"
                                                className="doctor-primary-button reception-add-btn"
                                                disabled={busy || !selectedServiceId}
                                            >
                                                <Plus size={16} />
                                                Thêm
                                            </button>
                                        </div>

                                        <label className="reception-check">
                                            <input
                                                type="checkbox"
                                                checked={showAllServices}
                                                onChange={(event) => {
                                                    setShowAllServices(event.target.checked);
                                                    setSelectedServiceId('');
                                                }}
                                            />
                                            <span>Hiện dịch vụ của tất cả chuyên khoa</span>
                                        </label>
                                    </form>
                                )}
                            </div>

                            <div className="reception-billing-card reception-payment-box">
                                <div className="reception-billing-card-head">
                                    <h2 className="reception-section-title">Thanh toán</h2>
                                    {paymentBadge && (
                                        <span className={`doctor-status doctor-status-${paymentBadge.className}`}>
                                            {paymentBadge.label}
                                        </span>
                                    )}
                                </div>

                                <div className="reception-billing-total">
                                    <span>{payment ? 'Số tiền thanh toán' : 'Tổng tạm tính'}</span>
                                    <strong className="reception-td-mono">
                                        {formatMoney(payment ? payment.amount : total)}
                                    </strong>
                                </div>

                                {!payment ? (
                                    <div className="reception-payment-form">
                                        <label className="reception-input">
                                            <span>Phương thức thanh toán</span>
                                            <select
                                                value={method}
                                                onChange={(event) => setMethod(event.target.value)}
                                                disabled={busy}
                                            >
                                                {COUNTER_METHODS.map((item) => (
                                                    <option key={item.value} value={String(item.value)}>
                                                        {item.label}
                                                    </option>
                                                ))}
                                            </select>
                                        </label>

                                        <button
                                            type="button"
                                            className="doctor-primary-button reception-full-btn"
                                            onClick={handleCreatePayment}
                                            disabled={busy || !isBillable || services.length === 0}
                                        >
                                            <Receipt size={16} />
                                            Tạo khoản thu
                                        </button>

                                        {services.length === 0 && (
                                            <p className="reception-hint">
                                                Cần thêm ít nhất một dịch vụ trước khi tạo khoản thu.
                                            </p>
                                        )}
                                    </div>
                                ) : (
                                    <div className="reception-payment-details">
                                        <dl className="reception-kv-list">
                                            <div>
                                                <dt>
                                                    <Stethoscope size={15} /> Phương thức
                                                </dt>
                                                <dd>{METHOD_LABEL[Number(payment.method)] ?? '—'}</dd>
                                            </div>
                                            <div>
                                                <dt>
                                                    <Clock3 size={15} /> Thanh toán lúc
                                                </dt>
                                                <dd className="reception-td-mono">{formatDateTime(payment.paidAt)}</dd>
                                            </div>
                                        </dl>

                                        {paymentStatus === 1 && (
                                            <button
                                                type="button"
                                                className="doctor-primary-button reception-full-btn"
                                                onClick={handleConfirmPayment}
                                                disabled={busy}
                                            >
                                                <CheckCircle2 size={16} />
                                                {busy ? 'Đang xử lý...' : 'Xác nhận đã thu tiền'}
                                            </button>
                                        )}
                                    </div>
                                )}
                            </div>
                        </div>
                    </>
                )}
            </section>

            {appointment && isPaid && (
                <section className="doctor-panel">
                    <div className="doctor-panel-heading reception-no-print">
                        <div>
                            <h2>Hóa đơn</h2>
                            <p>Kiểm tra thông tin rồi in cho bệnh nhân.</p>
                        </div>
                        <button type="button" className="doctor-primary-button" onClick={() => window.print()}>
                            <Printer size={16} />
                            In hóa đơn
                        </button>
                    </div>

                    <article className="reception-invoice">
                        <header className="reception-invoice-head">
                            <h3>BỆNH VIỆN NAM LƯƠNG SƠN</h3>
                            <p className="reception-invoice-title">HÓA ĐƠN KHÁM BỆNH</p>
                            <p>Số: HD-{shortCode(appointmentUuid)}</p>
                        </header>

                        <dl className="reception-invoice-info">
                            <div>
                                <dt>Bệnh nhân</dt>
                                <dd>{payment?.patientName || appointment.patientName}</dd>
                            </div>
                            <div>
                                <dt>Điện thoại</dt>
                                <dd>{appointment.patientPhone || '—'}</dd>
                            </div>
                            <div>
                                <dt>Bác sĩ</dt>
                                <dd>{payment?.doctorName || appointment.doctorName}</dd>
                            </div>
                            <div>
                                <dt>Chuyên khoa</dt>
                                <dd>{appointment.departmentName || '—'}</dd>
                            </div>
                            <div>
                                <dt>Ngày khám</dt>
                                <dd>
                                    {formatDate(payment?.appointmentDate || appointment.appointmentDate)}
                                    {' · '}
                                    {appointment.timeSlot}
                                </dd>
                            </div>
                            <div>
                                <dt>Phương thức</dt>
                                <dd>{METHOD_LABEL[Number(payment?.method)] ?? '—'}</dd>
                            </div>
                            <div>
                                <dt>Thanh toán lúc</dt>
                                <dd>{formatDateTime(payment?.paidAt)}</dd>
                            </div>
                        </dl>

                        <table className="reception-table reception-invoice-table">
                            <thead>
                                <tr>
                                    <th>Dịch vụ</th>
                                    <th className="reception-num">Đơn giá</th>
                                    <th className="reception-num">SL</th>
                                    <th className="reception-num">Thành tiền</th>
                                </tr>
                            </thead>
                            <tbody>
                                {services.map((item) => (
                                    <tr key={item.serviceId}>
                                        <td>{item.serviceName}</td>
                                        <td className="reception-num">{formatMoney(item.priceAtTime)}</td>
                                        <td className="reception-num">{item.quantity}</td>
                                        <td className="reception-num">{formatMoney(item.totalPrice)}</td>
                                    </tr>
                                ))}
                            </tbody>
                            <tfoot>
                                <tr>
                                    <td colSpan={3}>
                                        <strong>Tổng cộng</strong>
                                    </td>
                                    <td className="reception-num">
                                        <strong>{formatMoney(payment?.amount ?? total)}</strong>
                                    </td>
                                </tr>
                            </tfoot>
                        </table>

                        <p className="reception-invoice-foot">Cảm ơn quý khách đã sử dụng dịch vụ.</p>
                    </article>
                </section>
            )}

            {confirmDialog && (
                <div
                    className="reception-modal-overlay"
                    onMouseDown={(event) => {
                        if (event.target === event.currentTarget && !busy) {
                            setConfirmDialog(null);
                        }
                    }}
                >
                    <div
                        className="reception-confirm-modal"
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="reception-confirm-title"
                    >
                        <button
                            type="button"
                            className="reception-confirm-close"
                            aria-label="Đóng hộp thoại"
                            onClick={() => !busy && setConfirmDialog(null)}
                            disabled={busy}
                        >
                            <X size={19} />
                        </button>

                        <div className="reception-confirm-icon">
                            <AlertCircle size={26} />
                        </div>

                        <h2 id="reception-confirm-title">{confirmDialog.title}</h2>
                        <p>{confirmDialog.message}</p>

                        <div className="reception-confirm-actions">
                            <button
                                type="button"
                                className="reception-confirm-cancel"
                                onClick={() => setConfirmDialog(null)}
                                disabled={busy}
                            >
                                Hủy
                            </button>
                            <button
                                type="button"
                                className="reception-confirm-submit"
                                onClick={executeConfirmAction}
                                disabled={busy}
                            >
                                {busy ? 'Đang xử lý...' : confirmDialog.confirmText}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </main>
    );
}

export default ReceptionBillingDetailPage;
