import Link from "next/link";
import Image from "next/image";
import { Gem, Droplets, Sparkles, ShieldCheck } from "lucide-react";
import { Breadcrumb } from "@/components/ui/Breadcrumb";

export const metadata = {
  title: "Our Story",
  description:
    "Meet the mama behind Treasure Trove by Gurasim — minimal, gold-plated, anti-tarnish stainless steel jewellery made for everyday wear and sensitive skin.",
};

// Cormorant Garamond is loaded by the store layout; applied directly because the site's `font-serif`
// class doesn't currently resolve to it
const HEADING_FONT = "font-[family-name:var(--font-cormorant)]";

const PROMISES = [
  {
    icon: Gem,
    title: "Stainless steel, all the way through",
    text: "Strong and durable at the core, not just on the surface — made to be worn every single day.",
  },
  {
    icon: ShieldCheck,
    title: "Hypoallergenic",
    text: "Designed with sensitive skin in mind. The gold plating sits gently on your body.",
  },
  {
    icon: Sparkles,
    title: "18K gold-plated",
    text: "A warm, luminous finish that makes minimal, everyday styling feel quietly luxurious.",
  },
  {
    icon: Droplets,
    title: "Anti-tarnish & long-lasting",
    text: "Built to keep its glow through busy days, so your favourites stay your favourites.",
  },
];

