/* Juegos que muestra la tienda.
 * - Con catálogo (catalogId): packs y precios reales de assets/catalog.json; la compra va a /api/create-order.
 * - Sin catálogo (quote): no tienen precio en el sistema; se cotizan por WhatsApp (no se crea orden en el servidor).
 * Este archivo solo tiene datos de presentación: nombre, logo, banner y los campos de ID que pide cada juego.
 */
const IMG = 'assets/img/juegos/';

/* Reglas de ID iguales a las del frontend anterior (script.js · VERIFY) */
export const ID_RULES = {
  mlbb: { id: [5, 12], server: [2, 6], needServer: true, idLabel: 'USER ID', serverLabel: 'SERVER / ZONE ID', idPh: 'Ej. 123456789', serverPh: 'Ej. 2001', hint: 'ID + Server (Zone ID). Ambos numéricos, como aparecen en el perfil del juego.' },
  freefire: { id: [5, 12], server: null, idLabel: 'ID DE JUGADOR', idPh: 'Ej. 123456789', hint: 'ID numérico (Player ID).' },
  cod: { id: [5, 20], server: null, idLabel: 'PLAYER UID', idPh: 'Ej. 1234567890', hint: 'UID numérico.' },
  bloodstrike: { id: [5, 20], server: null, idLabel: 'USER ID', idPh: 'Ej. 12345678', hint: 'ID numérico (User ID).' }
};

export const GAMES = [
  { id: 'mlbb', catalogId: 'mlbb', name: 'Mobile Legends', sub: 'Mobile · Bang Bang', badge: 'Mobile', icon: '💎', logo: IMG + 'mlbb.webp', sla: 'Entrega instantánea' },
  { id: 'freefire', catalogId: 'freefire', name: 'Free Fire', sub: 'Mobile · Diamantes', badge: 'Mobile', icon: '🔥', logo: IMG + 'freefire.webp', banner: 'assets/img/banners/freefire.webp', sla: 'Entrega en minutos' },
  { id: 'codm', catalogId: 'cod', name: 'COD Mobile', sub: 'Mobile · CP Oficial', badge: 'Mobile', icon: '🎖️', logo: IMG + 'codm.webp', sla: 'Entrega en minutos' },
  { id: 'bloodstrike', catalogId: 'bloodstrike', name: 'Blood Strike', sub: 'Mobile · Oro', badge: 'Mobile', icon: '🎯', logo: '', sla: 'Entrega en minutos' },
  { id: 'valorant', quote: true, name: 'Valorant', sub: 'PC · Riot VP', badge: 'PC', icon: '🎯', logo: IMG + 'valorant.webp', coin: 'Valorant Points', field: ['RIOT ID (Nombre#TAG)', 'Ej. Jugador#LAS'] },
  { id: 'lol', quote: true, name: 'League of Legends', sub: 'PC · Riot RP', badge: 'PC', icon: '🏆', logo: IMG + 'lol.webp', coin: 'Riot Points', field: ['RIOT ID (Nombre#TAG)', 'Ej. Jugador#LAS'] },
  { id: 'dota2', quote: true, name: 'Dota 2', sub: 'PC · Steam Wallet', badge: 'PC', icon: '🛡️', logo: IMG + 'dota2.webp', banner: 'assets/img/banners/dota2.webp', coin: 'Saldo Steam', field: ['STEAM ID / FRIEND CODE', 'Ej. 194827361'] },
  { id: 'cs2', quote: true, name: 'Counter-Strike 2', sub: 'PC · Steam Wallet', badge: 'PC', icon: '🔫', logo: IMG + 'cs2.webp', coin: 'Saldo Steam', field: ['STEAM ID64 / TRADE LINK', 'Ej. 76561198000000000'] },
  { id: 'hok', quote: true, name: 'Honor of Kings', sub: 'Mobile · Tokens', badge: 'Mobile', icon: '⚔️', logo: IMG + 'hok.webp', banner: 'assets/img/banners/hok.webp', coin: 'Tokens', field: ['PLAYER ID / UID', 'Ej. 987654321'] },
  { id: 'pubg', quote: true, name: 'PUBG Mobile', sub: 'Mobile · UC Oficial', badge: 'Mobile', icon: '🪖', logo: IMG + 'pubg.webp', banner: 'assets/img/banners/pubg.webp', coin: 'UC', field: ['CHARACTER ID', 'Ej. 5123456789'] },
  { id: 'wildrift', quote: true, name: 'Wild Rift', sub: 'Mobile · Wild Cores', badge: 'Mobile', icon: '✨', logo: IMG + 'wildrift.webp', coin: 'Wild Cores', field: ['RIOT ID (Nombre#TAG)', 'Ej. Jugador#LAS'] },
  { id: 'clashroyale', quote: true, name: 'Clash Royale', sub: 'Mobile', badge: 'Mobile', icon: '👑', logo: IMG + 'clashroyale.webp', coin: 'Gemas', field: ['ETIQUETA DE JUGADOR', '#ABC123'] },
  { id: 'clashofclans', quote: true, name: 'Clash of Clans', sub: 'Mobile', badge: 'Mobile', icon: '🏰', logo: IMG + 'clashofclans.webp', coin: 'Gemas', field: ['ETIQUETA DE JUGADOR', '#ABC123'] },
  { id: 'brawlstars', quote: true, name: 'Brawl Stars', sub: 'Mobile', badge: 'Mobile', icon: '⭐', logo: IMG + 'brawlstars.webp', coin: 'Gemas', field: ['ETIQUETA DE JUGADOR', '#ABC123'] },
  { id: 'roblox', quote: true, name: 'Roblox', sub: 'PC / Mobile', badge: 'PC', icon: '🧱', logo: IMG + 'roblox.webp', coin: 'Robux', field: ['USUARIO DE ROBLOX', 'Tu usuario'] },
  { id: 'rocketleague', quote: true, name: 'Rocket League', sub: 'PC', badge: 'PC', icon: '🚗', logo: IMG + 'rocketleague.webp', coin: 'Créditos', field: ['USUARIO DE EPIC', 'Tu usuario'] },
  { id: 'fortnite', quote: true, name: 'Fortnite', sub: 'PC / Consola', badge: 'PC', icon: '🪂', logo: IMG + 'fortnite.webp', coin: 'Pavos', field: ['USUARIO DE EPIC', 'Tu usuario'] },
  { id: 'genshin', quote: true, name: 'Genshin Impact', sub: 'Mobile / PC', badge: 'Mobile', icon: '🌟', logo: IMG + 'genshin.webp', coin: 'Cristales Génesis', field: ['UID Y SERVIDOR', 'Ej. 600000000 · América'] },
  { id: 'magicchess', quote: true, name: 'Magic Chess Go Go', sub: 'Mobile', badge: 'Mobile', icon: '♟️', logo: IMG + 'magicchess.webp', coin: 'Diamantes', field: ['USER ID Y SERVER ID', 'Ej. 12345678 (1234)'] },
  { id: 'stumble', quote: true, name: 'Stumble Guys', sub: 'Mobile', badge: 'Mobile', icon: '🏃', logo: IMG + 'stumble.webp', coin: 'Gemas', field: ['ID DE JUGADOR', 'Tu ID'] }
];

export const gameById = id => (id ? GAMES.find(g => g.id === id) || null : null);
export const gameByCatalogId = cid => (cid ? GAMES.find(g => g.catalogId === cid) || null : null);
