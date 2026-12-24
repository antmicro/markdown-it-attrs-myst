/* eslint-env mocha, es6 */
'use strict';
const assert = require('assert');
const Md = require('markdown-it');
const container = require('markdown-it-container');
const implicitFigures = require('markdown-it-implicit-figures');
const katex = require('markdown-it-katex');
const multimdTable = require('markdown-it-multimd-table');
const attrs = require('./');
const utils = require('./utils.js');


describeTestsWithOptions({
  leftDelimiter: '{',
  rightDelimiter: '}'
}, '');

describeTestsWithOptions({
  leftDelimiter: '[',
  rightDelimiter: ']'
}, ' with [ ] delimiters');

describeTestsWithOptions({
  leftDelimiter: '[[',
  rightDelimiter: ']]'
}, ' with [[ ]] delimiters');

describe('markdown-it-attrs', () => {
  let md, src, expected;

  it('should not throw when getting only allowedAttributes option', () => {
    md = Md().use(attrs, { allowedAttributes: [/^(class|attr)$/] });
    src = '{.someclass #someid attr=allowed}\ntext';
    expected = '<p class="someclass" attr="allowed">text</p>\n';
    assert.equal(md.render(src), expected);
  });

  it('should not throw on tables without thead (headerless tables)', () => {
    md = Md().use(multimdTable, { headerless: true }).use(attrs);
    src = '| - | - |\n| a | b |\n| c | d |\n';
    let result;
    assert.doesNotThrow(() => { result = md.render(src); });
    expected = '<table>\n<tbody>\n<tr>\n<td>a</td>\n<td>b</td>\n</tr>\n<tr>\n<td>c</td>\n<td>d</td>\n</tr>\n</tbody>\n</table>\n';
    assert.equal(result, expected);
  });

  it('should apply attributes on headerless tables', () => {
    md = Md().use(multimdTable, { headerless: true }).use(attrs);
    src = '{a=b}\n| - | - |\n| a | b |\n| c | d |\n';
    expected = '<table a="b">\n<tbody>\n<tr>\n<td>a</td>\n<td>b</td>\n</tr>\n<tr>\n<td>c</td>\n<td>d</td>\n</tr>\n</tbody>\n</table>\n';
    assert.equal(md.render(src), expected);
  });

  it('should parse attribute values containing closing curly braces in quotes', () => {
    md = Md().use(attrs);
    src = '{.replace-me data-tex="e^{i}=-1"}\nthis is the markdown I\'m trying to parse';
    expected = '<p class="replace-me" data-tex="e^{i}=-1">this is the markdown I\'m trying to parse</p>\n';
    assert.equal(md.render(src), expected);
  });
});

describe('markdown-it-attrs fence renderer', () => {
  it('should add attributes to <pre> on fenced code blocks', () => {
    const md = Md().use(attrs);
    const src = '{data-file="index.js"}\n```js\nfoo();\n```';
    const res = md.render(src);
    assert.equal(res, '<pre data-file="index.js"><code class="language-js">foo();\n</code></pre>\n');
  });

  it('should keep language class on <code> with no attrs', () => {
    const md = Md().use(attrs);
    const src = '```js\nfoo();\n```';
    const res = md.render(src);
    assert.equal(res, '<pre><code class="language-js">foo();\n</code></pre>\n');
  });

  it('should not override an existing custom fence renderer', () => {
    const md = Md();
    const customFence = (tokens, idx) => {
      const token = tokens[idx];
      return '<pre class="custom"><code>' + md.utils.escapeHtml(token.content) + '</code></pre>\n';
    };
    md.renderer.rules.fence = customFence;
    md.use(attrs);

    const src = '{data-file="index.js"}\n```js\nfoo();\n```';
    const res = md.render(src);
    assert.equal(md.renderer.rules.fence, customFence);
    assert.equal(res, '<pre class="custom"><code>foo();\n</code></pre>\n');
  });

  it('should allow opting out of pre attrs renderer', () => {
    const md = Md().use(attrs, { fenceAttrsOnPre: false });
    const src = '{data-file="index.js"}\n```js\nfoo();\n```';
    const res = md.render(src);
    assert.equal(res, '<pre><code data-file="index.js" class="language-js">foo();\n</code></pre>\n');
  });
});

