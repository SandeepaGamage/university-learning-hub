import { render } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { renderInline } from './inline'

const r = (s: string) => render(<MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}><p>{renderInline(s)}</p></MemoryRouter>).container

describe('inline markdown', () => {
  it('renders bold, italic, code, sub and sup', () => {
    const c = r('**Pe** and *Qe*, `PED`, Q~d~ and x^2^')
    expect(c.querySelector('strong')?.textContent).toBe('Pe')
    expect(c.querySelector('em')?.textContent).toBe('Qe')
    expect(c.querySelector('code')?.textContent).toBe('PED')
    expect(c.querySelector('sub')?.textContent).toBe('d')
    expect(c.querySelector('sup')?.textContent).toBe('2')
  })
  it('never turns text into HTML', () => {
    const c = r('<img src=x onerror=alert(1)> <script>bad()</script>')
    expect(c.querySelector('img')).toBeNull()
    expect(c.querySelector('script')).toBeNull()
    expect(c.textContent).toContain('<script>')
  })
  it('only links to internal paths or https', () => {
    const c = r('[ok](/units/eco100) [ext](https://example.com) [bad](javascript:alert(1))')
    const links = [...c.querySelectorAll('a')].map((a) => a.getAttribute('href'))
    expect(links).toEqual(['/units/eco100', 'https://example.com'])
    expect(c.textContent).toContain('bad')
  })
})
