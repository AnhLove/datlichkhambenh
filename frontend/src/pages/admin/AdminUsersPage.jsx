import { useEffect, useRef, useState } from 'react';
import { Lock, Plus, RefreshCw, Search, ShieldAlert, Unlock, UserCheck, Users, UserPlus, X } from 'lucide-react';

import { getDepartments } from '../../services/departmentService';
import { createDoctor } from '../../services/doctorService';
import { createStaff, getUsers, updateUserStatus } from '../../services/userService';
import Pagination from '../../components/common/Pagination';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import { unwrapList, unwrapPage } from '../../utils/unwrap';
import { AdminPageHero, AdminSparkCard } from './AdminKpiCard';
import { getAvatarToneClass, getTwoLetterInitials } from './adminAvatarUtils';

import './AdminPage.css';

const STATUS_ACTIVE = 0;
const STATUS_LOCKED = 1;
const ROLE_ADMIN = 4;

const ROLE_LABELS = {
    1: 'Bệnh nhân',
    2: 'Bác sĩ',
    3: 'Lễ tân',
    4: 'Quản trị viên',
};

const EMPTY_FORM = {
    accountType: 'staff',
    fullName: '',
    phone: '',
    email: '',
    password: '',
    dateOfBirth: '',
    departmentId: '',
    yearsExperience: '',
    bio: '',
};

const PAGE_SIZE = 20;
const PHONE_REGEX = /^(0|\+84)\d{9}$/;

// Ô tìm kiếm gửi lên backend:
// toàn số -> tìm SĐT
// có @ -> tìm email
// còn lại -> tìm họ tên
function buildKeywordFilter(text) {
    if (!text) return {};

    if (/^[+\d]+$/.test(text)) {
        return { phone: text };
    }

    if (text.includes('@')) {
        return { email: text };
    }

    return { fullName: text };
}

function formatDate(value) {
    if (!value) return '—';

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
        return value;
    }

    return new Intl.DateTimeFormat('vi-VN').format(date);
}

function validateForm(form) {
    const fullName = form.fullName.trim();

    if (!fullName) {
        return 'Họ tên không được để trống.';
    }

    if (fullName.length > 150) {
        return 'Họ tên không được vượt quá 150 ký tự.';
    }

    if (!PHONE_REGEX.test(form.phone.trim())) {
        return 'Số điện thoại phải dạng 0xxxxxxxxx hoặc +84xxxxxxxxx.';
    }

    if (!/^\S+@\S+\.\S+$/.test(form.email.trim())) {
        return 'Email không hợp lệ.';
    }

    if (form.password.length < 8 || form.password.length > 72) {
        return 'Mật khẩu phải từ 8 đến 72 ký tự.';
    }

    if (new TextEncoder().encode(form.password).length > 72) {
        return 'Mật khẩu không được vượt quá 72 byte (ký tự có dấu chiếm nhiều byte).';
    }

    if (form.accountType === 'doctor') {
        if (!form.departmentId) {
            return 'Vui lòng chọn chuyên khoa.';
        }

        const yearsText = String(form.yearsExperience).trim();
        if (yearsText !== '' && (!/^\d+$/.test(yearsText) || Number(yearsText) > 100)) {
            return 'Số năm kinh nghiệm phải là số nguyên từ 0 đến 100.';
        }

        if (form.bio.length > 1000) {
            return 'Giới thiệu không được vượt quá 1000 ký tự.';
        }
    }

    return '';
}

