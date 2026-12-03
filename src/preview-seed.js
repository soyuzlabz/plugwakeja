// PREVIEW ONLY. Lets a tester load copies of the live site's public listings (title, price, description,
// photos) into an isolated branch-preview database, owned by a dummy preview account, so the app can be
// tested with real-looking data. The router only calls this on *-plugwakeja.househuntingkenya-help.workers.dev
// hosts; on plugwakeja.com it is never reached. It never touches the production database.
export async function previewSeed(c) {
  const { db } = c;
  if (c.req.method !== "POST") return Response.json({ error: "POST a listing" }, { status: 405 });
  const f = await c.req.formData();
  const L = JSON.parse(String(f.get("listing") || "{}"));
  let seller = await db.one("SELECT id FROM users WHERE email='preview-seller@plugwakeja.invalid'");
  if (!seller) seller = { id: (await db.run("INSERT INTO users (name,email,phone,role,pass,created,verified) VALUES ('Preview Seller','preview-seller@plugwakeja.invalid','254700000000','landlord','!',?,1)", Date.now())).id };
  if (await db.one("SELECT id FROM listings WHERE title=? AND user_id=?", L.title, seller.id)) return Response.json({ skipped: L.title });
  const loc = (await db.one("SELECT id FROM locations WHERE lower(name)=lower(?) LIMIT 1", L.loc || "")) || { id: 1 };
  const now = Date.now();
  const { id } = await db.run("INSERT INTO listings (user_id,deal,type,title,description,price,bedrooms,bathrooms,location_id,lister,amenities,status,created,updated,expires,viewing_fee) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
    seller.id, L.deal === "rent" ? "rent" : "sale", L.type || "apartments", String(L.title || "").slice(0, 90), String(L.description || ""), +L.price || 0, +L.beds || 0, +L.baths || 1,
    loc.id, L.lister || "owner", "[]", "live", now - (+L.age || 0), now, now + 30 * 86400000, +L.fee || null);
  let cover = null, n = 0;
  for (const p of f.getAll("photos")) {
    if (typeof p !== "object") continue;
    const pid = (await db.run("INSERT INTO photos (listing_id,ord,mime,hash,data) VALUES (?,?,?,?,?)", id, n++, "image/jpeg", "preview", await p.arrayBuffer())).id;
    cover = cover || pid;
  }
  await db.run("UPDATE listings SET cover=? WHERE id=?", cover, id);
  return Response.json({ added: L.title, photos: n });
}
