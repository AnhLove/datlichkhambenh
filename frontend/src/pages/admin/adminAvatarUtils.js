const AVATAR_TONES = ['blue', 'emerald', 'violet', 'amber', 'cyan', 'rose'];

export function getTwoLetterInitials(name) {
    const parts = String(name || '')
        .trim()
        .split(/\s+/)
        .filter(Boolean);
    if (parts.length === 0) return '?';
    if (parts.length === 1) return parts[0].charAt(0).toUpperCase();
    return (parts[0].charAt(0) + parts[parts.length - 1].charAt(0)).toUpperCase();
}

export function getAvatarToneClass(name) {
    const str = String(name || '');
    let hash = 0;
    for (let i = 0; i < str.length; i += 1) {
        hash = (hash * 31 + str.charCodeAt(i)) >>> 0;
    }
    return `admin-avatar-tone--${AVATAR_TONES[hash % AVATAR_TONES.length]}`;
}
