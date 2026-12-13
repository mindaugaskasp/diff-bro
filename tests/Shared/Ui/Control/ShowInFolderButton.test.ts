import { describe, expect, it } from 'vitest'
import ShowInFolderButton from '../../../../src/Shared/Ui/Control/ShowInFolderButton.vue'
import { mountComponent } from '../mountComponent'

describe('ShowInFolderButton', () => {
  it('is named and tipped from the catalogue, around the folder icon', () => {
    const button = mountComponent(ShowInFolderButton, {}).find('button.row-btn')
    expect(button.getAttribute('aria-label')).toBe('Show in folder')
    expect(button.dataset['tip']).toBe('Show the encrypted file that holds your snippets')
    expect(button.querySelector('svg.app-icon')).not.toBeNull()
  })

  it('asks to reveal on every click', () => {
    const mounted = mountComponent(ShowInFolderButton, {})
    mounted.find('button').click()
    mounted.find('button').click()
    expect(mounted.emissions('reveal')).toEqual([[], []])
  })
})
