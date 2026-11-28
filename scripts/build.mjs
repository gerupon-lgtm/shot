import {readFileSync, writeFileSync} from 'node:fs';

import {writeIcons} from './icons.mjs';
writeIcons();
const read = name => readFileSync(new URL('../src/' + name, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const modules = ['art', 'geometry', 'landscape', 'music', 'instruments', 'soundtrack', 'audio', 'campaign', 'logbook', 'expedition', 'flight', 'training', 'avionics', 'spectacle', 'models', 'render', 'attract', 'app'];
// Keep each module's private names local when building the offline HTML.
const bundle = modules.map(name => {
  const source = read(name + '.js');
  const names = Array.from(source.matchAll(/export (?:const|function|class) (\w+)/g), match => match[1]);
  const body = source
    .replace(/^import \{([^}]+)\} from '\.\/(\w+)\.js\?v=[^']+';$/gm, 'const {$1}=$2Module;')
    .replace(/^export /gm, '');
  return 'const ' + name + 'Module=(()=>{\n' + body + '\nreturn {' + names.join(',') + '};\n})();\n';
}).join('');
const html = read('index.html')
  .replaceAll('../manifest.webmanifest','./manifest.webmanifest').replaceAll('../icons/','./icons/').replace('data-worker="../sw.js"','data-worker="./sw.js"')
  .replace(/<link rel="stylesheet"[^>]+>/, () => '<style>' + read('style.css') + '</style>')
  .replace(/<script type="module"[^>]+><\/script>/, () => '<script>\n"use strict";\n' + bundle + '</script>');
writeFileSync(new URL('../index.html', import.meta.url), html);
