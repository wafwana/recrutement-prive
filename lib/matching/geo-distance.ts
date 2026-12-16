/**
 * Distance et temps de trajet déterministes entre villes connues.
 *
 * Aucune API externe, aucune donnée personnelle : un référentiel statique de
 * coordonnées de centres-villes (France, Suisse, Belgique, Luxembourg) permet
 * un calcul haversine reproductible. Le temps de trajet est une estimation
 * documentée, pas une mesure : distance routière approchée = distance à vol
 * d'oiseau × 1,3, vitesse moyenne selon la distance (45 km/h en zone dense
 * courte, 70 km/h jusqu'à 80 km, 90 km/h au-delà). Si l'une des villes est
 * inconnue du référentiel, le résultat est null et l'appelant doit l'expliquer
 * au lieu d'inventer une distance.
 */

export type CityPoint = { name: string; lat: number; lon: number };

const CITIES: Record<string, CityPoint> = {};
function city(name: string, lat: number, lon: number, aliases: string[] = []) {
  const point = { name, lat, lon };
  CITIES[normalizeCity(name)] = point;
  for (const alias of aliases) CITIES[normalizeCity(alias)] = point;
}

export function normalizeCity(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z]+/g, " ")
    .trim();
}

// France
city("Paris", 48.8566, 2.3522);
city("Lyon", 45.764, 4.8357);
city("Marseille", 43.2965, 5.3698);
city("Lille", 50.6292, 3.0573);
city("Nantes", 47.2184, -1.5536);
city("Bordeaux", 44.8378, -0.5792);
city("Toulouse", 43.6047, 1.4442);
city("Nice", 43.7102, 7.262);
city("Strasbourg", 48.5734, 7.7521);
city("Montpellier", 43.6108, 3.8767);
city("Rennes", 48.1173, -1.6778);
city("Grenoble", 45.1885, 5.7245);
city("Rouen", 49.4432, 1.0993);
city("Toulon", 43.1242, 5.928);
city("Dijon", 47.322, 5.0415);
city("Angers", 47.4784, -0.5632);
city("Reims", 49.2583, 4.0317);
city("Le Havre", 49.4944, 0.1079);
city("Saint-Étienne", 45.4397, 4.3872);
city("Clermont-Ferrand", 45.7772, 3.087);
city("Orléans", 47.9029, 1.9093);
city("Tours", 47.3941, 0.6848);
city("Amiens", 49.8941, 2.2958);
city("Metz", 49.1193, 6.1757);
city("Besançon", 47.2378, 6.0241);
city("Perpignan", 42.6887, 2.8948);
city("Brest", 48.3904, -4.4861);
city("Limoges", 45.8336, 1.2611);
city("Poitiers", 46.5802, 0.3402);
city("Caen", 49.1829, -0.3707);
city("Nancy", 48.6921, 6.1844);
city("Annecy", 45.8992, 6.1294);
city("Chambéry", 45.5646, 5.9178);
city("Évian-les-Bains", 46.401, 6.587, ["Evian"]);
city("Annemasse", 46.193, 6.237);
city("Mulhouse", 47.7508, 7.3359);
city("Colmar", 48.0794, 7.3585);
city("Valence", 44.9334, 4.8924);
city("Avignon", 43.9493, 4.8055);
city("Aix-en-Provence", 43.5297, 5.4474);
city("Cannes", 43.5528, 7.0174);
city("Antibes", 43.5808, 7.1239);
city("La Rochelle", 46.1603, -1.1511);
city("Pau", 43.2951, -0.3708);
city("Bayonne", 43.4929, -1.4748);
city("Chartres", 48.4439, 1.489);
city("Versailles", 48.8014, 2.1301);
city("Cergy", 49.0365, 2.076);
city("Roissy", 49.0049, 2.5371, ["Roissy-en-France", "Charles de Gaulle"]);
city("Lens", 50.4289, 2.8319);
city("Arras", 50.291, 2.7775);
city("Dunkerque", 51.0343, 2.3768);
city("Calais", 50.9513, 1.8587);
city("Boulogne-sur-Mer", 50.7252, 1.6144);
city("Valenciennes", 50.3571, 3.5235);
city("Douai", 50.3714, 3.0799);
city("Saint-Quentin", 49.8489, 3.2876);
city("Beauvais", 49.4295, 2.0807);
city("Compiègne", 49.4179, 2.8261);
city("Troyes", 48.2973, 4.0744);
city("Châlons-en-Champagne", 48.9567, 4.3631);
city("Charleville-Mézières", 49.7624, 4.7197);
city("Épinal", 48.1724, 6.4513);
city("Belfort", 47.6379, 6.8628);
city("Mâcon", 46.3069, 4.8287);
city("Chalon-sur-Saône", 46.7812, 4.8523);
city("Bourg-en-Bresse", 46.2052, 5.2255);
city("Roanne", 46.034, 4.0682);
city("Vichy", 46.1278, 3.4264);
city("Bourges", 47.081, 2.3988);
city("Châteauroux", 46.8114, 1.6912);
city("Blois", 47.5861, 1.3359);
city("Le Mans", 48.0061, 0.1996);
city("Laval", 48.0737, -0.7703);
city("Angoulême", 45.6484, 0.1562);
city("Niort", 46.3236, -0.4647);
city("Saint-Nazaire", 47.2735, -2.2138);
city("Lorient", 47.7483, -3.3663);
city("Vannes", 47.6582, -2.7603);
city("Quimper", 47.996, -4.098);
city("Saint-Brieuc", 48.5142, -2.7658);
city("Cherbourg", 49.6337, -1.6221, ["Cherbourg-en-Cotentin"]);
city("Alençon", 48.4323, 0.0916);
city("Évreux", 49.027, 1.1518);
city("Dieppe", 49.9227, 1.0777);
city("Ajaccio", 41.9192, 8.7386);
city("Bastia", 42.6973, 9.4509);
// Suisse
city("Genève", 46.2044, 6.1432, ["Geneva", "Genf"]);
city("Lausanne", 46.5197, 6.6323);
city("Berne", 46.948, 7.4474, ["Bern"]);
city("Zurich", 47.3769, 8.5417, ["Zürich"]);
city("Bâle", 47.5596, 7.5886, ["Basel"]);
city("Fribourg", 46.8065, 7.162, ["Freiburg"]);
city("Neuchâtel", 46.99, 6.9319);
city("Sion", 46.2331, 7.3606);
city("Lugano", 46.0037, 8.9511);
city("Lucerne", 47.0502, 8.3093, ["Luzern"]);
city("Saint-Gall", 47.4245, 9.3767, ["St Gallen", "Sankt Gallen"]);
city("Winterthour", 47.5001, 8.7241, ["Winterthur"]);
city("Bienne", 47.1368, 7.2468, ["Biel"]);
city("Montreux", 46.4312, 6.9107);
city("Yverdon-les-Bains", 46.7785, 6.6412, ["Yverdon"]);
city("Martigny", 46.1028, 7.0724);
city("Delémont", 47.3652, 7.3447);
city("La Chaux-de-Fonds", 47.0999, 6.8262);
// Belgique / Luxembourg
city("Bruxelles", 50.8503, 4.3517, ["Brussels", "Brussel"]);
city("Anvers", 51.2194, 4.4025, ["Antwerpen", "Antwerp"]);
city("Gand", 51.0543, 3.7174, ["Gent", "Ghent"]);
city("Liège", 50.6326, 5.5797, ["Luik"]);
city("Charleroi", 50.4114, 4.4446);
city("Namur", 50.4674, 4.872);
city("Louvain", 50.8798, 4.7005, ["Leuven"]);
city("Bruges", 51.2093, 3.2247, ["Brugge"]);
city("Mons", 50.4542, 3.9567);
city("Luxembourg", 49.6116, 6.1319, ["Luxembourg-Ville"]);

