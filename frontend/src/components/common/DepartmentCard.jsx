import { ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';

import { getSpecialtyIconElement } from '../../utils/specialtyIcon';
import LocalImage from './LocalImage';

import './DepartmentCard.css';

function DepartmentCard({ department }) {
    return (
        <article className="department-card">
            <div className="department-card-media">
                <LocalImage
                    folder="departments"
                    name={department.name}
                    alt=""
                    fallback={getSpecialtyIconElement(department.name, {
                        size: 38,
                        strokeWidth: 1.5,
                    })}
                />
            </div>

            <div className="department-card-body">
                <div className="department-card-title">
                    <span className="department-card-icon" aria-hidden="true">
                        {getSpecialtyIconElement(department.name, {
                            size: 18,
                            strokeWidth: 1.8,
                        })}
                    </span>

                    <h3>{department.name}</h3>
                </div>

                <p>{department.description || 'Thông tin khám và tư vấn chuyên khoa.'}</p>

                <Link to={`/appointments?departmentId=${department.id}`} className="department-card-link">
                    Đặt lịch khám
                    <ArrowRight size={15} aria-hidden="true" />
                </Link>
            </div>
        </article>
    );
}

export default DepartmentCard;
