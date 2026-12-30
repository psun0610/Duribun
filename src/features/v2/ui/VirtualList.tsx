import type { PlaceEntry, VirtualListProps } from './types/virtualList.types'
import { placeKey } from './utils/virtualList.utils'
import { useVirtualList } from './hooks/useVirtualList'
import styles from './VirtualList.module.scss'

export const VirtualList = <T extends PlaceEntry,>({
    items, estimate, columns = 1, ordered, retainId, className, children,
}: VirtualListProps<T>) => {
    const {list, entries, enabled} = useVirtualList(items, columns, estimate, retainId)
    if (!enabled && !ordered) {
        const content = items.map(children)
        return className ? <div className={className}>{content}</div> : <>{content}</>
    }
    const render = (item: T, index: number) => <li key={placeKey(item)} value={'rank' in item ? item.rank : undefined}
        aria-posinset={index + 1} aria-setsize={items.length}>
        {children(item, index)}
    </li>
    return <ol ref={list} role="list" data-virtual-list={enabled || undefined}
        className={[styles.list, className].join(' ')}>
        {enabled ? entries.map((entry, i) => 'space' in entry
            ? <li key={'space:' + i} aria-hidden className={styles.spacer} style={{height:entry.space}}/>
            : items[entry.index] && render(items[entry.index], entry.index))
            : items.map(render)}
    </ol>
}
