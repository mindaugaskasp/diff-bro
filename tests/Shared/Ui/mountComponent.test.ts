import { describe, expect, it } from 'vitest'
import {
  type Component,
  type VNode,
  Teleport,
  defineComponent,
  h,
  inject,
  onMounted,
  ref
} from 'vue'
import { useI18n } from 'vue-i18n'
import { mountComponent } from './mountComponent'

const greeting = defineComponent({
  props: { name: { type: String, required: true } },
  emits: ['update:name', 'greeted'],
  setup(props, { emit, slots }) {
    const { t } = useI18n()
    return (): VNode =>
      h('section', [
        h(
          'button',
          {
            onClick: () => {
              emit('greeted', props.name, 2)
            }
          },
          props.name
        ),
        h('input', {
          onInput: () => {
            emit('update:name', 'typed')
          }
        }),
        h('label', t('showInFolder.label')),
        slots['default']?.({ shout: props.name.toUpperCase() })
      ])
  }
})

const THEME = Symbol('theme')

const reader: Component = {
  setup: () => {
    const theme = inject(THEME, 'unset')
    const named = inject('named', 'unset')
    const version = ref('')
    onMounted(async () => {
      version.value = await Promise.resolve(window.api.appVersion)
    })
    return (): VNode => h('p', `${theme} ${named} ${version.value}`)
  }
}

const floating: Component = {
  setup: () => (): VNode[] => [
    h(Teleport, { to: 'body' }, h('aside', 'in body')),
    h(Teleport, { to: '#actions' }, h('em', 'in actions'))
  ]
}

describe('mountComponent', () => {
  it('records every declared event with its arguments, and still calls a listener the test passed', () => {
    const heard: unknown[] = []
    const mounted = mountComponent(greeting, {
      name: 'Ada',
      onGreeted: (...given: unknown[]) => {
        heard.push(given)
      }
    })
    mounted.find('button').click()
    mounted.find('input').dispatchEvent(new Event('input'))
    expect(mounted.emissions('greeted')).toEqual([['Ada', 2]])
    expect(mounted.emissions('update:name')).toEqual([['typed']])
    expect(mounted.emissions('never')).toEqual([])
    expect(heard).toEqual([['Ada', 2]])
  })

  it('renders in English, fills slots with their scope, and rerenders on new props', async () => {
    const mounted = mountComponent(
      greeting,
      { name: 'Ada' },
      { slots: { default: (scope) => h('b', String(scope['shout'])) } }
    )
    expect(mounted.find('label').textContent).toBe('Show in folder')
    expect(mounted.find('b').textContent).toBe('ADA')
    await mounted.setProps({ name: 'Grace' })
    expect(mounted.find('button').textContent).toBe('Grace')
    expect(mounted.findAll('b').map((bold) => bold.textContent)).toEqual(['GRACE'])
  })

  it('provides by symbol and by name, and lends window.api until the test ends', async () => {
    const mounted = mountComponent(
      reader,
      {},
      { provide: { [THEME]: 'dark', named: 'given' }, api: { appVersion: '9.9.9' } }
    )
    await mounted.settle()
    expect(mounted.root.textContent).toBe('dark given 9.9.9')
  })

  it('took the lent window.api back', () => {
    expect(Reflect.get(window, 'api')).toBeUndefined()
  })

  it('teleports into the body and into the targets it was asked for', () => {
    const mounted = mountComponent(floating, {}, { targets: ['actions'] })
    expect(mounted.find('aside').parentElement).toBe(document.body)
    expect(mounted.find('#actions em').textContent).toBe('in actions')
  })

  it('took the targets and the mounted tree down after the test', () => {
    expect(document.body.children).toHaveLength(0)
  })

  it('finds by kind, and refuses an element of another kind', () => {
    const mounted = mountComponent(greeting, { name: 'Ada' })
    expect(mounted.find('section', HTMLElement).tagName).toBe('SECTION')
    expect(() => mounted.find('section', SVGElement)).toThrow('nothing in the document matches')
  })

  it('unmounts once, however often it is asked', () => {
    const mounted = mountComponent(greeting, { name: 'Ada' })
    mounted.unmount()
    mounted.unmount()
    expect(mounted.root.children).toHaveLength(0)
    expect(() => mounted.find('button')).toThrow('nothing in the document matches button')
  })
})
