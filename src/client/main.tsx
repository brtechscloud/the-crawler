import './validation'
import { lazy, Suspense, useState, useSyncExternalStore } from 'react'
import { createRoot } from 'react-dom/client'
import './styles.css'
import './i18n'
import { App } from './App'
import { createDemo } from './demo'

const Live = lazy(() => import('./Live'))

function Demo() {
  const [store] = useState(createDemo)
  const data = useSyncExternalStore(store.subscribe, store.snapshot)
  return <App data={data} commands={store.commands} reset={store.reset} />
}
const live = location.pathname === '/live' || location.pathname === '/live/'
createRoot(document.getElementById('root')!).render(
  live ? (
    <Suspense
      fallback={
        <div className="wrap loading" role="status">
          The Crawler…
        </div>
      }
    >
      <Live />
    </Suspense>
  ) : (
    <Demo />
  ),
)
