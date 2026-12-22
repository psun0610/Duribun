import { notFound, redirect } from 'next/navigation'

const UiPreviewPage = () => {
    if (process.env.NODE_ENV !== 'development') notFound()
    redirect('/dev/v2-qa')
}

export default UiPreviewPage
