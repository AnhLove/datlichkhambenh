import { useEffect, useState } from 'react';
import { Building2, CheckCircle2, Plus, RefreshCw, Search, SquarePen, Trash2, X } from 'lucide-react';

import { createDepartment, deleteDepartment, getDepartments, updateDepartment } from '../../services/departmentService';
import { unwrapList } from '../../utils/unwrap';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import { AdminPageHero, AdminSparkCard } from './AdminKpiCard';

import './AdminPage.css';

const EMPTY_FORM = {
    id: null,
    name: '',
    description: '',
};

function validateForm(form) {
    const name = form.name.trim();

    if (!name) return 'Tên khoa không được để trống.';
    if (name.length > 100) {
        return 'Tên khoa không được vượt quá 100 ký tự.';
    }
    if (form.description.length > 500) {
        return 'Mô tả không được vượt quá 500 ký tự.';
    }

    return '';
}

function AdminDepartmentsPage() {
    const [departments, setDepartments] = useState([]);
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState('');
    const [notice, setNotice] = useState('');
    const [keyword, setKeyword] = useState('');
    const [deletingId, setDeletingId] = useState(null);
    const [confirmDepartment, setConfirmDepartment] = useState(null);
    const [form, setForm] = useState(null);
    const [formError, setFormError] = useState('');
    const [saving, setSaving] = useState(false);
    const [reloadKey, setReloadKey] = useState(0);

    const reload = () => setReloadKey((key) => key + 1);

    useEffect(() => {
        let cancelled = false;

        async function loadDepartments() {
            try {
                const response = await getDepartments();

                if (cancelled) return;

                setDepartments(unwrapList(response));
                setLoadError('');
            } catch (err) {
                if (cancelled) return;

                setLoadError(err.message || 'Không thể tải danh sách chuyên khoa.');
            } finally {
                if (!cancelled) setLoading(false);
            }
        }

        loadDepartments();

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

    const handleRefresh = () => {
        setLoading(true);
        setNotice('');
        reload();
    };

    const openCreate = () => {
        setFormError('');
        setForm({ ...EMPTY_FORM });
    };

    const openEdit = (department) => {
        setFormError('');

        setForm({
            id: department.id,
            name: department.name || '',
            description: department.description || '',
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
            name: form.name.trim(),
            description: form.description.trim(),
        };

        setSaving(true);
        setFormError('');

        try {
            if (form.id) {
                await updateDepartment({
                    id: form.id,
                    ...payload,
                });
            } else {
                await createDepartment(payload);
            }

            setForm(null);

            setNotice(form.id ? 'Đã lưu thay đổi.' : 'Đã thêm chuyên khoa.');

            reload();
        } catch (err) {
            setFormError(err.message || 'Không thể lưu chuyên khoa.');
        } finally {
            setSaving(false);
        }
    };

    // Mở hộp thoại xác nhận, chưa gọi API xóa
    const handleDelete = (department) => {
        setConfirmDepartment(department);
    };

    // Chỉ xóa khi người dùng xác nhận
    const confirmDeleteDepartment = async () => {
        if (!confirmDepartment) return;

        const department = confirmDepartment;

        setDeletingId(department.id);
        setLoadError('');

        try {
            await deleteDepartment(department.id);

            setNotice('Đã xóa chuyên khoa.');
            setConfirmDepartment(null);
            reload();
        } catch (err) {
            setNotice('');

            setLoadError(err.message || 'Không thể xóa chuyên khoa.');
        } finally {
            setDeletingId(null);
        }
    };

    const normalizedKeyword = keyword.trim().toLowerCase();

    const visibleDepartments = departments.filter((department) =>
        (department.name || '').toLowerCase().includes(normalizedKeyword)
    );

    return (
        <section className="admin-page">
            <AdminPageHero
                breadcrumb="Quản lý chuyên khoa"
                icon={Building2}
                title="Quản lý chuyên khoa"
                description="Thêm, sửa hoặc xóa các chuyên khoa của bệnh viện."
                actions={
                    <button type="button" className="admin-btn admin-btn-primary" onClick={openCreate}>
                        <Plus size={16} />
                        Thêm chuyên khoa
                    </button>
                }
            />

            <div className="admin-spark-grid admin-spark-grid--3">
                <AdminSparkCard
                    tone="blue"
                    icon={Building2}
                    label="Tổng chuyên khoa"
                    value={departments.length.toLocaleString('vi-VN')}
                />
                <AdminSparkCard
                    tone="green"
                    icon={CheckCircle2}
                    label="Đang hiển thị"
                    value={visibleDepartments.length.toLocaleString('vi-VN')}
                />
                <AdminSparkCard
                    tone="teal"
                    icon={Building2}
                    label="Có mô tả chi tiết"
                    value={departments.filter((d) => Boolean(d.description?.trim())).length.toLocaleString('vi-VN')}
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
                        aria-label="Tìm kiếm chuyên khoa"
                        value={keyword}
                        placeholder="Tìm theo tên chuyên khoa..."
                        onChange={(event) => setKeyword(event.target.value)}
                    />
                </div>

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
                ) : visibleDepartments.length === 0 ? (
                    <p className="admin-empty">Không có chuyên khoa nào.</p>
                ) : (
                    <div className="admin-table-wrap">
                        <table className="admin-table">
                            <thead>
                                <tr>
                                    <th className="admin-col-index">#</th>
                                    <th>Tên chuyên khoa</th>
                                    <th>Mô tả</th>
                                    <th className="admin-col-actions">Thao tác</th>
                                </tr>
                            </thead>

                            <tbody>
                                {visibleDepartments.map((department, index) => (
                                    <tr key={department.id}>
                                        <td className="admin-col-index">{index + 1}</td>

                                        <td>
                                            <span className="admin-tag admin-tag-teal">{department.name}</span>
                                        </td>

                                        <td className="admin-muted">{department.description || '—'}</td>

                                        <td className="admin-col-actions">
                                            <div className="admin-row-actions">
                                                <button
                                                    type="button"
                                                    className="admin-icon-btn admin-icon-btn-edit"
                                                    title="Sửa"
                                                    aria-label={`Sửa ${department.name}`}
                                                    onClick={() => openEdit(department)}
                                                >
                                                    <SquarePen size={15} strokeWidth={2} />
                                                </button>

                                                <button
                                                    type="button"
                                                    className="admin-icon-btn admin-icon-btn-danger"
                                                    title="Xóa"
                                                    aria-label={`Xóa ${department.name}`}
                                                    onClick={() => handleDelete(department)}
                                                    disabled={deletingId === department.id}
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
                        Hiển thị <strong>{visibleDepartments.length.toLocaleString('vi-VN')}</strong> /{' '}
                        {departments.length.toLocaleString('vi-VN')} chuyên khoa
                    </span>
                </div>
            </div>

            {form && (
                <div className="admin-modal-backdrop" onMouseDown={() => !saving && setForm(null)}>
                    <form
                        className="admin-modal"
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="department-modal-title"
                        onMouseDown={(event) => event.stopPropagation()}
                        onSubmit={handleSave}
                    >
                        <div className="admin-modal__header">
                            <h2 id="department-modal-title">{form.id ? 'Sửa chuyên khoa' : 'Thêm chuyên khoa'}</h2>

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

                        <label className="admin-field">
                            <span>Tên chuyên khoa</span>
                            <input
                                type="text"
                                value={form.name}
                                maxLength={100}
                                autoFocus
                                onChange={(event) =>
                                    setForm((prev) => ({
                                        ...prev,
                                        name: event.target.value,
                                    }))
                                }
                            />
                        </label>

                        <label className="admin-field">
                            <span>Mô tả</span>
                            <textarea
                                rows={4}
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
                open={Boolean(confirmDepartment)}
                title="Xác nhận xóa chuyên khoa"
                message={
                    confirmDepartment
                        ? `Xóa chuyên khoa "${confirmDepartment.name}"? Nếu khoa đang có bác sĩ hoặc dịch vụ, hệ thống có thể từ chối.`
                        : ''
                }
                confirmText="Xóa chuyên khoa"
                cancelText="Hủy"
                onCancel={() => setConfirmDepartment(null)}
                onConfirm={confirmDeleteDepartment}
            />
        </section>
    );
}

export default AdminDepartmentsPage;
