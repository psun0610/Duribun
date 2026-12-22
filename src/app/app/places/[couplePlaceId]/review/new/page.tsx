import { ProductionJournal } from '@/features/v2/ui/ProductionJournal'

interface Props {
    params: Promise<{couplePlaceId: string}>
}

const Page = async ({params}: Props) =>
    <ProductionJournal id={(await params).couplePlaceId} write />

export default Page
