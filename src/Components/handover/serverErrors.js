// Split a DRF error body into per-field errors (for fields the form renders) and one alert message
// (detail, non_field_errors, and errors for fields the form does not render).
export function splitServerErrors(err, renderedFields, fallback) {
  const data = err?.data;
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    return { fields: {}, message: err?.message || fallback };
  }
  const { detail, non_field_errors: nonField, ...fields } = data;
  const messages = [];
  if (detail) messages.push([].concat(detail).join(' '));
  if (nonField) messages.push([].concat(nonField).join(' '));
  Object.entries(fields).forEach(([key, value]) => {
    if (!renderedFields.includes(key)) messages.push(`${key}: ${[].concat(value).join(' ')}`);
  });
  let message = messages.join(' ');
  if (!message && !Object.keys(fields).length) message = err.message || fallback;
  return { fields, message };
}

export const errorDetail = (err, fallback) => err?.data?.detail || err?.message || fallback;
