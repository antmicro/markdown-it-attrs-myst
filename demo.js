const md = require('markdown-it')();
const markdownItAttrs = require('markdown-it-attrs-myst');

md.use(markdownItAttrs);

let src = '{.style-me}\n# header\n\n';
src += '{data-toggle=modal}\nparagraph';

md.render(src);