function AdminUsersPage() {
    const [users, setUsers] = useState([]);
    const [page, setPage] = useState(1);

    const [pageInfo, setPageInfo] = useState({
        page: 1,
        totalPages: 0,
        totalElements: 0,
    });

    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState('');
    const [notice, setNotice] = useState('');

    const [keyword, setKeyword] = useState('');
    const [appliedKeyword, setAppliedKeyword] = useState('');

    const appliedKeywordRef = useRef('');

    const [roleFilter, setRoleFilter] = useState('all');
    const [statusFilter, setStatusFilter] = useState('all');

    const [reloadKey, setReloadKey] = useState(0);
    const [togglingUuid, setTogglingUuid] = useState(null);

    const [form, setForm] = useState(null);
    const [formError, setFormError] = useState('');
    const [saving, setSaving] = useState(false);

    const [departments, setDepartments] = useState([]);
    const [loadingDepartments, setLoadingDepartments] = useState(false);
    const [departmentsError, setDepartmentsError] = useState('');

    // Tài khoản đang chờ xác nhận khóa/mở khóa
    const [confirmUser, setConfirmUser] = useState(null);

    const reload = () => {
        setReloadKey((key) => key + 1);
    };

    useEffect(() => {
        let cancelled = false;

        async function loadDepartments() {
            setLoadingDepartments(true);

            try {
                const response = await getDepartments();
                if (!cancelled) {
                    setDepartments(unwrapList(response));
                    setDepartmentsError('');
                }
            } catch (err) {
                if (!cancelled) {
                    setDepartmentsError(err?.message || 'Không thể tải danh sách chuyên khoa.');
                }
            } finally {
                if (!cancelled) {
                    setLoadingDepartments(false);
                }
            }
        }

        loadDepartments();

        return () => {
            cancelled = true;
        };
    }, []);

    useEffect(() => {
        let cancelled = false;

        async function loadUsers() {
            try {
                const response = await getUsers({
                    page,
                    size: PAGE_SIZE,
                    ...buildKeywordFilter(appliedKeyword),
                    role: roleFilter === 'all' ? '' : roleFilter,
                    status: statusFilter === 'all' ? '' : statusFilter,
                });

                if (cancelled) return;

                const result = unwrapPage(response);

                setUsers(result.content);

                setPageInfo({
                    page: result.page,
                    totalPages: result.totalPages,
                    totalElements: result.totalElements,
                });

                setLoadError('');
            } catch (err) {
                if (cancelled) return;

                setUsers([]);

                setLoadError(err.message || 'Không thể tải danh sách tài khoản.');
            } finally {
                if (!cancelled) {
                    setLoading(false);
                }
            }
        }

        loadUsers();

        return () => {
            cancelled = true;
        };
    }, [page, appliedKeyword, roleFilter, statusFilter, reloadKey]);

    // Đợi người dùng gõ xong 400ms rồi mới gọi backend
    useEffect(() => {
        const timer = setTimeout(() => {
            const next = keyword.trim();

            if (next === appliedKeywordRef.current) {
                return;
            }

            appliedKeywordRef.current = next;
            setAppliedKeyword(next);
            setPage(1);
            setLoading(true);
        }, 400);

        return () => clearTimeout(timer);
    }, [keyword]);

    const handleRoleChange = (value) => {
        setRoleFilter(value);
        setPage(1);
        setLoading(true);
    };

    const handleStatusChange = (value) => {
        setStatusFilter(value);
        setPage(1);
        setLoading(true);
    };

    const handlePageChange = (nextPage) => {
        setPage(nextPage);
        setLoading(true);
    };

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

    const handleReload = () => {
        setLoading(true);
        setNotice('');
        reload();
    };

    const openCreate = async (accountType = 'staff') => {
        setFormError('');
        setForm({ ...EMPTY_FORM, accountType });

        if (accountType === 'doctor' && departments.length === 0 && !loadingDepartments) {
            setLoadingDepartments(true);
            try {
                const response = await getDepartments();
                setDepartments(unwrapList(response));
                setDepartmentsError('');
            } catch (err) {
                setDepartmentsError(err?.message || 'Không thể tải danh sách chuyên khoa.');
            } finally {
                setLoadingDepartments(false);
            }
        }
    };

    const setField = (name) => (event) => {
        const { value } = event.target;
        setForm((prev) => ({
            ...prev,
            [name]: value,
        }));
    };

    const handleSave = async (event) => {
        event.preventDefault();

        const message = validateForm(form);

        if (message) {
            setFormError(message);
            return;
        }

        setSaving(true);
        setFormError('');

        try {
            if (form.accountType === 'doctor') {
                await createDoctor({
                    fullName: form.fullName.trim(),
                    phone: form.phone.trim(),
                    email: form.email.trim(),
                    password: form.password,
                    departmentId: Number(form.departmentId),
                    yearsExperience:
                        String(form.yearsExperience).trim() === '' ? null : Number(form.yearsExperience),
                    bio: form.bio.trim(),
                });

                setNotice('Đã tạo tài khoản bác sĩ.');
            } else {
                await createStaff({
                    fullName: form.fullName.trim(),
                    phone: form.phone.trim(),
                    email: form.email.trim(),
                    password: form.password,
                    dateOfBirth: form.dateOfBirth || null,
                });

                setNotice('Đã tạo tài khoản lễ tân.');
            }

            setForm(null);

            setLoading(true);
            setLoadError('');

            reload();
        } catch (err) {
            setFormError(err.message || 'Không thể tạo tài khoản.');
        } finally {
            setSaving(false);
        }
    };

    // Chỉ mở dialog, chưa gọi API
    const handleToggleStatus = (user) => {
        if (Number(user.role) === ROLE_ADMIN) {
            return;
        }

        setConfirmUser(user);
    };

    // Gọi API sau khi người dùng xác nhận
    const confirmToggleStatus = async () => {
        if (!confirmUser) return;

        const user = confirmUser;

        const willLock = Number(user.status) !== STATUS_LOCKED;

        const nextStatus = willLock ? STATUS_LOCKED : STATUS_ACTIVE;

        setTogglingUuid(user.uuid);
        setLoadError('');

        try {
            await updateUserStatus(user.uuid, nextStatus);

            setNotice(willLock ? 'Đã khóa tài khoản.' : 'Đã mở khóa tài khoản.');

            setConfirmUser(null);
            reload();
        } catch (err) {
            setNotice('');

            setLoadError(err.message || 'Không thể đổi trạng thái tài khoản.');

            setConfirmUser(null);
        } finally {
            setTogglingUuid(null);
        }
    };

    const visibleUsers = users;
    const activeOnPage = visibleUsers.filter((user) => Number(user.status) !== STATUS_LOCKED).length;
    const lockedOnPage = visibleUsers.length - activeOnPage;

    const confirmWillLock = confirmUser ? Number(confirmUser.status) !== STATUS_LOCKED : false;

    const getRoleTagClass = (role) => {
        const num = Number(role);
        if (num === 4) return 'admin-tag-violet';
        if (num === 2) return 'admin-tag-teal';
        if (num === 3) return 'admin-tag-info';
        return '';
    };

    const rowOffset = (Math.max(1, pageInfo.page) - 1) * PAGE_SIZE;

    return (
        <section className="admin-page">
            <AdminPageHero
                breadcrumb="Quản lý tài khoản"
                icon={Users}
                title="Quản lý tài khoản"
                description="Xem danh sách người dùng, khóa hoặc mở khóa tài khoản, tạo tài khoản lễ tân và bác sĩ."
                actions={
                    <>
                        <button type="button" className="admin-btn" onClick={() => openCreate('doctor')}>
                            <Plus size={16} />
                            Thêm bác sĩ
                        </button>

                        <button type="button" className="admin-btn admin-btn-primary" onClick={() => openCreate('staff')}>
                            <Plus size={16} />
                            Thêm lễ tân
                        </button>
                    </>
                }
            />

            <div className="admin-spark-grid">
                <AdminSparkCard
                    tone="blue"
                    icon={Users}
                    label="Tổng tài khoản phù hợp"
                    value={pageInfo.totalElements.toLocaleString('vi-VN')}
                />
                <AdminSparkCard
                    tone="teal"
                    icon={UserPlus}
                    label="Hiển thị trang này"
                    value={visibleUsers.length.toLocaleString('vi-VN')}
                />
                <AdminSparkCard
                    tone="green"
                    icon={UserCheck}
                    label="Đang hoạt động"
                    value={activeOnPage.toLocaleString('vi-VN')}
                    sub="trang này"
                />
                <AdminSparkCard
                    tone="red"
                    icon={ShieldAlert}
                    label="Ngừng hoạt động"
                    value={lockedOnPage.toLocaleString('vi-VN')}
                    sub="trang này"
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
                        aria-label="Tìm kiếm tài khoản"
                        value={keyword}
                        placeholder="Tìm theo họ tên, số điện thoại hoặc email..."
                        onChange={(event) => setKeyword(event.target.value)}
                    />
                </div>

                <select
                    className="admin-toolbar-select"
                    aria-label="Lọc vai trò"
                    value={roleFilter}
                    onChange={(event) => handleRoleChange(event.target.value)}
                >
                    <option value="all">Tất cả vai trò</option>

                    {Object.entries(ROLE_LABELS).map(([code, label]) => (
                        <option key={code} value={code}>
                            {label}
                        </option>
                    ))}
                </select>

                <select
                    className="admin-toolbar-select"
                    aria-label="Lọc trạng thái"
                    value={statusFilter}
                    onChange={(event) => handleStatusChange(event.target.value)}
                >
                    <option value="all">Tất cả trạng thái</option>

                    <option value={STATUS_ACTIVE}>Hoạt động</option>

                    <option value={STATUS_LOCKED}>Ngừng hoạt động</option>
                </select>

                <button
                    type="button"
                    className="admin-btn admin-toolbar-spacer"
                    onClick={handleReload}
                    disabled={loading}
                >
                    <RefreshCw size={15} />
                    Làm mới
                </button>
            </div>

            <div className="admin-card">
                {loading ? (
                    <p className="admin-empty">Đang tải...</p>
                ) : visibleUsers.length === 0 ? (
                    <p className="admin-empty">Không có tài khoản phù hợp.</p>
                ) : (
                    <div className="admin-table-wrap">
                        <table className="admin-table">
                            <thead>
                                <tr>
                                    <th className="admin-col-index">#</th>
                                    <th>Tài khoản</th>
                                    <th>Số điện thoại</th>
                                    <th>Vai trò</th>
                                    <th>Trạng thái</th>
                                    <th>Ngày tạo</th>
                                    <th className="admin-col-actions">Thao tác</th>
                                </tr>
                            </thead>

                            <tbody>
                                {visibleUsers.map((user, index) => {
                                    const isLocked = Number(user.status) === STATUS_LOCKED;

                                    const isAdmin = Number(user.role) === ROLE_ADMIN;

                                    return (
                                        <tr key={user.uuid}>
                                            <td className="admin-col-index">{rowOffset + index + 1}</td>

                                            <td>
                                                <div className="admin-identity">
                                                    <span
                                                        className={`admin-avatar-mini ${getAvatarToneClass(user.fullName)}`}
                                                        aria-hidden="true"
                                                    >
                                                        {getTwoLetterInitials(user.fullName)}
                                                    </span>
                                                    <div className="admin-identity-text">
                                                        <strong>{user.fullName}</strong>
                                                        <span className="admin-code">{user.email || '—'}</span>
                                                    </div>
                                                </div>
                                            </td>

                                            <td className="admin-mono">{user.phone || '—'}</td>

                                            <td>
                                                <span className={`admin-tag ${getRoleTagClass(user.role)}`}>
                                                    {ROLE_LABELS[Number(user.role)] || '—'}
                                                </span>
                                            </td>

                                            <td>
                                                <span
                                                    className={`admin-tag ${
                                                        isLocked ? 'admin-tag-danger' : 'admin-tag-success'
                                                    }`}
                                                >
                                                    {isLocked ? 'Ngừng hoạt động' : 'Hoạt động'}
                                                </span>
                                            </td>

                                            <td className="admin-muted admin-mono">{formatDate(user.createdAt)}</td>

                                            <td className="admin-col-actions">
                                                {!isAdmin && (
                                                    <div className="admin-row-actions">
                                                        <button
                                                            type="button"
                                                            className={`admin-icon-btn ${
                                                                isLocked ? 'admin-icon-btn-success' : 'admin-icon-btn-warning'
                                                            }`}
                                                            title={isLocked ? 'Mở khóa' : 'Khóa tài khoản'}
                                                            aria-label={`${isLocked ? 'Mở khóa' : 'Khóa'} ${user.fullName}`}
                                                            onClick={() => handleToggleStatus(user)}
                                                            disabled={togglingUuid === user.uuid}
                                                        >
                                                            {isLocked ? (
                                                                <Unlock size={15} strokeWidth={2} />
                                                            ) : (
                                                                <Lock size={15} strokeWidth={2} />
                                                            )}
                                                        </button>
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

                {pageInfo.totalElements > 0 && (
                    <div className="admin-card__footer">
                        <Pagination
                            page={pageInfo.page}
                            totalPages={pageInfo.totalPages}
                            totalElements={pageInfo.totalElements}
                            onChange={handlePageChange}
                            disabled={loading}
                        />
                    </div>
                )}
            </div>

            {form && (
                <div className="admin-modal-backdrop" onMouseDown={() => !saving && setForm(null)}>
                    <form
                        className="admin-modal admin-modal-wide"
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="staff-modal-title"
                        onMouseDown={(event) => event.stopPropagation()}
                        onSubmit={handleSave}
                    >
                        <div className="admin-modal__header">
                            <h2 id="staff-modal-title">
                                {form.accountType === 'doctor' ? 'Thêm tài khoản bác sĩ' : 'Thêm tài khoản lễ tân'}
                            </h2>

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
                                <span>Họ tên</span>

                                <input
                                    type="text"
                                    value={form.fullName}
                                    maxLength={150}
                                    autoFocus
                                    onChange={setField('fullName')}
                                />
                            </label>

                            <label className="admin-field">
                                <span>Số điện thoại</span>

                                <input
                                    type="tel"
                                    value={form.phone}
                                    maxLength={15}
                                    onChange={setField('phone')}
                                />
                            </label>

                            <label className="admin-field">
                                <span>Email</span>

                                <input
                                    type="email"
                                    value={form.email}
                                    maxLength={150}
                                    onChange={setField('email')}
                                />
                            </label>

                            <label className="admin-field">
                                <span>Mật khẩu</span>

                                <input
                                    type="password"
                                    value={form.password}
                                    maxLength={72}
                                    autoComplete="new-password"
                                    onChange={setField('password')}
                                />
                                <small>Từ 8 đến 72 ký tự.</small>
                            </label>

                            {form.accountType === 'doctor' ? (
                                <>
                                    <label className="admin-field">
                                        <span>Chuyên khoa</span>

                                        <select
                                            value={form.departmentId}
                                            onChange={setField('departmentId')}
                                            disabled={loadingDepartments}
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
                                        {departmentsError && <small>{departmentsError}</small>}
                                    </label>

                                    <label className="admin-field">
                                        <span>Số năm kinh nghiệm (không bắt buộc)</span>

                                        <input
                                            type="number"
                                            min={0}
                                            max={100}
                                            value={form.yearsExperience}
                                            onChange={setField('yearsExperience')}
                                        />
                                    </label>

                                    <label className="admin-field admin-field-full">
                                        <span>Giới thiệu (không bắt buộc)</span>

                                        <textarea
                                            rows={3}
                                            value={form.bio}
                                            maxLength={1000}
                                            onChange={setField('bio')}
                                        />
                                    </label>
                                </>
                            ) : (
                                <label className="admin-field admin-field-full">
                                    <span>Ngày sinh (không bắt buộc)</span>

                                    <input
                                        type="date"
                                        value={form.dateOfBirth}
                                        onChange={setField('dateOfBirth')}
                                    />
                                </label>
                            )}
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
                                {saving ? 'Đang lưu...' : 'Tạo tài khoản'}
                            </button>
                        </div>
                    </form>
                </div>
            )}

            <ConfirmDialog
                open={Boolean(confirmUser)}
                title={confirmWillLock ? 'Xác nhận khóa tài khoản' : 'Xác nhận mở khóa tài khoản'}
                message={
                    confirmUser
                        ? confirmWillLock
                            ? `Khóa tài khoản "${confirmUser.fullName}"? Người này sẽ không thể sử dụng hệ thống.`
                            : `Mở khóa tài khoản "${confirmUser.fullName}"?`
                        : ''
                }
                confirmText={confirmWillLock ? 'Khóa tài khoản' : 'Mở khóa'}
                cancelText="Hủy"
                onCancel={() => setConfirmUser(null)}
                onConfirm={confirmToggleStatus}
            />
        </section>
    );
}

export default AdminUsersPage;
