import { RepoDetail } from '@/components/repos/detail/RepoDetail'

interface Props {
  params: { source: string; id: string }
}

export default function RepoPage({ params }: Props) {
  // id viene URL-encoded (owner%2Frepo) — lo pasamos tal cual a los componentes
  return (
    <RepoDetail
      source={params.source}
      id={params.id}
    />
  )
}
