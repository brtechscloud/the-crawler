;(() => {
  const all = (selector) => [...document.querySelectorAll(selector)]
  const trace = document.querySelector('.rail')
  const times = all('[data-index]')
  const feedback = document.querySelector('#feedback')
  const messages = {
    ro: [
      'Prima verificare a găsit 12 anunțuri.',
      'Nicio schimbare față de ora 08:00.',
      'Un preț a scăzut cu 50 €.',
      'Următoarea verificare este programată la 11:00.',
    ],
    en: [
      'The first check found 12 listings.',
      'No changes since 08:00.',
      'One price dropped by €50.',
      'The next check is scheduled for 11:00.',
    ],
  }
  // Browsers restrict the download attribute on local file origins.
  if (location.protocol === 'file:') {
    all('a[download], .art, .assets details a').forEach((link) => {
      link.removeAttribute('download')
      link.target = '_blank'
      link.rel = 'noopener'
      link.querySelector('use')?.setAttribute('href', '#open')
    })
  }
  let lang = 'ro'
  let selected = 2
  let timer

  function setTime(index) {
    selected = index
    trace.style.setProperty('--step', index)
    times.forEach((button, i) => button.setAttribute('aria-pressed', String(i === index)))
    document.querySelector('#event').textContent = messages[lang][index]
  }
  times.forEach((button, i) => button.addEventListener('click', () => setTime(i)))

  const translations = [
    ...all('[data-en]').map((el) => [el, 'textContent', el.textContent, el.dataset.en]),
    ...all('[data-alt]').map((el) => [el, 'alt', el.alt, el.dataset.alt]),
    ...all('[data-aria]').map((el) => [el, 'ariaLabel', el.getAttribute('aria-label'), el.dataset.aria]),
  ]
  function changeLanguage(locale) {
    lang = locale
    document.documentElement.lang = lang
    document.title = lang === 'ro' ? 'The Crawler · Identitate vizuală' : 'The Crawler · Visual identity'
    translations.forEach(([element, property, ro, en]) => {
      element[property] = lang === 'ro' ? ro : en
    })
    all('[data-lang]').forEach((button) =>
      button.setAttribute('aria-pressed', String(button.dataset.lang === lang)),
    )
    all('[data-hex]').forEach((button) => {
      const label =
        (lang === 'ro' ? 'Copiază ' : 'Copy ') +
        button.querySelector('.swatch-name').textContent.trim() +
        ' ' +
        button.dataset.hex
      button.title = label
      button.setAttribute('aria-label', label)
    })
    setTime(selected)
    feedback.textContent = ''
  }
  all('[data-lang]').forEach((button) =>
    button.addEventListener('click', () => changeLanguage(button.dataset.lang)),
  )
  changeLanguage(new URLSearchParams(location.search).get('lang') === 'en' ? 'en' : 'ro')

  all('[data-hex]').forEach((button) => {
    button.addEventListener('click', async () => {
      const hex = button.dataset.hex
      try {
        await navigator.clipboard.writeText(hex)
        feedback.textContent = lang === 'ro' ? 'Am copiat ' + hex : 'Copied ' + hex
      } catch {
        const range = document.createRange()
        range.selectNodeContents(button.querySelector('code'))
        const selection = window.getSelection()
        selection.removeAllRanges()
        selection.addRange(range)
        feedback.textContent =
          lang === 'ro' ? 'Cod selectat. Apasă Ctrl+C.' : 'Code selected. Press Ctrl+C.'
      }
      clearTimeout(timer)
      timer = setTimeout(() => {
        feedback.textContent = ''
      }, 2200)
    })
  })

  // Local absolute paths have no place in a shared PDF.
  const links = all('main a[href]').map((link) => [link, link.getAttribute('href')])
  let previous
  window.addEventListener('beforeprint', () => {
    previous = selected
    setTime(2)
    links.forEach(([link]) => link.removeAttribute('href'))
  })
  window.addEventListener('afterprint', () => {
    links.forEach(([link, href]) => link.setAttribute('href', href))
    setTime(previous ?? 2)
  })
  document.querySelector('#print').addEventListener('click', () => window.print())
})()
