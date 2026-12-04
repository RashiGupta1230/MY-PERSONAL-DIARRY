import { listBookSummaries } from "@/lib/queries";
import { PageHeader } from "@/components/PageHeader";
import { Bookshelf } from "@/components/Bookshelf";

export default async function BooksIndexPage() {
  const books = await listBookSummaries();

  return (
    <div>
      <PageHeader
        title="Books"
        subtitle="The shelf of books that shaped how you think and act."
      />
      <Bookshelf books={books} />
    </div>
  );
}
