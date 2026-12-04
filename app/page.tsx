import { redirect } from "next/navigation";
import { getTodayDateString } from "@/lib/utils";

export default function HomePage() {
  redirect(`/journal/${getTodayDateString()}`);
}
