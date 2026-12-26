import { GamePage } from '../../_client/game-page';

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <GamePage gameId={id} />;
}
