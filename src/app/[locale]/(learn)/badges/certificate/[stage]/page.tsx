import { CertificatePage } from "@/components/screens/certificate";

export default async function Page({ params }: PageProps<"/[locale]/badges/certificate/[stage]">) {
  const { stage } = await params;
  return <CertificatePage position={Number(stage)} />;
}
