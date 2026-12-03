// PREVIEW ONLY. Fills an isolated branch-preview database with copies of the live site's public listings
// (title, price, description, photos), owned by a dummy preview account, so the app can be tested with
// real-looking data. The router only calls this on *-plugwakeja.househuntingkenya-help.workers.dev hosts;
// on plugwakeja.com it is never reached. It never reads or writes the production database.
const SRC = "https://plugwakeja.com";
const TYPES = { apartment: "apartments", bedsitter: "bedsitters", "single room": "single-rooms", studio: "studios", maisonette: "maisonettes", bungalow: "bungalows", townhouse: "townhouses", land: "land", "mansion / villa": "mansions", commercial: "commercial" };
const unesc = (s) => String(s || "").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'");

export async function previewSeed(c) {
  const { db } = c;
  const i = +c.url.searchParams.get("i") || 0;
  const sm = await (await fetch(SRC + "/sitemap.xml")).text();
  const urls = [...new Set(sm.match(/\/listing\/\d+[^<]*/g) || [])].sort();
  if (i >= urls.length) return Response.json({ done: true, total: urls.length, got: sm.length, start: sm.slice(0, 80) });
  let seller = await db.one("SELECT id FROM users WHERE email='preview-seller@plugwakeja.invalid'");
  if (!seller) seller = { id: (await db.run("INSERT INTO users (name,email,phone,role,pass,created,verified) VALUES ('Preview Seller','preview-seller@plugwakeja.invalid','254700000000','landlord','!',?,1)", Date.now())).id };
  const h = await (await fetch(SRC + urls[i])).text();
  const title = unesc(h.match(/<h1>(.*?)<\/h1>/)?.[1]);
  if (await db.one("SELECT id FROM listings WHERE title=? AND user_id=?", title, seller.id)) return Response.json({ skipped: title, next: i + 1 });
  const priceBox = h.match(/class="price big">(.*?)<\/div>/)?.[1] || "";
  const facts = Object.fromEntries([...h.matchAll(/<dt>(.*?)<\/dt><dd>(.*?)<\/dd>/g)].map((m) => [m[1], unesc(m[2])]));
  const locName = (facts.Location || "").split(",")[0].trim();
  const loc = await db.one("SELECT id FROM locations WHERE name=? LIMIT 1", locName) || { id: 1 };
  const lister = { Owner: "owner", "Registered agent": "agent", Caretaker: "caretaker", "Outgoing tenant": "tenant" }[facts["Listed by"]] || "owner";
  const fee = (facts.Viewing || "").match(/KES ([\d,]+) viewing fee/);
  const desc = unesc((h.match(/<div class="desc">([\s\S]*?)<\/div>/)?.[1] || "").replace(/<br>/g, "\n"));
  const photos = [...((h.match(/id="gallery">([\s\S]*?)<\/div>/)?.[1] || "").matchAll(/<img src="(\/photo\/\d+)"/g))].map((m) => m[1]);
  const now = Date.now();
  const { id } = await db.run("INSERT INTO listings (user_id,deal,type,title,description,price,bedrooms,bathrooms,location_id,lister,amenities,status,created,updated,expires,viewing_fee) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
    seller.id, priceBox.includes("/month") ? "rent" : "sale", TYPES[String(facts.Type || "").toLowerCase()] || "apartments", title, desc,
    parseInt(priceBox.replace(/<small>.*$/, "").replace(/\D/g, "")) || 0, parseInt(facts.Bedrooms) || 0, parseInt(facts.Bathrooms) || 1,
    loc.id, lister, "[]", "live", now - i * 3600000, now, now + 30 * 86400000, fee ? parseInt(fee[1].replace(/\D/g, "")) : null);
  let cover = null;
  for (const [n, p] of photos.entries()) {
    const r = await fetch(SRC + p);
    if (!r.ok) continue;
    const pid = (await db.run("INSERT INTO photos (listing_id,ord,mime,hash,data) VALUES (?,?,?,?,?)", id, n, "image/jpeg", "preview-" + p, await r.arrayBuffer())).id;
    cover = cover || pid;
  }
  await db.run("UPDATE listings SET cover=? WHERE id=?", cover, id);
  return Response.json({ added: title, photos: photos.length, next: i + 1 });
}
