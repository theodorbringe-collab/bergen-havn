// Medspillere uten Claude: spillerne kobles direkte sammen (WebRTC). Den første i rommet er vert og sender alles båter videre.
// Gir samme grensesnitt som rommet i Claude: presence(p) og onPeers(cb, slutt). Alt som kommer inn, er uprøvd.
const PRE = 'bergenhavn1-', tall = v => typeof v === 'number' && Number.isFinite(v) ? v : null;
const vask = p => { const s = p && typeof p === 'object' ? p.s : null, o = { n: typeof p?.n === 'string' ? p.n.slice(0, 18) : '', s: null }; if (s && typeof s === 'object' && typeof s.b === 'string') { o.s = { b: s.b.slice(0, 16) }; for (const k of ['lo', 'la', 'p', 'u', 'v', 'r', 'h']) o.s[k] = tall(s[k]); } return o; };
const last = () => new Promise((ok, nei) => { if (window.Peer) return ok(); const s = document.createElement('script'); s.src = 'peerjs.min.js'; s.onload = ok; s.onerror = nei; document.head.append(s); });
export const kode = () => (new URLSearchParams(location.search).get('rom') || '').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 24) || 'apent';
export async function rom() {
  await last(); const ID = PRE + kode(), opt = window.PEER_OPT || {}; let peer = null, til = null, vert = false, cb = () => 0, min = vask(null), nr = 0, sendt = 0, t = 0; const K = new Map();
  const vis = l => cb({ peers: [{ peer: 'meg', kind: 'viewer', sameTab: true, presence: min }, ...l.slice(0, 40).map(q => ({ peer: 'p' + q.i, kind: 'viewer', sameTab: false, presence: vask(q) }))] });
  const send = (c, d) => { try { if (c.open && (c.dataChannel?.bufferedAmount || 0) < 60000) c.send(d); } catch { /* ble borte */ } };
  const alle = () => { const nå = performance.now(); if (nå - sendt < 100) return; sendt = nå; const L = [{ i: 0, ...min }, ...[...K.values()].filter(k => k.p).map(k => ({ i: k.i, ...k.p }))]; for (const [c, k] of K) { if (nå - k.t > 60000) { c.close(); K.delete(c); continue; } send(c, L.filter(q => q.i !== k.i)); } vis(L.slice(1)); };
  const igjen = ms => { clearTimeout(t); try { peer?.destroy(); } catch { /* alt lukket */ } peer = til = null; vert = false; K.clear(); vis([]); t = setTimeout(bliVert, ms + Math.random() * 1500); };
  function bliVert() {
    const p = peer = new window.Peer(ID, opt); p.on('open', () => { vert = true; vis([]); }); p.on('disconnected', () => { if (p === peer && !p.destroyed && vert) setTimeout(() => { if (p === peer && !p.destroyed) p.reconnect(); }, 3000); });
    p.on('connection', c => { if (K.size >= 24) { c.on('open', () => c.close()); return; } K.set(c, { i: ++nr, p: null, t: performance.now() }); c.on('data', d => { const k = K.get(c); if (k) { k.p = vask(d); k.t = performance.now(); alle(); } }); const ut = () => { K.delete(c); sendt = 0; alle(); }; c.on('close', ut); c.on('error', ut); });
    p.on('error', e => { if (p !== peer) return; if (e.type === 'unavailable-id') { p.destroy(); bliMed(); } else if (!vert || p.destroyed) igjen(8000); });
  }
  function bliMed() {
    const p = peer = new window.Peer(opt), av = ms => { if (p === peer) igjen(ms); }; clearTimeout(t); t = setTimeout(() => { if (!til?.open) av(500); }, 15000);
    p.on('open', () => { const c = til = p.connect(ID, { serialization: 'json', reliable: true }); c.on('open', () => { clearTimeout(t); send(c, min); }); c.on('data', d => { if (Array.isArray(d)) vis(d.filter(q => q && Number.isInteger(q.i))); }); c.on('close', () => av(300)); c.on('error', () => av(1500)); }); p.on('error', () => av(2500));
  }
  addEventListener('pagehide', () => peer?.destroy()); bliVert();
  return { onPeers(f) { cb = f; vis([]); }, async presence(q) { min = vask(q); if (vert) alle(); else if (til) send(til, min); } };
}
