import { ReactNode } from "react";
import { Breadcrumb } from "@/components/ui/Breadcrumb";

interface PolicyLayoutProps {
  title: string;
  breadcrumb: string;
  lastUpdated?: string;
  children: ReactNode;
}

/** Shared page shell for legal / policy pages. */
export function PolicyLayout({ title, breadcrumb, lastUpdated, children }: PolicyLayoutProps) {
  return (
    <div className="container mx-auto px-4 md:px-8 py-8 md:py-12">
      <Breadcrumb items={[{ label: "Home", href: "/" }, { label: breadcrumb }]} />

      <div className="max-w-3xl mx-auto mt-4 md:mt-8">
        <h1 className="font-serif text-3xl md:text-5xl font-medium mb-3 text-brand-charcoal text-center">
          {title}
        </h1>
        {lastUpdated && (
          <p className="text-center text-xs uppercase tracking-widest text-gray-500 mb-10 md:mb-12">
            Last updated: {lastUpdated}
          </p>
        )}

        <div className="text-gray-700 leading-relaxed space-y-8 break-words">{children}</div>
      </div>
    </div>
  );
}

export function PolicySection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="font-serif text-xl md:text-2xl font-medium text-brand-charcoal mb-3">{title}</h2>
      <div className="space-y-3">{children}</div>
    </section>
  );
}

export function PolicyList({ children }: { children: ReactNode }) {
  return <ul className="list-disc pl-5 space-y-2">{children}</ul>;
}
