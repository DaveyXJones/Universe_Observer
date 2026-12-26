// The small pictures on buttons travel together in one file, so the page needs a hundred fewer requests.
const at = {};
/** The address to show for a small picture, once they have arrived. */
export const pic = path => at[path] || path;
export const thumbs = fetch('data/thumbs.json').then(r => { if (!r.ok) throw new Error('thumbs'); return r.json(); }).then(({ at: all, b64 }) => {
  const buf = Uint8Array.from(atob(b64), c => c.charCodeAt(0));
  for (const path in all) { const [from, size] = all[path]; at[path] = URL.createObjectURL(new Blob([buf.subarray(from, from + size)], { type: 'image/webp' })); }
}).catch(() => {});
