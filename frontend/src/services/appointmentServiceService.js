import { apiGet, apiPost, apiDelete } from './api';

export function addServiceToAppointment({ appointmentUuid, serviceId, quantity }) {
    return apiPost('/appointment-services', {
        appointmentUuid,
        serviceId,
        quantity,
    });
}

export function getAppointmentServices(appointmentUuid) {
    return apiGet(`/appointment-services/appointment/${appointmentUuid}`);
}

export function removeServiceFromAppointment(appointmentUuid, serviceId) {
    return apiDelete(`/appointment-services/appointment/${appointmentUuid}/service/${serviceId}`);
}
