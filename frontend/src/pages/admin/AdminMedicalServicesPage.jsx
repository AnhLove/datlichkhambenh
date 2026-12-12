import { useEffect, useState } from 'react';
import { Building2, ClipboardList, Plus, RefreshCw, Search, SquarePen, Trash2, Wallet, X } from 'lucide-react';

import { getDepartments } from '../../services/departmentService';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import {
    createMedicalService,
    deleteMedicalService,
    getMedicalServices,
    updateMedicalService,
} from '../../services/medicalService';
import { unwrapList } from '../../utils/unwrap';
import { AdminPageHero, AdminSparkCard } from './AdminKpiCard';

import './AdminPage.css';

const EMPTY_FORM = {
    id: null,
    departmentId: '',
    name: '',
    price: '',
    description: '',
};

const formatMoney = (value) => `${Number(value || 0).toLocaleString('vi-VN')} ₫`;

function validateForm(form) {
    const name = form.name.trim();

    if (!form.departmentId) return 'Vui lòng chọn khoa.';
    if (!name) return 'Tên dịch vụ không được để trống.';
    if (name.length > 150) {
        return 'Tên dịch vụ không được vượt quá 150 ký tự.';
    }
    if (!/^\d+$/.test(String(form.price).trim())) {
        return 'Giá dịch vụ phải là số nguyên không âm.';
    }
    if (Number(form.price) > 999999999999) {
        return 'Giá dịch vụ vượt quá giới hạn cho phép.';
    }
    if (form.description.length > 500) {
        return 'Mô tả không được vượt quá 500 ký tự.';
    }

    return '';
}

