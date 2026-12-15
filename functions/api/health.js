const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
};

function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json", ...corsHeaders },
  });
}

export async function onRequestOptions() {
  return new Response(null, { status: 204, headers: corsHeaders });
}

export async function onRequestGet({ request, env }) {
  const token = (request.headers.get("Authorization") || "").replace("Bearer ", "").trim();
  if (!env.API_SECRET || token !== env.API_SECRET) {
    return jsonResponse({ error: "API Secret Key salah atau belum diset" }, 401);
  }

  try {
    await env.DB.prepare("SELECT 1").first();
    return jsonResponse({ ok: true, message: "Terhubung ke Cloudflare D1!" });
  } catch (err) {
    return jsonResponse({ error: `Gagal koneksi D1: ${err.message}` }, 500);
  }
}
