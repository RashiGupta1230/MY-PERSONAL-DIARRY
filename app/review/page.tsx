import { listUnratedBlocks } from "@/lib/queries";
import { PageHeader } from "@/components/PageHeader";
import { ReviewDeck } from "@/components/ReviewDeck";

export default async function ReviewPage() {
  const items = await listUnratedBlocks();

  return (
    <div>
      <PageHeader
        title="Review"
        subtitle="Look back over unrated moments and mark the ones that changed your course."
      />
      <ReviewDeck initialItems={items} />
    </div>
  );
}
