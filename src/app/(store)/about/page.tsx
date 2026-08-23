import { Breadcrumb } from "@/components/ui/Breadcrumb";
import Image from "next/image";

export default function AboutPage() {
  return (
    <div className="container mx-auto px-4 md:px-8 py-12">
      <Breadcrumb items={[{ label: "Home", href: "/" }, { label: "Our Story" }]} />
      
      <div className="max-w-4xl mx-auto">
        <h1 className="font-serif text-4xl md:text-5xl font-medium mb-8 text-center leading-tight">
          Welcome to Treasure Trove by Gurasim
        </h1>
        
        <div className="relative aspect-video w-full mb-16 overflow-hidden">
          <Image src="/images/banners/hero.jpg" alt="Our story" fill className="object-cover" />
        </div>
        
        <div className="prose prose-lg mx-auto text-gray-600 leading-relaxed max-w-3xl text-center md:text-left">
          <p className="mb-6">
            At Treasure Trove by Gurasim, we believe that luxury doesn’t have to be expensive. Our carefully curated collection of timeless jewelry pieces is designed to bring elegance, confidence, and charm to your everyday style—without compromising on quality or comfort.
          </p>
          <p className="mb-12">
            Founded by Simran (@simran_mumandbeyond), an entrepreneur with a passion for making fashion both accessible and long-lasting, Treasure Trove was born out of the idea that jewelry should be beautiful, durable, and affordable for everyone.
          </p>

          <h2 className="font-serif text-3xl text-brand-charcoal mb-6">What Makes Us Special?</h2>
          <ul className="text-left space-y-4 mb-12 list-none pl-0">
            <li className="flex items-start"><span className="mr-3">✨</span> <span><strong>18K Gold Plated</strong> – Sophisticated shine that radiates luxury.</span></li>
            <li className="flex items-start"><span className="mr-3">✨</span> <span><strong>Anti-Tarnish</strong> – Jewelry that retains its brilliance over time.</span></li>
            <li className="flex items-start"><span className="mr-3">✨</span> <span><strong>Stainless Steel & Waterproof</strong> – Pieces made to withstand daily wear without losing their charm.</span></li>
            <li className="flex items-start"><span className="mr-3">✨</span> <span><strong>Hypoallergenic</strong> – Comfortable to wear, even for sensitive skin.</span></li>
            <li className="flex items-start"><span className="mr-3">✨</span> <span><strong>Long-Lasting Quality</strong> – Crafted to stay as stunning as the day you bought them.</span></li>
          </ul>

          <h2 className="font-serif text-3xl text-brand-charcoal mb-6">Our Promise</h2>
          <p className="mb-6">
            More than just accessories, our pieces are treasures meant to be part of your story. Whether it’s a subtle statement for work, a delicate touch for casual days, or that perfect sparkle for special occasions—our jewelry is designed to complement your lifestyle effortlessly.
          </p>
          <p>
            At Treasure Trove by Gurasim, we’re not just selling jewelry—we’re sharing a philosophy: affordable luxury that you’ll love, trust, and cherish.
          </p>
        </div>
      </div>
    </div>
  );
}
