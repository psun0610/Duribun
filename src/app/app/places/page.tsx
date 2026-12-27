import { headers } from 'next/headers'
import { homeDocument, initialJournal } from '@/features/v2/initialJournal'
import { ProductionJournal } from '@/features/v2/ui/ProductionJournal'

const Page = async ({searchParams}: PageProps<'/app/places'>) => {
    const [request,query] = await Promise.all([headers(), searchParams])
    const start = homeDocument(request) && !query.push ? initialJournal() : undefined
    return <ProductionJournal firstState={start?.state} firstVisits={start?.visits} />
}

export default Page
