import type { BottomCTAProps, DoubleCTAProps, FixedBottomCTAProps } from './types/bottomCTA.types'
import s from './BottomCTA.module.scss'

export type { BottomCTAProps, DoubleCTAProps, FixedBottomCTAProps } from './types/bottomCTA.types'

// Stay in the original form and scroll container, including native dialogs.
function Actions({as:Tag='div', children, className, fixed=false, layout='stack', hasSafeAreaPadding=true}:BottomCTAProps) {
    return <Tag className={[s.actions,className].filter(Boolean).join(' ')}
        data-bottom-cta={fixed?'fixed':'inline'} data-layout={layout}
        data-sheet-actions={fixed || undefined} data-safe-area={fixed && hasSafeAreaPadding || undefined}>
        {children}
    </Tag>
}

function Fixed(props:FixedBottomCTAProps) {
    return <Actions {...props} fixed/>
}

function Double({leftButton,rightButton,layout='row',...props}:DoubleCTAProps) {
    return <Actions {...props} layout={layout}>{leftButton}{rightButton}</Actions>
}

export const BottomCTA = Object.assign(Actions,{Single:Actions,Double})
export const FixedBottomCTA = Object.assign(Fixed,{
    Single:Fixed,
    Double:(props:Omit<DoubleCTAProps,'fixed'>)=><Double {...props} fixed/>,
})
