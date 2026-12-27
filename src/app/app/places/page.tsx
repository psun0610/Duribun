import { headers } from 'next/headers'
import { initialJournal } from '@/features/v2/initialJournal'
import { ProductionJournal } from '@/features/v2/ui/ProductionJournal'

const Page = async () => {
    const request = await headers()
    const start = request.get('sec-fetch-mode') === 'navigate' && !request.has('rsc') &&
        !request.has('next-router-prefetch') && !request.has('next-action')
    return <ProductionJournal firstState={start ? initialJournal() : undefined} />
}

export default Page
