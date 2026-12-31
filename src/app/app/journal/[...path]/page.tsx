import { notFound } from 'next/navigation'
import { ProductionJournal } from '@/features/v2/ui/ProductionJournal'

export default async function Page({params}:{params:Promise<{path:string[]}>}) {
    const path=(await params).path.join('/')
    if (!/^(monthly|taste|book|push|friends|sharing|add\/(visited(?:\/\d{4}-\d{2}-\d{2})?|candidate)|day\/\d{4}-\d{2}-\d{2}(?:\/edit)?|place\/[a-zA-Z0-9_-]+(?:\/(?:write|photos))?)$/.test(path)) notFound()
    return <ProductionJournal journalPath={path} tab={path==='friends'?'discover':path==='push'||path==='sharing'?'me':'home'}/>
}
