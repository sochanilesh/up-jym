import Image from "next/image";
import Link from "next/link";

export function Brand() {
  return (
    <Link href="/dashboard" className="flex items-center gap-1 rounded-xl" aria-label="BodyFitness Gym — Dashboard">
      <Image src="/brand/logo-ico.png" alt="" width={48} height={48} className="h-12 w-12 shrink-0 object-contain" />
      <span className="font-display leading-none">
        <span className="block text-lg font-bold uppercase tracking-wide leading-none">BodyFitness</span>
        <span className="block text-sm font-semibold uppercase tracking-[0.3em] text-primary leading-none">Gym</span>
      </span>
    </Link>
  );
}
