/*
 * edge.js
 *
 * (c) EdgeJS
 *
 * For the full copyright and license information, please view the LICENSE
 * file that was distributed with this source code.
 */

import classNames from 'classnames'
import { EdgeError } from 'edge-error'
import type { TagToken } from 'edge-lexer/types'
import { find, html } from 'property-information'
import { type expressions as expressionsList, type Parser } from 'edge-parser'

type ExpressionList = readonly (keyof typeof expressionsList | 'ObjectPattern' | 'ArrayPattern')[]

/**
 * Function to register custom properties
 * with "property-information" package.
 */
function definePropertyInformation(property: string, value?: any) {
  html.normal[property] = property
  html.property[property] = {
    attribute: property,
    boolean: true,
    property: property,
    space: 'html',
    booleanish: false,
    commaOrSpaceSeparated: false,
    commaSeparated: false,
    spaceSeparated: false,
    number: false,
    overloadedBoolean: false,
    defined: false,
    mustUseProperty: false,
    ...value,
  }
}

definePropertyInformation('x-cloak')
definePropertyInformation('x-ignore')
definePropertyInformation('x-transition:enterstart', {
  attribute: 'x-transition:enter-start',
  property: 'x-transition:enterStart',
  boolean: false,
  spaceSeparated: true,
  commaOrSpaceSeparated: true,
})
definePropertyInformation('x-transition:enterend', {
  attribute: 'x-transition:enter-end',
  property: 'x-transition:enterEnd',
  boolean: false,
  spaceSeparated: true,
  commaOrSpaceSeparated: true,
})
definePropertyInformation('x-transition:leavestart', {
  attribute: 'x-transition:leave-start',
  property: 'x-transition:leaveStart',
  boolean: false,
  spaceSeparated: true,
  commaOrSpaceSeparated: true,
})
definePropertyInformation('x-transition:leaveend', {
  attribute: 'x-transition:leave-end',
  property: 'x-transition:leaveEnd',
  boolean: false,
  spaceSeparated: true,
  commaOrSpaceSeparated: true,
})

/**
 * Alpine namespaces we handle with special
 * rules when stringifying attributes
 */
const alpineNamespaces: Record<string, string> = {
  x: 'x-',
  xOn: 'x-on:',
  xBind: 'x-bind:',
  xTransition: 'x-transition:',
}

/**
 * Raise an `E_UNALLOWED_EXPRESSION` exception. Filename and expression is
 * required to point the error stack to the correct file
 */
export function unallowedExpression(
  message: string,
  filename: string,
  loc: { line: number; col: number }
) {
  throw new EdgeError(message, 'E_UNALLOWED_EXPRESSION', {
    line: loc.line,
    col: loc.col,
    filename: filename,
  })
}

/**
 * Validates the expression type to be part of the allowed
 * expressions only.
 *
 * The filename is required to report errors.
 *
 * ```js
 * isNotSubsetOf(expression, ['Literal', 'Identifier'], () => {})
 * ```
 */
export function isSubsetOf(
  expression: any,
  expressions: ExpressionList,
  errorCallback: () => void
) {
  if (!expressions.includes(expression.type)) {
    errorCallback()
  }
}

/**
 * Validates the expression type not to be part of the disallowed
 * expressions.
 *
 * The filename is required to report errors.
 *
 * ```js
 * isNotSubsetOf(expression, 'SequenceExpression', () => {})
 * ```
 */
export function isNotSubsetOf(
  expression: any,
  expressions: ExpressionList,
  errorCallback: () => void
) {
  if (expressions.includes(expression.type)) {
    errorCallback()
  }
}

/**
 * Parses the jsArg by generating and transforming its AST
 */
export function parseJsArg(parser: Parser, token: TagToken) {
  return parser.utils.transformAst(
    parser.utils.generateAST(token.properties.jsArg, token.loc, token.filename),
    token.filename,
    parser
  )
}

/**
 * Each loop. A soft replacement for `lodash.each` that we were using earlier
 */
export function each(collection: any, iteratee: (value: any, key: any) => void) {
  if (Array.isArray(collection)) {
    for (let [key, value] of collection.entries()) {
      iteratee(value, key)
    }
    return
  }

  if (typeof collection === 'string') {
    let index = 0
    for (let value of collection) {
      iteratee(value, index++)
    }
    return
  }

  if (collection && typeof collection === 'object') {
    for (let [key, value] of Object.entries(collection)) {
      iteratee(value, key)
    }
  }
}

/**
 * Async each loop. A soft replacement for `lodash.each` that we were
 * using earlier with support for async await
 */
