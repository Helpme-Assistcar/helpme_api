// Validações simples reaproveitadas pelos controllers. Cada função devolve a
// mensagem de erro ou null quando o valor é válido.
const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const toNumber = (value) =>
  value === null || value === undefined || value === "" ? NaN : Number(value);

function uuid(value, label = "ID") {
  if (typeof value !== "string" || !UUID_REGEX.test(value)) {
    return `${label} inválido`;
  }
  return null;
}

function email(value) {
  if (typeof value !== "string" || !EMAIL_REGEX.test(value)) {
    return "E-mail inválido";
  }
  return null;
}

// Coordenadas viram número de verdade aqui: elas são usadas em SQL do PostGIS,
// então nunca podem chegar como texto livre.
function coordinates(latitude, longitude) {
  const lat = toNumber(latitude);
  const lng = toNumber(longitude);
  if (!Number.isFinite(lat) || lat < -90 || lat > 90) {
    return { error: "Latitude inválida" };
  }
  if (!Number.isFinite(lng) || lng < -180 || lng > 180) {
    return { error: "Longitude inválida" };
  }
  return { latitude: lat, longitude: lng };
}

function oneOf(value, options, label) {
  if (!options.includes(value)) return `${label} inválido`;
  return null;
}

module.exports = { uuid, email, coordinates, oneOf, toNumber };
