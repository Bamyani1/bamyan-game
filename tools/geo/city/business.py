"""One list of the businesses of a city's frame from OpenStreetMap (ODbL) and Overture places (CDLA-Permissive-2.0).

Usage: python3 tools/geo/city/business.py <data folder of the open pull> [--review <file>]
The data folder holds osm/places.geojson, osm/roads.osm and overture/overture_places.geojson (Kabul: the project folder kabul/data).
Reads kabul_business_fix.csv (decisions by hand, id = first 13 characters), kabul_business_add.csv (places neither source has, each with the page that
names it and where its spot comes from; dari only as the source writes it) and kabul_trades.json (areas); writes kabul_business.csv:
kind, the game trade that can draw it (draw, empty: needs a new front), size, board (the English name on it, empty: the trade word),
dari (the same for its Dari line, letter for letter from the source, empty if it has none; set "dari" in the fix file only takes one away),
"plain" in the fix file: this one board says only its trade, because a job with a robbery or a fight plays beside it,
show (name: a big place or a company of kabul_majors.json, its board carries its name; trade: a small shop, its board says only what it sells; see BIG),
name_local (all Arabic letters the source has), name_from, game x/z, lat/lon, nearest named road, area of kabul_trades.json, why a name was blanked, major (its id in kabul_majors.json).
A list with data of OpenStreetMap is itself under the ODbL."""
import collections, csv, difflib, json, math, re, sys
import xml.etree.ElementTree as ET
from pathlib import Path

LAT, LON = 34.54224, 69.10934  # the game's frame, as tools/geo/cities/kabul.json
MX, MZ = 111320 * math.cos(math.radians(LAT)), 110940


def game_xz(lon, lat):
    return (lon - LON) * MX - 2048.0, (LAT - lat) * MZ - 2048.0


