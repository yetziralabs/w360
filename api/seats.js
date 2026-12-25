// Vercel serverless function: GET /api/seats -> { filled, total }
// Counts members of the W360 Circle community with the Circle Admin API v2.
// Needs CIRCLE_API_TOKEN (Circle: Settings > Developers > API tokens) set in Vercel's
// environment variables. Optional SEATS_EXCLUDE subtracts team/admin accounts from the count.
// The response is cached at Vercel's edge for 5 minutes so Circle is called rarely.

const TOTAL = 100;
const CIRCLE_URL = "https://app.circle.so/api/admin/v2/community_members?per_page=1";

module.exports = async (req, res) => {
  const token = process.env.CIRCLE_API_TOKEN;
  if (!token) {
    res.setHeader("Cache-Control", "no-store");
    res.status(503).json({ error: "not configured" });
    return;
  }

  try {
    const r = await fetch(CIRCLE_URL, {
      headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
    });
    if (!r.ok) throw new Error(`Circle responded ${r.status}`);

    const data = await r.json();
    const count = Number(data.count); // "count" is the total across all pages
    if (!Number.isFinite(count)) throw new Error("No count in Circle response");

    const exclude = parseInt(process.env.SEATS_EXCLUDE || "0", 10) || 0;
    const filled = Math.min(Math.max(count - exclude, 0), TOTAL);

    res.setHeader("Cache-Control", "s-maxage=300, stale-while-revalidate=600");
    res.status(200).json({ filled, total: TOTAL });
  } catch (err) {
    console.error("seats:", err.message); // visible in Vercel logs, never sent to visitors
    res.setHeader("Cache-Control", "no-store");
    res.status(502).json({ error: "unavailable" });
  }
};
