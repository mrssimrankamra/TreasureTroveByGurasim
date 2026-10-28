import Image from "next/image";
import { BRAND } from "@/config/brand";
import { getMaintenance } from "@/lib/maintenance";

export const dynamic = "force-dynamic";

export default async function MaintenancePage() {
  const { title, message, backAt } = await getMaintenance({ fresh: true });
  const phone = BRAND.contact.phone.replace(/\s/g, "");

  return (
    <main className="min-h-screen flex items-center justify-center px-5 py-12">
      <div className="w-full max-w-xl text-center">
        <div className="relative mx-auto h-24 w-24 mb-6">
          <Image src="/logo.png" alt="Treasure Trove by Gurasim logo" fill priority sizes="96px" className="object-contain" />
        </div>

        <p className="font-[family-name:var(--font-cormorant)] font-semibold uppercase tracking-[0.2em] text-sm text-base-dark">Treasure Trove</p>
        <p className="mt-1 flex items-baseline justify-center gap-2">
          <span className="font-[family-name:var(--font-cormorant)] italic text-sm text-text-light-muted">by</span>
          <span className="font-script text-4xl leading-none text-[#A67C1E]">Gurasim</span>
        </p>

        <div className="mx-auto my-8 h-px w-24 bg-gradient-to-r from-transparent via-[#A67C1E]/60 to-transparent" />

        <h1 className="font-[family-name:var(--font-cormorant)] text-3xl sm:text-4xl font-medium text-base-dark leading-tight">{title}</h1>
        <p className="mt-5 text-base leading-relaxed text-base-dark/80">{message}</p>

        {backAt && (
          <p className="mt-6 inline-block rounded-full border border-[#A67C1E]/40 bg-white/40 px-5 py-2 text-sm font-medium text-base-dark">
            We expect to be back {backAt}
          </p>
        )}

        <div className="mt-10 text-sm text-base-dark/70 space-y-1.5">
          <p>Need us in the meantime?</p>
          <p>
            <a href={`tel:${phone}`} className="font-medium text-base-dark hover:underline">{BRAND.contact.phone}</a>
            <span className="mx-2">·</span>
            <a href={`mailto:${BRAND.contact.email}`} className="font-medium text-base-dark hover:underline">{BRAND.contact.email}</a>
          </p>
          {BRAND.social.instagram && (
            <p>
              <a
                href={`https://instagram.com/${BRAND.social.instagram}`}
                target="_blank"
                rel="noopener noreferrer"
                className="font-medium text-base-dark hover:underline"
              >
                @{BRAND.social.instagram} on Instagram
              </a>
            </p>
          )}
        </div>
      </div>
    </main>
  );
}