# OpenStreetMap: key=value -> kind. A value of None means "not a business" (left out).
OSM = {
    "shop": {"bakery": "bakery", "supermarket": "supermarket", "convenience": "grocer", "general": "grocer", "greengrocer": "greens", "butcher": "butcher",
             "confectionery": "sweets", "pastry": "sweets", "beverages": "grocer", "honey": "driedfruit", "spices": "spice", "dairy": "grocer", "seafood": "butcher",
             "hairdresser": "barber", "tailor": "tailor", "clothes": "clothes", "fashion": "clothes", "fabric": "cloth", "shoes": "shoes", "jewelry": "jewel",
             "beauty": "beauty", "cosmetics": "cosmetics", "perfumery": "cosmetics", "stationery": "books", "books": "books", "photo": "photo", "copyshop": "print",
             "mobile_phone": "mobile", "computer": "computer", "electronics": "electronics", "appliance": "electronics", "hifi": "electronics",
             "car_parts": "carparts", "car": "cardealer", "car_repair": "garage", "motorcycle": "moto", "motorcycle_repair": "moto", "tyres": "tyres", "bicycle": "moto",
             "fuel": "gas", "gas": "gas", "furniture": "furniture", "carpet": "carpet", "doityourself": "hardware", "hardware": "hardware", "paint": "building",
             "kitchen": "household", "houseware": "household", "trade": "building", "dry_cleaning": "laundry", "laundry": "laundry", "florist": "florist",
             "garden_centre": "florist", "sports": "sports", "toys": "toys", "pet": "birds", "gift": "gifts", "art": "handicraft", "antiques": "handicraft",
             "craft": "handicraft", "travel_agency": "travel", "money_lender": "exchange", "mall": "mall", "department_store": "mall", "optician": "optician",
             "medical_supply": "pharmacy", "chemist": "cosmetics", "religion": "shop", "kiosk": "grocer", "frame": "shop", "yes": "shop"},
    "amenity": {"restaurant": "restaurant", "fast_food": "fastfood", "cafe": "cafe", "ice_cream": "sweets", "food_court": "fastfood", "pharmacy": "pharmacy",
                "clinic": "clinic", "doctors": "clinic", "dentist": "dentist", "hospital": "hospital", "veterinary": "clinic", "bank": "bank", "atm": "atm",
                "bureau_de_change": "exchange", "money_transfer": "exchange", "fuel": "fuel", "car_wash": "garage", "events_venue": "weddinghall",
                "school": "school", "college": "university", "university": "university", "language_school": "course", "music_school": "course",
                "driving_school": "course", "training": "course", "kindergarten": "school", "marketplace": "market", "cinema": "cinema", "studio": "photo"},
    "office": {"company": "office", "travel_agent": "travel", "estate_agent": "office", "telecommunication": "office", "communication": "office",
               "logistics": "office", "advertising_agency": "print", "educational_institution": "course", "insurance": "office", "lawyer": "office",
               "accountant": "office", "it": "office", "cooperative": "office", "yes": "office", "financial": "exchange", "newspaper": "office", "engineer": "office",
               "consulting": "office", "employment_agency": "office", "energy_supplier": "office"},
    "craft": {"metal_construction": "metalwork", "photographer": "photo", "electrician": "electronics", "carpenter": "carpenter", "tailor": "tailor",
              "plumber": "building", "shoemaker": "shoes", "blacksmith": "metalwork", "jeweller": "jewel", "bakery": "bakery", "printer": "print",
              "electronics_repair": "electronics", "upholsterer": "furniture", "stonemason": "building", "glaziery": "building", "painter": "building",
              "handicraft": "handicraft", "carpet_weaver": "carpet", "confectionery": "sweets", "key_cutter": "hardware", "optician": "optician"},
    "tourism": {"hotel": "hotel", "guest_house": "hotel", "hostel": "hotel", "apartment": None},
    "healthcare": {"laboratory": "lab", "clinic": "clinic", "doctor": "clinic", "dentist": "dentist", "pharmacy": "pharmacy", "hospital": "hospital",
                   "optometrist": "optician", "physiotherapist": "clinic", "centre": "clinic", "midwife": "clinic", "yes": "clinic"},
}
# Overture: fine category (taxonomy.primary), else the basic category -> kind; None = not a business.
OVT = {
    "afghani_restaurant": "restaurant", "restaurant": "restaurant", "italian_restaurant": "restaurant", "asian_restaurant": "restaurant", "turkish_restaurant": "restaurant",
    "lebanese_restaurant": "restaurant", "thai_restaurant": "restaurant", "steakhouse": "restaurant", "barbecue_restaurant": "restaurant", "chicken_restaurant": "restaurant",
    "bar_and_grill_restaurant": "restaurant", "casual_eatery": "restaurant", "fast_food_restaurant": "fastfood", "burger_restaurant": "fastfood", "pizza_restaurant": "fastfood",
    "cafe": "cafe", "coffee_shop": "cafe", "hookah_bar": "cafe", "smoothie_juice_bar": "sweets", "ice_cream_shop": "sweets", "candy_store": "sweets", "cupcake_shop": "sweets",
    "bakery": "bakery", "grocery_store": "grocer", "wholesale_grocer": "flour", "specialty_foods_store": "grocer", "food_and_beverage_store": "grocer", "food_and_drink": "restaurant",
    "warehouse_club_store": "supermarket", "caterer": "restaurant",
    "clothing_store": "clothes", "womens_clothing_store": "clothes", "mens_clothing_store": "clothes", "childrens_clothing_store": "clothes", "fashion_and_apparel_store": "clothes",
    "fashion_accessories_store": "clothes", "shoe_store": "shoes", "fabric_store": "cloth", "linen_store": "cloth", "jewelry_store": "jewel", "jewelry_and_watches_manufacturer": "jewel",
    "mobile_phone_store": "mobile", "electronics_store": "electronics", "appliance_repair_service": "electronics", "computer_store": "computer", "computer_hardware_company": "computer",
    "it_service_and_computer_repair": "computer", "video_game_store": "toys", "solar_installation": "solar",
    "carpet_store": "carpet", "furniture_store": "furniture", "furniture_assembly": "furniture", "interior_design": "furniture", "home_goods_store": "household",
    "restaurant_equipment_and_supply": "household", "hardware_store": "hardware", "building_supply_store": "building", "granite_supplier": "building",
    "glass_and_mirror_sales_service": "building", "plumbing": "building", "hvac_service": "building", "building_or_construction_service": "office", "metal_fabricator": "metalwork",
    "nursery_and_gardening_store": "florist", "flowers_and_gifts_store": "florist", "arts_crafts_and_hobby_store": "handicraft", "art_gallery": "handicraft",
    "bookstore": "books", "printing_service": "print", "sign_making": "print", "event_photography_service": "photo",
    "automotive_repair": "garage", "auto_customization": "garage", "oil_change_station": "garage", "auto_parts_store": "carparts", "auto_dealer": "cardealer", "auto_company": "cardealer",
    "motorcycle_manufacturer": "moto",
    "beauty_salon": "beauty", "personal_or_beauty_service": "beauty", "spa": "beauty", "beauty_supply_store": "cosmetics", "hair_supply_store": "cosmetics", "barber": "barber",
    "gym": "gym", "yoga_studio": "gym", "sporting_goods_store": "sports", "pet_store": "birds", "party_and_event_planning": "weddinghall", "wedding_planning": "weddinghall",
    "travel_service": "travel", "travel_company": "travel", "tour_operator": "travel", "airline": "travel", "passport_and_visa_service": "travel", "travel_and_transportation": "travel",
    "hotel": "hotel", "lodging": "hotel", "lodge": "hotel", "hostel": "hotel", "resort": "hotel",
    "bank": "bank", "bank_or_credit_union": "bank", "currency_exchange": "exchange", "financial_service": "exchange",
    "shopping": "shop", "shopping_mall": "mall", "flea_market": "market",
    "pharmacy": "pharmacy", "pharmaceutical_company": "office", "hospital": "hospital", "dental_clinic": "dentist", "general_dentistry": "dentist", "cosmetic_dentistry": "dentist",
    "laboratory_testing": "lab", "health_care": "clinic", "doctors_office": "clinic", "vision_or_eye_care_clinic": "optician", "naturopathic_medicine": "clinic",
    "outpatient_care_facility": "clinic", "physical_therapy": "clinic", "gastroenterology": "clinic", "internal_medicine": "clinic", "obstetrics_and_gynecology": "clinic",
    "surgery": "clinic", "allergy_and_immunology": "clinic", "medical_service_organization": "clinic", "veterinarian": "clinic", "counseling": "office",
    "blood_and_plasma_donation_center": "lab",
    "college_university": "university", "high_school": "school", "school": "school", "private_school": "school", "preschool": "school", "education": "course",
    "educational_service": "course", "language_school": "course", "computer_coaching": "course", "test_preparation": "course", "specialty_school": "course",
    "driving_school": "course", "educational_camp": "course",
    "professional_service": "office", "corporate_or_business_office": "office", "software_development": "office", "information_technology_company": "office",
    "telecommunications_company": "office", "internet_service_provider": "office", "advertising_agency": "print", "b2b_advertising_and_marketing_service": "print",
    "internet_marketing_service": "office", "marketing_agency": "office", "real_estate_service": "office", "real_estate_agent": "office", "insurance_agency": "office",
    "engineering_service": "office", "architectural_designer": "office", "attorney_or_law_firm": "office", "legal_service": "office", "notary_public": "office",
    "accountant": "office", "financial_advising": "office", "employment_agency": "office", "industrial_company": "office", "industrial_equipment_manufacturer": "office",
    "manufacturer": "office", "biotechnology_company": "office", "freight_and_cargo_service": "office", "shipping_center": "office", "storage_facility": "office",
    "energy_company": "office", "b2b_energy_and_utility_service": "office", "b2b_science_and_technology_service": "office", "b2b_water_treatment_service": "office",
    "elevator_service": "office", "land_surveying": "office", "geological_service": "office", "writing_service": "office", "agricultural_service": "office", "agriculture": "office",
    "commercial_industrial": "office", "housing_or_property_service": "office", "movie_theater": "cinema", "bowling_alley": "gym", "swimming_pool": "gym",
    # not businesses, or ruled out: government, military, diplomatic, groups, aid bodies, worship, sights, nature, broadcasters
    "government_office": None, "embassy": None, "military_site": None, "police_station": None, "courthouse": None, "post_office": None, "community_and_government": None,
    "political_organization": None, "non_governmental_association": None, "charity_organization": None, "social_or_community_service": None, "trusts": None,
    "private_investigation": None, "civic_organization": None, "community_center": None, "cultural_center": None, "educational_research_institute": None,
    "research_institute": None, "library": None, "historic_site": None, "history_museum": None, "park": None, "playground": None, "public_plaza": None, "skate_park": None,
    "stadium_arena": None, "cricket_ground": None, "zoo": None, "amusement_park": None, "water_park": None, "river": None, "mountain": None, "geographic_entities": None,
    "muslim_place_of_worship": None, "christian_place_of_worship": None, "airport": None, "campus_building": None, "electric_utility_provider": None,
    "retirement_home": None, "radio_station": None, "media_news_company": None, "broadcasting_media_production": None, "publisher": None, "music_venue": None,
    "arts_and_entertainment": None, "bar": "cafe",
}
# The game trade that already draws this kind's goods (src/world/town/layout.ts TRADES and rooms/plan.ts EXTRA); "" = a new front is needed.
DRAW = {k: k for k in "bakery grocer tailor mobile carpet butcher tea pharmacy hardware moto driedfruit greens cloth shoes barber books solar kebab stoves flour photo tyres hotel jewel spice pots plastic carpenter handicraft toys gas firewood".split()}
DRAW |= {"restaurant": "kebab", "fastfood": "kebab", "cafe": "tea", "supermarket": "grocer", "sweets": "bakery", "clothes": "cloth", "electronics": "mobile",
         "computer": "mobile", "print": "photo", "household": "pots", "building": "hardware", "metalwork": "hardware", "carparts": "moto", "garage": "moto"}
