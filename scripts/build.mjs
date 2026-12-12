import {readFileSync, readdirSync, writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';

import {writeIcons} from './icons.mjs';
writeIcons();
const read = name => readFileSync(new URL('../src/' + name, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const modules = ['art', 'gates', 'geometry', 'catwalk', 'campaign', 'landscape', 'music', 'instruments', 'soundtrack', 'audio', 'logbook', 'expedition', 'flight', 'training', 'avionics', 'spectacle', 'mooncat', 'models', 'render', 'finale', 'attract', 'pwa', 'app'];
// Keep each module's private names local when building the offline HTML.
const bundle = modules.map(name => {
  const source = read(name + '.js');
  const names = Array.from(source.matchAll(/export (?:const|function|class) (\w+)/g), match => match[1]);
  const body = source
    .replace(/^import \{([^}]+)\} from '\.\/(\w+)\.js\?v=[^']+';$/gm, 'const {$1}=$2Module;')
    .replace(/^export /gm, '');
  return 'const ' + name + 'Module=(()=>{\n' + body + '\nreturn {' + names.join(',') + '};\n})();\n';
}).join('');
const version = read('flight.js').match(/export const VERSION = '(\d+\.\d+\.\d+)'/)[1];
const root = new URL('../', import.meta.url);
const audioFiles=readdirSync(new URL('soundtrack/',root)).filter(name=>name.endsWith('.mp3')).sort();
const embedSoundtrack=process.argv.includes('--embed-soundtrack');
const recorded=embedSoundtrack?Object.fromEntries(audioFiles.map(name=>[
  name.slice(0,-4),readFileSync(new URL('soundtrack/'+name,root)).toString('base64')
])):null;
const html = read('index.html')
  .replace(/\?v=\d+\.\d+\.\d+/g,'?v='+version)
  .replace(/>v\d+\.\d+\.\d+</g,'>v'+version+'<')
  .replaceAll('../manifest.webmanifest','./manifest.webmanifest').replaceAll('../icons/','./icons/').replace('data-worker="../sw.js"','data-worker="./sw.js"')
  .replace(/<link rel="stylesheet"[^>]+>/, () => '<style>' + read('style.css') + '</style>')
  .replace(/<script type="module"[^>]+><\/script>/, () =>
    (recorded?'<script id="recordedSoundtrack" type="application/json">'+JSON.stringify(recorded)+'</script>\n':'')
    + '<script>\n"use strict";\n' + bundle + '</script>');
writeFileSync(new URL('../index.html', import.meta.url), html);
// Older workers intercept the deck URL. This same-origin entry is served directly.
writeFileSync(new URL('../play.html', import.meta.url), html);

const manifestUrl = new URL('manifest.webmanifest',root);
const manifest = readFileSync(manifestUrl,'utf8').replace(/\?v=\d+\.\d+\.\d+/g,'?v='+version);
writeFileSync(manifestUrl,manifest);
const assetPaths = ['index.html','manifest.webmanifest','icons/flight-192.png','icons/flight-512.png',
  ...(embedSoundtrack?[]:audioFiles.map(name=>'soundtrack/'+name))];
const workerUrl = new URL('sw.js',root);
const worker = readFileSync(workerUrl,'utf8').replace(/^const BUILD='[^']+';/,"const BUILD='"+version+"';");
writeFileSync(workerUrl,worker);
const assets = Object.fromEntries(assetPaths.map(path=>[
  path,'sha256-'+createHash('sha256').update(readFileSync(new URL(path,root))).digest('base64')
]));
writeFileSync(new URL('release.json',root),JSON.stringify({version,assets},null,2)+'\n');
