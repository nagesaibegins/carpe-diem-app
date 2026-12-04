// Built-in word list for auto-assigning a category when you log an expense.
// The ledger checks YOUR past corrections first (it learns), then this list.
// Add words freely: lower case, one or more words per entry.
// Nothing here creates a category on the dashboard; a category only appears
// once you've actually spent in it.

window.VILLAGE = window.VILLAGE || {};

window.VILLAGE.ledgerWords = {
  "Groceries": [
    "groceries", "grocery", "supermarket", "mydin", "jaya grocer", "aeon", "giant", "lotus", "lotuss",
    "tesco", "99 speedmart", "speedmart", "village grocer", "econsave", "nsk", "pasar", "market",
    "rice", "beras", "eggs", "telur", "milk", "susu", "vegetables", "sayur", "fruit", "buah", "chicken", "ayam", "fish", "ikan"
  ],
  "Dining": [
    "lunch", "dinner", "breakfast", "brunch", "supper", "makan", "food", "meal", "mamak", "nasi", "roti",
    "kopi", "coffee", "starbucks", "zus", "tealive", "boba", "bubble tea", "mcd", "mcdonalds", "kfc",
    "pizza", "sushi", "restaurant", "cafe", "kopitiam", "foodpanda", "grabfood", "snack", "drinks", "teh"
  ],
  "Transport": [
    "grab", "taxi", "uber", "bus", "lrt", "mrt", "ktm", "train", "toll", "parking", "touch n go reload",
    "tng reload", "flight", "airasia", "ets", "car wash", "service car", "tyre", "tire"
  ],
  "Fuel": ["petrol", "fuel", "minyak", "petronas", "shell", "caltex", "bhp", "petron", "ron95", "ron97", "diesel", "gas station"],
  "Housing": ["rent", "sewa", "mortgage", "loan house", "house loan", "condo", "apartment", "maintenance fee", "landlord"],
  "Utilities": ["tnb", "electric", "electricity", "water", "air selangor", "syabas", "indah water", "unifi", "internet", "wifi", "maxis", "celcom", "digi", "umobile", "yes", "phone bill", "postpaid", "prepaid", "reload"],
  "Subscriptions": ["netflix", "spotify", "youtube premium", "disney", "icloud", "google one", "chatgpt", "claude", "subscription", "membership", "adobe", "astro", "prime"],
  "Gaming/Entertainment": ["game", "games", "gaming", "steam", "playstation", "psn", "xbox", "nintendo", "switch", "genshin", "topup", "top up", "valorant", "movie", "cinema", "tgv", "gsc", "concert", "karaoke", "bowling"],
  "Shopping": ["shopee", "lazada", "zalora", "uniqlo", "clothes", "shirt", "shoes", "kasut", "baju", "ikea", "mr diy", "daiso", "gadget", "amazon", "taobao"],
  "Health": ["clinic", "klinik", "doctor", "hospital", "pharmacy", "farmasi", "medicine", "ubat", "watsons", "guardian", "dentist", "vitamins", "gym", "physio"],
  "Gifts & Family": ["gift", "hadiah", "present", "birthday", "angpau", "ang pow", "duit raya", "parents", "mom", "dad", "family", "donation", "derma", "zakat"]
};

// Payment methods offered after you log (optional, one tap).
window.VILLAGE.ledgerPayments = ["Cash", "Card", "E-wallet", "Transfer"];
