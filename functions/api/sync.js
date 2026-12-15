const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
};

function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json", ...corsHeaders },
  });
}

function isAuthorized(request, env) {
  const token = (request.headers.get("Authorization") || "").replace("Bearer ", "").trim();
  return Boolean(env.API_SECRET && token === env.API_SECRET);
}

export async function onRequestOptions() {
  return new Response(null, { status: 204, headers: corsHeaders });
}

// GET /api/sync — Tarik seluruh data dari D1
export async function onRequestGet({ request, env }) {
  if (!isAuthorized(request, env)) {
    return jsonResponse({ error: "Unauthorized: API Secret Key salah" }, 401);
  }

  try {
    const row = await env.DB.prepare(
      "SELECT data_json, updated_at FROM app_storage WHERE key = 'main_state'"
    ).first();

    if (!row) {
      return jsonResponse({ empty: true, message: "Database masih kosong, silakan Push data dulu." });
    }

    const parsed = JSON.parse(row.data_json);
    return jsonResponse({ ...parsed, syncedAt: row.updated_at });
  } catch (err) {
    return jsonResponse({ error: err.message || "Gagal membaca D1" }, 500);
  }
}

// POST /api/sync — Simpan seluruh data ke D1
export async function onRequestPost({ request, env }) {
  if (!isAuthorized(request, env)) {
    return jsonResponse({ error: "Unauthorized: API Secret Key salah" }, 401);
  }

  try {
    const body = await request.json();
    const now = new Date().toISOString();

    await env.DB.prepare(
      `INSERT INTO app_storage (key, data_json, updated_at)
       VALUES ('main_state', ?, ?)
       ON CONFLICT(key) DO UPDATE SET
         data_json = excluded.data_json,
         updated_at = excluded.updated_at`
    ).bind(JSON.stringify(body), now).run();

    return jsonResponse({ ok: true, syncedAt: now });
  } catch (err) {
    return jsonResponse({ error: err.message || "Gagal menyimpan ke D1" }, 500);
  }
}
