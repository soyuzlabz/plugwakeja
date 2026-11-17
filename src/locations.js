// Launch locations: major Kenyan towns and their main estates.
// Each town: [name, county, lat, lng, [ [estate, lat, lng], ... ]]
// Coordinates are area centres (approximate), used only to centre maps.
export const TOWNS = [
  ["Nairobi", "Nairobi", -1.2864, 36.8172, [
    ["Kilimani", -1.2925, 36.7836], ["Kileleshwa", -1.2808, 36.7844], ["Lavington", -1.2797, 36.7686],
    ["Westlands", -1.2676, 36.8108], ["Parklands", -1.2610, 36.8240], ["Riverside", -1.2700, 36.7980],
    ["Upper Hill", -1.2980, 36.8150], ["Hurlingham", -1.2950, 36.7930], ["Kileleshwa", -1.2808, 36.7844],
    ["Karen", -1.3197, 36.7073], ["Langata", -1.3460, 36.7480], ["South B", -1.3100, 36.8370],
    ["South C", -1.3200, 36.8260], ["Madaraka", -1.3080, 36.8190], ["Nairobi West", -1.3070, 36.8230],
    ["Runda", -1.2180, 36.8070], ["Gigiri", -1.2340, 36.8030], ["Muthaiga", -1.2490, 36.8330],
    ["Spring Valley", -1.2500, 36.7920], ["Loresho", -1.2550, 36.7600], ["Kitisuru", -1.2370, 36.7720],
    ["Ngong Road", -1.3000, 36.7800], ["Kasarani", -1.2210, 36.8970], ["Roysambu", -1.2180, 36.8870],
    ["Zimmerman", -1.2120, 36.8970], ["Githurai", -1.2000, 36.9100], ["Kahawa West", -1.1850, 36.8850],
    ["Kahawa Sukari", -1.1950, 36.9330], ["Thome", -1.2140, 36.8650], ["Garden Estate", -1.2290, 36.8580],
    ["Ridgeways", -1.2200, 36.8400], ["Embakasi", -1.3200, 36.9000], ["Pipeline", -1.3150, 36.8950],
    ["Utawala", -1.2900, 36.9650], ["Donholm", -1.2950, 36.8850], ["Buruburu", -1.2860, 36.8750],
    ["Umoja", -1.2830, 36.8970], ["Fedha", -1.3130, 36.8910], ["Kayole", -1.2780, 36.9150],
    ["Eastleigh", -1.2750, 36.8480], ["Ngara", -1.2730, 36.8250], ["Kariobangi", -1.2550, 36.8800],
    ["Dagoretti", -1.2900, 36.7300], ["Kawangware", -1.2870, 36.7470], ["Kangemi", -1.2650, 36.7480],
    ["Kibera", -1.3130, 36.7880], ["Imara Daima", -1.3300, 36.8750], ["CBD", -1.2840, 36.8230],
  ]],
  ["Kiambu", "Kiambu", -1.1714, 36.8356, [
    ["Ruaka", -1.2050, 36.7850], ["Kiambu Road", -1.2000, 36.8350], ["Ruiru", -1.1460, 36.9600],
    ["Juja", -1.1020, 37.0140], ["Thindigua", -1.2010, 36.8230], ["Kikuyu", -1.2470, 36.6630],
    ["Limuru", -1.1130, 36.6420], ["Banana", -1.1700, 36.7600], ["Kahawa Wendani", -1.1830, 36.9250],
    ["Membley", -1.1590, 36.9330], ["Tatu City", -1.1520, 36.9050],
  ]],
  ["Thika", "Kiambu", -1.0333, 37.0693, [
    ["Makongeni", -1.0480, 37.0960], ["Section 9", -1.0430, 37.0800], ["Landless", -1.0300, 37.0520],
    ["Ngoingwa", -1.0200, 37.0820], ["Thika Town", -1.0333, 37.0693],
  ]],
  ["Machakos", "Machakos", -1.5177, 37.2634, [
    ["Syokimau", -1.3620, 36.9300], ["Mlolongo", -1.3900, 36.9400], ["Athi River", -1.4560, 36.9780],
    ["Kitengela", -1.4760, 36.9600], ["Machakos Town", -1.5177, 37.2634], ["Katani", -1.3800, 36.9560],
  ]],
  ["Kajiado", "Kajiado", -1.8524, 36.7820, [
    ["Ongata Rongai", -1.3960, 36.7600], ["Kiserian", -1.4250, 36.6900], ["Ngong", -1.3600, 36.6560],
    ["Isinya", -1.6700, 36.8300], ["Kajiado Town", -1.8524, 36.7820],
  ]],
  ["Mombasa", "Mombasa", -4.0435, 39.6682, [
    ["Nyali", -4.0350, 39.7000], ["Bamburi", -3.9970, 39.7240], ["Shanzu", -3.9580, 39.7400],
    ["Mtwapa", -3.9450, 39.7450], ["Kizingo", -4.0700, 39.6750], ["Tudor", -4.0480, 39.6830],
    ["Bombolulu", -4.0130, 39.6950], ["Kisauni", -4.0100, 39.7050], ["Likoni", -4.0900, 39.6600],
    ["Mtwapa Creek", -3.9400, 39.7550], ["Mombasa Island", -4.0550, 39.6650], ["Changamwe", -4.0270, 39.6200],
  ]],
  ["Kisumu", "Kisumu", -0.0917, 34.7680, [
    ["Milimani", -0.0990, 34.7560], ["Mamboleo", -0.0650, 34.7800], ["Riat", -0.0850, 34.7200],
    ["Nyalenda", -0.1100, 34.7700], ["Kondele", -0.0820, 34.7720], ["Tom Mboya", -0.0880, 34.7880],
    ["Lolwe", -0.0960, 34.7760], ["Kisumu CBD", -0.0917, 34.7680],
  ]],
  ["Nakuru", "Nakuru", -0.3031, 36.0800, [
    ["Milimani", -0.2870, 36.0650], ["Section 58", -0.2880, 36.0900], ["Lanet", -0.2970, 36.1400],
    ["Free Area", -0.3020, 36.1150], ["Shabab", -0.2920, 36.0960], ["Kiamunyi", -0.2500, 36.0400],
    ["London", -0.2800, 36.0500], ["Nakuru CBD", -0.3031, 36.0800],
  ]],
  ["Eldoret", "Uasin Gishu", 0.5143, 35.2698, [
    ["Elgon View", 0.5050, 35.2900], ["Kapsoya", 0.5350, 35.2950], ["Pioneer", 0.4950, 35.2700],
    ["Langas", 0.4850, 35.2650], ["West Indies", 0.5250, 35.2600], ["Eldoret CBD", 0.5143, 35.2698],
  ]],
  ["Naivasha", "Nakuru", -0.7167, 36.4333, [
    ["Naivasha Town", -0.7167, 36.4333], ["Lake View", -0.7350, 36.4100], ["Kabati", -0.7250, 36.4450],
  ]],
  ["Nyeri", "Nyeri", -0.4201, 36.9476, [
    ["Nyeri Town", -0.4201, 36.9476], ["Ruring'u", -0.4350, 36.9600], ["Skuta", -0.4100, 36.9350],
  ]],
  ["Meru", "Meru", 0.0463, 37.6559, [
    ["Meru Town", 0.0463, 37.6559], ["Makutano", 0.0550, 37.6600], ["Kinoru", 0.0400, 37.6400],
  ]],
  ["Nanyuki", "Laikipia", 0.0167, 37.0667, [
    ["Nanyuki Town", 0.0167, 37.0667], ["Likii", 0.0100, 37.0800],
  ]],
  ["Malindi", "Kilifi", -3.2192, 40.1169, [
    ["Malindi Town", -3.2192, 40.1169], ["Casuarina", -3.2400, 40.1300], ["Watamu", -3.3540, 40.0240],
  ]],
  ["Kilifi", "Kilifi", -3.6305, 39.8499, [
    ["Kilifi Town", -3.6305, 39.8499], ["Mnarani", -3.6400, 39.8400],
  ]],
  ["Diani", "Kwale", -4.3167, 39.5667, [
    ["Diani Beach", -4.3167, 39.5667], ["Ukunda", -4.2900, 39.5600],
  ]],
  ["Kakamega", "Kakamega", 0.2827, 34.7519, [
    ["Kakamega Town", 0.2827, 34.7519], ["Milimani", 0.2750, 34.7600],
  ]],
  ["Kisii", "Kisii", -0.6817, 34.7667, [
    ["Kisii Town", -0.6817, 34.7667], ["Jogoo", -0.6750, 34.7750],
  ]],
  ["Kericho", "Kericho", -0.3677, 35.2831, [
    ["Kericho Town", -0.3677, 35.2831],
  ]],
  ["Kitale", "Trans Nzoia", 1.0157, 35.0062, [
    ["Kitale Town", 1.0157, 35.0062], ["Milimani", 1.0250, 35.0000],
  ]],
  ["Embu", "Embu", -0.5310, 37.4500, [
    ["Embu Town", -0.5310, 37.4500], ["Majimbo", -0.5250, 37.4600],
  ]],
  ["Bungoma", "Bungoma", 0.5635, 34.5606, [["Bungoma Town", 0.5635, 34.5606]]],
  ["Nyahururu", "Laikipia", 0.0382, 36.3630, [["Nyahururu Town", 0.0382, 36.3630]]],
  ["Murang'a", "Murang'a", -0.7210, 37.1526, [["Murang'a Town", -0.7210, 37.1526]]],
  ["Garissa", "Garissa", -0.4532, 39.6461, [["Garissa Town", -0.4532, 39.6461]]],
  ["Voi", "Taita Taveta", -3.3961, 38.5561, [["Voi Town", -3.3961, 38.5561]]],
  ["Lamu", "Lamu", -2.2717, 40.9020, [["Lamu Island", -2.2717, 40.9020], ["Shela", -2.2930, 40.9100]]],
];

export const slugify = (s) => s.toLowerCase().replace(/'/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

// Flattened rows: {slug, name, town, town_slug, county, lat, lng, level}
export function locationRows() {
  const rows = [], seen = new Set();
  for (const [town, county, lat, lng, estates] of TOWNS) {
    const ts = slugify(town);
    rows.push({ slug: ts, name: town, town, town_slug: ts, county, lat, lng, level: "town" });
    seen.add(ts);
    for (const [name, a, b] of estates) {
      let s = slugify(name);
      if (s === ts) continue;
      if (seen.has(s)) s = `${s}-${ts}`;
      if (seen.has(s)) continue; // exact duplicate in list
      seen.add(s);
      rows.push({ slug: s, name, town, town_slug: ts, county, lat: a, lng: b, level: "estate" });
    }
  }
  return rows;
}