SIZE = {k: "building" for k in "hospital university school hotel weddinghall mall".split()} | {k: "market" for k in ["market"]} | \
       {k: "wide" for k in "supermarket restaurant bank furniture cardealer fuel gym clinic cinema".split()} | {"atm": "stall"}

# Names that may not stand on a board (names_rules.md: armed and political groups, flags, ethnic and sectarian words) -> the trade word only.
BOARD_BAN = [
    ("group", r"taliban|talib an|emirate|imarat|mujahid|jihad|daesh|isis|طالب(?!ی)|امارت|مجاهد|جهاد|داعش"),
    ("flag", r"\bflag\b|بیرق|پرچم"),
    ("martyr or slogan", r"martyr|sh?ahee?d\b|shuhada|shohada|jihad|resistance|jamhur|republic|democracy|شهید|شهدا|مقاومت|جمهوریت|دموکراسی"),
    ("ethnic or sectarian", r"hazara|pasht[ou]on|pushtun|\btajik|uzbek|turkmen|baloch|\bshia\b|sunni|jafari|hosseini+a|takya|هزاره|پشتون|پښتون|تاجیک|تاجک|ازبک|اوزبک|ترکمن|بلوچ|شیعه|جعفری|حسینیه|تکیه"),
    ("political or armed figure", r"massoud shah|ahmad ?shah mass?ou?d|mazari shaheed|shaheed mazari|marshal fahim|karzai|hekmatyar|dostum|sayyaf|burhanuddin rabbani|احمد ?شاه مسعود|مارشال|کرزی|حکمتیار|دوستم|(?<![\u0600-\u06ff])سیاف(?![\u0600-\u06ff])|برهان الدین ربانی|شهید مزاری"),
]
# Words that mean the record is not a business at all.
NOT_BUSINESS = r"ministry|directorate|government|parliament|municipality|embassy|consulate|united nations|(?-i:\bUN[A-Z]{2,}\b)|\bUSAID\b|\bNATO\b|police|military|\barmy\b|\bNGO\b|foundation|organi[sz]ation|association|\bsociety\b|\bparty\b|mosque|masjid|shrine|cemetery|وزارت|ریاست|شاروالی|سفارت|قونسل|پولیس|نظامی|وزارتی|بنیاد|موسسه خیریه|انجمن|حزب|مسجد|زیارت"
# Alcohol and gambling never appear.
# Foreign aid bodies and their hospitals that names_rules.md hides.
HIDDEN = r"french medical|institute for mothers|emergency hospital|امرجنسی|فرانسوی|world bank|red cross|american university|\bCURE\b|mine museum"
RULED_OUT = r"\bwine\b|\bbeer\b|liquor|casino|betting|lottery|brewery|vodka|whisk|شراب|قمار"
# Bamyani, 31 Dec 2026: "Real names only for big places". Always big, big if the name says so, and never.
BIG = {"hotel", "mall", "market", "bank", "atm", "hospital", "weddinghall", "university", "fuel"}
BIG_IF = {"exchange": r"market|sarai", "school": r"high school|lycee|public school", "restaurant": r"palace|continental", "fastfood": "$^", "cafe": "$^"}
SMALL = r"clinic|private"


