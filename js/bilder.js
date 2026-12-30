// Bilder verkleinern: großes Bild für die Rezeptansicht, kleines für die Übersicht
async function auf(quelle, kante, guete) {
  const f = Math.min(1, kante / Math.max(quelle.width, quelle.height)), c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(quelle.width * f)); c.height = Math.max(1, Math.round(quelle.height * f));
  const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.imageSmoothingQuality = 'high'; x.drawImage(quelle, 0, 0, c.width, c.height);
  const b = await new Promise(ok => c.toBlob(ok, 'image/jpeg', guete));
  if (!b) throw new Error('Das Bild lässt sich nicht verarbeiten.');
  return b;
}
export async function verkleinere(blob) {
  let q; try { q = await createImageBitmap(blob); } catch { throw new Error('Diese Datei ist kein lesbares Bild.'); }
  const fertig = blob.type === 'image/jpeg' && Math.max(q.width, q.height) <= 1280 && blob.size < 400000;
  const r = { gross: fertig ? blob : await auf(q, 1280, .82), klein: await auf(q, 600, .78) }; q.close(); return r;
}
