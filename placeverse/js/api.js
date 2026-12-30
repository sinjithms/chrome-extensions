// Shared city scores. Talks to the Placeverse Worker (server/worker.js) once its address
// is set in config.js. Without it the game still works fully on the device, and the
// rankings screen says the city boards aren't live yet.
import { API_BASE } from './config.js';

export const online = () => !!API_BASE;

async function call(path, body) {
  if (!API_BASE) return null;
  try {
    const res = await fetch(API_BASE + path, body ? {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body),
    } : {});
    if (!res.ok) return null;
    return await res.json();
  } catch { return null; }
}

// Only these fields ever leave the device.
export const sendScore = (s, day, kind, points) =>
  call('/api/score', { pid: s.pid, nick: s.nick, home: s.home, live: s.live, day, kind, points });
export const getRankings = day => call('/api/rankings?day=' + encodeURIComponent(day));
export const getCity = (city, day) => call(`/api/city?id=${encodeURIComponent(city)}&day=${encodeURIComponent(day)}`);
export const registerChallenge = (id, pid) => call('/api/challenge', { id, pid });
export const creditChallenge = (id, pid) => call('/api/credit', { id, pid });
export const getCredits = pid => call('/api/credits?pid=' + encodeURIComponent(pid));