def shows(r, known):
    """A place to eat is well known if both maps have it, if Overture is all but sure of it, or if the research of 31 Dec found it too ("known" in the fix file)."""
    if r.get("plain"):
        return "trade"
    if r["major"]:
        return "name"
    if r["kind"] in BIG:
        big = not re.search(SMALL, r["board"], re.I)
    else:
        big = bool(re.search(BIG_IF.get(r["kind"], "$^"), r["board"], re.I)) and not re.search(SMALL, r["board"], re.I)
        big |= r["kind"] in ("restaurant", "fastfood", "cafe") and (known or bool(r.get("both")) or (r["confidence"] or 0) >= .9)
    return "" if not r["board"] else "name" if big else "trade"


AR = re.compile(r"[\u0600-\u06ff\ufb50-\ufdff\ufe70-\ufeff]")
UPSTAIRS = re.compile(r"(first|second|third|fourth|fifth|[1-9](st|nd|rd|th)) floor|floor [1-9]|منزل (اول|دوم|سوم|دوهم|چهارم|پنجم)|طبقه|پوړ", re.I)


def norm(s):
    s = (s or "").lower().replace("ي", "ی").replace("ك", "ک").replace("\u200c", " ")
    return " ".join(re.sub(r"[^\w\s]", " ", s).split())


