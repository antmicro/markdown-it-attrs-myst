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
module.exports = options => {
  const startsWithAttrs = new RegExp('^' + utils.attrsGroup(options));

  return ([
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
              content: (str) => startsWithAttrs.test(str)
            }
          ]
        }
      ],
      /**
     * @param {!number} j
     */
      transform: (tokens, i, j) => {
        const token = tokens[i].children[j];
        const group = token.content.match(startsWithAttrs)[0];
        utils.addAttrs(utils.getAttrs(group, 0, options), tokens[i].children[j - 1]);
        if (group.length === token.content.length) {
          tokens[i].children.splice(j, 1);
        } else {
          token.content = token.content.slice(group.length);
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
              content: (str) => startsWithAttrs.test(str)
            }
          ]
        }
      ],
      /**
     * @param {!number} j
     */
      transform: (tokens, i, j) => {
        const token = tokens[i].children[j];
        const group = token.content.match(startsWithAttrs)[0];
        const openingToken = utils.getMatchingOpeningToken(tokens[i].children, j - 1);
        utils.addAttrs(utils.getAttrs(group, 0, options), openingToken);
        token.content = token.content.slice(group.length);
      }
    }
  ]);
};