function AdminMedicalServicesPage() {
    const [services, setServices] = useState([]);
    const [departments, setDepartments] = useState([]);
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState('');
    const [notice, setNotice] = useState('');
    const [keyword, setKeyword] = useState('');
    const [departmentFilter, setDepartmentFilter] = useState('all');
    const [deletingId, setDeletingId] = useState(null);
    const [form, setForm] = useState(null);
    const [formError, setFormError] = useState('');
    const [saving, setSaving] = useState(false);
    const [reloadKey, setReloadKey] = useState(0);
    const [confirmService, setConfirmService] = useState(null);

    const reload = () => setReloadKey((key) => key + 1);

    useEffect(() => {
        let cancelled = false;

        async function loadData() {
            try {
                const [serviceResponse, departmentResponse] = await Promise.all([
                    getMedicalServices(),
                    getDepartments(),
                ]);

                if (cancelled) return;

                setServices(unwrapList(serviceResponse));
                setDepartments(unwrapList(departmentResponse));
                setLoadError('');
            } catch (err) {
                if (cancelled) return;

                setLoadError(err.message || 'Không thể tải danh sách dịch vụ y tế.');
            } finally {
                if (!cancelled) {
                    setLoading(false);
                }
            }
        }

        loadData();

        return () => {
            cancelled = true;
        };
    }, [reloadKey]);

    useEffect(() => {
        if (!form) return undefined;

        const handleKeyDown = (event) => {
            if (event.key === 'Escape' && !saving) {
                setForm(null);
            }
        };

        window.addEventListener('keydown', handleKeyDown);

        return () => {
            window.removeEventListener('keydown', handleKeyDown);
        };
    }, [form, saving]);

    const getDepartmentName = (service) =>
        service.departmentName || departments.find((item) => item.id === service.departmentId)?.name || '—';

    const handleRefresh = () => {
        setLoading(true);
        setNotice('');
        reload();
    };

    const openCreate = () => {
        setFormError('');
        setForm({ ...EMPTY_FORM });
    };

    const openEdit = (service) => {
        const departmentId =
            service.departmentId ?? departments.find((item) => item.name === service.departmentName)?.id ?? '';

        setFormError('');
        setForm({
            id: service.id,
            departmentId: String(departmentId),
            name: service.name || '',
            price: String(service.price ?? ''),
            description: service.description || '',
        });
    };

    const handleSave = async (event) => {
        event.preventDefault();

        const message = validateForm(form);

        if (message) {
            setFormError(message);
            return;
        }

        const payload = {
            departmentId: Number(form.departmentId),
            name: form.name.trim(),
            price: Number(form.price),
            description: form.description.trim(),
        };

        setSaving(true);
        setFormError('');

        try {
            if (form.id) {
                await updateMedicalService(form.id, payload);
            } else {
                await createMedicalService(payload);
            }

            setForm(null);
            setNotice(form.id ? 'Đã lưu thay đổi.' : 'Đã thêm dịch vụ y tế.');

            reload();
        } catch (err) {
            setFormError(err.message || 'Không thể lưu dịch vụ y tế.');
        } finally {
            setSaving(false);
        }
    };

    // Mở dialog xác nhận, chưa gọi API xóa
    const handleDelete = (service) => {
        setConfirmService(service);
    };

    // Chỉ gọi API khi người dùng xác nhận
    const confirmDeleteService = async () => {
        if (!confirmService) return;

        const service = confirmService;

        setDeletingId(service.id);
        setLoadError('');

        try {
            await deleteMedicalService(service.id);

            setNotice('Đã xóa dịch vụ y tế.');
            setConfirmService(null);

            reload();
        } catch (err) {
            setNotice('');
            setLoadError(err.message || 'Không thể xóa dịch vụ y tế.');

            setConfirmService(null);
        } finally {
            setDeletingId(null);
        }
    };

    const normalizedKeyword = keyword.trim().toLowerCase();

    const visibleServices = services.filter((service) => {
        if (departmentFilter !== 'all' && getDepartmentName(service) !== departmentFilter) {
            return false;
        }

        return (service.name || '').toLowerCase().includes(normalizedKeyword);
    });

    const avgPrice =
        services.length > 0
            ? Math.round(services.reduce((sum, item) => sum + Number(item.price || 0), 0) / services.length)
            : 0;

    return (
        <section className="admin-page">
            <AdminPageHero
                breadcrumb="Quản lý dịch vụ y tế"
                icon={ClipboardList}
                title="Quản lý dịch vụ y tế"
                description="Danh mục dịch vụ và giá dùng khi lễ tân thanh toán cho bệnh nhân."
                actions={
                    <button type="button" className="admin-btn admin-btn-primary" onClick={openCreate}>
                        <Plus size={16} />
                        Thêm dịch vụ
                    </button>
                }
            />

            <div className="admin-spark-grid admin-spark-grid--3">
                <AdminSparkCard
                    tone="blue"
                    icon={ClipboardList}
                    label="Tổng dịch vụ y tế"
                    value={services.length.toLocaleString('vi-VN')}
                />
                <AdminSparkCard
                    tone="teal"
                    icon={Building2}
                    label="Chuyên khoa áp dụng"
                    value={departments.length.toLocaleString('vi-VN')}
                />
                <AdminSparkCard
                    tone="green"
                    icon={Wallet}
                    label="Giá trung bình"
                    value={formatMoney(avgPrice)}
                />
            </div>

            {notice && (
                <p className="admin-alert admin-alert-success" role="status">
                    {notice}
                </p>
            )}

            {loadError && (
                <p className="admin-alert admin-alert-error" role="alert">
                    {loadError}
                </p>
            )}

            <div className="admin-filter-card">
                <div className="admin-toolbar-search">
                    <Search size={15} />
                    <input
                        type="text"
                        aria-label="Tìm kiếm dịch vụ y tế"
                        value={keyword}
                        placeholder="Tìm theo tên dịch vụ..."
                        onChange={(event) => setKeyword(event.target.value)}
                    />
                </div>

                <select
                    className="admin-toolbar-select"
                    aria-label="Lọc chuyên khoa"
                    value={departmentFilter}
                    onChange={(event) => setDepartmentFilter(event.target.value)}
                >
                    <option value="all">Tất cả chuyên khoa</option>
                    {departments.map((department) => (
                        <option key={department.id} value={department.name}>
                            {department.name}
                        </option>
                    ))}
                </select>

                <button
                    type="button"
                    className="admin-btn admin-toolbar-spacer"
                    onClick={handleRefresh}
                    disabled={loading}
                >
                    <RefreshCw size={15} />
                    Làm mới
                </button>
            </div>

            <div className="admin-card">
                {loading ? (
                    <p className="admin-empty">Đang tải...</p>
                ) : visibleServices.length === 0 ? (
                    <p className="admin-empty">Không có dịch vụ y tế nào.</p>
                ) : (
                    <div className="admin-table-wrap">
                        <table className="admin-table">
                            <thead>
                                <tr>
                                    <th className="admin-col-index">#</th>
                                    <th>Tên dịch vụ</th>
                                    <th>Khoa</th>
                                    <th className="admin-num">Giá</th>
                                    <th>Mô tả</th>
                                    <th className="admin-col-actions">Thao tác</th>
                                </tr>
                            </thead>

                            <tbody>
                                {visibleServices.map((service, index) => (
                                    <tr key={service.id}>
                                        <td className="admin-col-index">{index + 1}</td>

                                        <td>
                                            <strong>{service.name}</strong>
                                        </td>

                                        <td>
                                            <span className="admin-tag admin-tag-teal">{getDepartmentName(service)}</span>
                                        </td>

                                        <td className="admin-num">
                                            <strong>{formatMoney(service.price)}</strong>
                                        </td>

                                        <td className="admin-muted">{service.description || '—'}</td>

                                        <td className="admin-col-actions">
                                            <div className="admin-row-actions">
                                                <button
                                                    type="button"
                                                    className="admin-icon-btn admin-icon-btn-edit"
                                                    title="Sửa"
                                                    aria-label={`Sửa ${service.name}`}
                                                    onClick={() => openEdit(service)}
                                                >
                                                    <SquarePen size={15} strokeWidth={2} />
                                                </button>

                                                <button
                                                    type="button"
                                                    className="admin-icon-btn admin-icon-btn-danger"
                                                    title="Xóa"
                                                    aria-label={`Xóa ${service.name}`}
                                                    onClick={() => handleDelete(service)}
                                                    disabled={deletingId === service.id}
                                                >
                                                    <Trash2 size={15} strokeWidth={2} />
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}

                <div className="admin-card__footer">
                    <span>
                        Hiển thị <strong>{visibleServices.length.toLocaleString('vi-VN')}</strong> /{' '}
                        {services.length.toLocaleString('vi-VN')} dịch vụ
                    </span>
                </div>
            </div>

            {form && (
                <div className="admin-modal-backdrop" onMouseDown={() => !saving && setForm(null)}>
                    <form
                        className="admin-modal admin-modal-wide"
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="service-modal-title"
                        onMouseDown={(event) => event.stopPropagation()}
                        onSubmit={handleSave}
                    >
                        <div className="admin-modal__header">
                            <h2 id="service-modal-title">{form.id ? 'Sửa dịch vụ y tế' : 'Thêm dịch vụ y tế'}</h2>

                            <button
                                type="button"
                                className="admin-icon-btn"
                                aria-label="Đóng"
                                onClick={() => setForm(null)}
                                disabled={saving}
                            >
                                <X size={18} />
                            </button>
                        </div>

                        <div className="admin-modal-grid">
                            <label className="admin-field">
                                <span>Khoa</span>

                                <select
                                    value={form.departmentId}
                                    onChange={(event) =>
                                        setForm((prev) => ({
                                            ...prev,
                                            departmentId: event.target.value,
                                        }))
                                    }
                                >
                                    <option value="">Chọn khoa</option>

                                    {departments.map((department) => (
                                        <option key={department.id} value={String(department.id)}>
                                            {department.name}
                                        </option>
                                    ))}
                                </select>
                            </label>

                            <label className="admin-field">
                                <span>Giá (₫)</span>

                                <input
                                    type="number"
                                    min={0}
                                    value={form.price}
                                    onChange={(event) =>
                                        setForm((prev) => ({
                                            ...prev,
                                            price: event.target.value,
                                        }))
                                    }
                                />
                            </label>

                            <label className="admin-field admin-field-full">
                                <span>Tên dịch vụ</span>

                                <input
                                    type="text"
                                    value={form.name}
                                    maxLength={150}
                                    autoFocus
                                    onChange={(event) =>
                                        setForm((prev) => ({
                                            ...prev,
                                            name: event.target.value,
                                        }))
                                    }
                                />
                            </label>

                            <label className="admin-field admin-field-full">
                                <span>Mô tả</span>

                                <textarea
                                    rows={3}
                                    value={form.description}
                                    maxLength={500}
                                    onChange={(event) =>
                                        setForm((prev) => ({
                                            ...prev,
                                            description: event.target.value,
                                        }))
                                    }
                                />
                            </label>
                        </div>

                        {formError && (
                            <p className="admin-alert admin-alert-error" role="alert">
                                {formError}
                            </p>
                        )}

                        <div className="admin-modal__footer">
                            <button type="button" className="admin-btn" onClick={() => setForm(null)} disabled={saving}>
                                Hủy
                            </button>

                            <button type="submit" className="admin-btn admin-btn-primary" disabled={saving}>
                                {saving ? 'Đang lưu...' : 'Lưu'}
                            </button>
                        </div>
                    </form>
                </div>
            )}

            <ConfirmDialog
                open={Boolean(confirmService)}
                title="Xác nhận xóa dịch vụ"
                message={
                    confirmService
                        ? `Xóa dịch vụ "${confirmService.name}"? Nếu dịch vụ đã được dùng trong lịch khám, hệ thống có thể từ chối.`
                        : ''
                }
                confirmText="Xóa dịch vụ"
                cancelText="Hủy"
                onCancel={() => setConfirmService(null)}
                onConfirm={confirmDeleteService}
            />
        </section>
    );
}

export default AdminMedicalServicesPage;
