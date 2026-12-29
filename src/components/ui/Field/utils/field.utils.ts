export const getClassName = (...classNames: Array<string | undefined>) =>
    classNames.filter(Boolean).join(' ')
