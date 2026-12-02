import { UserRound } from 'lucide-react';

import LocalImage from './LocalImage';

import './DoctorCard.css';

function DoctorCard({ doctor, showBio = false }) {
    const experience =
        doctor.yearsExperience != null ? `${doctor.yearsExperience} năm kinh nghiệm` : 'Đang cập nhật kinh nghiệm';

    return (
        <article className="doctor-card">
            <div className="doctor-card-avatar">
                <LocalImage
                    folder="doctors"
                    name={doctor.fullName}
                    alt={doctor.fullName || ''}
                    fallback={<UserRound size={46} strokeWidth={1.5} />}
                />
            </div>

            <span className="doctor-card-department">{doctor.departmentName || 'Bác sĩ'}</span>

            <h3 className="doctor-card-name">{doctor.fullName || 'Chưa cập nhật tên bác sĩ'}</h3>

            <p className="doctor-card-experience">{experience}</p>

            {showBio && <p className="doctor-card-bio">{doctor.bio || 'Thông tin giới thiệu đang được cập nhật.'}</p>}
        </article>
    );
}

export default DoctorCard;
