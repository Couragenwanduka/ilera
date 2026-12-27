import { Note, PageHead } from '@/components/ui'
import { isLive } from '@/lib/config'
import FamilyLinksLive from './family-links-live'

const FamilyLinksDemo = () => (
  <>
    <PageHead kicker="For a child, or someone who can't use the app" title="Family links" />
    <Note>This screen has no demo data. Start the app with the API to use it.</Note>
  </>
)

const FamilyLinksPage = () => (isLive ? <FamilyLinksLive /> : <FamilyLinksDemo />)

export default FamilyLinksPage
