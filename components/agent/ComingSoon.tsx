import { PageHeader, UnavailableState } from "./ui";

export function ComingSoon({
  title,
  phase,
  detail,
}: {
  title: string;
  phase: string;
  detail: string;
}) {
  return (
    <div>
      <PageHeader eyebrow={phase} title={title} description="This module is part of a later phase. Nothing here is simulated." />
      <UnavailableState title={`${title} is not available yet`} detail={detail} />
    </div>
  );
}
