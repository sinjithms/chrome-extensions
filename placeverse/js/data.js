// Placeverse game data. Everything here is shipped with the game; nothing is fetched.

export const CITIES = [
  { id: 'kochi', name: 'Kochi', country: 'India', region: 'Kerala', hello: 'Namaskaram', lang: 'Malayalam',
    nick: 'Queen of the Arabian Sea', landmark: 'Chinese fishing nets of Fort Kochi', food: 'Appam', foodNote: 'lacy rice pancakes, often with stew',
    sig: 'nets', sky: ['#ffd29a', '#7cc6c9'], ground: '#7fbf6a', accent: '#e8704a' },
  { id: 'bengaluru', name: 'Bengaluru', country: 'India', region: 'Karnataka', hello: 'Namaskara', lang: 'Kannada',
    nick: 'Garden City', landmark: 'Lalbagh glasshouse', food: 'Bisibelebath', foodNote: 'spiced rice and lentils',
    sig: 'glasshouse', sky: ['#ffe0b0', '#8fc3e8'], ground: '#76b866', accent: '#7b5cd6' },
  { id: 'mumbai', name: 'Mumbai', country: 'India', region: 'Maharashtra', hello: 'Namaskar', lang: 'Marathi',
    nick: 'City of Dreams', landmark: 'Gateway of India', food: 'Vadapav', foodNote: 'potato fritter in a bun',
    sig: 'arch', sky: ['#ffc98f', '#6fa9d8'], ground: '#86b86c', accent: '#e9a23b' },
  { id: 'chennai', name: 'Chennai', country: 'India', region: 'Tamil Nadu', hello: 'Vanakkam', lang: 'Tamil',
    nick: 'Gateway to South India', landmark: 'Marina Beach lighthouse', food: 'Idli', foodNote: 'steamed rice cakes',
    sig: 'lighthouse', sky: ['#ffd7a0', '#79c0e0'], ground: '#8cbf6e', accent: '#d9473f' },
  { id: 'delhi', name: 'Delhi', country: 'India', region: 'Delhi', hello: 'Namaste', lang: 'Hindi',
    nick: 'Heart of India', landmark: 'India Gate', food: 'Paratha', foodNote: 'layered flatbread',
    sig: 'gate', sky: ['#ffd6a8', '#9cb9e0'], ground: '#93b56a', accent: '#c9683a' },
  { id: 'hyderabad', name: 'Hyderabad', country: 'India', region: 'Telangana', hello: 'Namaskaram', lang: 'Telugu',
    nick: 'City of Pearls', landmark: 'Charminar', food: 'Biryani', foodNote: 'slow-cooked spiced rice',
    sig: 'minarets', sky: ['#ffcf9c', '#88b6dc'], ground: '#8fb86a', accent: '#d8a04a' },
  { id: 'kolkata', name: 'Kolkata', country: 'India', region: 'West Bengal', hello: 'Nomoshkar', lang: 'Bengali',
    nick: 'City of Joy', landmark: 'Howrah Bridge', food: 'Rosogolla', foodNote: 'soft sweets in syrup',
    sig: 'bridge', sky: ['#ffd1a6', '#8aaed6'], ground: '#82b468', accent: '#f2c230' },
  { id: 'jaipur', name: 'Jaipur', country: 'India', region: 'Rajasthan', hello: 'Khamma Ghani', lang: 'Rajasthani',
    nick: 'Pink City', landmark: 'Hawa Mahal', food: 'Dalbaati', foodNote: 'baked wheat balls with lentils',
    sig: 'palace', sky: ['#ffcfa8', '#a3c0e6'], ground: '#c9b37a', accent: '#e07a7a' },
  { id: 'dubai', name: 'Dubai', country: 'UAE', region: 'Dubai', hello: 'Marhaba', lang: 'Arabic',
    nick: 'City of Gold', landmark: 'Burj Khalifa', food: 'Luqaimat', foodNote: 'sweet dumplings with date syrup',
    sig: 'needle', sky: ['#ffd9a0', '#7fb4e6'], ground: '#e3c98f', accent: '#2f8fd8' },
  { id: 'abudhabi', name: 'Abu Dhabi', country: 'UAE', region: 'Abu Dhabi', hello: 'Ahlan', lang: 'Arabic',
    nick: 'Capital of the Emirates', landmark: 'Sheikh Zayed Grand Mosque', food: 'Machboos', foodNote: 'spiced rice with meat',
    sig: 'domes', sky: ['#ffe0b2', '#86bde8'], ground: '#e6cf98', accent: '#ffffff' },
  { id: 'london', name: 'London', country: 'UK', region: 'England', hello: 'Cheers', lang: 'English',
    nick: 'The Big Smoke', landmark: 'Elizabeth Tower and Big Ben', food: 'Scone', foodNote: 'with cream and jam',
    sig: 'clock', sky: ['#f3d9c0', '#9db3cc'], ground: '#7aa86a', accent: '#d23a33' },
  { id: 'newyork', name: 'New York', country: 'USA', region: 'New York', hello: 'Hey there', lang: 'English',
    nick: 'The Big Apple', landmark: 'Statue of Liberty', food: 'Bagel', foodNote: 'boiled then baked bread ring',
    sig: 'torch', sky: ['#ffd8b0', '#8db0d9'], ground: '#7db06c', accent: '#f4c430' },
  { id: 'toronto', name: 'Toronto', country: 'Canada', region: 'Ontario', hello: 'Hello', lang: 'English',
    nick: 'The 6ix', landmark: 'CN Tower', food: 'Peameal bacon', foodNote: 'cornmeal-rolled back bacon sandwich',
    sig: 'cntower', sky: ['#ffdcb8', '#8fb8e0'], ground: '#7bb26e', accent: '#d64545' },
  { id: 'singapore', name: 'Singapore', country: 'Singapore', region: 'Singapore', hello: 'Makan already?', lang: 'Singlish',
    nick: 'Lion City', landmark: 'Marina Bay', food: 'Laksa', foodNote: 'spicy coconut noodle soup',
    sig: 'trio', sky: ['#ffd5a8', '#7ec2e0'], ground: '#74bb6c', accent: '#e05656' },
  { id: 'sydney', name: 'Sydney', country: 'Australia', region: 'New South Wales', hello: "G'day", lang: 'Australian English',
    nick: 'Harbour City', landmark: 'Opera House sails', food: 'Lamington', foodNote: 'sponge cake in chocolate and coconut',
    sig: 'sails', sky: ['#ffdab0', '#78bfe8'], ground: '#80bb6c', accent: '#3aa0d8' },
];

