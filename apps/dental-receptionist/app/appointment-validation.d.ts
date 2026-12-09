export type AppointmentRequestInput = {
  patientName: string;
  phone: string;
  service: string;
  preferredDate: string;
  preferredTime: string;
  note: string;
};
export function validateAppointmentRequest(input: AppointmentRequestInput, today?: string): string[];