def latin(s):
    """the Latin-script part of a name, tidied"""
    out = AR.sub(" ", s or "")
    out = re.sub(r"[\U0001F000-\U0001FAFF\u2600-\u27bf\ufe0f\u200c-\u200f]", " ", out)
    out = re.sub(r"(\+?93|0)?\d{9,}", " ", out)
    out = re.sub(r"\s*[-|,./•~_:]\s*(?=[-|,./•~_:]|$)", " ", out)
    out = " ".join(re.sub(r"\(\s*\)", "", out).split()).strip(" -|,./•~_:&[]'\"")
    if out.count("(") != out.count(")"):
        out = " ".join(out.replace("(", " ").replace(")", " ").split())
    return out if len(re.sub(r"[^A-Za-z]", "", out)) >= 2 else ""


def arabic(s):
    out = " ".join(re.findall(r"[\u0600-\u06ff\ufb50-\ufdff\ufe70-\ufeff\u200c]+", s or "")).strip()
    return out


def sign(p):
    """the name in Dari or Pashto letters for the sign over the door, letter for letter as the source has it: its longest piece where English stands beside it; never cut"""
    for s in p:
        s = s or ""
        cut = r"[|/^]+" if not re.search("[A-Za-z]", s) else r"[^\u0600-\u06ff\u200c\s0-9.]+|\.{2,}"
        runs = [re.sub(r"^[0-9]+\s+", "", r).strip(" .،:؛ـ-") for r in re.split(cut, s) if AR.search(r)]
        if runs:
            r = " ".join(max(runs, key=len).split())
            return "" if len(r) > 60 or "صفحه رسمی" in r else r
    return ""


def same_name(a, b):
    a, b = norm(a), norm(b)
    if not a or not b:
        return False
    generic = {"hotel", "restaurant", "hospital", "school", "university", "institute", "clinic", "pharmacy", "kabul", "afghanistan", "afghan", "center", "centre",
               "medical", "private", "company", "ltd", "the", "and", "shop", "store", "market", "bakery", "travel", "tours", "bank", "of", "high", "shahr", "e", "naw"}
    A, B = set(a.split()) - generic, set(b.split()) - generic
    if not A or not B:
        return a == b
    return difflib.SequenceMatcher(None, " ".join(sorted(A)), " ".join(sorted(B))).ratio() >= .86 or (len(A & B) >= 2 and len(A & B) / min(len(A), len(B)) >= .99)


