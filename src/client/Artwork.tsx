import type { Job } from '../shared/types'

// Keep art as same-origin files even for the small drawings. The Worker blocks data: images.
const art = import.meta.glob<string>('../../brand/art/*.svg', {
  query: '?no-inline',
  import: 'default',
  eager: true,
})

export type Scene =
  | 'jobs'
  | 'overview'
  | 'results'
  | 'history'
  | 'archive'
  | 'editor'
  | 'running'
  | 'success'
  | 'empty'
  | 'error'
export function BrandIllustration({ scene }: { scene: Scene }) {
  return (
    <img className="scene" src={art['../../brand/art/' + scene + '.svg']} alt="" aria-hidden="true" />
  )
}

const motifs: [RegExp, string][] = [
  [/apartament|apartment|rent|home[s]?\.|chirie|imobil|garsonier|vila/, 'building'],
  [/keyboard|tastatur|keys\./, 'keyboard'],
  [/job|angaj|career|locuri de munc|engineer|vacanc/, 'briefcase'],
  [/bicycl|biciclet|bike/, 'bike'],
  [/camera|foto|lens/, 'camera'],
  [/carte|carti|book|read|literatur/, 'book'],
  [/chair|scaun|desk|furniture|mobilier|fotoliu/, 'chair'],
  [/\bcars?\b|auto|masin|vehicle/, 'car'],
  [/shopping|shop|fashion|reducere|oferte|sale/, 'bag'],
]

export function CategoryIllustration({ job }: { job: Job }) {
  const subject = [job.name, job.topic, job.urls[0]]
    .join(' ')
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
  const name = motifs.find(([test]) => test.test(subject))?.[1] ?? (job.urls.length ? 'page' : 'search')
  return (
    <img
      className="subject-art"
      width="100"
      height="78"
      alt=""
      src={art['../../brand/art/' + name + '.svg']}
    />
  )
}
