/*
 * edge.js
 *
 * (c) EdgeJS
 *
 * For the full copyright and license information, please view the LICENSE
 * file that was distributed with this source code.
 */

import lodash from '@poppinss/utils/lodash'
import { htmlSafe } from '../template.js'
import { stringifyAttributes } from '../utils.js'

/**
 * Keys without "." or "[" are plain property names for lodash too (it
 * only parses paths containing those characters), so they can skip
 * lodash's path parsing.
 */
function isPlainKey(key: unknown): key is string {
  return (
    typeof key === 'string' &&
    !key.includes('.') &&
    !key.includes('[') &&
    key !== '__proto__' &&
    key !== 'constructor' &&
    key !== 'prototype'
  )
}

/**
 * Representation of component props with ability to serialize
 * them into HTML attributes
 */
export class ComponentProps {
  #values: Record<string, any>

  constructor(values: Record<string, any>) {
    this.#values = values
    Object.assign(this, values)
  }

  /**
   * Create a typed instance of Component props with properties
   */
  static create<T extends Record<string, any>>(values: T): ComponentProps & T {
    return new ComponentProps(values) as ComponentProps & T
  }

  /**
   * Reference to props raw values
   */
  all() {
    return this.#values
  }

  /**
   * Check if a key exists
   */
  has(key: string) {
    return lodash.has(this.#values, key)
  }

  /**
   * Get key value
   */
  get(key: string, defaultValue?: any) {
    return lodash.get(this.#values, key, defaultValue)
  }

  /**
   * Returns a new props bag with only the mentioned keys
   */
  only(keys: string[]) {
    if (
      this.#values !== null &&
      this.#values !== undefined &&
      Array.isArray(keys) &&
      keys.every(isPlainKey)
    ) {
      const picked: Record<string, any> = {}
      for (const key of keys) {
        if (key in this.#values) {
          picked[key] = this.#values[key]
        }
      }
      return new ComponentProps(picked)
    }
    return new ComponentProps(lodash.pick(this.#values, keys))
  }

  /**
   * Returns a new props bag with except the mentioned keys
   */
  except(keys: string[]) {
    if (
      this.#values !== null &&
      this.#values !== undefined &&
      Array.isArray(keys) &&
      keys.every(isPlainKey)
    ) {
      /**
       * Same result as lodash.omit for plain keys: a shallow copy of the
       * own and inherited enumerable keys and own symbols, minus the keys.
       */
      const omitted: Record<string | symbol, any> = {}
      for (const key in this.#values) {
        if (keys.includes(key)) {
          continue
        }
        if (key === '__proto__') {
          Object.defineProperty(omitted, key, {
            value: this.#values[key],
            enumerable: true,
            configurable: true,
            writable: true,
          })
        } else {
          omitted[key] = this.#values[key]
        }
      }
      let source: any = this.#values
      while (source) {
        for (const symbol of Object.getOwnPropertySymbols(source)) {
          if (Object.prototype.propertyIsEnumerable.call(source, symbol)) {
            omitted[symbol] = (this.#values as any)[symbol]
          }
        }
        source = Object.getPrototypeOf(source)
      }
      return new ComponentProps(omitted)
    }
    return new ComponentProps(lodash.omit(this.#values, keys))
  }

  /**
   * Merge defaults with the props
   *
   * - All other attributes will be overwritten when defined in props
   * - Classes will be merged together.
   */
  merge(values: Record<string, any>) {
    if (values.class && this.#values['class']) {
      const classesSet: Set<any> = new Set()
      ;(Array.isArray(values.class) ? values.class : [values]).forEach((item) => {
        classesSet.add(item)
      })
      ;(Array.isArray(this.#values['class'])
        ? this.#values['class']
        : [this.#values['class']]
      ).forEach((item) => {
        classesSet.add(item)
      })

      return new ComponentProps({ ...values, ...this.#values, class: Array.from(classesSet) })
    }

    return new ComponentProps({ ...values, ...this.#values })
  }

  /**
   * Merge defaults with the props, if the given condition is truthy
   */
  mergeIf(conditional: any, values: Record<string, any>) {
    if (conditional) {
      return this.merge(values)
    }
    return this
  }

  /**
   * Merge defaults with the props, if the given condition is falsy
   */
  mergeUnless(conditional: any, values: Record<string, any>) {
    if (!conditional) {
      return this.merge(values)
    }
    return this
  }

  /**
   * Converts props to HTML attributes
   */
  toAttrs() {
    return htmlSafe(stringifyAttributes(this.#values))
  }
}