def short(s, limit=44):
    """cut a long name between words"""
    s = re.sub(r"\s*(\([A-Z]{2,6}\)|- ?[A-Z]{2,6})$", "", re.sub(r"\s*&\s*", " & ", s.strip()))
    return s if len(s) <= limit else s[:limit + 1].rsplit(" ", 1)[0].rstrip(" -&,/(")


def roads(path):
    """named roads as segments in game metres"""
    nodes, seg = {}, collections.defaultdict(list)
    for _, el in ET.iterparse(path):
        if el.tag == "node":
            nodes[el.get("id")] = game_xz(float(el.get("lon")), float(el.get("lat")))
        elif el.tag == "way":
            t = {c.get("k"): c.get("v") for c in el.findall("tag")}
            name = t.get("name:en") or t.get("name")
            if name and t.get("highway") not in (None, "footway", "steps", "path"):
                p = [nodes[c.get("ref")] for c in el.findall("nd") if c.get("ref") in nodes]
                for a, b in zip(p, p[1:]):
                    for i in range(int(min(a[0], b[0]) // 100) - 1, int(max(a[0], b[0]) // 100) + 2):
                        for k in range(int(min(a[1], b[1]) // 100) - 1, int(max(a[1], b[1]) // 100) + 2):
                            seg[i, k].append((a, b, name))
            el.clear()
    return seg


def nearest(seg, x, z, limit=45.0):
    best = (limit, "", None)
    for (ax, az), (bx, bz), name in seg.get((int(x // 100), int(z // 100)), []):
        dx, dz = bx - ax, bz - az
        t = max(0.0, min(1.0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz or 1)))
        d = math.hypot(ax + dx * t - x, az + dz * t - z)
        if d < best[0]:
            best = (d, name, d)
    return best[1], best[2]


def from_osm(path, drop):
    for f in json.loads(path.read_text())["features"]:
        p = f["properties"]
        if not p["in_frame"]:
            continue
        t = p["tags"]
        kind, known = None, False
        for key, table in OSM.items():
            v = t.get(key)
            if v is not None and v in table:
                kind, known = table[v], True
                break
        if not known:
            # an unlisted shop or craft is still a shop; anything else (parks, worship, government...) is not a business
            if t.get("shop") and t["shop"] not in ("vacant", "no"):
                kind = "shop"
            else:
                drop["osm: not a business"] += 1
                continue
        if kind is None or t.get("office") in ("government", "diplomatic", "ngo", "political_party") or t.get("military") or t.get("disused") == "yes":
            drop["osm: not a business"] += 1
            continue
        name = t.get("name") or t.get("name:en") or ""
        names = " | ".join(x for x in (t.get("name:en"), name) if x)
        lon, lat = f["geometry"]["coordinates"]
        yield dict(id=p["osm"], source="OSM", dari=[name] + [t.get(k) for k in ("name:fa", "name:prs", "name:ps", "name:en")], kind=kind, name=name, name_en=t.get("name:en") or "", names=names, lon=lon, lat=lat,
                   confidence="", updated=p["edited"], address=t.get("addr:full", ""), category=f"{p['key']}={p['kind']}", phones=[t.get("phone")] if t.get("phone") else [])


def from_overture(path, drop):
    feats = [f for f in json.loads(path.read_text())["features"] if f["properties"]["in_frame"]]
    piles = {(f["properties"]["x"], f["properties"]["z"]) for f in feats if f["properties"]["same_spot"] >= 20}
    for f in feats:
        p = f["properties"]
        if p["same_spot"] >= 5 or any(math.hypot(p["x"] - a, p["z"] - b) < 4 for a, b in piles):
            drop["overture: stacked on a fallback point"] += 1
            continue
        if p.get("confidence", 0) < .5:
            drop["overture: confidence under 0.5"] += 1
            continue
        if p.get("operating_status") in ("permanently_closed", "temporarily_closed"):
            drop["overture: closed"] += 1
            continue
        fine = (p.get("taxonomy") or {}).get("primary") or p.get("basic_category")
        basic = p.get("basic_category")
        kind = OVT[fine] if fine in OVT else OVT.get(basic, "?")
        if kind is None:
            drop["overture: not a business"] += 1
            continue
        lon, lat = f["geometry"]["coordinates"]
        name = p.get("name") or ""
        yield dict(id=p["id"], source="Overture", dari=[name], kind=kind or "?", name=name, name_en="", names=name, lon=lon, lat=lat, confidence=round(p["confidence"], 2),
                   updated=max((s.get("update_time") or "")[:10] for s in p["sources"] if s.get("property") == ""), address=((p.get("addresses") or [{}])[0].get("freeform") or ""),
                   category=fine or "", phones=p.get("phones") or [])


def main(data: Path, out: Path):
    drop = collections.Counter()
    rows = list(from_osm(data / "osm/places.geojson", drop))
    n_osm = len(rows)
    rows += list(from_overture(data / "overture/overture_places.geojson", drop))
    add = out.with_name(out.stem + "_add.csv")
    for a in csv.DictReader(add.open(encoding="utf-8")) if add.exists() else ():
        rows.append(dict(id=a["id"], source="page", dari=[a["dari"]], kind=a["kind"], name=a["board"], name_en=a["board"], names=a["board"], lon=float(a["lon"]), lat=float(a["lat"]),
                         confidence="", updated=a["seen"], address=a["floor"], category="", phones=[]))
    for r in rows:
        r["x"], r["z"] = game_xz(r["lon"], r["lat"])

    # hand decisions, keyed by the source's own id: column, value, why
    fixes = collections.defaultdict(dict)
    fix = out.with_name(out.stem + "_fix.csv")
    if fix.exists():
        for f in csv.DictReader(fix.open(encoding="utf-8")):
            fixes[f["id"]][f["set"]] = f["value"]

    file = out.with_name("kabul_majors.json")
    majors = json.loads(file.read_text(encoding="utf-8"))["majors"] if file.exists() else []
    kept = []
    for r in rows:
        f = fixes.get(r["id"][:13], {})
        if "drop" in f:
            drop["by hand: " + f["drop"]] += 1
            continue
        text = r["names"]
        if re.search(RULED_OUT, text, re.I):
            drop["alcohol or gambling"] += 1
            continue
        if re.search(NOT_BUSINESS, text, re.I) and "keep" not in f:
            drop["name of an office, aid body or place of worship"] += 1
            continue
        if re.search(HIDDEN, text, re.I):
            drop["foreign aid place (names rules)"] += 1
            continue
        r["kind"] = f.get("kind", r["kind"])
        board = latin(r["name_en"]) or latin(r["name"])
        local = arabic(r["name"])
        why = next((w for w, pat in BOARD_BAN if re.search(pat, norm(text) + " " + text.lower())), "")
        if "clear" in f:
            why = ""
        if "board" in f:
            board, why = f["board"], ""
        why = f.get("why", why)
        if why:
            board, local = "", ""
        big = None if "plain" in f else next((m for m in majors if re.fullmatch(m["match"], board, re.I)), None)
        r["major"], r["plain"] = big["id"] if big else "", "plain" in f
        if big and r["kind"] != "atm":
            board, r["kind"] = big["board"], big.get("kind", r["kind"])
        r["board"], r["local"], r["why"] = short(board), local, why
        dari = f["dari"] if "dari" in f else sign(r["dari"])
        r["dari"] = "" if why or ("board" in f and not f["board"]) or any(re.search(pat, norm(dari)) for _, pat in BOARD_BAN) or re.search(HIDDEN, dari) else dari
        if r["kind"] == "?":
            drop["kind unknown: name it in the fix file"] += 1
            print("kind unknown:", r["id"], r["names"])
            continue
        kept.append(r)

    # one business, one row: the OSM point or the page read by hand wins, then the surer Overture record
    kept.sort(key=lambda r: (r["source"] == "Overture", -(r["confidence"] or 1)))
    out_rows, cells, phones = [], collections.defaultdict(list), {}
    for r in kept:
        key = (int(r["x"] // 300), int(r["z"] // 300))
        near = [q for i in (-1, 0, 1) for k in (-1, 0, 1) for q in cells.get((key[0] + i, key[1] + k), [])]
        twin = None
        for q in near:
            d = math.hypot(r["x"] - q["x"], r["z"] - q["z"])
            if (d < 150 and (same_name(r["board"], q["board"]) or same_name(r["local"], q["local"]))) or \
               (d < 12 and r["source"] != q["source"] and r["kind"] == q["kind"] and (not r["board"] or not q["board"])):
                twin = q
                break
        if not twin:
            for ph in r["phones"]:
                q = phones.get(re.sub(r"\D", "", ph or "")[-9:])
                if q and q["kind"] == r["kind"] and math.hypot(r["x"] - q["x"], r["z"] - q["z"]) < 400:
                    twin = q
                    break
        if twin:
            drop["same business twice"] += 1
            twin["board"] = twin["board"] or ("" if twin["why"] else r["board"])
            twin["local"] = twin["local"] or ("" if twin["why"] else r["local"])
            twin["dari"] = twin["dari"] or ("" if twin["why"] else r["dari"])
            if twin["source"] != r["source"]:
                twin["both"] = True
            continue
        cells[key].append(r)
        for ph in r["phones"]:
            d = re.sub(r"\D", "", ph or "")[-9:]
            if len(d) == 9:
                phones.setdefault(d, r)
        out_rows.append(r)

    seg = roads(data / "osm/roads.osm")
    areas_file = out.with_name("kabul_trades.json")
    areas = json.loads(areas_file.read_text())["areas"] if areas_file.exists() else []
    for r in out_rows:
        r["street"], r["off"] = nearest(seg, r["x"], r["z"])
        r["area"] = next((a["id"] for a in areas if r["street"] in a.get("roads", []) and r["off"] < 30), "")
        best = 0 if r["area"] else 1e9
        for a in areas:
            for c in a.get("circles", []):
                ax, az = game_xz(c[1], c[0])
                d = math.hypot(r["x"] - ax, r["z"] - az)
                if d < c[2] and c[2] < best:
                    r["area"], best = a["id"], c[2]
        r["size"] = "upstairs" if UPSTAIRS.search(r["address"] + " " + r["name"]) and SIZE.get(r["kind"]) != "building" else SIZE.get(r["kind"], "shop")
        r["size"] = fixes.get(r["id"][:13], {}).get("size", r["size"])
        r["show"] = fixes.get(r["id"][:13], {}).get("show") or shows(r, "known" in fixes.get(r["id"][:13], {}))

    out_rows.sort(key=lambda r: (int((r["x"] + 2048) // 1024), int((r["z"] + 2048) // 1024), r["x"], r["z"]))
    cols = ["id", "source", "kind", "draw", "size", "show", "board", "dari", "name_local", "name_from", "x", "z", "lat", "lon", "street", "area", "confidence", "updated", "why", "major"]
    with out.open("w", encoding="utf-8", newline="") as fh:
        w = csv.writer(fh, lineterminator="\n")
        w.writerow(cols)
        for r in out_rows:
            w.writerow([r["id"][:13] if r["source"] == "Overture" else r["id"], "OSM+Overture" if r.get("both") else r["source"], r["kind"], DRAW.get(r["kind"], ""), r["size"], r["show"], r["board"], r["dari"], r["local"],
                        "" if not r["board"] else ("hand" if "board" in fixes.get(r["id"][:13], {}) else "source"),
                        round(r["x"], 1), round(r["z"], 1), round(r["lat"], 6), round(r["lon"], 6), r["street"], r["area"], r["confidence"], r["updated"], r["why"], r["major"]])
    print("OSM rows", n_osm, "all candidate rows", len(rows), "written", len(out_rows))
    print("left out:", dict(drop))
    print("kinds:", collections.Counter(r["kind"] for r in out_rows).most_common())
    print("boards:", collections.Counter(r["show"] or "no name known" for r in out_rows))
    print("no board name:", sum(not r["board"] for r in out_rows), "with Arabic-script only:", sum(not r["board"] and bool(r["local"]) for r in out_rows))
    if "--review" in sys.argv:
        with open(sys.argv[sys.argv.index("--review") + 1], "w", encoding="utf-8") as fh:
            for i, r in enumerate(out_rows):
                fh.write(f"{r['id'][:13]}|{r['source'][:2]}|{r['kind']}|{r['category']}|{r['name'][:90]}|{r['board'] if r['board'] != r['name'][:48] else ''}|{r['why']}\n")


if __name__ == "__main__":
    main(Path(sys.argv[1]), Path(__file__).resolve().parents[1] / "cities/kabul_business.csv")
