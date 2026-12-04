import { Skeleton } from "@/components/Skeleton";

export default function JournalEntryLoading() {
  return (
    <div className="mx-auto max-w-[900px]">
      <div className="mb-8 flex flex-col gap-2">
        <Skeleton className="h-4 w-24" />
        <Skeleton className="h-10 w-64" />
      </div>
      <div className="flex gap-10">
        <div className="flex w-[640px] flex-col gap-4">
          <Skeleton className="h-6 w-full" />
          <Skeleton className="h-6 w-5/6" />
          <Skeleton className="h-6 w-4/5" />
        </div>
        <div className="w-[220px]">
          <Skeleton className="h-8 w-32" />
        </div>
      </div>
    </div>
  );
}