describe('markdown-it-attrs errorHandler', () => {
  // an allowedAttributes RegExp that throws an error on test/render
  class ThrowingRegExp extends RegExp {
    test () { throw new Error('transform failed'); }
  }
  const failingOptions = () => ({ allowedAttributes: [new ThrowingRegExp('.')] });
  const src = '**text**{.red}';

  it('should call errorHandler instead of logging when a transform throws', () => {
    let called = null;
    const md = Md().use(attrs, Object.assign(failingOptions(), {
      errorHandler: (error, patternName) => { called = { error, patternName }; }
    }));
    md.render(src);
    assert.ok(called, 'errorHandler should have been called');
    assert.ok(called.error instanceof Error);
    assert.equal(typeof called.patternName, 'string');
  });

  it('should propagate the error when errorHandler throws', () => {
    const md = Md().use(attrs, Object.assign(failingOptions(), {
      errorHandler: (error) => { throw error; }
    }));
    assert.throws(() => md.render(src), Error);
  });

  it('should not throw and fall back to console.error without errorHandler', () => {
    const md = Md().use(attrs, failingOptions());
    const original = console.error;
    const logged = [];
    console.error = (...args) => { logged.push(args.join(' ')); };
    try {
      assert.doesNotThrow(() => md.render(src));
    } finally {
      console.error = original;
    }
    assert.ok(logged.length > 0, 'should log to console.error');
    assert.ok(logged.some(msg => msg.includes('markdown-it-attrs')), 'should mention markdown-it-attrs');
  });
});

