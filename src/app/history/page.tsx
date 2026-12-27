import { redirect } from "next/navigation";

export default function HistoryRedirect() {
  redirect("/studio?tab=activity");
}
