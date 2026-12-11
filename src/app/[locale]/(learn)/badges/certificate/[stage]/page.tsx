import { CertificatePage } from "@/components/screens/certificate";
import { pageTitle } from "@/modules/i18n/title";
import { cachedLessons } from "@/modules/site/cached";

export async function generateMetadata(props: PageProps<"/[locale]/badges/certificate/[stage]">) {
  const { locale, stage } = await props.params;
  const unit = (await cachedLessons(locale)).find((l) => l.stagePosition === Number(stage));
  return pageTitle(locale, "cert.heading", {}, unit?.stageTitle ?? undefined);
}

export default async function Page({ params }: PageProps<"/[locale]/badges/certificate/[stage]">) {
  const { stage } = await params;
  return <CertificatePage position={Number(stage)} />;
}
