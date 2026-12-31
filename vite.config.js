import { gzipSync } from 'node:zlib';
// The figures are zipped here, because the server only zips text. figure.js unzips whatever arrives zipped, so the dev server can send them plain.
const figures = () => ({ name: 'zip-figures', apply: 'build', enforce: 'post',
  generateBundle(_, bundle) { for (const f of Object.values(bundle)) if (f.type === 'asset' && /\.(bin|glb)$/.test(f.fileName)) f.source = gzipSync(f.source, { level: 9 }); },
  // start fetching the climber you last used at once, not after the program has arrived
  transformIndexHtml: { order: 'post', handler(html, { bundle }) { const at = n => '/' + Object.keys(bundle).find(f => new RegExp(`/${n}-[^/]*\\.bin$`).test(f)); return [{ tag: 'script', injectTo: 'head-prepend', children: `{let w=0;try{w=localStorage.getItem('climb-lab.figure')==='woman'}catch{}const l=document.createElement('link');l.rel='preload';l.as='fetch';l.crossOrigin='anonymous';l.href=w?'${at('woman')}':'${at('climber')}';document.head.append(l)}` }]; } } });
export default { plugins: [figures()], build: { rollupOptions: { output: { manualChunks: id => id.includes('node_modules/three/build') ? 'three' : undefined } } } }; // three.js rarely changes, so an update to the page doesn't send it again
