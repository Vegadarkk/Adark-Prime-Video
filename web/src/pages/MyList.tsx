import { useApi } from '../state/auth'
import { useAsync } from '../lib/useAsync'
import { Card, CardSkeleton } from '../components/Card'
import { Bookmark } from '../components/Icons'

export function MyList() {
  const api = useApi()
  const { data } = useAsync(() => api.items({ includeItemTypes: ['Movie', 'Series', 'Episode'], filters: 'IsFavorite', sortBy: 'DateCreated', sortOrder: 'Descending', limit: 200 }), [api])
  return (
    <main className="page">
      <div className="page-head"><h1 className="page-title">Ma liste</h1></div>
      {data && data.Items.length === 0 ? (
        <div className="empty"><Bookmark /><h3>Votre liste est vide</h3><p>Ajoutez des films et des séries avec le bouton + pour les retrouver ici.</p></div>
      ) : (
        <div className="grid">
          {!data && Array.from({ length: 12 }, (_, i) => <CardSkeleton key={i} />)}
          {data?.Items.map((it) => <Card key={it.Id} item={it} />)}
        </div>
      )}
    </main>
  )
}
