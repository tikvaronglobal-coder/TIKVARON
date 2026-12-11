export function validateAppointmentRequest(input, today = new Date().toISOString().slice(0, 10)) {
  const errors = [];
  if (!input.patientName?.trim()) errors.push("Enter the patient's name.");
  if (!input.phone?.trim()) errors.push("Enter a contact phone number.");
  else if (!/^\+?[0-9][0-9 ()-]{6,18}$/.test(input.phone.trim())) errors.push("Enter a valid phone number.");
  if (!input.service?.trim()) errors.push("Choose a service.");
  if (!input.preferredDate) errors.push("Choose a preferred date.");
  else if (!/^\d{4}-\d{2}-\d{2}$/.test(input.preferredDate)) errors.push("Choose a valid date.");
  else if (input.preferredDate < today) errors.push("Choose today or a future date.");
  if (!input.preferredTime) errors.push("Choose a preferred time.");
  if ((input.note ?? "").length > 500) errors.push("Keep the note under 500 characters.");
  return errors;
}
