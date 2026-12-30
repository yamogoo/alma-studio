import { expect, it, vi } from 'vitest'
import { shallowRef } from 'vue'
import { inputHandle, type InputHandle } from './input'

function createField() {
  return {
    input: document.createElement('input'),
    focus: vi.fn(),
    blur: vi.fn(),
    select: vi.fn(),
  }
}

it('inputHandle can be used before the inner input mounts and after it unmounts', () => {
  const field = shallowRef<InputHandle>()
  const handle = inputHandle(field)
  expect(handle.input).toBeUndefined()
  expect(() => {
    handle.focus()
    handle.blur()
    handle.select()
  }).not.toThrow()

  field.value = createField()
  expect(handle.input).toBe(field.value.input)
  field.value = undefined
  expect(handle.input).toBeUndefined()
  expect(() => handle.focus()).not.toThrow()
})

it('inputHandle delegates every operation to the current field and returns its live native element', () => {
  const first = createField()
  const second = createField()
  const field = shallowRef<InputHandle>(first)
  const handle = inputHandle(field)

  expect(handle.input).toBe(first.input)
  handle.focus()
  handle.blur()
  handle.select()
  expect(first.focus).toHaveBeenCalledOnce()
  expect(first.blur).toHaveBeenCalledOnce()
  expect(first.select).toHaveBeenCalledOnce()

  field.value = second
  expect(handle.input).toBe(second.input)
  handle.focus()
  handle.blur()
  handle.select()
  expect(second.focus).toHaveBeenCalledOnce()
  expect(second.blur).toHaveBeenCalledOnce()
  expect(second.select).toHaveBeenCalledOnce()
  expect(first.focus).toHaveBeenCalledOnce()
  expect(first.blur).toHaveBeenCalledOnce()
  expect(first.select).toHaveBeenCalledOnce()

  const replacement = document.createElement('input')
  second.input = replacement
  expect(handle.input).toBe(replacement)
})
