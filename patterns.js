'use strict';
/**
 * If a pattern matches the token stream,
 * then run transform.
 *
 * Only attributes directly after an inline element are patterns;
 * block attributes, on the line before a block, are a block rule (see index.js).
 */

const utils = require('./utils.js');

/**
 * @param {import('.').Options} options
 * @returns {import('.').CurlyAttrsPattern[]}
 */
module.exports = options => ([
  {
    /**
     * bla `click()`{.c} ![](img.png){.d}
     *
     * differs from 'inline attributes' as it does
     * not have a closing tag (nesting: -1)
     */
    name: 'inline nesting 0',
    tests: [
      {
        shift: 0,
        type: 'inline',
        children: [
          {
            shift: -1,
            type: (str) => str === 'image' || str === 'code_inline'
          }, {
            shift: 0,
            type: 'text',
            content: utils.hasDelimiters('start', options)
          }
        ]
      }
    ],
    /**
     * @param {!number} j
     */
    transform: (tokens, i, j) => {
      const token = tokens[i].children[j];
      const endChar = token.content.indexOf(options.rightDelimiter);
      const attrToken = tokens[i].children[j - 1];
      const attrs = utils.getAttrs(token.content, 0, options);
      utils.addAttrs(attrs, attrToken);
      if (token.content.length === (endChar + options.rightDelimiter.length)) {
        tokens[i].children.splice(j, 1);
      } else {
        token.content = token.content.slice(endChar + options.rightDelimiter.length);
      }
    }
  }, {
    /**
     * *emphasis*{.with attrs=1}
     */
    name: 'inline attributes',
    tests: [
      {
        shift: 0,
        type: 'inline',
        children: [
          {
            shift: -1,
            nesting: -1  // closing inline tag, </em>{.a}
          }, {
            shift: 0,
            type: 'text',
            content: utils.hasDelimiters('start', options)
          }
        ]
      }
    ],
    /**
     * @param {!number} j
     */
    transform: (tokens, i, j) => {
      const token = tokens[i].children[j];
      const content = token.content;
      const attrs = utils.getAttrs(content, 0, options);
      const openingToken = utils.getMatchingOpeningToken(tokens[i].children, j - 1);
      utils.addAttrs(attrs, openingToken);
      token.content = content.slice(content.indexOf(options.rightDelimiter) + options.rightDelimiter.length);
    }
  }
]);
