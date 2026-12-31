import { sceneSvg } from "@/lib/scene";

/** The drawn landscape for a camping's setting (forest, coast, ...). */
export function Scene({ setting, label, className = "" }: { setting: string; label: string; className?: string }) {
  return <div className={className} dangerouslySetInnerHTML={{ __html: sceneSvg(setting, label.replace(/[<>&"]/g, "")) }} />;
}