export async function asyncEach(
  collection: any,
  iteratee: (value: any, key: any) => Promise<void>
) {
  if (Array.isArray(collection)) {
    for (let [key, value] of collection.entries()) {
      await iteratee(value, key)
    }
    return
  }

  if (typeof collection === 'string') {
    let index = 0
    for (let value of collection) {
      await iteratee(value, index++)
    }
    return
  }

  if (collection && typeof collection === 'object') {
    for (let [key, value] of Object.entries(collection)) {
      await iteratee(value, key)
    }
  }
}

/**
 * This class generates a valid object as a string, which is written to the template
 * output. The reason we need a string like object, since we don't want it's
 * properties to be evaluated during the object creation, instead it must
 * be evaluated when the compiled output is invoked.
 */
export class StringifiedObject {
  #obj: string = ''

  addSpread(key: string) {
    this.#obj += this.#obj.length ? `, ${key}` : `${key}`
  }

  /**
   * Add key/value pair to the object.
   *
   * ```js
   * stringifiedObject.add('username', `'virk'`)
   * ```
   */
  add(key: any, value: any, isComputed: boolean = false) {
    key = isComputed ? `[${key}]` : key
    this.#obj += this.#obj.length ? `, ${key}: ${value}` : `${key}: ${value}`
  }

  /**
   * Returns the object alike string back.
   *
   * ```js
   * stringifiedObject.flush()
   *
   * // returns
   * `{ username: 'virk' }`
   * ```
   */
  flush(): string {
    const obj = `{ ${this.#obj} }`
    this.#obj = ''
    return obj
  }
}

/**
 * Stringify an object to props to HTML attributes
 */
/**
 * Returns true when the name has only the characters that HTML
 * allows in an attribute name. Spaces, quotes, `>`, `/`, `=` and
 * control characters are not allowed.
 * https://html.spec.whatwg.org/multipage/syntax.html#attributes-2
 */
function isValidAttributeName(name: string): boolean {
  if (!name) {
    return false
  }
  for (const char of name) {
    const code = char.charCodeAt(0)
    if (code <= 0x20 || (code >= 0x7f && code <= 0x9f) || `"'>/=`.includes(char)) {
      return false
    }
  }
  return true
}

/**
 * Escapes an attribute value that is wrapped in double quotes
 */
function escapeAttributeValue(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/"/g, '&quot;')
}

/**
 * "find" builds a new info object for every data-*, aria-* and unknown
 * attribute it is asked about. Attribute names repeat on every render,
 * so the lookups are cached (bounded, names can come from data).
 */
const attributeInfoCache: Map<string, ReturnType<typeof find>> = new Map()
function findAttributeInfo(key: string) {
  let info = attributeInfoCache.get(key)
  if (info === undefined) {
    info = find(html, key)
    if (attributeInfoCache.size >= 2_000) {
      attributeInfoCache.clear()
    }
    attributeInfoCache.set(key, info)
  }
  return info
}

export function stringifyAttributes(props: any, namespace?: string): string {
  const attributes = Object.keys(props)
  if (attributes.length === 0) {
    return ''
  }

  return attributes
    .reduce<string[]>((result, key) => {
      let value = props[key]
      key = namespace ? `${namespace}${key}` : key

      /**
       * No value defined, remove attribute
       */
      if (!value) {
        return result
      }

      /**
       * Handle alpine properties separately
       */
      if (alpineNamespaces[key] && typeof value === 'object') {
        result = result.concat(stringifyAttributes(value, alpineNamespaces[key]))
        return result
      }

      const propInfo = findAttributeInfo(key)

      /**
       * Ignore unknown attributes
       */
      if (!propInfo) {
        return result
      }

      const attribute = propInfo.attribute

      /**
       * Ignore attribute names with characters that HTML does not
       * allow in a name. Such a name could add other attributes
       */
      if (!isValidAttributeName(attribute)) {
        return result
      }

      /**
       * Boolean properties
       */
      if (value === true) {
        result.push(attribute)
        return result
      }

      /**
       * Encoding rules for certain properties.
       *
       * - Class values can be objects with conditionals
       * - Arrays are concatenated into a string list
       * - Each value is html escaped, since the output is marked
       *   as safe and the template does not escape it again
       */
      if (key === 'class') {
        value = classNames(value)
      } else if (Array.isArray(value)) {
        value = value.join(propInfo.commaSeparated ? ',' : ' ')
      } else {
        value = String(value)
      }

      /**
       * Push attribute value string
       */
      result.push(`${attribute}="${escapeAttributeValue(value)}"`)
      return result
    }, [])
    .join(' ')
}

/**
 * Copy-pasted from
 * https://github.com/ai/nanoid/blob/main/nanoid.js
 */
const seed = 'useandom26T198340PX75pxJACKVERYMINDBUSHWOLF_GQZbfghjklqvwyzrict'
export let nanoid = (length = 15) => {
  let output = ''
  const random = crypto.getRandomValues(new Uint8Array(length))
  for (let n = 0; n < length; n++) {
    output += seed[63 & random[n]]
  }
  return output
}
