/*
 * edge.js
 *
 * (c) EdgeJS
 *
 * For the full copyright and license information, please view the LICENSE
 * file that was distributed with this source code.
 */

import { test } from '@japa/runner'
import lodash from '@poppinss/utils/lodash'
import { ComponentProps } from '../src/component/props.js'

test.group('ComponentProps', () => {
  test('get all props', ({ assert }) => {
    const props = ComponentProps.create({ title: 'Hello' })
    assert.deepEqual(props.all(), { title: 'Hello' })
  })

  test('get value for a given key', ({ assert }) => {
    const props = ComponentProps.create({ title: 'Hello' })
    assert.equal(props.get('title'), 'Hello')
    assert.equal(props.title, 'Hello')
  })

  test('cherry pick values from the props', ({ assert }) => {
    const props = ComponentProps.create({
      title: 'Hello',
      label: 'Hello world',
      actionText: 'Confirm',
    })

    assert.deepEqual(props.only(['label', 'actionText']).all(), {
      label: 'Hello world',
      actionText: 'Confirm',
    })
  })

  test('get values except for the defined keys from the props', ({ assert }) => {
    const props = ComponentProps.create({
      title: 'Hello',
      label: 'Hello world',
      actionText: 'Confirm',
    })

    assert.deepEqual(props.except(['label', 'actionText']).all(), {
      title: 'Hello',
    })
  })

  test('serialize props to html attributes', ({ assert }) => {
    const props = ComponentProps.create({
      class: ['foo', 'bar'],
      onclick: 'foo = bar',
    })
    assert.equal(props.toAttrs().value, 'class="foo bar" onclick="foo = bar"')
  })

  test('serialize by merging custom properties', ({ assert }) => {
    const props = ComponentProps.create({
      class: ['foo', 'bar'],
      onclick: 'foo = bar',
    })
    assert.equal(
      props.merge({ id: '1' }).toAttrs().value,
      'id="1" class="foo bar" onclick="foo = bar"'
    )
  })

  test('serialize specific keys to html attributes', ({ assert }) => {
    const props = ComponentProps.create({
      class: ['foo', 'bar'],
      onclick: 'foo = bar',
    })
    assert.equal(props.only(['class']).toAttrs().value, 'class="foo bar"')
  })

  test('serialize specific keys and merge custom properties', ({ assert }) => {
    const props = ComponentProps.create({
      class: ['foo', 'bar'],
      onclick: 'foo = bar',
    })
    assert.equal(props.only(['class']).merge({ id: '1' }).toAttrs().value, 'id="1" class="foo bar"')
  })

  test('serialize all except defined keys to html attributes', ({ assert }) => {
    const props = ComponentProps.create({
      class: ['foo', 'bar'],
      onclick: 'foo = bar',
    })

    assert.equal(props.except(['class']).toAttrs().value, 'onclick="foo = bar"')
  })

  test('serialize specific keys and merge custom properties', ({ assert }) => {
    const props = ComponentProps.create({
      class: ['foo', 'bar'],
      onclick: 'foo = bar',
    })

    assert.equal(
      props.except(['class']).merge({ id: '1' }).toAttrs().value,
      'id="1" onclick="foo = bar"'
    )
  })

  test('merge default and user supplied classes', ({ assert }) => {
    const props = ComponentProps.create({
      class: ['foo', 'bar'],
      onclick: 'foo = bar',
    })

    assert.equal(
      props
        .except(['onclick'])
        .merge({ class: ['foo', 'baz'] })
        .toAttrs().value,
      'class="foo baz bar"'
    )
  })

  test('merge default and user supplied classes as object', ({ assert }) => {
    const props = ComponentProps.create({
      class: [
        'foo',
        {
          'input-error': false,
          'input-disabled': true,
          'input-large': false,
          'input-medium': true,
          'input-rounded': true,
        },
      ],
      onclick: 'foo = bar',
    })

    assert.equal(
      props
        .except(['onclick'])
        .merge({ class: ['foo', 'input-error'] })
        .toAttrs().value,
      'class="foo input-error input-disabled input-medium input-rounded"'
    )
  })

  test('mergeUnless a conditional is true', ({ assert }) => {
    const props = ComponentProps.create({
      class: [
        'foo',
        {
          'input-error': false,
          'input-disabled': true,
          'input-large': false,
          'input-medium': true,
          'input-rounded': true,
        },
      ],
      ignoreExistingClasses: true,
      onclick: 'foo = bar',
    })

    assert.equal(
      props
        .except(['onclick', 'ignoreExistingClasses'])
        .mergeUnless(props.get('ignoreExistingClasses'), { class: ['foo', 'input-error'] })
        .toAttrs().value,
      'class="foo input-disabled input-medium input-rounded"'
    )
  })

  test('mergeIf a conditional is true', ({ assert }) => {
    const props = ComponentProps.create({
      class: [
        'foo',
        {
          'input-error': false,
          'input-disabled': true,
          'input-large': false,
          'input-medium': true,
          'input-rounded': true,
        },
      ],
      applyDefaults: true,
      onclick: 'foo = bar',
    })

    assert.equal(
      props
        .except(['onclick', 'applyDefaults'])
        .mergeIf(props.get('applyDefaults'), { class: ['foo', 'input-error'] })
        .toAttrs().value,
      'class="foo input-error input-disabled input-medium input-rounded"'
    )
  })
})

