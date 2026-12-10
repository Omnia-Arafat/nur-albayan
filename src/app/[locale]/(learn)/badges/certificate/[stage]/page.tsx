import { CertificatePage } from "@/components/screens/certificate";
import { titled } from "@/modules/i18n/title";

export const generateMetadata = titled("cert.title");

export default async function Page({ params }: PageProps<"/[locale]/badges/certificate/[stage]">) {
  const { stage } = await params;
  return <CertificatePage position={Number(stage)} />;
}