export const cityById = id => CITIES.find(c => c.id === id) || CITIES[0];

// Preset nickname parts: no free text anywhere in the game.
export const NICK_A = ['Brave', 'Sunny', 'Swift', 'Lucky', 'Clever', 'Happy', 'Mighty', 'Gentle', 'Bright', 'Jolly', 'Calm', 'Bold', 'Zippy', 'Cosy', 'Merry', 'Noble'];
export const NICK_B = ['Mango', 'Tiger', 'Lotus', 'Falcon', 'Coconut', 'Comet', 'Pebble', 'Kite', 'Otter', 'Banyan', 'Dhow', 'Peacock', 'Maple', 'Koala', 'Lantern', 'Monsoon'];

// Home grows with points.
export const LEVELS = [
  { at: 0, name: 'Hut' },
  { at: 150, name: 'Cottage' },
  { at: 500, name: 'House' },
  { at: 1200, name: 'Villa' },
  { at: 2500, name: 'Tower' },
  { at: 5000, name: 'Landmark' },
];
export function levelFor(points) {
  let i = 0;
  for (let k = 0; k < LEVELS.length; k++) if (points >= LEVELS[k].at) i = k;
  const next = LEVELS[i + 1];
  return { index: i, name: LEVELS[i].name, next: next ? next.at : null, base: LEVELS[i].at };
}

// Weekly city build-offs: the shared landmark a city unlocks together.
export const BUILDOFFS = [
  { id: 'festival', name: 'Festival Ground', goal: 400 },
  { id: 'metro', name: 'Metro Line', goal: 450 },
  { id: 'stadium', name: 'Stadium', goal: 500 },
  { id: 'park', name: 'Lake Park', goal: 400 },
];

// Postcard numbering starts on launch day.
export const EPOCH = Date.UTC(2026, 11, 30);
export const PUZZLE_TYPES = ['word', 'quiz', 'slide'];

// Guess Where I Am scene templates (illustrated, never user photos).
export const SCENES = [
  { id: 'beach', name: 'Beach' },
  { id: 'market', name: 'Market' },
  { id: 'skyline', name: 'Skyline' },
  { id: 'old', name: 'Old town' },
  { id: 'park', name: 'Park' },
  { id: 'water', name: 'Waterfront' },
];