test.group('ComponentProps | escaping', () => {
  test('escape attribute values', ({ assert }) => {
    const input = '" onmouseover="alert(1)'
    const props = new ComponentProps({ title: input, class: [input], rel: [input] })

    assert.equal(
      props.toAttrs().value,
      'title="&quot; onmouseover=&quot;alert(1)" class="&quot; onmouseover=&quot;alert(1)" rel="&quot; onmouseover=&quot;alert(1)"'
    )
  })

  test('escape alpine attribute values', ({ assert }) => {
    const props = new ComponentProps({ x: { data: '" onclick="alert(1)' } })
    assert.equal(props.toAttrs().value, 'x-data="&quot; onclick=&quot;alert(1)"')
  })

  test('ignore attribute names with characters that HTML does not allow', ({ assert }) => {
    const props = new ComponentProps({
      'title onclick=alert(1) x': 'y',
      'a"b': '1',
      'x>y': '1',
      'data-ok': '1',
    })
    assert.equal(props.toAttrs().value, 'data-ok="1"')
  })
})

test.group('ComponentProps | plain key fast paths', () => {
  const symbol = Symbol('meta')
  const inherited = Object.create({ inheritedKey: 'from proto' })
  const values = Object.assign(inherited, {
    'title': 'Hello',
    'empty': '',
    'nothing': null,
    'undef': undefined,
    'zero': 0,
    'wire:key': 'row-1',
    'x-on:click': 'open = true',
    'nested': { deep: { value: 1 } },
    'dotted.key': 'literal dotted',
    [symbol]: 'symbol value',
  })

  test('only and except match lodash')
    .with([
      { keys: ['title', 'wire:key'] },
      { keys: ['missing', 'inheritedKey'] },
      { keys: ['nested.deep.value', 'title'] },
      { keys: ['dotted.key'] },
      { keys: ['constructor', 'toString'] },
      { keys: [] },
    ])
    .run(({ assert }, { keys: list }) => {
      const props = new ComponentProps(values)
      assert.deepEqual(props.only(list).all(), lodash.pick(values, list))
      const omitted = props.except(list).all()
      const expected = lodash.omit(values, list)
      assert.deepEqual(omitted, expected)
      assert.deepEqual(Object.keys(omitted), Object.keys(expected))
      assert.strictEqual(omitted[symbol as any], expected[symbol as any])
    })
})
