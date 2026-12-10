import { Album } from "@/components/screens/album";
import { titled } from "@/modules/i18n/title";

export const generateMetadata = titled("nav.album");

export default function Page() {
  return <Album />;
}
