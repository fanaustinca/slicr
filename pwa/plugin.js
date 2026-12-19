// The website as an installable app that plays offline (iPhone and iPad: Share > Add to Home Screen; Android and computers: Install).
// Only for the plain website: the portals and the Android app have their own ways.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
const here = path.dirname(new URL(import.meta.url).pathname);
const ICONS = ['icon-192.png', 'icon-512.png', 'maskable-512.png', 'apple-touch-icon.png'];
const MANIFEST = {
  name: 'SLICR', short_name: 'SLICR', description: 'Fill a layer of the glass cube and slice it clean off.',
  id: './', start_url: './', scope: './', display: 'standalone', orientation: 'any', background_color: '#071326', theme_color: '#071326', categories: ['games'],
  icons: [{ src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' }, { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' }, { src: 'icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }],
};
export default function pwa(on) {
  let out = 'dist';
  return {
    name: 'pwa',
    configResolved(c) { out = c.build.outDir; },
    transformIndexHtml: () => (on ? [
      ['link', { rel: 'manifest', href: './manifest.webmanifest' }], ['link', { rel: 'apple-touch-icon', href: './icons/apple-touch-icon.png' }],
      ['meta', { name: 'apple-mobile-web-app-capable', content: 'yes' }], ['meta', { name: 'mobile-web-app-capable', content: 'yes' }],
      ['meta', { name: 'apple-mobile-web-app-title', content: 'SLICR' }], ['meta', { name: 'apple-mobile-web-app-status-bar-style', content: 'black-translucent' }],
    ].map(([tag, attrs]) => ({ tag, attrs, injectTo: 'head' })) : []),
    closeBundle() {
      if (!on || !fs.existsSync(path.join(out, 'index.html'))) return;
      fs.mkdirSync(path.join(out, 'icons'), { recursive: true });
      for (const f of ICONS) fs.copyFileSync(path.join(here, f), path.join(out, 'icons', f));
      fs.writeFileSync(path.join(out, 'manifest.webmanifest'), JSON.stringify(MANIFEST, null, 1));
      const files = [], walk = (d) => { for (const e of fs.readdirSync(path.join(out, d), { withFileTypes: true })) { const p = d ? `${d}/${e.name}` : e.name; if (e.isDirectory()) walk(p); else if (p !== 'sw.js' && !p.endsWith('.map')) files.push(p); } };
      walk(''); files.sort();
      const hash = crypto.createHash('sha256'); for (const f of files) hash.update(f).update(fs.readFileSync(path.join(out, f)));
      const list = ['./', ...files.map((f) => './' + f)];
      fs.writeFileSync(path.join(out, 'sw.js'), fs.readFileSync(path.join(here, 'sw.js'), 'utf8').replace('__VERSION__', 'slicr-' + hash.digest('hex').slice(0, 12)).replace('__FILES__', JSON.stringify(list)));
    },
  };
}
