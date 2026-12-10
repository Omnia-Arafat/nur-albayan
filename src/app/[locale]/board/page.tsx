import { Board } from "@/components/app/board";
import { titled } from "@/modules/i18n/title";

export const generateMetadata = titled("board.pageTitle");

export default function Page() {
  return <Board />;
}