function describeTestsWithOptions(options, postText) {
  describe('markdown-it-attrs.utils' + postText, () => {
    it(replaceDelimiters('should parse {.class ..css-module #id key=val .class.with.dot}', options), () => {
      const src = '{.red ..mod #head key=val .class.with.dot}';
      const expected = [['class', 'red'], ['css-module', 'mod'], ['id', 'head'], ['key', 'val'], ['class', 'class.with.dot']];
      const res = utils.getAttrs(replaceDelimiters(src, options), 0, options);
      assert.deepEqual(res, expected);
    });

    it(replaceDelimiters('should omit values {.class ..css-module #id key=val .class.with.dot}', options), () => {
      const src = '{.good-class .keep-me .ignore-class .good.class.with.dot .ignore.class.with.dot ..good ..ignore #good #ignore-id key=key-to-ignore key=good-key}';
      const expected = [['class', 'good-class'], ['class', 'keep-me'], ['class', 'good.class.with.dot'], ['css-module', 'good'], ['id', 'good'], ['key', 'good-key']];
      const newOptions = Object.assign({}, options, { allowedAttributeValues: [/^good/, 'keep-me'] });
      const res = utils.getAttrs(replaceDelimiters(src, options), 0, newOptions);
      assert.deepEqual(res, expected);
    });

    it(replaceDelimiters('should parse attributes with = {attr=/id=1}', options), () => {
      const src = '{link=/some/page/in/app/id=1}';
      const expected = [['link', '/some/page/in/app/id=1']];
      const res = utils.getAttrs(replaceDelimiters(src, options), 0, options);
      assert.deepEqual(res, expected);
    });

    it(replaceDelimiters('should parse attributes whose are ignored the key chars(\\t,\\n,\\f,\\s,/,>,",\',=) eg: {gt>=true slash/=trace i\\td "q\\fnu e\'r\\ny"=}', options), () => {
      const src = '{gt>=true slash/=trace i\td "q\fu\ne\'r\ny"=}';
      const expected = [['gt', 'true'], ['slash', 'trace'], ['id', ''], ['query', '']];
      const res = utils.getAttrs(replaceDelimiters(src, options), 0, options);
      assert.deepEqual(res, expected);
    });

    it(replaceDelimiters('should throw an error while calling `hasDelimiters` with an invalid `where` param', options), () => {
      assert.throws(() => utils.hasDelimiters(0, options), { name: 'Error', message: /Should be "start", "end" or "only"/ });
      assert.throws(() => utils.hasDelimiters('', options), { name: 'Error', message: /Should be "start", "end" or "only"/ });
      assert.throws(() => utils.hasDelimiters(null, options), { name: 'Error', message: /Should be "start", "end" or "only"/ });
      assert.throws(() => utils.hasDelimiters(undefined, options), { name: 'Error', message: /Should be "start", "end" or "only"/ });
      assert.throws(() => utils.hasDelimiters('center', options)('has {#test} delimiters'), { name: 'Error', message: /expected 'start', 'end' or 'only'/ });
    });

    it('should escape html entities(&,<,>,") eg: <a href="?a&b">TOC</a>', () => {
      const src = '<a href="a&b">TOC</a>';
      const expected = '&lt;a href=&quot;a&amp;b&quot;&gt;TOC&lt;/a&gt;';
      const res = utils.escapeHtml(src);
      assert.deepEqual(res, expected);
    });

    it('should keep the origional input which is not contains(&,<,>,") char(s) eg: |a|b|', () => {
      const src = '|a|b|';
      const expected = '|a|b|';
      const res = utils.escapeHtml(src);
      assert.deepEqual(res, expected);
    });
  });

  describe('markdown-it-attrs' + postText, () => {
    let md, src, expected;
    beforeEach(() => {
      md = Md().use(attrs, options);
    });

    const render = (text) => md.render(replaceDelimiters(text, options));

    describe('block attributes, on the line before the block', () => {
      it(replaceDelimiters('should add attributes {with=attrs}', options), () => {
        assert.equal(render('{with=attrs}\nsome text'), '<p with="attrs">some text</p>\n');
      });

      it(replaceDelimiters('should add classes with {.class} dot notation', options), () => {
        assert.equal(render('{.green}\nsome text'), '<p class="green">some text</p>\n');
      });


      it(replaceDelimiters('should add identifiers with {#id} hashtag notation', options), () => {
        assert.equal(render('{#section2}\nsome text'), '<p id="section2">some text</p>\n');
      });

      it(replaceDelimiters('should support classes, identifiers and attributes in same {}', options), () => {
        assert.equal(render('{attr=lorem .class #id}\nsome text'), '<p attr="lorem" class="class" id="id">some text</p>\n');
      });

      it(replaceDelimiters('should support attributes inside " {attr="lorem ipsum"}', options), () => {
        assert.equal(render('{attr="lorem ipsum"}\nsome text'), '<p attr="lorem ipsum">some text</p>\n');
      });

      it(replaceDelimiters('should add classes in same class attribute {.c1 .c2} -> class="c1 c2"', options), () => {
        assert.equal(render('{.c1 .c2}\nsome text'), '<p class="c1 c2">some text</p>\n');
      });

      it(replaceDelimiters('should allow spaces inside { .red }', options), () => {
        assert.equal(render('{ .red }\ntext'), '<p class="red">text</p>\n');
      });

      it(replaceDelimiters('should stack lines, classes adding up and lower attributes winning', options), () => {
        assert.equal(render('{#a .x k=1}\n{#b .y k=2}\ntext'), '<p id="b" class="x y" k="2">text</p>\n');
      });

      it(replaceDelimiters('should apply across blank lines', options), () => {
        assert.equal(render('{.c}\n\ntext'), '<p class="c">text</p>\n');
      });

      it(replaceDelimiters('should work with typography enabled', options), () => {
        const res = md.set({ typographer: true }).render(replaceDelimiters('{key="val with spaces"}\ntext', options));
        assert.equal(res, '<p key="val with spaces">text</p>\n');
      });

      it(replaceDelimiters('should support headings', options), () => {
        assert.equal(render('{#intro .big}\n## Title'), '<h2 id="intro" class="big">Title</h2>\n');
      });

      it(replaceDelimiters('should support lists', options), () => {
        assert.equal(render('{.red}\n- item1\n- item2'), '<ul class="red">\n<li>item1</li>\n<li>item2</li>\n</ul>\n');
        assert.equal(render('{.blue}\n1. item'), '<ol class="blue">\n<li>item</li>\n</ol>\n');
      });

      it(replaceDelimiters('should support nested lists', options), () => {
        src = '{.blue}\n- item\n\n  {.red}\n  - nested\n';
        expected = '<ul class="blue">\n<li>\n<p>item</p>\n<ul class="red">\n<li>nested</li>\n</ul>\n</li>\n</ul>\n';
        assert.equal(render(src), expected);
      });

      it(replaceDelimiters('should support paragraphs in list items', options), () => {
        // In a tight list, markdown-it renders neither the paragraph nor its attributes
        assert.equal(render('- {.a}\n  item\n\n- other'), '<ul>\n<li>\n<p class="a">item</p>\n</li>\n<li>\n<p>other</p>\n</li>\n</ul>\n');
      });

      it(replaceDelimiters('should support code blocks', options), () => {
        assert.equal(render('{.c a=1 #ii}\n```\nfor i in range(10):\n```'), '<pre class="c" a="1" id="ii"><code>for i in range(10):\n</code></pre>\n');
      });

      it(replaceDelimiters('should support code blocks with language defined', options), () => {
        assert.equal(render('{.c a=1 #ii}\n```python\nfor i in range(10):\n```'), '<pre class="c" a="1" id="ii"><code class="language-python">for i in range(10):\n</code></pre>\n');
      });

      it(replaceDelimiters('should support blockquotes', options), () => {
        assert.equal(render('{.c}\n> quote'), '<blockquote class="c">\n<p>quote</p>\n</blockquote>\n');
      });

      it(replaceDelimiters('should support tables', options), () => {
        src = '{.c}\n| h1 | h2 |\n| -- | -- |\n| c1 | c1 |\n';
        expected = '<table class="c">\n<thead>\n<tr>\n<th>h1</th>\n<th>h2</th>\n</tr>\n</thead>\n<tbody>\n<tr>\n<td>c1</td>\n<td>c1</td>\n</tr>\n</tbody>\n</table>\n';
        assert.equal(render(src), expected);
      });

      it(replaceDelimiters('should support horizontal rules', options), () => {
        assert.equal(render('{#id .a .b}\n---'), '<hr id="id" class="a b">\n');
      });

      it(replaceDelimiters('should work with plugin markdown-it-container', options), () => {
        md = md.use(container, 'column');
        src = '{.column-container}\n:::column\n\n{.column-1}\ncolumn test1\n\n:::\n';
        expected = '<div class="column-container column">\n<p class="column-1">column test1</p>\n</div>\n';
        assert.equal(render(src), expected);
      });

      it('should restrict attributes by allowedAttributes (string)', () => {
        md = Md().use(attrs, Object.assign({ allowedAttributes: ['id', 'class'] }, options));
        assert.equal(render('{.someclass #someid attr=notAllowed}\ntext'), '<p class="someclass" id="someid">text</p>\n');
      });

      it('should restrict attributes by allowedAttributes (regex)', () => {
        md = Md().use(attrs, Object.assign({ allowedAttributes: [/^(class|attr)$/] }, options));
        assert.equal(render('{.someclass #someid attr=allowed}\ntext'), '<p class="someclass" attr="allowed">text</p>\n');
      });

      it(replaceDelimiters('should not interrupt a paragraph', options), () => {
        assert.equal(render('text\n{.c}\nmore'), replaceDelimiters('<p>text\n{.c}\nmore</p>\n', options));
      });

      it(replaceDelimiters('should not add attributes after the text, as in pandoc', options), () => {
        assert.equal(render('some text {.c}'), replaceDelimiters('<p>some text {.c}</p>\n', options));
        assert.equal(render('- item\n{.c}'), replaceDelimiters('<ul>\n<li>item\n{.c}</li>\n</ul>\n', options));
      });

      it(replaceDelimiters('should not read the info string of a fence, which MyST uses for directives', options), () => {
        assert.equal(render('```{note}\nbody\n```'), replaceDelimiters('<pre><code class="language-{note}">body\n</code></pre>\n', options));
      });

      it(replaceDelimiters('should drop attributes with no block after them', options), () => {
        assert.equal(render('text\n\n{.c}'), '<p>text</p>\n');
        assert.equal(render('- item\n\n  {.c}\n- next'), '<ul>\n<li>\n<p>item</p>\n</li>\n<li>\n<p>next</p>\n</li>\n</ul>\n');
      });

      it(replaceDelimiters('should leave an indented {.c} as a code block', options), () => {
        assert.equal(render('    {.c}\n\ntext'), replaceDelimiters('<pre><code>{.c}\n</code></pre>\n<p>text</p>\n', options));
      });

      it(replaceDelimiters('should only take one well-formed group alone on its line', options), () => {
        // As MyST reads them: no css-modules, dots in classes, ids starting with a digit, colons in keys or missing spaces
        for (const line of ['{{.red}}', '{.}', '{#}', '{name}', '{1}', '{.a} {.b}', '{.a} text', '{..mod}', '{.a.b}', '{#1x}', '{k:x=1}', '{.a#b}']) {
          assert.equal(render(line + '\ntext'), replaceDelimiters('<p>' + line + '\ntext</p>\n', options), line);
        }
      });
    });

    describe('inline attributes, directly after an element', () => {
      it(replaceDelimiters('should add classes to inline elements', options), () => {
        assert.equal(render('paragraph **bold**{.red} asdf'), '<p>paragraph <strong class="red">bold</strong> asdf</p>\n');
      });

      it(replaceDelimiters('should not add classes to inline elements with too many {{}}', options), () => {
        assert.equal(render('paragraph **bold**{{.red}} asdf'), replaceDelimiters('<p>paragraph <strong>bold</strong>{{.red}} asdf</p>\n', options));
      });

      it(replaceDelimiters('should work with nested inline elements', options), () => {
        assert.equal(render('- **bold *italics*{.blue}**{.green}'), '<ul>\n<li><strong class="green">bold <em class="blue">italics</em></strong></li>\n</ul>\n');
      });

      it(replaceDelimiters('should add class to inline code block', options), () => {
        assert.equal(render('bla `click()`{.c}'), '<p>bla <code class="c">click()</code></p>\n');
      });

      it(replaceDelimiters('should work with multiple inline code blocks in same paragraph', options), () => {
        assert.equal(render('bla `click()`{.c} blah `release()`{.cpp}'), '<p>bla <code class="c">click()</code> blah <code class="cpp">release()</code></p>\n');
      });

      it(replaceDelimiters('should support images', options), () => {
        assert.equal(render('![alt](img.png){.a}'), '<p><img src="img.png" alt="alt" class="a"></p>\n');
      });

      it(replaceDelimiters('should support links', options), () => {
        assert.equal(render('[text](https://example.com){.a target=_blank}'), '<p><a href="https://example.com" class="a" target="_blank">text</a></p>\n');
      });

      it(replaceDelimiters('should work with plugin implicit-figures', options), () => {
        md = md.use(implicitFigures);
        assert.equal(render('![alt](img.png){.a}'), '<figure><img src="img.png" alt="alt" class="a"></figure>\n');
      });

      it(replaceDelimiters('should support empty quoted attrs', options), () => {
        assert.equal(render('![](https://example.com/image.jpg){class="" height="100" width=""}'), '<p><img src="https://example.com/image.jpg" alt="" class="" height="100" width=""></p>\n');
      });

      it(replaceDelimiters('should not apply inside `code{.red}`', options), () => {
        assert.equal(render('paragraph `code{.red}`'), replaceDelimiters('<p>paragraph <code>code{.red}</code></p>\n', options));
      });

      it(replaceDelimiters('should not apply inside item lists with trailing non-text, eg *{.red}*', options), () => {
        assert.equal(render('- item with trailing *{.red}*'), replaceDelimiters('<ul>\n<li>item with trailing <em>{.red}</em></li>\n</ul>\n', options));
      });

      it(replaceDelimiters('should do nothing with empty classname {.} or id {#}', options), () => {
        assert.equal(render('**text**{.}'), replaceDelimiters('<p><strong>text</strong>{.}</p>\n', options));
        assert.equal(render('**text**{#}'), replaceDelimiters('<p><strong>text</strong>{#}</p>\n', options));
      });

      it(replaceDelimiters('should not crash on {#ids} in front of list items', options), () => {
        assert.equal(render('- {#ids} [link](./link)'), replaceDelimiters('<ul>\n<li>{#ids} <a href="./link">link</a></li>\n</ul>\n', options));
      });

      it(replaceDelimiters('should leave a role after an element alone, not taking bare keys', options), () => {
        assert.equal(render('`x`{cite}`ref`'), replaceDelimiters('<p><code>x</code>{cite}<code>ref</code></p>\n', options));
        assert.equal(render('**x**{name}'), replaceDelimiters('<p><strong>x</strong>{name}</p>\n', options));
      });

      it(replaceDelimiters('should end the attributes at their own closing delimiter, not one in quotes', options), () => {
        assert.equal(render('**x**{k="a}b"} rest'), replaceDelimiters('<p><strong k="a}b">x</strong> rest</p>\n', options));
        assert.equal(render('![](a.png){k="a}b"} rest'), replaceDelimiters('<p><img src="a.png" alt="" k="a}b"> rest</p>\n', options));
      });

      it('should not throw when using renderInline', () => {
        md = Md().use(attrs);
        assert.equal(md.renderInline('Some **text**{.text-danger}'), 'Some <strong class="text-danger">text</strong>');
      });
    });

    it(replaceDelimiters('should support empty inline tokens', options), () => {
      md.render(replaceDelimiters(' 1 | 2 \n --|-- \n a | ', options));  // should not crash / throw error
    });

    it(replaceDelimiters('should work with plugin katex', options), () => {
      md = md.use(katex);
      const mdWithOnlyKatex = Md().use(katex);
      src = '$\\sqrt{a}$';
      assert.equal(md.render(src), mdWithOnlyKatex.render(src));
    });
  });
}

function replaceDelimiters(text, options) {
  return text.replace(/{/g, options.leftDelimiter).replace(/}/g, options.rightDelimiter);
}
