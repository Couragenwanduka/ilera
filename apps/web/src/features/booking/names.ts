/** The API sends "Adaeze Okafor"; the demo already says "Dr Adaeze Okafor". */
export const drName = (name?: string) => (!name ? 'Your doctor' : /^Dr\.?\s/.test(name) ? name : `Dr ${name}`)