export function findCity(location: string | null | undefined): CityPoint | null {
  if (!location) return null;
  const normalized = normalizeCity(location);
  if (CITIES[normalized]) return CITIES[normalized];
  // "Lille, France", "Genève (Suisse)", "Lyon 3e" : chercher le nom de ville
  // connu le plus long présent comme suite de mots dans la localisation.
  let best: CityPoint | null = null;
  let bestLength = 0;
  for (const [key, point] of Object.entries(CITIES)) {
    if (key.length > bestLength && new RegExp(`(^| )${key.replace(/ /g, "\\s+")}($| )`).test(normalized)) {
      best = point;
      bestLength = key.length;
    }
  }
  return best;
}

export type TravelEstimate = {
  fromCity: string;
  toCity: string;
  straightLineKm: number;
  estimatedRoadKm: number;
  estimatedMinutes: number;
  method: string;
};

export function estimateTravel(
  fromLocation: string | null | undefined,
  toLocation: string | null | undefined,
): TravelEstimate | null {
  const from = findCity(fromLocation);
  const to = findCity(toLocation);
  if (!from || !to) return null;
  const earthKm = 6371;
  const dLat = ((to.lat - from.lat) * Math.PI) / 180;
  const dLon = ((to.lon - from.lon) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((from.lat * Math.PI) / 180) * Math.cos((to.lat * Math.PI) / 180) * Math.sin(dLon / 2) ** 2;
  const straightLineKm = Math.round(earthKm * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
  const estimatedRoadKm = Math.round(straightLineKm * 1.3);
  const speedKmh = estimatedRoadKm <= 25 ? 45 : estimatedRoadKm <= 80 ? 70 : 90;
  const estimatedMinutes = Math.max(5, Math.round((estimatedRoadKm / speedKmh) * 60));
  return {
    fromCity: from.name,
    toCity: to.name,
    straightLineKm,
    estimatedRoadKm,
    estimatedMinutes,
    method: "Estimation déterministe : distance entre centres-villes × 1,3, vitesse moyenne selon distance. À confirmer avec le trajet réel.",
  };
}
