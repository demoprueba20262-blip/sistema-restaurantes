function sendError(response, status, message) {
  response.setHeader("Cache-Control", "no-store");
  response.status(status).json({ error: message });
}

function isPublicKey(key) {
  if (key.indexOf("sb_publishable_") === 0) return true;

  var parts = key.split(".");
  if (parts.length !== 3) return false;

  try {
    var payload = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    var claims = JSON.parse(Buffer.from(payload, "base64").toString("utf8"));
    return claims.role === "anon";
  } catch (error) {
    return false;
  }
}

module.exports = function (request, response) {
  response.setHeader("Cache-Control", "no-store");
  response.setHeader("Content-Type", "application/json; charset=utf-8");

  var supabaseUrl = process.env.SUPABASE_URL;
  var supabaseKey = process.env.SUPABASE_ANON_KEY;
  if (!supabaseUrl || !supabaseKey) {
    return sendError(response, 503, "Configura SUPABASE_URL y SUPABASE_ANON_KEY en las variables de Vercel.");
  }

  var parsedUrl;
  try {
    parsedUrl = new URL(supabaseUrl);
  } catch (error) {
    return sendError(response, 500, "SUPABASE_URL no es una URL válida.");
  }
  if (parsedUrl.protocol !== "https:" || !parsedUrl.hostname || parsedUrl.username || parsedUrl.password) {
    return sendError(response, 500, "SUPABASE_URL debe ser una URL HTTPS válida.");
  }
  if (!isPublicKey(supabaseKey)) {
    return sendError(response, 500, "SUPABASE_ANON_KEY debe ser una clave publicable o anon. Nunca uses una clave secret o service_role.");
  }

  response.status(200).json({
    url: parsedUrl.origin,
    key: supabaseKey
  });
};