export default function AboutPage() {
  return (
    <div className="container mx-auto px-4 md:px-8 py-12">
      <Breadcrumb items={[{ label: "Home", href: "/" }, { label: "Our Story" }]} />

      {/* Header */}
      <header className="max-w-3xl mx-auto text-center mt-4 mb-14 md:mb-20">
        <span className="eyebrow">Our Story</span>
        <h1 className={`${HEADING_FONT} text-5xl md:text-7xl font-medium leading-[1.05] tracking-tight mt-4 mb-6 text-brand-charcoal`}>
          A mother&apos;s dream, made to shine every day
        </h1>
        <p className="text-lg md:text-xl text-gray-600 leading-relaxed">
          Treasure Trove by Gurasim began with one simple question: <em>why not build something of my own?</em>
        </p>
      </header>

      {/* Chapter 1 — from the lecture hall to motherhood */}
      <section className="max-w-5xl mx-auto grid md:grid-cols-2 gap-10 md:gap-16 items-center mb-20 md:mb-28">
        <div className="order-2 md:order-1">
          <span className="eyebrow">Chapter one</span>
          <h2 className={`${HEADING_FONT} text-4xl md:text-5xl font-medium leading-tight text-brand-charcoal mt-3 mb-6`}>
            From the lecture hall to motherhood
          </h2>
          <div className="space-y-5 text-gray-600 leading-relaxed text-base md:text-lg">
            <p>
              Hi, I&apos;m Simran — the mama behind Treasure Trove by Gurasim. Before any of this, I lived a very
              different life: an MSc in Organic Chemistry, and a career as a lecturer, doing what I loved in a room
              full of curious minds.
            </p>
            <p>
              Then I became a mother to my little girl, Gurasim, and everything changed. Looking after her needed all of my
              heart and a great deal of my time, and a nine-to-five routine simply stopped fitting into our lives. My husband was
              working too, and I wanted to be the one taking care of her — so I chose to build a life that could bend
              around Gurasim, not the other way around.
            </p>
            <p>
              I started creating content for other small businesses, and I loved helping their dreams grow. Until one
              day a thought stopped me in my tracks:
            </p>
          </div>
        </div>

        <figure className="order-1 md:order-2 mx-auto w-full max-w-sm md:max-w-none">
          <div className="relative aspect-[4/5] overflow-hidden rounded-sm shadow-soft">
            <Image
              src="/images/about/founder-with-daughter.jpg"
              alt="Simran, founder of Treasure Trove by Gurasim, hugging her daughter Gurasim and smiling"
              fill
              sizes="(min-width: 768px) 480px, 90vw"
              className="object-cover object-[50%_40%]"
              priority
            />
          </div>
          <figcaption className="mt-3 text-center text-sm text-text-light-muted italic text-base">
            Gurasim, my reason for everything.
          </figcaption>
        </figure>
      </section>

      {/* Pull quote */}
      <section className="max-w-3xl mx-auto text-center mb-20 md:mb-28">
        <div className="mx-auto mb-6 h-px w-16 bg-gold-mid" />
        <blockquote className={`${HEADING_FONT} text-4xl md:text-6xl font-light leading-[1.15] tracking-tight text-brand-charcoal`}>
          &ldquo;Why pour my energy into someone else&apos;s business, when I can create my own?&rdquo;
        </blockquote>
        <p className="mt-6 text-gray-600 text-lg">
          And just like that, Treasure Trove was born — named after my daughter, Gurasim, the reason behind it all.
        </p>
        <div className="mx-auto mt-6 h-px w-16 bg-gold-mid" />
      </section>

      {/* Chapter 2 — why this jewellery */}
      <section className="max-w-5xl mx-auto grid md:grid-cols-2 gap-10 md:gap-16 items-center mb-20 md:mb-28">
        <figure className="mx-auto w-full max-w-sm md:max-w-none">
          <div className="relative aspect-square overflow-hidden rounded-sm shadow-soft">
            <Image
              src="/images/about/founder-with-collection.jpg"
              alt="Simran at her Treasure Trove by Gurasim stall with trays of gold-plated bracelets, rings, earrings and necklaces"
              fill
              sizes="(min-width: 768px) 480px, 90vw"
              className="object-cover"
            />
          </div>
          <figcaption className="mt-3 text-center text-sm text-text-light-muted italic text-base">
            Me, with a few of my favourite pieces.
          </figcaption>
        </figure>

        <div>
          <span className="eyebrow">Chapter two</span>
          <h2 className={`${HEADING_FONT} text-4xl md:text-5xl font-medium leading-tight text-brand-charcoal mt-3 mb-6`}>
            Why minimal, gold-plated and anti-tarnish?
          </h2>
          <div className="space-y-5 text-gray-600 leading-relaxed text-base md:text-lg">
            <p>
              Because it&apos;s who I am. I&apos;ve always been a minimal jewellery lover — for everyday wear, I&apos;ll
              choose a delicate chain or a simple pair of earrings over anything loud, every time. Pieces that feel
              effortless from a busy morning to an evening out.
            </p>
            <p>
              I also have sensitive skin, so comfort was never optional. I wanted jewellery I could put on and
              forget about — beautiful, minimal, and kind to my skin.
            </p>
            <p>
              That&apos;s why every piece is made from stainless steel throughout, finished with gold plating that
              doesn&apos;t bother your body. It&apos;s hypoallergenic, designed for sensitive skin, and made for real
              life — the kind that doesn&apos;t stop to take your jewellery off.
            </p>
          </div>
        </div>
      </section>

      {/* Promises */}
      <section className="max-w-5xl mx-auto mb-20 md:mb-28">
        <div className="text-center mb-10">
          <span className="eyebrow">What goes into every piece</span>
          <h2 className={`${HEADING_FONT} text-4xl md:text-5xl font-medium text-brand-charcoal mt-3`}>
            Our promise to you
          </h2>
        </div>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 md:gap-6">
          {PROMISES.map(({ icon: Icon, title, text }) => (
            <div key={title} className="bg-brand-champagne p-6 text-center border border-brand-sand">
              <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-white shadow-sm">
                <Icon className="h-5 w-5 text-brand-gold" aria-hidden="true" />
              </div>
              <h3 className={`${HEADING_FONT} text-2xl font-semibold leading-tight text-brand-charcoal mb-2`}>{title}</h3>
              <p className="text-sm text-gray-600 leading-relaxed">{text}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Closing */}
      <section className="max-w-3xl mx-auto text-center mb-8">
        <h2 className={`${HEADING_FONT} text-4xl md:text-5xl font-medium text-brand-charcoal mb-6`}>
          More than jewellery
        </h2>
        <div className="space-y-5 text-gray-600 leading-relaxed text-base md:text-lg">
          <p>
            Every piece you choose is part of a small business, built with love by a mum for her little girl, Gurasim,
            whose name it proudly carries. It&apos;s more than an accessory — it&apos;s a treasure meant to be part of your story.
          </p>
          <p>Thank you for being part of ours. I can&apos;t wait to see how you make these pieces your own.</p>
        </div>

        <p className="mt-8 font-script text-4xl text-base-dark">With love, Simran</p>
        <p className="mt-1 text-sm text-text-light-muted">Founder, Treasure Trove by Gurasim</p>

        <Link href="/shop" className="btn-pill mt-10 inline-flex items-center justify-center px-10 py-3 text-white font-sans text-sm tracking-[0.25em] uppercase">
          Shop the collection
        </Link>
      </section>
    </div>
  );
}
