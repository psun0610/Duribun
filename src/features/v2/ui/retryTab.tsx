import { useState, type ComponentType } from 'react'
import { ErrorState } from '@/components/ui'

// A failed dynamic import must not take the journal navigation down with it.
// The framework caches the fallback, so retry the original importer directly.
export function retryTab<P extends object>(load: () => Promise<ComponentType<P>>) {
    let recovered: ComponentType<P> | null = null
    return () => load().catch(() => {
        function TabRecovery(props: P) {
            const [Panel, setPanel] = useState<ComponentType<P> | null>(() => recovered)
            const [pending, setPending] = useState(false)
            if (Panel) return <Panel {...props}/>
            const retry = async () => {
                if (pending) return
                setPending(true)
                try {
                    const component = await load()
                    recovered = component
                    setPanel(() => component)
                } catch {
                    setPending(false)
                }
            }
            return <ErrorState variant="neutral" message={pending ? '다시 불러오고 있어요.' : '화면을 불러오지 못했어요. 연결을 확인해 주세요.'}
                retry={pending ? undefined : retry} label="다시 불러오기"/>
        }
        return TabRecovery
    })
}
